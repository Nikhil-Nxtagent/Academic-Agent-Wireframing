import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { BookOpen, Link2, Target, Users, Layers } from "lucide-react";
import { SectionCard } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Slider } from "@/components/ui/slider";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { useStore, batchSubjectTeachers, type BloomAxisKey, type SubjectMeta } from "@/data/mockStore";
import { MultiSelect } from "@/components/ops/ops-ui";
import { academicTerms } from "@/components/academic/mock-data";

const BLOOM: { key: BloomAxisKey; label: string }[] = [
  { key: "remember", label: "Remember" },
  { key: "understand", label: "Understand" },
  { key: "apply", label: "Apply" },
  { key: "analyze", label: "Analyze" },
  { key: "evaluate", label: "Evaluate" },
];


export function SubjectSetupTab({ subjectId }: { subjectId: string }) {
  const { data, saveSubjectMeta, setSubjectFaculty, setSubjectBatchFaculty } = useStore();
  const existing = data.subjectMeta.find((m) => m.subjectId === subjectId);
  const subject = data.subjects.find((s) => s.id === subjectId);
  const team = subject?.facultyIds ?? (subject?.facultyId ? [subject.facultyId] : []);
  const enrolledBatches = data.batches.filter((b) => b.subjectIds.includes(subjectId));
  const facultyOptions = data.users
        .map((u) => ({ value: u.id, label: u.name }));

  const [form, setForm] = useState<SubjectMeta>(
    existing ?? {
      subjectId,
      credits: 4,
      type: "core",
      description: "",
      outcomes: [],
      bloomTargets: { remember: 80, understand: 70, apply: 80, analyze: 65, evaluate: 60 },
    },
  );
  const [outcomeText, setOutcomeText] = useState((existing?.outcomes ?? []).join("\n"));

  const set = <K extends keyof SubjectMeta>(k: K, v: SubjectMeta[K]) =>
    setForm((f) => ({ ...f, [k]: v }));

  const save = () => {
    saveSubjectMeta(subjectId, {
      ...form,
      outcomes: outcomeText.split("\n").map((s) => s.trim()).filter(Boolean),
    });
    toast.success("Subject setup saved");
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <SectionCard title="Teaching team" icon={<Users className="h-4 w-4" />} iconTone="purple">
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">
            Everyone who teaches this subject. All teachers are equal — add as many as you need.
          </p>
          <MultiSelect
            options={facultyOptions}
            value={team}
            onChange={(ids) => setSubjectFaculty(subjectId, ids)}
            placeholder="Add teachers"
            emptyLabel="No teacher assigned"
            ariaLabel="Edit teaching team"
          />
        </div>
      </SectionCard>

      <SectionCard title="Teachers by batch" icon={<Layers className="h-4 w-4" />} iconTone="green">
        <div className="grid gap-3">
          <p className="text-sm text-muted-foreground">
            Who teaches this subject to each batch. A batch left blank has no teacher assigned.
          </p>
          {enrolledBatches.length === 0 && (
            <p className="text-sm text-muted-foreground">No batch is enrolled in this subject yet.</p>
          )}
          <ul className="space-y-3">
            {enrolledBatches.map((b) => {
              const batchTeachers = batchSubjectTeachers(data, subjectId, b.id).map((u) => u.id);
              return (
                <li key={b.id} className="rounded-lg border p-3">
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <Link
                      to="/ops/batches/$batchId"
                      params={{ batchId: b.id }}
                      className="text-sm font-medium hover:text-accent-purple"
                    >
                      {b.name} · {b.year}
                    </Link>
                    {batchTeachers.length === 0 && (
                      <span className="text-xs font-medium text-amber-600">No teacher assigned</span>
                    )}
                  </div>
                  <MultiSelect
                    options={facultyOptions}
                    value={batchTeachers}
                    onChange={(ids) => setSubjectBatchFaculty(subjectId, b.id, ids)}
                    placeholder="Assign teachers"
                    emptyLabel="No teacher assigned"
                    ariaLabel={`Teachers for ${b.name}`}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      </SectionCard>

      <SectionCard title="Subject details" icon={<BookOpen className="h-4 w-4" />}>
        <div className="grid gap-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="grid gap-1.5">
              <Label className="text-xs uppercase text-muted-foreground">Credits</Label>
              <Input type="number" value={form.credits} onChange={(e) => set("credits", Number(e.target.value))} />
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs uppercase text-muted-foreground">Type</Label>
              <Select value={form.type} onValueChange={(v) => set("type", v as SubjectMeta["type"])}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="core">Core</SelectItem>
                  <SelectItem value="elective">Elective</SelectItem>
                  <SelectItem value="lab">Lab</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs uppercase text-muted-foreground">Description</Label>
            <Textarea rows={3} value={form.description} onChange={(e) => set("description", e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs uppercase text-muted-foreground">Learning outcomes (one per line)</Label>
            <Textarea rows={4} value={outcomeText} onChange={(e) => setOutcomeText(e.target.value)} />
          </div>
        </div>
      </SectionCard>

      <div className="grid gap-4 content-start">

        <SectionCard title="Bloom's targets" icon={<Target className="h-4 w-4" />} iconTone="purple">
          <div className="grid gap-4">
            {BLOOM.map((b) => (
              <div key={b.key} className="grid gap-1.5">
                <div className="flex items-center justify-between text-sm">
                  <span>{b.label}</span>
                  <span className="font-medium text-muted-foreground">{form.bloomTargets[b.key]}%</span>
                </div>
                <Slider
                  value={[form.bloomTargets[b.key]]}
                  min={0}
                  max={100}
                  step={5}
                  onValueChange={([v]) =>
                    set("bloomTargets", { ...form.bloomTargets, [b.key]: v })
                  }
                />
              </div>
            ))}
          </div>
        </SectionCard>
      </div>

      <div className="lg:col-span-2">
        <Button onClick={save}>Save subject setup</Button>
      </div>
    </div>
  );
}
