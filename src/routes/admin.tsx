import { createFileRoute, useSearch } from "@tanstack/react-router";
import { useEffect } from "react";
import { z } from "zod";
import { StoreProvider, useStore, type Role } from "@/data/mockStore";
import { AdminShell } from "@/components/admin/AdminShell";

const searchSchema = z.object({
  role: z.enum(["faculty", "hod", "dean"]).optional(),
});

export const Route = createFileRoute("/admin")({
  head: () => ({ meta: [{ title: "Admin — Academic Agent" }] }),
  ssr: false,
  validateSearch: searchSchema,
  component: AdminLayout,
});

function RoleSync() {
  const { role } = useSearch({ from: "/admin" });
  const { data, currentUser, setCurrentUserId } = useStore();
  useEffect(() => {
    if (!role) return;
    if (currentUser.role === role) return;
    const u = data.users.find((u) => u.role === role);
    if (u) setCurrentUserId(u.id);
  }, [role, currentUser.role, data.users, setCurrentUserId]);
  return null;
}

function AdminLayout() {
  const { role } = useSearch({ from: "/admin" });
  return (
    <StoreProvider initialRole={(role as Role) ?? "faculty"}>
      <RoleSync />
      <AdminShell />
    </StoreProvider>
  );
}
