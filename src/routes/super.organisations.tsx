import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus } from "lucide-react";
import { toast } from "sonner";
import { useStore } from "@/data/mockStore";
import { useAccess } from "@/lib/access";
import { Button } from "@/components/ui/button";
import { NewInstitutionDialog } from "@/components/ops/NewInstitutionDialog";
import { OrgEditDialog } from "@/components/super/OrgEditDialog";
import { AssignDialog, OrgCard, PageHeader, Pager, SearchBox, usePagedSearch } from "@/components/super/super-ui";

export const Route = createFileRoute("/super/organisations")({
  head: () => ({
    meta: [
      { title: "Organisations — Super Admin" },
      { name: "description", content: "Create, edit, activate and assign admins to organisations." },
      { property: "og:title", content: "Organisations — Super Admin" },
      { property: "og:description", content: "Manage organisations and assign admins with access controls." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OrganisationsPage,
});

function OrganisationsPage() {
  const { institutions, deleteInstitution, activeInstitutionId, setActiveInstitutionId } = useStore();
  const access = useAccess();
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [assigning, setAssigning] = useState<{ orgId: string; adminId?: string } | null>(null);
  const list = usePagedSearch(institutions, (i) => [i.name, i.shortName, i.code]);

  const remove = (id: string, name: string) => {
    if (!window.confirm(`Delete ${name}? Admins assigned to it will be unassigned.`)) return;
    deleteInstitution(id);
    access.removeOrg(id);
    if (activeInstitutionId === id) {
      const next = institutions.find((i) => i.id !== id);
      if (next) setActiveInstitutionId(next.id);
    }
    toast.success(`${name} deleted`);
  };

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-6">
      <PageHeader
        title="Organisation"
        subtitle="Create and edit organisations, switch them on or off, and assign admins with access controls."
        actions={<Button onClick={() => setCreating(true)}><Plus className="mr-1.5 h-4 w-4" /> New organisation</Button>}
      />
      <SearchBox value={list.query} onChange={list.setQuery} placeholder="Search organisations by name or code…" />
      <div className="space-y-4">
        {list.pageItems.length === 0 && (
          <div className="rounded-xl border bg-card p-6 text-center text-sm text-muted-foreground">No organisations match "{list.query}".</div>
        )}
        {list.pageItems.map((inst) => (
          <OrgCard
            key={inst.id}
            inst={inst}
            manage
            onEdit={() => setEditing(inst.id)}
            onDelete={() => remove(inst.id, inst.name)}
            onAssign={() => setAssigning({ orgId: inst.id })}
            onChangeAccess={(adminId) => setAssigning({ orgId: inst.id, adminId })}
          />
        ))}
      </div>
      <Pager {...list} total={list.filtered.length} noun="organisations" />

      <NewInstitutionDialog open={creating} onOpenChange={setCreating} stayHere />
      {editing && <OrgEditDialog id={editing} onClose={() => setEditing(null)} />}
      {assigning && <AssignDialog {...assigning} onClose={() => setAssigning(null)} />}
    </div>
  );
}
