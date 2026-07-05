import { GoogleLoginButton } from "@/components/admin/GoogleLoginButton";
import { he } from "@/lib/i18n/he";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage(props: PageProps<"/admin/login">) {
  const searchParams = await props.searchParams;
  const error = searchParams?.error;

  const errorMessages: Record<string, string> = {
    auth_failed: he.errors.authFailed,
    missing_code: he.errors.missingCode,
    config_error: he.errors.configError,
    not_allowed: he.errors.notAllowed,
  };

  const errorMessage =
    typeof error === "string"
      ? (errorMessages[error] ?? he.errors.unknown)
      : null;

  return (
    <div className="flex min-h-screen items-center justify-center bg-zinc-50 px-4">
      <div
        dir="rtl"
        className="w-full max-w-sm rounded-xl border border-zinc-200 bg-white p-8 shadow-sm"
      >
        <header className="mb-6 text-center">
          <p className="text-sm font-semibold text-zinc-500">
            {he.common.appName}
          </p>
          <h1 className="mt-2 text-2xl font-bold text-zinc-950">
            {he.auth.login.title}
          </h1>
          <p className="mt-2 text-sm leading-6 text-zinc-600">
            {he.auth.login.description}
          </p>
        </header>

        {errorMessage && (
          <div
            role="alert"
            className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
          >
            {errorMessage}
          </div>
        )}

        <GoogleLoginButton />

        <p className="mt-6 text-center text-xs leading-5 text-zinc-400">
          {he.auth.login.noSignup}
        </p>
      </div>
    </div>
  );
}
