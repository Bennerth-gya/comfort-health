"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Check,
  Copy,
  MapPin,
  Printer,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";

export interface ReceiptItem {
  id: string;
  name: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface AnimatedReceiptPrinterProps {
  orderRef: string;
  items: ReceiptItem[];
  total: number;
  customerName?: string;
  customerPhone?: string;
  customerAddress?: string;
  paymentMethod?: string;
  printedAt?: string | Date;
  startDelayMs?: number;
}

type PrintStage = "warming" | "header" | "items" | "totals" | "done";

function formatCurrency(amount: number) {
  return `GHS ${amount.toFixed(2)}`;
}

function formatReceiptDate(value?: string | Date) {
  const date = value ? new Date(value) : new Date();
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-GH", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function buildBarcodePattern(seed: string): number[] {
  const base = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 1, 2, 2, 1, 3, 1, 2];
  return base.map((width, idx) => {
    const code = seed.charCodeAt(idx % Math.max(seed.length, 1)) || 0;
    return ((width + code + idx) % 3) + 1;
  });
}

export default function AnimatedReceiptPrinter({
  orderRef,
  items,
  total,
  customerName,
  customerPhone,
  customerAddress,
  paymentMethod = "Pay on Delivery",
  printedAt,
  startDelayMs = 250,
}: AnimatedReceiptPrinterProps) {
  const [stage, setStage] = useState<PrintStage>("warming");
  const [printedCount, setPrintedCount] = useState(0);
  const [runKey, setRunKey] = useState(0);
  const [clientTimestamp, setClientTimestamp] = useState("");
  const [copiedRef, setCopiedRef] = useState(false);

  const itemIntervalMs = useMemo(() => {
    const count = Math.max(items.length, 1);
    return Math.max(190, Math.min(340, Math.floor(2100 / count)));
  }, [items.length]);

  const timestampLabel = useMemo(
    () => (printedAt ? formatReceiptDate(printedAt) : clientTimestamp),
    [printedAt, clientTimestamp],
  );

  const barcodeWidths = useMemo(() => buildBarcodePattern(orderRef), [orderRef]);

  useEffect(() => {
    const prefersReducedMotion =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const timers: Array<ReturnType<typeof setTimeout>> = [];

    if (!printedAt) {
      timers.push(setTimeout(() => setClientTimestamp(formatReceiptDate()), 0));
    }

    if (prefersReducedMotion) {
      timers.push(
        setTimeout(() => {
          setPrintedCount(items.length);
          setStage("done");
        }, 0),
      );
      return () => {
        timers.forEach(clearTimeout);
      };
    }

    const headerDelay = startDelayMs;
    timers.push(setTimeout(() => setStage("header"), headerDelay));

    const itemsStartDelay = headerDelay + 340;
    timers.push(setTimeout(() => setStage("items"), itemsStartDelay));

    items.forEach((_, index) => {
      timers.push(
        setTimeout(() => {
          setPrintedCount(index + 1);
        }, itemsStartDelay + (index + 1) * itemIntervalMs),
      );
    });

    const afterItemsDelay = itemsStartDelay + Math.max(items.length, 1) * itemIntervalMs + 220;
    timers.push(setTimeout(() => setStage("totals"), afterItemsDelay));
    timers.push(setTimeout(() => setStage("done"), afterItemsDelay + 420));

    return () => {
      timers.forEach(clearTimeout);
    };
  }, [items, itemIntervalMs, printedAt, startDelayMs, runKey]);

  const handleReplay = useCallback(() => {
    setStage("warming");
    setPrintedCount(0);
    setRunKey((prev) => prev + 1);
  }, []);

  const handleCopyRef = useCallback(async () => {
    if (typeof navigator === "undefined" || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(orderRef);
      setCopiedRef(true);
      setTimeout(() => setCopiedRef(false), 1800);
    } catch {
      // Ignore clipboard permission errors silently
    }
  }, [orderRef]);

  const isPrinting = stage !== "done";
  const showPaper = stage !== "warming";
  const showItemsSection = stage === "items" || stage === "totals" || stage === "done";
  const showTotals = stage === "totals" || stage === "done";
  const showFooter = stage === "done";

  const itemsSubtotal = useMemo(() => {
    if (items.length === 0) return total;
    return items.reduce((sum, item) => sum + item.lineTotal, 0);
  }, [items, total]);

  const totalUnits = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const progressPercent = useMemo(() => {
    if (stage === "warming") return 8;
    if (stage === "header") return 22;
    if (stage === "items") {
      const ratio = items.length > 0 ? printedCount / items.length : 1;
      return Math.round(28 + ratio * 50);
    }
    if (stage === "totals") return 90;
    return 100;
  }, [stage, items.length, printedCount]);

  return (
    <section aria-label="Order receipt" className="mx-auto w-full max-w-[620px]">
      {/* Sleek Thermal POS Printer Chassis */}
      <div className={`relative z-10 overflow-hidden rounded-[26px] border border-emerald-900/80 bg-[radial-gradient(ellipse_at_top_right,rgba(74,222,128,0.16),transparent_42%),linear-gradient(155deg,#173c29_0%,#10281c_48%,#09170f_100%)] p-4 shadow-[0_24px_55px_-24px_rgba(8,35,19,0.75),inset_0_1px_0_rgba(255,255,255,0.14)] sm:p-5 ${isPrinting ? "receipt-printer-hum" : ""}`}>
        {/* Subtle brushed-metal top sheen */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-emerald-300/35 to-transparent"
        />

        {/* Top printer deck: identity, LED status & controls */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-emerald-300/25 bg-gradient-to-br from-emerald-300/20 to-emerald-950/40 text-emerald-300 shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]">
              <Printer className="h-[18px] w-[18px]" />
              <span
                aria-hidden="true"
                className={`absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#13261b] ${
                  isPrinting
                    ? "bg-amber-400 shadow-[0_0_8px_rgba(251,191,36,0.9)] animate-pulse"
                    : "bg-[#4ade80] shadow-[0_0_8px_rgba(74,222,128,0.85)]"
                }`}
              />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-[12px] font-bold uppercase tracking-[0.12em] text-white">
                  Your order receipt
                </p>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-wide ${
                    isPrinting
                      ? "bg-amber-400/15 text-amber-200 border border-amber-400/25"
                      : "bg-emerald-400/15 text-[#86efac] border border-emerald-400/25"
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isPrinting ? "bg-amber-400 animate-ping" : "bg-[#4ade80]"
                    }`}
                  />
                  {isPrinting ? "Printing..." : "Ready"}
                </span>
              </div>

              <div className="mt-1 flex items-center gap-2 text-[11px] text-emerald-100/70">
                <span className="font-mono">#{orderRef}</span>
                <span aria-hidden="true" className="text-white/25">
                  •
                </span>
                <span>
                  {items.length} {items.length === 1 ? "item" : "items"}
                  {totalUnits > items.length ? ` (${totalUnits} units)` : ""}
                </span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={handleCopyRef}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[11px] font-semibold text-white/90 transition hover:border-white/25 hover:bg-white/[0.13] active:scale-95"
              aria-label="Copy order reference"
            >
              {copiedRef ? (
                <>
                  <Check className="h-3 w-3 text-[#4ade80]" />
                  <span className="text-[#86efac]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" />
                  <span className="hidden sm:inline">Copy</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleReplay}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-white/15 bg-white/[0.07] px-3 py-1.5 text-[11px] font-semibold text-white/90 transition hover:border-white/25 hover:bg-white/[0.13] active:scale-95"
              aria-label="Replay receipt printing animation"
            >
              <RotateCcw className="h-3 w-3" />
              Replay
            </button>
          </div>
        </div>

        {/* Thermal printer vent & micro progress track */}
        <div className="mt-3 flex items-center justify-between gap-3">
          <div className="h-1 flex-1 overflow-hidden rounded-full bg-black/40">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#16a34a] via-[#4ade80] to-[#86efac] transition-all duration-300 ease-out"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
          <span className="font-mono text-[10px] tabular-nums text-[#86efac]/70">
            {progressPercent}%
          </span>
        </div>

        {/* Recessed thermal paper exit slot */}
        <div className="relative mt-3 h-4 overflow-hidden rounded-full border border-white/10 bg-[#030805] shadow-[inset_0_3px_8px_rgba(0,0,0,0.95)]">
          {/* Metallic inner slot rim */}
          <div
            aria-hidden="true"
            className="absolute inset-x-3 bottom-0 h-px bg-gradient-to-r from-transparent via-emerald-200/20 to-transparent"
          />
          {isPrinting && (
            <div
              aria-hidden="true"
              className="receipt-head-scan absolute inset-y-0.5 w-20 rounded-full bg-gradient-to-r from-transparent via-[#4ade80]/80 to-transparent blur-[1.5px]"
            />
          )}
        </div>
      </div>

      {/* Emerging Thermal Receipt Paper */}
      <div className="receipt-output relative -mt-2.5 overflow-hidden px-2 pb-5 sm:px-5">
        {/* Realistic shadow cast onto the paper from the printer exit lip */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative z-20 h-4 bg-gradient-to-b from-[#06110b]/30 via-[#06110b]/10 to-transparent"
        />

        {showPaper && (
          <div
            key={runKey}
            className="receipt-paper receipt-paper-emerge relative mx-auto -mt-4 max-w-[500px] border-x border-[#e9e9de] bg-[linear-gradient(180deg,#fffefa_0%,#ffffff_24%,#fffefa_100%)] text-[#14221a] shadow-[0_24px_55px_-24px_rgba(15,35,24,0.34),0_5px_16px_-8px_rgba(15,35,24,0.12)]"
          >
            {/* Soft top thermal-slot shadow inside paper */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 h-8 bg-gradient-to-b from-[#0f2318]/10 to-transparent"
            />

            {/* Store Masthead & Stamp */}
            <div className="relative px-5 pb-5 pt-7 text-center sm:px-7">
              <div className="mx-auto inline-flex items-center gap-1.5 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[9px] font-bold uppercase tracking-[0.16em] text-emerald-800 shadow-sm shadow-emerald-900/[0.04]">
                <ShieldCheck className="h-3.5 w-3.5" />
                Verified Pharmacy Order
              </div>

              <h2 className="mt-3 text-[19px] font-extrabold tracking-[0.16em] text-[#10271a]">
                COMFORT HEALTH
              </h2>
              <p className="mt-1 text-[11px] font-medium tracking-wide text-[#66766c]">
                Your care, delivered with care
              </p>

              {/* Metadata Ticket Card */}
              <div className="mt-5 space-y-2 rounded-2xl border border-[#e8e9df] bg-[#f8f9f4] p-3.5 text-left text-[11px] shadow-[inset_0_1px_0_rgba(255,255,255,0.9)] sm:p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#738077]">
                    Order Ref
                  </span>
                  <span className="rounded-md bg-white px-2 py-1 font-mono font-bold text-[#10271a] shadow-sm shadow-black/[0.04]">
                    #{orderRef}
                  </span>
                </div>
                {timestampLabel ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#738077]">
                      Date
                    </span>
                    <span className="text-right font-mono text-[10px] text-[#34463a]">{timestampLabel}</span>
                  </div>
                ) : null}
                {customerName ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#738077]">
                      Customer
                    </span>
                    <span className="max-w-[62%] truncate text-right font-semibold text-[#0f2318]">
                      {customerName}
                    </span>
                  </div>
                ) : null}
                {customerPhone ? (
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[9px] font-semibold uppercase tracking-[0.14em] text-[#738077]">
                      Phone
                    </span>
                    <span className="font-mono text-[#1f2e25]">{customerPhone}</span>
                  </div>
                ) : null}
                <div className="flex items-center justify-between gap-2 border-t border-dashed border-[#dcd6c8] pt-1.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-[#6b7870]">
                    Payment
                  </span>
                  <span className="inline-flex items-center rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[10px] font-bold text-emerald-800">
                    {paymentMethod}
                  </span>
                </div>
              </div>
            </div>

            {/* Purchased Items Section — prints row by row downward */}
            {showItemsSection && (
              <div className="receipt-feed">
              <div className="px-5 pb-2 sm:px-7">
                <div className="flex items-center justify-between border-y border-dashed border-[#d6d0c2] py-2 font-mono text-[10px] font-bold uppercase tracking-[0.12em] text-[#6b7870]">
                  <span>Items Purchased</span>
                  <span>Amount</span>
                </div>

                <div className="divide-y divide-dotted divide-[#dfd9cb]">
                  {items.length > 0 ? (
                    items.slice(0, printedCount).map((item, idx) => (
                      <div
                        key={item.id}
                        className="receipt-line-print flex items-start justify-between gap-3 rounded-xl px-1 py-3.5"
                      >
                        <div className="flex items-start gap-2.5 min-w-0 flex-1">
                          <span className="mt-0.5 inline-flex h-6 min-w-[28px] shrink-0 items-center justify-center rounded-lg border border-emerald-100 bg-emerald-50 px-1.5 font-mono text-[10px] font-bold text-emerald-800 tabular-nums">
                            {item.quantity}&times;
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="break-words text-[13px] font-semibold leading-snug text-[#10271a]">
                              {item.name}
                            </p>
                            <p className="mt-0.5 font-mono text-[10.5px] text-[#6b7870] tabular-nums">
                              #{String(idx + 1).padStart(2, "0")} &bull;{" "}
                              {formatCurrency(item.unitPrice)} each
                            </p>
                          </div>
                        </div>

                        <p className="shrink-0 pt-0.5 text-right font-mono text-[12px] font-bold text-[#10271a] tabular-nums sm:text-[13px]">
                          {formatCurrency(item.lineTotal)}
                        </p>
                      </div>
                    ))
                  ) : (
                    <div className="receipt-line-print flex items-center justify-between gap-3 py-3">
                      <p className="text-[13px] font-semibold text-[#0f2318]">
                        Order items
                      </p>
                      <p className="font-mono text-[13px] font-bold text-[#0f2318] tabular-nums">
                        {formatCurrency(total)}
                      </p>
                    </div>
                  )}
                </div>
              </div>
              </div>
            )}

            {/* Totals & Order Total Highlight */}
            {showTotals && (
              <div className="receipt-feed receipt-feed-slow">
              <div>
              <div className="receipt-line-print px-5 pb-5 pt-1 sm:px-7">
                {/* Perforated divider */}
                <div className="relative my-2 flex items-center">
                  <div className="h-3 w-1.5 -ml-5 rounded-r-full bg-[#e4dfd2]" />
                  <div className="flex-1 border-t-2 border-dashed border-[#d6d0c2]" />
                  <div className="h-3 w-1.5 -mr-5 rounded-l-full bg-[#e4dfd2]" />
                </div>

                <div className="space-y-1.5 pt-1 font-mono text-[11.5px]">
                  <div className="flex items-center justify-between text-[#56665c] tabular-nums">
                    <span>Subtotal</span>
                    <span className="font-semibold text-[#0f2318]">
                      {formatCurrency(itemsSubtotal)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between text-[#56665c]">
                    <span>Delivery Fee</span>
                    <span className="inline-flex items-center rounded-full bg-[#dcfce7] px-2 py-0.5 text-[10px] font-bold text-[#15803d]">
                      FREE
                    </span>
                  </div>
                </div>

                {/* Highlighted Total Order Box */}
                <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-[linear-gradient(115deg,#effaf1_0%,#e4f5e9_100%)] px-4 py-4 shadow-[0_8px_20px_-14px_rgba(21,128,61,0.35)]">
                  <div>
                    <p className="font-mono text-[9px] font-bold uppercase tracking-[0.16em] text-[#166534]">
                      Total Order
                    </p>
                    <p className="text-[11px] text-[#15803d]/80">
                      {paymentMethod}
                    </p>
                  </div>
                  <p className="font-mono text-[20px] font-extrabold tracking-tight text-[#116132] tabular-nums sm:text-[22px]">
                    {formatCurrency(total)}
                  </p>
                </div>
              </div>
              </div>
              </div>
            )}

            {/* Receipt Footer, Delivery Address, Stamp & Barcode */}
            {showFooter && (
              <div className="receipt-feed receipt-feed-slow">
              <div>
              <div className="receipt-line-print px-5 pb-6 pt-1 text-center">
                {customerAddress ? (
                  <div className="mb-3.5 flex items-start justify-center gap-1.5 rounded-lg border border-[#e7e2d6] bg-[#f7f4eb]/80 px-3 py-2 text-left text-[11px] text-[#56665c]">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#15803d]" />
                    <span className="leading-snug">
                      Delivering to{" "}
                      <strong className="font-semibold text-[#0f2318]">
                        {customerAddress}
                      </strong>
                    </span>
                  </div>
                ) : null}

                <div className="mb-3 flex justify-center">
                  <span className="receipt-stamp-pop inline-block rounded-md border-2 border-[#15803d]/45 px-3 py-0.5 font-mono text-[10px] font-extrabold uppercase tracking-[0.2em] text-[#15803d]/80">
                    Order Confirmed
                  </span>
                </div>

                {/* Crisp vector thermal barcode */}
                <div
                  aria-hidden="true"
                  className="mx-auto flex h-8 w-48 items-stretch justify-center gap-[2px] opacity-85"
                >
                  {barcodeWidths.map((width, idx) => (
                    <span
                      key={idx}
                      className="rounded-[0.5px] bg-[#0f2318]"
                      style={{ width: `${width}px` }}
                    />
                  ))}
                </div>
                <p className="mt-1.5 font-mono text-[10px] tracking-[0.24em] text-[#6b7870]">
                  *{orderRef}*
                </p>
                <p className="mt-2 text-[11px] font-medium text-[#56665c]">
                  Thank you for choosing{" "}
                  <span className="font-bold text-[#0f2318]">Comfort Health</span>
                </p>
              </div>
              </div>
              </div>
            )}

            {/* Serrated thermal paper bottom tear edge */}
            <div aria-hidden="true" className="w-full overflow-hidden leading-none">
              <svg
                viewBox="0 0 240 10"
                preserveAspectRatio="none"
                className="block h-2.5 w-full drop-shadow-[0_3px_3px_rgba(15,35,24,0.08)]"
              >
                <path
                  d="M0,0 L240,0 L240,2 L234,9 L228,2 L222,9 L216,2 L210,9 L204,2 L198,9 L192,2 L186,9 L180,2 L174,9 L168,2 L162,9 L156,2 L150,9 L144,2 L138,9 L132,2 L126,9 L120,2 L114,9 L108,2 L102,9 L96,2 L90,9 L84,2 L78,9 L72,2 L66,9 L60,2 L54,9 L48,2 L42,9 L36,2 L30,9 L24,2 L18,9 L12,2 L6,9 L0,2 Z"
                  fill="#fffcf4"
                />
              </svg>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
