import Link from "next/link";
import { ArrowLeft, CheckCircle2, ShoppingBag } from "lucide-react";
import { prisma } from "@/lib/prisma";
import AnimatedReceiptPrinter from "@/components/AnimatedReceiptPrinter";

export const dynamic = "force-dynamic";

type OrderSuccessPageProps = {
  searchParams: Promise<{
    reference?: string | string[];
  }>;
};

function firstParam(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function OrderSuccessPage({ searchParams }: OrderSuccessPageProps) {
  const query = await searchParams;
  const reference = firstParam(query.reference);

  const order = reference
    ? await prisma.order.findUnique({
        where: { reference },
        include: { items: true },
      })
    : null;

  return (
    <div className="min-h-screen bg-[#f8faf8] px-4 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-5xl rounded-4xl border border-gray-200 bg-white px-6 py-10 shadow-sm sm:px-10">
        <div className="flex flex-col gap-4 text-center">
          <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CheckCircle2 className="h-10 w-10" />
          </div>
          <h1 className="text-3xl font-semibold text-slate-950">
            {order ? "Order placed successfully!" : "Order not found"}
          </h1>
          <p className="mx-auto max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
            {order
              ? "Thank you for your purchase. Your order has been recorded and our team will contact you shortly to confirm delivery."
              : "We could not find the order details for that reference. Please check your reference or contact support."}
          </p>
        </div>

        {order ? (
          <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_320px] items-start">
            <AnimatedReceiptPrinter
              orderRef={order.id.slice(-6).toUpperCase()}
              items={order.items.map((item) => ({
                id: item.id,
                name: item.name,
                quantity: item.quantity,
                unitPrice: Number(item.unitPrice),
                lineTotal: Number(item.lineTotal),
              }))}
              total={Number(order.amount)}
              customerName={order.customerName ?? order.email}
              customerPhone={order.customerPhone ?? undefined}
              customerAddress={order.customerAddress ?? undefined}
              paymentMethod={
                order.paymentMethod === "PAY_ON_DELIVERY"
                  ? "Pay on Delivery"
                  : order.paymentMethod
              }
              printedAt={order.createdAt.toISOString()}
              startDelayMs={250}
            />

            <div className="space-y-4">
              <div className="rounded-[28px] border border-gray-200 bg-slate-50 p-6">
                <p className="text-sm font-semibold text-slate-800">Order reference</p>
                <p className="mt-2 break-all text-base font-medium text-slate-900">
                  {order.reference}
                </p>
                <p className="mt-3 text-sm text-slate-600">
                  Payment method:{" "}
                  {order.paymentMethod === "PAY_ON_DELIVERY"
                    ? "Pay on Delivery"
                    : order.paymentMethod}
                </p>
              </div>

              <div className="rounded-[28px] border border-gray-200 bg-slate-50 p-6">
                <div className="flex items-center gap-3 text-slate-900">
                  <ShoppingBag className="h-5 w-5 text-emerald-700" />
                  <span className="text-sm font-semibold">Total Amount</span>
                </div>
                <p className="mt-3 text-3xl font-semibold text-slate-950">
                  GHS {Number(order.amount).toFixed(2)}
                </p>
                <p className="mt-3 text-sm text-slate-600 leading-relaxed">
                  Customer: {order.customerName ?? order.email}
                  <br />
                  Phone: {order.customerPhone ?? "Not provided"}
                  {order.customerAddress ? (
                    <>
                      <br />
                      Address: {order.customerAddress}
                    </>
                  ) : null}
                </p>
              </div>
            </div>
          </div>
        ) : null}

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-3xl border border-slate-200 bg-white px-6 py-3 text-sm font-semibold text-slate-900 transition hover:bg-slate-50"
          >
            <ArrowLeft className="mr-2 h-4 w-4" />
            Back to shop
          </Link>
          <Link
            href="/shop-page"
            className="inline-flex items-center justify-center rounded-3xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-700"
          >
            Browse items
          </Link>
        </div>
      </div>
    </div>
  );
}
