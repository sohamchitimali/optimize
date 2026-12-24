import { ConvexAuthProvider } from "@convex-dev/auth/react";
import { ConvexReactClient } from "convex/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { api } from "../convex/_generated/api";
import App from "./App";
import { OptiMizeLogo } from "./components/Navbar";
import "./index.css";

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;

function SetupRequiredScreen() {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-slate-50 px-4 py-8">
      <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <OptiMizeLogo />
        <h1 className="text-lg font-bold text-slate-900">
          Convex Backend Not Linked Yet
        </h1>
        <p className="text-sm text-slate-600">
          Run <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">npx convex dev</code>{" "}
          in this project folder so Convex generates <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">.env.local</code>{" "}
          with <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">VITE_CONVEX_URL</code>.
        </p>
        <p className="text-xs text-slate-500">
          See README.md for Google OAuth and Cloudflare R2 environment setup instructions.
        </p>
      </div>
    </main>
  );
}

const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {convex ? (
      <ConvexAuthProvider
        client={convex}
        api={{
          refreshSession: api.auth.refreshSession,
          signOut: api.auth.signOut,
          isAuthenticated: api.auth.isAuthenticated,
        }}
      >
        <App />
      </ConvexAuthProvider>
    ) : (
      <SetupRequiredScreen />
    )}
  </StrictMode>,
);
