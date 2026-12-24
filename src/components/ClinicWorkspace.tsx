import { useAction, useMutation, useQuery } from "convex/react";
import { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Eye,
  ImagePlus,
  Loader2,
  MessageCircle,
  Search,
  Send,
  Settings,
  Truck,
  UserCheck,
  Wrench,
  X,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import {
  compressRxPhoto,
  formatBytes,
  type CompressedRxPhoto,
} from "../lib/imageCompression";
import { FRAME_LABELS, LENS_LABELS } from "../lib/types";
import { RxLightboxDialog } from "./RxLightboxDialog";

interface LabSummary {
  _id: Id<"organizations">;
  name: string;
  phone?: string;
  city?: string;
}

interface ClinicWorkspaceProps {
  labs: LabSummary[];
  storageMode: "r2" | "convex" | null;
  onGoToTeam: () => void;
}

export function ClinicWorkspace({
  labs,
  storageMode,
  onGoToTeam,
}: ClinicWorkspaceProps) {
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const galleryInputRef = useRef<HTMLInputElement>(null);

  const prepareUpload = useAction(api.r2.prepareUpload);
  const createOrder = useMutation(api.orders.createOrder);

  // Quick order composer state
  const [photo, setPhoto] = useState<CompressedRxPhoto | null>(null);
  const [compressing, setCompressing] = useState(false);
  const [patientId, setPatientId] = useState<Id<"patients"> | undefined>(undefined);
  const [patientName, setPatientName] = useState("");
  const [patientPhone, setPatientPhone] = useState("");
  const [labOrgId, setLabOrgId] = useState<string>(labs[0]?._id ?? "");
  const [trayNumber, setTrayNumber] = useState("");
  const [lensSizeMm, setLensSizeMm] = useState("");
  const [frameType, setFrameType] = useState<
    "full_rim" | "half_rim" | "rimless" | "own_frame" | ""
  >("");
  const [lensType, setLensType] = useState<
    "single_vision" | "bifocal" | "progressive" | "reading" | "sunglass_rx" | ""
  >("");
  const [notes, setNotes] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitStep, setSubmitStep] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [lastCreatedBanner, setLastCreatedBanner] = useState<string | null>(null);

  // Order feed filter state
  const [statusFilter, setStatusFilter] = useState<"all" | "production" | "dispatched">(
    "all",
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedOrderId, setSelectedOrderId] = useState<Id<"orders"> | null>(null);

  // Keep lab selection defaulted when labs load/change
  useEffect(() => {
    if (!labOrgId && labs.length > 0) {
      setLabOrgId(labs[0]._id);
    }
  }, [labs, labOrgId]);

  // Revoke object URL cleanly when preview changes or unmounts
  useEffect(() => {
    const currentUrl = photo?.previewUrl;
    return () => {
      if (currentUrl) URL.revokeObjectURL(currentUrl);
    };
  }, [photo?.previewUrl]);

  const patientMatches = useQuery(
    api.orders.searchPatients,
    !patientId && patientName.trim().length >= 2
      ? { term: patientName.trim() }
      : "skip",
  );

  const allOrders = useQuery(api.orders.listOrders, {
    statusFilter: "all",
    search: searchTerm.trim() || undefined,
  });

  const filteredOrders = (allOrders ?? []).filter((order) =>
    statusFilter === "all" ? true : order.status === statusFilter,
  );
  const productionCount = (allOrders ?? []).filter(
    (o) => o.status === "production",
  ).length;
  const dispatchedCount = (allOrders ?? []).filter(
    (o) => o.status === "dispatched",
  ).length;
  const clarificationCount = (allOrders ?? []).filter(
    (o) => o.needsClarification,
  ).length;

  const selectedOrder =
    (allOrders ?? []).find((o) => o._id === selectedOrderId) ?? null;

  const patientNameId = useId();
  const patientPhoneId = useId();
  const labSelectId = useId();
  const trayId = useId();
  const sizeId = useId();
  const frameSelectId = useId();
  const lensSelectId = useId();
  const notesId = useId();
  const searchInputId = useId();

  const handleFileChosen = async (file: File | undefined) => {
    if (!file) return;
    setFormError(null);
    setLastCreatedBanner(null);
    setCompressing(true);
    try {
      const compressed = await compressRxPhoto(file);
      setPhoto(compressed);
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Could not read selected prescription photo.",
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setLastCreatedBanner(null);

    if (!photo) {
      setFormError("Please snap or choose the prescription photo first.");
      return;
    }
    if (!patientName.trim()) {
      setFormError("Patient name is required.");
      return;
    }
    if (!labOrgId) {
      setFormError("Please add or select a partner optical lab first.");
      return;
    }

    setSubmitting(true);
    try {
      setSubmitStep("Preparing upload...");
      const uploadTarget = await prepareUpload({
        fileName: photo.fileName,
        contentType: photo.contentType,
      });

      setSubmitStep(
        uploadTarget.mode === "r2"
          ? "Uploading crisp Rx to R2..."
          : "Uploading crisp Rx...",
      );

      let storageBackend: "r2" | "convex";
      let rxImageKey: string | undefined;
      let rxStorageId: Id<"_storage"> | undefined;

      if (uploadTarget.mode === "r2") {
        const res = await fetch(uploadTarget.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": photo.contentType },
          body: photo.blob,
        });
        if (!res.ok) {
          throw new Error(`R2 upload failed (${res.status}). Check bucket CORS policy.`);
        }
        storageBackend = "r2";
        rxImageKey = uploadTarget.fileKey;
      } else {
        const res = await fetch(uploadTarget.uploadUrl, {
          method: "POST",
          headers: { "Content-Type": photo.contentType },
          body: photo.blob,
        });
        if (!res.ok) {
          throw new Error(`Storage upload failed (${res.status}).`);
        }
        const json = (await res.json()) as { storageId: Id<"_storage"> };
        storageBackend = "convex";
        rxStorageId = json.storageId;
      }

      setSubmitStep("Sending order to optical lab...");
      const result = await createOrder({
        patientId,
        patientName: patientName.trim(),
        patientPhone: patientPhone.trim() || undefined,
        labOrgId: labOrgId as Id<"organizations">,
        storageBackend,
        rxImageKey,
        rxStorageId,
        rxMimeType: photo.contentType,
        rxByteSize: photo.compressedBytes,
        frameType: frameType || undefined,
        lensType: lensType || undefined,
        lensSizeMm: lensSizeMm.trim() || undefined,
        trayNumber: trayNumber.trim() || undefined,
        notes: notes.trim() || undefined,
      });

      const targetLabName = labs.find((l) => l._id === labOrgId)?.name ?? "Optical Lab";
      setLastCreatedBanner(
        `Sent ${result.orderNumber} (${patientName.trim()}) to ${targetLabName}.`,
      );

      // Reset form cleanly for next patient in line
      setPhoto(null);
      setPatientId(undefined);
      setPatientName("");
      setPatientPhone("");
      setTrayNumber("");
      setLensSizeMm("");
      setFrameType("");
      setLensType("");
      setNotes("");
      if (cameraInputRef.current) cameraInputRef.current.value = "";
      if (galleryInputRef.current) galleryInputRef.current.value = "";
    } catch (err) {
      setFormError(err instanceof Error ? err.message : "Failed to send order.");
    } finally {
      setSubmitting(false);
      setSubmitStep(null);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-5 mobile-safe-bottom space-y-6">
      <div className="grid gap-6 lg:grid-cols-12 lg:items-start">
        {/* LEFT COLUMN ON DESKTOP / TOP PRIORITY ON MOBILE: 1-Tap Snap & Send */}
        <section
          aria-labelledby="snap-heading"
          className="lg:col-span-5 rounded-3xl border border-slate-200 bg-white p-5 shadow-xs"
        >
          <div className="flex items-start justify-between gap-3">
            <div>
              <h1 id="snap-heading" className="text-lg font-bold text-slate-900">
                Snap Prescription & Send
              </h1>
              <p className="mt-0.5 text-xs text-slate-600">
                Auto-compressed to crisp ~100 KB {storageMode === "r2" ? "in R2" : ""} — faster than WhatsApp.
              </p>
            </div>
            {storageMode && (
              <span className="shrink-0 rounded-full bg-teal-50 px-2.5 py-1 text-[11px] font-semibold text-teal-800 ring-1 ring-teal-200">
                {storageMode === "r2" ? "R2 Active" : "Convex Storage"}
              </span>
            )}
          </div>

          {labs.length === 0 && (
            <div className="mt-4 rounded-2xl border border-amber-200 bg-amber-50 p-3.5 text-sm text-amber-950">
              <p className="font-semibold">No partner optical lab linked yet</p>
              <p className="mt-0.5 text-xs text-amber-900">
                Add at least one optical lab in Team &amp; Partner Labs to route prescriptions.
              </p>
              <button
                type="button"
                onClick={onGoToTeam}
                className="mt-2.5 inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-amber-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-amber-800"
              >
                <Settings className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Optical Lab</span>
              </button>
            </div>
          )}

          {lastCreatedBanner && (
            <div
              role="status"
              className="mt-4 flex items-start gap-2.5 rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5 text-sm text-emerald-900"
            >
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" aria-hidden="true" />
              <span>{lastCreatedBanner}</span>
            </div>
          )}

          {formError && (
            <div
              role="status"
              className="mt-4 rounded-2xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-800"
            >
              {formError}
            </div>
          )}

          <form onSubmit={handleSubmitOrder} className="mt-4 space-y-4">
            {/* Hidden camera & gallery inputs */}
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="sr-only"
              onChange={(e) => void handleFileChosen(e.target.files?.[0])}
            />
            <input
              ref={galleryInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={(e) => void handleFileChosen(e.target.files?.[0])}
            />

            {!photo ? (
              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => cameraInputRef.current?.click()}
                  className="flex min-h-[56px] w-full items-center justify-center gap-2.5 rounded-2xl bg-teal-700 px-4 py-3 text-base font-semibold text-white shadow-xs transition hover:bg-teal-800 active:scale-[0.99] disabled:opacity-60"
                >
                  {compressing ? (
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  ) : (
                    <Camera className="h-5 w-5" aria-hidden="true" />
                  )}
                  <span>{compressing ? "Compressing Rx..." : "Snap Prescription (Camera)"}</span>
                </button>

                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => galleryInputRef.current?.click()}
                  className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-2xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <ImagePlus className="h-4 w-4 text-slate-600" aria-hidden="true" />
                  <span>Choose Photo from Gallery</span>
                </button>
              </div>
            ) : (
              <div className="rounded-2xl border border-teal-200 bg-teal-50/40 p-3">
                <div className="relative overflow-hidden rounded-xl bg-slate-900">
                  <img
                    src={photo.previewUrl}
                    alt="Compressed prescription preview"
                    className="max-h-56 w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setPhoto(null);
                      if (cameraInputRef.current) cameraInputRef.current.value = "";
                      if (galleryInputRef.current) galleryInputRef.current.value = "";
                    }}
                    aria-label="Remove selected photo"
                    className="absolute right-2 top-2 inline-flex min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-slate-900/80 text-white hover:bg-slate-900"
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-teal-900">
                    {formatBytes(photo.originalBytes)} →{" "}
                    <strong>{formatBytes(photo.compressedBytes)}</strong> · {photo.width}×
                    {photo.height}px
                  </span>
                  <button
                    type="button"
                    onClick={() => cameraInputRef.current?.click()}
                    className="min-h-[36px] rounded-lg border border-teal-300 bg-white px-2.5 py-1 font-semibold text-teal-800 hover:bg-teal-50"
                  >
                    Re-snap
                  </button>
                </div>
              </div>
            )}

            {/* Patient Name + Returning Patient Autocomplete */}
            <div className="relative">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor={patientNameId} className="block text-sm font-medium text-slate-700">
                  Patient Name
                </label>
                {patientId && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal-50 px-2 py-0.5 text-[11px] font-medium text-teal-800">
                    <UserCheck className="h-3 w-3" aria-hidden="true" />
                    Returning patient
                  </span>
                )}
              </div>
              <input
                id={patientNameId}
                type="text"
                required
                value={patientName}
                onChange={(e) => {
                  setPatientName(e.target.value);
                  setPatientId(undefined);
                }}
                placeholder="Start typing patient name..."
                autoComplete="off"
                className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />

              {patientMatches && patientMatches.length > 0 && !patientId && (
                <div className="mt-1.5 rounded-xl border border-slate-200 bg-white p-1.5 shadow-md space-y-1">
                  <p className="px-2 pt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                    Returning Patients
                  </p>
                  {patientMatches.map((p) => (
                    <button
                      key={p._id}
                      type="button"
                      onClick={() => {
                        setPatientId(p._id);
                        setPatientName(p.name);
                        if (p.phone) setPatientPhone(p.phone);
                      }}
                      className="flex min-h-[44px] w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-sm hover:bg-teal-50"
                    >
                      <span className="font-medium text-slate-900">{p.name}</span>
                      {p.phone && (
                        <span className="text-xs text-slate-500">{p.phone}</span>
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label htmlFor={patientPhoneId} className="block text-sm font-medium text-slate-700">
                  Patient Phone <span className="text-xs font-normal text-slate-500">(optional)</span>
                </label>
                <input
                  id={patientPhoneId}
                  type="tel"
                  inputMode="tel"
                  value={patientPhone}
                  onChange={(e) => setPatientPhone(e.target.value)}
                  placeholder="+91 98..."
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                />
              </div>

              <div>
                <label htmlFor={labSelectId} className="block text-sm font-medium text-slate-700">
                  Send to Optical Lab
                </label>
                <select
                  id={labSelectId}
                  required
                  value={labOrgId}
                  onChange={(e) => setLabOrgId(e.target.value)}
                  className="mt-1 min-h-[48px] w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
                >
                  {labs.length === 0 ? (
                    <option value="">No lab available</option>
                  ) : (
                    labs.map((lab) => (
                      <option key={lab._id} value={lab._id}>
                        {lab.name}
                        {lab.city ? ` · ${lab.city}` : ""}
                      </option>
                    ))
                  )}
                </select>
              </div>
            </div>

            {/* Optional quick tray/frame/lens specs without cluttering 10s flow */}
            <details className="rounded-2xl border border-slate-200 bg-slate-50 p-3.5">
              <summary className="cursor-pointer select-none text-sm font-semibold text-slate-700">
                Optional Frame / Lens / Tray Details
              </summary>
              <div className="mt-3 space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor={trayId} className="block text-xs font-medium text-slate-700">
                      Box / Tray #
                    </label>
                    <input
                      id={trayId}
                      type="text"
                      value={trayNumber}
                      onChange={(e) => setTrayNumber(e.target.value)}
                      placeholder="Tray-14"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 sm:text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor={sizeId} className="block text-xs font-medium text-slate-700">
                      Frame Size (mm)
                    </label>
                    <input
                      id={sizeId}
                      type="text"
                      value={lensSizeMm}
                      onChange={(e) => setLensSizeMm(e.target.value)}
                      placeholder="52-18-140"
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 sm:text-sm"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label htmlFor={frameSelectId} className="block text-xs font-medium text-slate-700">
                      Frame Type
                    </label>
                    <select
                      id={frameSelectId}
                      value={frameType}
                      onChange={(e) =>
                        setFrameType(e.target.value as typeof frameType)
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 sm:text-sm"
                    >
                      <option value="">Not specified</option>
                      {Object.entries(FRAME_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor={lensSelectId} className="block text-xs font-medium text-slate-700">
                      Lens Type
                    </label>
                    <select
                      id={lensSelectId}
                      value={lensType}
                      onChange={(e) =>
                        setLensType(e.target.value as typeof lensType)
                      }
                      className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 sm:text-sm"
                    >
                      <option value="">Not specified</option>
                      {Object.entries(LENS_LABELS).map(([k, label]) => (
                        <option key={k} value={k}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor={notesId} className="block text-xs font-medium text-slate-700">
                    Lab Instructions / Tint / Coating Note
                  </label>
                  <input
                    id={notesId}
                    type="text"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="e.g., Blue-cut ARC, urgent pickup tomorrow"
                    className="mt-1 min-h-[44px] w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-base text-slate-900 sm:text-sm"
                  />
                </div>
              </div>
            </details>

            <button
              type="submit"
              disabled={submitting || compressing || labs.length === 0}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Send className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{submitStep ?? "Send Order to Lab"}</span>
            </button>
          </form>
        </section>

        {/* RIGHT COLUMN ON DESKTOP / BELOW ON MOBILE: Live Orders & Dispatch Feed */}
        <section aria-labelledby="orders-feed-heading" className="lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="orders-feed-heading" className="text-lg font-bold text-slate-900">
                Live Orders &amp; Dispatch
              </h2>
              <p className="text-xs text-slate-600">
                Updates automatically when optical labs mark jobs{" "}
                <strong className="text-amber-700">Production</strong> or{" "}
                <strong className="text-emerald-700">Dispatched</strong>.
              </p>
            </div>
            {clarificationCount > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-semibold text-rose-800">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                {clarificationCount} need photo resnap
              </span>
            )}
          </div>

          {/* Search + Status Filter Controls */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <search className="relative flex-1">
              <label htmlFor={searchInputId} className="sr-only">
                Search by order number, patient, tray, or lab
              </label>
              <Search
                className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                id={searchInputId}
                type="search"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search order #, patient, tray, lab..."
                className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
              />
            </search>

            <div className="flex gap-1.5 rounded-2xl border border-slate-200 bg-white p-1">
              {(
                [
                  { id: "all", label: "All", count: allOrders?.length ?? 0 },
                  { id: "production", label: "Production", count: productionCount },
                  { id: "dispatched", label: "Dispatched", count: dispatchedCount },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  aria-pressed={statusFilter === pill.id}
                  onClick={() => setStatusFilter(pill.id)}
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold transition ${
                    statusFilter === pill.id
                      ? "bg-slate-900 text-white"
                      : "text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <span>{pill.label}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 text-[11px] ${
                      statusFilter === pill.id
                        ? "bg-white/20 text-white"
                        : "bg-slate-100 text-slate-700"
                    }`}
                  >
                    {pill.count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Orders Cards */}
          {allOrders === undefined ? (
            <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white py-12 text-sm text-slate-500">
              <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
              Loading prescriptions...
            </div>
          ) : filteredOrders.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <p className="text-sm font-semibold text-slate-800">
                No matching orders found
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Snap a prescription on the left to dispatch your first spectacle order to an optical lab.
              </p>
            </div>
          ) : (
            <ul className="space-y-3">
              {filteredOrders.map((order) => {
                const cleanPhone = order.patientPhone?.replace(/[^\d+]/g, "");
                const waUrl = cleanPhone
                  ? `https://wa.me/${cleanPhone.replace(/^\+/, "")}?text=${encodeURIComponent(
                      `Hello ${order.patientName}, your spectacles (${order.orderNumber}) are Dispatched and ready! — ${order.clinicName}`,
                    )}`
                  : null;

                return (
                  <li
                    key={order._id}
                    className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs transition hover:border-slate-300"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold tracking-wide text-teal-800">
                            {order.orderNumber}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              order.status === "dispatched"
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {order.status === "dispatched" ? (
                              <Truck className="h-3 w-3" aria-hidden="true" />
                            ) : (
                              <Wrench className="h-3 w-3" aria-hidden="true" />
                            )}
                            {order.status === "dispatched" ? "Dispatched" : "Production"}
                          </span>

                          {order.needsClarification && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-0.5 text-xs font-semibold text-rose-800">
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              Resnap requested
                            </span>
                          )}
                        </div>

                        <h3 className="mt-1 text-base font-bold text-slate-900">
                          {order.patientName}
                        </h3>
                        <p className="text-xs text-slate-500">
                          Lab: <strong className="text-slate-700">{order.labName}</strong> ·{" "}
                          {new Date(order.createdAt).toLocaleString([], {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        {order.status === "dispatched" && waUrl && (
                          <a
                            href={waUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-emerald-600 px-3 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
                          >
                            <MessageCircle className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>WhatsApp</span>
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setSelectedOrderId(order._id)}
                          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                        >
                          <Eye className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                          <span>Inspect Rx</span>
                        </button>
                      </div>
                    </div>

                    {(order.trayNumber ||
                      order.frameType ||
                      order.lensType ||
                      order.lensSizeMm ||
                      order.labNote ||
                      order.notes) && (
                      <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-2.5 text-xs">
                        {order.trayNumber && (
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-medium text-slate-700">
                            Tray #{order.trayNumber}
                          </span>
                        )}
                        {order.frameType && (
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">
                            {FRAME_LABELS[order.frameType]}
                          </span>
                        )}
                        {order.lensType && (
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-slate-700">
                            {LENS_LABELS[order.lensType]}
                          </span>
                        )}
                        {order.lensSizeMm && (
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-slate-700">
                            {order.lensSizeMm} mm
                          </span>
                        )}
                        {order.notes && (
                          <span className="rounded-lg bg-slate-50 px-2 py-0.5 text-slate-600">
                            Doctor: {order.notes}
                          </span>
                        )}
                        {order.labNote && (
                          <span
                            className={`rounded-lg px-2 py-0.5 font-medium ${
                              order.needsClarification
                                ? "bg-rose-50 text-rose-800"
                                : "bg-teal-50 text-teal-800"
                            }`}
                          >
                            Lab: {order.labNote}
                          </span>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <RxLightboxDialog
        order={selectedOrder}
        orgType="clinic"
        onClose={() => setSelectedOrderId(null)}
      />
    </main>
  );
}
