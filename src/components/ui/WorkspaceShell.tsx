"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  LifeBuoy,
  LogOut,
  MapPin,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  Settings,
  Video,
  X,
} from "lucide-react";
import VerifiedBadge from "@/components/VerifiedBadge";
import { useModules } from "@/context/ModulesContext";
import { useUser } from "@/context/UserContext";

export interface WorkspaceIdentity {
  fullName: string;
  roleTitle: string;
  roleBadgeClass?: string;
  contactLabel?: string | null;
  avatarUrl?: string | null;
  isVerified?: boolean;
  verifiedTooltip?: string;
  activeCity: string;
  activeProvince: string;
  onChangeCity?: () => void;
  showSupportLink?: boolean;
  onOpenSettings?: () => void;
}

export interface WorkspaceNavItem {
  id: string;
  label: string;
  icon: React.ReactNode;
  badge?: number | string;
  badgeTone?: "gold" | "emerald" | "sapphire" | "danger";
}

export interface WorkspaceNavGroup {
  id: string;
  title: string;
  items: WorkspaceNavItem[];
}

export interface WorkspaceShellProps {
  identity?: WorkspaceIdentity;
  groups: WorkspaceNavGroup[];
  activeId: string;
  onSelect: (id: string) => void;
  mobileQuickIds?: string[];
  children: React.ReactNode;
}

const BADGE_STYLE: Record<
  NonNullable<WorkspaceNavItem["badgeTone"]>,
  React.CSSProperties
> = {
  gold: {
    background: "var(--yk-gold-soft)",
    color: "var(--yk-gold)",
  },
  emerald: {
    background: "var(--yk-emerald-soft)",
    color: "var(--yk-emerald)",
  },
  sapphire: {
    background: "var(--yk-sapphire-soft)",
    color: "var(--yk-sapphire)",
  },
  danger: {
    background: "var(--yk-danger-soft)",
    color: "var(--yk-danger)",
  },
};

