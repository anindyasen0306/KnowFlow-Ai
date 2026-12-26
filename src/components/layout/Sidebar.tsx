import { useWorkspace } from "../../lib/workspace";
import { initialsFromName } from "../../lib/utils";
import { useEffect } from "react";
import { NavLink } from "react-router";
import {
  ChevronsLeft,
  ChevronsRight,
  FileText,
  LayoutDashboard,
  MessageSquare,
  MessagesSquare,
  Settings,
  Workflow,
  X,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  label: string;
  to: string;
  icon: LucideIcon;
}

const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", to: "/dashboard", icon: LayoutDashboard },
  { label: "Documents", to: "/documents", icon: FileText },
  { label: "AI Chat", to: "/chat", icon: MessageSquare },
  { label: "Conversations", to: "/conversations", icon: MessagesSquare },
  { label: "Settings", to: "/settings", icon: Settings },
];

export interface SidebarProps {
  collapsed: boolean;
  mobileOpen: boolean;
  onToggleCollapsed: () => void;
  onCloseMobile: () => void;
}

export function Sidebar({
  collapsed,
  mobileOpen,
  onToggleCollapsed,
  onCloseMobile,
}: SidebarProps) {
  const { profile } = useWorkspace();
  const showLabels = mobileOpen || !collapsed;

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onCloseMobile();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [mobileOpen, onCloseMobile]);

  return (
    <>
      {mobileOpen ? (
        <button
          type="button"
          aria-label="Close navigation"
          onClick={onCloseMobile}
          className="fixed inset-0 z-40 bg-slate-900/30 backdrop-blur-[1px] lg:hidden"
        />
      ) : null}

      <aside
        aria-label="Sidebar"
        className={[
          "fixed inset-y-0 left-0 z-50 flex w-[272px] flex-col border-r border-slate-200 bg-white",
          "transition-[width,transform] duration-200 ease-out",
          mobileOpen ? "translate-x-0" : "-translate-x-full",
          "lg:translate-x-0",
          collapsed ? "lg:w-[76px]" : "lg:w-[264px]",
        ].join(" ")}
      >
        <div
          className={`flex h-16 shrink-0 items-center border-b border-slate-200 ${
            showLabels ? "justify-between gap-2 px-4" : "justify-center px-3"
          }`}
        >
          <NavLink
            to="/dashboard"
            onClick={onCloseMobile}
            className="flex items-center gap-2.5 rounded-lg focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none"
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] bg-emerald-600 text-white shadow-sm">
              <Workflow size={18} strokeWidth={2.2} aria-hidden="true" />
            </span>
            {showLabels ? (
              <span className="flex items-baseline gap-1.5">
                <span className="text-[15px] font-semibold tracking-tight text-slate-900">
                  KnowFlow
                </span>
                <span className="rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.08em] text-emerald-600">
                  AI
                </span>
              </span>
            ) : null}
          </NavLink>

          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Close navigation"
            className="rounded-md p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 lg:hidden"
          >
            <X size={18} aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-4">
          <p
            className={
              showLabels
                ? "px-2 pb-2 text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-400"
                : "sr-only"
            }
          >
            Workspace
          </p>
          <ul className="space-y-0.5">
            {NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  onClick={onCloseMobile}
                  title={showLabels ? undefined : item.label}
                  className={({ isActive }) =>
                    [
                      "group flex items-center gap-2.5 rounded-lg py-2 text-sm font-medium transition-colors",
                      "focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none",
                      showLabels ? "px-2.5" : "justify-center px-0",
                      isActive
                        ? "bg-emerald-50 text-emerald-700"
                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                    ].join(" ")
                  }
                >
                  {({ isActive }) => (
                    <>
                      <item.icon
                        size={18}
                        strokeWidth={1.9}
                        aria-hidden="true"
                        className={
                          isActive
                            ? "text-emerald-600"
                            : "text-slate-400 group-hover:text-slate-600"
                        }
                      />
                      <span className={showLabels ? "truncate" : "sr-only"}>
                        {item.label}
                      </span>
                    </>
                  )}
                </NavLink>
              </li>
            ))}
          </ul>
        </nav>

        <div className="mt-auto border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={onToggleCollapsed}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className={[
              "mb-2 hidden w-full items-center gap-2 rounded-lg py-2 text-xs font-medium text-slate-500 transition-colors lg:flex",
              "hover:bg-slate-100 hover:text-slate-900 focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2 focus-visible:outline-none",
              showLabels ? "px-2.5" : "justify-center px-0",
            ].join(" ")}
          >
            {collapsed ? (
              <ChevronsRight size={16} aria-hidden="true" />
            ) : (
              <ChevronsLeft size={16} aria-hidden="true" />
            )}
            {showLabels ? <span>Collapse</span> : null}
          </button>

          <NavLink
            to="/settings"
            aria-label="Account settings"
            onClick={onCloseMobile}
            className={`flex items-center gap-2.5 rounded-lg px-1 py-1 ${
              showLabels ? "" : "justify-center"
            }`}
          >
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-slate-900 text-[11px] font-semibold text-white">
              {initialsFromName(profile.name)}
            </span>
            {showLabels ? (
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">
                  {profile.name}
                </p>
                <p className="truncate text-xs text-slate-500">
                  {profile.email}
                </p>
              </div>
            ) : null}
          </NavLink>
        </div>
      </aside>
    </>
  );
}
