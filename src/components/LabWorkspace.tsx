import { useMutation, useQuery } from "convex/react";
import { useId, useState } from "react";
import {
  AlertTriangle,
  Eye,
  Loader2,
  Search,
  Truck,
  Wrench,
} from "lucide-react";
import { api } from "../../convex/_generated/api";
import type { Id } from "../../convex/_generated/dataModel";
import { formatBytes } from "../lib/imageCompression";
import { FRAME_LABELS, LENS_LABELS } from "../lib/types";
import { RxLightboxDialog } from "./RxLightboxDialog";

export function LabWorkspace() {
  const updateOrderStatus = useMutation(api.orders.updateOrderStatus);

  const [statusFilter, setStatusFilter] = useState<"all" | "production" | "dispatched">(
    "all",
  );
  const [searchTerm, setSearchTerm] = useState("");
  const [updatingId, setUpdatingId] = useState<Id<"orders"> | null>(null);
  const [selectedOrderId, setSelectedOrderId] = useState<Id<"orders"> | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const allOrders = useQuery(api.orders.listOrders, {
    statusFilter: "all",
    search: searchTerm.trim() || undefined,
  });

  const filteredOrders = (allOrders ?? []).filter((o) =>
    statusFilter === "all" ? true : o.status === statusFilter,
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

  const searchInputId = useId();

  const handleToggleStatus = async (
    orderId: Id<"orders">,
    currentStatus: "production" | "dispatched",
  ) => {
    setErrorMsg(null);
    setUpdatingId(orderId);
    try {
      await updateOrderStatus({
        orderId,
        status: currentStatus === "production" ? "dispatched" : "production",
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Could not update order status.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <main className="mx-auto max-w-6xl px-4 py-5 mobile-safe-bottom space-y-5">
      {/* Live KPI strip */}
      <section aria-label="Queue summary" className="grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-3.5">
          <p className="text-xs font-medium text-amber-800">In Production</p>
          <p className="mt-1 text-2xl font-bold text-amber-950">{productionCount}</p>
        </div>
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-3.5">
          <p className="text-xs font-medium text-emerald-800">Dispatched</p>
          <p className="mt-1 text-2xl font-bold text-emerald-950">{dispatchedCount}</p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-3.5">
          <p className="text-xs font-medium text-slate-600">Need Resnap</p>
          <p className="mt-1 text-2xl font-bold text-rose-700">{clarificationCount}</p>
        </div>
      </section>

      {errorMsg && (
        <div
          role="status"
          className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
        >
          {errorMsg}
        </div>
      )}

      {/* Search + Filter controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <search className="relative flex-1">
          <label htmlFor={searchInputId} className="sr-only">
            Search assigned lab jobs by order #, patient, clinic, or tray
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
            placeholder="Search order #, patient, clinic, tray..."
            className="min-h-[48px] w-full rounded-xl border border-slate-300 bg-white pl-10 pr-4 text-base text-slate-900 sm:text-sm focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
          />
        </search>

        <div className="flex gap-1.5 rounded-2xl border border-slate-200 bg-white p-1">
          {(
            [
              { id: "all", label: "All Jobs", count: allOrders?.length ?? 0 },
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

      {/* Container-query responsive queue table */}
      {allOrders === undefined ? (
        <div className="flex items-center justify-center rounded-3xl border border-slate-200 bg-white py-12 text-sm text-slate-500">
          <Loader2 className="mr-2 h-4 w-4 animate-spin text-teal-700" aria-hidden="true" />
          Loading optical lab queue...
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="rounded-3xl border border-dashed border-slate-300 bg-white p-8 text-center">
          <p className="text-sm font-semibold text-slate-800">
            No jobs in this view
          </p>
          <p className="mt-1 text-xs text-slate-500">
            New prescriptions sent by partner clinics appear here instantaneously.
          </p>
        </div>
      ) : (
        <div
          className="orders-table-wrap rounded-2xl border border-slate-200 bg-white shadow-xs"
          tabIndex={0}
          role="region"
          aria-label="Optical Lab Job Queue"
        >
          <table className="responsive-orders-table w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-600">
                <th scope="col" className="sticky top-0 z-10 bg-slate-50 px-4 py-3">
                  Order &amp; Clinic
                </th>
                <th scope="col" className="sticky top-0 z-10 bg-slate-50 px-4 py-3">
                  Patient &amp; Lens Specs
                </th>
                <th scope="col" className="sticky top-0 z-10 bg-slate-50 px-4 py-3">
                  Prescription
                </th>
                <th scope="col" className="sticky top-0 z-10 bg-slate-50 px-4 py-3">
                  Status
                </th>
                <th scope="col" className="sticky top-0 z-10 bg-slate-50 px-4 py-3 text-right">
                  Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredOrders.map((order) => {
                const isBusy = updatingId === order._id;
                const isDispatched = order.status === "dispatched";

                return (
                  <tr key={order._id} className="hover:bg-slate-50/70">
                    <td data-label="Order" className="px-4 py-3 align-top">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-bold text-teal-800">{order.orderNumber}</span>
                        {order.needsClarification && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                            <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                            Flagged
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs font-medium text-slate-700">
                        {order.clinicName}
                      </p>
                      <p className="text-[11px] text-slate-500">
                        {new Date(order.createdAt).toLocaleString([], {
                          month: "short",
                          day: "numeric",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </p>
                    </td>

                    <td data-label="Patient & Specs" className="px-4 py-3 align-top">
                      <p className="font-semibold text-slate-900">{order.patientName}</p>
                      <div className="mt-1 flex flex-wrap gap-1 text-xs">
                        {order.trayNumber && (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-medium text-slate-700">
                            Tray #{order.trayNumber}
                          </span>
                        )}
                        {order.frameType && (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-700">
                            {FRAME_LABELS[order.frameType]}
                          </span>
                        )}
                        {order.lensType && (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 text-slate-700">
                            {LENS_LABELS[order.lensType]}
                          </span>
                        )}
                        {order.lensSizeMm && (
                          <span className="rounded-md bg-slate-100 px-1.5 py-0.5 font-mono text-slate-700">
                            {order.lensSizeMm} mm
                          </span>
                        )}
                      </div>
                      {order.notes && (
                        <p className="mt-1 text-xs text-slate-600">{order.notes}</p>
                      )}
                    </td>

                    <td data-label="Rx Photo" className="px-4 py-3 align-top">
                      <button
                        type="button"
                        onClick={() => setSelectedOrderId(order._id)}
                        className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
                        <span>View Rx</span>
                        {order.rxByteSize && (
                          <span className="text-[11px] font-normal text-slate-500">
                            ({formatBytes(order.rxByteSize)})
                          </span>
                        )}
                      </button>
                    </td>

                    <td data-label="Status" className="px-4 py-3 align-top">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-semibold ${
                          isDispatched
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {isDispatched ? (
                          <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        {isDispatched ? "Dispatched" : "Production"}
                      </span>
                      {order.labNote && (
                        <p className="mt-1 text-xs text-slate-600">{order.labNote}</p>
                      )}
                    </td>

                    <td data-label="Action" className="px-4 py-3 align-top sm:text-right">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleStatus(order._id, order.status)}
                        className={`inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-semibold transition disabled:opacity-50 ${
                          isDispatched
                            ? "border border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                            : "bg-emerald-600 text-white hover:bg-emerald-700"
                        }`}
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                        ) : isDispatched ? (
                          <Wrench className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <Truck className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                        <span>
                          {isDispatched ? "Move to Production" : "Mark Dispatched"}
                        </span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <RxLightboxDialog
        order={selectedOrder}
        orgType="lab"
        onClose={() => setSelectedOrderId(null)}
      />
    </main>
  );
}
