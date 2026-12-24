import { useAuth } from "@workos-inc/authkit-react";
import { useState } from "react";
import { LogIn, ShieldCheck, UserPlus } from "lucide-react";
import { OptiMizeLogo } from "./Navbar";

export function SignInView() {
  const { signIn, signUp } = useAuth();
  const [pending, setPending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleAuth = async (mode: "signin" | "signup") => {
    setErrorMsg(null);
    setPending(true);
    try {
      if (mode === "signin") {
        await signIn();
      } else {
        await signUp();
      }
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Unable to launch WorkOS AuthKit login.",
      );
      setPending(false);
    }
  };

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <OptiMizeLogo />
        </div>

        {errorMsg && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            {errorMsg}
          </div>
        )}

        <div className="space-y-3">
          <button
            type="button"
            disabled={pending}
            onClick={() => void handleAuth("signin")}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white shadow-xs transition hover:bg-teal-800 disabled:opacity-50"
          >
            <LogIn className="h-4 w-4" aria-hidden="true" />
            <span>{pending ? "Redirecting..." : "Sign in"}</span>
          </button>

          <button
            type="button"
            disabled={pending}
            onClick={() => void handleAuth("signup")}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition hover:bg-slate-50 disabled:opacity-50"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Create account</span>
          </button>
        </div>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <span>Invite-gated Clinic &amp; Optical Lab access</span>
        </p>
      </div>
    </main>
  );
}