export default function WorkspaceShell({
  identity,
  groups,
  activeId,
  onSelect,
  mobileQuickIds,
  children,
}: WorkspaceShellProps) {
  const router = useRouter();
  const { isModuleEnabled } = useModules();
  const { logout } = useUser();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const flatItems = groups.flatMap((g) => g.items);
  const activeItem = flatItems.find((item) => item.id === activeId);
  const quickItems = mobileQuickIds
    ? mobileQuickIds
        .map((id) => flatItems.find((i) => i.id === id))
        .filter((i): i is WorkspaceNavItem => Boolean(i))
    : flatItems.slice(0, 4);

  const handleSelect = (id: string) => {
    setMobileDrawerOpen(false);
    onSelect(id);
  };

  const handleLogout = async () => {
    if (!window.confirm("آیا مایل به خروج از حساب کاربری خود هستید؟")) return;
    setMobileDrawerOpen(false);
    await logout();
    router.push("/");
  };

  const renderSidebarBody = (isCompact: boolean) => (
    <div dir="rtl" className="flex flex-col min-h-full gap-4">
      {/* Compact User Identity Card */}
      {identity && (
        <div
          className={`rounded-2xl border transition-all ${
            isCompact ? "p-2 flex flex-col items-center gap-2" : "p-3.5 space-y-3"
          }`}
          style={{
            background: "var(--yk-surface-input)",
            borderColor: "var(--yk-border)",
          }}
        >
          <div className={`flex items-center gap-2.5 ${isCompact ? "justify-center" : ""}`}>
            <div
              className="relative w-10 h-10 rounded-xl overflow-hidden flex items-center justify-center shrink-0 font-black text-sm border"
              style={
                identity.avatarUrl
                  ? {
                      borderColor: "var(--yk-border-gold)",
                      background: "var(--yk-surface-solid)",
                    }
                  : {
                      background:
                        "linear-gradient(135deg, var(--yk-gold) 0%, var(--yk-gold-strong) 100%)",
                      color: "var(--yk-gold-ink)",
                      borderColor: "transparent",
                    }
              }
            >
              {identity.avatarUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={identity.avatarUrl}
                  alt={identity.fullName}
                  className="w-full h-full object-cover"
                />
              ) : (
                identity.fullName.charAt(0) || "ک"
              )}
            </div>

            {!isCompact && (
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span
                    className="text-xs sm:text-sm font-black truncate"
                    style={{ color: "var(--yk-ink-1)" }}
                  >
                    {identity.fullName}
                  </span>
                  {identity.isVerified && (
                    <VerifiedBadge size="xs" title={identity.verifiedTooltip} />
                  )}
                </div>
                <span
                  className="text-[10px] font-bold truncate block"
                  style={{ color: "var(--yk-gold)" }}
                >
                  {identity.roleTitle}
                </span>
              </div>
            )}
          </div>

          {!isCompact && (
            <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--yk-border)" }}>
              {identity.contactLabel && (
                <div
                  className="text-[11px] truncate text-center yk-tabular-nums"
                  dir="ltr"
                  style={{ color: "var(--yk-ink-3)" }}
                >
                  {identity.contactLabel}
                </div>
              )}
              <button
                type="button"
                onClick={identity.onChangeCity}
                className="w-full h-8 px-2.5 rounded-xl flex items-center justify-between gap-2 text-[11px] font-semibold transition-colors cursor-pointer border hover:border-[var(--yk-border-gold)]"
                style={{
                  background: "var(--yk-hover-surface)",
                  borderColor: "var(--yk-border)",
                  color: "var(--yk-ink-2)",
                }}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <MapPin className="w-3.5 h-3.5 shrink-0" style={{ color: "var(--yk-gold)" }} />
                  <span className="truncate">{identity.activeCity}</span>
                </span>
                <ChevronLeft className="w-3 h-3 shrink-0" style={{ color: "var(--yk-ink-3)" }} />
              </button>
            </div>
          )}
        </div>
      )}

      {/* Grouped Navigation Sections (Distinct Luminous Sapphire Headings) */}
      <nav aria-label="منوی میز کار" className="flex-1 space-y-4">
        {groups.map((group) => {
          if (group.items.length === 0) return null;
          return (
            <div key={group.id} className="space-y-1">
              {!isCompact && (
                <div
                  className="px-2.5 pb-1.5 mb-1 flex items-center gap-1.5 border-b"
                  style={{ borderColor: "rgba(56, 189, 248, 0.16)" }}
                >
                  <span
                    className="w-1.5 h-1.5 rounded-full shrink-0"
                    style={{ background: "var(--yk-sapphire)" }}
                  />
                  <span
                    className="text-[11px] font-extrabold tracking-wide truncate"
                    style={{ color: "var(--yk-sapphire)" }}
                  >
                    {group.title}
                  </span>
                </div>
              )}
              {group.items.map((item) => {
                const isActive = item.id === activeId;
                const badgeStyle = BADGE_STYLE[item.badgeTone ?? "gold"];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelect(item.id)}
                    title={isCompact ? item.label : undefined}
                    className={`w-full flex items-center rounded-xl transition-all cursor-pointer ${
                      isCompact
                        ? "justify-center h-10 px-0"
                        : "justify-between gap-2.5 px-3 py-2.5 text-right"
                    }`}
                    style={
                      isActive
                        ? {
                            background:
                              "linear-gradient(135deg, var(--yk-gold) 0%, var(--yk-gold-strong) 100%)",
                            color: "var(--yk-gold-ink)",
                            boxShadow: "var(--yk-shadow-gold)",
                          }
                        : {
                            background: "transparent",
                            color: "var(--yk-ink-2)",
                          }
                    }
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <span className="shrink-0 flex items-center justify-center">
                        {item.icon}
                      </span>
                      {!isCompact && (
                        <span className={`text-xs truncate ${isActive ? "font-black" : "font-semibold"}`}>
                          {item.label}
                        </span>
                      )}
                    </span>

                    {!isCompact && item.badge !== undefined && item.badge !== 0 && (
                      <span
                        className="px-1.5 py-0.5 rounded-md text-[10px] font-black yk-tabular-nums shrink-0"
                        style={
                          isActive
                            ? {
                                background: "rgba(0,0,0,0.16)",
                                color: "var(--yk-gold-ink)",
                              }
                            : badgeStyle
                        }
                      >
                        {typeof item.badge === "number"
                          ? item.badge.toLocaleString("fa-IR")
                          : item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>

      {/* Bottom Utility Links + Accessible Logout */}
      <div
        className="pt-3 border-t space-y-1"
        style={{ borderColor: "var(--yk-border)" }}
      >
        {isModuleEnabled("neshasst") && (
          <Link
            href="/neshasst"
            title="اتاق نشست آنلاین قرارداد"
            className={`w-full flex items-center rounded-xl transition-colors hover:bg-[var(--yk-hover-surface)] ${
              isCompact ? "justify-center h-9" : "gap-2.5 px-3 py-2 text-xs font-semibold"
            }`}
            style={{ color: "var(--yk-ink-2)" }}
          >
            <Video className="w-4 h-4 shrink-0" style={{ color: "var(--yk-gold)" }} />
            {!isCompact && <span className="truncate">اتاق نشست آنلاین</span>}
          </Link>
        )}

        {identity?.showSupportLink && (
          <Link
            href="/support"
            title="پشتیبانی و اعتراض"
            className={`w-full flex items-center rounded-xl transition-colors hover:bg-[var(--yk-hover-surface)] ${
              isCompact ? "justify-center h-9" : "gap-2.5 px-3 py-2 text-xs font-semibold"
            }`}
            style={{ color: "var(--yk-ink-2)" }}
          >
            <LifeBuoy className="w-4 h-4 shrink-0" style={{ color: "var(--yk-sapphire)" }} />
            {!isCompact && <span className="truncate">پشتیبانی و اعتراض</span>}
          </Link>
        )}

        {identity?.onOpenSettings && (
          <button
            type="button"
            onClick={() => {
              setMobileDrawerOpen(false);
              identity.onOpenSettings?.();
            }}
            title="تنظیمات حساب"
            className={`w-full flex items-center rounded-xl transition-colors cursor-pointer hover:bg-[var(--yk-hover-surface)] ${
              isCompact ? "justify-center h-9" : "gap-2.5 px-3 py-2 text-xs font-semibold"
            }`}
            style={{ color: "var(--yk-ink-2)" }}
          >
            <Settings className="w-4 h-4 shrink-0" style={{ color: "var(--yk-ink-3)" }} />
            {!isCompact && <span className="truncate">تنظیمات حساب</span>}
          </button>
        )}

        <button
          type="button"
          onClick={handleLogout}
          title="خروج از حساب کاربری"
          className={`w-full flex items-center rounded-xl transition-colors cursor-pointer text-rose-300 hover:bg-rose-500/15 hover:text-rose-200 ${
            isCompact ? "justify-center h-9" : "gap-2.5 px-3 py-2 text-xs font-bold"
          }`}
        >
          <LogOut className="w-4 h-4 shrink-0" />
          {!isCompact && <span className="truncate">خروج از حساب</span>}
        </button>

        {/* Desktop Rail Collapse Toggle */}
        <button
          type="button"
          onClick={() => setCollapsed((c) => !c)}
          className={`hidden lg:flex w-full items-center rounded-xl transition-colors cursor-pointer hover:bg-[var(--yk-hover-surface)] ${
            isCompact ? "justify-center h-9" : "justify-between px-3 py-2 text-[11px] font-semibold"
          }`}
          style={{ color: "var(--yk-ink-3)" }}
          title={collapsed ? "باز کردن منوی کناری" : "جمع کردن منوی کناری"}
        >
          {!isCompact && <span>جمع‌کردن منو</span>}
          {collapsed ? (
            <PanelLeftOpen className="w-4 h-4 shrink-0" />
          ) : (
            <PanelLeftClose className="w-4 h-4 shrink-0" />
          )}
        </button>
      </div>
    </div>
  );

  return (
    <div className="w-full space-y-4 lg:space-y-0 lg:flex lg:items-start lg:gap-6">
      {/* Mobile / Tablet Compact Header + Quick Tabs */}
      <div className="lg:hidden space-y-2.5">
        <div className="yk-rail-glass rounded-2xl px-3 py-2.5 flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="inline-flex items-center gap-2 text-xs font-bold cursor-pointer min-w-0"
            style={{ color: "var(--yk-ink-1)" }}
          >
            <span
              className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border"
              style={{
                background: "var(--yk-gold-soft)",
                borderColor: "var(--yk-border-gold)",
                color: "var(--yk-gold)",
              }}
            >
              <Menu className="w-4 h-4" />
            </span>
            <span className="truncate">{activeItem?.label || "منوی میز کار"}</span>
          </button>

          {identity && (
            <button
              type="button"
              onClick={identity.onChangeCity}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border shrink-0 cursor-pointer"
              style={{
                background: "var(--yk-hover-surface)",
                borderColor: "var(--yk-border)",
                color: "var(--yk-ink-2)",
              }}
            >
              <MapPin className="w-3 h-3" style={{ color: "var(--yk-gold)" }} />
              <span>{identity.activeCity}</span>
            </button>
          )}
        </div>

        {/* Mobile Quick Pill Strip */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {quickItems.map((item) => {
            const isActive = item.id === activeId;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                className="h-9 px-3 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 shrink-0 border cursor-pointer transition-all"
                style={
                  isActive
                    ? {
                        background:
                          "linear-gradient(135deg, var(--yk-gold) 0%, var(--yk-gold-strong) 100%)",
                        borderColor: "transparent",
                        color: "var(--yk-gold-ink)",
                      }
                    : {
                        background: "var(--yk-surface-1)",
                        borderColor: "var(--yk-border)",
                        color: "var(--yk-ink-2)",
                      }
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setMobileDrawerOpen(true)}
            className="h-9 px-3 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1 shrink-0 border cursor-pointer"
            style={{
              background: "var(--yk-surface-1)",
              borderColor: "var(--yk-border)",
              color: "var(--yk-ink-3)",
            }}
          >
            <span>همه بخش‌ها</span>
            <ChevronRight className="w-3.5 h-3.5 rotate-180" />
          </button>
        </div>
      </div>

      {/* Mobile Slide-Over Drawer (opens from LEFT in RTL) */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-[80] lg:hidden bg-black/60 backdrop-blur-sm flex justify-end"
          onClick={() => setMobileDrawerOpen(false)}
        >
          <aside
            className="yk-scroll-right w-[82vw] max-w-[300px] h-full yk-glass-3 p-4 overflow-y-auto shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div dir="rtl" className="flex flex-col gap-3 min-h-full">
              <div
                className="flex items-center justify-between pb-2 border-b"
                style={{ borderColor: "var(--yk-border)" }}
              >
                <span className="text-xs font-black" style={{ color: "var(--yk-ink-1)" }}>
                  ناوبری میز کار
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="بستن منو"
                  className="w-8 h-8 rounded-xl flex items-center justify-center border cursor-pointer"
                  style={{
                    borderColor: "var(--yk-border)",
                    color: "var(--yk-ink-2)",
                  }}
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderSidebarBody(false)}
            </div>
          </aside>
        </div>
      )}

      {/* Main Fluid Workspace Canvas (FIRST in RTL => RIGHT side) */}
      <div className="min-w-0 flex-1 space-y-5">{children}</div>

      {/* Desktop Sticky Left-Side Frosted Glass Sidebar Rail (SECOND in RTL => LEFT side, scrollbar on RIGHT) */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-[84px] max-h-[calc(100vh-104px)] overflow-y-auto yk-scroll-right yk-rail-glass rounded-3xl transition-[width] duration-200 ease-out ${
          collapsed ? "w-[74px] p-2.5" : "w-[264px] p-3.5"
        }`}
      >
        {renderSidebarBody(collapsed)}
      </aside>
    </div>
  );
}
