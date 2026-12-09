---
name: shopware-cms-elements
description: Use when building custom CMS elements or blocks for Shopware 6 Erlebniswelten (Shopping Experiences) — element registration, admin component and config, data resolver, and storefront template. Triggers on AbstractCmsElementResolver, CmsElementResolverInterface, shopware.cms.data_resolver, Shopware.Service('cmsService'), registerCmsElement, registerCmsBlock, initElementConfig, or shopping experience extensions.
---

# Shopware 6 — Custom CMS Elements

See `shopware-administration` for the admin side and the `shopware` skill for the map of Shopware skills. Docs:
<https://developer.shopware.com/docs/guides/plugins/plugins/content/cms/>.

A custom CMS element needs: a PHP data resolver (only if it loads data), its service registration, an admin
module (element, component, config, preview) and a storefront template.

## PHP Data Resolver

Extend `AbstractCmsElementResolver` and implement `getType()`, `collect()` and `enrich()`. Collect criteria in
`collect()` — Shopware batches the queries of all slots on the page — and map the results in `enrich()`.

```php
use Shopware\Core\Content\Cms\Aggregate\CmsSlot\CmsSlotEntity;
use Shopware\Core\Content\Cms\DataResolver\CriteriaCollection;
use Shopware\Core\Content\Cms\DataResolver\Element\AbstractCmsElementResolver;
use Shopware\Core\Content\Cms\DataResolver\Element\ElementDataCollection;
use Shopware\Core\Content\Cms\DataResolver\ResolverContext\ResolverContext;
use Shopware\Core\Content\Media\MediaDefinition;
use Shopware\Core\Framework\DataAbstractionLayer\Search\Criteria;

class TeaserCmsElementResolver extends AbstractCmsElementResolver
{
    public function getType(): string
    {
        return 'swag-teaser';
    }

    public function collect(CmsSlotEntity $slot, ResolverContext $resolverContext): ?CriteriaCollection
    {
        $mediaId = $slot->getFieldConfig()->get('media')?->getValue();

        if (!\is_string($mediaId) || $mediaId === '') {
            return null;
        }

        $criteriaCollection = new CriteriaCollection();
        $criteriaCollection->add('media_' . $slot->getUniqueIdentifier(), MediaDefinition::class, new Criteria([$mediaId]));

        return $criteriaCollection;
    }

    public function enrich(CmsSlotEntity $slot, ResolverContext $resolverContext, ElementDataCollection $result): void
    {
        $media = $result->get('media_' . $slot->getUniqueIdentifier())?->first();

        if ($media !== null) {
            $slot->setData($media);
        }
    }
}
```

- For plain text elements, extending core `TextCmsElementResolver` (constructor argument: `HtmlSanitizer`) reuses
  sanitising and mapping.
- DAL reads go into `collect()` (batched); external API calls and post-processing into `enrich()`. Avoid running
  your own repository queries per slot in `enrich()`.
- To change data of **existing** elements without replacing their resolver, subscribe to the CMS extension points
  `CmsSlotsDataCollectExtension` / `CmsSlotsDataEnrichExtension` / `CmsSlotsDataResolveExtension` (see
  `shopware-services`; check the `NAME` constant in core — the docs spell it inconsistently).

```php
// src/Resources/config/services.php
$services->set(TeaserCmsElementResolver::class)
    ->tag('shopware.cms.data_resolver');
```

The `shopware.cms.data_resolver` tag is required on every resolver.

## Admin Module

```
src/Resources/app/administration/src/module/sw-cms/elements/swag-teaser/
├── index.js            registerCmsElement() + component registration
├── component/index.js  rendering inside the editor
├── config/index.js     configuration modal
└── preview/index.js    tile in the element picker
```

