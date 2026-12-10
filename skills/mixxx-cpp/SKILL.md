---
name: mixxx-cpp
description: Mixxx DJ software C++ development conventions, architecture patterns, rendergraph pitfalls, and build/test workflow
---

# Mixxx C++ Development

## Build & Test

```bash
# Build from the Mixxx checkout root (pin CC/CXX in case `cc` on PATH is not a compiler)
CC=/usr/bin/gcc CXX=/usr/bin/g++ cmake -S . -B build \
    -DCMAKE_BUILD_TYPE=Debug -DBUILD_TESTING=ON
cmake --build build -j$(( $(nproc) / 2 ))

# Incremental build (single target for fast iteration)
cmake --build build --target mixxx-lib   # library only, no link
cmake --build build --target mixxx       # full binary

# Run all tests
cd build && ctest --output-on-failure

# Run specific test suite
./build/mixxx-test --gtest_filter="BeatsBarTest.*"
```

**openSUSE specifics:** `BUILD_TESTING=ON` requires `gmock` package
(`zypper install gmock`), which provides `GTestConfig.cmake`.

## Architecture Patterns

### Waveform Rendering — Dual Backend (Both Must Be Updated)

Two rendering backends exist side-by-side. **When changing beat/waveform
rendering, both backends must be updated** — otherwise legacy widget users
see stale behavior.

| Backend | Base class | Drawing | Location |
|---|---|---|---|
| **allshader** | `rendergraph::GeometryNode` or `rendergraph::Node` | GPU geometry nodes, textures | `src/waveform/renderers/allshader/` |
| **legacy** | `WaveformRendererAbstract` | `QPainter` on `QPaintEvent` | `src/waveform/renderers/` |

**allshader renderers:**
- Use `UniColorMaterial` for solid colors, `TextureMaterial` for text/images
- `preprocess()` runs each frame before rendering; enable with `setUsePreprocess(true)` — available on both `GeometryNode` and `Node`
- Choose base class by geometry ownership pattern (see below)

**Legacy renderers:**
- Override `draw(QPainter*, QPaintEvent*)`
- Use `QLineF` vectors + `painter->drawLines()` for batch drawing

**QML bridge** (`src/qml/qmlwaveformrenderer.h/.cpp`):
- Factory classes with `QML_NAMED_ELEMENT(WaveformRendererXxx)`
- `Q_PROPERTY` with `NOTIFY` signal → connect to allshader renderer slots
- Use direct method pointer connects, not lambdas

### Rendergraph: Two Geometry Patterns

Choose the right base class and pattern depending on whether the renderer
owns a fixed geometry buffer or creates dynamic child nodes each frame.

#### Pattern 1: Fixed Geometry (e.g. WaveformRenderBeat)

Base class: `rendergraph::GeometryNode`

The renderer owns its own geometry buffer. Allocate zero vertices in the
constructor, resize each frame in `preprocess()`.

```cpp
// Constructor
WaveformRenderBeat::WaveformRenderBeat(...)
        : ::WaveformRendererAbstract(waveformWidget) {
    initForRectangles<UniColorMaterial>(0);  // REQUIRED — omitting causes crash
    setUsePreprocess(true);
}

// preprocess() — resize geometry each frame
geometry().allocate(numBeats);
VertexUpdater updater{geometry().vertexDataAs<Geometry::Point2D>()};
// ... fill vertices ...
markDirtyGeometry();
```

**CRITICAL:** A `GeometryNode` subclass that never calls
`initForRectangles<Material>()` will crash with SIGSEGV in
`rendergraph_gl::UniformsCache` — the material pointer `m_pMaterial` is
null when `BaseGeometryNode::resize()` runs.

#### Pattern 2: Dynamic Child Nodes (e.g. WaveformRenderBarCounter)

Base class: `rendergraph::Node`

The renderer creates and destroys child `GeometryNode`s each frame (e.g.
one per text label). No own geometry — only children.

```cpp
// Constructor — no initForRectangles, just enable preprocessing
WaveformRenderBarCounter::WaveformRenderBarCounter(...)
        : ::WaveformRendererAbstract(waveformWidget) {
    setUsePreprocess(true);
}

// preprocess() — remove all children, then re-create
void WaveformRenderBarCounter::preprocess() {
    removeAllChildNodes();  // clear previous frame

    for (...) {
        auto pNode = std::make_unique<GeometryNode>();
        pNode->initForRectangles<TextureMaterial>(1);
        // ... set texture, fill geometry ...
        appendChildNode(std::move(pNode));
    }
}
```

