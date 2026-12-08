import { Link, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard, ListChecks, Building, Building2, GraduationCap, CalendarDays,
  Layers, BookOpen, Link2, Sparkles, Users, Boxes, UserSquare2, Network,
  BarChart3, ScrollText, Settings2, PanelLeftClose, PanelLeftOpen, Upload, MapPin,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAccess } from "@/lib/access";
import { useStore } from "@/data/mockStore";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

export interface OpsNavItem {
  label: string;
  to: string;
  icon: LucideIcon;
  exact?: boolean;
}
export interface OpsNavGroup {
  label: string;
  items: OpsNavItem[];
}

export const opsNavGroups: OpsNavGroup[] = [
  {
    label: "Start",
    items: [
      { label: "Dashboard", to: "/ops", icon: LayoutDashboard, exact: true },
      { label: "Setup guide", to: "/ops/setup", icon: ListChecks },
      { label: "Bulk Structure Import", to: "/ops/setup/import", icon: Upload },
    ],
  },
  {
    label: "Partner setup",
    items: [
      { label: "Academic calendar", to: "/ops/calendar", icon: CalendarDays },
      { label: "Campuses", to: "/ops/campuses", icon: MapPin },
      { label: "Institutes", to: "/ops/institutes", icon: Building2 },
      { label: "Departments", to: "/ops/departments", icon: Layers },
      { label: "Programs", to: "/ops/programs", icon: GraduationCap },
    ],
  },
  {
    label: "Learning setup",
    items: [
      { label: "Faculty", to: "/ops/faculty", icon: Users },
      { label: "Subjects", to: "/ops/subjects", icon: BookOpen },
      { label: "Batches", to: "/ops/batches", icon: Boxes },
      { label: "Assignments", to: "/ops/assignments", icon: Link2 },
      { label: "Students", to: "/ops/students", icon: UserSquare2 },
      { label: "AI Tutor", to: "/ops/tutor", icon: Sparkles },
    ],
  },
  {
    label: "Review & control",
    items: [
      { label: "Structure", to: "/ops/structure", icon: Network },
      { label: "Reports", to: "/ops/reports", icon: BarChart3 },
      { label: "Audit Log", to: "/ops/audit", icon: ScrollText },
    ],
  },
];

const settingsItem: OpsNavItem = { label: "Settings", to: "/ops/settings", icon: Settings2 };

export function useOpsActive() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const all = [...opsNavGroups.flatMap((g) => g.items), settingsItem];
  let active: OpsNavItem | null = null;
  let len = -1;
  for (const item of all) {
    const matches = item.exact
      ? pathname === item.to
      : pathname === item.to || pathname.startsWith(item.to + "/");
    if (matches && item.to.length > len) {
      len = item.to.length;
      active = item;
    }
  }
  const group = opsNavGroups.find((g) => g.items.some((i) => i.to === active?.to));
  return { pathname, active, groupLabel: group?.label ?? null };
}

function NavLink({ item, collapsed, active }: { item: OpsNavItem; collapsed: boolean; active: boolean }) {
  const Icon = item.icon;
  const link = (
    <Link
      to={item.to}
      className={cn(
        "group flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors",
        collapsed && "justify-center px-0",
        active
          ? "bg-accent-purple-soft/50 font-semibold text-accent-purple"
          : "font-medium text-muted-foreground hover:bg-muted hover:text-foreground",
      )}
    >
      <Icon className="h-4 w-4 shrink-0" />
      {!collapsed && <span className="truncate">{item.label}</span>}
    </Link>
  );
  if (!collapsed) return link;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{link}</TooltipTrigger>
      <TooltipContent side="right">{item.label}</TooltipContent>
    </Tooltip>
  );
}

/** Nav groups filtered to what the acting partner admin may view. */
export function useVisibleOpsGroups(): OpsNavGroup[] {
  const { activeInstitutionId } = useStore();
  const { permForPath } = useAccess(activeInstitutionId);
  return opsNavGroups
    .map((g) => ({ ...g, items: g.items.filter((i) => permForPath(i.to)?.view !== false) }))
    .filter((g) => g.items.length > 0);
}

export function OpsSidebar({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { active } = useOpsActive();
  const groups = useVisibleOpsGroups();

  return (
    <aside
      className={cn(
        "sticky top-14 hidden h-[calc(100vh-3.5rem)] shrink-0 flex-col border-r bg-card transition-[width] duration-200 md:flex",
        collapsed ? "w-[3.75rem]" : "w-[15rem]",
      )}
    >
      <nav className="flex-1 overflow-y-auto px-2 py-3">
        {groups.map((group) => (
          <div key={group.label} className="mb-3">
            {!collapsed && (
              <div className="px-2.5 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                {group.label}
              </div>
            )}
            {collapsed && <div className="mx-2 mb-2 border-t" />}
            <div className="space-y-0.5">
              {group.items.map((item) => (
                <NavLink
                  key={item.to}
                  item={item}
                  collapsed={collapsed}
                  active={active?.to === item.to}
                />
              ))}
            </div>
          </div>
        ))}
      </nav>

      <div className="space-y-1 border-t p-2">
        <NavLink item={settingsItem} collapsed={collapsed} active={active?.to === settingsItem.to} />
        <button
          onClick={onToggle}
          aria-label={collapsed ? "Expand navigation" : "Collapse navigation"}
          className={cn(
            "flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
            collapsed && "justify-center px-0",
          )}
        >
          {collapsed ? (
            <PanelLeftOpen className="h-4 w-4 shrink-0" />
          ) : (
            <>
              <PanelLeftClose className="h-4 w-4 shrink-0" />
              <span>Collapse</span>
            </>
          )}
        </button>
      </div>
    </aside>
  );
}

export function OpsMobileNav() {
  const { active } = useOpsActive();
  const groups = useVisibleOpsGroups();
  return (
    <div className="border-b bg-card md:hidden">
      <div className="flex items-center gap-1 overflow-x-auto px-3 py-2">
        {[...groups.flatMap((g) => g.items), settingsItem].map((item) => {
          const Icon = item.icon;
          const isActive = active?.to === item.to;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3 py-1.5 text-xs transition-colors",
                isActive
                  ? "bg-accent-purple-soft/60 font-semibold text-accent-purple"
                  : "font-medium text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="h-3.5 w-3.5" />
              {item.label}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
