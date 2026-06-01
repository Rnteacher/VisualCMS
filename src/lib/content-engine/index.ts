/**
 * Content Engine — public API.
 *
 * Re-exports all types and pure helpers.
 * No DB, no React, no Supabase, no server-only.
 */

export type {
  // Key aliases
  ContentTypeKey,
  ContentFieldKey,

  // Field types
  MvpContentFieldType,
  ContentFieldType,

  // Entry status
  ContentEntryStatus,

  // Field options (discriminated)
  ContentFieldOptions,
  TextFieldOptions,
  TextareaFieldOptions,
  RichTextFieldOptions,
  NumberFieldOptions,
  BooleanFieldOptions,
  DateFieldOptions,
  UrlFieldOptions,
  MediaFieldOptions,
  EmailFieldOptions,
  SelectChoice,
  SelectFieldOptions,
  MultiSelectFieldOptions,
  RelationFieldOptions,
  RepeaterFieldOptions,
  GalleryFieldOptions,

  // Core definitions
  ContentTypeDefinition,
  ContentFieldDefinition,

  // Entry and values
  ContentEntry,
  MediaFieldValueRef,
  RelationFieldValueRef,
  RepeaterItem,
  ContentFieldValuePayload,
  ContentFieldValue,
  ContentFieldValueMap,

  // Binding
  BindingFallbackPolicy,
  ContentFieldBinding,

  // Rendering context
  ContentRenderingContext,
} from "./types";

export {
  // Field type predicates
  isMvpContentFieldType,
  isKnownContentFieldType,

  // Content key helpers
  normalizeContentKey,
  isValidContentKey,

  // Field value payload
  createContentFieldValuePayload,

  // Widget prop → field type inference
  deriveFieldTypeFromWidgetProp,

  // Binding helpers
  buildBindingKey,
  resolveLiteralFallbackPolicy,
} from "./helpers";

// DB row types and mappers (pure — no server-only)
export type { ContentTypeRow, ContentFieldRow } from "./db-types";
export { mapContentTypeRow, mapContentFieldRow } from "./db-types";
export type { ContentTemplateBindingRow } from "./binding-db-types";
export {
  mapBindingFallbackPolicy,
  mapContentTemplateBindingRow,
} from "./binding-db-types";
export type { ContentEntryRow, ContentFieldValueRow } from "./entry-db-types";
export { mapContentEntryRow, mapContentFieldValueRow } from "./entry-db-types";

// Content template DB row types, mappers, and pure route-base helpers (pure — no server-only)
export type {
  ContentTemplateMode,
  ContentTemplateRow,
  ContentTemplate,
} from "./template-db-types";
export {
  mapContentTemplateRow,
  isValidRouteBase,
  isReservedRouteBase,
  normalizeRouteBase,
  RESERVED_ROUTE_BASES,
} from "./template-db-types";

// Section pattern DB row types, mapper, and pure helpers (pure — no server-only)
export type {
  SectionPatternRow,
  SectionPattern,
} from "./section-pattern-db-types";
export { mapSectionPatternRow } from "./section-pattern-db-types";
export type { SectionPatternIdFactory } from "./section-pattern-helpers";
export {
  normalizePatternName,
  normalizePatternCategory,
  isValidPatternName,
  isValidPatternCategory,
  cloneSectionsForPatternInsert,
} from "./section-pattern-helpers";

// Reusable component DB row types and mapper (pure — no server-only)
export type {
  ReusableComponentStatus,
  ReusableComponentRow,
  ReusableComponent,
} from "./reusable-component-db-types";
export { mapReusableComponentRow } from "./reusable-component-db-types";

// Site layout assignment DB row types and mapper (pure — no server-only)
export type {
  SiteLayoutSlot,
  SiteLayoutAssignmentScope,
  SiteLayoutAssignmentRow,
  SiteLayoutAssignment,
} from "./site-layout-assignment-db-types";
export { mapSiteLayoutAssignmentRow } from "./site-layout-assignment-db-types";

// Reusable component / site layout assignment pure helpers (no server-only)
export type { ReusableComponentLayoutValidation } from "./reusable-component-helpers";
export {
  normalizeReusableComponentName,
  normalizeReusableComponentCategory,
  isValidReusableComponentName,
  isValidReusableComponentCategory,
  isValidReusableComponentStatus,
  isValidSiteLayoutSlot,
  isValidSiteLayoutAssignmentScope,
  normalizeAssignmentRouteBase,
  isValidAssignmentRouteBase,
  isValidAssignmentPriority,
  validateReusableComponentLayoutJson,
} from "./reusable-component-helpers";
