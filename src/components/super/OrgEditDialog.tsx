import { useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/data/mockStore";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";

export function OrgEditDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { institutions, saveInstitution } = useStore();
  const inst = institutions.find((i) => i.id === id);
  const [form, setForm] = useState({
    name: inst?.name ?? "",
    shortName: inst?.shortName ?? "",
    code: inst?.code ?? "",
    contactEmail: inst?.contactEmail ?? "",
    website: inst?.website ?? "",
    brandAccent: inst?.brandAccent ?? "#7c5cff",
  });
  if (!inst) return null;
  const set = (k: keyof typeof form, v: string) => setForm((f) => ({ ...f, [k]: v }));
  const save = () => {
    saveInstitution({ id, ...form, name: form.name.trim() });
    toast.success(`${form.name.trim()} updated`);
    onClose();
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Edit organisation</DialogTitle>
          <DialogDescription>Update the organisation's details.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4">
          <div className="grid gap-1.5">
            <Label>Organisation name</Label>
            <Input autoFocus value={form.name} onChange={(e) => set("name", e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Short name</Label>
              <Input value={form.shortName} onChange={(e) => set("shortName", e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <Label>Organisation code</Label>
              <Input value={form.code} onChange={(e) => set("code", e.target.value.toUpperCase())} />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="grid gap-1.5">
              <Label>Brand colour</Label>
              <Input type="color" className="h-10 p-1" value={form.brandAccent} onChange={(e) => set("brandAccent", e.target.value)} />
            </div>
            <div className="col-span-2 grid gap-1.5">
              <Label>Contact email</Label>
              <Input type="email" value={form.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label>Website</Label>
            <Input value={form.website} onChange={(e) => set("website", e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button disabled={form.name.trim().length < 2} onClick={save}>Save changes</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

