"use client";

import type { ReactNode } from "react";

export function DesignUnitEditorShell({
  topBar,
  leftSidebar,
  canvas,
  inspector,
  sectionsDock,
}: {
  topBar: ReactNode;
  leftSidebar: ReactNode;
  canvas: ReactNode;
  inspector: ReactNode;
  sectionsDock: ReactNode;
}) {
  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex min-h-screen flex-col bg-gray-100 text-slate-900"
    >
      {topBar}
      <div className="flex min-h-0 flex-1">
        {leftSidebar}
        <main className="min-h-0 flex-1 overflow-hidden">{canvas}</main>
        {inspector}
      </div>
      {sectionsDock}
    </div>
  );
}
