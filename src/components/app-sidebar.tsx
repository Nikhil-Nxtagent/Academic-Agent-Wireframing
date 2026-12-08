import { useState } from "react";
import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ChevronUp, Eye, EyeOff, LogOut } from "lucide-react";
import { lock } from "@/lib/auth-gate";


import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarTrigger,
} from "@/components/ui/sidebar";
import { navGroups } from "@/lib/nav";
import { currentUser } from "@/lib/user";
import sidebarLeaves from "@/assets/sidebar-leaves.png";
import brandLogo from "@/assets/brand-logo.png";

const EXTRA_GROUPS = new Set(["Skill Agent", "Interview Agent", "Viva Agent"]);

export function AppSidebar() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const search = useRouterState({ select: (s) => s.location.search as Record<string, string> });
  const navigate = useNavigate();
  const [showExtra, setShowExtra] = useState(false);

  const visibleGroups = navGroups.filter(
    (g) => showExtra || !EXTRA_GROUPS.has(g.label),
  );

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <div className="flex items-center gap-2 px-2 py-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:px-0">
          <SidebarTrigger className="h-8 w-8 shrink-0 text-sidebar-foreground/80 hover:bg-white/10 hover:text-sidebar-foreground" />
          <div className="flex flex-1 items-center gap-2.5 group-data-[collapsible=icon]:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-2xl bg-white text-primary shadow-sm">
              <img src={brandLogo} alt="NextAgent.ai" className="h-6 w-6 object-contain [filter:invert(1)]" />
            </div>
            <span className="text-base font-bold tracking-tight text-sidebar-foreground">
              NextAgent.ai
            </span>
          </div>
        </div>
      </SidebarHeader>


      <SidebarContent className="relative z-10 mx-2 my-2 rounded-3xl border border-white/10 bg-white/[0.08] p-2 backdrop-blur-md group-data-[collapsible=icon]:m-0 group-data-[collapsible=icon]:rounded-none group-data-[collapsible=icon]:border-transparent group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:p-2 group-data-[collapsible=icon]:backdrop-blur-none">
        {visibleGroups.map((group, idx) => (
          <SidebarGroup key={group.label || `group-${idx}`}>
            {group.label && <SidebarGroupLabel>{group.label}</SidebarGroupLabel>}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const pathMatches = item.search
                    ? pathname.startsWith(item.url)
                    : pathname === item.url;
                  const searchMatches = item.search
                    ? Object.entries(item.search).every(([k, v]) => search?.[k] === v)
                    : true;
                  const active = pathMatches && searchMatches;
                  return (
                    <SidebarMenuItem key={item.url + (item.search ? JSON.stringify(item.search) : "")}>
                      <SidebarMenuButton asChild isActive={active} tooltip={item.title}>
                        <Link to={item.url} search={item.search as never}>
                          <item.icon className="h-4 w-4" />
                          <span>{item.title}</span>
                        </Link>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}

        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => setShowExtra((v) => !v)}
                  tooltip={showExtra ? "Hide other agents" : "Show other agents"}
                >
                  {showExtra ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                  <span>{showExtra ? "Hide other agents" : "Show other agents"}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  onClick={() => {
                    lock();
                    navigate({ to: "/login", replace: true });
                  }}
                  tooltip="Lock app"
                >
                  <LogOut className="h-4 w-4" />
                  <span>Lock app</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>


      {/* Decorative leaves — bottom-left flourish, hidden when collapsed */}
      <img
        src={sidebarLeaves}
        alt=""
        aria-hidden="true"
        loading="lazy"
        width={512}
        height={512}
        className="pointer-events-none absolute bottom-12 left-0 z-0 w-full max-w-[220px] -translate-x-10 translate-y-6 opacity-30 blur-[1px] group-data-[collapsible=icon]:hidden"
      />

      <SidebarFooter className="relative z-10">
        <div className="flex items-center gap-2 rounded-2xl bg-white/10 p-2 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0 group-data-[collapsible=icon]:rounded-none group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:pl-2 group-data-[collapsible=icon]:pr-0 group-data-[collapsible=icon]:py-0">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-xs font-semibold text-primary shadow-sm">
            {currentUser.initials}
          </div>
          <span className="flex-1 truncate text-sm font-semibold text-sidebar-foreground group-data-[collapsible=icon]:hidden">
            {currentUser.name}
          </span>
          <ChevronUp className="h-4 w-4 text-sidebar-foreground/70 group-data-[collapsible=icon]:hidden" />
        </div>
      </SidebarFooter>
    </Sidebar>
  );
}