### GPU Text Rendering

Render text to QImage with QPainter, then upload as texture. For readability
against loud waveforms, draw a semi-transparent dark background first.

```cpp
const float devicePixelRatio = m_waveformRenderer->getDevicePixelRatio();
const int fontSize = static_cast<int>(10.0f * devicePixelRatio);
QFont font;
font.setPixelSize(fontSize);
font.setBold(true);

// Create QFontMetrics ONCE outside the loop
const QFontMetrics metrics(font);

// Per-label (inside loop):
const int textWidth = metrics.horizontalAdvance(text) + 8;
const int textHeight = metrics.height() + 4;

QImage image(textWidth, textHeight, QImage::Format_ARGB32_Premultiplied);
image.fill(Qt::transparent);
image.setDevicePixelRatio(devicePixelRatio);

QPainter painter(&image);
painter.setRenderHint(QPainter::Antialiasing);

// Dark background for contrast against waveform
const float bgPad = 2.0f * devicePixelRatio;
QRectF bgRect(bgPad, bgPad, textWidth - 2.0f * bgPad, textHeight - 2.0f * bgPad);
painter.setPen(Qt::NoPen);
painter.setBrush(QColor(0, 0, 0, 140));
painter.drawRoundedRect(bgRect, 2.0, 2.0);

// Text
painter.setFont(font);
painter.setPen(labelColor);
painter.drawText(image.rect(), Qt::AlignCenter, text);
painter.end();

// Upload to GPU
auto pNode = std::make_unique<GeometryNode>();
pNode->initForRectangles<TextureMaterial>(1);
dynamic_cast<TextureMaterial&>(pNode->material())
        .setTexture(std::make_unique<Texture>(pContext, image));
```

**Device pixel ratio rules:**
- Font sizes: multiply by DPR (`10.0f * devicePixelRatio`)
- Screen positions: round to device pixels, then divide back
  (`qRound(x * dpr) / dpr`)
- Image dimensions: use raw pixel counts; set `image.setDevicePixelRatio(dpr)`
- Label width/height on screen: divide image size by DPR

### Skin XML Configuration

> Authoring legacy XML/QSS skins (layout sizing, the fixed-height clipping trap,
> splitter panes, widgets, controls)? See the **`mixxx-skins`** skill — that is a
> separate, deep domain from this C++ reference.

Skin properties are read in `setup()` via `skinContext.selectString()`. Use
optional properties with graceful fallbacks:

```cpp
void WaveformRenderBeat::setup(const QDomNode& node, const SkinContext& skinContext) {
    m_color = QColor(skinContext.selectString(node, QStringLiteral("BeatColor")));
    m_color = WSkinColor::getCorrectColor(m_color).toRgb();

    // Optional property — falls back to existing color
    const QString downbeatStr = skinContext.selectString(
            node, QStringLiteral("DownbeatColor"));
    m_downbeatColor = downbeatStr.isEmpty()
            ? m_color
            : WSkinColor::getCorrectColor(QColor(downbeatStr)).toRgb();
}
```

**Skin XML side** (e.g. `waveform.xml`):
```xml
<BeatColor><Variable name="BeatColor"/></BeatColor>
<DownbeatColor><Variable name="DownbeatColor"/></DownbeatColor>
```

**Skin variable definition** (e.g. `skin.xml`, inside color scheme):
```xml
<SetVariable name="DownbeatColor">#cc8844</SetVariable>
```

### Widget Composition

Renderers are stacked in `src/waveform/widgets/allshader/waveformwidget.cpp`:
```cpp
addRenderer<allshader::WaveformRenderBeat>();      // beat lines
addRenderer<allshader::WaveformRenderBarCounter>(); // bar numbers
```
Each renderer draws its layer independently. Both **Play** and **Slip**
variants are registered (PositionSource::Play / PositionSource::Slip).

### Playhead & Position APIs

