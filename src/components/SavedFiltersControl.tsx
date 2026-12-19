"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Bell,
  BellOff,
  Bookmark,
  BookmarkCheck,
  Check,
  CheckCircle2,
  CloudUpload,
  Copy,
  Edit3,
  HardDrive,
  Loader2,
  MapPin,
  Play,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  Sparkles,
  Trash2,
  X
} from "lucide-react";
import type { UserRole } from "@/data/users";
import {
  ALERT_CHANNEL_LABELS,
  ALL_ALERT_CHANNEL_IDS,
  DEFAULT_ALERT_CHANNELS,
  type AlertChannelId,
  type FilterableProperty,
  type SavedFilterCriteria,
  type SavedFilterRecord,
  areFilterCriteriaEqual,
  buildSavedFilterTitle,
  filterPropertiesByCriteria,
  getDealTypeLabel,
  getSortByLabel,
  loadGuestSavedFilters,
  normalizePersianLocationText,
  normalizeSavedFilterCriteria,
  sanitizeAlertChannels,
  saveGuestSavedFilters,
  serializeCriteriaForStorage,
  serializeCriteriaToUrlParams,
  toPersianDigits
} from "@/lib/savedFilters";

interface SavedFiltersControlProps {
  currentRole: UserRole;
  activeProvince: string;
  activeCity: string;
  currentCriteria: SavedFilterCriteria;
  activeSavedFilterId: string | null;
  properties: FilterableProperty[];
  modalMode: "closed" | "save" | "manage";
  onModalModeChange: (mode: "closed" | "save" | "manage") => void;
  onApplyFilter: (record: SavedFilterRecord) => void;
  onActiveFilterIdChange: (id: string | null) => void;
  onResetAllFilters: () => void;
  onEditCriteriaInModal?: (next: SavedFilterCriteria) => void;
}

function mapApiSavedSearch(raw: Record<string, unknown>): SavedFilterRecord {
  return {
    id: String(raw.id),
    title: typeof raw.title === "string" && raw.title.trim() ? raw.title.trim() : "فیلتر ذخیره‌شده",
    filters: normalizeSavedFilterCriteria(raw.filters),
    isAlertEnabled: raw.isAlertEnabled === undefined ? true : Boolean(raw.isAlertEnabled),
    notifyChannels: sanitizeAlertChannels(raw.notifyChannels),
    createdAt: typeof raw.createdAt === "string" ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === "string" ? raw.updatedAt : undefined,
    source: "account"
  };
}

