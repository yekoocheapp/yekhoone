import React from "react";
import Link from "next/link";
import prisma from "@/lib/prisma";
import { formatPersianNumber } from "@/data/properties";
import { CheckCircle2, Clock, XCircle } from "lucide-react";

export const dynamic = "force-dynamic";

const PROVIDER_LABELS: Record<string, string> = {
  zarinpal: "زرین‌پال",
  zibal: "زیبال",
  sandbox: "شبیه‌ساز آزمایشی",
};

export default async function PaymentResultPage({
  searchParams,
}: {
  searchParams: Promise<{ tx?: string; error?: string }>;
}) {
  const { tx: txId, error } = await searchParams;

  const paymentTx = txId
    ? await prisma.paymentTransaction.findUnique({
        where: { id: txId },
        select: {
          id: true,
          provider: true,
          status: true,
          amountTomans: true,
          refId: true,
          cardPan: true,
          description: true,
          errorMessage: true,
          verifiedAt: true,
          invoice: {
            select: { invoiceNumber: true, buyerName: true },
          },
        },
      })
    : null;

  const isSuccess = paymentTx?.status === "verified";
  const isPending = paymentTx?.status === "initiated";

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4"
    >
      <div
        className={`max-w-md w-full rounded-3xl bg-slate-900 border p-6 space-y-5 shadow-2xl ${
          isSuccess
            ? "border-emerald-500/40"
            : isPending
            ? "border-amber-500/40"
            : "border-rose-500/40"
        }`}
      >
        <div className="text-center space-y-2">
          {isSuccess ? (
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
          ) : isPending ? (
            <Clock className="w-12 h-12 text-amber-400 mx-auto" />
          ) : (
            <XCircle className="w-12 h-12 text-rose-400 mx-auto" />
          )}
          <h1 className="text-base font-black text-white">
            {isSuccess
              ? "پرداخت با موفقیت تأیید شد"
              : isPending
              ? "تراکنش در حال انتظار است"
              : error === "not_found"
              ? "تراکنش یافت نشد"
              : "پرداخت ناموفق یا لغو شد"}
          </h1>
          <p className="text-xs text-slate-400">
            {isSuccess
              ? "سند درآمد به‌صورت خودکار در دفتر کل حسابداری یه‌خونه ثبت گردید."
              : paymentTx?.errorMessage || "در صورت کسر وجه، مبلغ ظرف ۷۲ ساعت توسط بانک عودت داده می‌شود."}
          </p>
        </div>

        {paymentTx && (
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
            <div className="flex justify-between">
              <span className="text-slate-400">مبلغ:</span>
              <strong className="text-white font-mono">
                {formatPersianNumber(Number(paymentTx.amountTomans))} تومان
              </strong>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-400">درگاه:</span>
              <span className="text-slate-200">
                {PROVIDER_LABELS[paymentTx.provider] || paymentTx.provider}
              </span>
            </div>
            {paymentTx.invoice && (
              <div className="flex justify-between">
                <span className="text-slate-400">شماره فاکتور:</span>
                <span className="font-mono text-amber-300">{paymentTx.invoice.invoiceNumber}</span>
              </div>
            )}
            {paymentTx.refId && (
              <div className="flex justify-between">
                <span className="text-slate-400">کد پیگیری بانکی:</span>
                <span className="font-mono text-emerald-300">{paymentTx.refId}</span>
              </div>
            )}
            {paymentTx.cardPan && (
              <div className="flex justify-between">
                <span className="text-slate-400">شماره کارت:</span>
                <span className="font-mono text-slate-300" dir="ltr">
                  {paymentTx.cardPan}
                </span>
              </div>
            )}
            {paymentTx.verifiedAt && (
              <div className="flex justify-between">
                <span className="text-slate-400">زمان تأیید:</span>
                <span className="font-mono text-slate-300">
                  {new Date(paymentTx.verifiedAt).toLocaleString("fa-IR")}
                </span>
              </div>
            )}
          </div>
        )}

        <div className="flex items-center justify-center gap-3 pt-1">
          <Link
            href="/profile?tab=finance"
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black"
          >
            بازگشت به پنل مالی
          </Link>
          <Link
            href="/"
            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold"
          >
            صفحه اصلی
          </Link>
        </div>
      </div>
    </main>
  );
}
