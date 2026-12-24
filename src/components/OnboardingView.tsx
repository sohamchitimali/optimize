import { useMutation } from "convex/react";
import { useId, useState } from "react";
import {
  Building2,
  Clock,
  KeyRound,
  LogOut,
  Microscope,
  ShieldCheck,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { OptiMizeLogo } from "./Navbar";

interface AvailableOrg {
  _id: Id<"organizations">;
  name: string;
  type: "clinic" | "lab";
  city?: string;
}

interface OnboardingViewProps {
  user: {
    _id: Id<"users">;
    name?: string;
    email?: string;
    role?: "admin" | "doctor" | "lab";
    status: "pending_onboarding" | "pending_approval" | "active" | "rejected";
    requestNote?: string;
  };
  needsBootstrap: boolean;
  availableOrgs: AvailableOrg[];
  requestedOrg: {
    _id: Id<"organizations">;
    name: string;
    type: "clinic" | "lab";
  } | null;
  onSignOut: () => void;
}

export function OnboardingView({
  user,
  needsBootstrap,
  availableOrgs,
  requestedOrg,
  onSignOut,
}: OnboardingViewProps) {
  const bootstrapClinic = useMutation(api.orgs.bootstrapClinic);
  const redeemInviteCode = useMutation(api.orgs.redeemInviteCode);
  const requestAccess = useMutation(api.orgs.requestWorkspaceAccess);

  const [tab, setTab] = useState<"bootstrap" | "invite" | "request">(
    needsBootstrap ? "bootstrap" : "invite",
  );
  const [displayName, setDisplayName] = useState(user.name ?? "");
  const [clinicName, setClinicName] = useState("");
  const [clinicCity, setClinicCity] = useState("");
  const [initialLabName, setInitialLabName] = useState("");
  const [initialLabCity, setInitialLabCity] = useState("");
  const [inviteCode, setInviteCode] = useState("");
  const [selectedOrgId, setSelectedOrgId] = useState<string>(
    availableOrgs[0]?._id ?? "",
  );
  const [requestNote, setRequestNote] = useState("");

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const displayNameId = useId();
  const clinicNameId = useId();
  const clinicCityId = useId();
  const labNameId = useId();
  const labCityId = useId();
  const inviteId = useId();
  const orgSelectId = useId();
  const noteId = useId();

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await bootstrapClinic({
        displayName: displayName.trim(),
        clinicName: clinicName.trim(),
        clinicCity: clinicCity.trim() || undefined,
        initialLabName: initialLabName.trim() || undefined,
        initialLabCity: initialLabCity.trim() || undefined,
      });
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not initialize clinic workspace.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleRedeemInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await redeemInviteCode({
        code: inviteCode.trim().toUpperCase(),
        displayName: displayName.trim() || undefined,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Invalid or expired invite code.");
    } finally {
      setBusy(false);
    }
  };

  const handleRequestAccess = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrgId) {
      setErrorMsg("Please choose an organization to request access to.");
      return;
    }
    setErrorMsg(null);
    setSuccessMsg(null);
    setBusy(true);
    try {
      await requestAccess({
        displayName: displayName.trim(),
        orgId: selectedOrgId as Id<"organizations">,
        requestNote: requestNote.trim() || undefined,
      });
      setSuccessMsg("Access request submitted to the clinic admin.");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not send access request.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-[100dvh] bg-slate-50 px-4 py-8">
      <div className="mx-auto max-w-lg rounded-3xl border border-slate-200 bg-white p-6 sm:p-8 shadow-sm">
        <div className="flex items-center justify-between gap-3 border-b border-slate-100 pb-4">
          <OptiMizeLogo />
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>

        {user.status === "pending_approval" ? (
          <div className="mt-6 space-y-5">
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
              <div className="flex items-start gap-3">
                <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" aria-hidden="true" />
                <div>
                  <h1 className="text-base font-bold text-amber-950">
                    Waiting for Admin Approval
                  </h1>
                  <p className="mt-1 text-sm text-amber-900">
                    Your request to join{" "}
                    <span className="font-semibold">
                      {requestedOrg?.name ?? "this workspace"}
                    </span>{" "}
                    ({requestedOrg?.type === "lab" ? "Optical Lab" : "Clinic"}) has been sent.
                    Once approved, this page unlocks automatically.
                  </p>
                  {user.requestNote && (
                    <p className="mt-2 rounded-lg bg-white/70 px-3 py-1.5 text-xs text-amber-900">
                      Note: {user.requestNote}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <form onSubmit={handleRedeemInvite} className="space-y-3 border-t border-slate-200 pt-5">
              <h2 className="text-sm font-semibold text-slate-800">
                Received an invite code instead?
              </h2>
              {errorMsg && (
                <p role="status" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-800">
                  {errorMsg}
                </p>
              )}
              <div>
                <label htmlFor={inviteId} className="block text-sm font-medium text-slate-700">
                  Invite Code
                </label>
                <input
                  id={inviteId}
                  type="text"
                  required
                  value={inviteCode}
                  onChange={(e) => setInviteCode(e.target.value)}
                  placeholder="LAB-8K4P2M or DOC-..."
                  autoCapitalize="characters"
                  autoCorrect="off"
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base uppercase tracking-wider text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="min-h-[48px] w-full rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                {busy ? "Verifying..." : "Join Immediately with Code"}
              </button>
            </form>
          </div>
        ) : (
          <div className="mt-6">
            {user.status === "rejected" && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
              >
                Your previous access request was declined. Enter an invite code from your clinic admin or submit a new request below.
              </div>
            )}

            <h1 className="text-xl font-bold text-slate-900">
              {needsBootstrap ? "Set up your clinic workspace" : "Verify your role to continue"}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              {needsBootstrap
                ? "Create the primary clinic account and optionally link your first partner optical lab."
                : "Accounts are invite-gated so patient prescriptions stay strictly isolated."}
            </p>

            {/* Mode tabs */}
            <div className="mt-4 flex flex-wrap gap-2">
              {needsBootstrap && (
                <button
                  type="button"
                  aria-pressed={tab === "bootstrap"}
                  onClick={() => {
                    setTab("bootstrap");
                    setErrorMsg(null);
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                    tab === "bootstrap"
                      ? "bg-teal-700 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Building2 className="h-4 w-4" aria-hidden="true" />
                  <span>Register Clinic</span>
                </button>
              )}

              <button
                type="button"
                aria-pressed={tab === "invite"}
                onClick={() => {
                  setTab("invite");
                  setErrorMsg(null);
                }}
                className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                  tab === "invite"
                    ? "bg-teal-700 text-white"
                    : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                }`}
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Have an Invite Code</span>
              </button>

              {!needsBootstrap && availableOrgs.length > 0 && (
                <button
                  type="button"
                  aria-pressed={tab === "request"}
                  onClick={() => {
                    setTab("request");
                    setErrorMsg(null);
                  }}
                  className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                    tab === "request"
                      ? "bg-teal-700 text-white"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100"
                  }`}
                >
                  <Microscope className="h-4 w-4" aria-hidden="true" />
                  <span>Request Approval</span>
                </button>
              )}
            </div>

            {errorMsg && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
              >
                {errorMsg}
              </div>
            )}

            {successMsg && (
              <div
                role="status"
                className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800"
              >
                {successMsg}
              </div>
            )}

            {tab === "bootstrap" && needsBootstrap && (
              <form onSubmit={handleBootstrap} className="mt-5 space-y-4">
                <div>
                  <label htmlFor={displayNameId} className="block text-sm font-medium text-slate-700">
                    Your Name (Clinic Admin / Doctor)
                  </label>
                  <input
                    id={displayNameId}
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Dr. Rajesh Sharma"
                    autoComplete="name"
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor={clinicNameId} className="block text-sm font-medium text-slate-700">
                      Clinic / Optician Name
                    </label>
                    <input
                      id={clinicNameId}
                      type="text"
                      required
                      value={clinicName}
                      onChange={(e) => setClinicName(e.target.value)}
                      placeholder="ClearVision Eye Care"
                      autoComplete="organization"
                      className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                  <div>
                    <label htmlFor={clinicCityId} className="block text-sm font-medium text-slate-700">
                      City (optional)
                    </label>
                    <input
                      id={clinicCityId}
                      type="text"
                      value={clinicCity}
                      onChange={(e) => setClinicCity(e.target.value)}
                      placeholder="Hyderabad"
                      className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                    />
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-200 bg-slate-50 p-4 space-y-3">
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                    Partner Optical Lab (Optional — generates starter LAB invite code)
                  </p>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label htmlFor={labNameId} className="block text-xs font-medium text-slate-700">
                        Optical Lab Name
                      </label>
                      <input
                        id={labNameId}
                        type="text"
                        value={initialLabName}
                        onChange={(e) => setInitialLabName(e.target.value)}
                        placeholder="Essilor / Local Rx Lab"
                        className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      />
                    </div>
                    <div>
                      <label htmlFor={labCityId} className="block text-xs font-medium text-slate-700">
                        Lab City
                      </label>
                      <input
                        id={labCityId}
                        type="text"
                        value={initialLabCity}
                        onChange={(e) => setInitialLabCity(e.target.value)}
                        placeholder="Banjara Hills"
                        className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                      />
                    </div>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[48px] w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {busy ? "Creating Workspace..." : "Create Clinic & Continue"}
                </button>
              </form>
            )}

            {tab === "invite" && (
              <form onSubmit={handleRedeemInvite} className="mt-5 space-y-4">
                <div>
                  <label htmlFor={displayNameId} className="block text-sm font-medium text-slate-700">
                    Your Name
                  </label>
                  <input
                    id={displayNameId}
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Dr. Anita / Lab Tech Ravi"
                    autoComplete="name"
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
                <div>
                  <label htmlFor={inviteId} className="block text-sm font-medium text-slate-700">
                    Invite Code (from Clinic Admin)
                  </label>
                  <input
                    id={inviteId}
                    type="text"
                    required
                    value={inviteCode}
                    onChange={(e) => setInviteCode(e.target.value)}
                    placeholder="LAB-8K4P2M or DOC-4X9N2Q"
                    autoCapitalize="characters"
                    autoCorrect="off"
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base uppercase tracking-wider text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[48px] w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {busy ? "Joining..." : "Redeem Invite Code"}
                </button>
              </form>
            )}

            {tab === "request" && (
              <form onSubmit={handleRequestAccess} className="mt-5 space-y-4">
                <div>
                  <label htmlFor={displayNameId} className="block text-sm font-medium text-slate-700">
                    Your Name
                  </label>
                  <input
                    id={displayNameId}
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Your full name"
                    autoComplete="name"
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
                <div>
                  <label htmlFor={orgSelectId} className="block text-sm font-medium text-slate-700">
                    Clinic or Optical Lab
                  </label>
                  <select
                    id={orgSelectId}
                    value={selectedOrgId}
                    onChange={(e) => setSelectedOrgId(e.target.value)}
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  >
                    {availableOrgs.map((org) => (
                      <option key={org._id} value={org._id}>
                        {org.name} ({org.type === "clinic" ? "Clinic" : "Optical Lab"}
                        {org.city ? ` · ${org.city}` : ""})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor={noteId} className="block text-sm font-medium text-slate-700">
                    Role Note (optional)
                  </label>
                  <input
                    id={noteId}
                    type="text"
                    value={requestNote}
                    onChange={(e) => setRequestNote(e.target.value)}
                    placeholder="e.g., Night shift optometrist or Fitting desk"
                    className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busy}
                  className="min-h-[48px] w-full rounded-xl bg-teal-700 px-4 py-3 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
                >
                  {busy ? "Sending Request..." : "Request Admin Approval"}
                </button>
              </form>
            )}

            <div className="mt-5 flex items-start gap-2 rounded-xl bg-slate-50 p-3 text-xs text-slate-600">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-700" aria-hidden="true" />
              <span>
                Role-based data isolation ensures labs see only orders explicitly routed to them.
              </span>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