```cpp
// Current playback position in samples
const double truePosSample = m_waveformRenderer->getTruePosSample(positionType);

// Convert sample position → screen X coordinate
const double xPoint = m_waveformRenderer->transformSamplePositionInRendererWorld(
        samplePos, positionType);

// Visible range (for culling)
const double firstPos = m_waveformRenderer->getFirstDisplayedPosition(positionType);
const double lastPos = m_waveformRenderer->getLastDisplayedPosition(positionType);

// Convert normalized position → frame position
const auto framePos = mixxx::audio::FramePos::fromEngineSamplePos(
        normalizedPos * trackSamples);
```

### Beat System

- `src/track/beats.h` — `Beats` class with `BeatMarker` vector
- `Beats::ConstIterator` — iterate over beat positions
- `cfirstmarker()` — iterator to first beat marker
- `iteratorFrom(FramePos)` — iterator to first beat at or after position
- Beat-to-bar mapping: `globalBeatIndex = it - trackBeats->cfirstmarker()`
- Downbeat detection: `((globalBeatIndex % beatsPerBar) + beatsPerBar) % beatsPerBar == 0`
- The double-modulo handles negative indices (beats before first marker)
- Current beat at playhead: `iteratorFrom(playPos)`, then `--it` to get the beat we're currently on (not the next one)

### Protobuf Serialization

- `src/track/beats.proto` — BeatGrid and BeatMap messages
- New fields must be `optional` for backwards compatibility
- Serialize via `Beats::fromByteArray()` / `Beats::toByteArray()`

### Adding Preferences (Boolean Toggle)

Full pattern for adding a configurable boolean setting:

**1. `WaveformWidgetFactory` (central settings hub):**
```cpp
// .h — member, getter, setter, signal
bool m_showBarCounter;
bool getShowBarCounter() const { return m_showBarCounter; }
void setShowBarCounter(bool value);
// signals:
void showBarCounterChanged(bool value);

// .cpp — init, config load, setter
m_showBarCounter(true),  // in constructor init list

// Config load (in setup method):
int showBarCounter = m_config->getValueString(
        ConfigKey(kWaveformGroup, QStringLiteral("ShowBarCounter"))).toInt(&ok);
if (ok) {
    setShowBarCounter(static_cast<bool>(showBarCounter));
} else {
    m_config->setValue(ConfigKey(kWaveformGroup, QStringLiteral("ShowBarCounter")),
            m_showBarCounter);
}

// Setter:
void WaveformWidgetFactory::setShowBarCounter(bool value) {
    m_showBarCounter = value;
    if (m_config) {
        m_config->setValue(ConfigKey(kWaveformGroup, QStringLiteral("ShowBarCounter")),
                m_showBarCounter);
    }
    emit showBarCounterChanged(value);
}
```

**2. Renderer — connect to factory signal in constructor:**
```cpp
auto* pFactory = WaveformWidgetFactory::instance();
m_showBarCounter = pFactory->getShowBarCounter();
connect(pFactory, &WaveformWidgetFactory::showBarCounterChanged,
        this, &WaveformRenderBarCounter::setShowBarCounter);
```

**3. UI — checkbox in `.ui` file, slot in `DlgPrefWaveform`:**
- Add `QCheckBox` in `dlgprefwaveformdlg.ui`
- Connect in constructor, load in `slotUpdate()`, reset in `slotResetToDefaults()`
- Enable/disable in `updateEnableUntilMark()` (waveform acceleration check)

### Waveform Normalization Pipeline

The waveform rendering gain chain:
```
heightFactor = allGain * halfBreadth / 255.0f
pixelHeight  = heightFactor * sampleValue
```

Where `allGain` depends on the normalization setting:
- **Without normalization:** `allGain = getGain() * visualGain`
  - `getGain()` = `[deck]total_gain` ControlObject (includes ReplayGain, fader, pregain)
  - This is why loudness-normalized tracks appear as thin lines — ReplayGain reduces `getGain()`
- **With normalization:** `allGain = visualGain * kHeadroom * (255.0f / peak)`
  - `getGain()` is excluded entirely — the waveform fills the display regardless of ReplayGain
  - `kHeadroom = 0.85f` — 15% padding so peak samples don't touch edges
  - `peak` = max `filtered.all` value across the entire waveform data (uint8_t, 0-255)

**Peak scanning caches per-track** using `ConstWaveformPointer` identity comparison.
Scan iterates `i += 2` (left/right channels), seeded with `peak = 1.0f` to avoid division by zero.

