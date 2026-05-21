export function getPublicEnv(): { url: string; publishableKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

  if (!url) throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL");
  if (!publishableKey) throw new Error("Missing NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY");

  return { url, publishableKey };
}

export function getServerEnv(): { url: string; publishableKey: string; secretKey: string } {
  const publicEnv = getPublicEnv();
  const secretKey = process.env.SUPABASE_SECRET_KEY;

  if (!secretKey) throw new Error("Missing SUPABASE_SECRET_KEY");

  return { ...publicEnv, secretKey };
}
