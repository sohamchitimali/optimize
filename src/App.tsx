import { useAuth } from "@workos-inc/authkit-react";
import { useAction, useConvexAuth, useMutation, useQuery } from "convex/react";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "../convex/_generated/api";
import { ClinicWorkspace } from "./components/ClinicWorkspace";
import { LabWorkspace } from "./components/LabWorkspace";
import { Navbar, OptiMizeLogo } from "./components/Navbar";
import { OnboardingView } from "./components/OnboardingView";
import { SignInView } from "./components/SignInView";
import { TeamSettingsView } from "./components/TeamSettingsView";

export function App() {
  const { isLoading: convexLoading, isAuthenticated } = useConvexAuth();
  const { isLoading: workosLoading, user: workosUser, signIn, signOut } = useAuth();

  const storeCurrentUser = useMutation(api.users.storeCurrentUser);
  const workspace = useQuery(
    api.orgs.getWorkspaceContext,
    isAuthenticated ? {} : "skip",
  );
  const getStorageStatus = useAction(api.r2.getStorageStatus);

  const syncedWorkosIdRef = useRef<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [activeView, setActiveView] = useState<"orders" | "team">("orders");
  const [storageMode, setStorageMode] = useState<"r2" | "convex" | null>(null);

  // Support WorkOS Dashboard "Initiate login URI" (/login)
  useEffect(() => {
    if (!workosLoading && !workosUser && window.location.pathname === "/login") {
      void signIn();
    }
  }, [workosLoading, workosUser, signIn]);

  // Provision or refresh the Convex user record once WorkOS session token is active
  useEffect(() => {
    if (!isAuthenticated || !workosUser) {
      syncedWorkosIdRef.current = null;
      return;
    }
    if (syncedWorkosIdRef.current === workosUser.id) return;

    syncedWorkosIdRef.current = workosUser.id;
    const fullName = [workosUser.firstName, workosUser.lastName]
      .filter(Boolean)
      .join(" ")
      .trim();

    storeCurrentUser({
      name: fullName || undefined,
      email: workosUser.email || undefined,
      picture: workosUser.profilePictureUrl || undefined,
    }).catch((err) => {
      syncedWorkosIdRef.current = null;
      setSyncError(
        err instanceof Error ? err.message : "Could not sync user session with Convex.",
      );
    });
  }, [isAuthenticated, workosUser, storeCurrentUser]);

  const isWorkspaceActive = Boolean(
    workspace && workspace.user.status === "active" && workspace.org,
  );

  useEffect(() => {
    if (!isWorkspaceActive) return;
    getStorageStatus({})
      .then((res) => setStorageMode(res.mode))
      .catch(() => setStorageMode(null));
  }, [isWorkspaceActive, getStorageStatus]);

  if (workosLoading || convexLoading) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-slate-50 px-4">
        <OptiMizeLogo />
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
          <span>Checking session...</span>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <SignInView />;
  }

  if (syncError) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-4 bg-slate-50 px-4">
        <OptiMizeLogo />
        <p className="max-w-sm rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-sm text-rose-800">
          {syncError}
        </p>
        <button
          type="button"
          onClick={() => signOut()}
          className="min-h-[44px] rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700"
        >
          Sign out
        </button>
      </div>
    );
  }

  if (!workspace) {
    return (
      <div className="flex min-h-[100dvh] flex-col items-center justify-center gap-3 bg-slate-50 px-4">
        <OptiMizeLogo />
        <div className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
          <span>Loading workspace...</span>
        </div>
      </div>
    );
  }

  if (workspace.user.status !== "active" || !workspace.org) {
    return (
      <OnboardingView
        user={workspace.user}
        needsBootstrap={workspace.needsBootstrap}
        availableOrgs={workspace.availableOrgs}
        requestedOrg={workspace.requestedOrg}
        onSignOut={() => signOut()}
      />
    );
  }

  const activeRole = workspace.user.role;
  const isClinicTeam = activeRole === "admin" || activeRole === "doctor";

  return (
    <div id="top" className="min-h-[100dvh] bg-slate-50">
      <Navbar
        activeView={activeView}
        onChangeView={setActiveView}
        userName={workspace.user.name || workspace.user.email}
        role={activeRole}
        orgName={workspace.org.name}
        orgType={workspace.org.type}
        pendingCount={workspace.pendingRequests.length}
        storageMode={storageMode}
        onSignOut={() => signOut()}
      />

      {activeView === "team" && isClinicTeam && activeRole ? (
        <TeamSettingsView
          org={workspace.org}
          role={activeRole}
          labs={workspace.labs}
          pendingRequests={workspace.pendingRequests}
          inviteCodes={workspace.inviteCodes}
          onBackToOrders={() => setActiveView("orders")}
        />
      ) : workspace.org.type === "clinic" ? (
        <ClinicWorkspace
          labs={workspace.labs}
          storageMode={storageMode}
          onGoToTeam={() => setActiveView("team")}
        />
      ) : (
        <LabWorkspace />
      )}
    </div>
  );
}

export default App;
