import Link from "next/link";

const CARDS = [
  {
    title: "Dashboard-YoY (Act + FCT vs Bud)",
    description: "Full-year view: Actuals + Forecast vs Budget",
    meta: "Tab: Dashboard-YoY (Act + FCT vs Bud)",
    href: "/dashboards/yoy",
  },
  {
    title: "Dashboard - Month-on-Month",
    description: "Summarized monthly view — Presentation Group totals only",
    meta: "Tab: Dashboard-MoM",
    href: "/dashboards/mom",
  },
  {
    title: "Dashboard-YoY",
    description: "Year-on-Year comparison vs prior year",
    meta: "Tab: Dashboard-YoY",
    href: "/profit-loss",
  },
  {
    title: "Dashboard-YTD",
    description: "Year-to-Date Actuals vs Budget",
    meta: "Tab: Dashboard-YTD",
    href: "/dashboards/ytd",
  },
  {
    title: "Revenue Dashboard A+S",
    description: "Revenue breakdown by service line",
    meta: "Tab: Revenue Dashboard A+S",
    href: "/dashboards/revenue",
  },
];

const Page = () => {
  return (
    <div className="h-full overflow-auto p-6">
      <div className="mx-auto max-w-5xl">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CARDS.map((card) => (
            <Link
              key={card.title}
              href={card.href}
              className="block rounded-xl border border-border border-l-4 border-l-[#1d4ed8] bg-card p-5 shadow-xs transition-all hover:-translate-y-0.5 hover:border-l-apple-orange hover:shadow-md"
            >
              <p className="text-sm font-semibold text-[#1d4ed8]">{card.title}</p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{card.description}</p>
              <p className="mt-3 text-[11px] italic text-muted-foreground/60">{card.meta}</p>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};

export default Page;
