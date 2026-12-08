import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStore, normalizeCode } from "@/data/mockStore";

const BLANK = {
  name: "",
  shortName: "",
  code: "",
  logoText: "",
  brandAccent: "#7c5cff",
  contactEmail: "",
  website: "",
};

/**
 * Onboards a brand new partner university. The tenant starts completely empty,
 * so we drop the user straight on the Setup checklist afterwards.
 */
export function NewInstitutionDialog({
  open,
  onOpenChange,
  stayHere,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Skip jumping to the setup checklist (used by Super Admin). */
  stayHere?: boolean;
}) {
  const { createInstitution, institutions } = useStore();
  const navigate = useNavigate();
  const [form, setForm] = useState(BLANK);
  const set = <K extends keyof typeof form>(k: K, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const nameOk = form.name.trim().length > 1;
  // Codes are suggested from the short name but stay editable.
  const suggestedCode = normalizeCode(form.shortName || form.name.slice(0, 6));
  const code = normalizeCode(form.code) || suggestedCode;
  const duplicateCode = code
    ? institutions.find((i) => (i.code || "").toUpperCase() === code)
    : undefined;

  const submit = () => {
    if (!nameOk) return;
    createInstitution({ ...form, code });
    toast.success(stayHere ? `${form.name.trim()} created` : `${form.name.trim()} created — start with the setup checklist`);
    setForm(BLANK);
    onOpenChange(false);
    if (!stayHere) navigate({ to: "/ops/setup", search: { tab: "start" } });
  };


  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) setForm(BLANK);
        onOpenChange(v);
      }}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a new partner</DialogTitle>
          <DialogDescription>
            Creates an empty partner tenant. Nothing is copied from other partners — you
            will be taken to the setup checklist to build it up or bulk import.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label>Partner name</Label>
            <Input
              autoFocus
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Riverside Institute of Technology"
            />
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2 grid gap-1.5">
              <Label>Short name</Label>
              <Input
                value={form.shortName}
                onChange={(e) => set("shortName", e.target.value)}
                placeholder="Riverside"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Initials</Label>
              <Input
                maxLength={3}
                value={form.logoText}
                onChange={(e) => set("logoText", e.target.value.toUpperCase())}
                placeholder="RIT"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Partner code</Label>
            <Input
              value={form.code}
              onChange={(e) => set("code", e.target.value.toUpperCase())}
              placeholder={suggestedCode || "RIT"}
            />
            <p className="text-xs text-muted-foreground">
              Shown under the partner name everywhere, and used as the start of every campus code
              {code ? ` (for example ${code}-MAIN).` : "."}
            </p>
            {duplicateCode && (
              <p className="text-xs text-destructive">
                {duplicateCode.name} already uses {code}. Pick a different code so the two are easy to tell apart.
              </p>
            )}
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-1.5">
              <Label>Brand colour</Label>
              <Input
                type="color"
                className="h-10 p-1"
                value={form.brandAccent}
                onChange={(e) => set("brandAccent", e.target.value)}
              />
            </div>
            <div className="col-span-2 grid gap-1.5">
              <Label>Contact email</Label>
              <Input
                type="email"
                value={form.contactEmail}
                onChange={(e) => set("contactEmail", e.target.value)}
                placeholder="ops@university.edu"
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Website</Label>
            <Input
              value={form.website}
              onChange={(e) => set("website", e.target.value)}
              placeholder="https://university.edu"
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!nameOk} onClick={submit}>Create partner</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
