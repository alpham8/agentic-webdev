import { execFile, spawn } from 'child_process'
import { access, constants, realpath } from 'fs/promises'
import { homedir } from 'os'
import { join, resolve } from 'path'
import { promisify } from 'util'

const execFileAsync = promisify(execFile)

// ---------------------------------------------------------------------------
// Self-contained core — no external dependencies, works standalone.
// ---------------------------------------------------------------------------

const DANGEROUS_PATTERNS: readonly RegExp[] = [
    /rm -rf \//,
    /rm -rf ~/,
    /rm -rf \$HOME/,
    />\s*\/dev\/sda/,
    /dd if=.* of=\/dev\//,
    /mkfs\./,
    /DROP DATABASE/,
    /DROP TABLE.*CASCADE/,
    /git push --force.*(main|master)/,
    /git push -f.*(main|master)/,
    /: \$\{VAR:=\}; rm/,
]

const PRETTIER_EXTENSIONS = new Set(['ts', 'tsx', 'js', 'jsx', 'vue', 'json', 'css', 'scss'])

const FILE_TOOLS: ReadonlySet<string> = new Set(['read', 'edit', 'write'])
const EDIT_TOOLS: ReadonlySet<string> = new Set(['edit', 'write'])
const PATH_KEYS: readonly string[] = ['path', 'filePath']
const EXECUTION_SUCCEEDED = 'session.execution.succeeded'

// ---------------------------------------------------------------------------
// Optional layer — activates only when claudekit / python + security-guidance
// are present. Every call fails open, so the core keeps working without them.
// ---------------------------------------------------------------------------

const CLAUDEKIT = 'claudekit-hooks'
const SECURITY_DIR = `${process.env['HOME']}/.config/opencode/hooks/security-guidance`

// Only the regex pattern-warning layer of security-guidance is wanted; its
// LLM diff-review layers need an Anthropic API key and stay switched off.
const SECURITY_ENV: Record<string, string> = {
    ENABLE_CODE_SECURITY_REVIEW: '0',
    ENABLE_COMMIT_REVIEW: '0',
}

const CLAUDE_TOOL_NAMES: Record<string, string> = {
    read: 'Read',
    edit: 'Edit',
    write: 'Write',
}

const SELF_REVIEW_PROMPT = [
    'Bevor du abschließt — kritisches Self-Review deiner Änderungen:',
    '- Vollständigkeit: Funktionalität mit Platzhaltern/Stubs statt echter Logik versehen?',
    '- Code-Qualität: Duplizierte Logik, die extrahiert gehört?',
    '- Integration: Sollten neue Teile in sauberere Abstraktionen ausgelagert werden?',
    '- Konsistenz: Folgst du den bestehenden Mustern im Codebase?',
    'Behebe gefundene Probleme, bevor du fortfährst.',
].join('\n')

/**
 * Payload of OpenCode's `execute.before` tool hook. `input` holds the raw tool
 * arguments (`path`, `command`, `oldString`, ...) and is not validated by OpenCode
 * for plugins, so every field is read defensively.
 */
interface ToolBeforeEvent
{
    tool: string
    sessionID: string
    input: unknown
}

/**
 * Text block of a tool result, the part of the result the model reads.
 */
interface TextContent
{
    type: 'text'
    text: string
}

/**
 * Result of a completed tool call. Replacing `content` on the hook event changes
 * what the model sees as the tool's answer.
 */
interface ToolResult
{
    output?: unknown
    content?: string | ReadonlyArray<TextContent | { type: string }>
    metadata?: Record<string, unknown>
}

/**
 * Payload of OpenCode's `execute.after` tool hook, discriminated by `status`.
 * Only a completed call carries a mutable `result`.
 */
type ToolAfterEvent =
    | { tool: string; sessionID: string; input: unknown; status: 'completed'; result: ToolResult }
    | { tool: string; sessionID: string; input: unknown; status: 'error'; error: unknown }

/**
 * Server event as delivered by `ctx.event.subscribe()`; only the fields this
 * plugin reads. `location` is absent for events that are not bound to a directory.
 */
interface ServerEvent
{
    type: string
    location?: { directory?: string }
    data?: { sessionID?: string }
}

/**
 * Session API of the plugin context, reduced to the prompt call the self-review needs.
 */
interface SessionApi
{
    prompt(params: { sessionID: string; text: string }): Promise<unknown>
}

