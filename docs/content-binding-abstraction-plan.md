# Content Binding Abstraction Plan

## 1. Purpose

This plan prepares the widget-prop binding UI for reuse before adding a second
binding target. Phase 6J does not add new binding targets, does not implement
`hero.subheading`, and does not change runtime binding resolution.

The immediate goal is to avoid copying `HeadingBindingPanel` for every future
widget prop. The current `hero.heading -> text` vertical slice should remain
stable while the binding UI is separated into reusable state/action logic and a
small reusable panel contract.

## 2. Current Binding Panel Responsibilities

`HeadingBindingPanel` currently owns the full inspector binding flow for one
field:

- Fetches existing bindings for `pageId`, `widgetId`, and `propPath`.
- Renders the unbound state.
- Loads content types for the picker.
- Loads compatible fields for the selected content type.
- Creates a page binding.
- Deletes an existing page binding.
- Loads entries for the bound content type.
- Tracks selected entry state locally.
- Fetches values for the selected entry.
- Displays the resolved value preview when the bound field has a string value.
- Builds the edit-entry link.
- Builds the preview-with-entry link.
- Handles loading, empty, and error states for binding, picker, entries, and
  resolved values.

## 3. What Is Specific To `hero.heading`

The current implementation is intentionally narrow:

- Widget type: `hero`.
- Prop path: `heading`.
- Compatible field type: `text`.
- Placement: directly below the Hero heading input.
- Labels: all copy is written for the heading binding use case.
- Runtime resolver: `applyHeroHeadingBindingsToLayout` only patches Hero
  widgets with `propPath === "heading"`.
- Literal fallback: the normal Hero heading input remains the fallback layer.

## 4. What Is Reusable

Most of the panel behavior is not actually heading-specific:

- Binding fetch by `pageId`, `widgetId`, and `propPath`.
- Binding create/delete requests.
- Content type picker.
- Compatible field picker.
- Entry selector for the selected content type.
- Resolved value fetch for a selected entry.
- Resolved value preview.
- Edit-entry link generation.
- Preview-with-entry link generation.
- Loading, empty, and error state handling.

## 5. Proposed Abstraction: `useFieldBinding`

Suggested file:

`src/components/admin/pages/inspector/bindings/useFieldBinding.ts`

Suggested input:

```ts
type UseFieldBindingInput = {
  pageId: string;
  widgetId: string;
  propPath: string;
  fieldType: string;
  pageSlug?: string;
  selectedEntryId?: string | null;
  onSelectedEntryChange?: (entryId: string | null) => void;
};
```

Suggested output:

```ts
type UseFieldBindingResult = {
  status: "loading" | "ready" | "error";
  binding: PageContentBinding | null;
  contentTypes: ContentTypePickerItem[];
  fields: ContentFieldPickerItem[];
  entries: ContentEntryPickerItem[];
  selectedContentTypeKey: string;
  selectedFieldKey: string;
  selectedEntryId: string;
  resolvedValue: string | null;
  setSelectedContentTypeKey: (key: string) => void;
  setSelectedFieldKey: (key: string) => void;
  setSelectedEntryId: (entryId: string) => void;
  createBinding: () => Promise<void>;
  deleteBinding: () => Promise<void>;
  refetchBinding: () => Promise<void>;
  refetchResolvedValue: () => Promise<void>;
  previewUrl: string | null;
  editEntryUrl: string | null;
  errors: {
    binding?: string;
    picker?: string;
    entries?: string;
    value?: string;
    save?: string;
    remove?: string;
  };
  loading: {
    binding: boolean;
    contentTypes: boolean;
    fields: boolean;
    entries: boolean;
    value: boolean;
    saving: boolean;
    removing: boolean;
  };
};
```

Hook constraints:

- Uses `fetch` only.
- Does not import Supabase.
- Does not read or mutate editor layout.
- Does not interact with dirty state.
- Does not change widget props.
- Keeps literal widget props as the fallback layer.
- Accepts optional controlled `selectedEntryId` later without requiring global
  entry context now.

## 6. Proposed Abstraction: `WidgetPropBindingPanel`

Suggested file:

`src/components/admin/pages/inspector/bindings/WidgetPropBindingPanel.tsx`

Suggested props:

```ts
type WidgetPropBindingPanelProps = {
  pageId: string;
  widgetId: string;
  propPath: string;
  fieldType: string;
  pageSlug?: string;
  label: string;
  literalFallbackLabel?: string;
  emptyValueLabel?: string;
  selectedEntryId?: string | null;
  onSelectedEntryChange?: (entryId: string | null) => void;
  children?: React.ReactNode;
};
```

Responsibilities:

- Render bound/unbound state.
- Render the binding chip.
- Render bind and unbind controls.
- Render content type and compatible field pickers.
- Render entry selector.
- Render resolved value preview.
- Render edit-entry and preview-with-entry links.
- Surface loading and error states from `useFieldBinding`.

The component should not know about Hero-specific props. A thin
`HeadingBindingPanel` compatibility wrapper can remain and pass:

