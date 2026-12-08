import { useRef } from "react";
import { Upload, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useProfile } from "../../profile-store";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import type { Basics } from "../../schemas";

const MAX_BYTES = 2 * 1024 * 1024;

export function BasicsStep() {
  const { basics, setBasics } = useProfile();
  const set = (patch: Partial<Basics>) => setBasics({ ...basics, ...patch });
  const fileRef = useRef<HTMLInputElement>(null);

  const onPick = (file: File | null) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error("Please choose an image file");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("Image must be under 2 MB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => set({ photoUrl: String(reader.result) });
    reader.onerror = () => toast.error("Could not read that file");
    reader.readAsDataURL(file);
  };

  const initial = basics.fullName?.[0]?.toUpperCase() ?? "?";

  return (
    <div className="space-y-6">
      {/* Photo uploader */}
      <div className="flex items-center gap-4">
        <div
          className="grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-2xl border-2 border-white bg-[var(--accent-purple-soft)] text-2xl font-semibold text-[var(--accent-purple)] ring-1 ring-inset ring-border shadow-sm"
          style={
            basics.photoUrl
              ? { backgroundImage: `url(${basics.photoUrl})`, backgroundSize: "cover", backgroundPosition: "center" }
              : undefined
          }
        >
          {!basics.photoUrl && initial}
        </div>
        <div className="flex flex-col gap-2">
          <Label className="text-xs text-muted-foreground">Profile picture</Label>
          <div className="flex flex-wrap gap-2">
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={(e) => onPick(e.target.files?.[0] ?? null)}
            />
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => fileRef.current?.click()}
            >
              <Upload className="mr-1.5 h-3.5 w-3.5" />
              {basics.photoUrl ? "Change photo" : "Upload photo"}
            </Button>
            {basics.photoUrl && (
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => set({ photoUrl: "" })}
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                Remove
              </Button>
            )}
          </div>
          <p className="text-[11px] text-muted-foreground">JPG or PNG, up to 2 MB.</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <Field label="Full name">
          <Input value={basics.fullName} onChange={(e) => set({ fullName: e.target.value })} placeholder="Manasa Penumetcha" />
        </Field>
        <Field label="Preferred name">
          <Input value={basics.preferredName} onChange={(e) => set({ preferredName: e.target.value })} placeholder="Manasa" />
        </Field>
        <Field label="Email">
          <Input type="email" value={basics.email} onChange={(e) => set({ email: e.target.value })} placeholder="you@univ.edu" />
        </Field>
        <Field label="Phone">
          <Input value={basics.phone} onChange={(e) => set({ phone: e.target.value })} placeholder="+91 …" />
        </Field>
        <Field label="University" className="sm:col-span-2">
          <Input value={basics.university} onChange={(e) => set({ university: e.target.value })} />
        </Field>
        <Field label="Program / Major">
          <Input value={basics.program} onChange={(e) => set({ program: e.target.value })} placeholder="BTech CSE" />
        </Field>
        <Field label="Current year">
          <Input value={basics.year} onChange={(e) => set({ year: e.target.value })} placeholder="3" />
        </Field>
        <Field label="Expected graduation">
          <Input value={basics.graduation} onChange={(e) => set({ graduation: e.target.value })} placeholder="2027" />
        </Field>
        <Field label="City">
          <Input value={basics.city} onChange={(e) => set({ city: e.target.value })} />
        </Field>
        <Field label="Country">
          <Input value={basics.country} onChange={(e) => set({ country: e.target.value })} />
        </Field>
      </div>
    </div>
  );
}

function Field({ label, children, className }: { label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={`space-y-1.5 ${className ?? ""}`}>
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}
