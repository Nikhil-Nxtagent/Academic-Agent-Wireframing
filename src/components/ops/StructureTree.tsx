import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Building, Building2, Layers, Users, BookOpen, Boxes, ChevronRight,
  AlertTriangle, UserSquare2, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { useStore } from "@/data/mockStore";

export type StructureMode = "department" | "batch";

export interface TreeNode {
  id: string;
  label: string;
  sub?: string;
  kind: "institution" | "school" | "department" | "faculty" | "subject" | "batch" | "student";
  chips?: { text: string; tone?: "default" | "warn" }[];
  warning?: string;
  href?: { to: string; params?: Record<string, string> };
  children?: TreeNode[];
}

const KIND_ICON: Record<TreeNode["kind"], LucideIcon> = {
  institution: Building,
  school: Building2,
  department: Layers,
  faculty: Users,
  subject: BookOpen,
  batch: Boxes,
  student: UserSquare2,
};

const KIND_TONE: Record<TreeNode["kind"], string> = {
  institution: "bg-accent-indigo/15 text-accent-indigo",
  school: "bg-accent-indigo/15 text-accent-indigo",
  department: "bg-accent-purple-soft/60 text-accent-purple",
  faculty: "bg-accent-green/15 text-accent-green",
  subject: "bg-accent-yellow/20 text-accent-yellow",
  batch: "bg-accent-coral/15 text-accent-coral",
  student: "bg-muted text-muted-foreground",
};

export function useOpsStructure(mode: StructureMode): TreeNode {
  const { data, institution } = useStore();

  return useMemo(() => {
    const faculty = data.users.filter((u) => u.role === "faculty");
    const hods = data.users.filter((u) => u.role === "hod");
    const deans = data.users.filter((u) => u.role === "dean");

    const batchesForSubject = (subjectId: string) =>
      data.batches.filter((b) => b.subjectIds.includes(subjectId));

    const departmentNode = (deptId: string, deptName: string): TreeNode => {
      const hod = hods.find((h) => h.assignments.departmentIds?.includes(deptId));
      const deptFaculty = faculty.filter((f) => f.assignments.departmentIds?.includes(deptId));
      const deptSubjects = data.subjects.filter((s) => s.departmentId === deptId);
      const deptBatches = data.batches.filter((b) => b.departmentId === deptId);
      const unassigned = deptSubjects.filter(
        (s) => !deptFaculty.some((f) => f.assignments.subjectIds?.includes(s.id)),
      );

      const facultyNodes: TreeNode[] = deptFaculty.map((f) => {
        const subs = deptSubjects.filter((s) => f.assignments.subjectIds?.includes(s.id));
        return {
          id: `fac_${f.id}`,
          label: f.name,
          sub: f.email,
          kind: "faculty",
          chips: [{ text: `${subs.length} subject${subs.length === 1 ? "" : "s"}` }],
          warning: subs.length === 0 ? "No subjects assigned" : undefined,
          href: { to: "/ops/faculty/$facultyId", params: { facultyId: f.id } },
          children: subs.map((s) => {
            const bs = batchesForSubject(s.id);
            return {
              id: `fac_${f.id}_sub_${s.id}`,
              label: s.name,
              sub: s.code,
              kind: "subject" as const,
              chips: bs.map((b) => ({ text: b.name })),
              warning: bs.length === 0 ? "Not enrolled by any batch" : undefined,
              href: { to: "/ops/subjects/$subjectId", params: { subjectId: s.id } },
            };
          }),
        };
      });

      const unassignedNode: TreeNode[] = unassigned.length
        ? [
            {
              id: `dept_${deptId}_unassigned`,
              label: "Unassigned subjects",
              kind: "faculty",
              warning: `${unassigned.length} subject(s) have no faculty`,
              children: unassigned.map((s) => ({
                id: `un_${s.id}`,
                label: s.name,
                sub: s.code,
                kind: "subject" as const,
                warning: "No faculty assigned",
                href: { to: "/ops/subjects/$subjectId", params: { subjectId: s.id } },
              })),
            },
          ]
        : [];

      const batchNodes: TreeNode[] = deptBatches.map((b) => ({
        id: `dept_${deptId}_batch_${b.id}`,
        label: b.name,
        sub: `Year ${b.year}`,
        kind: "batch",
        chips: [
          { text: `${b.studentIds.length} students` },
          { text: `${b.subjectIds.length} subjects` },
        ],
        warning: b.studentIds.length === 0 ? "No students in this batch" : undefined,
        href: { to: "/ops/batches/$batchId", params: { batchId: b.id } },
      }));

      return {
        id: `dept_${deptId}`,
        label: deptName,
        kind: "department",
        chips: [
          { text: hod ? `HoD: ${hod.name}` : "No HoD", tone: hod ? "default" : "warn" },
          { text: `${deptFaculty.length} faculty` },
          { text: `${deptSubjects.length} subjects` },
          { text: `${deptBatches.length} batches` },
        ],
        warning: hod ? undefined : "No HoD assigned",
        href: { to: "/ops/departments/$deptId", params: { deptId } },
        children: [...facultyNodes, ...unassignedNode, ...batchNodes],
      };
    };

    if (mode === "batch") {
      return {
        id: "root",
        label: institution.name,
        sub: "Grouped by batch",
        kind: "institution",
        children: data.batches.map((b) => {
          const dept = data.departments.find((d) => d.id === b.departmentId);
          return {
            id: `b_${b.id}`,
            label: b.name,
            sub: dept ? `${dept.name} · Year ${b.year}` : `Year ${b.year}`,
            kind: "batch" as const,
            chips: [{ text: `${b.studentIds.length} students` }],
            warning: b.studentIds.length === 0 ? "No students in this batch" : undefined,
            href: { to: "/ops/batches/$batchId", params: { batchId: b.id } },
            children: b.subjectIds.map((sid) => {
              const s = data.subjects.find((x) => x.id === sid);
              const f = data.users.find(
                (u) => u.role === "faculty" && u.assignments.subjectIds?.includes(sid),
              );
              return {
                id: `b_${b.id}_s_${sid}`,
                label: s?.name ?? sid,
                sub: s?.code,
                kind: "subject" as const,
                chips: f ? [{ text: f.name }] : [{ text: "No faculty", tone: "warn" as const }],
                warning: f ? undefined : "No faculty assigned",
                href: s ? { to: "/ops/subjects/$subjectId", params: { subjectId: s.id } } : undefined,
              };
            }),
          };
        }),
      };
    }

    return {
      id: "root",
      label: institution.name,
      sub: `${data.schools.length} institutes · ${data.departments.length} departments`,
      kind: "institution",
      children: data.schools.map((sc) => {
        const dean = deans.find((d) => d.assignments.schoolIds?.includes(sc.id));
        const depts = data.departments.filter((d) => d.schoolId === sc.id);
        return {
          id: `sc_${sc.id}`,
          label: sc.name,
          kind: "school" as const,
          chips: [
            { text: dean ? `Dean: ${dean.name}` : "No dean", tone: dean ? "default" : "warn" },
            { text: `${depts.length} departments` },
          ],
          children: depts.map((d) => departmentNode(d.id, d.name)),
        };
      }),
    };
  }, [data, institution, mode]);
}

