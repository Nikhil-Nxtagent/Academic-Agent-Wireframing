import { useEffect } from "react";
import { createFileRoute, Link, Outlet } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { cn } from "@/lib/utils";
import { getAcademicSubjectDetail } from "@/components/academic/subject-detail";
import { useTutor } from "@/components/academic/tutor/tutor-provider";

export const Route = createFileRoute("/academic/dashboard/$subjectId")({
  component: SubjectLayout,
});


const TABS = [
  { to: "/academic/dashboard/$subjectId", label: "Dashboard", exact: true },
  { to: "/academic/dashboard/$subjectId/study", label: "Study", exact: false },
  { to: "/academic/dashboard/$subjectId/practice", label: "Practice", exact: false },
  { to: "/academic/dashboard/$subjectId/assessments", label: "Assessments", exact: false },
  { to: "/academic/dashboard/$subjectId/tutor", label: "AI Tutor", exact: false },
] as const;

function SubjectLayout() {
  const { subjectId } = Route.useParams();
  const detail = getAcademicSubjectDetail(subjectId);
  const { setDefaultContext } = useTutor();

  useEffect(() => {
    if (!detail) return;
    setDefaultContext({ subjectId, subjectName: detail.subject.name });
    return () => setDefaultContext({});
  }, [subjectId, detail?.subject.name, setDefaultContext]);



  if (!detail) {
    return (
      <div className="mx-auto max-w-7xl space-y-6 px-8 py-6">
        <Link
          to="/academic/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground transition-colors hover:text-primary"
        >
          <ArrowLeft className="h-4 w-4" /> Back to dashboard
        </Link>
        <div className="text-sm text-muted-foreground">Subject not found.</div>
      </div>
    );
  }

  const { subject, termLabel } = detail;

  return (
    <div>
      <div
        className="relative sticky top-0 z-20 overflow-hidden shadow-[var(--shadow-glow)]"
        style={{
          background:
            "linear-gradient(180deg, var(--sidebar) 0%, color-mix(in oklch, var(--sidebar) 70%, var(--primary) 30%) 100%)",
        }}
      >
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(120% 80% at 0% 0%, color-mix(in oklch, white 10%, transparent) 0%, transparent 55%)",
          }}
        />
        <div className="relative z-10 mx-auto flex max-w-7xl flex-wrap items-center gap-x-4 gap-y-2 px-8 py-3.5">
          <Link
            to="/academic/dashboard"
            aria-label="Back to dashboard"
            className="inline-flex h-8 w-8 items-center justify-center rounded-md text-sidebar-foreground/80 transition-colors hover:bg-sidebar-accent hover:text-sidebar-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-lg font-semibold leading-tight text-sidebar-foreground">
              {subject.name}
            </h1>
            <div className="truncate text-[11px] uppercase tracking-wider text-sidebar-foreground/75">
              {subject.code} · {subject.credits} credits · {termLabel}
            </div>
          </div>
          <nav
            role="tablist"
            className="flex items-center gap-1 rounded-full border border-sidebar-border bg-sidebar-accent p-1 backdrop-blur"
          >
            {TABS.map((t) => (
              <Link
                key={t.to}
                to={t.to}
                params={{ subjectId }}
                activeOptions={{ exact: t.exact }}
                className={cn(
                  "whitespace-nowrap rounded-full px-3.5 py-2 text-sm font-medium transition-colors",
                  "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                  "data-[status=active]:bg-background data-[status=active]:text-foreground data-[status=active]:hover:bg-background data-[status=active]:hover:text-foreground",
                )}
              >
                {t.label}
              </Link>
            ))}
          </nav>
        </div>
      </div>

      <div className="mx-auto max-w-7xl px-8 py-6">
        <Outlet />
      </div>
    </div>
  );
}
