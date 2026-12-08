import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Folder, FolderPlus, FilePlus2, ChevronRight, Trash2, Home,
  FileText, Video, Image as ImageIcon, Mic, Link2, Presentation, FileQuestion, Share2, ExternalLink,
} from "lucide-react";
import { toast } from "sonner";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import {
  Popover, PopoverContent, PopoverTrigger,
} from "@/components/ui/popover";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { useStore, type LibraryItemKind, type LibraryFolder } from "@/data/mockStore";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/admin/library")({
  head: () => ({ meta: [{ title: "Library — Faculty" }] }),
  component: LibraryPage,
});

const KIND_OPTIONS: { value: LibraryItemKind; label: string }[] = [
  { value: "pdf", label: "PDF" },
  { value: "ppt", label: "Presentation" },
  { value: "video", label: "Video link" },
  { value: "image", label: "Image" },
  { value: "poster", label: "Poster" },
  { value: "voice", label: "Voice note" },
  { value: "link", label: "Web link" },
  { value: "other", label: "Other" },
];

function LibraryPage() {
  const {
    data, currentUser,
    createFolder, deleteFolder,
    createLibraryItem, deleteLibraryItem,
  } = useStore();

  const folders = useMemo(
    () => data.libraryFolders.filter((f) => f.facultyId === currentUser.id),
    [data.libraryFolders, currentUser.id],
  );
  const items = useMemo(
    () => data.libraryItems.filter((it) => it.facultyId === currentUser.id),
    [data.libraryItems, currentUser.id],
  );

  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);

  const breadcrumb = useMemo(() => {
    const chain: LibraryFolder[] = [];
    let cur = folders.find((f) => f.id === currentFolderId);
    while (cur) {
      chain.unshift(cur);
      cur = cur.parentId ? folders.find((f) => f.id === cur!.parentId) : undefined;
    }
    return chain;
  }, [folders, currentFolderId]);

  const childFolders = folders.filter((f) => f.parentId === currentFolderId);
  const childItems = items.filter((it) => it.folderId === currentFolderId);

  // New folder dialog
  const [folderOpen, setFolderOpen] = useState(false);
  const [folderName, setFolderName] = useState("");
  const submitFolder = () => {
    const n = folderName.trim();
    if (!n) return;
    createFolder({ name: n, parentId: currentFolderId });
    setFolderName("");
    setFolderOpen(false);
    toast.success("Folder created");
  };

  // New item dialog
  const [itemOpen, setItemOpen] = useState(false);
  const [itemName, setItemName] = useState("");
  const [itemKind, setItemKind] = useState<LibraryItemKind>("pdf");
  const [itemUrl, setItemUrl] = useState("");
  const [itemNotes, setItemNotes] = useState("");
  const submitItem = () => {
    const n = itemName.trim();
    if (!n) return;
    createLibraryItem({
      name: n,
      kind: itemKind,
      folderId: currentFolderId,
      url: itemUrl.trim() || undefined,
      notes: itemNotes.trim() || undefined,
    });
    setItemName(""); setItemKind("pdf"); setItemUrl(""); setItemNotes("");
    setItemOpen(false);
    toast.success("Material added");
  };

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <PageHeader
        title="Library"
        subtitle="Organise learning materials in folders and share them with your cohorts."
        action={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="gap-2" onClick={() => setFolderOpen(true)}>
              <FolderPlus className="h-4 w-4" /> New folder
            </Button>
            <Button size="sm" className="gap-2" onClick={() => setItemOpen(true)}>
              <FilePlus2 className="h-4 w-4" /> New material
            </Button>
          </div>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[240px_1fr]">
        {/* Folder tree */}
        <aside className="rounded-lg border bg-card p-2">
          <FolderTreeNode
            label="My Library"
            isRoot
            active={currentFolderId === null}
            onClick={() => setCurrentFolderId(null)}
          />
          <FolderTree
            folders={folders}
            parentId={null}
            currentId={currentFolderId}
            onSelect={setCurrentFolderId}
            depth={1}
          />
        </aside>

        {/* Main pane */}
        <div className="space-y-4">
          {/* Breadcrumb */}
          <div className="flex flex-wrap items-center gap-1 text-sm">
            <button
              type="button"
              onClick={() => setCurrentFolderId(null)}
              className="inline-flex items-center gap-1 rounded px-2 py-1 hover:bg-muted"
            >
              <Home className="h-3.5 w-3.5" /> My Library
            </button>
            {breadcrumb.map((f) => (
              <span key={f.id} className="inline-flex items-center gap-1">
                <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                <button
                  type="button"
                  onClick={() => setCurrentFolderId(f.id)}
                  className="rounded px-2 py-1 hover:bg-muted"
                >
                  {f.name}
                </button>
              </span>
            ))}
          </div>

          <SectionCard title={`Contents (${childFolders.length + childItems.length})`}>
            {childFolders.length === 0 && childItems.length === 0 ? (
              <p className="py-10 text-center text-sm text-muted-foreground">
                This folder is empty. Add a folder or material to get started.
              </p>
            ) : (
              <ul className="divide-y">
                {childFolders.map((f) => (
                  <li key={f.id} className="flex items-center gap-3 py-2.5">
                    <button
                      type="button"
                      onClick={() => setCurrentFolderId(f.id)}
                      className="flex flex-1 items-center gap-3 text-left"
                    >
                      <Folder className="h-5 w-5 text-accent-purple" />
                      <span className="font-medium">{f.name}</span>
                      <Badge variant="secondary" className="text-[10px] uppercase">Folder</Badge>
                    </button>
                    <AssignToCohortPopover targetType="folder" targetId={f.id} />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-accent-coral"
                      onClick={() => {
                        if (confirm(`Delete folder "${f.name}" and everything inside?`)) {
                          deleteFolder(f.id);
                          if (currentFolderId === f.id) setCurrentFolderId(f.parentId);
                          toast.success("Folder deleted");
                        }
                      }}
                      aria-label="Delete folder"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
                {childItems.map((it) => (
                  <li key={it.id} className="flex items-center gap-3 py-2.5">
                    <div className="flex flex-1 items-center gap-3">
                      <KindIcon kind={it.kind} />
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-medium">{it.name}</div>
                        {it.notes && (
                          <div className="truncate text-xs text-muted-foreground">{it.notes}</div>
                        )}
                      </div>
                      <Badge variant="secondary" className="text-[10px] uppercase">{it.kind}</Badge>
                      {it.url && (
                        <a
                          href={it.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
                          aria-label="Open link"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </div>
                    <AssignToCohortPopover targetType="item" targetId={it.id} />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-muted-foreground hover:text-accent-coral"
                      onClick={() => {
                        if (confirm(`Delete "${it.name}"?`)) {
                          deleteLibraryItem(it.id);
                          toast.success("Material deleted");
                        }
                      }}
                      aria-label="Delete material"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </SectionCard>
        </div>
      </div>

      {/* New folder dialog */}
      <Dialog open={folderOpen} onOpenChange={setFolderOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New folder</DialogTitle>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label htmlFor="folder-name">Name</Label>
            <Input
              id="folder-name"
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="e.g. Week 3 — Recursion"
              autoFocus
              onKeyDown={(e) => { if (e.key === "Enter") submitFolder(); }}
            />
            <p className="text-xs text-muted-foreground">
              Will be created inside <strong>{breadcrumb[breadcrumb.length - 1]?.name ?? "My Library"}</strong>.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setFolderOpen(false)}>Cancel</Button>
            <Button onClick={submitFolder} disabled={!folderName.trim()}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* New item dialog */}
      <Dialog open={itemOpen} onOpenChange={setItemOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New material</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="item-name">Name</Label>
              <Input
                id="item-name"
                value={itemName}
                onChange={(e) => setItemName(e.target.value)}
                placeholder="e.g. Recursion explained — YouTube"
                autoFocus
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="item-kind">Type</Label>
                <Select value={itemKind} onValueChange={(v) => setItemKind(v as LibraryItemKind)}>
                  <SelectTrigger id="item-kind"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {KIND_OPTIONS.map((k) => (
                      <SelectItem key={k.value} value={k.value}>{k.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="item-url">URL (optional)</Label>
                <Input
                  id="item-url"
                  value={itemUrl}
                  onChange={(e) => setItemUrl(e.target.value)}
                  placeholder="https://…"
                />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="item-notes">Notes (optional)</Label>
              <Textarea
                id="item-notes"
                value={itemNotes}
                onChange={(e) => setItemNotes(e.target.value)}
                rows={2}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              Will be added to <strong>{breadcrumb[breadcrumb.length - 1]?.name ?? "My Library"}</strong>.
            </p>
          </div>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setItemOpen(false)}>Cancel</Button>
            <Button onClick={submitItem} disabled={!itemName.trim()}>Add material</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function FolderTreeNode({
  label, active, onClick, depth = 0, isRoot,
}: { label: string; active: boolean; onClick: () => void; depth?: number; isRoot?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{ paddingLeft: 8 + depth * 12 }}
      className={cn(
        "flex w-full items-center gap-2 rounded-md py-1.5 pr-2 text-left text-sm hover:bg-muted",
        active && "bg-accent-purple-soft text-accent-purple font-medium",
      )}
    >
      {isRoot ? <Home className="h-4 w-4" /> : <Folder className="h-4 w-4" />}
      <span className="truncate">{label}</span>
    </button>
  );
}

function FolderTree({
  folders, parentId, currentId, onSelect, depth,
}: {
  folders: LibraryFolder[];
  parentId: string | null;
  currentId: string | null;
  onSelect: (id: string) => void;
  depth: number;
}) {
  const children = folders.filter((f) => f.parentId === parentId);
  if (children.length === 0) return null;
  return (
    <>
      {children.map((f) => (
        <div key={f.id}>
          <FolderTreeNode
            label={f.name}
            depth={depth}
            active={currentId === f.id}
            onClick={() => onSelect(f.id)}
          />
          <FolderTree
            folders={folders}
            parentId={f.id}
            currentId={currentId}
            onSelect={onSelect}
            depth={depth + 1}
          />
        </div>
      ))}
    </>
  );
}

function KindIcon({ kind }: { kind: LibraryItemKind }) {
  const Icon =
    kind === "pdf" ? FileText :
    kind === "ppt" ? Presentation :
    kind === "video" ? Video :
    kind === "image" || kind === "poster" ? ImageIcon :
    kind === "voice" ? Mic :
    kind === "link" ? Link2 :
    FileQuestion;
  return <Icon className="h-5 w-5 text-muted-foreground" />;
}

function AssignToCohortPopover({ targetType, targetId }: { targetType: "folder" | "item"; targetId: string }) {
  const { data, currentUser, assignToCohort, unassignFromCohort } = useStore();
  const myCohorts = data.cohorts.filter((c) => c.facultyId === currentUser.id);

  const isAssigned = (cohortId: string) =>
    data.cohortAssignments.find(
      (a) => a.cohortId === cohortId && a.targetType === targetType && a.targetId === targetId,
    );

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-foreground" aria-label="Assign to cohort">
          <Share2 className="h-4 w-4" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-72 p-2" align="end">
        <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Assign to cohort
        </div>
        <div className="max-h-72 overflow-y-auto">
          {myCohorts.length === 0 && (
            <p className="px-2 py-3 text-center text-xs text-muted-foreground">No cohorts yet.</p>
          )}
          {myCohorts.map((c) => {
            const assignment = isAssigned(c.id);
            const checked = !!assignment;
            return (
              <label
                key={c.id}
                className="flex cursor-pointer items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted"
              >
                <Checkbox
                  checked={checked}
                  onCheckedChange={() => {
                    if (assignment) unassignFromCohort(assignment.id);
                    else assignToCohort(c.id, targetType, targetId);
                  }}
                />
                <span className="flex-1 truncate text-sm">{c.name}</span>
                <span className="text-[10px] text-muted-foreground">{c.studentIds.length}</span>
              </label>
            );
          })}
        </div>
      </PopoverContent>
    </Popover>
  );
}