function matches(node: TreeNode, q: string): boolean {
  if (!q) return true;
  const hay = `${node.label} ${node.sub ?? ""}`.toLowerCase();
  if (hay.includes(q)) return true;
  return (node.children ?? []).some((c) => matches(c, q));
}

function NodeRow({
  node,
  depth,
  query,
  expandAll,
}: {
  node: TreeNode;
  depth: number;
  query: string;
  expandAll: boolean | null;
}) {
  const hasKids = !!node.children?.length;
  const [open, setOpen] = useState(expandAll === null ? depth < 2 : expandAll);
  const isOpen = query ? true : open;
  const Icon = KIND_ICON[node.kind];

  const visibleKids = (node.children ?? []).filter((c) => matches(c, query));

  const body = (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <span className={cn("flex h-7 w-7 shrink-0 items-center justify-center rounded-md", KIND_TONE[node.kind])}>
        <Icon className="h-3.5 w-3.5" />
      </span>
      <div className="min-w-0">
        <div className="truncate text-sm font-medium text-foreground">{node.label}</div>
        {node.sub && <div className="truncate text-[11px] text-muted-foreground">{node.sub}</div>}
      </div>
      <div className="ml-2 hidden flex-wrap items-center gap-1 sm:flex">
        {node.chips?.slice(0, 4).map((c, i) => (
          <Badge
            key={i}
            variant={c.tone === "warn" ? "destructive" : "secondary"}
            className="text-[10px] font-medium"
          >
            {c.text}
          </Badge>
        ))}
      </div>
      {node.warning && (
        <span className="ml-auto flex shrink-0 items-center gap-1 text-[11px] text-destructive">
          <AlertTriangle className="h-3 w-3" />
          <span className="hidden md:inline">{node.warning}</span>
        </span>
      )}
    </div>
  );

  return (
    <div className={cn(depth > 0 && "border-l pl-3 md:pl-4")}>
      <div className="flex items-center gap-1 py-1">
        <button
          onClick={() => setOpen((o) => !o)}
          disabled={!hasKids}
          aria-label={isOpen ? "Collapse" : "Expand"}
          className={cn(
            "flex h-5 w-5 shrink-0 items-center justify-center rounded text-muted-foreground transition-transform",
            !hasKids && "opacity-0",
            isOpen && "rotate-90",
          )}
        >
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
        {node.href ? (
          <Link
            to={node.href.to}
            params={node.href.params as never}
            className="flex min-w-0 flex-1 items-center rounded-lg px-2 py-1.5 transition-colors hover:bg-muted"
          >
            {body}
          </Link>
        ) : (
          <div className="flex min-w-0 flex-1 items-center px-2 py-1.5">{body}</div>
        )}
      </div>
      {hasKids && isOpen && (
        <div className="ml-2.5">
          {visibleKids.map((c) => (
            <NodeRow key={c.id} node={c} depth={depth + 1} query={query} expandAll={expandAll} />
          ))}
        </div>
      )}
    </div>
  );
}

export function StructureTree({
  root,
  query,
  expandAll,
}: {
  root: TreeNode;
  query: string;
  expandAll: boolean | null;
}) {
  const q = query.trim().toLowerCase();
  return (
    <div className="rounded-xl border bg-card p-3">
      <NodeRow node={root} depth={0} query={q} expandAll={expandAll} />
    </div>
  );
}
