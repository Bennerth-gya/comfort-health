import AdminShell from "@/components/AdminShell";
import DashboardQuickActions from "@/components/DashboardQuickActions";
import { requireAdminUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
    Activity,
    ArrowDownRight,
    ArrowUpRight,
    Boxes,
    CircleAlert,
    PackageCheck,
    Sparkles,
    Wallet,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
    const user = await requireAdminUser();
    const userId = user.id;

    const [totalProducts, recent, lowStockProducts, lowStockRows, valueRows] = await Promise.all([
        prisma.product.count({ where: { userId } }),
        prisma.product.findMany({
            where: { userId },
            orderBy: { createAt: "desc" },
            take: 5,
        }),
        prisma.product.findMany({
            where: {
                userId,
                lowStock: { not: null },
                quantity: { gt: 0 },
            },
            orderBy: { quantity: "asc" },
            take: 5,
            select: { id: true, name: true, quantity: true, lowStock: true },
        }),
        prisma.$queryRaw<Array<{ count: number }>>`
            SELECT COUNT(*)::int AS count
            FROM "product"
            WHERE "userId" = ${userId}
              AND "lowStock" IS NOT NULL
              AND "quantity" > 0
              AND "quantity" <= "lowStock"
        `,
        prisma.$queryRaw<Array<{ value: string | null }>>`
            SELECT COALESCE(SUM("price" * "quantity"), 0)::text AS value
            FROM "product"
            WHERE "userId" = ${userId}
        `,
    ]);

    const lowStock = lowStockRows[0]?.count ?? 0;
    const totalValue = Number(valueRows[0]?.value ?? 0);
    const stockHealth = totalProducts > 0
        ? Math.round(((totalProducts - lowStock) / totalProducts) * 100)
        : 100;
    const lowStockShare = totalProducts > 0
        ? Math.min(100, Math.round((lowStock / totalProducts) * 100))
        : 0;

    const formatCurrency = (amount: number) => new Intl.NumberFormat("en-GH", {
        style: "currency",
        currency: "GHS",
        maximumFractionDigits: 0,
    }).format(amount);

    const formattedValue = formatCurrency(totalValue);
    const displayName = user.name?.trim().split(" ")[0] || "there";

    return (
        <AdminShell>
            <main className="ml-64 min-h-screen overflow-hidden bg-[#f5f8f5] px-5 py-7 text-[#14231a] sm:px-8 sm:py-9 xl:px-11">
                <div className="dashboard-enter mx-auto max-w-[1500px]">
                    <header className="mb-8 flex flex-wrap items-end justify-between gap-4">
                        <div>
                            <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.18em] text-emerald-700">
                                <span className="h-2 w-2 rounded-full bg-emerald-500 shadow-[0_0_0_4px_rgba(16,185,129,0.12)]" />
                                Your workspace
                            </div>
                            <h1 className="text-3xl font-bold tracking-tight text-[#10271a] sm:text-[34px]">
                                Good to see you, {displayName}
                            </h1>
                            <p className="mt-2 text-sm text-[#64756a] sm:text-[15px]">
                                Here’s what’s happening with your pharmacy today.
                            </p>
                        </div>
                        <div className="hidden items-center gap-2 rounded-full border border-emerald-100 bg-white/80 px-4 py-2 text-xs font-medium text-[#52705e] shadow-sm sm:flex">
                            <Activity className="h-4 w-4 text-emerald-600" />
                            Inventory overview
                        </div>
                    </header>

                    <section className="dashboard-enter dashboard-enter-1 relative mb-7 overflow-hidden rounded-[28px] bg-[linear-gradient(112deg,#0c2417_0%,#123c25_56%,#17633a_100%)] px-6 py-7 text-white shadow-[0_24px_55px_-35px_rgba(8,42,22,0.7)] sm:px-9 sm:py-9">
                        <div aria-hidden="true" className="dashboard-orb absolute -right-16 -top-24 h-64 w-64 rounded-full bg-emerald-300/15 blur-2xl" />
                        <div aria-hidden="true" className="absolute -bottom-28 right-[22%] h-52 w-52 rounded-full border border-white/[0.08]" />
                        <div aria-hidden="true" className="absolute -bottom-16 right-[18%] h-36 w-36 rounded-full border border-white/[0.08]" />
                        <div className="relative z-10 flex flex-col justify-between gap-7 md:flex-row md:items-center">
                            <div className="max-w-2xl">
                                <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/[0.08] px-3 py-1.5 text-[11px] font-semibold tracking-wide text-emerald-100">
                                    <Sparkles className="h-3.5 w-3.5" />
                                    A healthier way to manage your store
                                </span>
                                <h2 className="mt-4 text-2xl font-bold leading-tight tracking-tight sm:text-[30px]">
                                    Every detail, in good hands.
                                </h2>
                                <p className="mt-2 max-w-xl text-sm leading-6 text-emerald-50/75">
                                    Keep an eye on your inventory, stay ahead of low stock, and get to the tools you use most.
                                </p>
                            </div>
                            <div className="flex w-full max-w-sm items-center gap-4 rounded-2xl border border-white/10 bg-white/[0.08] p-4 backdrop-blur-sm md:w-auto">
                                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-300/15 text-emerald-200">
                                    <PackageCheck className="h-6 w-6" />
                                </div>
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center justify-between gap-3 text-xs text-emerald-50/70">
                                        <span>Stock health</span>
                                        <span className="font-bold text-white">{stockHealth}%</span>
                                    </div>
                                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-black/20">
                                        <div className="dashboard-progress-fill h-full rounded-full bg-gradient-to-r from-emerald-300 to-lime-200" style={{ width: `${stockHealth}%` }} />
                                    </div>
                                    <p className="mt-2 text-[11px] text-emerald-50/60">
                                        {lowStock === 0 ? "Everything is looking healthy" : `${lowStock} product${lowStock === 1 ? " needs" : "s need"} a restock`}
                                    </p>
                                </div>
                            </div>
                        </div>
                    </section>

                    <section aria-label="Inventory metrics" className="mb-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        <article className="dashboard-enter dashboard-enter-2 dashboard-card group relative overflow-hidden rounded-[22px] border border-[#e4ece5] bg-white p-5 shadow-[0_8px_25px_-20px_rgba(15,45,27,0.4)] sm:p-6">
                            <div className="absolute right-0 top-0 h-28 w-28 rounded-full bg-emerald-50 blur-2xl transition-transform duration-500 group-hover:scale-150" />
                            <div className="relative flex items-start justify-between gap-3">
                                <div>
                                    <p className="text-sm font-medium text-[#6a7a6e]">Products in your store</p>
                                    <p className="mt-3 text-4xl font-bold tracking-tight text-[#10271a]">{totalProducts.toLocaleString()}</p>
                                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#8b998e]">
                                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-emerald-50 text-emerald-700"><ArrowUpRight className="h-3 w-3" /></span>
                                        Active inventory
                                    </p>
                                </div>
                                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700 transition duration-300 group-hover:-rotate-6 group-hover:scale-110">
                                    <Boxes className="h-5 w-5" />
                                </span>
                            </div>
                        </article>

                        <article className="dashboard-enter dashboard-enter-3 dashboard-card group relative overflow-hidden rounded-[22px] border border-[#e4ece5] bg-white p-5 shadow-[0_8px_25px_-20px_rgba(15,45,27,0.4)] sm:p-6">
                            <div className="absolute right-0 top-0 h-28 w-28 rounded-full bg-sky-50 blur-2xl transition-transform duration-500 group-hover:scale-150" />
                            <div className="relative flex items-start justify-between gap-3">
                                <div>
                                    <p className="text-sm font-medium text-[#6a7a6e]">Inventory value</p>
                                    <p className="mt-3 text-4xl font-bold tracking-tight text-[#10271a]">{formattedValue}</p>
                                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#8b998e]">
                                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-sky-50 text-sky-700"><Wallet className="h-3 w-3" /></span>
                                        Current stock at listed prices
                                    </p>
                                </div>
                                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-sky-50 text-sky-700 transition duration-300 group-hover:-rotate-6 group-hover:scale-110">
                                    <Wallet className="h-5 w-5" />
                                </span>
                            </div>
                        </article>

                        <article className="dashboard-enter dashboard-enter-4 dashboard-card group relative overflow-hidden rounded-[22px] border border-[#e4ece5] bg-white p-5 shadow-[0_8px_25px_-20px_rgba(15,45,27,0.4)] sm:col-span-2 sm:p-6 xl:col-span-1">
                            <div className="absolute right-0 top-0 h-28 w-28 rounded-full bg-amber-50 blur-2xl transition-transform duration-500 group-hover:scale-150" />
                            <div className="relative flex items-start justify-between gap-3">
                                <div>
                                    <p className="text-sm font-medium text-[#6a7a6e]">Needs attention</p>
                                    <p className="mt-3 text-4xl font-bold tracking-tight text-[#10271a]">{lowStock}</p>
                                    <p className="mt-2 flex items-center gap-1.5 text-xs text-[#8b998e]">
                                        <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-amber-50 text-amber-700"><ArrowDownRight className="h-3 w-3" /></span>
                                        Low-stock products
                                    </p>
                                </div>
                                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-50 text-amber-700 transition duration-300 group-hover:-rotate-6 group-hover:scale-110">
                                    <CircleAlert className="h-5 w-5" />
                                </span>
                            </div>
                        </article>
                    </section>

                    <DashboardQuickActions />

                    <section className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
                        <article className="dashboard-enter dashboard-enter-3 rounded-[24px] border border-[#e4ece5] bg-white p-5 shadow-[0_8px_25px_-20px_rgba(15,45,27,0.4)] sm:p-6">
                            <div className="mb-5 flex items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-base font-bold text-[#17291d]">Recently added</h2>
                                    <p className="mt-1 text-xs text-[#89968b]">The latest products in your inventory</p>
                                </div>
                                <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-[11px] font-semibold text-emerald-800">{recent.length} latest</span>
                            </div>
                            {recent.length > 0 ? (
                                <div className="divide-y divide-[#f0f3ef]">
                                    {recent.map((product, index) => (
                                        <div key={product.id} className="dashboard-row flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0" style={{ animationDelay: `${index * 65}ms` }}>
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#f2f7f2] text-xs font-bold text-emerald-800">{String(index + 1).padStart(2, "0")}</span>
                                                <span className="truncate text-sm font-semibold text-[#33463a]">{product.name}</span>
                                            </div>
                                            <span className="shrink-0 text-sm font-semibold tabular-nums text-[#283d30]">{formatCurrency(Number(product.price))}</span>
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <div className="rounded-2xl border border-dashed border-[#dce8de] bg-[#f8fbf8] px-5 py-8 text-center">
                                    <Boxes className="mx-auto h-7 w-7 text-emerald-600" />
                                    <p className="mt-3 text-sm font-semibold text-[#354a3a]">Your inventory is ready to grow</p>
                                    <p className="mt-1 text-xs text-[#89968b]">New products will appear here.</p>
                                </div>
                            )}
                        </article>

                        <article className="dashboard-enter dashboard-enter-4 rounded-[24px] border border-[#e4ece5] bg-white p-5 shadow-[0_8px_25px_-20px_rgba(15,45,27,0.4)] sm:p-6">
                            <div className="mb-5 flex items-center justify-between gap-3">
                                <div>
                                    <h2 className="text-base font-bold text-[#17291d]">Stock watch</h2>
                                    <p className="mt-1 text-xs text-[#89968b]">Products close to their reorder point</p>
                                </div>
                                <span className={`rounded-full px-3 py-1.5 text-[11px] font-semibold ${lowStock > 0 ? "bg-amber-50 text-amber-800" : "bg-emerald-50 text-emerald-800"}`}>
                                    {lowStock > 0 ? `${lowStock} to review` : "All clear"}
                                </span>
                            </div>
                            {lowStock > 0 ? (
                                <div className="space-y-3">
                                    {lowStockProducts
                                        .filter((product) => product.lowStock !== null && product.quantity <= product.lowStock)
                                        .map((product, index) => {
                                            const fill = product.lowStock ? Math.max(8, Math.min(100, Math.round((product.quantity / product.lowStock) * 100))) : 0;
                                            return (
                                                <div key={product.id} className="rounded-2xl bg-[#fbfcf8] p-3.5 transition-colors hover:bg-[#f7faf5]">
                                                    <div className="mb-2 flex items-center justify-between gap-3">
                                                        <span className="truncate text-sm font-semibold text-[#344539]">{product.name}</span>
                                                        <span className="shrink-0 text-xs font-bold tabular-nums text-amber-800">{product.quantity} left</span>
                                                    </div>
                                                    <div className="h-1.5 overflow-hidden rounded-full bg-[#e8eee7]">
                                                        <div className="dashboard-progress-fill h-full rounded-full bg-gradient-to-r from-amber-400 to-orange-400" style={{ width: `${fill}%`, animationDelay: `${index * 100}ms` }} />
                                                    </div>
                                                    <p className="mt-1.5 text-[10px] text-[#96a196]">Restock level: {product.lowStock}</p>
                                                </div>
                                            );
                                        })}
                                </div>
                            ) : (
                                <div className="flex min-h-40 flex-col items-center justify-center rounded-2xl bg-[#f7fbf7] px-4 text-center">
                                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700"><PackageCheck className="h-5 w-5" /></span>
                                    <p className="mt-3 text-sm font-semibold text-[#354a3a]">Your shelves are looking good</p>
                                    <p className="mt-1 text-xs text-[#89968b]">No products are currently below their restock level.</p>
                                </div>
                            )}
                            <div className="mt-5 border-t border-[#edf1ed] pt-4">
                                <div className="mb-2 flex items-center justify-between text-xs">
                                    <span className="font-medium text-[#718074]">Healthy stock</span>
                                    <span className="font-bold text-emerald-800">{stockHealth}%</span>
                                </div>
                                <div className="h-2 overflow-hidden rounded-full bg-[#edf2ec]">
                                    <div className="dashboard-progress-fill h-full rounded-full bg-gradient-to-r from-emerald-500 to-lime-400" style={{ width: `${stockHealth}%` }} />
                                </div>
                                <p className="mt-2 text-[10px] text-[#97a198]">{lowStockShare}% of tracked products are at or below their restock level.</p>
                            </div>
                        </article>
                    </section>
                </div>
            </main>
        </AdminShell>
    );
}
