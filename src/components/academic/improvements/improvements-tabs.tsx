import { Link } from "@tanstack/react-router";
import { cn } from "@/lib/utils";

const tabs = [
  { to: "/academic/improvements/assessments", label: "My Assessments" },
  { to: "/academic/improvements/practice", label: "My Practice" },
] as const;

export function ImprovementsTabs() {
  return (
    <div className="inline-flex items-center gap-1 rounded-full border border-border bg-card p-1">
      {tabs.map((t) => (
        <Link
          key={t.to}
          to={t.to}
          activeOptions={{ exact: false }}
          className={cn(
            "rounded-full px-4 py-1.5 text-sm font-medium text-muted-foreground transition-colors",
            "hover:text-foreground",
          )}
          activeProps={{
            className: "bg-primary text-primary-foreground hover:text-primary-foreground",
          }}
        >
          {t.label}
        </Link>
      ))}
    </div>
  );
}
