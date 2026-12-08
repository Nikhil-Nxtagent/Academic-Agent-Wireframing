import {
  BookOpen,
  Building2,
  ClipboardList,
  GraduationCap,
  LayoutDashboard,
  FileQuestion,
  Mic,
  ShieldCheck,
  Settings2,
  Sparkles,
  Sparkle,
  Calendar,
  Gauge,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  title: string;
  url: string;
  icon: LucideIcon;
  search?: Record<string, string>;
};

export type NavGroup = {
  label: string;
  items: NavItem[];
};

export const navGroups: NavGroup[] = [
  {
    label: "",
    items: [
      { title: "My Calendar", url: "/readiness/calendar", icon: Calendar },
      { title: "My Story", url: "/readiness/story", icon: Sparkle },
      { title: "My Baseline", url: "/readiness/baseline", icon: Gauge },
    ],
  },
  {
    label: "Skill Agent",
    items: [
      { title: "My Dashboard", url: "/skill/dashboard", icon: LayoutDashboard },
      { title: "Area of Improvements", url: "/skill/improvements", icon: ClipboardList },
      { title: "Self Help", url: "/skill/self-help", icon: FileQuestion },
    ],
  },
  {
    label: "Interview Agent",
    items: [
      { title: "My Practice", url: "/interview/practice", icon: BookOpen },
      { title: "Mock Interview", url: "/interview/mock", icon: Mic },
      { title: "My Dashboard", url: "/interview/dashboard", icon: LayoutDashboard },
      { title: "Area of Improvements", url: "/interview/improvements", icon: ClipboardList },
    ],
  },
  {
    label: "Academic Agent",
    items: [
      { title: "My Dashboard", url: "/academic/dashboard", icon: LayoutDashboard },
      { title: "Area of Improvements", url: "/academic/improvements", icon: ClipboardList },
    ],
  },
  {
    label: "Viva Agent",
    items: [
      { title: "Viva Voce", url: "/viva/voce", icon: BookOpen },
      { title: "Area of Improvements", url: "/viva/improvements", icon: ClipboardList },
    ],
  },
  {
    label: "Admin Portals",
    items: [
      { title: "Faculty Portal", url: "/admin", icon: GraduationCap, search: { role: "faculty" } },
      { title: "HoD Portal", url: "/admin", icon: Building2, search: { role: "hod" } },
      { title: "Dean Portal", url: "/admin", icon: ShieldCheck, search: { role: "dean" } },
      { title: "Operations Admin", url: "/ops", icon: Settings2 },
      { title: "Super Admin", url: "/super", icon: ShieldCheck },
    ],
  },
];

export const brandIcon = Sparkles;

export function getPageTitle(pathname: string): string {
  if (pathname.startsWith("/admin")) return "";
  for (const group of navGroups) {
    for (const item of group.items) {
      if (item.url === pathname) {
        return item.title;
      }
    }
  }
  return "";
}
