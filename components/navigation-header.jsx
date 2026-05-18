import Image from "next/image"

import { SidebarTrigger } from "./ui/sidebar"
const NavigationHeader = () => {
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
          reporting period, date range, etc.
        </div>
        <div>
          save, restore, clear
        </div>
      </aside>
    </nav>
  )
}

export default NavigationHeader