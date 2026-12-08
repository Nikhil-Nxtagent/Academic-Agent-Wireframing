import { ProfileFormDialog } from "./profile-form-dialog";
import { goalsSchema, type Goals, INDUSTRY_OPTIONS } from "./schemas";
import { FormField, FormItem, FormLabel, FormControl, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { TagInput } from "./tag-input";
import { cn } from "@/lib/utils";

type Props = {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  value: Goals;
  onSave: (v: Goals) => void;
};

const STUDIES = ["None", "Masters", "PhD", "MBA"] as const;

export function GoalsDialog({ open, onOpenChange, value, onSave }: Props) {
  return (
    <ProfileFormDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Future goals & aspirations"
      description="Where do you want to be? We use this to shape your plan."
      schema={goalsSchema}
      defaultValues={value}
      onSubmit={onSave}
    >
      {(form) => {
        const industries = form.watch("industries") ?? [];
        const studies = form.watch("higherStudies");
        const dream = form.watch("dreamCompanies") ?? [];
        const skills = form.watch("skillsToBuild") ?? [];

        const toggleIndustry = (i: string) => {
          const next = industries.includes(i) ? industries.filter((x) => x !== i) : [...industries, i];
          form.setValue("industries", next, { shouldDirty: true });
        };

        return (
          <div className="space-y-5">
            <FormField control={form.control} name="targetRole" render={({ field }) => (
              <FormItem><FormLabel>Target role</FormLabel><FormControl><Input {...field} placeholder="e.g. Product Manager" /></FormControl><FormMessage /></FormItem>
            )} />

            <div className="space-y-2">
              <Label>Target industries</Label>
              <div className="flex flex-wrap gap-1.5">
                {INDUSTRY_OPTIONS.map((i) => {
                  const active = industries.includes(i);
                  return (
                    <button
                      key={i}
                      type="button"
                      onClick={() => toggleIndustry(i)}
                      className={cn(
                        "rounded-full border px-3 py-1 text-xs transition-colors",
                        active ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-muted",
                      )}
                    >
                      {i}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label>Higher studies plan</Label>
                <div className="flex gap-1">
                  {STUDIES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => form.setValue("higherStudies", s, { shouldDirty: true })}
                      className={cn(
                        "flex-1 rounded-md border px-2 py-1.5 text-xs transition-colors",
                        studies === s ? "border-primary bg-primary text-primary-foreground" : "border-input hover:bg-muted",
                      )}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>
              <FormField control={form.control} name="studiesCountry" render={({ field }) => (
                <FormItem><FormLabel>Target country (for studies)</FormLabel><FormControl><Input {...field} /></FormControl><FormMessage /></FormItem>
              )} />
            </div>

            <div className="space-y-2">
              <Label>Dream companies</Label>
              <TagInput
                value={dream}
                onChange={(v) => form.setValue("dreamCompanies", v, { shouldDirty: true })}
                placeholder="e.g. Google"
              />
            </div>

            <FormField control={form.control} name="salaryRange" render={({ field }) => (
              <FormItem><FormLabel>Target salary range (optional)</FormLabel><FormControl><Input {...field} placeholder="e.g. ₹15–25 LPA" /></FormControl><FormMessage /></FormItem>
            )} />

            <FormField control={form.control} name="oneYearGoal" render={({ field }) => (
              <FormItem><FormLabel>1-year goal</FormLabel><FormControl><Textarea rows={3} {...field} /></FormControl><FormMessage /></FormItem>
            )} />
            <FormField control={form.control} name="fiveYearGoal" render={({ field }) => (
              <FormItem><FormLabel>5-year goal</FormLabel><FormControl><Textarea rows={3} {...field} /></FormControl><FormMessage /></FormItem>
            )} />

            <div className="space-y-2">
              <Label>Skills to build</Label>
              <TagInput
                value={skills}
                onChange={(v) => form.setValue("skillsToBuild", v, { shouldDirty: true })}
                placeholder="e.g. SQL"
              />
            </div>
          </div>
        );
      }}
    </ProfileFormDialog>
  );
}
