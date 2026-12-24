import { useMutation } from "convex/react";
import { useId, useState } from "react";
import {
  ArrowLeft,
  Check,
  Copy,
  KeyRound,
  Microscope,
  Plus,
  UserCheck,
  UserX,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";

interface TeamSettingsViewProps {
  org: {
    _id: Id<"organizations">;
    name: string;
    type: "clinic" | "lab";
    city?: string;
  };
  role: "admin" | "doctor" | "lab";
  labs: Array<{
    _id: Id<"organizations">;
    name: string;
    phone?: string;
    city?: string;
  }>;
  pendingRequests: Array<{
    _id: Id<"users">;
    name?: string;
    email?: string;
    requestedRole?: string;
    requestedOrgName?: string;
    requestNote?: string;
    createdAt: number;
  }>;
  inviteCodes: Array<{
    _id: Id<"inviteCodes">;
    code: string;
    orgId: Id<"organizations">;
    orgName: string;
    assignedRole: string;
    maxUses: number;
    useCount: number;
    isActive: boolean;
  }>;
  onBackToOrders: () => void;
}

export function TeamSettingsView({
  org,
  role,
  labs,
  pendingRequests,
  inviteCodes,
  onBackToOrders,
}: TeamSettingsViewProps) {
  const isAdmin = role === "admin";

  const createLabOrg = useMutation(api.orgs.createLabOrganization);
  const generateInvite = useMutation(api.orgs.generateInviteCode);
  const reviewRequest = useMutation(api.orgs.reviewAccessRequest);

  const [labName, setLabName] = useState("");
  const [labPhone, setLabPhone] = useState("");
  const [labCity, setLabCity] = useState("");
  const [inviteTargetOrgId, setInviteTargetOrgId] = useState<string>(
    labs[0]?._id ?? org._id,
  );
  const [maxUses, setMaxUses] = useState(5);

  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const labNameId = useId();
  const labPhoneId = useId();
  const labCityId = useId();
  const inviteTargetId = useId();
  const maxUsesId = useId();

  const handleCopy = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 2000);
    } catch {
      setBannerMsg(`Share this code manually: ${code}`);
    }
  };

  const handleCreateLab = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBannerMsg(null);
    setBusy(true);
    try {
      const res = await createLabOrg({
        name: labName.trim(),
        phone: labPhone.trim() || undefined,
        city: labCity.trim() || undefined,
      });
      setBannerMsg(
        `Added ${labName.trim()}! Share lab invite code ${res.inviteCode} with them.`,
      );
      setInviteTargetOrgId(res.labId);
      setLabName("");
      setLabPhone("");
      setLabCity("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not add optical lab.");
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setBannerMsg(null);
    setBusy(true);
    try {
      const res = await generateInvite({
        orgId: inviteTargetOrgId as Id<"organizations">,
        maxUses,
      });
      setBannerMsg(`Generated invite code: ${res.code}`);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not generate invite code.",
      );
    } finally {
      setBusy(false);
    }
  };

  const handleReview = async (targetUserId: Id<"users">, approve: boolean) => {
    setErrorMsg(null);
    setBannerMsg(null);
    setBusy(true);
    try {
      await reviewRequest({ targetUserId, approve });
      setBannerMsg(approve ? "User approved and added." : "Access request declined.");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not update request status.",
      );
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl px-4 py-6 mobile-safe-bottom space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">
            Team &amp; Partner Optical Labs
          </h1>
          <p className="text-sm text-slate-600">
            Manage doctor logins, partner optical labs, and invite codes for{" "}
            <strong className="text-slate-800">{org.name}</strong>.
          </p>
        </div>

        <button
          type="button"
          onClick={onBackToOrders}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          <span>Back to Orders</span>
        </button>
      </div>

      {!isAdmin && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
          You are signed in as a <strong>Doctor</strong>. Only Clinic Admins can
          create partner labs, generate invite codes, or approve join requests.
        </div>
      )}

      {errorMsg && (
        <div
          role="status"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {errorMsg}
        </div>
      )}

      {bannerMsg && (
        <div
          role="status"
          className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900"
        >
          {bannerMsg}
        </div>
      )}

      {isAdmin && (
        <section
          aria-labelledby="pending-requests-heading"
          className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h2 id="pending-requests-heading" className="text-base font-bold text-slate-900">
              Pending Access Approvals
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {pendingRequests.length}
            </span>
          </div>

          {pendingRequests.length === 0 ? (
            <p className="text-sm text-slate-500">No pending join requests right now.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {pendingRequests.map((req) => (
                <li
                  key={req._id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {req.name || req.email || "New User"}
                    </p>
                    <p className="text-xs text-slate-600">
                      Requesting{" "}
                      <strong className="uppercase">{req.requestedRole ?? "member"}</strong>{" "}
                      for <strong>{req.requestedOrgName ?? org.name}</strong>
                      {req.requestNote ? ` — "${req.requestNote}"` : ""}
                    </p>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReview(req._id, true)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-teal-700 px-3 py-2 text-xs font-semibold text-white hover:bg-teal-800"
                    >
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleReview(req._id, false)}
                      className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                    >
                      <UserX className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Decline</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        {isAdmin && (
          <section
            aria-labelledby="add-lab-heading"
            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
          >
            <div className="flex items-center gap-2">
              <Microscope className="h-5 w-5 text-amber-700" aria-hidden="true" />
              <h2 id="add-lab-heading" className="text-base font-bold text-slate-900">
                Add Partner Optical Lab
              </h2>
            </div>
            <form onSubmit={handleCreateLab} className="space-y-3">
              <div>
                <label htmlFor={labNameId} className="block text-sm font-medium text-slate-700">
                  Optical Lab Name
                </label>
                <input
                  id={labNameId}
                  type="text"
                  required
                  value={labName}
                  onChange={(e) => setLabName(e.target.value)}
                  placeholder="Prime Optics Lens Lab"
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2 text-base text-slate-900 sm:text-sm"
                />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label htmlFor={labPhoneId} className="block text-xs font-medium text-slate-700">
                    Phone (optional)
                  </label>
                  <input
                    id={labPhoneId}
                    type="tel"
                    inputMode="tel"
                    value={labPhone}
                    onChange={(e) => setLabPhone(e.target.value)}
                    placeholder="+91 ..."
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base text-slate-900 sm:text-sm"
                  />
                </div>
                <div>
                  <label htmlFor={labCityId} className="block text-xs font-medium text-slate-700">
                    City (optional)
                  </label>
                  <input
                    id={labCityId}
                    type="text"
                    value={labCity}
                    onChange={(e) => setLabCity(e.target.value)}
                    placeholder="Hyderabad"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base text-slate-900 sm:text-sm"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Create Lab &amp; Starter Invite Code</span>
              </button>
            </form>
          </section>
        )}

        {isAdmin && (
          <section
            aria-labelledby="invite-gen-heading"
            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-4"
          >
            <div className="flex items-center gap-2">
              <KeyRound className="h-5 w-5 text-teal-700" aria-hidden="true" />
              <h2 id="invite-gen-heading" className="text-base font-bold text-slate-900">
                Generate Invite Code
              </h2>
            </div>
            <form onSubmit={handleGenerateInvite} className="space-y-3">
              <div>
                <label htmlFor={inviteTargetId} className="block text-sm font-medium text-slate-700">
                  Target Organization
                </label>
                <select
                  id={inviteTargetId}
                  value={inviteTargetOrgId}
                  onChange={(e) => setInviteTargetOrgId(e.target.value)}
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-base text-slate-900 sm:text-sm"
                >
                  <option value={org._id}>
                    {org.name} (Doctor / Clinic Staff)
                  </option>
                  {labs.map((lab) => (
                    <option key={lab._id} value={lab._id}>
                      {lab.name} (Optical Lab Staff)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor={maxUsesId} className="block text-xs font-medium text-slate-700">
                  Max Sign-ups Allowed
                </label>
                <input
                  id={maxUsesId}
                  type="number"
                  min={1}
                  max={50}
                  value={maxUses}
                  onChange={(e) => setMaxUses(Number(e.target.value) || 1)}
                  className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 px-3 py-2 text-base text-slate-900 sm:text-sm"
                />
              </div>
              <button
                type="submit"
                disabled={busy}
                className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50"
              >
                <KeyRound className="h-4 w-4" aria-hidden="true" />
                <span>Mint Invite Code</span>
              </button>
            </form>
          </section>
        )}
      </div>

      {/* Connected Optical Labs & Invite Codes */}
      <div className="grid gap-6 md:grid-cols-2">
        <section
          aria-labelledby="connected-labs-heading"
          className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
        >
          <h2 id="connected-labs-heading" className="text-base font-bold text-slate-900">
            Connected Partner Labs ({labs.length})
          </h2>
          {labs.length === 0 ? (
            <p className="text-sm text-slate-500">No partner optical labs added yet.</p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {labs.map((lab) => (
                <li key={lab._id} className="py-2.5">
                  <p className="text-sm font-semibold text-slate-900">{lab.name}</p>
                  <p className="text-xs text-slate-500">
                    {[lab.city, lab.phone].filter(Boolean).join(" · ") || "No phone/city"}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </section>

        {isAdmin && (
          <section
            aria-labelledby="active-codes-heading"
            className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs space-y-3"
          >
            <h2 id="active-codes-heading" className="text-base font-bold text-slate-900">
              Invite Codes
            </h2>
            {inviteCodes.length === 0 ? (
              <p className="text-sm text-slate-500">No invite codes created yet.</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {inviteCodes.map((c) => {
                  const isCopied = copiedCode === c.code;
                  return (
                    <li
                      key={c._id}
                      className="flex items-center justify-between gap-2 py-2.5"
                    >
                      <div>
                        <p className="font-mono text-sm font-bold text-slate-900">
                          {c.code}
                        </p>
                        <p className="text-xs text-slate-500">
                          {c.orgName} ({c.assignedRole}) · {c.useCount}/{c.maxUses} used
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopy(c.code)}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        {isCopied ? (
                          <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>{isCopied ? "Copied" : "Copy"}</span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        )}
      </div>
    </main>
  );
}
