import { Link, Outlet, useRouterState } from "@tanstack/react-router";
import { GraduationCap, Settings } from "lucide-react";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useStore, type Role } from "@/data/mockStore";
import { SemesterSelector } from "@/components/admin/common";
import { TopTabs, SubTabs, type TabItem } from "@/components/admin/TopTabs";

const primaryTabs: TabItem[] = [
  { label: "Dashboard", to: "/admin", match: "/admin" },
  { label: "Faculty", to: "/admin/faculty", match: "/admin/faculty", roles: ["hod"] },
  { label: "Subjects", to: "/admin/subjects", match: "/admin/subjects", roles: ["hod"] },
  { label: "Student Details", to: "/admin/students", match: "/admin/students" },
  { label: "Assessments", to: "/admin/assessments", match: "/admin/assessments", roles: ["faculty"] },
  { label: "Cohorts", to: "/admin/cohorts", match: "/admin/cohorts", roles: ["faculty"] },
  { label: "Library", to: "/admin/library", match: "/admin/library", roles: ["faculty"] },
  { label: "Analytics", to: "/admin/analytics/performance", match: "/admin/analytics", roles: ["hod", "dean"] },
  { label: "Users", to: "/admin/users/students", match: "/admin/users", roles: ["dean"] },
];


const analyticsSubTabs: TabItem[] = [
  { label: "Performance", to: "/admin/analytics/performance" },
  { label: "Engagement", to: "/admin/analytics/engagement" },
  { label: "Assessments", to: "/admin/analytics/assessments" },
  { label: "At-Risk", to: "/admin/analytics/at-risk" },
];

const usersSubTabs: TabItem[] = [
  { label: "Students", to: "/admin/users/students" },
  { label: "Faculty", to: "/admin/users/faculty", roles: ["hod", "dean"] },
  { label: "HoDs", to: "/admin/users/hods", roles: ["dean"] },
  { label: "Assignments", to: "/admin/users/assignments", roles: ["hod", "dean"] },
];

function RoleSwitcher() {
  const { data, currentUser, setCurrentUserId } = useStore();
  return (
    <Select value={currentUser.id} onValueChange={setCurrentUserId}>
      <SelectTrigger className="w-[240px]">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {(["faculty", "hod", "dean"] as Role[]).map((role) => (
          <div key={role}>
            <div className="px-2 py-1 text-[10px] uppercase tracking-wider text-muted-foreground">
              {role}
            </div>
            {data.users.filter((u) => u.role === role).map((u) => (
              <SelectItem key={u.id} value={u.id}>
                {u.name}
              </SelectItem>
            ))}
          </div>
        ))}
      </SelectContent>
    </Select>
  );
}

export function AdminShell() {
  const { currentUser } = useStore();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const inAnalytics = pathname.startsWith("/admin/analytics");
  const inUsers = pathname.startsWith("/admin/users");

  return (
    <div className="flex min-h-screen w-full flex-col">
      <header className="sticky top-0 z-40 border-b bg-card">
        <div className="mx-auto flex h-14 max-w-7xl items-center gap-3 px-4">
          <Link to="/admin" className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-accent-purple text-white">
              <GraduationCap className="h-4 w-4" />
            </div>
            <div className="flex flex-col leading-tight">
              <span className="text-sm font-semibold">Academic Admin</span>
              <span className="text-[10px] uppercase tracking-wider text-muted-foreground">
                {currentUser.role}
              </span>
            </div>
          </Link>
          <div className="flex-1" />
          <Badge variant="secondary" className="hidden capitalize md:inline-flex">
            Viewing as {currentUser.role}
          </Badge>
          <SemesterSelector />
          <RoleSwitcher />
          <Link to="/admin/settings">
            <Button variant="ghost" size="icon" aria-label="Settings">
              <Settings className="h-4 w-4" />
            </Button>
          </Link>
        </div>
        <TopTabs items={primaryTabs} role={currentUser.role} />
      </header>
      {inAnalytics && <SubTabs items={analyticsSubTabs} role={currentUser.role} />}
      {inUsers && <SubTabs items={usersSubTabs} role={currentUser.role} />}
      <main className="flex-1 bg-background">
        <Outlet />
      </main>
    </div>
  );
}
