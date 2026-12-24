import { ConvexProviderWithAuthKit } from "@convex-dev/workos";
import { AuthKitProvider, useAuth } from "@workos-inc/authkit-react";
import { ConvexReactClient } from "convex/react";
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App";
import { OptiMizeLogo } from "./components/Navbar";
import "./index.css";

const convexUrl = import.meta.env.VITE_CONVEX_URL as string | undefined;
const workosClientId = import.meta.env.VITE_WORKOS_CLIENT_ID as string | undefined;
const workosRedirectUri =
  (import.meta.env.VITE_WORKOS_REDIRECT_URI as string | undefined)?.trim() ||
  `${window.location.origin}/callback`;
const workosApiHostname = (
  import.meta.env.VITE_WORKOS_API_HOSTNAME as string | undefined
)?.trim();

function SetupRequiredScreen() {
  return (
    <main className="flex min-h-[100dvh] items-center justify-center bg-slate-50 px-4 py-8">
      <div className="max-w-md rounded-3xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
        <OptiMizeLogo />
        <h1 className="text-lg font-bold text-slate-900">
          Environment Configuration Needed
        </h1>
        <p className="text-sm text-slate-600">
          Add the missing keys to{" "}
          <code className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">
            .env.local
          </code>
          :
        </p>
        <ul className="list-disc pl-5 text-xs text-slate-700 space-y-1">
          {!convexUrl && (
            <li>
              <code className="font-mono">VITE_CONVEX_URL</code>
            </li>
          )}
          {!workosClientId && (
            <li>
              <code className="font-mono">VITE_WORKOS_CLIENT_ID</code>
            </li>
          )}
        </ul>
        <p className="text-xs text-slate-500">
          See README.md for WorkOS AuthKit, Convex, and Cloudflare R2 setup steps.
        </p>
      </div>
    </main>
  );
}

const convex = convexUrl ? new ConvexReactClient(convexUrl) : null;

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    {convex && workosClientId ? (
      <AuthKitProvider
        clientId={workosClientId}
        redirectUri={workosRedirectUri}
        apiHostname={workosApiHostname || undefined}
        onRedirectCallback={() => {
          if (window.location.pathname === "/callback") {
            window.history.replaceState({}, "", "/");
          }
        }}
      >
        <ConvexProviderWithAuthKit client={convex} useAuth={useAuth}>
          <App />
        </ConvexProviderWithAuthKit>
      </AuthKitProvider>
    ) : (
      <SetupRequiredScreen />
    )}
  </StrictMode>,
);