/**
 * The subset of the OpenCode 2 plugin context this plugin uses. Typed locally so
 * the plugin needs no installed `@opencode/plugin` package to load.
 */
interface PluginContext
{
    location: { directory: string }
    tool: {
        hook(name: 'execute.before', callback: (event: ToolBeforeEvent) => Promise<void>): Promise<unknown>
        hook(name: 'execute.after', callback: (event: ToolAfterEvent) => Promise<void>): Promise<unknown>
    }
    event: {
        subscribe(options: { types?: string[]; signal?: AbortSignal }): AsyncIterable<ServerEvent>
    }
    session: SessionApi
}

interface HookResult
{
    code: number
    stdout: string
    stderr: string
}

interface ReviewState
{
    edited: boolean
    inFlight: boolean
}

async function fileExists(path: string): Promise<boolean>
{
    try {
        await access(path, constants.F_OK)
        return true
    } catch {
        return false
    }
}

function getExtension(filePath: string): string
{
    const dot = filePath.lastIndexOf('.')
    if (dot === -1) {
        return ''
    }

    return filePath.slice(dot + 1).toLowerCase()
}

function extractOutput(error: unknown, maxLines: number): string
{
    if (!(error instanceof Error)) {
        return ''
    }

    const execError = error as { stdout?: string; stderr?: string }
    const combined = ((execError.stdout ?? '') + (execError.stderr ?? '')).trim()

    if (combined === '') {
        return ''
    }

    return combined.split('\n').slice(0, maxLines).join('\n')
}

function claudeToolName(tool: string): string
{
    return CLAUDE_TOOL_NAMES[tool] ?? tool
}

/**
 * Reads a string argument from untyped tool input.
 *
 * @param input Raw tool arguments as OpenCode passes them to the hook.
 * @param key Argument name, e.g. `path` or `newString`.
 * @return The value, or an empty string when the argument is missing or not a string.
 */
function stringField(input: unknown, key: string): string
{
    if (typeof input !== 'object' || input === null) {
        return ''
    }

    const value = (input as Record<string, unknown>)[key]

    return typeof value === 'string' ? value : ''
}

/**
 * Reads the target file of a file tool call. OpenCode 2 names the argument
 * `path`, OpenCode 1 named it `filePath`; both are accepted so a future rename
 * cannot silently switch the file guard and the post-edit checks off.
 *
 * @param input Raw tool arguments as OpenCode passes them to the hook.
 * @return The path as given by the model (relative or absolute), or an empty string.
 */
function filePathOf(input: unknown): string
{
    const path = stringField(input, 'path')

    return path !== '' ? path : stringField(input, 'filePath')
}

function guardBash(command: string): void
{
    for (const pattern of DANGEROUS_PATTERNS) {
        if (pattern.test(command)) {
            throw new Error(
                `Gefährliches Kommando blockiert: Pattern '${pattern.source}' erkannt. `
                + 'Bitte den Befehl manuell ausführen falls beabsichtigt.',
            )
        }
    }
}

/**
 * Formats a changed file in place with the project's own formatter.
 *
 * @param file Absolute path of the changed file.
 * @param cwd Project root; the formatter binaries are looked up there, because the
 *            OpenCode 2 server does not run with the project as working directory.
 */
async function formatOnSave(file: string, cwd: string): Promise<void>
{
    if (!await fileExists(file)) {
        return
    }

    const ext = getExtension(file)

    if (ext === 'php') {
        const fixer = join(cwd, 'vendor/bin/php-cs-fixer')
        if (await fileExists(fixer)) {
            await execFileAsync(fixer, ['fix', file, '--quiet'], { cwd })
        }
        return
    }

    if (PRETTIER_EXTENSIONS.has(ext)) {
        const prettier = join(cwd, 'node_modules/.bin/prettier')
        if (await fileExists(prettier)) {
            await execFileAsync(prettier, ['--write', file, '--log-level', 'silent'], { cwd })
        }
    }
}

/**
 * Runs PHPStan on a PHP file and returns its findings (empty when clean).
 *
 * @param file Absolute path of the changed file.
 * @param cwd Project root holding `vendor/bin/phpstan` and its configuration.
 */
