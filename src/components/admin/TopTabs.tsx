import { Link, useRouterState } from "@tanstack/react-router";
import { cn } from "@/lib/utils";
import type { Role } from "@/data/mockStore";

export interface TabItem {
  label: string;
  to: string;
  match?: string;
  roles?: Role[];
}

export function TopTabs({ items, role }: { items: TabItem[]; role: Role }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const visible = items.filter((i) => !i.roles || i.roles.includes(role));

  let activeTo: string | null = null;
  let activeLen = -1;
  for (const item of visible) {
    const m = item.match ?? item.to;
    const matches = pathname === m || pathname.startsWith(m + "/");
    if (matches && m.length > activeLen) {
      activeLen = m.length;
      activeTo = item.to;
    }
  }

  return (
    <div className="border-b bg-card">
      <div className="mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-4">
        {visible.map((item) => {
          const active = item.to === activeTo;
          return (
            <Link
              key={item.to}
              to={item.to}
              className={cn(
                "relative whitespace-nowrap rounded-t-md px-4 py-3 text-sm transition-colors",
                active
                  ? "bg-accent-purple-soft/40 font-semibold text-accent-purple"
                  : "font-medium text-muted-foreground hover:text-foreground",
              )}
            >
              {item.label}
              {active && (
                <span className="absolute inset-x-0 -bottom-px h-[3px] rounded-t-full bg-accent-purple" />
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}


export function SubTabs({ items, role }: { items: TabItem[]; role: Role }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const visible = items.filter((i) => !i.roles || i.roles.includes(role));
  if (visible.length === 0) return null;
  return (
    <div className="bg-background">
      <div className="mx-auto max-w-7xl px-4 pt-4">
        <div className="inline-flex items-center gap-1 rounded-lg bg-muted p-1">
          {visible.map((item) => {
            const active = pathname === item.to || pathname.startsWith(item.to + "/");
            return (
              <Link
                key={item.to}
                to={item.to}
                className={cn(
                  "rounded-md px-3 py-1.5 text-sm font-medium transition-all",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
