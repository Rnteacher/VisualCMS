/**
 * Content Engine — type-only foundation.
 *
 * Pure TypeScript types.  No DB, no UI, no routes, no React, no Supabase.
 * Every type here is a plain data shape or string-literal union.
 *
 * Conventions:
 *   - IDs are UUIDs (string).  Optional when not yet persisted (draft objects).
 *   - "Key" fields are ASCII snake_case strings — machine identifiers.
 *   - "Label" fields are human-readable (Hebrew allowed).
 *   - Fields with `?` on optional IDs indicate the object may be in-memory
 *     before its first DB write.
 */

// ---------------------------------------------------------------------------
// Key types
// ---------------------------------------------------------------------------

/**
 * Machine key for a content type.  ASCII snake_case, e.g. `"project"`,
 * `"person"`, `"staff_member"`.
 */
export type ContentTypeKey = string;

/**
 * Machine key for a content field within a content type.  ASCII snake_case,
 * e.g. `"title"`, `"body"`, `"main_image"`.
 */
export type ContentFieldKey = string;

// ---------------------------------------------------------------------------
// Field types
// ---------------------------------------------------------------------------

/**
 * MVP content field types — available in the first DB phase.
 */
export type MvpContentFieldType =
  | "text"       // single-line string
  | "textarea"   // multi-line plain text
  | "richText"   // sanitised HTML (same payload as RichTextWidget)
  | "number"     // numeric value
  | "boolean"    // true / false flag
  | "date"       // ISO date string, no time component
  | "url"        // absolute or root-relative URL
  | "media";     // reference to media_assets.id (UUID)

/**
 * Full set of content field types, including ones deferred to later phases.
 *
 * Add new values here when a later phase introduces them; never add them
 * directly to MvpContentFieldType (that union is the gated MVP set).
 */
export type ContentFieldType =
  | MvpContentFieldType
  | "email"        // email address string
  | "select"       // single choice from a fixed list
  | "multiSelect"  // multiple choices from a fixed list
  | "relation"     // reference to another content entry
  | "repeater"     // array of sub-field groups
  | "gallery";     // repeater of media references

// ---------------------------------------------------------------------------
// Content entry status
// ---------------------------------------------------------------------------

export type ContentEntryStatus = "draft" | "published" | "archived";

// ---------------------------------------------------------------------------
// Field options (discriminated by field type)
// ---------------------------------------------------------------------------

/** Options for `text` fields — no extra configuration needed at MVP. */
export interface TextFieldOptions {
  fieldType: "text";
  maxLength?: number;
}

/** Options for `textarea` fields. */
export interface TextareaFieldOptions {
  fieldType: "textarea";
  maxLength?: number;
}

/** Options for `richText` fields. */
export interface RichTextFieldOptions {
  fieldType: "richText";
}

/** Options for `number` fields. */
export interface NumberFieldOptions {
  fieldType: "number";
  min?: number;
  max?: number;
  integer?: boolean;
}

/** Options for `boolean` fields. */
export interface BooleanFieldOptions {
  fieldType: "boolean";
}

/** Options for `date` fields. */
export interface DateFieldOptions {
  fieldType: "date";
  min?: string; // ISO date
  max?: string; // ISO date
}

/** Options for `url` fields. */
export interface UrlFieldOptions {
  fieldType: "url";
  allowRelative?: boolean;
}

/**
 * Options for `media` fields.
 * Restricts which MIME kind(s) are valid — undefined means any media asset.
 */
export interface MediaFieldOptions {
  fieldType: "media";
  accept?: string[]; // e.g. ["image/*"], ["application/pdf"]
}

/** Options for `email` fields. */
export interface EmailFieldOptions {
  fieldType: "email";
}

/** A single named choice for select / multiSelect fields. */
export interface SelectChoice {
  value: string;
  label: string;
}

/** Options for `select` fields. */
export interface SelectFieldOptions {
  fieldType: "select";
  choices: SelectChoice[];
}

/** Options for `multiSelect` fields. */
export interface MultiSelectFieldOptions {
  fieldType: "multiSelect";
  choices: SelectChoice[];
  maxSelections?: number;
}

/**
 * Options for `relation` fields.
 * Must reference a concrete content type by its key.
 */
export interface RelationFieldOptions {
  fieldType: "relation";
  targetContentTypeKey: ContentTypeKey;
}

/** Options for `repeater` fields (sub-field group definitions). */
export interface RepeaterFieldOptions {
  fieldType: "repeater";
  subFields: Array<{
    key: ContentFieldKey;
    label: string;
    fieldType: MvpContentFieldType; // repeater sub-fields limited to MVP types
  }>;
  maxItems?: number;
}

/** Options for `gallery` fields (repeater of media references). */
export interface GalleryFieldOptions {
  fieldType: "gallery";
  accept?: string[];
  maxItems?: number;
}

/**
 * Discriminated union of all field-type options.
 * Use `options.fieldType` to narrow to the correct shape.
 */
