"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  X,
} from "lucide-react";
import { formatPersianNumber } from "@/data/properties";
import { useUser } from "@/context/UserContext";
import { useDialog } from "@/context/DialogContext";

export interface DashboardNavItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  href?: string;
  onClick?: () => void;
  badge?: number | string;
  highlight?: boolean;
  iconClassName?: string;
}

export interface DashboardNavGroup {
  id: string;
  title: string;
  items: DashboardNavItem[];
}

export interface DashboardSidebarShellProps {
  groups: DashboardNavGroup[];
  activeId: string;
  onSelect: (id: string) => void;
  accent?: "amber" | "purple" | "teal";
  onOpenSettings?: () => void;
  hideSidebar?: boolean;
  children: React.ReactNode;
}

const ACTIVE_CLASSES: Record<
  NonNullable<DashboardSidebarShellProps["accent"]>,
  string
> = {
  amber:
    "bg-gradient-to-l from-amber-500 to-amber-600 text-slate-950 shadow-md shadow-amber-500/20",
  purple:
    "bg-gradient-to-l from-purple-500 to-indigo-600 text-white shadow-md shadow-purple-500/20",
  teal:
    "bg-gradient-to-l from-teal-500 to-emerald-600 text-slate-950 shadow-md shadow-teal-500/20",
};

const ACTIVE_BADGE_CLASSES: Record<
  NonNullable<DashboardSidebarShellProps["accent"]>,
  string
> = {
  amber: "bg-slate-950/25 text-slate-950",
  purple: "bg-white/20 text-white",
  teal: "bg-slate-950/25 text-slate-950",
};