async function phpstanCheck(file: string, cwd: string): Promise<string>
{
    if (getExtension(file) !== 'php') {
        return ''
    }

    const phpstan = join(cwd, 'vendor/bin/phpstan')

    if (!await fileExists(file) || !await fileExists(phpstan)) {
        return ''
    }

    try {
        await execFileAsync(phpstan, ['analyse', file, '--no-progress', '--error-format=raw'], { cwd })
        return ''
    } catch (error: unknown) {
        return extractOutput(error, 20)
    }
}

/**
 * Type-checks the project on .ts/.tsx changes and returns errors (empty when clean).
 *
 * @param file Absolute path of the changed file; only its extension decides whether to run.
 * @param cwd Project root holding `tsconfig.json` and `node_modules/.bin/tsc`.
 */
async function tscCheck(file: string, cwd: string): Promise<string>
{
    const ext = getExtension(file)
    if (ext !== 'ts' && ext !== 'tsx') {
        return ''
    }

    const tsc = join(cwd, 'node_modules/.bin/tsc')

    if (!await fileExists(tsc) || !await fileExists(join(cwd, 'tsconfig.json'))) {
        return ''
    }

    try {
        await execFileAsync(tsc, ['--noEmit', '--pretty', 'false'], { cwd })
        return ''
    } catch (error: unknown) {
        return extractOutput(error, 30)
    }
}

/**
 * Runs an optional external hook (`claudekit-hooks run <hook>` or the vendored
 * security-guidance python hook), feeding it the Claude-Code event payload on
 * stdin. Never rejects: a missing binary resolves to a no-op so the core keeps
 * working when the optional tooling is absent.
 */
function runExternalHook(command: string, args: string[], payload: unknown, env?: Record<string, string>): Promise<HookResult>
{
    return new Promise((resolve) => {
        const child = spawn(command, args, {
            stdio: ['pipe', 'pipe', 'pipe'],
            env: env !== undefined ? { ...process.env, ...env } : process.env,
        })

        let stdout = ''
        let stderr = ''
        let settled = false

        const finish = (result: HookResult): void => {
            if (settled) {
                return
            }

            settled = true
            resolve(result)
        }

        child.stdout.on('data', (chunk: Buffer) => {
            stdout += chunk.toString()
        })
        child.stderr.on('data', (chunk: Buffer) => {
            stderr += chunk.toString()
        })
        child.stdin.on('error', () => {})
        child.on('error', () => finish({ code: 0, stdout: '', stderr: '' }))
        child.on('close', (code: number | null) => finish({ code: code ?? 0, stdout, stderr }))

        child.stdin.end(JSON.stringify(payload))
    })
}

/**
 * Blocks access to sensitive files via claudekit's file-guard. That hook always
 * exits 0 and reports its verdict as JSON on stdout. Fails open on unparseable
 * output (claudekit not installed), so the core never blocks work without it.
 */
async function guardFileAccess(tool: string, filePath: string, cwd: string): Promise<void>
{
    const result = await runExternalHook(CLAUDEKIT, ['run', 'file-guard'], {
        hook_event_name: 'PreToolUse',
        tool_name: claudeToolName(tool),
        cwd,
        tool_input: { file_path: filePath },
    })

    let decision = ''
    let reason = ''

    try {
        const parsed = JSON.parse(result.stdout) as {
            hookSpecificOutput?: { permissionDecision?: string; permissionDecisionReason?: string }
        }
        decision = parsed.hookSpecificOutput?.permissionDecision ?? ''
        reason = parsed.hookSpecificOutput?.permissionDecisionReason ?? ''
    } catch {
        return
    }

    if (decision === 'deny') {
        throw new Error(reason !== '' ? reason : 'Zugriff durch file-guard blockiert.')
    }
}

/** Runs a claudekit PostToolUse check; returns its stderr message on exit != 0. */
async function claudekitCheck(hook: string, payload: unknown): Promise<string>
{
    const result = await runExternalHook(CLAUDEKIT, ['run', hook], payload)

    if (result.code !== 0) {
        return result.stderr.trim() !== '' ? result.stderr.trim() : result.stdout.trim()
    }

    return ''
}

/**
 * Runs the security-guidance regex pattern layer and returns its advisory text
 * when a dangerous pattern is detected. It reads `content` for write but
 * `new_string` for edit, so the payload field is chosen per tool.
 */
