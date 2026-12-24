import { useAction, useMutation } from "convex/react";
import { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  Loader2,
  MessageCircle,
  Truck,
  Wrench,
  X,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import { compressRxPhoto, formatBytes } from "../lib/imageCompression";
import { FRAME_LABELS, LENS_LABELS, type OrderWithUrl } from "../lib/types";

interface RxLightboxDialogProps {
  order: OrderWithUrl | null;
  orgType: "clinic" | "lab";
  onClose: () => void;
}

export function RxLightboxDialog({
  order,
  orgType,
  onClose,
}: RxLightboxDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const resnapRef = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const noteInputId = useId();

  const getRxImageUrl = useAction(api.r2.getRxImageUrl);
  const prepareUpload = useAction(api.r2.prepareUpload);
  const updateStatus = useMutation(api.orders.updateOrderStatus);
  const flagClarification = useMutation(api.orders.flagPhotoClarification);
  const replaceRxPhoto = useMutation(api.orders.replaceRxPhoto);

  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [loadingImage, setLoadingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [labNote, setLabNote] = useState("");
  const [busy, setBusy] = useState(false);

  // Open/close native <dialog> declaratively and handle Safari closedby fallback
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (order) {
      if (!dialog.open) dialog.showModal();
      setLabNote(order.labNote ?? "");
      setImageError(null);

      if (order.directUrl) {
        setImageUrl(order.directUrl);
        setLoadingImage(false);
      } else {
        setImageUrl(null);
        setLoadingImage(true);
        getRxImageUrl({ orderId: order._id })
          .then((res) => setImageUrl(res.url))
          .catch((err) =>
            setImageError(
              err instanceof Error ? err.message : "Could not load prescription image.",
            ),
          )
          .finally(() => setLoadingImage(false));
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [order, getRxImageUrl]);

  // Safari fallback for closedby="any" light dismiss
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if ("closedBy" in HTMLDialogElement.prototype) return;

    let pressedOutside = false;
    const isOutside = (e: PointerEvent) => {
      const r = dialog.getBoundingClientRect();
      return (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      );
    };

    const onDown = (e: PointerEvent) => {
      pressedOutside = isOutside(e);
    };
    const onUp = (e: PointerEvent) => {
      if (pressedOutside && isOutside(e)) dialog.close();
    };
    dialog.addEventListener("pointerdown", onDown);
    dialog.addEventListener("pointerup", onUp);
    return () => {
      dialog.removeEventListener("pointerdown", onDown);
      dialog.removeEventListener("pointerup", onUp);
    };
  }, []);

  const handleToggleStatus = async () => {
    if (!order) return;
    setBusy(true);
    try {
      const nextStatus =
        order.status === "production" ? "dispatched" : "production";
      await updateStatus({
        orderId: order._id,
        status: nextStatus,
        labNote,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleFlagClarification = async () => {
    if (!order) return;
    setBusy(true);
    try {
      await flagClarification({
        orderId: order._id,
        needsClarification: !order.needsClarification,
        labNote: labNote || "Photo unclear — please re-snap Rx clearly.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResnap = async (file: File | undefined) => {
    if (!file || !order) return;
    setBusy(true);
    setImageError(null);
    try {
      const compressed = await compressRxPhoto(file);
      const target = await prepareUpload({
        fileName: compressed.fileName,
        contentType: compressed.contentType,
      });

      if (target.mode === "r2") {
        const res = await fetch(target.uploadUrl, {
          method: "PUT",
          headers: { "Content-Type": compressed.contentType },
          body: compressed.blob,
        });
        if (!res.ok) throw new Error("Failed to upload photo to R2.");
        await replaceRxPhoto({
          orderId: order._id,
          storageBackend: "r2",
          rxImageKey: target.fileKey,
          rxMimeType: compressed.contentType,
          rxByteSize: compressed.compressedBytes,
        });
      } else {
        const res = await fetch(target.uploadUrl, {
          method: "POST",
          headers: { "Content-Type": compressed.contentType },
          body: compressed.blob,
        });
        if (!res.ok) throw new Error("Failed to upload photo to storage.");
        const { storageId } = (await res.json()) as { storageId: string };
        await replaceRxPhoto({
          orderId: order._id,
          storageBackend: "convex",
          rxStorageId: storageId as any,
          rxMimeType: compressed.contentType,
          rxByteSize: compressed.compressedBytes,
        });
      }
      setImageUrl(compressed.previewUrl);
    } catch (err) {
      setImageError(
        err instanceof Error ? err.message : "Failed to replace Rx photo.",
      );
    } finally {
      setBusy(false);
    }
  };

  const cleanPhone = order?.patientPhone?.replace(/[^\d+]/g, "");
  const whatsappLink =
    cleanPhone && order
      ? `https://wa.me/${cleanPhone.replace(/^\+/, "")}?text=${encodeURIComponent(
          `Hello ${order.patientName}, your spectacles order (${order.orderNumber}) is now ${
            order.status === "dispatched" ? "Dispatched and on the way" : "in Production"
          }. — ${order.clinicName}`,
        )}`
      : null;

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: "any" } as any)}
      aria-labelledby={titleId}
      onClose={() => {
        if (dialogRef.current) dialogRef.current.returnValue = "";
        onClose();
      }}
      className="m-auto w-[min(96vw,56rem)] max-h-[92dvh] rounded-2xl border border-slate-200 bg-white p-0 text-slate-900 shadow-2xl"
    >
      {order && (
        <div className="flex flex-col max-h-[92dvh]">
          <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h1 id={titleId} className="text-lg font-bold text-slate-900 truncate">
                  {order.patientName}
                </h1>
                <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                  {order.orderNumber}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    order.status === "dispatched"
                      ? "bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200"
                      : "bg-amber-50 text-amber-800 ring-1 ring-amber-200"
                  }`}
                >
                  {order.status === "dispatched" ? (
                    <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  {order.status === "dispatched" ? "Dispatched" : "Production"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {order.clinicName} → {order.labName}
                {order.rxByteSize ? ` · ${formatBytes(order.rxByteSize)}` : ""}
              </p>
            </div>

            <button
              type="button"
              autoFocus
              onClick={onClose}
              aria-label="Close prescription dialog"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-100"
            >
              <X className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>

          <div className="grid gap-5 overflow-y-auto p-5 md:grid-cols-[1.35fr_1fr]">
            {/* Prescription Image Pane */}
            <div className="flex flex-col gap-3">
              <div className="relative flex min-h-[260px] items-center justify-center overflow-hidden rounded-2xl border border-slate-200 bg-slate-900">
                {loadingImage && (
                  <div className="flex items-center gap-2 text-sm text-slate-300">
                    <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                    <span>Loading prescription photo...</span>
                  </div>
                )}
                {imageError && (
                  <div className="p-6 text-center text-sm text-rose-300">
                    {imageError}
                  </div>
                )}
                {!loadingImage && imageUrl && (
                  <img
                    src={imageUrl}
                    alt={`Prescription for ${order.patientName}`}
                    className="max-h-[60dvh] w-full object-contain"
                  />
                )}
              </div>

              {orgType === "clinic" && (
                <div>
                  <input
                    ref={resnapRef}
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      void handleResnap(f);
                      e.target.value = "";
                    }}
                  />
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => resnapRef.current?.click()}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-50"
                  >
                    <Camera className="h-4 w-4 text-teal-700" aria-hidden="true" />
                    <span>
                      {order.needsClarification
                        ? "Re-snap Clearer Rx Photo"
                        : "Replace Prescription Photo"}
                    </span>
                  </button>
                </div>
              )}
            </div>

            {/* Specs & Actions */}
            <div className="flex flex-col justify-between gap-4">
              <div className="space-y-4">
                {order.needsClarification && (
                  <div
                    role="status"
                    className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-800"
                  >
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-rose-600"
                      aria-hidden="true"
                    />
                    <div>
                      <p className="font-semibold">Clarification Requested</p>
                      <p className="text-xs text-rose-700">
                        {order.labNote || "Lab requested a clearer prescription photo."}
                      </p>
                    </div>
                  </div>
                )}

                <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm">
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Tray / Ref #</dt>
                    <dd className="font-semibold text-slate-900">
                      {order.trayNumber || "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Lens / Frame mm</dt>
                    <dd className="font-semibold text-slate-900">
                      {order.lensSizeMm || "On photo"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Frame Style</dt>
                    <dd className="font-semibold text-slate-900">
                      {order.frameType ? FRAME_LABELS[order.frameType] : "—"}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-medium text-slate-500">Lens Type</dt>
                    <dd className="font-semibold text-slate-900">
                      {order.lensType ? LENS_LABELS[order.lensType] : "—"}
                    </dd>
                  </div>
                  {order.patientPhone && (
                    <div className="col-span-2">
                      <dt className="text-xs font-medium text-slate-500">Patient Phone</dt>
                      <dd className="font-semibold text-slate-900">
                        {order.patientPhone}
                      </dd>
                    </div>
                  )}
                  {order.notes && (
                    <div className="col-span-2">
                      <dt className="text-xs font-medium text-slate-500">Clinic Note</dt>
                      <dd className="text-slate-800">{order.notes}</dd>
                    </div>
                  )}
                </dl>

                <div>
                  <label
                    htmlFor={noteInputId}
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    {orgType === "lab" ? "Lab Note (visible to clinic)" : "Lab Feedback Note"}
                  </label>
                  <textarea
                    id={noteInputId}
                    rows={2}
                    value={labNote}
                    onChange={(e) => setLabNote(e.target.value)}
                    placeholder="e.g. Ready in courier pouch #4, or blur on right eye AXIS..."
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-teal-700 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleToggleStatus()}
                  className={`inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-semibold text-white transition disabled:opacity-50 ${
                    order.status === "production"
                      ? "bg-emerald-600 hover:bg-emerald-700"
                      : "bg-amber-600 hover:bg-amber-700"
                  }`}
                >
                  {order.status === "production" ? (
                    <>
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>Mark Dispatched</span>
                    </>
                  ) : (
                    <>
                      <Wrench className="h-4 w-4" aria-hidden="true" />
                      <span>Move Back to Production</span>
                    </>
                  )}
                </button>

                {orgType === "lab" && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleFlagClarification()}
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-100 disabled:opacity-50"
                  >
                    <AlertTriangle className="h-4 w-4" aria-hidden="true" />
                    <span>
                      {order.needsClarification
                        ? "Clear Clarification Flag"
                        : "Flag Blurry / Unclear Rx"}
                    </span>
                  </button>
                )}

                {whatsappLink && orgType === "clinic" && (
                  <a
                    href={whatsappLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-800 hover:bg-emerald-100"
                  >
                    <MessageCircle className="h-4 w-4" aria-hidden="true" />
                    <span>Notify Patient on WhatsApp</span>
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </dialog>
  );
}
