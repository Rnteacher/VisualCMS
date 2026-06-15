# Contact Form Widget — Phase F1

**Phase:** F1 (Master Implementation Plan Track F · unblocks P3-G1) · **Date:** 2026-06-13
**Status:** **Complete (MVP).** New `form` leaf widget — a plain HTML contact form, **zero client JS**,
Netlify-Forms compatible. Built-in submissions store deferred (needs a migration → owner approval).

A new **form** leaf widget renders a real HTML `<form>` that POSTs/GETs to an **author-configured
`action`** URL. It is fully functional with scripting off (native HTML5 validation + a real submit
target) and is **Netlify-Forms compatible** — which is exactly how the chamama benchmark's contact
form works. This unblocks **P3-G1** (the biggest benchmark blocker).

## Design — migration-free by construction

A contact form normally needs somewhere to put submissions (a DB table = migration) or an email
service (a package) — both gated on owner approval. This MVP sidesteps that: the form posts to an
**author-supplied endpoint** (Netlify Forms / Formspree / a custom URL), so it ships **no migration
and no package** while being faithful to the benchmark.

- **Pure HTML + native validation.** `required`, `type="email"`, etc. validate in-browser with zero
  JS. JS-off ⇒ the form still submits to its action.
- **Netlify-Forms compatible.** Optional `netlify` emits `data-netlify="true"`, a hidden
  `form-name`, and (with the honeypot on) `netlify-honeypot="bot-field"`.
- **Spam honeypot.** Optional hidden `bot-field` (visually `hidden`, `tabindex=-1`) — bots fill it,
  real users don't.
- **Safe action.** The action URL is sanitised with the shared `wrapper-link.sanitizeHref` allowlist
  (relative/anchor/http(s)/mailto/tel; `javascript:`/`data:`/`//`/backslash/control-bytes rejected →
  empty, which posts to the same page = the Netlify default).
- **Safe field names.** `sanitizeFieldName` slugs labels into valid `name` tokens; auto-derived from
  the label when blank.
- **Field types:** `text | email | tel | textarea | select | checkbox`; `select` carries a bounded,
  de-blanked options list. Labels associated via `htmlFor`/`id`. RTL. Theme-var styling.

## Shipped

- **Model (`src/lib/grid-cms/form-utils.ts`, pure)** — `FORM_FIELD_TYPES`, `FORM_METHODS`,
  `MAX_FORM_FIELDS=12`/`MAX_FORM_OPTIONS=12`, id-gen, `sanitizeFieldName`, `normalizeFormMethod`,
  `normalizeFormProps`, field ops (add/remove/move/update — type→select seeds/clears options),
  select-option ops, `setFormOption`, `deepCloneFormProps`, `createDefaultFormProps`
  (name+email+message, honeypot on).
- **Schema** — `FormField` / `FormFieldType` / `FormMethod` / `FormWidgetProps`; `"form"` in the
  `WidgetType` union + `WidgetPropsMap`.
- **Registry / render** — `widgets.ts` entry (factory-seeded defaults in `defaults.ts`); `FormWidget`
  + `WidgetRenderer` case; deep-clone branch in `editor-utils.ts`; `WidgetPartialProps` union
  extended (also added the previously-missing Alert/Pricing members for correctness).
- **Authoring** — `FormContentEditor` (action/method/submit-label/honeypot/netlify+form-name;
  per-field type/label/name/placeholder/required, select-option add/remove, reorder/remove field)
  wired into `WidgetPropsEditor`; palette **structure** group + `WIDGET_ENTRIES` icon;
  `SectionEditorPanel` label.
- **i18n (`he.ts`)** — `widgetLabels.form`, hint, keywords, and the `widgetEditor.form` block
  (action/hint, method+options, submit label + `defaultSubmitLabel`, honeypot toggle + `honeypotLabel`,
  netlify toggle + form name, per-field labels + field-type options).

### Validation
`form.assertions.ts` (37): `sanitizeFieldName`, method default, normalize (id-repair, name-derive,
field cap, unsafe-action drop, select options), field ops (add/remove/move, type↔select option
seed/clear, capped options, netlify+action via setFormOption, deep-clone id-regen), registry/factory,
render (form+action+method, each field type, required attrs, honeypot hidden, custom submit label,
RTL, **no `<script>`**, no raw RGL, netlify attrs, unsafe-action drop, empty→nothing). Widget count
guard **39 → 40**. tsc ✓, build ✓, full sweep ✓, Hebrew/RGL scans clean. **No migration, no package.**

## Deferred
- **Built-in submissions store + admin inbox** — a first-party submit endpoint that persists to a
  `form_submissions` table (needs a migration → owner approval) + email/webhook notify.
- **Inline async submit + success/error UI** — a tiny `runtime/form.js` (validation hints +
  fetch-submit + success message) loaded only when a form is present; the JSON endpoint pairs with
  the submissions store.
- More field types (radio group, date, file), per-field width, multi-column layout.

## Next
P3-G2/G3 (projects listing + single template, blocked on **H3**), or P3-G4 (author the chamama page
set — header/footer/home/manifesto/staff + this contact form are now all authoring-ready).
