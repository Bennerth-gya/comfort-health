import Link from "next/link";
import {
  ArrowUpRight,
  BookOpenText,
  Package,
  PlusCircle,
  ShoppingBag,
  Tag,
} from "lucide-react";

const actions = [
  {
    href: "/inventory",
    title: "Inventory",
    description: "Browse products and keep stock in shape.",
    label: "Manage stock",
    icon: Package,
    tint: "bg-emerald-50 text-emerald-700 group-hover:bg-emerald-100",
  },
  {
    href: "/add-products",
    title: "Add a product",
    description: "Bring a new medicine or essential online.",
    label: "Create listing",
    icon: PlusCircle,
    tint: "bg-sky-50 text-sky-700 group-hover:bg-sky-100",
  },
  {
    href: "/admin/orders",
    title: "Orders",
    description: "Review orders and keep deliveries moving.",
    label: "View orders",
    icon: ShoppingBag,
    tint: "bg-violet-50 text-violet-700 group-hover:bg-violet-100",
  },
  {
    href: "/admin/bundles",
    title: "Bundles",
    description: "Build thoughtful collections for customers.",
    label: "Manage bundles",
    icon: Tag,
    tint: "bg-amber-50 text-amber-700 group-hover:bg-amber-100",
  },
  {
    href: "/admin/health",
    title: "Health articles",
    description: "Publish clear, helpful health education.",
    label: "Open Health Hub",
    icon: BookOpenText,
    tint: "bg-rose-50 text-rose-700 group-hover:bg-rose-100",
  },
];

export default function DashboardQuickActions() {
  return (
    <section className="mb-8">
      <div className="mb-4 flex items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-[#17291d]">Your shortcuts</h2>
          <p className="mt-1 text-xs text-[#89968b]">Jump straight into your day-to-day tools</p>
        </div>
        <span className="hidden text-[11px] font-medium text-[#9aa59c] sm:inline">Quick access</span>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-5">
        {actions.map((action, index) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.href}
              href={action.href}
              className="dashboard-enter dashboard-action group relative flex min-h-[174px] flex-col overflow-hidden rounded-[20px] border border-[#e4ece5] bg-white p-4 shadow-[0_8px_25px_-22px_rgba(15,45,27,0.5)] transition duration-300 hover:-translate-y-1 hover:border-emerald-200 hover:shadow-[0_18px_35px_-24px_rgba(15,75,40,0.34)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500 focus-visible:ring-offset-2"
              style={{ animationDelay: `${index * 60}ms` }}
            >
              <span className={`mb-4 flex h-10 w-10 items-center justify-center rounded-[14px] transition duration-300 group-hover:rotate-[-5deg] group-hover:scale-110 ${action.tint}`}>
                <Icon className="h-[18px] w-[18px]" />
              </span>
              <span className="text-sm font-bold text-[#22372a]">{action.title}</span>
              <span className="mt-1 text-[11px] leading-[1.55] text-[#829086]">{action.description}</span>
              <span className="mt-auto flex items-center justify-between pt-4 text-[10px] font-bold uppercase tracking-[0.1em] text-emerald-800/75">
                {action.label}
                <ArrowUpRight className="h-3.5 w-3.5 transition duration-300 group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
              </span>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
