import { useProfile } from "../../profile-store";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Plus, Trash2 } from "lucide-react";
import type { Education } from "../../schemas";

export function ProjectsStep() {
  const { education, setEducation } = useProfile();
  const set = (patch: Partial<Education>) => setEducation({ ...education, ...patch });

  const projects = education.projects;
  const certs = education.certifications;

  return (
    <div className="space-y-6">
      <Group
        label="Projects"
        onAdd={() => set({ projects: [...projects, { title: "", description: "", link: "" }] })}
      >
        {projects.length === 0 ? (
          <Empty text="Add a project to showcase your work." />
        ) : (
          projects.map((p, i) => (
            <Card key={i} onRemove={() => set({ projects: projects.filter((_, x) => x !== i) })}>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <Input placeholder="Title" value={p.title} onChange={(e) => set({ projects: projects.map((x, idx) => idx === i ? { ...x, title: e.target.value } : x) })} />
                <Input placeholder="Link" value={p.link} onChange={(e) => set({ projects: projects.map((x, idx) => idx === i ? { ...x, link: e.target.value } : x) })} />
              </div>
              <Textarea
                rows={2}
                placeholder="One-line description"
                value={p.description}
                onChange={(e) => set({ projects: projects.map((x, idx) => idx === i ? { ...x, description: e.target.value } : x) })}
                className="mt-2"
              />
            </Card>
          ))
        )}
      </Group>

      <Group
        label="Certifications"
        onAdd={() => set({ certifications: [...certs, { name: "", issuer: "", year: "" }] })}
      >
        {certs.length === 0 ? (
          <Empty text="Add certifications you've earned." />
        ) : (
          certs.map((c, i) => (
            <Card key={i} onRemove={() => set({ certifications: certs.filter((_, x) => x !== i) })}>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                <Input placeholder="Name" value={c.name} onChange={(e) => set({ certifications: certs.map((x, idx) => idx === i ? { ...x, name: e.target.value } : x) })} />
                <Input placeholder="Issuer" value={c.issuer} onChange={(e) => set({ certifications: certs.map((x, idx) => idx === i ? { ...x, issuer: e.target.value } : x) })} />
                <Input placeholder="Year" value={c.year} onChange={(e) => set({ certifications: certs.map((x, idx) => idx === i ? { ...x, year: e.target.value } : x) })} />
              </div>
            </Card>
          ))
        )}
      </Group>
    </div>
  );
}

function Group({ label, onAdd, children }: { label: string; onAdd: () => void; children: React.ReactNode }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">{label}</Label>
        <Button type="button" variant="ghost" size="sm" onClick={onAdd}>
          <Plus className="mr-1 h-3 w-3" /> Add
        </Button>
      </div>
      <div className="space-y-2">{children}</div>
    </div>
  );
}

function Card({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <div className="animate-fade-in rounded-xl border border-border/60 bg-card/60 p-3">
      <div className="flex items-start gap-2">
        <div className="flex-1">{children}</div>
        <Button type="button" variant="ghost" size="icon" onClick={onRemove} aria-label="Remove">
          <Trash2 className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className="text-xs text-muted-foreground">{text}</p>;
}
