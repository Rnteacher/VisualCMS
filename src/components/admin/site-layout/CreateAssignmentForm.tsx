"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { he } from "@/lib/i18n/he";
import type { ReusableComponent } from "@/lib/content-engine/reusable-component-db-types";

const t = he.admin.siteLayout;

type ScopeType = "all" | "page" | "route_base" | "content_type";

export function CreateAssignmentForm({
  components,
}: {
  components: ReusableComponent[];
}) {
  const router = useRouter();
  const [slot, setSlot] = useState<"header" | "footer">("header");
  const [componentId, setComponentId] = useState<string>("");
  const [scope, setScope] = useState<ScopeType>("page");
  const [pageId, setPageId] = useState("");
  const [routeBase, setRouteBase] = useState("");
  const [contentTypeId, setContentTypeId] = useState("");
  const [priority, setPriority] = useState(100);
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setStatus("loading");
    setErrorMsg(null);

    if (!componentId) {
      setStatus("error");
      setErrorMsg(t.selectComponentRequired);
      return;
    }

    const body: Record<string, unknown> = {
      slot,
      componentId,
      scope,
      priority,
    };
    if (scope === "page") body.pageId = pageId.trim();
    else if (scope === "route_base") body.routeBase = routeBase.trim();
    else if (scope === "content_type") body.contentTypeId = contentTypeId.trim();

    try {
      const res = await fetch("/admin/site-layout/assignments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = await res.json() as { ok: boolean; error?: string };
      if (json.ok) {
        setStatus("success");
        // Reset form
        setComponentId("");
        setScope("page");
        setPageId("");
        setRouteBase("");
        setContentTypeId("");
        setPriority(100);
        router.refresh();
      } else {
        setStatus("error");
        setErrorMsg(json.error ?? t.createFailed);
      }
    } catch {
      setStatus("error");
      setErrorMsg(t.createFailed);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4" dir="rtl">
      {/* Slot */}
      <div>
        <label className="block text-sm font-medium text-neutral-700 mb-1">
          {t.slotLabel}
        </label>
        <select
          value={slot}
          onChange={(e) => setSlot(e.target.value as "header" | "footer")}
          className="w-full rounded border border-neutral-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="header">{t.slotHeader}</option>
          <option value="footer">{t.slotFooter}</option>
        </select>
      </div>

      {/* Component */}
      <div>
        <label className="block text-sm font-medium text-neutral-700 mb-1">
          {t.componentLabel}
        </label>
        <select
          value={componentId}
          onChange={(e) => setComponentId(e.target.value)}
          className="w-full rounded border border-neutral-300 bg-white px-3 py-1.5 text-sm"
          required
        >
          <option value="">{t.componentPlaceholder}</option>
          {components.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name} ({c.category})
            </option>
          ))}
        </select>
      </div>

      {/* Scope */}
      <div>
        <label className="block text-sm font-medium text-neutral-700 mb-1">
          {t.scopeLabel}
        </label>
        <select
          value={scope}
          onChange={(e) => setScope(e.target.value as ScopeType)}
          className="w-full rounded border border-neutral-300 bg-white px-3 py-1.5 text-sm"
        >
          <option value="page">{t.scopePage}</option>
          <option value="route_base">{t.scopeRouteBase}</option>
          <option value="content_type">{t.scopeContentType}</option>
          <option value="all">{t.scopeAll}</option>
        </select>
      </div>

      {/* Scope = all warning */}
      {scope === "all" && (
        <p className="rounded border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
          {t.safetyWarning}
        </p>
      )}

      {/* Conditional target field */}
      {scope === "page" && (
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">
            {t.pageIdLabel}
          </label>
          <input
            type="text"
            value={pageId}
            onChange={(e) => setPageId(e.target.value)}
            placeholder={t.pageIdPlaceholder}
            className="w-full rounded border border-neutral-300 bg-white px-3 py-1.5 text-sm"
            dir="ltr"
            required
          />
        </div>
      )}

      {scope === "route_base" && (
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">
            {t.routeBaseLabel}
          </label>
          <input
            type="text"
            value={routeBase}
            onChange={(e) => setRouteBase(e.target.value)}
            placeholder={t.routeBasePlaceholder}
            className="w-full rounded border border-neutral-300 bg-white px-3 py-1.5 text-sm"
            dir="ltr"
            required
          />
        </div>
      )}

      {scope === "content_type" && (
        <div>
          <label className="block text-sm font-medium text-neutral-700 mb-1">
            {t.contentTypeIdLabel}
          </label>
          <input
            type="text"
            value={contentTypeId}
            onChange={(e) => setContentTypeId(e.target.value)}
            placeholder={t.contentTypeIdPlaceholder}
            className="w-full rounded border border-neutral-300 bg-white px-3 py-1.5 text-sm"
            dir="ltr"
            required
          />
        </div>
      )}

      {/* Priority */}
      <div>
        <label className="block text-sm font-medium text-neutral-700 mb-1">
          {t.priorityLabel}
        </label>
        <input
          type="number"
          min={0}
          value={priority}
          onChange={(e) => setPriority(parseInt(e.target.value, 10) || 0)}
          className="w-full rounded border border-neutral-300 bg-white px-3 py-1.5 text-sm"
          dir="ltr"
        />
      </div>

      {/* Submit */}
      <button
        type="submit"
        disabled={status === "loading"}
        className="rounded bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 transition-colors"
      >
        {status === "loading" ? t.creating : t.createButton}
      </button>

      {status === "success" && (
        <p className="text-sm text-green-700">{t.createSuccess}</p>
      )}
      {status === "error" && errorMsg && (
        <p className="text-sm text-red-600">
          {t.createFailed}: {errorMsg}
        </p>
      )}
    </form>
  );
}