export default function DashboardSidebarShell({
  groups,
  activeId,
  onSelect,
  accent = "amber",
  hideSidebar = false,
  children,
}: DashboardSidebarShellProps) {
  const { logout } = useUser();
  const { confirm } = useDialog();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  if (hideSidebar) {
    return <div className="space-y-6">{children}</div>;
  }

  const visibleGroups = groups.filter((group) => group.items.length > 0);
  const flatItems = visibleGroups.flatMap((group) => group.items);
  const activeItem = flatItems.find((item) => item.id === activeId);
  const quickItems = flatItems.slice(0, 4);

  const handleSelect = (id: string) => {
    setMobileOpen(false);
    onSelect(id);
    if (typeof window !== "undefined" && window.location.pathname === "/profile") {
      window.history.replaceState(null, "", `/profile?tab=${encodeURIComponent(id)}`);
    }
  };

  const handleLogout = async () => {
    const ok = await confirm({
      title: "خروج از حساب کاربری",
      message: "آیا مایل به خروج از حساب کاربری خود هستید؟",
      confirmLabel: "بله، خروج از حساب",
      cancelLabel: "انصراف",
      tone: "danger",
    });
    if (!ok) return;
    setMobileOpen(false);
    await logout();
  };

  const renderBadge = (badge: number | string | undefined, isActive: boolean) => {
    if (badge === undefined || badge === null) return null;
    if (typeof badge === "number" && badge <= 0) return null;
    const text =
      typeof badge === "number" ? formatPersianNumber(badge) : String(badge);
    return (
      <span
        className={`mr-auto px-1.5 py-0.5 rounded-full text-[10px] font-black leading-none shrink-0 ${
          isActive
            ? ACTIVE_BADGE_CLASSES[accent]
            : "bg-slate-800 text-slate-200 border border-slate-700/80"
        }`}
      >
        {text}
      </span>
    );
  };

  const renderNavItem = (item: DashboardNavItem, isCompact: boolean) => {
    const Icon = item.icon;
    const isActive = !item.href && !item.onClick && item.id === activeId;
    const baseClasses = `w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition-all cursor-pointer ${
      isCompact ? "justify-center px-0" : ""
    } ${
      isActive
        ? ACTIVE_CLASSES[accent]
        : item.highlight
        ? "bg-amber-500/10 text-amber-300 border border-amber-500/30 hover:bg-amber-500/20"
        : "text-slate-300 hover:text-white hover:bg-slate-800/80 border border-transparent"
    }`;

    const iconEl = (
      <Icon
        className={`w-4 h-4 shrink-0 ${
          isActive ? "" : item.iconClassName || ""
        }`}
      />
    );

    const content = (
      <>
        {iconEl}
        {!isCompact && (
          <>
            <span className="truncate">{item.label}</span>
            {renderBadge(item.badge, isActive)}
          </>
        )}
      </>
    );

    if (item.href) {
      return (
        <Link
          key={item.id}
          href={item.href}
          title={item.label}
          onClick={() => setMobileOpen(false)}
          className={baseClasses}
        >
          {content}
        </Link>
      );
    }

    if (item.onClick) {
      return (
        <button
          key={item.id}
          type="button"
          title={item.label}
          onClick={() => {
            setMobileOpen(false);
            item.onClick?.();
          }}
          className={baseClasses}
        >
          {content}
        </button>
      );
    }

    return (
      <button
        key={item.id}
        type="button"
        title={item.label}
        onClick={() => handleSelect(item.id)}
        className={baseClasses}
      >
        {content}
      </button>
    );
  };

  const renderSidebarBody = (isCompact: boolean, isMobileDrawer: boolean) => (
    <div dir="rtl" className="flex flex-col min-h-full gap-4">
      <nav aria-label="منوی میز کار" className="flex-1 space-y-4">
        {visibleGroups.map((group) => (
          <div key={group.id} className="space-y-1">
            {!isCompact && (
              <div className="flex items-center gap-2 px-2 pb-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#38bdf8] shrink-0" />
                <span className="text-[11px] font-extrabold tracking-wide text-[#38bdf8] truncate">
                  {group.title}
                </span>
              </div>
            )}

            {group.items.map((item) => renderNavItem(item, isCompact))}
          </div>
        ))}
      </nav>

      {/* Clean Sidebar Footer: Collapse Toggle & Logout */}
      <div className="mt-auto pt-3 border-t border-slate-800/80 space-y-1.5">
        {!isMobileDrawer && (
          <button
            type="button"
            title={isCompact ? "باز کردن منو" : "جمع کردن منو"}
            onClick={() => setCollapsed((prev) => !prev)}
            className={`hidden lg:flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition-all cursor-pointer text-slate-400 hover:text-slate-200 hover:bg-slate-800/70 border border-transparent ${
              isCompact ? "justify-center px-0" : ""
            }`}
          >
            {isCompact ? (
              <PanelLeftOpen className="w-4 h-4 shrink-0" />
            ) : (
              <>
                <PanelLeftClose className="w-4 h-4 shrink-0" />
                <span className="truncate">جمع کردن منو</span>
              </>
            )}
          </button>
        )}

        <button
          type="button"
          onClick={handleLogout}
          title="خروج از حساب کاربری"
          className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2.5 text-xs font-bold transition-all cursor-pointer bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/25 hover:border-rose-400/50 text-rose-300 hover:text-rose-200 ${
            isCompact ? "justify-center px-0" : ""
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCompact && <span className="truncate">خروج از حساب</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col lg:flex-row gap-6 items-start">
      {/* Mobile Navigation Bar & Quick Pill Strip */}
      <div className="lg:hidden w-full space-y-2.5">
        <button
          type="button"
          onClick={() => setMobileOpen(true)}
          className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-900/90 border border-slate-800 text-xs font-bold text-slate-100 hover:border-slate-700 transition-all cursor-pointer"
        >
          <span className="inline-flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-xl bg-[#38bdf8]/15 border border-[#38bdf8]/35 text-[#38bdf8] flex items-center justify-center shrink-0">
              <Menu className="w-4 h-4" />
            </span>
            <span className="truncate">{activeItem?.label || "منوی میز کار"}</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] text-[#38bdf8] shrink-0">
            <span>همه بخش‌ها</span>
            <ChevronLeft className="w-3.5 h-3.5" />
          </span>
        </button>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          {quickItems.map((item) => {
            const Icon = item.icon;
            const isActive = !item.href && !item.onClick && item.id === activeId;
            const cls = `h-9 px-3 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 border transition-all cursor-pointer ${
              isActive
                ? `${ACTIVE_CLASSES[accent]} border-transparent`
                : "bg-slate-900/70 border-slate-800 text-slate-300 hover:text-white"
            }`;
            if (item.href) {
              return (
                <Link key={item.id} href={item.href} className={cls}>
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </Link>
              );
            }
            if (item.onClick) {
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => item.onClick?.()}
                  className={cls}
                >
                  <Icon className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.label}</span>
                </button>
              );
            }
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className={cls}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Mobile Slide-Over Drawer (opens from LEFT in RTL) */}
      {mobileOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden bg-slate-950/75 backdrop-blur-sm flex justify-end"
          onClick={() => setMobileOpen(false)}
        >
          <aside
            className="w-[82vw] max-w-[300px] h-full bg-slate-900 border-r border-slate-800 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="h-full overflow-y-auto yk-scroll-right p-4">
              <div dir="rtl" className="flex flex-col gap-3 min-h-full">
                <div className="flex items-center justify-between pb-2.5 border-b border-slate-800">
                  <span className="text-xs font-black text-[#38bdf8]">
                    ناوبری میز کار
                  </span>
                  <button
                    type="button"
                    onClick={() => setMobileOpen(false)}
                    aria-label="بستن منو"
                    className="w-8 h-8 rounded-xl flex items-center justify-center bg-slate-800/80 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                {renderSidebarBody(false, true)}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Main Workspace Canvas (FIRST in RTL => RIGHT side) */}
      <div className="min-w-0 flex-1 w-full space-y-6">{children}</div>

      {/* Desktop Sticky Left Sidebar (rounded outer shell clips inset right scrollbar cleanly) */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-[84px] rounded-3xl overflow-hidden bg-slate-900/80 backdrop-blur-md border border-slate-800 shadow-xl transition-[width] duration-200 ${
          collapsed ? "w-[74px]" : "w-[264px]"
        }`}
      >
        <div
          className={`max-h-[calc(100vh-104px)] overflow-y-auto yk-scroll-right ${
            collapsed ? "p-2.5" : "p-4"
          }`}
        >
          {renderSidebarBody(collapsed, false)}
        </div>
      </aside>
    </div>
  );
}
