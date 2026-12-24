import { useAuthActions } from "@convex-dev/auth/react";
import { useAction, useConvexAuth, useQuery } from "convex/react";
import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { api } from "../convex/_generated/api";
import { ClinicWorkspace } from "./components/ClinicWorkspace";
import { LabWorkspace } from "./components/LabWorkspace";
import { Navbar, OptiMizeLogo } from "./components/Navbar";
import { OnboardingView } from "./components/OnboardingView";
import { SignInView } from "./components/SignInView";
import { TeamSettingsView } from "./components/TeamSettingsView";

export function App() {
  const { isLoading: authLoading, isAuthenticated } = useConvexAuth();
  const { signOut } = useAuthActions();

  const workspace = useQuery(
    api.orgs.getWorkspaceContext,
    isAuthenticated ? {} : "skip",
  );
  const getStorageStatus = useAction(api.r2.getStorageStatus);

  const [activeView, setActiveView] = useState<"orders" | "team">("orders");
  const [storageMode, setStorageMode] = useState<"r2" | "convex" | null>(null);

  const isWorkspaceActive = Boolean(
    workspace && workspace.user.status === "active" && workspace.org,
  );

  useEffect(() => {
    if (!isWorkspaceActive) return;
    getStorageStatus({})
      .then((res) => setStorageMode(res.mode))
      .catch(() => setStorageMode(null));
  }, [isWorkspaceActive, getStorageStatus]);

  if (authLoading) {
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
        onSignOut={() => void signOut()}
      />
    );
  }

  const activeRole = workspace.user.role;
  const isClinicTeam =
    activeRole === "admin" || activeRole === "doctor";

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
        onSignOut={() => void signOut()}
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
