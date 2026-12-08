import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useStore, buildCampusCode, normalizeCode, type Campus } from "@/data/mockStore";

const BLANK = { name: "", code: "", city: "", contactEmail: "" };

/**
 * Creates or edits a campus of the active partner. The campus code always
 * starts with the partner code, so the two can never drift apart.
 */
export function NewCampusDialog({
  open,
  onOpenChange,
  campus,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  /** Editing an existing campus; omit to create a new one. */
  campus?: Campus | null;
}) {
  const { saveCampus, institution, campuses } = useStore();
  const partnerCode = institution.code || institution.shortName || "PTR";
  const [form, setForm] = useState(BLANK);

  useEffect(() => {
    if (!open) return;
    setForm(
      campus
        ? {
            name: campus.name,
            // Show only the part after the partner prefix; the prefix is fixed.
            code: campus.code.replace(new RegExp(`^${normalizeCode(partnerCode)}-?`), ""),
            city: campus.city ?? "",
            contactEmail: campus.contactEmail ?? "",
          }
        : BLANK,
    );
  }, [open, campus, partnerCode]);

  const set = <K extends keyof typeof form>(k: K, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const nameOk = form.name.trim().length > 1;
  const fullCode = buildCampusCode(partnerCode, form.code || form.name);
  const duplicate = campuses.find((c) => c.code === fullCode && c.id !== campus?.id);

  const submit = () => {
    if (!nameOk || duplicate) return;
    saveCampus({ id: campus?.id, name: form.name.trim(), code: form.code || form.name, city: form.city, contactEmail: form.contactEmail });
    toast.success(campus ? `${form.name.trim()} updated` : `${form.name.trim()} added as ${fullCode}`);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{campus ? "Edit campus" : "New campus"}</DialogTitle>
          <DialogDescription>
            A campus sits under {institution.name}. Institutes, departments and everything below
            them belong to one campus.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label>Campus name</Label>
            <Input
              autoFocus
              value={form.name}
              onChange={(e) => set("name", e.target.value)}
              placeholder="Vijayawada Campus"
            />
          </div>
          <div className="grid gap-1.5">
            <Label>Campus code</Label>
            <div className="flex items-center gap-2">
              <span className="rounded-md border bg-muted px-2.5 py-2 text-sm font-medium text-muted-foreground">
                {normalizeCode(partnerCode)}-
              </span>
              <Input
                className="flex-1"
                value={form.code}
                onChange={(e) => set("code", e.target.value.toUpperCase())}
                placeholder="VJA"
              />
            </div>
            <p className="text-xs text-muted-foreground">Saved as {fullCode}</p>
            {duplicate && (
              <p className="text-xs text-destructive">{duplicate.name} already uses {fullCode}.</p>
            )}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>City</Label>
              <Input value={form.city} onChange={(e) => set("city", e.target.value)} placeholder="Vijayawada" />
            </div>
            <div className="grid gap-1.5">
              <Label>Contact email</Label>
              <Input
                type="email"
                value={form.contactEmail}
                onChange={(e) => set("contactEmail", e.target.value)}
                placeholder="campus@university.edu"
              />
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button disabled={!nameOk || !!duplicate} onClick={submit}>
            {campus ? "Save changes" : "Create campus"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