async function securityCheck(tool: string, filePath: string, changed: string, cwd: string): Promise<string>
{
    const toolInput = tool === 'edit'
        ? { file_path: filePath, new_string: changed }
        : { file_path: filePath, content: changed }

    const result = await runExternalHook(
        'bash',
        [`${SECURITY_DIR}/sg-python.sh`, `${SECURITY_DIR}/security_reminder_hook.py`],
        {
            hook_event_name: 'PostToolUse',
            tool_name: claudeToolName(tool),
            cwd,
            tool_input: toolInput,
        },
        SECURITY_ENV,
    )

    try {
        const parsed = JSON.parse(result.stdout) as {
            metrics?: { pattern_hits?: number }
            hookSpecificOutput?: { additionalContext?: string }
        }

        if ((parsed.metrics?.pattern_hits ?? 0) > 0) {
            return parsed.hookSpecificOutput?.additionalContext ?? ''
        }
    } catch {
        // not installed / no python / no findings — nothing to surface
    }

    return ''
}

/**
 * Every spelling under which a tool may access the given path, so the file guard
 * judges the file the tool really opens: the raw argument, the absolute path with
 * `~` expanded, and the symlink-free target when the file already exists.
 *
 * @param filePath Path argument as the model passed it.
 * @param projectRoot Base directory for relative paths, the same one the tools use.
 * @return Distinct path variants, the raw argument first.
 */
async function pathVariants(filePath: string, projectRoot: string): Promise<string[]>
{
    const expanded = filePath === '~' || filePath.startsWith('~/')
        ? join(homedir(), filePath.slice(1))
        : filePath
    const absolute = resolve(projectRoot, expanded)
    const variants = new Set<string>([filePath, absolute])

    try {
        variants.add(await realpath(absolute))
    } catch {
        // The file does not exist yet (write) — there is no link to follow.
    }

    return [...variants]
}

/**
 * Pre-execution guard: blocks dangerous shell commands and lets claudekit's
 * file-guard veto access to sensitive files. Throwing aborts the tool call and
 * reports the message to the model. Commands are checked for every tool that
 * passes a `command` argument, not only for a tool of a known name, so a renamed
 * shell tool stays guarded. Every known path argument is checked, so a call
 * carrying both keys cannot slip a second path past the guard.
 *
 * @param event Hook payload of the tool call about to run.
 * @param projectRoot Directory the plugin instance was loaded for; relative paths resolve against it.
 */
async function guardToolCall(event: ToolBeforeEvent, projectRoot: string): Promise<void>
{
    const command = stringField(event.input, 'command')

    if (command !== '') {
        guardBash(command)
    }

    if (!FILE_TOOLS.has(event.tool)) {
        return
    }

    for (const key of PATH_KEYS) {
        const filePath = stringField(event.input, key)

        if (filePath === '') {
            continue
        }

        for (const candidate of await pathVariants(filePath, projectRoot)) {
            await guardFileAccess(event.tool, candidate, projectRoot)
        }
    }
}

/**
 * Formats a file the model just changed, then runs the static checks on the
 * formatted result.
 *
 * @param tool `edit` or `write`; decides which changed text the checks receive.
 * @param input Raw tool arguments of the completed call.
 * @param projectRoot Directory the plugin instance was loaded for.
 * @return All findings joined into one text, or an empty string when every check is clean.
 */
async function collectEditWarnings(tool: string, input: unknown, projectRoot: string): Promise<string>
{
    const filePath = resolve(projectRoot, filePathOf(input))
    const newString = stringField(input, 'newString')
    const content = stringField(input, 'content')

    await formatOnSave(filePath, projectRoot)

    const postPayload = {
        hook_event_name: 'PostToolUse',
        tool_name: claudeToolName(tool),
        cwd: projectRoot,
        tool_input: { file_path: filePath },
    }

    const commentPayload = {
        ...postPayload,
        tool_input: { file_path: filePath, old_string: stringField(input, 'oldString'), new_string: newString },
    }

    const results = await Promise.all([
        phpstanCheck(filePath, projectRoot),
        tscCheck(filePath, projectRoot),
        claudekitCheck('check-any-changed', postPayload),
        tool === 'edit' ? claudekitCheck('check-comment-replacement', commentPayload) : Promise.resolve(''),
        securityCheck(tool, filePath, content !== '' ? content : newString, projectRoot),
    ])

    return results.filter((message) => message.trim() !== '').join('\n\n')
}

