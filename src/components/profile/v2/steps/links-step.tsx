import { useProfile } from "../../profile-store";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Linkedin, Github, Globe } from "lucide-react";
import type { Education } from "../../schemas";

export function LinksStep() {
  const { education, setEducation } = useProfile();
  const set = (patch: Partial<Education>) => setEducation({ ...education, ...patch });

  return (
    <div className="space-y-4">
      <Row icon={Linkedin} label="LinkedIn" value={education.linkedin} onChange={(v) => set({ linkedin: v })} placeholder="https://linkedin.com/in/…" />
      <Row icon={Github} label="GitHub" value={education.github} onChange={(v) => set({ github: v })} placeholder="https://github.com/…" />
      <Row icon={Globe} label="Portfolio" value={education.portfolio} onChange={(v) => set({ portfolio: v })} placeholder="https://your-site.com" />
    </div>
  );
}

function Row({
  icon: Icon, label, value, onChange, placeholder,
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div className="space-y-1.5">
      <Label className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5 text-[var(--accent-purple)]" />
        {label}
      </Label>
      <Input value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} />
    </div>
  );
}
