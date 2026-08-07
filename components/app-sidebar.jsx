"use client"

import { useState, useCallback, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"
import { usePathname } from "next/navigation"

import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible"
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarMenuSub,
  SidebarMenuSubButton,
  SidebarMenuSubItem,
} from "@/components/ui/sidebar"

import { ChevronDown } from "lucide-react"

import { nav } from "@/constant/sidebar"

const STORAGE_KEY = "sidebar-collapsible-state"

// Exact-match active detection. Placeholder links (`#`) are never active.
function isActiveUrl(url, pathname) {
  if (!url || url === "#") return false
  return pathname === url
}

// The label of the parent group whose children include the active route (if any).
function findActiveGroupLabel(pathname) {
  for (const group of nav) {
    for (const item of group.items) {
      if (item.children?.some((child) => isActiveUrl(child.url, pathname))) {
        return item.label
      }
    }
  }
  return null
}

function loadCollapsibleState() {
  if (typeof window === "undefined") return {}
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? JSON.parse(raw) : {}
  } catch {
    return {}
  }
}

function saveCollapsibleState(state) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch { /* quota exceeded — ignore */ }
}

// Hide admin-only nav items from non-admins. Filters children too, and drops a
// parent group entirely if all its children were admin-only.
function visibleNav(isAdmin) {
  const allow = (item) => isAdmin || !item.adminOnly
  return nav
    .map((group) => ({
      ...group,
      items: group.items
        .filter(allow)
        .map((item) =>
          item.children ? { ...item, children: item.children.filter(allow) } : item,
        )
        .filter((item) => !item.children || item.children.length > 0),
    }))
    .filter((group) => group.items.length > 0)
}

export function AppSidebar({ isAdmin = false }) {
  const pathname = usePathname()
  const [openGroups, setOpenGroups] = useState({})
  const groups = visibleNav(isAdmin)

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenGroups(loadCollapsibleState())
  }, [])

  // Auto-expand the group containing the active route. Runs only when the
  // route changes, so a user-collapsed group stays collapsed until they
  // navigate again. Not persisted — this is transient, not a user toggle.
  const activeGroupLabel = findActiveGroupLabel(pathname)
  useEffect(() => {
    if (!activeGroupLabel) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenGroups((prev) =>
      prev[activeGroupLabel] ? prev : { ...prev, [activeGroupLabel]: true }
    )
  }, [activeGroupLabel])

  const handleOpenChange = useCallback((label, open) => {
    setOpenGroups((prev) => {
      const next = { ...prev, [label]: open }
      saveCollapsibleState(next)
      return next
    })
  }, [])

  return (
    <Sidebar
      collapsible="icon"
    >
      <SidebarHeader>
        <Image
          src="/ARETEX_PRIMARY_LOGO.png"
          alt="default"
          width={130}
          height={50}
          loading="eager"
        />
      </SidebarHeader>

      <SidebarContent>
        {groups.map((group) => (
          <SidebarGroup key={group.section}>
            <SidebarGroupLabel>{group.section}</SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) => {
                if (item.children?.length) {
                  const hasActiveChild = item.children.some((child) =>
                    isActiveUrl(child.url, pathname)
                  )
                  const isOpen =
                    openGroups[item.label] ?? item.defaultOpen ?? false

                  return (
                    <Collapsible
                      key={item.label}
                      open={isOpen}
                      onOpenChange={(open) => handleOpenChange(item.label, open)}
                      className="group/collapsible"
                    >
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton isActive={hasActiveChild}>
                            {item.icon && <item.icon />}
                            <span>{item.label}</span>
                            <ChevronDown className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-180" />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>

                        <CollapsibleContent>
                          <SidebarMenuSub>
                            {item.children.map((child) => (
                              <SidebarMenuSubItem key={child.label}>
                                <SidebarMenuSubButton
                                  asChild
                                  isActive={isActiveUrl(child.url, pathname)}
                                >
                                  <Link href={child.url ?? "#"}>{child.label}</Link>
                                </SidebarMenuSubButton>
                              </SidebarMenuSubItem>
                            ))}
                          </SidebarMenuSub>
                        </CollapsibleContent>
                      </SidebarMenuItem>
                    </Collapsible>
                  )
                }

                // ── Plain item (no children) ─────────────────────────
                return (
                  <SidebarMenuItem key={item.label}>
                    <SidebarMenuButton
                      asChild
                      isActive={isActiveUrl(item.url, pathname)}
                    >
                      <Link href={item.url ?? "#"}>
                        {item.icon && <item.icon />}
                        <span>{item.label}</span>
                      </Link>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                )
              })}
            </SidebarMenu>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarFooter>
        {/* Add your user menu / settings here */}
      </SidebarFooter>
    </Sidebar>
  )
}
