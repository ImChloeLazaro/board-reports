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

const NavigationHeader = async () => {

  const session = await auth();
  if (!session) redirect("/sign-in");

  return (
    <nav className="border-b-4 border-b-blue-600 px-4 py-3 flex items-center justify-between">
      <div className="flex items-center">
        <SidebarTrigger />
        <div className="flex flex-col">
          <span className="text-sm font-semibold">Board Report — Aretex Pty Ltd</span>
          <span className="text-xs text-gray-500 italic">Driven by Technology, Delivered by People</span>
        </div>
      </div>
      <aside className="flex gap-3">
        {/* filter options */}
        <div>
          {/* reporting period, date range, etc. */}
        </div>
        <div className="border bg-gray-100 rounded-sm px-3 py-1 flex items-center gap-4">
          <span className="text-sm ">Signed in as</span>
          <div className="flex items-center gap-2 cursor-pointer bg-white border rounded-sm p-1">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <span className="text-sm font-medium">{session?.user?.name || "User"}</span>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuGroup>
                  <DropdownMenuLabel>My Account</DropdownMenuLabel>
                  <DropdownMenuItem>Profile</DropdownMenuItem>
                  <DropdownMenuItem>Settings</DropdownMenuItem>
                </DropdownMenuGroup>
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                  <form action={handleSignOut}>
                    <button type="submit" className="w-full text-left text-red-500">
                      Sign out
                    </button>
                  </form>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </aside>
    </nav>
  )
}

export default NavigationHeader