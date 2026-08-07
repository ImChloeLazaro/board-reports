import {
  LayoutDashboard,
  FileBarChart2,
  BarChart3,
  TrendingUp,
  PieChart,
  Upload,
  Database,
  ScrollText,
} from "lucide-react"

export const nav = [
  {
    section: "BOARD PACKS",
    items: [
      { label: "Overview", url: "/" },
      {
        label: "Dashboards",
        icon: LayoutDashboard,
        defaultOpen: false,
        children: [
          { label: "Dashboard-YoY (Act + FCT vs Bud)", url: "/dashboards/yoy" },
          { label: "Dashboard-YoY", url: "/dashboards/yoy-classic" },
          { label: "Dashboard-Month-on-Month", url: "/dashboards/mom" },
          { label: "Dashboard-YTD", url: "/dashboards/ytd" },
          { label: "Revenue Dashboard A+B", url: "/dashboards/revenue" },
          { label: "Dashboard-Subscription", url: "/dashboards/subscriptions" },
        ],
      },
      {
        label: "Principal Analysis",
        icon: LayoutDashboard,
        defaultOpen: false,
        children: [
          { label: "P & L per Principal", url: "/dashboards/principal-analysis/profit-loss" },
          { label: "MoM Actual Vs. Forecast", url: "/dashboards/principal-analysis/mom-forecast" },
          { label: "YTD Actual vs Budget/Fcst", url: "/dashboards/principal-analysis/ytd-actual-vs-budget-vs-forecast" },
          { label: "Revenue & Hours", url: "/dashboards/principal-analysis/revenue-hours" },
        ],
      },
    ],
  },
  {
    section: "P&L DASHBOARD",
    items: [
      // TODO: enable once route is implemented
      // { label: "Overview", url: "#" },
      // TODO: enable once route is implemented
      // {
      //   label: "P&L Analysis",
      //   icon: TrendingUp,
      //   children: [{ label: "Dashboard - Monthly", url: "#" }],
      // },
      // TODO: enable once route is implemented
      // {
      //   label: "P&L-HC Analysis",
      //   icon: BarChart3,
      //   children: [{ label: "P&L vs Headcount", url: "#" }],
      // },
      // TODO: enable once route is implemented
      // {
      //   label: "Dashboard Subscription",
      //   icon: PieChart,
      //   children: [
      //     { label: "Subscriptions — Monthly", url: "#" },
      //     { label: "Subscriptions — YTD", url: "#" },
      //   ],
      // },
    ],
  },
  {
    section: "PLANNING",
    items: [
      // TODO: enable once route is implemented
      // {
      //   label: "Budget",
      //   icon: FileBarChart2,
      //   children: [{ label: "Budget", url: "#" }],
      // },
      // TODO: enable once route is implemented
      // {
      //   label: "Forecast",
      //   icon: TrendingUp,
      //   children: [{ label: "Forecast", url: "#" }],
      // },
      // TODO: enable once route is implemented
      // {
      //   label: "P&L",
      //   icon: BarChart3,
      //   children: [
      //     { label: "P&L FY2026", url: "#" },
      //     { label: "P&L FY2025", url: "#" },
      //     { label: "P&L 2026 per Principal — Monthly", url: "#" },
      //     { label: "P&L 2026 per Principal — YTD", url: "#" },
      //     { label: "P&L 2025 per Principal — Monthly", url: "#" },
      //     { label: "P&L 2025 per Principal — YTD", url: "#" },
      //     { label: "Balance Sheet", url: "#" },
      //     { label: "Accounts Receivable", url: "#" },
      //   ],
      // },
    ],
  },
  {
    section: "REFERENCE",
    items: [
      {
        label: "Masterdata",
        icon: Database,
        children: [
          { label: "Chart of Accounts", url: "/settings/chart-of-accounts" },
          { label: "Users", url: "/settings/roles" },
          { label: "Audit Logs", url: "/settings/audit-logs", adminOnly: true },
        ],
      },
      {
        label: "Uploads",
        icon: Upload,
        children: [
          { label: "Budget", url: "/upload/budget" },
          { label: "Forecast", url: "/upload/forecast" },
          { label: "P&L", url: "/upload/profit-loss" },
          // TODO: enable once route is implemented
          // { label: "Balance Sheet", url: "#" },
          // { label: "Departmental Budget", url: "#" },
          // { label: "Departmental Forecast", url: "#" },
          // { label: "Departmental Actual", url: "#" },
          // { label: "Previous Year: P&L", url: "#" },
          // { label: "Previous Year: Monthly Principal P&L", url: "#" },
          { label: "Chart of Accounts", url: "/settings/chart-of-accounts" },
          { label: "Revenue & Hours", url: "/upload/revenue-hours" },
          { label: "Subscriptions", url: "/upload/subscriptions" },
          { label: "Accounts Receivable", url: "/upload/account-receivable" },
          { label: "Account Transactions", url: "/upload/account-transactions" },
          { label: "Consolidation Check", url: "/upload/consolidation" },
          // TODO: enable once route is implemented
          // { label: "AR per Principal", url: "#" },
        ],
      },
      // TODO: enable once route is implemented
      // {
      //   label: "Audit Log",
      //   icon: ScrollText,
      //   url: "#",
      // },
    ],
  },
]