```javascript
// elements/swag-teaser/index.js
Shopware.Component.register('cms-el-swag-teaser', () => import('./component'));
Shopware.Component.register('cms-el-config-swag-teaser', () => import('./config'));
Shopware.Component.register('cms-el-preview-swag-teaser', () => import('./preview'));

Shopware.Service('cmsService').registerCmsElement({
    name: 'swag-teaser',
    label: 'sw-cms.elements.swagTeaser.label',
    component: 'cms-el-swag-teaser',
    configComponent: 'cms-el-config-swag-teaser',
    previewComponent: 'cms-el-preview-swag-teaser',
    defaultConfig: {
        media: { source: 'static', value: null },
        title: { source: 'static', value: '' },
    },
});
```

```javascript
// elements/swag-teaser/config/index.js
import template from './cms-el-config-swag-teaser.html.twig';

export default {
    template,
    mixins: ['cms-element'],
    created() {
        this.initElementConfig('swag-teaser');
    },
};
```

```twig
{# cms-el-config-swag-teaser.html.twig — 6.7: Meteor components #}
<div class="cms-el-config-swag-teaser">
    <mt-text-field v-model="element.config.title.value" :label="$tc('sw-cms.elements.swagTeaser.title')" />
</div>
```

- `mixins: ['cms-element']` (string) provides `element`, config mapping and `initElementConfig()`; call
  `initElementConfig()` in **both** component and config.
- Single File Components (6.7.16+, experimental) use the `useCmsElement()` composable instead of the mixin.
- Inherited config values (e.g. product pages): wrap fields in `<sw-cms-inherit-wrapper>` to show and restore
  inheritance.
- Show fallback content in the editor component when config is empty, otherwise the element is invisible.

**Mapped values** (product / category pages):

```javascript
created() {
    this.initElementConfig('swag-teaser');
    const pageType = this.cmsPageState?.currentPage?.type ?? '';

    if (pageType === 'product_detail' && !this.element?.translated?.config?.title) {
        this.element.config.title.source = 'mapped';
        this.element.config.title.value = 'product.name';
    }
},
```

## Storefront Template

`src/Resources/views/storefront/element/cms-element-swag-teaser.html.twig`:

```twig
{% block element_swag_teaser %}
    <div class="cms-element-swag-teaser">
        {% if element.data %}
            {% sw_thumbnails 'cms-element-swag-teaser-image' with { media: element.data } %}
        {% endif %}
        <p>{{ element.config.title.value }}</p>
    </div>
{% endblock %}
```

Slot config: `element.config.*`; resolved data: `element.data`.

## Key Rules

- `registerCmsElement({ name })` must equal the resolver's `getType()` and the template file suffix.
- `source: 'static'` for entered values, `source: 'mapped'` for entity field paths.
- PHP config access: `$slot->getFieldConfig()->get('field')?->getValue()`.
- Admin code must be built with 6.7's Vite build and shipped (see `shopware-administration`).

## CMS Block

Blocks define layout (which element goes into which slot):

```javascript
Shopware.Service('cmsService').registerCmsBlock({
    name: 'swag-image-text-reversed',
    category: 'text-image',   // text | image | text-image | commerce | form | video | sidebar
    label: 'sw-cms.blocks.swagImageTextReversed.label',
    component: 'sw-cms-block-swag-image-text-reversed',
    previewComponent: 'sw-cms-preview-swag-image-text-reversed',
    defaultConfig: { marginBottom: '20px', marginTop: '20px', sizingMode: 'boxed' },
    slots: { left: 'text', right: 'image' },
});
```

Storefront: `src/Resources/views/storefront/block/cms-block-swag-image-text-reversed.html.twig`:

```twig
<div class="col-md-6">
    {% set element = block.slots.getSlot('left') %}
    {% sw_include '@Storefront/storefront/element/cms-element-' ~ element.type ~ '.html.twig' with { 'element': element } %}
</div>
<div class="col-md-6">
    {% set element = block.slots.getSlot('right') %}
    {% sw_include '@Storefront/storefront/element/cms-element-' ~ element.type ~ '.html.twig' with { 'element': element } %}
</div>
```