export default function SavedFiltersControl({
  currentRole,
  activeProvince,
  activeCity,
  currentCriteria,
  activeSavedFilterId,
  properties,
  modalMode,
  onModalModeChange,
  onApplyFilter,
  onActiveFilterIdChange,
  onResetAllFilters,
  onEditCriteriaInModal
}: SavedFiltersControlProps) {
  const isGuest = currentRole === "guest";

  const [savedFilters, setSavedFilters] = useState<SavedFilterRecord[]>([]);
  const [guestPendingSyncCount, setGuestPendingSyncCount] = useState<number>(0);
  const [loadingList, setLoadingList] = useState<boolean>(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [syncingGuest, setSyncingGuest] = useState<boolean>(false);
  const [feedbackToast, setFeedbackToast] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Save tab states
  const [draftTitle, setDraftTitle] = useState<string>("");
  const [draftCriteria, setDraftCriteria] = useState<SavedFilterCriteria>(currentCriteria);
  const [draftAlertEnabled, setDraftAlertEnabled] = useState<boolean>(true);
  const [draftChannels, setDraftChannels] = useState<AlertChannelId[]>([...DEFAULT_ALERT_CHANNELS]);
  const [savingNew, setSavingNew] = useState<boolean>(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Manage tab states
  const [manageQuery, setManageQuery] = useState<string>("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState<string>("");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const showToast = useCallback((text: string, type: "success" | "error" = "success") => {
    setFeedbackToast({ type, text });
    window.setTimeout(() => {
      setFeedbackToast((prev) => (prev?.text === text ? null : prev));
    }, 3200);
  }, []);

  // Sync modal drafts cleanly when modalMode transitions (avoids setState in useEffect)
  const [prevModalMode, setPrevModalMode] = useState<"closed" | "save" | "manage">(modalMode);
  if (prevModalMode !== modalMode) {
    setPrevModalMode(modalMode);
    if (modalMode === "save") {
      const normalized = normalizeSavedFilterCriteria(currentCriteria);
      setDraftCriteria(normalized);
      setDraftTitle(buildSavedFilterTitle(normalized, activeCity));
      setDraftAlertEnabled(true);
      setDraftChannels([...DEFAULT_ALERT_CHANNELS]);
      setSaveError(null);
    } else if (modalMode === "manage") {
      setConfirmDeleteId(null);
      setEditingId(null);
      setSaveError(null);
    }
  }

  // Load saved filters depending on auth mode
  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      if (isGuest) {
        const local = loadGuestSavedFilters();
        if (!cancelled) {
          setSavedFilters(local);
          setGuestPendingSyncCount(0);
        }
        return;
      }

      const localPending = loadGuestSavedFilters();
      if (!cancelled) {
        setGuestPendingSyncCount(localPending.length);
        setLoadingList(true);
      }
      try {
        const res = await fetch("/api/saved-searches");
        if (cancelled) return;
        if (!res.ok) {
          setSavedFilters([]);
          return;
        }
        const data = await res.json();
        if (!cancelled && data?.success && Array.isArray(data.savedSearches)) {
          setSavedFilters(data.savedSearches.map(mapApiSavedSearch));
        }
      } catch {
        // keep existing state on transient errors
      } finally {
        if (!cancelled) setLoadingList(false);
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [isGuest]);

  // Close modal with Escape
  useEffect(() => {
    if (modalMode === "closed") return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onModalModeChange("closed");
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [modalMode, onModalModeChange]);

  const activeSavedFilter = useMemo(
    () => savedFilters.find((item) => item.id === activeSavedFilterId) ?? null,
    [savedFilters, activeSavedFilterId]
  );

  const isDirty = useMemo(() => {
    if (!activeSavedFilter) return false;
    return !areFilterCriteriaEqual(currentCriteria, activeSavedFilter.filters);
  }, [activeSavedFilter, currentCriteria]);

  const computeMatchCount = useCallback(
    (record: SavedFilterRecord): number | null => {
      if (
        record.filters.city &&
        normalizePersianLocationText(record.filters.city) !== normalizePersianLocationText(activeCity)
      ) {
        return null;
      }
      return filterPropertiesByCriteria(properties, record.filters, activeCity).length;
    },
    [properties, activeCity]
  );

  const handleToggleDraftChannel = (ch: AlertChannelId) => {
    setDraftChannels((prev) =>
      prev.includes(ch) ? prev.filter((c) => c !== ch) : [...prev, ch]
    );
  };

  const handleRemoveDraftChip = (patch: Partial<SavedFilterCriteria>) => {
    const merged: SavedFilterCriteria = {
      ...draftCriteria,
      ...patch
    };
    const normalized = normalizeSavedFilterCriteria(merged);
    setDraftCriteria(normalized);
    if (onEditCriteriaInModal) {
      onEditCriteriaInModal(normalized);
    }
  };

  const handleSaveNew = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNew(true);
    setSaveError(null);

    const payloadCriteria = serializeCriteriaForStorage(draftCriteria);
    const finalTitle =
      draftTitle.trim() || buildSavedFilterTitle(draftCriteria, activeCity);

    try {
      if (isGuest) {
        const record: SavedFilterRecord = {
          id: `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          title: finalTitle.slice(0, 120),
          filters: normalizeSavedFilterCriteria(payloadCriteria),
          isAlertEnabled: false,
          notifyChannels: [],
          createdAt: new Date().toISOString(),
          source: "local"
        };
        const next = [record, ...savedFilters];
        setSavedFilters(next);
        saveGuestSavedFilters(next);
        onActiveFilterIdChange(record.id);
        showToast("فیلتر در مرورگر شما ذخیره شد.");
        onModalModeChange("closed");
      } else {
        const res = await fetch("/api/saved-searches", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: finalTitle,
            filters: payloadCriteria,
            isAlertEnabled: draftAlertEnabled,
            notifyChannels: draftChannels
          })
        });
        const data = await res.json();
        if (!res.ok || !data?.savedSearch) {
          throw new Error(data?.error || "خطا در ذخیره‌سازی فیلتر");
        }
        const created = mapApiSavedSearch(data.savedSearch);
        setSavedFilters((prev) => [created, ...prev]);
        onActiveFilterIdChange(created.id);
        showToast("فیلتر و تنظیمات گوش‌به‌زنگ ذخیره شد.");
        onModalModeChange("closed");
      }
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "خطا در برقراری ارتباط با سرور");
    } finally {
      setSavingNew(false);
    }
  };

  const handleOverwriteFilterCriteria = async (target: SavedFilterRecord) => {
    setBusyId(target.id);
    const serialized = serializeCriteriaForStorage(currentCriteria);
    const normalized = normalizeSavedFilterCriteria(serialized);
    try {
      if (isGuest || target.source === "local") {
        const next = savedFilters.map((item) =>
          item.id === target.id
            ? { ...item, filters: normalized, updatedAt: new Date().toISOString() }
            : item
        );
        setSavedFilters(next);
        saveGuestSavedFilters(next);
        showToast(`فیلتر «${target.title}» با تنظیمات فعلی به‌روزرسانی شد.`);
      } else {
        const res = await fetch("/api/saved-searches", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            id: target.id,
            filters: serialized
          })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "خطا در به‌روزرسانی فیلتر");
        const updatedRecord = data?.savedSearch
          ? mapApiSavedSearch(data.savedSearch)
          : { ...target, filters: normalized, updatedAt: new Date().toISOString() };
        setSavedFilters((prev) =>
          prev.map((item) => (item.id === target.id ? updatedRecord : item))
        );
        showToast(`فیلتر «${target.title}» با تنظیمات فعلی به‌روزرسانی شد.`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "خطا در به‌روزرسانی فیلتر", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveRename = async (target: SavedFilterRecord) => {
    const trimmed = editingTitle.trim();
    if (!trimmed) return;
    setBusyId(target.id);
    try {
      if (isGuest || target.source === "local") {
        const next = savedFilters.map((item) =>
          item.id === target.id
            ? { ...item, title: trimmed.slice(0, 120), updatedAt: new Date().toISOString() }
            : item
        );
        setSavedFilters(next);
        saveGuestSavedFilters(next);
        setEditingId(null);
        showToast("نام فیلتر تغییر کرد.");
      } else {
        const res = await fetch("/api/saved-searches", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ id: target.id, title: trimmed })
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "خطا در تغییر نام");
        const nextTitle = data?.savedSearch?.title || data?.title || trimmed;
        setSavedFilters((prev) =>
          prev.map((item) => (item.id === target.id ? { ...item, title: nextTitle } : item))
        );
        setEditingId(null);
        showToast("نام فیلتر تغییر کرد.");
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : "خطا در تغییر نام", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleAlert = async (target: SavedFilterRecord) => {
    if (isGuest || target.source === "local") return;
    const nextEnabled = !target.isAlertEnabled;
    setBusyId(target.id);
    setSavedFilters((prev) =>
      prev.map((item) => (item.id === target.id ? { ...item, isAlertEnabled: nextEnabled } : item))
    );
    try {
      const res = await fetch("/api/saved-searches", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: target.id, isAlertEnabled: nextEnabled })
      });
      if (!res.ok) throw new Error();
      showToast(nextEnabled ? "گوش‌به‌زنگ هوشمند فعال شد." : "گوش‌به‌زنگ متوقف شد.");
    } catch {
      setSavedFilters((prev) =>
        prev.map((item) =>
          item.id === target.id ? { ...item, isAlertEnabled: target.isAlertEnabled } : item
        )
      );
      showToast("خطا در تغییر وضعیت گوش‌به‌زنگ", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleToggleChannel = async (target: SavedFilterRecord, ch: AlertChannelId) => {
    if (isGuest || target.source === "local") return;
    const prevChannels = target.notifyChannels;
    const nextChannels = prevChannels.includes(ch)
      ? prevChannels.filter((c) => c !== ch)
      : [...prevChannels, ch];
    setSavedFilters((prev) =>
      prev.map((item) =>
        item.id === target.id ? { ...item, notifyChannels: nextChannels } : item
      )
    );
    try {
      const res = await fetch("/api/saved-searches", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: target.id, notifyChannels: nextChannels })
      });
      if (!res.ok) throw new Error();
    } catch {
      setSavedFilters((prev) =>
        prev.map((item) =>
          item.id === target.id ? { ...item, notifyChannels: prevChannels } : item
        )
      );
      showToast("خطا در ذخیره کانال اعلان", "error");
    }
  };

  const handleDeleteFilter = async (target: SavedFilterRecord) => {
    setBusyId(target.id);
    const prevList = savedFilters;
    const nextList = savedFilters.filter((item) => item.id !== target.id);
    setSavedFilters(nextList);
    setConfirmDeleteId(null);
    if (activeSavedFilterId === target.id) {
      onActiveFilterIdChange(null);
    }

    try {
      if (isGuest || target.source === "local") {
        saveGuestSavedFilters(nextList);
        showToast("فیلتر حذف شد.");
      } else {
        const res = await fetch(`/api/saved-searches?id=${encodeURIComponent(target.id)}`, {
          method: "DELETE"
        });
        if (!res.ok) throw new Error("خطا در حذف فیلتر");
        showToast("فیلتر از حساب کاربری حذف شد.");
      }
    } catch (err) {
      setSavedFilters(prevList);
      showToast(err instanceof Error ? err.message : "خطا در حذف فیلتر", "error");
    } finally {
      setBusyId(null);
    }
  };

  const handleCopyShareLink = async (target: SavedFilterRecord) => {
    if (typeof window === "undefined") return;
    const params = serializeCriteriaToUrlParams(target.filters);
    const url = `${window.location.origin}/?${params.toString()}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedId(target.id);
      showToast("لینک اشتراک‌گذاری فیلتر کپی شد.");
      window.setTimeout(() => setCopiedId((prev) => (prev === target.id ? null : prev)), 2200);
    } catch {
      showToast("کپی لینک انجام نشد.", "error");
    }
  };

  const handleSyncGuestToAccount = async () => {
    if (isGuest) return;
    const localItems = loadGuestSavedFilters();
    if (localItems.length === 0) {
      setGuestPendingSyncCount(0);
      return;
    }

    setSyncingGuest(true);
    try {
      const migrated: SavedFilterRecord[] = [];
      for (const item of localItems) {
        const res = await fetch("/api/saved-searches", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: item.title,
            filters: serializeCriteriaForStorage(item.filters),
            isAlertEnabled: true,
            notifyChannels: DEFAULT_ALERT_CHANNELS
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data?.savedSearch) {
            migrated.push(mapApiSavedSearch(data.savedSearch));
          }
        }
      }
      saveGuestSavedFilters([]);
      setGuestPendingSyncCount(0);
      if (migrated.length > 0) {
        setSavedFilters((prev) => [...migrated, ...prev]);
        showToast(`${toPersianDigits(migrated.length)} فیلتر محلی به حساب کاربری شما منتقل شد.`);
      }
    } catch {
      showToast("خطا در انتقال فیلترهای محلی", "error");
    } finally {
      setSyncingGuest(false);
    }
  };

  const filteredManageList = useMemo(() => {
    const q = normalizePersianLocationText(manageQuery);
    if (!q) return savedFilters;
    return savedFilters.filter((item) => {
      const haystack = normalizePersianLocationText(
        [
          item.title,
          item.filters.city || "",
          item.filters.province || "",
          ...(item.filters.districts || []),
          item.filters.search || "",
          item.filters.propertyType || ""
        ].join(" ")
      );
      return haystack.includes(q);
    });
  }, [savedFilters, manageQuery]);

  const draftDistricts = draftCriteria.districts || [];
  const draftMunDistrict = draftCriteria.municipalDistrict ?? null;

  return (
    <>
      {/* ==================== INLINE SAVED FILTERS BAR INSIDE GLASS SEARCH DOCK ==================== */}
      <div className="pt-2.5 mt-2.5 border-t border-white/10 space-y-2">
        {/* Feedback Toast (inline subtle) */}
        {feedbackToast && (
          <div
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1.5 border ${
              feedbackToast.type === "error"
                ? "bg-rose-500/15 border-rose-500/35 text-rose-200"
                : "bg-emerald-500/15 border-emerald-500/35 text-emerald-200"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>{feedbackToast.text}</span>
          </div>
        )}

        {/* Guest local filters sync prompt when logged in */}
        {!isGuest && guestPendingSyncCount > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-sky-500/10 border border-sky-400/30 text-[11px] text-sky-200">
            <span className="flex items-center gap-1.5 font-semibold">
              <CloudUpload className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span>
                {toPersianDigits(guestPendingSyncCount)} فیلتر ذخیره‌شده روی این مرورگر پیدا شد.
              </span>
            </span>
            <button
              type="button"
              disabled={syncingGuest}
              onClick={handleSyncGuestToAccount}
              className="px-2.5 py-1 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-black transition-colors cursor-pointer disabled:opacity-60"
            >
              {syncingGuest ? "در حال انتقال..." : "انتقال به حساب کاربری"}
            </button>
          </div>
        )}

        {/* Pills Row */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <div className="inline-flex items-center gap-1.5 text-slate-300 font-semibold pl-1 whitespace-nowrap">
            <BookmarkCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>فیلترهای ذخیره‌شده:</span>
            {savedFilters.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-slate-950/70 border border-white/10 text-amber-300 text-[10px] font-black">
                {toPersianDigits(savedFilters.length)}
              </span>
            )}
          </div>

          {loadingList && savedFilters.length === 0 ? (
            <span className="inline-flex items-center gap-1 text-[11px] text-slate-400">
              <Loader2 className="w-3 h-3 animate-spin" />
              <span>در حال بارگذاری...</span>
            </span>
          ) : savedFilters.length === 0 ? (
            <span className="text-[11px] text-slate-400">
              هنوز فیلتری ذخیره نکرده‌اید —
            </span>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {savedFilters.slice(0, 6).map((item) => {
                const isActive = item.id === activeSavedFilterId;
                const matchCount = computeMatchCount(item);
                const otherCity =
                  item.filters.city &&
                  normalizePersianLocationText(item.filters.city) !==
                    normalizePersianLocationText(activeCity);

                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (isActive) {
                        onResetAllFilters();
                      } else {
                        onApplyFilter(item);
                      }
                    }}
                    title={
                      isActive
                        ? "کلیک برای غیرفعال کردن این فیلتر"
                        : `اعمال فیلتر «${item.title}»`
                    }
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-bold transition-all cursor-pointer max-w-[230px] ${
                      isActive
                        ? "bg-amber-500/25 border-amber-400/70 text-amber-100 shadow-sm"
                        : "bg-slate-950/60 border-white/10 text-slate-200 hover:border-amber-400/40 hover:text-white"
                    }`}
                  >
                    {!isGuest && item.isAlertEnabled && (
                      <Bell className="w-3 h-3 text-emerald-400 shrink-0" />
                    )}
                    <span className="truncate">{item.title}</span>
                    {otherCity && (
                      <span className="px-1 py-0.2 rounded bg-slate-800 text-[9px] text-slate-300 shrink-0">
                        {item.filters.city}
                      </span>
                    )}
                    {matchCount !== null && (
                      <span
                        className={`px-1 rounded text-[10px] font-black shrink-0 ${
                          isActive
                            ? "bg-amber-400/30 text-amber-100"
                            : "bg-white/10 text-slate-300"
                        }`}
                      >
                        {toPersianDigits(matchCount)}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          <div className="flex items-center gap-1.5 mr-auto">
            {isGuest && (
              <span
                title="ذخیره محلی در مرورگر بدون نیاز به ورود"
                className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-950/60 border border-white/10 text-[10px] text-slate-400"
              >
                <HardDrive className="w-3 h-3 text-sky-400" />
                <span>محلی</span>
              </span>
            )}
            <button
              type="button"
              onClick={() => onModalModeChange("manage")}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-950/65 hover:bg-slate-800/80 border border-white/15 hover:border-amber-400/40 text-slate-200 text-[11px] font-bold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Settings2 className="w-3 h-3 text-amber-400 shrink-0" />
              <span>مدیریت</span>
            </button>
          </div>
        </div>

        {/* Dirty-State Smart Action Bar */}
        {activeSavedFilter && isDirty && (
          <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-amber-500/12 border border-amber-400/40 text-[11px]">
            <span className="text-amber-100 font-semibold truncate">
              فیلتر <strong className="text-amber-300">«{activeSavedFilter.title}»</strong> تغییر کرده است:
            </span>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                disabled={busyId === activeSavedFilter.id}
                onClick={() => handleOverwriteFilterCriteria(activeSavedFilter)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black transition-colors cursor-pointer disabled:opacity-50"
              >
                <RefreshCw className="w-3 h-3" />
                <span>به‌روزرسانی همین فیلتر</span>
              </button>
              <button
                type="button"
                onClick={() => onModalModeChange("save")}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/90 hover:bg-slate-800 border border-amber-400/40 text-amber-200 font-bold transition-colors cursor-pointer"
              >
                <Bookmark className="w-3 h-3" />
                <span>ذخیره به عنوان جدید</span>
              </button>
              <button
                type="button"
                onClick={() => onApplyFilter(activeSavedFilter)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/70 hover:bg-slate-800 border border-white/10 text-slate-300 font-semibold transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3 h-3" />
                <span>برگرداندن</span>
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ==================== COMMAND CENTER MODAL (SAVE / MANAGE) ==================== */}
      {modalMode !== "closed" && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/80 backdrop-blur-md animate-in fade-in duration-150">
          <div
            className="fixed inset-0"
            onClick={() => !savingNew && onModalModeChange("closed")}
          />

          <div
            role="dialog"
            aria-modal="true"
            aria-label="مدیریت فیلترهای ذخیره‌شده"
            className="relative w-full max-w-2xl max-h-[88vh] flex flex-col bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl z-10 overflow-hidden"
          >
            {/* Modal Header */}
            <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-slate-800 shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-400 flex items-center justify-center shrink-0">
                  <Bookmark className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-sm sm:text-base font-black text-white truncate">
                    فیلترهای ذخیره‌شده و گوش‌به‌زنگ هوشمند
                  </h3>
                  <p className="text-[11px] text-slate-400 truncate">
                    {isGuest
                      ? "ذخیره فوری در مرورگر شما • برای همگام‌سازی و اعلان پیام‌رسان‌ها وارد شوید"
                      : "کنترل کامل معیارها، نام، بروزرسانی و کانال‌های اعلان لحظه‌ای"}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onModalModeChange("closed")}
                className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white cursor-pointer shrink-0"
                aria-label="بستن"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Tabs */}
            <div className="flex items-center gap-2 px-5 pt-3.5 pb-2 border-b border-slate-800/80 shrink-0">
              <button
                type="button"
                onClick={() => onModalModeChange("save")}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                  modalMode === "save"
                    ? "bg-amber-500 text-slate-950 shadow-sm"
                    : "bg-slate-950/60 text-slate-300 border border-slate-800 hover:text-white"
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
                <span>ذخیره فیلتر فعلی</span>
              </button>
              <button
                type="button"
                onClick={() => onModalModeChange("manage")}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer flex items-center gap-1.5 ${
                  modalMode === "manage"
                    ? "bg-amber-500 text-slate-950 shadow-sm"
                    : "bg-slate-950/60 text-slate-300 border border-slate-800 hover:text-white"
                }`}
              >
                <Settings2 className="w-3.5 h-3.5" />
                <span>مدیریت فیلترها ({toPersianDigits(savedFilters.length)})</span>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-5 overflow-y-auto flex-1 space-y-4">
              {/* Guest Notice inside Modal */}
              {isGuest && (
                <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-500/30 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-100">
                  <div className="flex items-center gap-2">
                    <HardDrive className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>
                      در حالت مهمان، فیلترها روی همین مرورگر ذخیره می‌شوند. پس از ورود، همه به حسابتان منتقل می‌شوند و اعلان تلگرام/بله/روبیکا فعال می‌شود.
                    </span>
                  </div>
                  <Link
                    href="/auth?next=/"
                    className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-[11px] shrink-0 transition-colors"
                  >
                    ورود / همگام‌سازی
                  </Link>
                </div>
              )}

              {modalMode === "save" ? (
                <form onSubmit={handleSaveNew} className="space-y-4">
                  {saveError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs font-semibold">
                      {saveError}
                    </div>
                  )}

                  {/* Title + Auto Generate */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <label className="text-xs font-bold text-slate-200">نام دلخواه فیلتر</label>
                      <button
                        type="button"
                        onClick={() => setDraftTitle(buildSavedFilterTitle(draftCriteria, activeCity))}
                        className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-400 hover:text-amber-300 cursor-pointer"
                      >
                        <Sparkles className="w-3 h-3" />
                        <span>نام‌گذاری خودکار</span>
                      </button>
                    </div>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={draftTitle}
                      onChange={(e) => setDraftTitle(e.target.value)}
                      placeholder="مثلاً: آپارتمان خرید سعادت‌آباد و شهرک غرب"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700/80 text-white text-xs sm:text-sm font-semibold focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  {/* Interactive Criteria Chips */}
                  <div className="p-3.5 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-2.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-slate-300">معیارهای قابل ذخیره (برای حذف کلیک کنید):</span>
                      <span className="text-slate-500">
                        {draftCriteria.province || activeProvince} • {draftCriteria.city || activeCity}
                      </span>
                    </div>

                    <div className="flex flex-wrap gap-1.5 text-[11px]">
                      <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-slate-200 font-semibold flex items-center gap-1">
                        <MapPin className="w-3 h-3 text-amber-400" />
                        <span>{draftCriteria.city || activeCity}</span>
                      </span>

                      {draftCriteria.dealType && draftCriteria.dealType !== "all" && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftChip({ dealType: "all" })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 font-bold hover:bg-amber-500/25 cursor-pointer"
                        >
                          <span>معامله: {getDealTypeLabel(draftCriteria.dealType)}</span>
                          <X className="w-3 h-3" />
                        </button>
                      )}

                      {draftCriteria.propertyType && draftCriteria.propertyType !== "همه" && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftChip({ propertyType: "همه" })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-200 font-bold hover:border-rose-400/50 cursor-pointer"
                        >
                          <span>نوع: {draftCriteria.propertyType}</span>
                          <X className="w-3 h-3" />
                        </button>
                      )}

                      {draftMunDistrict !== null && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftChip({ municipalDistrict: null })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 font-bold hover:border-rose-400/50 cursor-pointer"
                        >
                          <span>کل منطقه {toPersianDigits(draftMunDistrict)}</span>
                          <X className="w-3 h-3" />
                        </button>
                      )}

                      {draftDistricts.map((nb) => (
                        <button
                          key={nb}
                          type="button"
                          onClick={() =>
                            handleRemoveDraftChip({
                              districts: draftDistricts.filter((d) => d !== nb)
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-500/15 border border-amber-500/40 text-amber-200 font-bold hover:border-rose-400/50 cursor-pointer"
                        >
                          <span>محله {nb}</span>
                          <X className="w-3 h-3" />
                        </button>
                      ))}

                      {draftDistricts.length === 0 && draftMunDistrict === null && (
                        <span className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-slate-400">
                          همه محله‌ها
                        </span>
                      )}

                      {draftCriteria.search && draftCriteria.search.trim() && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftChip({ search: "" })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 border border-sky-500/40 text-sky-200 font-bold cursor-pointer"
                        >
                          <span>جستجو: «{draftCriteria.search.trim()}»</span>
                          <X className="w-3 h-3" />
                        </button>
                      )}

                      {draftCriteria.onlyVirtualTour && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftChip({ onlyVirtualTour: false })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-500/20 border border-indigo-400/40 text-indigo-200 font-bold cursor-pointer"
                        >
                          <span>فقط تور ۳۶۰°</span>
                          <X className="w-3 h-3" />
                        </button>
                      )}

                      {draftCriteria.sortBy && draftCriteria.sortBy !== "algorithmic" && (
                        <button
                          type="button"
                          onClick={() => handleRemoveDraftChip({ sortBy: "algorithmic" })}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-700 text-slate-300 font-semibold cursor-pointer"
                        >
                          <span>مرتب‌سازی: {getSortByLabel(draftCriteria.sortBy)}</span>
                          <X className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Smart Alert Controls (Account Only) */}
                  {!isGuest && (
                    <div className="p-4 rounded-2xl bg-slate-950/75 border border-slate-800 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          {draftAlertEnabled ? (
                            <Bell className="w-4 h-4 text-emerald-400 shrink-0" />
                          ) : (
                            <BellOff className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                          <div>
                            <div className="text-xs font-black text-white">
                              گوش‌به‌زنگ هوشمند آگهی‌های جدید
                            </div>
                            <div className="text-[11px] text-slate-400">
                              به محض ثبت فایل مطابق با این فیلتر، اطلاع‌رسانی دریافت کنید.
                            </div>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setDraftAlertEnabled((prev) => !prev)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer shrink-0 ${
                            draftAlertEnabled
                              ? "bg-emerald-500/20 border-emerald-400/60 text-emerald-300"
                              : "bg-slate-800 border-slate-700 text-slate-400"
                          }`}
                        >
                          {draftAlertEnabled ? "فعال" : "خاموش"}
                        </button>
                      </div>

                      {draftAlertEnabled && (
                        <div className="space-y-2 pt-2 border-t border-slate-800/80">
                          <div className="flex flex-wrap gap-1.5">
                            {ALL_ALERT_CHANNEL_IDS.map((ch) => {
                              const selected = draftChannels.includes(ch);
                              return (
                                <button
                                  key={ch}
                                  type="button"
                                  onClick={() => handleToggleDraftChannel(ch)}
                                  className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1 ${
                                    selected
                                      ? "bg-emerald-500/15 border-emerald-400/50 text-emerald-200"
                                      : "bg-slate-900 border-slate-800 text-slate-400 hover:text-white"
                                  }`}
                                >
                                  {selected && <Check className="w-3 h-3" />}
                                  <span>{ALERT_CHANNEL_LABELS[ch]}</span>
                                </button>
                              );
                            })}
                          </div>
                          <Link
                            href="/#messenger-bots"
                            onClick={() => onModalModeChange("closed")}
                            className="inline-block text-[11px] text-sky-400 hover:text-sky-300 hover:underline font-semibold"
                          >
                            اتصال و راهنمای ربات‌های تلگرام، بله، روبیکا و ایتا ←
                          </Link>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Form Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-800/80">
                    {activeSavedFilter && (
                      <button
                        type="button"
                        disabled={busyId === activeSavedFilter.id}
                        onClick={async () => {
                          await handleOverwriteFilterCriteria(activeSavedFilter);
                          onModalModeChange("closed");
                        }}
                        className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-amber-400/35 text-amber-200 text-xs font-bold transition-colors cursor-pointer mr-auto"
                      >
                        به‌روزرسانی «{activeSavedFilter.title.slice(0, 20)}»
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => onModalModeChange("closed")}
                      className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                    >
                      انصراف
                    </button>

                    <button
                      type="submit"
                      disabled={savingNew}
                      className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-gradient-to-l from-amber-400 to-amber-500 hover:from-amber-300 text-slate-950 font-black text-xs shadow-md shadow-amber-500/20 cursor-pointer disabled:opacity-60"
                    >
                      {savingNew ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <BookmarkCheck className="w-4 h-4" />
                      )}
                      <span>
                        {savingNew
                          ? "در حال ذخیره..."
                          : isGuest
                          ? "ذخیره در مرورگر"
                          : "ذخیره فیلتر جدید"}
                      </span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-3.5">
                  {/* Guest pending sync banner inside manage tab */}
                  {!isGuest && guestPendingSyncCount > 0 && (
                    <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-400/35 flex flex-wrap items-center justify-between gap-2 text-xs text-sky-100">
                      <span>
                        {toPersianDigits(guestPendingSyncCount)} فیلتر محلی روی مرورگر شما آماده انتقال به حساب کاربری است.
                      </span>
                      <button
                        type="button"
                        disabled={syncingGuest}
                        onClick={handleSyncGuestToAccount}
                        className="px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-black text-[11px] cursor-pointer disabled:opacity-60"
                      >
                        {syncingGuest ? "در حال انتقال..." : "انتقال همه"}
                      </button>
                    </div>
                  )}

                  {/* Search inside saved filters */}
                  {savedFilters.length > 3 && (
                    <div className="relative flex items-center">
                      <Search className="w-4 h-4 text-slate-400 absolute right-3 pointer-events-none" />
                      <input
                        type="text"
                        value={manageQuery}
                        onChange={(e) => setManageQuery(e.target.value)}
                        placeholder="جستجو در فیلترهای ذخیره‌شده..."
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl pr-9 pl-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-amber-400"
                      />
                    </div>
                  )}

                  {/* Saved Filters List */}
                  {loadingList && savedFilters.length === 0 ? (
                    <div className="py-12 text-center text-slate-400 text-xs flex flex-col items-center gap-2">
                      <Loader2 className="w-6 h-6 animate-spin text-amber-400" />
                      <span>در حال دریافت فیلترها...</span>
                    </div>
                  ) : filteredManageList.length === 0 ? (
                    <div className="py-10 px-4 rounded-2xl bg-slate-950/60 border border-dashed border-slate-800 text-center space-y-3">
                      <Bookmark className="w-8 h-8 text-slate-600 mx-auto" />
                      <p className="text-xs text-slate-400">
                        {savedFilters.length === 0
                          ? "هنوز هیچ فیلتری ذخیره نکرده‌اید. فیلترهای دلخواهتان را انتخاب کنید و روی «ذخیره فیلتر فعلی» بزنید."
                          : "فیلتری با این عبارت پیدا نشد."}
                      </p>
                      {savedFilters.length === 0 && (
                        <button
                          type="button"
                          onClick={() => onModalModeChange("save")}
                          className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs cursor-pointer"
                        >
                          ذخیره اولین فیلتر
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {filteredManageList.map((item) => {
                        const isActive = item.id === activeSavedFilterId;
                        const isEditing = editingId === item.id;
                        const isConfirmingDelete = confirmDeleteId === item.id;
                        const isBusy = busyId === item.id;
                        const matchCount = computeMatchCount(item);
                        const districts = item.filters.districts || [];
                        const munDist = item.filters.municipalDistrict ?? null;

                        return (
                          <div
                            key={item.id}
                            className={`p-4 rounded-2xl border transition-all space-y-3 ${
                              isActive
                                ? "bg-amber-500/8 border-amber-400/50"
                                : "bg-slate-950/70 border-slate-800 hover:border-slate-700"
                            }`}
                          >
                            {/* Top Row: Title / Rename Input + Quick Actions */}
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              {isEditing ? (
                                <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
                                  <input
                                    type="text"
                                    value={editingTitle}
                                    onChange={(e) => setEditingTitle(e.target.value)}
                                    maxLength={120}
                                    autoFocus
                                    onKeyDown={(e) => {
                                      if (e.key === "Enter") {
                                        e.preventDefault();
                                        handleSaveRename(item);
                                      } else if (e.key === "Escape") {
                                        setEditingId(null);
                                      }
                                    }}
                                    className="flex-1 px-3 py-1.5 rounded-lg bg-slate-900 border border-amber-400/60 text-xs text-white font-bold focus:outline-none"
                                  />
                                  <button
                                    type="button"
                                    disabled={isBusy}
                                    onClick={() => handleSaveRename(item)}
                                    className="px-2.5 py-1.5 rounded-lg bg-amber-500 text-slate-950 text-[11px] font-black cursor-pointer"
                                  >
                                    ثبت
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setEditingId(null)}
                                    className="px-2 py-1.5 rounded-lg bg-slate-800 text-slate-300 text-[11px] cursor-pointer"
                                  >
                                    لغو
                                  </button>
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 min-w-0 flex-1">
                                  <h4 className="text-xs sm:text-sm font-black text-white truncate">
                                    {item.title}
                                  </h4>
                                  {isActive && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-amber-500/20 border border-amber-400/40 text-amber-300 text-[10px] font-black shrink-0">
                                      فعال
                                    </span>
                                  )}
                                  {matchCount !== null && (
                                    <span className="px-1.5 py-0.5 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-[10px] font-bold shrink-0">
                                      {toPersianDigits(matchCount)} فایل
                                    </span>
                                  )}
                                </div>
                              )}

                              {!isEditing && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleCopyShareLink(item)}
                                    title="کپی لینک اشتراک‌گذاری فیلتر"
                                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-amber-300 cursor-pointer transition-colors"
                                  >
                                    {copiedId === item.id ? (
                                      <Check className="w-3.5 h-3.5 text-emerald-400" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setEditingId(item.id);
                                      setEditingTitle(item.title);
                                    }}
                                    title="تغییر نام"
                                    className="p-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 hover:text-white cursor-pointer transition-colors"
                                  >
                                    <Edit3 className="w-3.5 h-3.5" />
                                  </button>

                                  {isConfirmingDelete ? (
                                    <div className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-rose-950/60 border border-rose-500/40 text-[10px]">
                                      <span className="text-rose-200 font-bold">حذف؟</span>
                                      <button
                                        type="button"
                                        disabled={isBusy}
                                        onClick={() => handleDeleteFilter(item)}
                                        className="px-1.5 py-0.5 rounded bg-rose-500 text-white font-black cursor-pointer"
                                      >
                                        بله
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteId(null)}
                                        className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 cursor-pointer"
                                      >
                                        لغو
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteId(item.id)}
                                      title="حذف فیلتر"
                                      className="p-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/50 border border-slate-800 hover:border-rose-500/40 text-slate-400 hover:text-rose-300 cursor-pointer transition-colors"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            {/* Filter Summary Chips */}
                            <div className="flex flex-wrap items-center gap-1.5 text-[10px] sm:text-[11px]">
                              {item.filters.city && (
                                <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-amber-400" />
                                  {item.filters.city}
                                </span>
                              )}
                              {item.filters.dealType && item.filters.dealType !== "all" && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-300 font-bold">
                                  {getDealTypeLabel(item.filters.dealType)}
                                </span>
                              )}
                              {item.filters.propertyType && item.filters.propertyType !== "همه" && (
                                <span className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-200 font-semibold">
                                  {item.filters.propertyType}
                                </span>
                              )}
                              {munDist !== null && (
                                <span className="px-2 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/25 text-amber-200 font-semibold">
                                  کل منطقه {toPersianDigits(munDist)}
                                </span>
                              )}
                              {districts.map((nb) => (
                                <span
                                  key={nb}
                                  className="px-2 py-0.5 rounded-md bg-slate-900 border border-slate-700 text-slate-200"
                                >
                                  {nb}
                                </span>
                              ))}
                              {item.filters.search && (
                                <span className="px-2 py-0.5 rounded-md bg-sky-500/10 border border-sky-500/25 text-sky-300">
                                  «{item.filters.search}»
                                </span>
                              )}
                              {item.filters.onlyVirtualTour && (
                                <span className="px-2 py-0.5 rounded-md bg-indigo-500/15 border border-indigo-400/30 text-indigo-300">
                                  تور ۳۶۰°
                                </span>
                              )}
                            </div>

                            {/* Alert Controls (Account Only) */}
                            {!isGuest && item.source !== "local" && (
                              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-800/70">
                                <button
                                  type="button"
                                  onClick={() => handleToggleAlert(item)}
                                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[10px] font-bold border transition-colors cursor-pointer ${
                                    item.isAlertEnabled
                                      ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                                      : "bg-slate-900 border-slate-800 text-slate-400"
                                  }`}
                                >
                                  {item.isAlertEnabled ? (
                                    <Bell className="w-3 h-3" />
                                  ) : (
                                    <BellOff className="w-3 h-3" />
                                  )}
                                  <span>{item.isAlertEnabled ? "اعلان فعال" : "اعلان خاموش"}</span>
                                </button>

                                {item.isAlertEnabled &&
                                  ALL_ALERT_CHANNEL_IDS.map((ch) => {
                                    const active = item.notifyChannels.includes(ch);
                                    return (
                                      <button
                                        key={ch}
                                        type="button"
                                        onClick={() => handleToggleChannel(item, ch)}
                                        className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors cursor-pointer ${
                                          active
                                            ? "bg-emerald-500/10 border-emerald-400/35 text-emerald-200"
                                            : "bg-slate-900/60 border-slate-800 text-slate-500 hover:text-slate-300"
                                        }`}
                                      >
                                        {ALERT_CHANNEL_LABELS[ch]}
                                      </button>
                                    );
                                  })}
                              </div>
                            )}

                            {/* Footer Actions */}
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/70">
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => handleOverwriteFilterCriteria(item)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 hover:text-amber-200 text-[11px] font-semibold transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <RefreshCw className="w-3 h-3" />
                                <span>جایگزینی با فیلترهای فعلی صفحه</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  onApplyFilter(item);
                                  onModalModeChange("closed");
                                  if (typeof window !== "undefined") {
                                    const feed = document.getElementById("property-feed");
                                    if (feed) feed.scrollIntoView({ behavior: "smooth", block: "start" });
                                  }
                                }}
                                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs transition-colors cursor-pointer shadow-sm"
                              >
                                <Play className="w-3 h-3 fill-current" />
                                <span>اجرا روی صفحه</span>
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
