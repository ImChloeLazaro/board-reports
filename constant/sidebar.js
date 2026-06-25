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
          { label: "Dashboard-YoY (Act + FCT vs Bud)", url: "/dashboards/yoy", active: true },
          { label: "Dashboard-YoY", url: "/profit-loss" },
          { label: "Dashboard-Month-on-Month", url: "/dashboards/mom" },
          { label: "Dashboard-YTD", url: "/dashboards/ytd" },
          { label: "Revenue Dashboard A+B", url: "/dashboards/revenue" },
        ],
      },
      {
        label: "Principal Analysis",
        icon: LayoutDashboard,
        defaultOpen: false,
        children: [
          { label: "P & L per Principal", url: "/dashboards/yoy", active: true },
          { label: "MoM Actual Vs. Forecast", url: "/profit-loss" },
          { label: "YTD Actual vs Budget/Fcst", url: "/dashboards/mom" },
          { label: "Revenue & Hours", url: "/dashboards/mom" },
        ],
      },
    ],
  },
  {
    section: "P&L DASHBOARD",
    items: [
      { label: "Overview", url: "#" },
      {
        label: "P&L Analysis",
        icon: TrendingUp,
        children: [{ label: "Dashboard - Monthly", url: "#" }],
      },
      {
        label: "P&L-HC Analysis",
        icon: BarChart3,
        children: [{ label: "P&L vs Headcount", url: "#" }],
      },
      {
        label: "Dashboard Subscription",
        icon: PieChart,
        children: [
          { label: "Subscriptions — Monthly", url: "#" },
          { label: "Subscriptions — YTD", url: "#" },
        ],
      },
    ],
  },
  {
    section: "PLANNING",
    items: [
      {
        label: "Budget",
        icon: FileBarChart2,
        children: [{ label: "Budget", url: "#" }],
      },
      {
        label: "Forecast",
        icon: TrendingUp,
        children: [{ label: "Forecast", url: "#" }],
      },
      {
        label: "P&L",
        icon: BarChart3,
        children: [
          { label: "P&L FY2026", url: "#" },
          { label: "P&L FY2025", url: "#" },
          { label: "P&L 2026 per Principal — Monthly", url: "#" },
          { label: "P&L 2026 per Principal — YTD", url: "#" },
          { label: "P&L 2025 per Principal — Monthly", url: "#" },
          { label: "P&L 2025 per Principal — YTD", url: "#" },
          { label: "Balance Sheet", url: "#" },
          { label: "Accounts Receivable", url: "#" },
        ],
      },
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
        ],
      },
      {
        label: "Uploads",
        icon: Upload,
        children: [
          { label: "Budget", url: "/upload/budget" },
          { label: "Forecast", url: "/upload/forecast" },
          { label: "P&L", url: "/upload/profit-loss" },
          { label: "Balance Sheet", url: "#" },
          { label: "Departmental Budget", url: "#" },
          { label: "Departmental Forecast", url: "#" },
          { label: "Departmental Actual", url: "#" },
          { label: "Previous Year: P&L", url: "#" },
          { label: "Previous Year: Monthly Principal P&L", url: "#" },
          { label: "Chart of Accounts", url: "/settings/chart-of-accounts" },
          { label: "Hours", url: "#" },
          { label: "Accounts Receivable", url: "/upload/account-receivable" },
          { label: "AR per Principal", url: "#" },
        ],
      },
      {
        label: "Audit Log",
        icon: ScrollText,
        url: "#",
      },
    ],
  },
]