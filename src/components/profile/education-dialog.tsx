import { type ReactNode } from "react";
import { ProfileFormDialog } from "./profile-form-dialog";
import { educationSchema, type Education, type Certification, type Project } from "./schemas";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { TagInput } from "./tag-input";
import { Plus, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  value: Education;
  onSave: (v: Education) => void;
};

export function EducationDialog({ open, onOpenChange, value, onSave }: Props) {
  return (
    <ProfileFormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Education & past performance"
      description="Your academics, courses, certifications, and links."
      schema={educationSchema}
      defaultValues={value}
      onSubmit={onSave}
    >
      {(form) => {
        const courses = form.watch("courses") ?? [];
        const certs = form.watch("certifications") ?? [];
        const projects = form.watch("projects") ?? [];
        const scale = form.watch("cgpaScale");

        return (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <FormField control={form.control} name="tenth" render={({ field }) => (
                <FormItem><FormLabel>10th %</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="twelfth" render={({ field }) => (
                <FormItem><FormLabel>12th %</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="cgpa" render={({ field }) => (
                <FormItem><FormLabel>CGPA</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
              <div className="space-y-2">
                <Label>Scale</Label>
                <div className="flex gap-1">
                  {(["10", "4"] as const).map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => form.setValue("cgpaScale", s, { shouldDirty: true })}
                      className={cn(
                        "flex-1 rounded-md border px-2 py-1.5 text-sm transition-colors",
                        scale === s ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-muted",
                      )}
                    >
                      /{s}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <FormField control={form.control} name="courses" render={() => (
              <FormItem>
                <FormLabel>Key courses</FormLabel>
                <FormControl>
                  <TagInput
                    value={courses}
                    onChange={(v) => form.setValue("courses", v, { shouldDirty: true })}
                    placeholder="e.g. Algorithms"
                  />
                </FormControl>
              </FormItem>
            )} />

            <Repeater
              label="Certifications"
              items={certs}
              onAdd={() => form.setValue("certifications", [...certs, { name: "", issuer: "", year: "" }], { shouldDirty: true })}
              onRemove={(i) => form.setValue("certifications", certs.filter((_, idx) => idx !== i), { shouldDirty: true })}
              renderItem={(cert: Certification, i: number) => (
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <Input placeholder="Name" value={cert.name} onChange={(e) => updateAt(form, "certifications", certs, i, { name: e.target.value })} />
                  <Input placeholder="Issuer" value={cert.issuer} onChange={(e) => updateAt(form, "certifications", certs, i, { issuer: e.target.value })} />
                  <Input placeholder="Year" value={cert.year} onChange={(e) => updateAt(form, "certifications", certs, i, { year: e.target.value })} />
                </div>
              )}
            />

            <Repeater
              label="Projects"
              items={projects}
              onAdd={() => form.setValue("projects", [...projects, { title: "", description: "", link: "" }], { shouldDirty: true })}
              onRemove={(i) => form.setValue("projects", projects.filter((_, idx) => idx !== i), { shouldDirty: true })}
              renderItem={(p: Project, i: number) => (
                <div className="space-y-2">
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <Input placeholder="Title" value={p.title} onChange={(e) => updateAt(form, "projects", projects, i, { title: e.target.value })} />
                    <Input placeholder="Link" value={p.link} onChange={(e) => updateAt(form, "projects", projects, i, { link: e.target.value })} />
                  </div>
                  <Textarea placeholder="One-line description" rows={2} value={p.description} onChange={(e) => updateAt(form, "projects", projects, i, { description: e.target.value })} />
                </div>
              )}
            />

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <FormField control={form.control} name="linkedin" render={({ field }) => (
                <FormItem><FormLabel>LinkedIn</FormLabel><FormControl><Input {...field} placeholder="https://linkedin.com/in/…" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="github" render={({ field }) => (
                <FormItem><FormLabel>GitHub</FormLabel><FormControl><Input {...field} placeholder="https://github.com/…" /></FormControl><FormMessage /></FormItem>
              )} />
              <FormField control={form.control} name="portfolio" render={({ field }) => (
                <FormItem><FormLabel>Portfolio</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
            </div>
          </div>
        );
      }}
    </ProfileFormDialog>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function updateAt(form: any, key: string, items: any[], i: number, patch: any) {
  const next = items.map((it, idx) => (idx === i ? { ...it, ...patch } : it));
  form.setValue(key, next, { shouldDirty: true });
}

type RepeaterProps<T> = {
  label: string;
  items: T[];
  onAdd: () => void;
  onRemove: (i: number) => void;
  renderItem: (item: T, i: number) => ReactNode;
};

function Repeater<T>({ label, items, onAdd, onRemove, renderItem }: RepeaterProps<T>) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium">{label}</span>
        <Button type="button" variant="ghost" size="sm" onClick={onAdd}>
          <Plus className="mr-1 h-3 w-3" /> Add
        </Button>
      </div>
      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground">None added yet.</p>
      ) : (
        <div className="space-y-3">
          {items.map((it, i) => (
            <div key={i} className="rounded-md border border-border p-3">
              <div className="flex items-start gap-2">
                <div className="flex-1">{renderItem(it, i)}</div>
                <Button type="button" variant="ghost" size="icon" onClick={() => onRemove(i)} aria-label="Remove">
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

