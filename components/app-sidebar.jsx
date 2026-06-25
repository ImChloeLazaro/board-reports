"use client"

import { useState, useCallback, useEffect } from "react"
import Image from "next/image"
import Link from "next/link"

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

export function AppSidebar() {
  const [openGroups, setOpenGroups] = useState({})

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpenGroups(loadCollapsibleState())
  }, [])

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
        {nav.map((group) => (
          <SidebarGroup key={group.section}>
            <SidebarGroupLabel>{group.section}</SidebarGroupLabel>
            <SidebarMenu>
              {group.items.map((item) => {
                if (item.children?.length) {
                  const isOpen = openGroups[item.label] ?? item.defaultOpen ?? false

                  return (
                    <Collapsible
                      key={item.label}
                      open={isOpen}
                      onOpenChange={(open) => handleOpenChange(item.label, open)}
                      className="group/collapsible"
                    >
                      <SidebarMenuItem>
                        <CollapsibleTrigger asChild>
                          <SidebarMenuButton>
                            {item.icon && <item.icon />}
                            <span>{item.label}</span>
                            <ChevronDown className="ml-auto transition-transform group-data-[state=open]/collapsible:rotate-180" />
                          </SidebarMenuButton>
                        </CollapsibleTrigger>

                        <CollapsibleContent>
                          <SidebarMenuSub>
                            {item.children.map((child) => (
                              <SidebarMenuSubItem key={child.label}>
                                <SidebarMenuSubButton asChild isActive={child.active}>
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
                    <SidebarMenuButton asChild isActive={item.active}>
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
