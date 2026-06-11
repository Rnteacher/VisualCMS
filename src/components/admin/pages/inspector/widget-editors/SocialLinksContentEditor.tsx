"use client";

import type {
  SocialLinkPlatform,
  SocialLinksAlign,
  SocialLinksLayout,
  SocialLinksSize,
  SocialLinksWidgetProps,
} from "@/lib/grid-cms/schema";
import {
  MAX_SOCIAL_LINKS,
  SOCIAL_LINKS_ALIGNS,
  SOCIAL_LINKS_LAYOUTS,
  SOCIAL_LINKS_SIZES,
  SOCIAL_LINK_PLATFORMS,
  addSocialLink,
  moveSocialLink,
  normalizeSocialLinksProps,
  removeSocialLink,
  sanitizeSocialHref,
  setSocialLinksOption,
  updateSocialLink,
} from "@/lib/grid-cms/social-links-utils";
import { he } from "@/lib/i18n/he";
import { Field } from "../Field";
import { inputClass } from "../field-styles";

const socialT = he.admin.pages.detail.structuredEditor.widgetEditor.socialLinks;

type Props = {
  props: SocialLinksWidgetProps;
  onChange: (next: Partial<SocialLinksWidgetProps>) => void;
};

export function SocialLinksContentEditor({ props, onChange }: Props) {
  const normalized = normalizeSocialLinksProps(props);
  const atMax = normalized.links.length >= MAX_SOCIAL_LINKS;

  return (
    <div className="grid gap-3">
      <p className="text-xs leading-5 text-zinc-500">{socialT.description}</p>

      {/* Display options */}
      <div className="grid gap-3 md:grid-cols-2">
        <Field label={socialT.layout}>
          <select
            value={normalized.layout}
            onChange={(e) =>
              onChange(
                setSocialLinksOption(normalized, {
                  layout: e.target.value as SocialLinksLayout,
                }),
              )
            }
            className={inputClass}
          >
            {SOCIAL_LINKS_LAYOUTS.map((l) => (
              <option key={l} value={l}>
                {socialT.layoutOptions[l]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={socialT.size}>
          <select
            value={normalized.size}
            onChange={(e) =>
              onChange(
                setSocialLinksOption(normalized, {
                  size: e.target.value as SocialLinksSize,
                }),
              )
            }
            className={inputClass}
          >
            {SOCIAL_LINKS_SIZES.map((s) => (
              <option key={s} value={s}>
                {socialT.sizeOptions[s]}
              </option>
            ))}
          </select>
        </Field>

        <Field label={socialT.align}>
          <select
            value={normalized.align}
            onChange={(e) =>
              onChange(
                setSocialLinksOption(normalized, {
                  align: e.target.value as SocialLinksAlign,
                }),
              )
            }
            className={inputClass}
          >
            {SOCIAL_LINKS_ALIGNS.map((a) => (
              <option key={a} value={a}>
                {socialT.alignOptions[a]}
              </option>
            ))}
          </select>
        </Field>

        <label className="flex items-center gap-2 self-end pb-2 text-[11.5px] text-zinc-600">
          <input
            type="checkbox"
            checked={normalized.showLabels}
            onChange={(e) =>
              onChange(
                setSocialLinksOption(normalized, { showLabels: e.target.checked }),
              )
            }
          />
          {socialT.showLabels}
        </label>
      </div>

      {/* Links */}
      <div className="grid gap-2">
        <p className="text-[11.5px] font-semibold text-zinc-600">
          {socialT.itemsLabel}
        </p>

        {normalized.links.length === 0 ? (
          <p className="text-[11px] text-zinc-400">{socialT.emptyPlaceholder}</p>
        ) : null}

        {normalized.links.map((link, index) => {
          const hrefInvalid =
            link.href.trim().length > 0 &&
            sanitizeSocialHref(link.platform, link.href) === null;
          return (
            <div
              key={link.id}
              className="grid gap-2 rounded-md border border-zinc-200 bg-zinc-50 p-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-zinc-500">
                  {index + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onChange(moveSocialLink(normalized, index, -1))}
                    disabled={index === 0}
                    title={socialT.moveUp}
                    aria-label={socialT.moveUp}
                    className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ↑
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(moveSocialLink(normalized, index, 1))}
                    disabled={index === normalized.links.length - 1}
                    title={socialT.moveDown}
                    aria-label={socialT.moveDown}
                    className="rounded border border-zinc-300 bg-white px-2 py-0.5 text-[11px] text-zinc-700 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    ↓
                  </button>
                  <button
                    type="button"
                    onClick={() => onChange(removeSocialLink(normalized, link.id))}
                    title={socialT.removeLink}
                    aria-label={socialT.removeLink}
                    className="rounded border border-red-300 bg-white px-2 py-0.5 text-[11px] text-red-600 hover:bg-red-50"
                  >
                    ✕
                  </button>
                </div>
              </div>

              <Field label={socialT.platformLabel}>
                <select
                  value={link.platform}
                  onChange={(e) =>
                    onChange(
                      updateSocialLink(normalized, link.id, {
                        platform: e.target.value as SocialLinkPlatform,
                      }),
                    )
                  }
                  className={inputClass}
                >
                  {SOCIAL_LINK_PLATFORMS.map((p) => (
                    <option key={p} value={p}>
                      {socialT.platformNames[p]}
                    </option>
                  ))}
                </select>
              </Field>

              <Field label={socialT.hrefLabel}>
                <input
                  type="text"
                  value={link.href}
                  onChange={(e) =>
                    onChange(
                      updateSocialLink(normalized, link.id, { href: e.target.value }),
                    )
                  }
                  className={inputClass}
                  dir="ltr"
                  placeholder={socialT.hrefHelp[link.platform]}
                />
              </Field>
              <p
                className={`text-[10.5px] leading-4 ${
                  hrefInvalid ? "text-amber-600" : "text-zinc-400"
                }`}
              >
                {hrefInvalid
                  ? socialT.invalidHrefHint
                  : socialT.hrefHelp[link.platform]}
              </p>

              <Field label={socialT.labelLabel}>
                <input
                  type="text"
                  value={link.label ?? ""}
                  onChange={(e) =>
                    onChange(
                      updateSocialLink(normalized, link.id, { label: e.target.value }),
                    )
                  }
                  className={inputClass}
                />
              </Field>
            </div>
          );
        })}
      </div>

      <button
        type="button"
        onClick={() => onChange(addSocialLink(normalized))}
        disabled={atMax}
        className="rounded-md border border-indigo-300 bg-white px-3 py-2 text-xs font-semibold text-indigo-700 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {socialT.addLink}
      </button>
      {atMax ? (
        <p className="text-[11px] text-amber-600">{socialT.maxItemsReached}</p>
      ) : null}
    </div>
  );
}
