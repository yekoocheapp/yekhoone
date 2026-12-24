"use client";

import React, { useEffect, useState, useCallback } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Link2,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Settings2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import PersianPriceInput from "@/components/PersianPriceInput";
import { formatPersianNumber } from "@/data/properties";
import { formatPriceCommas } from "@/lib/persianNumberWords";

type FinanceRange = "30d" | "90d" | "365d" | "all";
type FinanceSubTab = "ledger" | "invoices" | "gateway" | "settings";

interface FinanceCategory {
  id: string;
  type: "income" | "expense";
  slug: string;
  titleFa: string;
  isActive: boolean;
}

interface FinanceSettings {
  id: string;
  currency: string;
  vatPercent: number;
  invoicePrefix: string;
  nextEntrySequence: number;
  nextInvoiceSequence: number;
  companyLegalName: string | null;
  companyNationalId: string | null;
  companyEconomicCode: string | null;
  companyAddress: string | null;
  companyPhone: string | null;
  smsUnitCostTomans: number;
  activeGateway: "zarinpal" | "zibal" | "sandbox";
  gatewaySandboxMode: boolean;
}

interface GatewayProviderStatus {
  key: "zarinpal" | "zibal" | "sandbox";
  labelFa: string;
  configured: boolean;
  supportsSandbox: boolean;
  noteFa: string;
}

interface GatewayStatus {
  zarinpalConfigured: boolean;
  zibalConfigured: boolean;
  sandboxEnvForced: boolean;
  providers: GatewayProviderStatus[];
}

interface FinanceSummary {
  range: FinanceRange;
  generatedAt: string;
  totals: {
    incomeTomans: string;
    expenseTomans: string;
    refundTomans: string;
    adjustmentTomans: string;
    netProfitTomans: string;
    vatCollectedTomans: string;
    receivablesTomans: string;
    gatewayVerifiedTomans: string;
  };
  counts: {
    totalEntries: number;
    confirmedInRange: number;
    voidedEntries: number;
    issuedInvoices: number;
    paidInvoices: number;
    draftInvoices: number;
    overdueInvoices: number;
    gatewayVerified: number;
    gatewayInitiated: number;
    gatewayFailed: number;
  };
  smsEstimate: {
    otpCount: number;
    banSmsCount: number;
    totalEstimatedCount: number;
    unitCostTomans: number;
    estimatedCostTomans: string;
  };
  monthlySeries: Array<{
    key: string;
    label: string;
    incomeTomans: string;
    expenseTomans: string;
  }>;
  categoryBreakdown: Array<{
    id: string;
    titleFa: string;
    type: string;
    totalTomans: string;
    count: number;
  }>;
  settings: {
    vatPercent: number;
    invoicePrefix: string;
    smsUnitCostTomans: number;
    activeGateway: "zarinpal" | "zibal" | "sandbox";
    gatewaySandboxMode: boolean;
  };
  gatewayStatus: GatewayStatus;
}

interface FinanceEntryItem {
  id: string;
  entryNumber: string;
  type: "income" | "expense" | "refund" | "adjustment";
  status: "pending" | "confirmed" | "voided";
  categoryId: string | null;
  category: { id: string; slug: string; titleFa: string; type: string } | null;
  amountTomans: string;
  vatTomans: string;
  totalTomans: string;
  paymentMethod: string;
  referenceCode: string | null;
  description: string;
  agencyId: string | null;
  occurredAt: string;
  createdByName: string;
  reversedOfId: string | null;
}

interface InvoiceLineItem {
  title: string;
  qty: number;
  unitTomans: string;
}

interface PaymentTxSummary {
  id: string;
  provider: string;
  status: string;
  amountTomans: string;
  amountRials: string;
  authority: string | null;
  refId: string | null;
  cardPan?: string | null;
  description?: string;
  errorMessage?: string | null;
  verifiedAt?: string | null;
  createdAt: string;
  invoice?: {
    id: string;
    invoiceNumber: string;
    buyerName: string;
    status: string;
  } | null;
}

interface FinanceInvoiceItem {
  id: string;
  invoiceNumber: string;
  planType: "agency_subscription" | "developer_subscription" | "custom";
  buyerName: string;
  buyerPhone: string | null;
  agencyId: string | null;
  items: InvoiceLineItem[];
  subtotalTomans: string;
  vatPercent: number;
  vatTomans: string;
  totalTomans: string;
  status: "draft" | "issued" | "paid" | "cancelled";
  paidEntryId: string | null;
  dueAt: string | null;
  issuedAt: string | null;
  createdByName: string;
  createdAt: string;
  paymentTransactions?: PaymentTxSummary[];
}

interface AgencyOption {
  id: string;
  name: string;
  phone?: string;
}

const ENTRY_TYPE_META: Record<string, { label: string; className: string }> = {
  income: {
    label: "درآمد",
    className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30",
  },
  expense: {
    label: "هزینه",
    className: "bg-rose-500/15 text-rose-300 border-rose-500/30",
  },
  refund: {
    label: "برگشت وجه",
    className: "bg-orange-500/15 text-orange-300 border-orange-500/30",
  },
  adjustment: {
    label: "اصلاحی",
    className: "bg-sky-500/15 text-sky-300 border-sky-500/30",
  },
};

const METHOD_LABELS: Record<string, string> = {
  bank_transfer: "حواله بانکی / شبا",
  card_to_card: "کارت‌به‌کارت",
  gateway: "درگاه آنلاین",
  cash: "نقدی",
  manual: "ثبت دستی",
};

