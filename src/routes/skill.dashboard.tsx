import { createFileRoute, Link } from "@tanstack/react-router";
import { BookOpen, ClipboardList, ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { currentUser } from "@/lib/user";
import { RecentReports } from "@/components/skill/dashboard/recent-reports";
import { WeeklyInsights } from "@/components/skill/dashboard/weekly-insights";
import { SUBJECTS, ASSESSMENTS } from "@/components/skill/mock-data";

export const Route = createFileRoute("/skill/dashboard")({
  component: SkillDashboardPage,
});

function SkillDashboardPage() {
  const totalSubjects = SUBJECTS.length;
  const totalChapters = SUBJECTS.reduce((a, s) => a + s.chapters.length, 0);
  const completedChapters = SUBJECTS.reduce(
    (a, s) =>
      a +
      s.chapters.filter((c) => c.topics.length > 0 && c.topics.every((t) => t.score > 0)).length,
    0,
  );

  const completed = ASSESSMENTS.filter((a) => a.status === "completed").length;
  const upcoming = ASSESSMENTS.filter((a) => a.status === "upcoming").length;
  const missed = ASSESSMENTS.filter((a) => a.status === "missed").length;

  return (
    <div className="space-y-6 pb-8">
      <section>
        <div className="mx-auto max-w-7xl px-8 pt-10">
          <header>
            <h1 className="text-3xl font-bold text-foreground">
              Hello {currentUser.name}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Here's your bird's-eye view — what to focus on, what's coming up, and your latest
              reports at a glance.
            </p>
          </header>

          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <EntryCard
              to="/skill/practice"
              icon={<BookOpen className="h-5 w-5 text-primary" />}
              title="My Practice"
              description="Browse subjects, chapters, and topics to practice at your own pace."
              kpi={`${totalSubjects} subjects · ${completedChapters}/${totalChapters} chapters completed`}
              cta="Go to My Practice"
            />
            <EntryCard
              to="/skill/assessments"
              icon={<ClipboardList className="h-5 w-5 text-primary" />}
              title="My Assessments"
              description="Take assigned assessments and review your past results."
              kpi={`${completed} completed · ${upcoming} upcoming · ${missed} missed`}
              cta="Go to My Assessments"
            />
          </div>
        </div>
      </section>

      <div className="mx-auto max-w-7xl space-y-6 px-8">
        <WeeklyInsights />

        <RecentReports />
      </div>
    </div>
  );
}

function EntryCard({
  to,
  icon,
  title,
  description,
  kpi,
  cta,
}: {
  to: string;
  icon: React.ReactNode;
  title: string;
  description: string;
  kpi: string;
  cta: string;
}) {
  return (
    <Link
      to={to}
      className="group flex flex-col gap-3 rounded-xl border border-border bg-card p-6 shadow-sm transition-colors hover:border-primary/50"
    >
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-primary/10">
          {icon}
        </div>
        <h2 className="text-lg font-semibold text-foreground">{title}</h2>
      </div>
      <p className="text-sm text-muted-foreground">{description}</p>
      <div className="text-xs font-medium text-foreground">{kpi}</div>
      <div className="mt-1">
        <Button size="sm" variant="outline" className="pointer-events-none">
          {cta}
          <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </Button>
      </div>
    </Link>
  );
}
