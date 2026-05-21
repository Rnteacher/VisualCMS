"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClientSideClient } from "@/lib/supabase/client";
import { he } from "@/lib/i18n/he";

export function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    setLoading(true);
    const supabase = createClientSideClient();
    await supabase.auth.signOut();
    router.push("/admin/login");
  }

  return (
    <button
      onClick={handleLogout}
      disabled={loading}
      className="w-full rounded-md px-3 py-2 text-right text-sm font-medium text-zinc-500 transition-colors hover:bg-zinc-100 hover:text-zinc-950 disabled:cursor-not-allowed disabled:opacity-60"
      type="button"
    >
      {loading ? he.auth.logout.loading : he.auth.logout.button}
    </button>
  );
}