- `propPath="heading"`
- `fieldType="text"`
- Hero heading-specific labels

## 7. Page-Level Active Entry Context

There are three possible scopes for selected entry state:

### Option A - Panel-Local Selected Entry

Each binding panel owns its selected entry. This matches the current
implementation and is safest while only one binding target exists.

Tradeoff: multiple bound fields could each show a different selected entry,
which may confuse authors later.

### Option B - Inspector-Level Selected Entry By Content Type

The inspector owns a map like `selectedEntryByContentTypeKey`. All bound fields
for `project` share the same selected entry while the selected widget is open.

Tradeoff: better coherence inside the inspector, but state resets when the
widget or page is reloaded unless it is promoted further.

### Option C - Page/Editor-Level Active Entry Context

The editor shell owns the active entry context and all panels read from it. This
would make preview links and resolved-value previews consistent across the whole
page.

Tradeoff: larger editor-state API and more design decisions before the UI model
is settled.

Recommendation: do not implement global context yet. Design `useFieldBinding`
and `WidgetPropBindingPanel` so `selectedEntryId` can later be controlled from a
parent via `selectedEntryId` and `onSelectedEntryChange`.

## 8. Resolver Extension Model

Current runtime resolution is intentionally specific:

- `resolvePageBindingsForEntry` loads bindings and entry values.
- `applyHeroHeadingBindingsToLayout` patches only `hero.heading`.

Future resolution should move toward a small mapping table:

```ts
type BindingTargetDefinition = {
  widgetType: string;
  propPath: string;
  fieldTypes: string[];
  apply: (props: unknown, value: string) => unknown;
};
```

Example future mappings:

| Target | Field type | Apply behavior |
|--------|------------|----------------|
| `hero.heading` | `text` | `props.heading = value` |
| `hero.subheading` | `text` / `textarea` | `props.subheading = value` |
| `cta.heading` | `text` | `props.heading = value` |
| `cta.body` | `textarea` | `props.body = value` |

Do not implement this resolver refactor in Phase 6J. It should come only after
the binding UI abstraction is stable.

## 9. Phase 6J Implementation Option

### Option 1 - Docs-Only

Create this plan only. Leave `HeadingBindingPanel` unchanged.

Pros:

- No behavior risk.
- No need for browser admin QA.
- Keeps the working vertical slice stable.
- Gives the owner a clear contract to approve before another implementation
  step.

### Option 2 - Light Refactor

Extract `useFieldBinding` from `HeadingBindingPanel` while keeping the rendered
UI identical. Do not add a second target and do not change the resolver.

Pros:

- Removes the largest duplication risk before adding any target.
- Gives the next target a reusable foundation.

Risk:

- `HeadingBindingPanel` currently combines many request flows and local UI
  states. Without authenticated browser QA, even a careful extraction could
  introduce subtle stale-state or loading-state regressions.

Recommendation for Phase 6J: choose Option 1, docs-only. Extract the hook in
the next phase as a focused implementation task with full automated validation
and, ideally, authenticated browser QA.

## 10. Future Phase 6K

If Phase 6J remains docs-only, Phase 6K should:

1. Extract `useFieldBinding` from `HeadingBindingPanel`.
2. Keep `HeadingBindingPanel` rendering behavior unchanged.
3. Preserve `hero.heading -> text` as the only binding target.
4. Run full TypeScript/build validation and route/browser QA where possible.

After that:

1. Add `WidgetPropBindingPanel` as a thin reusable UI wrapper.
2. Keep `HeadingBindingPanel` as a compatibility wrapper.
3. Only then consider adding `hero.subheading`.

## 11. Non-Goals

Phase 6J explicitly does not include:

- New binding targets.
- New routes.
- DB migrations.
- Template, single, archive, or listing routing.
- Content Engine schema changes.
- Runtime resolver expansion.
- Public renderer changes.
- Widget schema changes.
- UI redesign.
- Entry creation inside the inspector.
- Packages.

## 12. Open Questions For Owner

- Should active entry context become page-level before the second bound prop?
- Should `textarea` become a separate field type before binding subheading?
- Should resolved value preview appear for every bound field?
- Should the entry selector live once per inspector instead of once per field?
- Should the next target be `hero.subheading` or a different widget prop?
- Should browser admin auth QA be solved before expanding bindings?
- Should binding management eventually live in the Advanced tab while field-level
  bound-state indicators remain in Content?
- Should entry preview context be saved in the editor URL, local UI state, or not
  persisted at all?

## 13. Recommendation

Do not add `hero.subheading` yet. First extract or plan the binding abstraction
so the next binding target reuses the same fetch/state/action model instead of
copying `HeadingBindingPanel`.

Recommended sequence:

1. Phase 6J: this docs-only abstraction plan.
2. Phase 6K: extract `useFieldBinding`, no behavior change.
3. Phase 6L: add `WidgetPropBindingPanel`, keep `HeadingBindingPanel` as a
   wrapper.
4. Phase 6M: add the second binding target only after the abstraction survives
   validation.

This keeps the current vertical slice stable while reducing the risk of
duplicated binding UI logic.
