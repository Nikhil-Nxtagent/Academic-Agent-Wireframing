import { Badge } from "@/components/ui/badge";
import { schoolDeanIds, type AdminUser, type StoreData } from "@/data/mockStore";

export type StaffRoleTag = { label: string; source: string };

/**
 * A staff member only carries a role tag once they actually hold a post:
 * head of a department, or dean of an institute. Everyone else is plain
 * faculty and shows no tag at all — roles come from assignment, never from
 * the create form.
 */
export function roleTag(user: AdminUser, data: StoreData): StaffRoleTag | null {
  const deanOf = data.schools.filter((s) => schoolDeanIds(s).includes(user.id));
  if (deanOf.length > 0) {
    return { label: "Dean", source: deanOf.map((s) => s.name).join(", ") };
  }
  const hodOf = data.departments.filter((d) => d.hodId === user.id);
  if (hodOf.length > 0) {
    return { label: "Head of Department", source: hodOf.map((d) => d.name).join(", ") };
  }
  // Fall back to the stored role for records that predate back-references.
  if (user.role === "dean") return { label: "Dean", source: "" };
  if (user.role === "hod") return { label: "Head of Department", source: "" };
  return null;
}

/** Badge for the role a person holds; renders nothing for plain faculty. */
export function RoleTag({
  user,
  data,
  withSource = false,
  className,
}: {
  user: AdminUser;
  data: StoreData;
  /** Append the department / institute the post belongs to. */
  withSource?: boolean;
  className?: string;
}) {
  const tag = roleTag(user, data);
  if (!tag) return null;
  return (
    <Badge variant="secondary" className={className} title={tag.source || undefined}>
      {tag.label}
      {withSource && tag.source ? ` · ${tag.source}` : ""}
    </Badge>
  );
}

/** Short one-line role text, e.g. for select options. Empty for plain faculty. */
export function roleTagLabel(user: AdminUser, data: StoreData): string {
  return roleTag(user, data)?.label ?? "";
}

/** "Assistant Professor" style title, captured for reference only. */
export function designationOf(user: AdminUser): string {
  return user.designation?.trim() ?? "";
}