/**
 * Appends hook findings to a tool result so the model reads them with the tool's answer.
 *
 * @param result Result of the completed edit or write call.
 * @param warnings Findings text, never empty.
 * @return A copy of the result with the findings appended to its content.
 */
function withWarnings(result: ToolResult, warnings: string): ToolResult
{
    const text = `\n\n--- Statische Analyse (Hook-Warnungen) ---\n${warnings}`

    if (typeof result.content === 'string') {
        return { ...result, content: result.content + text }
    }

    const note: TextContent = { type: 'text', text }

    return { ...result, content: [...(result.content ?? []), note] }
}

/**
 * Tracks per session whether the model changed files, and asks for one
 * self-review after an execution that edited something. The review turn itself
 * never triggers another review, so the loop always ends after one round.
 */
class SelfReviewTracker
{
    private readonly states = new Map<string, ReviewState>()

    /**
     * @param session Session API used to send the review prompt.
     */
    public constructor(private readonly session: SessionApi)
    {
    }

    /**
     * Records that a file was edited in the session's current execution.
     *
     * @param sessionID Session the edit happened in.
     */
    public markEdited(sessionID: string): void
    {
        this.stateFor(sessionID).edited = true
    }

    /**
     * Called when an execution of the session finished successfully. Sends the
     * review prompt after an editing execution; clears the state after the
     * review execution and drops idle sessions so the map stays small.
     *
     * @param sessionID Session whose execution just succeeded.
     */
    public async onExecutionSucceeded(sessionID: string): Promise<void>
    {
        const state = this.stateFor(sessionID)

        if (state.inFlight || !state.edited) {
            this.states.delete(sessionID)
            return
        }

        state.edited = false
        state.inFlight = true

        try {
            await this.session.prompt({ sessionID, text: SELF_REVIEW_PROMPT })
        } catch {
            // Injection failed (e.g. API shape mismatch) — never break the session.
            this.states.delete(sessionID)
        }
    }

    private stateFor(sessionID: string): ReviewState
    {
        let state = this.states.get(sessionID)

        if (state === undefined) {
            state = { edited: false, inFlight: false }
            this.states.set(sessionID, state)
        }

        return state
    }
}

/**
 * Listens for finished executions of sessions in this plugin's directory and
 * hands them to the self-review tracker until the signal aborts.
 *
 * @param ctx Plugin context providing the server event stream.
 * @param tracker Self-review state of this plugin instance.
 * @param signal Aborted when the plugin unloads.
 */
function watchExecutions(ctx: PluginContext, tracker: SelfReviewTracker, signal: AbortSignal): void
{
    const projectRoot = ctx.location.directory

    void (async () => {
        try {
            for await (const event of ctx.event.subscribe({ types: [EXECUTION_SUCCEEDED], signal })) {
                const sessionID = event.data?.sessionID ?? ''
                const directory = event.location?.directory ?? projectRoot

                if (sessionID !== '' && directory === projectRoot) {
                    void tracker.onExecutionSucceeded(sessionID)
                }
            }
        } catch {
            // The stream rejects with an abort error when the plugin unloads.
        }
    })()
}

/**
 * agentic-webdev hooks for OpenCode 2: guards before tool calls, formatting and
 * static checks after edits, and one self-review after an editing execution.
 * Mirrors the Claude Code shell hooks in `adapters/claude/hooks/`.
 */
export default {
    id: 'agentic-webdev.hooks',

    /**
     * Registers the hooks for the directory this instance was loaded for.
     *
     * @param ctx OpenCode 2 plugin context.
     * @return Cleanup that stops the event subscription when the plugin unloads.
     */
    async setup(ctx: PluginContext): Promise<() => void>
    {
        const projectRoot = ctx.location.directory
        const tracker = new SelfReviewTracker(ctx.session)
        const controller = new AbortController()

        await ctx.tool.hook('execute.before', (event) => guardToolCall(event, projectRoot))

        await ctx.tool.hook('execute.after', async (event) => {
            if (event.status !== 'completed' || !EDIT_TOOLS.has(event.tool)) {
                return
            }

            if (filePathOf(event.input) === '') {
                return
            }

            tracker.markEdited(event.sessionID)

            const warnings = await collectEditWarnings(event.tool, event.input, projectRoot)

            if (warnings !== '') {
                event.result = withWarnings(event.result, warnings)
            }
        })

        watchExecutions(ctx, tracker, controller.signal)

        return () => controller.abort()
    },
}
