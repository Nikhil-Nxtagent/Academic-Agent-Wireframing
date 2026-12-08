import { useProfile } from "../../profile-store";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { TagInput } from "../../tag-input";
import { INDUSTRY_OPTIONS, type Goals } from "../../schemas";
import { cn } from "@/lib/utils";

const STUDIES = ["None", "Masters", "PhD", "MBA"] as const;

export function GoalsStep() {
  const { goals, setGoals } = useProfile();
  const set = (patch: Partial<Goals>) => setGoals({ ...goals, ...patch });

  const toggleIndustry = (i: string) => {
    const next = goals.industries.includes(i)
      ? goals.industries.filter((x) => x !== i)
      : [...goals.industries, i];
    set({ industries: next });
  };

  return (
    <div className="space-y-5">
      <Field label="Target role">
        <Input value={goals.targetRole} onChange={(e) => set({ targetRole: e.target.value })} placeholder="e.g. Product Manager" />
      </Field>

      <Field label="Target industries">
        <div className="flex flex-wrap gap-1.5">
          {INDUSTRY_OPTIONS.map((i) => {
            const active = goals.industries.includes(i);
            return (
              <button
                key={i}
                type="button"
                onClick={() => toggleIndustry(i)}
                className={cn(
                  "rounded-full border px-3 py-1 text-xs transition-colors",
                  active
                    ? "border-[var(--accent-purple)] bg-[var(--accent-purple)] text-primary-foreground"
                    : "border-input hover:bg-muted",
                )}
              >
                {i}
              </button>
            );
          })}
        </div>
      </Field>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Higher studies plan">
          <div className="flex gap-1">
            {STUDIES.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => set({ higherStudies: s })}
                className={cn(
                  "flex-1 rounded-md border px-2 py-1.5 text-xs transition-colors",
                  goals.higherStudies === s
                    ? "border-[var(--accent-purple)] bg-[var(--accent-purple)] text-primary-foreground"
                    : "border-input hover:bg-muted",
                )}
              >
                {s}
              </button>
            ))}
          </div>
        </Field>
        <Field label="Target country (for studies)">
          <Input value={goals.studiesCountry} onChange={(e) => set({ studiesCountry: e.target.value })} />
        </Field>
      </div>

      <Field label="Dream companies">
        <TagInput value={goals.dreamCompanies} onChange={(v) => set({ dreamCompanies: v })} placeholder="e.g. Google" />
      </Field>

      <Field label="Target salary range (optional)">
        <Input value={goals.salaryRange} onChange={(e) => set({ salaryRange: e.target.value })} placeholder="e.g. ₹15–25 LPA" />
      </Field>

      <Field label="1-year goal">
        <Textarea rows={3} value={goals.oneYearGoal} onChange={(e) => set({ oneYearGoal: e.target.value })} />
      </Field>
      <Field label="5-year goal">
        <Textarea rows={3} value={goals.fiveYearGoal} onChange={(e) => set({ fiveYearGoal: e.target.value })} />
      </Field>

      <Field label="Skills to build">
        <TagInput value={goals.skillsToBuild} onChange={(v) => set({ skillsToBuild: v })} placeholder="e.g. SQL" />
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
