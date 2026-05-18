export const roles = [
  {
    title: "Preparer",
    color: "border-t-blue-800",
    titleColor: "text-blue-800",
    description: "Uploads data & submits the month for review.",
    permissions: [
      "Upload P&L / Budget / Forecast / Balance Sheet",
      "Edit account mappings (overrides)",
      "Set status to In Review",
    ],
  },
  {
    title: "Reviewer",
    color: "border-t-blue-500",
    titleColor: "text-blue-500",
    description: "Reviews submitted figures and queries Preparer.",
    permissions: [
      "Everything a Preparer can do",
      "Add remarks & comments",
      "Send back for re-prep",
    ],
  },
  {
    title: "Approver",
    color: "border-t-green-600",
    titleColor: "text-green-600",
    description: "Final sign-off and locks the period.",
    permissions: [
      "Everything a Reviewer can do",
      "Approve / Close the month",
      "Lock & unlock Budget / Forecast periods",
    ],
  },
  {
    title: "Principal",
    color: "border-t-orange-400",
    titleColor: "text-orange-400",
    description: "Read-only — sees only their own P&L slice.",
    permissions: [
      "View P&L per Principal dashboards",
      "View Board Pack dashboards",
      "No upload, no mapping edits",
    ],
  },
  {
    title: "Admin",
    color: "border-t-purple-600",
    titleColor: "text-purple-600",
    description: "Full system access including user management.",
    permissions: [
      "Everything an Approver can do",
      "Manage users & roles",
      "Override locks for emergency corrections",
    ],
  },
]