const INVOICE_STATUS_META: Record<string, { label: string; className: string }> = {
  draft: { label: "پیش‌نویس", className: "bg-slate-800 text-slate-300 border-slate-700" },
  issued: { label: "صادرشده (وصول‌نشده)", className: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  paid: { label: "پرداخت‌شده", className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  cancelled: { label: "لغوشده", className: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
};

const PLAN_TYPE_LABELS: Record<string, string> = {
  agency_subscription: "اشتراک ماهانه دپارتمان املاک",
  developer_subscription: "اشتراک ماهانه شرکت سازنده",
  custom: "فاکتور سفارشی",
};

const TX_STATUS_META: Record<string, { label: string; className: string }> = {
  initiated: { label: "در انتظار پرداخت", className: "bg-amber-500/15 text-amber-300 border-amber-500/30" },
  verified: { label: "موفق و تأییدشده", className: "bg-emerald-500/15 text-emerald-300 border-emerald-500/30" },
  failed: { label: "ناموفق", className: "bg-rose-500/15 text-rose-300 border-rose-500/30" },
  cancelled: { label: "لغوشده", className: "bg-slate-800 text-slate-300 border-slate-700" },
};

const PROVIDER_LABELS: Record<string, string> = {
  sandbox: "شبیه‌ساز محلی",
  zarinpal: "زرین‌پال",
  zibal: "زیبال",
};

function formatTomansStr(raw: string | null | undefined): string {
  if (!raw) return "۰ تومان";
  const neg = raw.startsWith("-");
  const clean = neg ? raw.slice(1) : raw;
  const formatted = formatPriceCommas(clean.replace(/[^\d]/g, "") || "0");
  const persian = formatted.replace(/\d/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[Number(d)]);
  return `${neg ? "−" : ""}${persian} تومان`;
}

function csvEscape(val: string | number | null | undefined): string {
  const str = val === null || val === undefined ? "" : String(val);
  if (/[",\n]/.test(str)) return `"${str.replace(/"/g, '""')}"`;
  return str;
}

export default function AdminFinancePanel({
  canWrite,
  canExport,
}: {
  canWrite: boolean;
  canExport: boolean;
}) {
  const [range, setRange] = useState<FinanceRange>("90d");
  const [subTab, setSubTab] = useState<FinanceSubTab>("ledger");
  const [refreshNonce, setRefreshNonce] = useState(0);

  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [entries, setEntries] = useState<FinanceEntryItem[]>([]);
  const [categories, setCategories] = useState<FinanceCategory[]>([]);
  const [agencies, setAgencies] = useState<AgencyOption[]>([]);
  const [invoices, setInvoices] = useState<FinanceInvoiceItem[]>([]);
  const [transactions, setTransactions] = useState<PaymentTxSummary[]>([]);
  const [settings, setSettings] = useState<FinanceSettings | null>(null);
  const [gatewayStatus, setGatewayStatus] = useState<GatewayStatus | null>(null);

  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Filters for ledger
  const [entrySearch, setEntrySearch] = useState("");
  const [entryTypeFilter, setEntryTypeFilter] = useState("");

  // Create Entry Modal
  const [showEntryModal, setShowEntryModal] = useState(false);
  const [newEntryType, setNewEntryType] = useState<"income" | "expense">("income");
  const [newEntryAmount, setNewEntryAmount] = useState("");
  const [newEntryApplyVat, setNewEntryApplyVat] = useState(false);
  const [newEntryCategoryId, setNewEntryCategoryId] = useState("");
  const [newEntryMethod, setNewEntryMethod] = useState("card_to_card");
  const [newEntryRefCode, setNewEntryRefCode] = useState("");
  const [newEntryAgencyId, setNewEntryAgencyId] = useState("");
  const [newEntryDesc, setNewEntryDesc] = useState("");
  const [submittingEntry, setSubmittingEntry] = useState(false);

  // Reverse Entry Modal
  const [reversingEntry, setReversingEntry] = useState<FinanceEntryItem | null>(null);
  const [reverseReason, setReverseReason] = useState("");

  // Create Invoice Modal
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [invPlanType, setInvPlanType] = useState<
    "agency_subscription" | "developer_subscription" | "custom"
  >("agency_subscription");
  const [invBuyerName, setInvBuyerName] = useState("");
  const [invBuyerPhone, setInvBuyerPhone] = useState("");
  const [invAgencyId, setInvAgencyId] = useState("");
  const [invItemTitle, setInvItemTitle] = useState("اشتراک ماهانه دپارتمان املاک");
  const [invItemQty, setInvItemQty] = useState(1);
  const [invItemUnit, setInvItemUnit] = useState("");
  const [invApplyVat, setInvApplyVat] = useState(true);
  const [invIssueNow, setInvIssueNow] = useState(true);
  const [submittingInvoice, setSubmittingInvoice] = useState(false);

  // Printable Invoice Preview
  const [printInvoice, setPrintInvoice] = useState<FinanceInvoiceItem | null>(null);

  // Generated Payment Link banner
  const [generatedLink, setGeneratedLink] = useState<{ url: string; label: string } | null>(null);

  // Standalone Payment Link Form
  const [gwAmount, setGwAmount] = useState("");
  const [gwDesc, setGwDesc] = useState("");
  const [gwProvider, setGwProvider] = useState<"sandbox" | "zarinpal" | "zibal">("sandbox");
  const [creatingPaymentLink, setCreatingPaymentLink] = useState(false);

  // Settings form state
  const [settingsDraft, setSettingsDraft] = useState<Partial<FinanceSettings>>({});
  const [newCatType, setNewCatType] = useState<"income" | "expense">("income");
  const [newCatTitle, setNewCatTitle] = useState("");
  const [savingSettings, setSavingSettings] = useState(false);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 5000);
  }, []);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(async () => {
      if (!active) return;
      setLoading(true);
      try {
        const entryParams = new URLSearchParams();
        if (entryTypeFilter) entryParams.set("type", entryTypeFilter);
        if (entrySearch.trim()) entryParams.set("q", entrySearch.trim());

        const [sumRes, entRes, invRes, payRes, setRes] = await Promise.all([
          fetch(`/api/admin/finance/summary?range=${range}`),
          fetch(`/api/admin/finance/entries?${entryParams.toString()}`),
          fetch("/api/admin/finance/invoices"),
          fetch("/api/admin/finance/payments"),
          fetch("/api/admin/finance/settings"),
        ]);

        if (!active) return;
        const [sumJson, entJson, invJson, payJson, setJson] = await Promise.all([
          sumRes.json(),
          entRes.json(),
          invRes.json(),
          payRes.json(),
          setRes.json(),
        ]);

        if (!active) return;
        if (sumJson?.success) setSummary(sumJson.summary);
        if (entJson?.success) {
          setEntries(entJson.entries || []);
          setCategories(entJson.categories || []);
          setAgencies(entJson.agencies || []);
        }
        if (invJson?.success) setInvoices(invJson.invoices || []);
        if (payJson?.success) {
          setTransactions(payJson.transactions || []);
          if (payJson.gatewayStatus) setGatewayStatus(payJson.gatewayStatus);
        }
        if (setJson?.success && setJson.settings) {
          setSettings(setJson.settings);
          setSettingsDraft(setJson.settings);
          setGwProvider(setJson.settings.activeGateway || "sandbox");
          if (setJson.gatewayStatus) setGatewayStatus(setJson.gatewayStatus);
        }
      } catch {
        if (active) setErrorMsg("خطا در بارگذاری اطلاعات مالی و حسابداری");
      } finally {
        if (active) setLoading(false);
      }
    }, 0);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [range, refreshNonce, entryTypeFilter, entrySearch]);

  const reloadAll = () => setRefreshNonce((n) => n + 1);

  const handleExportCsv = () => {
    const rows: Array<Array<string | number | null | undefined>> = [
      [
        "شماره سند",
        "نوع",
        "وضعیت",
        "دسته‌بندی",
        "مبلغ پایه (تومان)",
        "ارزش افزوده (تومان)",
        "مبلغ کل (تومان)",
        "روش پرداخت",
        "شماره پیگیری",
        "شرح",
        "ثبت‌کننده",
        "تاریخ",
      ],
    ];
    for (const e of entries) {
      rows.push([
        e.entryNumber,
        ENTRY_TYPE_META[e.type]?.label || e.type,
        e.status === "voided" ? "باطل‌شده" : "تأییدشده",
        e.category?.titleFa || "-",
        e.amountTomans,
        e.vatTomans,
        e.totalTomans,
        METHOD_LABELS[e.paymentMethod] || e.paymentMethod,
        e.referenceCode || "-",
        e.description,
        e.createdByName,
        new Date(e.occurredAt).toLocaleString("fa-IR"),
      ]);
    }
    const csv = "\uFEFF" + rows.map((r) => r.map(csvEscape).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `yekhoone-ledger-${range}-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleCreateEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingEntry(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/finance/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: newEntryType,
          amountTomans: newEntryAmount,
          applyVat: newEntryApplyVat,
          categoryId: newEntryCategoryId || null,
          paymentMethod: newEntryMethod,
          referenceCode: newEntryRefCode || null,
          agencyId: newEntryAgencyId || null,
          description: newEntryDesc,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در ثبت سند");
      setShowEntryModal(false);
      setNewEntryAmount("");
      setNewEntryRefCode("");
      setNewEntryDesc("");
      showToast(json.message);
      reloadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در ثبت سند مالی");
    } finally {
      setSubmittingEntry(false);
    }
  };

  const handleReverseEntry = async () => {
    if (!reversingEntry) return;
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/finance/entries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "reverse",
          entryId: reversingEntry.id,
          reason: reverseReason,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در ثبت سند معکوس");
      setReversingEntry(null);
      setReverseReason("");
      showToast(json.message);
      reloadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در ثبت سند معکوس");
    }
  };

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingInvoice(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/finance/invoices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planType: invPlanType,
          buyerName: invBuyerName,
          buyerPhone: invBuyerPhone || null,
          agencyId: invAgencyId || null,
          applyVat: invApplyVat,
          status: invIssueNow ? "issued" : "draft",
          items: [
            {
              title: invItemTitle,
              qty: Math.max(1, Number(invItemQty) || 1),
              unitTomans: invItemUnit,
            },
          ],
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در ایجاد فاکتور");
      setShowInvoiceModal(false);
      setInvBuyerName("");
      setInvBuyerPhone("");
      setInvItemUnit("");
      showToast(json.message);
      reloadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در ایجاد فاکتور");
    } finally {
      setSubmittingInvoice(false);
    }
  };

  const handleInvoiceAction = async (
    invoiceId: string,
    action: "issue" | "mark_paid" | "cancel"
  ) => {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/finance/invoices", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ invoiceId, action, paymentMethod: "bank_transfer" }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در تغییر وضعیت فاکتور");
      showToast(json.message);
      reloadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در تغییر وضعیت فاکتور");
    }
  };

  const handleCreateInvoicePaymentLink = async (inv: FinanceInvoiceItem) => {
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/finance/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          invoiceId: inv.id,
          provider: settings?.activeGateway || "sandbox",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در ساخت لینک پرداخت");
      setGeneratedLink({
        url: json.paymentUrl,
        label: `فاکتور ${inv.invoiceNumber} — ${inv.buyerName}`,
      });
      showToast(json.message);
      reloadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در ساخت لینک پرداخت");
    }
  };

  const handleCreateStandaloneLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreatingPaymentLink(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/finance/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: gwProvider,
          amountTomans: gwAmount,
          description: gwDesc || "پرداخت آنلاین یه‌خونه",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در صدور لینک پرداخت");
      setGeneratedLink({
        url: json.paymentUrl,
        label: gwDesc || "لینک پرداخت آنلاین",
      });
      setGwAmount("");
      setGwDesc("");
      showToast(json.message);
      reloadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در صدور لینک پرداخت");
    } finally {
      setCreatingPaymentLink(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/finance/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          vatPercent: Number(settingsDraft.vatPercent ?? 10),
          invoicePrefix: settingsDraft.invoicePrefix || "YK",
          smsUnitCostTomans: Number(settingsDraft.smsUnitCostTomans ?? 180),
          activeGateway: settingsDraft.activeGateway || "sandbox",
          gatewaySandboxMode: Boolean(settingsDraft.gatewaySandboxMode),
          companyLegalName: settingsDraft.companyLegalName || "",
          companyNationalId: settingsDraft.companyNationalId || "",
          companyEconomicCode: settingsDraft.companyEconomicCode || "",
          companyAddress: settingsDraft.companyAddress || "",
          companyPhone: settingsDraft.companyPhone || "",
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در ذخیره تنظیمات");
      showToast(json.message);
      reloadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در ذخیره تنظیمات");
    } finally {
      setSavingSettings(false);
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatTitle.trim()) return;
    setErrorMsg(null);
    try {
      const res = await fetch("/api/admin/finance/settings", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "add_category",
          type: newCatType,
          titleFa: newCatTitle.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "خطا در افزودن دسته‌بندی");
      setNewCatTitle("");
      showToast(json.message);
      reloadAll();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "خطا در افزودن دسته‌بندی");
    }
  };

  const copyText = (text: string) => {
    navigator.clipboard?.writeText(text).then(
      () => showToast("لینک پرداخت در کلیپ‌بورد کپی شد."),
      () => {}
    );
  };

  // Monthly chart geometry
  const monthlySeries = summary?.monthlySeries || [];
  const maxBarValue = Math.max(
    1,
    ...monthlySeries.flatMap((m) => [
      Number(BigInt(m.incomeTomans || "0")),
      Number(BigInt(m.expenseTomans || "0")),
    ])
  );

  const filteredCategoriesForEntry = categories.filter((c) => c.type === newEntryType);
  const netProfitIsNegative = (summary?.totals.netProfitTomans || "0").startsWith("-");

  return (
    <div className="space-y-6 text-slate-100">
      {/* Feedback */}
      {toast && (
        <div className="p-3.5 rounded-2xl bg-emerald-500/10 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{toast}</span>
          </div>
          <button type="button" onClick={() => setToast(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-rose-500/10 border border-rose-500/40 text-rose-300 text-xs flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
          <button type="button" onClick={() => setErrorMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Generated Payment Link Banner */}
      {generatedLink && (
        <div className="p-4 rounded-2xl bg-teal-500/10 border border-teal-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2 font-bold text-teal-300">
              <Link2 className="w-4 h-4 shrink-0" />
              <span>لینک پرداخت آماده ارسال: {generatedLink.label}</span>
            </div>
            <p className="font-mono text-[11px] text-slate-300 truncate" dir="ltr">
              {generatedLink.url}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => copyText(generatedLink.url)}
              className="px-3 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold flex items-center gap-1 cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>کپی</span>
            </button>
            <a
              href={generatedLink.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold flex items-center gap-1"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>باز کردن</span>
            </a>
            <button
              type="button"
              onClick={() => setGeneratedLink(null)}
              className="text-slate-400 hover:text-white"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Top Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-3xl bg-slate-900/60 border border-slate-800">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-2xl bg-teal-500/15 border border-teal-500/30 flex items-center justify-center text-teal-300">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm font-black text-white">مرکز حسابداری، مالی و درگاه بانکی</h2>
            <p className="text-[11px] text-slate-400">
              دفتر کل غیرقابل‌حذف (سند اصلاحی) · محاسبه دقیق `BigInt` · زرین‌پال / زیبال / Sandbox
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-slate-950 border border-slate-800 text-[11px]">
            {(
              [
                { id: "30d", label: "۳۰ روز" },
                { id: "90d", label: "۹۰ روز" },
                { id: "365d", label: "۱ سال" },
                { id: "all", label: "کل" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRange(opt.id)}
                className={`px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                  range === opt.id
                    ? "bg-teal-500 text-slate-950"
                    : "text-slate-400 hover:text-white"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {canExport && (
            <button
              type="button"
              onClick={handleExportCsv}
              className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-emerald-400" />
              <span>خروجی CSV</span>
            </button>
          )}

          <button
            type="button"
            onClick={reloadAll}
            disabled={loading}
            className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-bold flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`w-3.5 h-3.5 text-teal-400 ${loading ? "animate-spin" : ""}`} />
            <span>بروزرسانی</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      {summary && (
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
          <div className="p-4 rounded-3xl bg-slate-900/70 border border-emerald-500/25 space-y-1">
            <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
              درآمد تأییدشده (شامل VAT)
            </span>
            <p className="text-lg font-black text-emerald-400 font-mono">
              {formatTomansStr(summary.totals.incomeTomans)}
            </p>
            <p className="text-[10px] text-slate-400">
              وصولی از درگاه بانکی: {formatTomansStr(summary.totals.gatewayVerifiedTomans)}
            </p>
          </div>

          <div className="p-4 rounded-3xl bg-slate-900/70 border border-rose-500/25 space-y-1">
            <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <TrendingDown className="w-3.5 h-3.5 text-rose-400" />
              هزینه‌ها و برگشت وجه
            </span>
            <p className="text-lg font-black text-rose-400 font-mono">
              {formatTomansStr(summary.totals.expenseTomans)}
            </p>
            <p className="text-[10px] text-slate-400">
              برگشت وجه: {formatTomansStr(summary.totals.refundTomans)}
            </p>
          </div>

          <div
            className={`p-4 rounded-3xl bg-slate-900/70 border space-y-1 ${
              netProfitIsNegative ? "border-rose-500/40" : "border-teal-500/30"
            }`}
          >
            <span className="text-[11px] text-slate-400 flex items-center gap-1.5">
              <Wallet className="w-3.5 h-3.5 text-teal-400" />
              سود / زیان خالص دوره
            </span>
            <p
              className={`text-lg font-black font-mono ${
                netProfitIsNegative ? "text-rose-400" : "text-teal-300"
              }`}
            >
              {formatTomansStr(summary.totals.netProfitTomans)}
            </p>
            <p className="text-[10px] text-slate-400">
              {formatPersianNumber(summary.counts.confirmedInRange)} سند تأییدشده ·{" "}
              {formatPersianNumber(summary.counts.voidedEntries)} باطل‌شده
            </p>
          </div>

          <div className="p-4 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-1">
            <span className="text-[11px] text-slate-400">
              مالیات ارزش افزوده جمع‌آوری‌شده (VAT {formatPersianNumber(summary.settings.vatPercent)}٪)
            </span>
            <p className="text-base font-black text-amber-300 font-mono">
              {formatTomansStr(summary.totals.vatCollectedTomans)}
            </p>
          </div>

          <div className="p-4 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-1">
            <span className="text-[11px] text-slate-400">
              مطالبات فاکتورهای صادرشده (وصول‌نشده)
            </span>
            <p className="text-base font-black text-sky-300 font-mono">
              {formatTomansStr(summary.totals.receivablesTomans)}
            </p>
            <p className="text-[10px] text-slate-400">
              {formatPersianNumber(summary.counts.issuedInvoices)} فاکتور باز ·{" "}
              {formatPersianNumber(summary.counts.paidInvoices)} پرداخت‌شده
            </p>
          </div>

          <div className="p-4 rounded-3xl bg-slate-900/70 border border-slate-800 space-y-1">
            <span className="text-[11px] text-slate-400">
              برآورد خودکار هزینه پیامک (OTP + اخطار)
            </span>
            <p className="text-base font-black text-purple-300 font-mono">
              {formatTomansStr(summary.smsEstimate.estimatedCostTomans)}
            </p>
            <p className="text-[10px] text-slate-400">
              {formatPersianNumber(summary.smsEstimate.totalEstimatedCount)} پیامک ×{" "}
              {formatPersianNumber(summary.smsEstimate.unitCostTomans)} تومان
            </p>
          </div>
        </div>
      )}

      {/* Monthly P&L Chart & Category Breakdown */}
      {summary && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2 p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold text-white flex items-center gap-2">
                <BarChart3 className="w-4 h-4 text-teal-400" />
                <span>نمودار ۶ ماهه درآمد در برابر هزینه</span>
              </h3>
              <div className="flex items-center gap-3 text-[10px]">
                <span className="flex items-center gap-1 text-emerald-300">
                  <span className="w-2.5 h-2.5 rounded-sm bg-emerald-500 inline-block" /> درآمد
                </span>
                <span className="flex items-center gap-1 text-rose-300">
                  <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" /> هزینه/برگشت
                </span>
              </div>
            </div>
            <div className="grid grid-cols-6 gap-2 items-end h-36 pt-3">
              {monthlySeries.map((m) => {
                const incVal = Number(BigInt(m.incomeTomans || "0"));
                const expVal = Number(BigInt(m.expenseTomans || "0"));
                const incH = Math.max(incVal > 0 ? 6 : 2, Math.round((incVal / maxBarValue) * 100));
                const expH = Math.max(expVal > 0 ? 6 : 2, Math.round((expVal / maxBarValue) * 100));
                return (
                  <div key={m.key} className="flex flex-col items-center gap-1.5 h-full justify-end">
                    <div className="flex items-end gap-1 h-full w-full justify-center">
                      <div
                        title={`درآمد: ${formatTomansStr(m.incomeTomans)}`}
                        className="w-3 sm:w-5 rounded-t-md bg-emerald-500/80 transition-all"
                        style={{ height: `${incH}%` }}
                      />
                      <div
                        title={`هزینه: ${formatTomansStr(m.expenseTomans)}`}
                        className="w-3 sm:w-5 rounded-t-md bg-rose-500/80 transition-all"
                        style={{ height: `${expH}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-slate-400 truncate max-w-full">
                      {m.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3">
            <h3 className="text-xs font-bold text-white">تفکیک بر اساس دسته‌بندی</h3>
            {summary.categoryBreakdown.length === 0 ? (
              <p className="text-xs text-slate-500">هنوز سندی در این بازه ثبت نشده است.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {summary.categoryBreakdown.map((c) => (
                  <div
                    key={c.id}
                    className="p-2.5 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-slate-200 font-bold truncate">{c.titleFa}</p>
                      <p className="text-[10px] text-slate-500">
                        {formatPersianNumber(c.count)} سند
                      </p>
                    </div>
                    <span
                      className={`font-mono text-[11px] font-bold shrink-0 ${
                        c.type === "income" ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {formatTomansStr(c.totalTomans)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* Sub-navigation Pills */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-3">
        {[
          { id: "ledger", label: "دفتر کل اسناد", icon: FileText },
          { id: "invoices", label: "فاکتورها و اشتراک", icon: Printer },
          { id: "gateway", label: "درگاه بانکی و لینک پرداخت", icon: CreditCard },
          { id: "settings", label: "تنظیمات مالی", icon: Settings2 },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id as FinanceSubTab)}
              className={`px-4 py-2 rounded-2xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                active
                  ? "bg-teal-500 text-slate-950 shadow-md shadow-teal-500/20"
                  : "bg-slate-900 border border-slate-800 text-slate-400 hover:text-white"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* SUB-TAB 1: LEDGER */}
      {subTab === "ledger" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <input
                type="text"
                placeholder="جستجو با شماره سند، پیگیری یا شرح..."
                value={entrySearch}
                onChange={(e) => setEntrySearch(e.target.value)}
                className="flex-1 min-w-[200px] max-w-sm px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-teal-500"
              />
              <select
                value={entryTypeFilter}
                onChange={(e) => setEntryTypeFilter(e.target.value)}
                className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none focus:border-teal-500"
              >
                <option value="">همه اسناد</option>
                <option value="income">درآمد</option>
                <option value="expense">هزینه</option>
                <option value="refund">برگشت وجه</option>
                <option value="adjustment">اصلاحی</option>
              </select>
            </div>
            {canWrite && (
              <button
                type="button"
                onClick={() => setShowEntryModal(true)}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>ثبت سند جدید</span>
              </button>
            )}
          </div>

          {entries.length === 0 ? (
            <div className="p-10 rounded-3xl bg-slate-900/40 border border-slate-800 text-center text-xs text-slate-400">
              هنوز سند مالی ثبت نشده است.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-slate-800 bg-slate-900/60">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="p-3">شماره سند</th>
                    <th className="p-3">نوع / وضعیت</th>
                    <th className="p-3">شرح و دسته‌بندی</th>
                    <th className="p-3">مبلغ کل</th>
                    <th className="p-3">روش / پیگیری</th>
                    <th className="p-3">تاریخ</th>
                    <th className="p-3">عملیات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {entries.map((e) => {
                    const meta = ENTRY_TYPE_META[e.type] || ENTRY_TYPE_META.income;
                    return (
                      <tr key={e.id} className={e.status === "voided" ? "opacity-55" : ""}>
                        <td className="p-3 font-mono text-slate-200 whitespace-nowrap">
                          {e.entryNumber}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <div className="flex flex-wrap gap-1">
                            <span
                              className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${meta.className}`}
                            >
                              {meta.label}
                            </span>
                            {e.status === "voided" && (
                              <span className="px-2 py-0.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-400 text-[10px]">
                                باطل‌شده
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="p-3 min-w-[200px]">
                          <p className="font-bold text-white">{e.description}</p>
                          <p className="text-[10px] text-slate-400">
                            {e.category?.titleFa || "بدون دسته"} · ثبت: {e.createdByName}
                          </p>
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <p className="font-mono font-bold text-white">
                            {formatTomansStr(e.totalTomans)}
                          </p>
                          {e.vatTomans !== "0" && (
                            <p className="text-[10px] text-amber-300">
                              VAT: {formatTomansStr(e.vatTomans)}
                            </p>
                          )}
                        </td>
                        <td className="p-3 whitespace-nowrap text-[11px] text-slate-300">
                          <p>{METHOD_LABELS[e.paymentMethod] || e.paymentMethod}</p>
                          {e.referenceCode && (
                            <p className="font-mono text-[10px] text-slate-500">
                              {e.referenceCode}
                            </p>
                          )}
                        </td>
                        <td className="p-3 font-mono text-[10px] text-slate-400 whitespace-nowrap">
                          {new Date(e.occurredAt).toLocaleString("fa-IR")}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          {canWrite && e.status === "confirmed" && !e.reversedOfId ? (
                            <button
                              type="button"
                              onClick={() => setReversingEntry(e)}
                              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-rose-500/20 border border-slate-700 hover:border-rose-500/40 text-[10px] font-bold text-slate-300 hover:text-rose-200 flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" />
                              <span>سند معکوس</span>
                            </button>
                          ) : (
                            <span className="text-[10px] text-slate-600">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 2: INVOICES */}
      {subTab === "invoices" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-400">
              صدور فاکتور رسمی اشتراک املاک / شرکت سازنده با محاسبه خودکار VAT و لینک پرداخت آنلاین
            </p>
            {canWrite && (
              <button
                type="button"
                onClick={() => setShowInvoiceModal(true)}
                className="px-4 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Plus className="w-4 h-4" />
                <span>صدور فاکتور جدید</span>
              </button>
            )}
          </div>

          {invoices.length === 0 ? (
            <div className="p-10 rounded-3xl bg-slate-900/40 border border-slate-800 text-center text-xs text-slate-400">
              هنوز فاکتوری صادر نشده است.
            </div>
          ) : (
            <div className="space-y-3">
              {invoices.map((inv) => {
                const stMeta = INVOICE_STATUS_META[inv.status] || INVOICE_STATUS_META.draft;
                return (
                  <div
                    key={inv.id}
                    className="p-4 rounded-3xl bg-slate-900/60 border border-slate-800 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-amber-300">
                          {inv.invoiceNumber}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${stMeta.className}`}
                        >
                          {stMeta.label}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 text-[10px] text-slate-300">
                          {PLAN_TYPE_LABELS[inv.planType] || inv.planType}
                        </span>
                      </div>
                      <p className="text-sm font-bold text-white">{inv.buyerName}</p>
                      <p className="text-[11px] text-slate-400">
                        جمع کل: <strong className="text-white font-mono">{formatTomansStr(inv.totalTomans)}</strong>
                        {inv.vatTomans !== "0" && (
                          <span> (شامل VAT {formatPersianNumber(inv.vatPercent)}٪: {formatTomansStr(inv.vatTomans)})</span>
                        )}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setPrintInvoice(inv)}
                        className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-[11px] font-bold text-slate-200 flex items-center gap-1 cursor-pointer"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        <span>چاپ فاکتور</span>
                      </button>

                      {canWrite && inv.status === "draft" && (
                        <button
                          type="button"
                          onClick={() => void handleInvoiceAction(inv.id, "issue")}
                          className="px-3 py-1.5 rounded-xl bg-amber-500/20 hover:bg-amber-500/30 border border-amber-500/40 text-[11px] font-bold text-amber-200 cursor-pointer"
                        >
                          صدور رسمی
                        </button>
                      )}

                      {canWrite && (inv.status === "draft" || inv.status === "issued") && (
                        <>
                          <button
                            type="button"
                            onClick={() => void handleCreateInvoicePaymentLink(inv)}
                            className="px-3 py-1.5 rounded-xl bg-teal-600/20 hover:bg-teal-600/30 border border-teal-500/40 text-[11px] font-bold text-teal-200 flex items-center gap-1 cursor-pointer"
                          >
                            <Link2 className="w-3.5 h-3.5" />
                            <span>لینک پرداخت آنلاین</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleInvoiceAction(inv.id, "mark_paid")}
                            className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                          >
                            ثبت وصول دستی
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleInvoiceAction(inv.id, "cancel")}
                            className="px-3 py-1.5 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-[11px] font-bold text-rose-300 cursor-pointer"
                          >
                            لغو
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 3: PAYMENT GATEWAY */}
      {subTab === "gateway" && (
        <div className="space-y-4">
          {/* Provider Readiness Cards */}
          {gatewayStatus && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {gatewayStatus.providers.map((p) => (
                <div
                  key={p.key}
                  className={`p-4 rounded-3xl border space-y-1.5 ${
                    settings?.activeGateway === p.key
                      ? "bg-teal-500/10 border-teal-500/40"
                      : "bg-slate-900/60 border-slate-800"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-white">{p.labelFa}</span>
                    <span
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                        p.configured
                          ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                          : "bg-amber-500/15 text-amber-300 border-amber-500/30"
                      }`}
                    >
                      {p.configured ? "آماده" : "نیازمند کلید"}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400">{p.noteFa}</p>
                </div>
              ))}
            </div>
          )}

          {/* Create Standalone Link */}
          {canWrite && (
            <form
              onSubmit={handleCreateStandaloneLink}
              className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3"
            >
              <h3 className="text-xs font-bold text-white flex items-center gap-2">
                <Link2 className="w-4 h-4 text-teal-400" />
                <span>ساخت لینک پرداخت سریع (آزمایشی یا واقعی)</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
                <PersianPriceInput
                  label="مبلغ (تومان)"
                  value={gwAmount}
                  onChange={(val) => setGwAmount(val)}
                  placeholder="مثلاً ۵۰۰,۰۰۰"
                  required
                />
                <div>
                  <label className="block text-[11px] font-bold text-slate-400 mb-1">شرح پرداخت</label>
                  <input
                    type="text"
                    value={gwDesc}
                    onChange={(e) => setGwDesc(e.target.value)}
                    placeholder="مثلاً حق اشتراک ماهانه املاک..."
                    className="w-full px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-teal-500"
                  />
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={gwProvider}
                    onChange={(e) =>
                      setGwProvider(e.target.value as "sandbox" | "zarinpal" | "zibal")
                    }
                    className="flex-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                  >
                    <option value="sandbox">شبیه‌ساز محلی (Sandbox)</option>
                    <option value="zarinpal">زرین‌پال (Zarinpal)</option>
                    <option value="zibal">زیبال (Zibal)</option>
                  </select>
                  <button
                    type="submit"
                    disabled={creatingPaymentLink}
                    className="px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white text-xs font-bold disabled:opacity-50 cursor-pointer shrink-0"
                  >
                    {creatingPaymentLink ? "..." : "ساخت لینک"}
                  </button>
                </div>
              </div>
            </form>
          )}

          {/* Transactions Table */}
          {transactions.length === 0 ? (
            <div className="p-8 rounded-3xl bg-slate-900/40 border border-slate-800 text-center text-xs text-slate-400">
              هنوز تراکنش درگاهی ثبت نشده است.
            </div>
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-slate-800 bg-slate-900/60">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-950/80 text-slate-400 border-b border-slate-800">
                  <tr>
                    <th className="p-3">درگاه</th>
                    <th className="p-3">وضعیت</th>
                    <th className="p-3">مبلغ</th>
                    <th className="p-3">فاکتور / Authority</th>
                    <th className="p-3">کد پیگیری (RefId)</th>
                    <th className="p-3">تاریخ</th>
                    <th className="p-3">لینک</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {transactions.map((t) => {
                    const meta = TX_STATUS_META[t.status] || TX_STATUS_META.initiated;
                    return (
                      <tr key={t.id}>
                        <td className="p-3 whitespace-nowrap font-bold text-slate-200">
                          {PROVIDER_LABELS[t.provider] || t.provider}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          <span
                            className={`px-2 py-0.5 rounded-lg border text-[10px] font-bold ${meta.className}`}
                          >
                            {meta.label}
                          </span>
                        </td>
                        <td className="p-3 font-mono font-bold text-white whitespace-nowrap">
                          {formatTomansStr(t.amountTomans)}
                        </td>
                        <td className="p-3 text-[11px]">
                          {t.invoice && (
                            <p className="font-mono text-amber-300">{t.invoice.invoiceNumber}</p>
                          )}
                          <p className="font-mono text-[10px] text-slate-500" dir="ltr">
                            {t.authority || "-"}
                          </p>
                        </td>
                        <td className="p-3 font-mono text-[11px] text-emerald-300 whitespace-nowrap">
                          {t.refId || "—"}
                        </td>
                        <td className="p-3 font-mono text-[10px] text-slate-400 whitespace-nowrap">
                          {new Date(t.createdAt).toLocaleString("fa-IR")}
                        </td>
                        <td className="p-3 whitespace-nowrap">
                          {t.status === "initiated" && t.provider === "sandbox" && t.authority ? (
                            <a
                              href={`/payment/sandbox/${t.authority}`}
                              className="px-2.5 py-1 rounded-lg bg-teal-600/20 border border-teal-500/40 text-teal-200 text-[10px] font-bold"
                            >
                              تست پرداخت
                            </a>
                          ) : (
                            <a
                              href={`/payment/result?tx=${t.id}`}
                              className="text-[10px] text-slate-400 hover:text-white underline"
                            >
                              رسید
                            </a>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* SUB-TAB 4: SETTINGS */}
      {subTab === "settings" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <form
            onSubmit={handleSaveSettings}
            className="lg:col-span-2 p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-4 text-xs"
          >
            <h3 className="text-sm font-bold text-white">تنظیمات مالیاتی، فاکتور و درگاه پرداخت</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">نرخ مالیات ارزش افزوده (٪)</label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.5}
                  disabled={!canWrite}
                  value={settingsDraft.vatPercent ?? 10}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, vatPercent: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">پیشوند شماره سند و فاکتور</label>
                <input
                  type="text"
                  disabled={!canWrite}
                  value={settingsDraft.invoicePrefix ?? "YK"}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, invoicePrefix: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">برآورد هزینه هر پیامک (تومان)</label>
                <input
                  type="number"
                  min={0}
                  disabled={!canWrite}
                  value={settingsDraft.smsUnitCostTomans ?? 180}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, smsUnitCostTomans: Number(e.target.value) }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">درگاه پرداخت پیش‌فرض</label>
                <select
                  disabled={!canWrite}
                  value={settingsDraft.activeGateway ?? "sandbox"}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({
                      ...p,
                      activeGateway: e.target.value as "sandbox" | "zarinpal" | "zibal",
                    }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="sandbox">شبیه‌ساز محلی (Sandbox)</option>
                  <option value="zarinpal">زرین‌پال (Zarinpal v4)</option>
                  <option value="zibal">زیبال (Zibal v1)</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">نام حقوقی فروشنده (در فاکتور)</label>
                <input
                  type="text"
                  disabled={!canWrite}
                  value={settingsDraft.companyLegalName ?? ""}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, companyLegalName: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">شناسه ملی / کد اقتصادی</label>
                <input
                  type="text"
                  disabled={!canWrite}
                  value={settingsDraft.companyNationalId ?? ""}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, companyNationalId: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">تلفن امور مالی</label>
                <input
                  type="text"
                  disabled={!canWrite}
                  value={settingsDraft.companyPhone ?? ""}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, companyPhone: e.target.value }))
                  }
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                />
              </div>
              <div className="flex items-center gap-2 pt-5">
                <input
                  id="gw-sandbox-toggle"
                  type="checkbox"
                  disabled={!canWrite}
                  checked={Boolean(settingsDraft.gatewaySandboxMode)}
                  onChange={(e) =>
                    setSettingsDraft((p) => ({ ...p, gatewaySandboxMode: e.target.checked }))
                  }
                  className="w-4 h-4 accent-teal-500"
                />
                <label htmlFor="gw-sandbox-toggle" className="text-slate-300 font-bold">
                  حالت آزمایشی (Sandbox) فعال باشد
                </label>
              </div>
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">نشانی رسمی فروشنده</label>
              <input
                type="text"
                disabled={!canWrite}
                value={settingsDraft.companyAddress ?? ""}
                onChange={(e) =>
                  setSettingsDraft((p) => ({ ...p, companyAddress: e.target.value }))
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            {canWrite && (
              <button
                type="submit"
                disabled={savingSettings}
                className="px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold disabled:opacity-50 cursor-pointer"
              >
                {savingSettings ? "در حال ذخیره..." : "ذخیره تنظیمات مالی"}
              </button>
            )}
          </form>

          {/* Add Custom Category */}
          <div className="p-5 rounded-3xl bg-slate-900/60 border border-slate-800 space-y-3 text-xs">
            <h3 className="text-sm font-bold text-white">دسته‌بندی‌های مالی</h3>
            <div className="space-y-1.5 max-h-56 overflow-y-auto">
              {categories.map((c) => (
                <div
                  key={c.id}
                  className="p-2 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between"
                >
                  <span className="text-slate-200">{c.titleFa}</span>
                  <span
                    className={`text-[10px] font-bold ${
                      c.type === "income" ? "text-emerald-400" : "text-rose-400"
                    }`}
                  >
                    {c.type === "income" ? "درآمد" : "هزینه"}
                  </span>
                </div>
              ))}
            </div>
            {canWrite && (
              <form onSubmit={handleAddCategory} className="pt-2 border-t border-slate-800 space-y-2">
                <select
                  value={newCatType}
                  onChange={(e) => setNewCatType(e.target.value as "income" | "expense")}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="income">دسته‌بندی درآمد</option>
                  <option value="expense">دسته‌بندی هزینه</option>
                </select>
                <input
                  type="text"
                  value={newCatTitle}
                  onChange={(e) => setNewCatTitle(e.target.value)}
                  placeholder="عنوان دسته‌بندی جدید..."
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
                <button
                  type="submit"
                  className="w-full py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 font-bold text-teal-300 cursor-pointer"
                >
                  + افزودن دسته
                </button>
              </form>
            )}
          </div>
        </div>
      )}

      {/* MODAL: Create Ledger Entry */}
      {showEntryModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateEntry}
            className="w-full max-w-lg rounded-3xl bg-slate-900 border border-teal-500/40 p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-black text-white">ثبت سند جدید در دفتر کل</h3>
              <button type="button" onClick={() => setShowEntryModal(false)}>
                <X className="w-5 h-5 text-slate-400 hover:text-white" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setNewEntryType("income")}
                className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  newEntryType === "income"
                    ? "bg-emerald-500/20 border-emerald-500/50 text-emerald-300"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                درآمد
              </button>
              <button
                type="button"
                onClick={() => setNewEntryType("expense")}
                className={`py-2 rounded-xl border text-xs font-bold cursor-pointer ${
                  newEntryType === "expense"
                    ? "bg-rose-500/20 border-rose-500/50 text-rose-300"
                    : "bg-slate-950 border-slate-800 text-slate-400"
                }`}
              >
                هزینه
              </button>
            </div>

            <PersianPriceInput
              label="مبلغ پایه (تومان)"
              value={newEntryAmount}
              onChange={(val) => setNewEntryAmount(val)}
              placeholder="مثلاً ۲,۵۰۰,۰۰۰"
              required
            />

            <label className="flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={newEntryApplyVat}
                onChange={(e) => setNewEntryApplyVat(e.target.checked)}
                className="w-4 h-4 accent-teal-500"
              />
              <span>
                اعمال خودکار مالیات ارزش افزوده ({formatPersianNumber(settings?.vatPercent ?? 10)}٪)
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">دسته‌بندی</label>
                <select
                  value={newEntryCategoryId}
                  onChange={(e) => setNewEntryCategoryId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="">انتخاب دسته‌بندی...</option>
                  {filteredCategoriesForEntry.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.titleFa}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">روش پرداخت</label>
                <select
                  value={newEntryMethod}
                  onChange={(e) => setNewEntryMethod(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="card_to_card">کارت‌به‌کارت</option>
                  <option value="bank_transfer">حواله بانکی / شبا</option>
                  <option value="gateway">درگاه آنلاین</option>
                  <option value="cash">نقدی</option>
                  <option value="manual">سایر / دستی</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">شماره پیگیری (اختیاری)</label>
                <input
                  type="text"
                  value={newEntryRefCode}
                  onChange={(e) => setNewEntryRefCode(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">دپارتمان املاک (اختیاری)</label>
                <select
                  value={newEntryAgencyId}
                  onChange={(e) => setNewEntryAgencyId(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="">بدون انتخاب</option>
                  {agencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-[11px] text-slate-400 mb-1">شرح سند</label>
              <textarea
                rows={2}
                required
                value={newEntryDesc}
                onChange={(e) => setNewEntryDesc(e.target.value)}
                placeholder="مثال: پرداخت اشتراک ماه دی دپارتمان ..."
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowEntryModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-xs font-bold text-slate-300"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={submittingEntry}
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-xs font-bold text-white disabled:opacity-50"
              >
                {submittingEntry ? "در حال ثبت..." : "ثبت قطعی سند"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Reverse Entry */}
      {reversingEntry && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-3xl bg-slate-900 border border-rose-500/40 p-6 space-y-4 text-xs">
            <h3 className="text-sm font-black text-white">
              ثبت سند معکوس برای {reversingEntry.entryNumber}
            </h3>
            <p className="text-slate-400 leading-6">
              طبق اصول حسابداری، سند اصلی حذف نمی‌شود؛ بلکه وضعیت آن به «باطل‌شده» تغییر کرده و یک
              سند معکوس به مبلغ{" "}
              <strong className="text-white">{formatTomansStr(reversingEntry.totalTomans)}</strong>{" "}
              ثبت می‌شود.
            </p>
            <textarea
              rows={2}
              value={reverseReason}
              onChange={(e) => setReverseReason(e.target.value)}
              placeholder="علت اصلاح یا برگشت وجه..."
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReversingEntry(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold"
              >
                انصراف
              </button>
              <button
                type="button"
                onClick={() => void handleReverseEntry()}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white font-bold"
              >
                تأیید و ثبت سند معکوس
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: Create Invoice */}
      {showInvoiceModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateInvoice}
            className="w-full max-w-lg rounded-3xl bg-slate-900 border border-teal-500/40 p-6 space-y-4 shadow-2xl text-xs"
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-800">
              <h3 className="text-sm font-black text-white">صدور فاکتور اشتراک / خدمات</h3>
              <button type="button" onClick={() => setShowInvoiceModal(false)}>
                <X className="w-5 h-5 text-slate-400 hover:text-white" />
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">نوع فاکتور</label>
                <select
                  value={invPlanType}
                  onChange={(e) => {
                    const next = e.target.value as
                      | "agency_subscription"
                      | "developer_subscription"
                      | "custom";
                    setInvPlanType(next);
                    setInvItemTitle(PLAN_TYPE_LABELS[next] || "خدمات سامانه یه‌خونه");
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="agency_subscription">اشتراک ماهانه دپارتمان املاک</option>
                  <option value="developer_subscription">اشتراک ماهانه شرکت سازنده</option>
                  <option value="custom">فاکتور سفارشی</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">دپارتمان (اختیاری)</label>
                <select
                  value={invAgencyId}
                  onChange={(e) => {
                    const agId = e.target.value;
                    setInvAgencyId(agId);
                    const found = agencies.find((a) => a.id === agId);
                    if (found) {
                      setInvBuyerName(found.name);
                      if (found.phone) setInvBuyerPhone(found.phone);
                    }
                  }}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="">انتخاب از لیست املاک...</option>
                  {agencies.map((ag) => (
                    <option key={ag.id} value={ag.id}>
                      {ag.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">نام خریدار / شرکت</label>
                <input
                  type="text"
                  required
                  value={invBuyerName}
                  onChange={(e) => setInvBuyerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">شماره تماس خریدار</label>
                <input
                  type="text"
                  value={invBuyerPhone}
                  onChange={(e) => setInvBuyerPhone(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-[11px] text-slate-400 mb-1">شرح ردیف</label>
                <input
                  type="text"
                  required
                  value={invItemTitle}
                  onChange={(e) => setInvItemTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">تعداد / ماه</label>
                <input
                  type="number"
                  min={1}
                  value={invItemQty}
                  onChange={(e) => setInvItemQty(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                />
              </div>
            </div>

            <PersianPriceInput
              label="مبلغ واحد (تومان)"
              value={invItemUnit}
              onChange={(val) => setInvItemUnit(val)}
              placeholder="مثلاً ۱,۵۰۰,۰۰۰"
              required
            />

            <div className="flex flex-wrap gap-4">
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={invApplyVat}
                  onChange={(e) => setInvApplyVat(e.target.checked)}
                  className="w-4 h-4 accent-teal-500"
                />
                <span>مالیات ارزش افزوده ({formatPersianNumber(settings?.vatPercent ?? 10)}٪)</span>
              </label>
              <label className="flex items-center gap-2 text-slate-300">
                <input
                  type="checkbox"
                  checked={invIssueNow}
                  onChange={(e) => setInvIssueNow(e.target.checked)}
                  className="w-4 h-4 accent-teal-500"
                />
                <span>صدور رسمی فوری</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowInvoiceModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 text-slate-300 font-bold"
              >
                انصراف
              </button>
              <button
                type="submit"
                disabled={submittingInvoice}
                className="px-5 py-2 rounded-xl bg-teal-600 hover:bg-teal-500 text-white font-bold disabled:opacity-50"
              >
                {submittingInvoice ? "در حال ثبت..." : "ایجاد فاکتور"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL: Printable Invoice Preview */}
      {printInvoice && (
        <div className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white text-slate-900 p-8 space-y-6 shadow-2xl print:shadow-none print:rounded-none">
            <div className="flex items-start justify-between border-b-2 border-slate-200 pb-4">
              <div>
                <h2 className="text-lg font-black text-slate-900">
                  {settings?.companyLegalName || "سامانه معاملات مسکن یه‌خونه"}
                </h2>
                {settings?.companyNationalId && (
                  <p className="text-xs text-slate-600">شناسه ملی: {settings.companyNationalId}</p>
                )}
                {settings?.companyAddress && (
                  <p className="text-xs text-slate-600">{settings.companyAddress}</p>
                )}
                {settings?.companyPhone && (
                  <p className="text-xs text-slate-600">تلفن: {settings.companyPhone}</p>
                )}
              </div>
              <div className="text-left text-xs space-y-1">
                <p className="text-base font-black text-teal-700">صورت‌حساب فروش خدمات</p>
                <p className="font-mono font-bold">شماره: {printInvoice.invoiceNumber}</p>
                <p>تاریخ: {new Date(printInvoice.issuedAt || printInvoice.createdAt).toLocaleDateString("fa-IR")}</p>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs flex justify-between">
              <span>
                خریدار: <strong>{printInvoice.buyerName}</strong>
              </span>
              {printInvoice.buyerPhone && <span className="font-mono">تماس: {printInvoice.buyerPhone}</span>}
            </div>

            <table className="w-full text-right text-xs border border-slate-200">
              <thead className="bg-slate-100">
                <tr>
                  <th className="p-2.5 border border-slate-200">شرح خدمات</th>
                  <th className="p-2.5 border border-slate-200">تعداد</th>
                  <th className="p-2.5 border border-slate-200">مبلغ واحد</th>
                </tr>
              </thead>
              <tbody>
                {printInvoice.items.map((it, idx) => (
                  <tr key={idx}>
                    <td className="p-2.5 border border-slate-200">{it.title}</td>
                    <td className="p-2.5 border border-slate-200 font-mono">{formatPersianNumber(it.qty)}</td>
                    <td className="p-2.5 border border-slate-200 font-mono">
                      {formatTomansStr(it.unitTomans)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1.5 text-xs mr-auto max-w-xs border-t border-slate-200 pt-3">
              <div className="flex justify-between">
                <span>جمع کل قبل از مالیات:</span>
                <span className="font-mono">{formatTomansStr(printInvoice.subtotalTomans)}</span>
              </div>
              <div className="flex justify-between">
                <span>مالیات ارزش افزوده ({formatPersianNumber(printInvoice.vatPercent)}٪):</span>
                <span className="font-mono">{formatTomansStr(printInvoice.vatTomans)}</span>
              </div>
              <div className="flex justify-between font-black text-sm pt-2 border-t border-slate-300">
                <span>مبلغ قابل پرداخت:</span>
                <span className="font-mono text-teal-700">
                  {formatTomansStr(printInvoice.totalTomans)}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-4 border-t border-slate-200 print:hidden">
              <button
                type="button"
                onClick={() => setPrintInvoice(null)}
                className="px-4 py-2 rounded-xl bg-slate-200 text-slate-800 text-xs font-bold cursor-pointer"
              >
                بستن
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="px-4 py-2 rounded-xl bg-teal-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>چاپ / ذخیره PDF</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