export type ContentFieldOptions =
  | TextFieldOptions
  | TextareaFieldOptions
  | RichTextFieldOptions
  | NumberFieldOptions
  | BooleanFieldOptions
  | DateFieldOptions
  | UrlFieldOptions
  | MediaFieldOptions
  | EmailFieldOptions
  | SelectFieldOptions
  | MultiSelectFieldOptions
  | RelationFieldOptions
  | RepeaterFieldOptions
  | GalleryFieldOptions;

// ---------------------------------------------------------------------------
// Content Type Definition
// ---------------------------------------------------------------------------

/**
 * A content type — a named kind of structured content.
 *
 * Examples: `project`, `person`, `article`, `event`, `room`, `equipment`.
 *
 * `id` is optional here so that in-flight types (created via editor gestures
 * before the first DB write) can share this shape.
 */
export interface ContentTypeDefinition {
  /** UUID primary key.  Optional before first persist. */
  id?: string;
  /** Scopes this type to a site. */
  siteId?: string;
  /** ASCII snake_case machine key.  Unique per site. */
  key: ContentTypeKey;
  /** Human-readable display label (Hebrew allowed). */
  label: string;
  /** Optional description shown in admin UI. */
  description?: string;
}

// ---------------------------------------------------------------------------
// Content Field Definition
// ---------------------------------------------------------------------------

/**
 * A typed field slot on a content type.
 *
 * The `contentTypeId` and `contentTypeKey` are both optional here for
 * the same reason `id` is optional on `ContentTypeDefinition`: a field
 * may be constructed in memory before being written to the DB.  At least
 * one of the two must be set on persisted rows.
 */
export interface ContentFieldDefinition {
  /** UUID primary key.  Optional before first persist. */
  id?: string;
  /** Scopes this field to a site (inherited from the content type). */
  siteId?: string;
  /** UUID FK → content_types.id.  Set once persisted. */
  contentTypeId?: string;
  /** Denormalised key of the parent content type.  Convenient for rendering. */
  contentTypeKey?: ContentTypeKey;
  /** ASCII snake_case key unique within the content type. */
  key: ContentFieldKey;
  /** Human-readable display label (Hebrew allowed). */
  label: string;
  /** The field's data type. */
  fieldType: ContentFieldType;
  /** Whether the field must have a value on every entry. Default false. */
  required?: boolean;
  /**
   * Per-field-type configuration.  The `options.fieldType` discriminant
   * must match this field's `fieldType`.
   */
  options?: ContentFieldOptions;
  /**
   * Author-defined display order within the entry editor.
   * Lower numbers appear first.  Undefined = append order.
   */
  sortOrder?: number;
}

// ---------------------------------------------------------------------------
// Content Entry
// ---------------------------------------------------------------------------

/**
 * A single record of a content type.
 *
 * Examples: one project entry ("Solar Lab 2026"), one person entry
 * ("Yael Cohen"), one event entry ("Showcase Night").
 *
 * Field values are stored separately as `ContentFieldValue` rows (see §5
 * of the architecture plan for the two storage-shape options).
 */
export interface ContentEntry {
  /** UUID primary key.  Optional before first persist. */
  id?: string;
  /** Scopes this entry to a site. */
  siteId?: string;
  /** UUID FK → content_types.id. */
  contentTypeId?: string;
  /** Denormalised content type key for rendering without a join. */
  contentTypeKey?: ContentTypeKey;
  /**
   * URL-friendly slug.  Unique per content type when set.
   * If absent, the entry has no direct URL.
   */
  slug?: string;
  /** Denormalised display title.  Always required for list views. */
  title: string;
  /** Publication state of the entry. */
  status: ContentEntryStatus;
  /** ISO timestamp from the stored row. Optional for in-memory draft objects. */
  createdAt?: string;
  /** ISO timestamp from the stored row. Optional for in-memory draft objects. */
  updatedAt?: string;
}

// ---------------------------------------------------------------------------
// Content Field Value payload
// ---------------------------------------------------------------------------

/** Reference payload for `media` field values. */
export interface MediaFieldValueRef {
  kind: "media";
  /** UUID FK → media_assets.id */
  mediaAssetId: string;
}

/** Reference payload for `relation` field values. */
export interface RelationFieldValueRef {
  kind: "relation";
  /** UUID FK → content_entries.id */
  entryId: string;
  /** Denormalised for display without an extra query. */
  contentTypeKey?: ContentTypeKey;
  /** Denormalised title for display. */
  entryTitle?: string;
}

/** A single item within a `repeater` or `gallery` field value. */
export type RepeaterItem = Record<ContentFieldKey, ContentFieldValuePayload>;

/**
 * The actual stored value payload for a single field on a single entry.
 *
 * - text / textarea / richText / email / url / date: string
 * - number: number
 * - boolean: boolean
 * - media: MediaFieldValueRef
 * - relation: RelationFieldValueRef
 * - select: string (must match a choice.value)
 * - multiSelect: string[]
 * - repeater: RepeaterItem[]
 * - gallery: MediaFieldValueRef[]
 * - null: field has no value (valid when required === false)
 */
