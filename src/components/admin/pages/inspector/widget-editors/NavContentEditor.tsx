"use client";

import type { NavWidgetProps } from "@/lib/grid-cms/schema";
import { MAX_NAV_CHILDREN, MAX_NAV_LINKS } from "@/lib/grid-cms/nav-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const t = he.admin.pages.detail.structuredEditor.widgetEditor.nav;

type NavLinkProp = NonNullable<NavWidgetProps["links"]>[number];
type NavChildProp = NonNullable<NavLinkProp["children"]>[number];

type Props = {
  props: NavWidgetProps;
  onChange: (next: Partial<NavWidgetProps>) => void;
};

export function NavContentEditor({ props, onChange }: Props) {
  const links = props.links ?? [];

  function patchLink(idx: number, patch: Partial<NavLinkProp>): void {
    onChange({
      links: links.map((l, i) => (i === idx ? { ...l, ...patch } : l)),
    });
  }

  function updateLink(idx: number, field: "label" | "href", value: string): void {
    patchLink(idx, { [field]: value });
  }

  function addLink(): void {
    if (links.length >= MAX_NAV_LINKS) return;
    onChange({ links: [...links, { label: "", href: "" }] });
  }

  function removeLink(idx: number): void {
    onChange({ links: links.filter((_, i) => i !== idx) });
  }

  function childrenOf(idx: number): NavChildProp[] {
    return links[idx]?.children ?? [];
  }

  function updateChild(
    linkIdx: number,
    childIdx: number,
    field: "label" | "href",
    value: string,
  ): void {
    const next = childrenOf(linkIdx).map((c, i) =>
      i === childIdx ? { ...c, [field]: value } : c,
    );
    patchLink(linkIdx, { children: next });
  }

  function addChild(linkIdx: number): void {
    const current = childrenOf(linkIdx);
    if (current.length >= MAX_NAV_CHILDREN) return;
    patchLink(linkIdx, { children: [...current, { label: "", href: "" }] });
  }

  function removeChild(linkIdx: number, childIdx: number): void {
    patchLink(linkIdx, {
      children: childrenOf(linkIdx).filter((_, i) => i !== childIdx),
    });
  }

  return (
    <div className="grid gap-4">
      {/* Site title */}
      <Field label={t.titleLabel}>
        <input
          type="text"
          value={props.title ?? ""}
          onChange={(e) => onChange({ title: e.target.value })}
          className={inputClass}
          dir="rtl"
        />
      </Field>

      {/* Links */}
      <div className="flex flex-col gap-2">
        <span className="text-xs font-semibold text-zinc-500">
          {t.linksLabel}
        </span>

        {links.length === 0 ? (
          <p className="text-xs text-slate-400">{t.emptyLinksHint}</p>
        ) : (
          <div className="flex flex-col gap-3">
            {links.map((link, idx) => {
              const children = link.children ?? [];
              return (
                <div
                  key={idx}
                  className="rounded-md border border-gray-200 bg-gray-50 p-2.5"
                >
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-slate-500">
                      {idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeLink(idx)}
                      className="text-[11px] text-red-500 hover:text-red-700"
                    >
                      {t.removeLink}
                    </button>
                  </div>

                  <div className="grid gap-1.5">
                    <Field label={t.linkLabel}>
                      <input
                        type="text"
                        value={link.label}
                        onChange={(e) => updateLink(idx, "label", e.target.value)}
                        className={inputClass}
                        dir="rtl"
                      />
                    </Field>
                    <Field label={t.hrefLabel}>
                      <input
                        type="text"
                        value={link.href}
                        onChange={(e) => updateLink(idx, "href", e.target.value)}
                        className={inputClass}
                        dir="ltr"
                        placeholder="/ or #section or https://..."
                      />
                    </Field>
                  </div>

                  {/* H2 — dropdown children */}
                  <div className="mt-2 border-t border-gray-200 pt-2">
                    <span className="text-[11px] font-semibold text-slate-500">
                      {t.childrenLabel}
                    </span>

                    {children.length > 0 ? (
                      <div className="mt-1.5 flex flex-col gap-2">
                        {children.map((child, cIdx) => (
                          <div
                            key={cIdx}
                            className="rounded border border-gray-200 bg-white p-2"
                          >
                            <div className="mb-1 flex items-center justify-between">
                              <span className="text-[10px] font-semibold text-slate-400">
                                {idx + 1}.{cIdx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => removeChild(idx, cIdx)}
                                className="text-[10px] text-red-500 hover:text-red-700"
                              >
                                {t.removeChild}
                              </button>
                            </div>
                            <div className="grid gap-1.5">
                              <Field label={t.childLabel}>
                                <input
                                  type="text"
                                  value={child.label}
                                  onChange={(e) =>
                                    updateChild(idx, cIdx, "label", e.target.value)
                                  }
                                  className={inputClass}
                                  dir="rtl"
                                />
                              </Field>
                              <Field label={t.childHrefLabel}>
                                <input
                                  type="text"
                                  value={child.href}
                                  onChange={(e) =>
                                    updateChild(idx, cIdx, "href", e.target.value)
                                  }
                                  className={inputClass}
                                  dir="ltr"
                                  placeholder="/ or #section or https://..."
                                />
                              </Field>
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {children.length < MAX_NAV_CHILDREN ? (
                      <button
                        type="button"
                        onClick={() => addChild(idx)}
                        className="mt-1.5 self-start rounded border border-gray-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50"
                      >
                        {t.addChild}
                      </button>
                    ) : (
                      <p className="mt-1.5 text-[11px] text-slate-400">
                        {t.maxChildrenHint}
                      </p>
                    )}

                    {/* Mega layout toggle — only meaningful with children */}
                    {children.length > 0 ? (
                      <label className="mt-2 flex cursor-pointer items-center gap-2 text-[11px] text-slate-600">
                        <input
                          type="checkbox"
                          checked={link.mega === true}
                          onChange={(e) => patchLink(idx, { mega: e.target.checked })}
                        />
                        {t.megaLabel}
                      </label>
                    ) : null}
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {links.length < MAX_NAV_LINKS ? (
          <button
            type="button"
            onClick={addLink}
            className="mt-1 self-start rounded border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-indigo-300 hover:bg-indigo-50"
          >
            {t.addLink}
          </button>
        ) : (
          <p className="mt-1 text-xs text-slate-400">{t.maxLinksHint}</p>
        )}
      </div>
    </div>
  );
}
