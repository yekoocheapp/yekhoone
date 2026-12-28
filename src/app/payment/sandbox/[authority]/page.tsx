import React from "react";
import Link from "next/link";
import prisma from "@/lib/prisma";
import { formatPersianNumber } from "@/data/properties";
import { CheckCircle2, ShieldAlert, XCircle } from "lucide-react";
import ModuleGate from "@/components/modules/ModuleGate";

export const dynamic = "force-dynamic";

export default async function SandboxCheckoutPage({
  params,
}: {
  params: Promise<{ authority: string }>;
}) {
  const { authority } = await params;

  const tx = await prisma.paymentTransaction.findUnique({
    where: { authority },
    include: {
      invoice: {
        select: { invoiceNumber: true, buyerName: true, status: true },
      },
    },
  });

  if (!tx || tx.provider !== "sandbox") {
    return (
      <main
        dir="rtl"
        className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4"
      >
        <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-rose-500/40 p-6 text-center space-y-4">
          <XCircle className="w-10 h-10 text-rose-400 mx-auto" />
          <h1 className="text-base font-black text-white">تراکنش آزمایشی یافت نشد</h1>
          <p className="text-xs text-slate-400">
            این لینک پرداخت نامعتبر است یا مربوط به درگاه شبیه‌ساز محلی نیست.
          </p>
          <Link
            href="/"
            className="inline-flex px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-white"
          >
            بازگشت به صفحه اصلی
          </Link>
        </div>
      </main>
    );
  }

  const alreadyDone = tx.status !== "initiated";

  return (
    <ModuleGate moduleId="payments">
      <main
        dir="rtl"
        className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-4"
      >
      <div className="max-w-md w-full rounded-3xl bg-slate-900 border border-amber-500/40 p-6 space-y-5 shadow-2xl">
        <div className="flex items-center gap-3 pb-4 border-b border-slate-800">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/15 border border-amber-500/40 flex items-center justify-center">
            <ShieldAlert className="w-5 h-5 text-amber-400" />
          </div>
          <div>
            <h1 className="text-sm font-black text-white">شبیه‌ساز درگاه پرداخت بانکی (Sandbox)</h1>
            <p className="text-[11px] text-amber-300">
              محیط تست داخلی یه‌خونه — هیچ مبلغ واقعی کسر نمی‌شود
            </p>
          </div>
        </div>

        <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2.5 text-xs">
          <div className="flex justify-between gap-2">
            <span className="text-slate-400">شرح پرداخت:</span>
            <span className="text-white font-bold text-left">{tx.description}</span>
          </div>
          {tx.invoice && (
            <>
              <div className="flex justify-between">
                <span className="text-slate-400">شماره فاکتور:</span>
                <span className="font-mono text-amber-300">{tx.invoice.invoiceNumber}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">خریدار:</span>
                <span className="text-slate-200">{tx.invoice.buyerName}</span>
              </div>
            </>
          )}
          <div className="flex justify-between pt-2 border-t border-slate-800">
            <span className="text-slate-400">مبلغ قابل پرداخت:</span>
            <strong className="text-base text-emerald-400 font-black">
              {formatPersianNumber(Number(tx.amountTomans))} تومان
            </strong>
          </div>
          <div className="flex justify-between text-[11px] text-slate-500">
            <span>معادل ریالی شاپرک:</span>
            <span className="font-mono">{formatPersianNumber(Number(tx.amountRials))} ریال</span>
          </div>
        </div>

        {alreadyDone ? (
          <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 text-center space-y-3">
            <p className="text-xs text-slate-300">
              این تراکنش قبلاً پردازش شده است (وضعیت:{" "}
              <strong className="text-amber-300">{tx.status}</strong>).
            </p>
            <Link
              href={`/payment/result?tx=${tx.id}`}
              className="inline-flex px-5 py-2.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold"
            >
              مشاهده رسید تراکنش
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-3">
            <Link
              href={`/api/payments/callback?authority=${encodeURIComponent(tx.authority || authority)}&status=OK`}
              className="py-3 px-4 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black flex items-center justify-center gap-1.5 transition-all"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>پرداخت موفق</span>
            </Link>
            <Link
              href={`/api/payments/callback?authority=${encodeURIComponent(tx.authority || authority)}&status=CANCEL`}
              className="py-3 px-4 rounded-2xl bg-rose-600/20 hover:bg-rose-600/30 border border-rose-500/40 text-rose-200 text-xs font-black flex items-center justify-center gap-1.5 transition-all"
            >
              <XCircle className="w-4 h-4" />
              <span>انصراف</span>
            </Link>
          </div>
        )}
      </div>
      </main>
    </ModuleGate>
  );
}
