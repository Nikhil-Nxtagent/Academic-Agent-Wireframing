import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useStore, visibleStudents } from "@/data/mockStore";

interface Props {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  initialStudentIds?: string[];
  lockSelection?: boolean;
}

export function CreateCohortDialog({ open, onOpenChange, initialStudentIds, lockSelection }: Props) {
  const { data, currentUser, createCohort } = useStore();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [picked, setPicked] = useState<Set<string>>(() => new Set(initialStudentIds ?? []));
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (open) setPicked(new Set(initialStudentIds ?? []));
  }, [open, initialStudentIds]);

  const allStudents = useMemo(() => visibleStudents(currentUser, data), [currentUser, data]);
  const filteredStudents = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return allStudents;
    return allStudents.filter(
      (s) => s.name.toLowerCase().includes(q) || s.email.toLowerCase().includes(q),
    );
  }, [allStudents, search]);

  const reset = () => {
    setName("");
    setDescription("");
    setPicked(new Set(initialStudentIds ?? []));
    setSearch("");
  };

  const handleClose = (v: boolean) => {
    if (!v) reset();
    onOpenChange(v);
  };

  const togglePick = (id: string) =>
    setPicked((p) => {
      const next = new Set(p);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const handleCreate = () => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const ids = Array.from(picked);
    if (ids.length === 0) {
      toast.error("Pick at least one student");
      return;
    }
    const cohort = createCohort({
      name: trimmed,
      description: description.trim() || undefined,
      studentIds: ids,
      kind: "custom",
    });
    toast.success(`Cohort "${cohort.name}" created with ${ids.length} student${ids.length === 1 ? "" : "s"}`);
    reset();
    onOpenChange(false);
    navigate({ to: "/admin/cohorts/$cohortId", params: { cohortId: cohort.id } });
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Create cohort</DialogTitle>
          <DialogDescription>
            Group students together so you can plan targeted actions and share materials.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="cohort-name">Name</Label>
            <Input
              id="cohort-name"
              placeholder="e.g. Weak in DSA — Sem 5"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="cohort-desc">Description (optional)</Label>
            <Textarea
              id="cohort-desc"
              placeholder="What is this cohort for?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={2}
            />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label>Students · {picked.size} selected</Label>
              {!lockSelection && (
                <Input
                  placeholder="Filter…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="h-8 w-40"
                />
              )}
            </div>
            {lockSelection ? (
              <p className="text-xs text-muted-foreground">
                Using {picked.size} students from your current selection.
              </p>
            ) : (
              <ScrollArea className="h-56 rounded-md border">
                <ul className="divide-y">
                  {filteredStudents.map((s) => (
                    <li key={s.id} className="flex items-center gap-3 px-3 py-2">
                      <Checkbox
                        checked={picked.has(s.id)}
                        onCheckedChange={() => togglePick(s.id)}
                        id={`pick-${s.id}`}
                      />
                      <label htmlFor={`pick-${s.id}`} className="flex-1 cursor-pointer text-sm">
                        <div className="font-medium">{s.name}</div>
                        <div className="text-xs text-muted-foreground">{s.email}</div>
                      </label>
                    </li>
                  ))}
                  {filteredStudents.length === 0 && (
                    <li className="px-3 py-6 text-center text-sm text-muted-foreground">No matches</li>
                  )}
                </ul>
              </ScrollArea>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => handleClose(false)}>Cancel</Button>
          <Button onClick={handleCreate} disabled={!name.trim() || picked.size === 0}>
            Create cohort
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
