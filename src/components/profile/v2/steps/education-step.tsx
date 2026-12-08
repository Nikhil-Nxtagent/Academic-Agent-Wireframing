import { useProfile } from "../../profile-store";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { TagInput } from "../../tag-input";
import { cn } from "@/lib/utils";
import type { Education } from "../../schemas";

export function EducationStep() {
  const { education, setEducation } = useProfile();
  const set = (patch: Partial<Education>) => setEducation({ ...education, ...patch });

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Field label="10th %"><Input value={education.tenth} onChange={(e) => set({ tenth: e.target.value })} /></Field>
        <Field label="12th %"><Input value={education.twelfth} onChange={(e) => set({ twelfth: e.target.value })} /></Field>
        <Field label="CGPA"><Input value={education.cgpa} onChange={(e) => set({ cgpa: e.target.value })} /></Field>
        <Field label="Scale">
          <div className="flex gap-1">
            {(["10", "4"] as const).map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => set({ cgpaScale: s })}
                className={cn(
                  "flex-1 rounded-md border px-2 py-1.5 text-sm transition-colors",
                  education.cgpaScale === s
                    ? "border-[var(--accent-purple)] bg-[var(--accent-purple)] text-primary-foreground"
                    : "border-input hover:bg-muted",
                )}
              >
                /{s}
              </button>
            ))}
          </div>
        </Field>
      </div>

      <Field label="Key courses">
        <TagInput
          value={education.courses}
          onChange={(v) => set({ courses: v })}
          placeholder="e.g. Algorithms"
        />
      </Field>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