export type ContentFieldValuePayload =
  | string
  | number
  | boolean
  | null
  | MediaFieldValueRef
  | RelationFieldValueRef
  | string[]          // multiSelect
  | RepeaterItem[]    // repeater
  | MediaFieldValueRef[]; // gallery

// ---------------------------------------------------------------------------
// Content Field Value (stored row)
// ---------------------------------------------------------------------------

/**
 * One persisted field value — one entry × one field.
 *
 * Corresponds to a row in `content_field_values` (Shape A from the plan).
 * `entryId`, `fieldId`, and `fieldKey` are optional here so that
 * in-memory draft values share the same shape before their first write.
 */
export interface ContentFieldValue {
  /** UUID primary key.  Optional before first persist. */
  id?: string;
  /** Scopes this value to a site. */
  siteId?: string;
  /** UUID FK → content_entries.id. */
  entryId?: string;
  /** UUID FK → content_fields.id. */
  fieldId?: string;
  /** Denormalised field key for rendering without a join. */
  fieldKey?: ContentFieldKey;
  /** The stored value.  Type-checked against the field's `fieldType`. */
  value: ContentFieldValuePayload;
}

// ---------------------------------------------------------------------------
// Field Value map (keyed by field key)
// ---------------------------------------------------------------------------

/**
 * A map of field values for a single entry, keyed by `ContentFieldKey`.
 *
 * Used by `ContentRenderingContext` and helpers that resolve bound widget
 * props at render time.
 */
export type ContentFieldValueMap = Record<ContentFieldKey, ContentFieldValuePayload>;

// ---------------------------------------------------------------------------
// Content Field Binding
// ---------------------------------------------------------------------------

/**
 * Fallback policy when a binding exists but the entry has no value for
 * the bound field.
 *
 * - `"literal"` (default): use the widget's literal prop value.
 * - `"hide"`:  suppress the widget entirely when no value is available.
 *
 * This is a per-binding setting, not a global one.  At MVP only `"literal"`
 * is supported; `"hide"` is reserved for a later phase.
 */
export type BindingFallbackPolicy = "literal" | "hide";

/**
 * A persisted binding between a widget prop and a content field.
 *
 * Lives in `content_template_bindings` — entirely outside `WidgetInstance`
 * and `pages.layout`.  The widget schema is unchanged by the binding system.
 *
 * One of `templateId` / `pageId` must be set on a persisted row (enforced by
 * a DB CHECK constraint); both are optional here so in-memory bindings from
 * the editor can be built before the first write.
 */
export interface ContentFieldBinding {
  /** UUID primary key.  Optional before first persist. */
  id?: string;
  /** Scopes this binding to a site. */
  siteId?: string;
  /**
   * UUID FK → content_templates.id.
   * Set when the binding belongs to a first-class template object.
   */
  templateId?: string;
  /**
   * UUID FK → pages.id.
   * Set during the transitional phase where content bindings are stored
   * against page rows rather than separate template objects.
   */
  pageId?: string;
  /**
   * The widget instance ID within the layout — matches `WidgetInstance.id`.
   */
  widgetId: string;
  /**
   * The prop name being bound, e.g. `"heading"`, `"backgroundMediaAssetId"`.
   * Matches a key in the widget's props object.
   */
  propPath: string;
  /** UUID FK → content_types.id. */
  contentTypeId?: string;
  /** Denormalised content type key for rendering without a join. */
  contentTypeKey?: ContentTypeKey;
  /** UUID FK → content_fields.id. */
  fieldId?: string;
  /** Denormalised field key for rendering without a join. */
  fieldKey?: ContentFieldKey;
  /**
   * What to do when the binding exists but the entry has no value for
   * the bound field.  Defaults to `"literal"` if absent.
   */
  fallbackPolicy?: BindingFallbackPolicy;
}

// ---------------------------------------------------------------------------
// Content Rendering Context
// ---------------------------------------------------------------------------

/**
 * Request-scoped runtime context passed to the content-aware renderer.
 *
 * Built server-side from URL params + DB queries.  Never serialised to the
 * client.  Not a stored record — constructed fresh per request.
 */
export interface ContentRenderingContext {
  /** The content type this template / page is rendering for. */
  contentType: ContentTypeDefinition;
  /** The concrete entry being rendered. */
  entry: ContentEntry;
  /**
   * Resolved field values for the entry, keyed by field key.
   * Fields with no stored value are absent (not `null`) — callers must use
   * `?? literal_prop` when reading from this map.
   */
  fieldValues: ContentFieldValueMap;
  /**
   * All bindings for this template or page layout, keyed by
   * `buildBindingKey(binding)`.
   *
   * Using a map allows O(1) lookup per (widgetId, propPath) pair in the
   * renderer without scanning all bindings.
   */
  bindings: Record<string, ContentFieldBinding>;
}
