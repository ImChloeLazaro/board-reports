import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

import { auth } from "@/lib/auth"
import { redirect } from "next/navigation";

import { SidebarTrigger } from "./ui/sidebar"


import { handleSignOut } from "@/actions/auth"
import { ReportingMonth } from "@/components/reporting-month"
import { getLatestPLReportingMonth } from "@/lib/data/pl-per-principal"

const NavigationHeader = async () => {

  const session = await auth();
  if (!session) redirect("/sign-in");
  if (session.user?.status === "BLOCKED") redirect("/banned");

  // Default the month selector to the newest month with actual data, so
  // dashboards don't open on a future/empty month (e.g. the current calendar
  // month when data only runs to the prior month).
  const latestMonth = await getLatestPLReportingMonth();

  return (
    <header>
      <nav className="flex items-center justify-between bg-white px-4 py-3 shadow-xs dark:bg-card">
        <div className="flex items-center gap-3">
          <SidebarTrigger />
          <div className="flex flex-col">
            <span className="text-sm font-semibold text-foreground">Board Report — Aretex Pty Ltd</span>
            <span className="text-xs italic text-muted-foreground">Driven by Technology, Delivered by People</span>
          </div>
        </div>
        <aside className="flex items-center gap-3">
          <ReportingMonth latestMonth={latestMonth} />
          <div className="flex items-center gap-2 rounded-lg bg-muted/50 px-3 py-1.5">
            <span className="text-xs text-muted-foreground">Signed in as</span>
            <DropdownMenu>
              <DropdownMenuTrigger className="flex items-center gap-2 rounded-md border border-border bg-card px-2 py-1 text-sm font-medium text-foreground transition-colors hover:bg-accent">
                <span className="flex size-5 items-center justify-center rounded-full bg-apple-orange text-[10px] font-bold text-white">
                  {session?.user?.name?.charAt(0)?.toUpperCase() || "U"}
                </span>
                {session?.user?.name || "User"}
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuGroup>
                  <DropdownMenuLabel>My Account</DropdownMenuLabel>
                  <DropdownMenuItem>Profile</DropdownMenuItem>
                  <DropdownMenuItem>Settings</DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <form action={handleSignOut}>
                    <button type="submit" className="w-full text-left text-apple-red">
                      Sign out
                    </button>
                  </form>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </aside>
      </nav>
      <div className="rainbow-divider" />
    </header>
  )
}

export default NavigationHeader