**Signal flow for live toggling:**
1. `WaveformWidgetFactory::setNormalizeWaveform(bool)` emits `normalizeWaveformChanged`
2. `WaveformRendererSignalBase::setup()` connects to this signal
3. `getGains()` checks `m_normalizeWaveform` each frame — no restart needed

### Skin Color Compatibility

When rendering text labels on the waveform, skin colors vary dramatically:

| Skin | BarCounterColor | Character |
|---|---|---|
| Shade | `#b4191F24` (near-black) | Dark skin |
| Deere/Tango | `#b4ffffff` (white) | Light colors |
| LateNight default | `#999` (grey) | Medium |
| LateNight alt | `#ffffff` (white) | Light |

**Pattern for skin-aware text on dark backgrounds:**
```cpp
QColor textColor = m_color;  // from skin
if (textColor.lightnessF() < 0.65f) {
    textColor = QColor(255, 255, 255);  // fallback for dark skin colors
}
textColor.setAlpha(245);
```
This ensures readability against the semi-transparent dark background rectangle
while respecting light skin colors. Threshold 0.65 catches grey `#999` (lightness ~0.6).

### Translations

**Never touch `res/translations/*.ts` in a PR.** Maintainers update the translation
template and pull the translations from Transifex manually; the translations
themselves are done by humans there. PRs that edit `.ts` files get rejected in
review, and every upstream translation pull turns them into merge conflicts.

- Mark user-visible strings for translation in code only: `tr("...")` in C++,
  translatable text in `.ui` files. Write them in English.
- Do not run `lupdate` and do not commit generated `.ts`/`.qm` changes.
- A PR branch that already contains `.ts` edits: revert them in a separate commit
  (`git checkout <merge-base> -- res/translations`) before merging upstream.

## Code Style Quick Reference

| Element | Convention |
|---|---|
| Braces | Same-line (Google style) |
| Members | `m_camelCase`, pointers `m_pCamelCase` |
| Constants | `kPascalCase` |
| Strings | `QStringLiteral("...")` |
| Enums | `enum class` only |
| Memory | `std::make_unique` / `std::make_shared` / `make_parented` |
| Includes | matching header, system, Qt, library, local (blank-line separated) |
| Guards | `#pragma once` |
| Overrides | `override` always, no redundant `virtual` |
| Signals | Direct method pointer connects preferred over lambdas |
| Formatting | `clang-format` with project `.clang-format`; only format touched code |
| String locals | Always `const` (`const QString text = ...`) |

## PR Workflow

- Fork to personal GitHub (`fork` remote), upstream is `origin` (mixxxdj/mixxx)
- Target: bug fixes → stable branch (e.g. `2.5`), features → `main`
- Every commit must build independently
- Separate formatting commits from logic commits
- Post before/after screenshots for GUI changes
- CI must pass before merge
- Imperative mood commit messages: "Add feature" not "Added feature"

### Pre-PR Checklist

```bash
# 1. clang-format only on changed files (upstream has pre-existing violations)
clang-format --dry-run --Werror src/path/to/changed_file.cpp

# 2. Build with zero warnings on changed files
cmake --build build --target mixxx 2>&1 | grep 'warning:' | grep -v 'upstream_file'

# 3. Run relevant tests
cd build && ctest --output-on-failure -R TestSuiteName

# 4. No translation files in the diff (Transifex handles them)
git diff --stat origin/main...HEAD -- res/translations  # must be empty
```

### Multi-file Feature Checklist

When adding a new waveform feature, these files typically need changes:

1. **Allshader renderer** — `src/waveform/renderers/allshader/`
2. **Legacy renderer** — `src/waveform/renderers/` (if beat/visual change)
3. **Widget composition** — `src/waveform/widgets/allshader/waveformwidget.cpp`
4. **QML bridge** — `src/qml/qmlwaveformrenderer.h/.cpp`
5. **QML skin** — `res/qml/WaveformDisplay.qml`
6. **Factory settings** — `src/waveform/waveformwidgetfactory.h/.cpp` (if configurable)
7. **Preferences UI** — `src/preferences/dialog/dlgprefwaveform*`
8. **Legacy skins** — `res/skins/{LateNight,Deere,Shade,Tango}/*.xml`
9. **Tests** — `src/test/`

User-visible strings only need `tr()`; `res/translations/` is never part of the PR.
