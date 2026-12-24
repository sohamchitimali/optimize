import { useId, useState } from "react";
import { useOauth, useSignInWithGoogle } from "@convex-dev/auth/methods/google/react";
import {
  useSignInWithUsernamePassword,
  useSignUpWithUsernamePassword,
} from "@convex-dev/auth/methods/username-password/react";
import { Eye, EyeOff, Lock, ShieldCheck } from "lucide-react";
import { api } from "../../convex/_generated/api";
import { OptiMizeLogo } from "./Navbar";

export function SignInView() {
  const { signIn: signInGoogle } = useSignInWithGoogle(api.auth);
  const { flowError: oauthError } = useOauth();

  const { signIn: signInPassword, pending: signInPending } =
    useSignInWithUsernamePassword(api.auth);
  const { signUp: signUpPassword, pending: signUpPending } =
    useSignUpWithUsernamePassword(api.auth);

  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [googlePending, setGooglePending] = useState(false);

  const usernameId = useId();
  const passwordId = useId();
  const busy = signInPending || signUpPending || googlePending;

  const handleGoogle = async () => {
    setErrorMsg(null);
    setGooglePending(true);
    try {
      await signInGoogle();
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : "Google sign-in is not configured on this Convex deployment yet.",
      );
      setGooglePending(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (mode === "signin") {
      const res = await signInPassword({ username: username.trim(), password });
      if (res.status !== "complete") {
        setErrorMsg(`Sign-in failed (${res.userError.error}). Check credentials.`);
      }
    } else {
      const res = await signUpPassword({ username: username.trim(), password });
      if (res.status !== "complete") {
        setErrorMsg(
          `Sign-up failed (${res.userError.error}). Use 3+ lowercase/alphanumeric chars and 8+ char password.`,
        );
      }
    }
  };

  return (
    <main className="flex min-h-[100dvh] flex-col items-center justify-center bg-slate-50 px-4 py-8">
      <div className="w-full max-w-md rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="mb-6 flex flex-col items-center text-center">
          <OptiMizeLogo />
          <h1 className="mt-4 text-xl font-bold text-slate-900">
            Clinic to Optical Lab, in one snap
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            Digitize handwritten prescriptions from your phone and track{" "}
            <span className="font-semibold text-amber-700">Production</span> →{" "}
            <span className="font-semibold text-emerald-700">Dispatched</span>{" "}
            in real time.
          </p>
        </div>

        {(errorMsg || oauthError) && (
          <div
            role="status"
            className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
          >
            {errorMsg || `OAuth error: ${oauthError?.error ?? "Sign-in cancelled"}`}
          </div>
        )}

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleGoogle()}
          className="flex min-h-[48px] w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 shadow-xs transition hover:bg-slate-50 disabled:opacity-50"
        >
          <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#4285F4"
              d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
            />
            <path
              fill="#34A853"
              d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
            />
            <path
              fill="#FBBC05"
              d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
            />
            <path
              fill="#EA4335"
              d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
            />
          </svg>
          <span>Continue with Google</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-xs text-slate-400">
          <div className="h-px flex-1 bg-slate-200" />
          <span>or shop / lab credentials</span>
          <div className="h-px flex-1 bg-slate-200" />
        </div>

        <div className="mb-3 flex rounded-xl bg-slate-100 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setMode("signin");
              setErrorMsg(null);
            }}
            className={`min-h-[38px] flex-1 rounded-lg transition ${
              mode === "signin"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600"
            }`}
          >
            Sign in
          </button>
          <button
            type="button"
            onClick={() => {
              setMode("signup");
              setErrorMsg(null);
            }}
            className={`min-h-[38px] flex-1 rounded-lg transition ${
              mode === "signup"
                ? "bg-white text-slate-900 shadow-xs"
                : "text-slate-600"
            }`}
          >
            Create account
          </button>
        </div>

        <form onSubmit={(e) => void handlePasswordSubmit(e)} className="space-y-3.5">
          <div>
            <label
              htmlFor={usernameId}
              className="mb-1 block text-xs font-semibold text-slate-700"
            >
              Username
            </label>
            <input
              id={usernameId}
              name="username"
              type="text"
              required
              autoComplete="username"
              autoCorrect="off"
              autoCapitalize="none"
              spellCheck={false}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="e.g. dr_mehta or visionlab1"
              className="min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base sm:text-sm focus:border-teal-700 focus:outline-none"
            />
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between">
              <label
                htmlFor={passwordId}
                className="text-xs font-semibold text-slate-700"
              >
                Password
              </label>
              <button
                type="button"
                aria-pressed={showPassword}
                onClick={() => setShowPassword((prev) => !prev)}
                className="inline-flex items-center gap-1 text-xs font-medium text-teal-700 hover:text-teal-800"
              >
                {showPassword ? (
                  <>
                    <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hide</span>
                  </>
                ) : (
                  <>
                    <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Show</span>
                  </>
                )}
              </button>
            </div>
            <input
              id={passwordId}
              name="password"
              type={showPassword ? "text" : "password"}
              required
              minLength={8}
              autoComplete={
                mode === "signin" ? "current-password" : "new-password"
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="8+ characters"
              className="min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 text-base sm:text-sm focus:border-teal-700 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-50"
          >
            <Lock className="h-4 w-4" aria-hidden="true" />
            <span>
              {mode === "signin" ? "Sign in to Workspace" : "Register Account"}
            </span>
          </button>
        </form>

        <p className="mt-5 flex items-center justify-center gap-1.5 text-xs text-slate-500">
          <ShieldCheck className="h-4 w-4 text-teal-700" aria-hidden="true" />
          <span>Invite-gated Clinic & Optical Lab roles</span>
        </p>
      </div>
    </main>
  );
}
