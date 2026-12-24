import { useId } from "react";
import { LogOut, Menu, Settings, Building2, Microscope } from "lucide-react";

interface NavbarProps {
  activeView: "orders" | "team";
  onChangeView: (view: "orders" | "team") => void;
  userName?: string;
  role?: "admin" | "doctor" | "lab";
  orgName?: string;
  orgType?: "clinic" | "lab";
  pendingCount?: number;
  storageMode?: "r2" | "convex" | null;
  onSignOut: () => void;
}

export function OptiMizeLogo() {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width="32"
        height="32"
        viewBox="0 0 64 64"
        fill="none"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="16" fill="#0F766E" />
        <circle cx="21" cy="33" r="10.5" stroke="#FFFFFF" strokeWidth="3.5" />
        <circle cx="43" cy="33" r="10.5" stroke="#FFFFFF" strokeWidth="3.5" />
        <path
          d="M31.5 32.5C31.5 29.8 32.5 29.8 32.5 32.5"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="M10.5 31.5H7.5M56.5 31.5H53.5"
          stroke="#FFFFFF"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <circle cx="21" cy="33" r="3" fill="#99F6E4" />
        <circle cx="43" cy="33" r="3" fill="#99F6E4" />
      </svg>
      <span className="text-xl font-bold tracking-tight text-slate-900">
        opti<span className="text-teal-700">-</span>mize
      </span>
    </span>
  );
}

export function Navbar({
  activeView,
  onChangeView,
  userName,
  role,
  orgName,
  orgType,
  pendingCount = 0,
  storageMode,
  onSignOut,
}: NavbarProps) {
  const menuId = useId();
  const isClinicUser = orgType === "clinic";

  return (
    <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              onChangeView("orders");
            }}
            className="focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 rounded-lg"
          >
            <OptiMizeLogo />
          </a>

          {orgName && (
            <span className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              {isClinicUser ? (
                <Building2 className="h-3.5 w-3.5 text-teal-700" aria-hidden="true" />
              ) : (
                <Microscope className="h-3.5 w-3.5 text-amber-700" aria-hidden="true" />
              )}
              <span className="truncate max-w-44">{orgName}</span>
            </span>
          )}
        </div>

        {/* Desktop inline nav */}
        <nav aria-label="Primary" className="hidden md:flex items-center gap-2">
          <button
            type="button"
            aria-current={activeView === "orders" ? "page" : undefined}
            onClick={() => onChangeView("orders")}
            className={`min-h-[44px] rounded-xl px-3.5 py-2 text-sm font-medium transition ${
              activeView === "orders"
                ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            }`}
          >
            {isClinicUser ? "Orders & Dispatch" : "Lab Queue"}
          </button>

          {(role === "admin" || role === "doctor") && (
            <button
              type="button"
              aria-current={activeView === "team" ? "page" : undefined}
              onClick={() => onChangeView("team")}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-medium transition ${
                activeView === "team"
                  ? "bg-teal-50 text-teal-800 ring-1 ring-teal-200"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Settings className="h-4 w-4" aria-hidden="true" />
              <span>Team & Labs</span>
              {pendingCount > 0 && (
                <span className="rounded-full bg-rose-600 px-1.5 py-0.5 text-xs font-semibold text-white">
                  {pendingCount}
                </span>
              )}
            </button>
          )}

          {storageMode && (
            <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
              {storageMode === "r2" ? "R2 Storage" : "Convex Dev Storage"}
            </span>
          )}

          <div className="ml-1 flex items-center gap-2 border-l border-slate-200 pl-3">
            <span className="text-xs font-medium text-slate-600 max-w-28 truncate">
              {userName}
            </span>
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Sign out</span>
            </button>
          </div>
        </nav>

        {/* Mobile native Popover menu per Modern Web Guidance */}
        <div className="md:hidden">
          <button
            type="button"
            popoverTarget={menuId}
            popoverTargetAction="toggle"
            aria-controls={menuId}
            aria-label="Open menu"
            className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            <Menu className="h-5 w-5" aria-hidden="true" />
          </button>

          <div
            id={menuId}
            popover="auto"
            className="fixed inset-x-4 top-16 m-0 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl"
          >
            <div className="mb-2 border-b border-slate-100 pb-2">
              <p className="text-sm font-semibold text-slate-900">{userName}</p>
              {orgName && (
                <p className="text-xs text-slate-500">
                  {orgName} ({isClinicUser ? "Clinic" : "Optical Lab"})
                </p>
              )}
            </div>

            <div className="flex flex-col gap-1.5">
              <button
                type="button"
                popoverTarget={menuId}
                popoverTargetAction="hide"
                aria-current={activeView === "orders" ? "page" : undefined}
                onClick={() => onChangeView("orders")}
                className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-800 hover:bg-slate-100"
              >
                <span>{isClinicUser ? "Orders & Dispatch" : "Lab Queue"}</span>
              </button>

              {(role === "admin" || role === "doctor") && (
                <button
                  type="button"
                  popoverTarget={menuId}
                  popoverTargetAction="hide"
                  aria-current={activeView === "team" ? "page" : undefined}
                  onClick={() => onChangeView("team")}
                  className="flex min-h-[44px] w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm font-medium text-slate-800 hover:bg-slate-100"
                >
                  <span>Team & Partner Labs</span>
                  {pendingCount > 0 && (
                    <span className="rounded-full bg-rose-600 px-2 py-0.5 text-xs font-semibold text-white">
                      {pendingCount}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                popoverTarget={menuId}
                popoverTargetAction="hide"
                onClick={onSignOut}
                className="flex min-h-[44px] w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-700 hover:bg-rose-50"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign out</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  );
}
