import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { Building2, LayoutDashboard, ShieldCheck, Users } from "lucide-react";
import { StoreProvider } from "@/data/mockStore";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/super")({
  ssr: false,
  component: SuperLayout,
});

const NAV = [
  { label: "Dashboard", to: "/super", icon: LayoutDashboard, exact: true },
  { label: "Organisation", to: "/super/organisations", icon: Building2, exact: false },
  { label: "Admin", to: "/super/admins", icon: Users, exact: false },
] as const;

function SuperLayout() {
  return (
    <StoreProvider initialRole="dean">
      <div className="flex min-h-screen w-full">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r bg-card md:flex">
          <div className="flex items-center gap-2 border-b px-4 py-4">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-accent-indigo text-primary-foreground">
              <ShieldCheck className="h-4 w-4" />
            </div>
            <div className="leading-tight">
              <div className="text-sm font-semibold">Super Admin</div>
              <div className="text-[10px] uppercase tracking-wider text-muted-foreground">Control centre</div>
            </div>
          </div>
          <nav className="flex flex-col gap-1 p-3">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                activeOptions={{ exact: n.exact }}
                className="flex items-center gap-2.5 rounded-md px-3 py-2 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                activeProps={{ className: "bg-primary/10 text-primary hover:bg-primary/10 hover:text-primary" }}
              >
                <n.icon className="h-4 w-4" />
                {n.label}
              </Link>
            ))}
          </nav>
        </aside>
        <div className="min-w-0 flex-1">
          <nav className="flex gap-1 border-b bg-card p-2 md:hidden">
            {NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                activeOptions={{ exact: n.exact }}
                className={cn("flex-1 rounded-md px-3 py-2 text-center text-sm font-medium text-muted-foreground")}
                activeProps={{ className: "bg-primary/10 text-primary" }}
              >
                {n.label}
              </Link>
            ))}
          </nav>
          <Outlet />
        </div>
      </div>
    </StoreProvider>
  );
}
