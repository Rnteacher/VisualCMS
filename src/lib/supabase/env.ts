export const supabaseEnv = {
  url: process.env.NEXT_PUBLIC_SUPABASE_URL,
  publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  secretKey: process.env.SUPABASE_SECRET_KEY,
};

export function assertPublicSupabaseEnv() {
  if (!supabaseEnv.url) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL");
  }

  if (!supabaseEnv.publishableKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");
  }

  return {
    url: supabaseEnv.url,
    publishableKey: supabaseEnv.publishableKey,
  };
}

export function assertServerSupabaseEnv() {
  const publicEnv = assertPublicSupabaseEnv();

  if (!supabaseEnv.secretKey) {
    throw new Error("Missing SUPABASE_SECRET_KEY");
  }

  return {
    ...publicEnv,
    secretKey: supabaseEnv.secretKey,
  };
}