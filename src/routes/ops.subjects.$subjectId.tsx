import { createFileRoute, Link, useParams } from "@tanstack/react-router";
import { useState } from "react";
import {
  ArrowLeft, ArrowUp, ArrowDown, Plus, Pencil, FileText, Video, Link2, Presentation, BookOpen,
} from "lucide-react";
import { PageHeader, SectionCard, Kpi } from "@/components/admin/common";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";
import { RecentActivityButton } from "@/components/ops/ActivityDialog";
import { useStore, type ContentMaterial, type ContentMaterialKind } from "@/data/mockStore";
import { EntityDialog, teamLabel } from "@/components/ops/ops-ui";
import { DeleteRecordButton } from "@/components/ops/DeleteRecordButton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SubjectSetupTab } from "@/components/ops/subject/SubjectSetupTab";
import { SubjectFlashcardsTab } from "@/components/ops/subject/SubjectFlashcardsTab";
import { SubjectPracticeTab } from "@/components/ops/subject/SubjectPracticeTab";
import { SubjectLessonsTab } from "@/components/ops/subject/SubjectLessonsTab";
import { SubjectAssessmentsTab } from "@/components/ops/subject/SubjectAssessmentsTab";
import { TutorConfigEditor } from "@/components/ops/TutorConfigEditor";

export const Route = createFileRoute("/ops/subjects/$subjectId")({
  head: () => ({
    meta: [
      { title: "Subject content — Operations Admin" },
      { name: "description", content: "Author chapters, topics and learning materials that power the student Academic Agent." },
      { property: "og:title", content: "Subject content — Operations Admin" },
      { property: "og:description", content: "Chapters, topics and materials for a subject." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SubjectContentPage,
});

const kindOptions = [
  { value: "notes", label: "Notes" },
  { value: "pdf", label: "PDF" },
  { value: "video", label: "Video" },
  { value: "slides", label: "Slides" },
  { value: "reading", label: "Reading" },
  { value: "link", label: "Link" },
];

function KindIcon({ kind }: { kind: ContentMaterialKind }) {
  const cls = "h-4 w-4";
  if (kind === "video") return <Video className={cls} />;
  if (kind === "slides") return <Presentation className={cls} />;
  if (kind === "link") return <Link2 className={cls} />;
  if (kind === "reading") return <BookOpen className={cls} />;
  return <FileText className={cls} />;
}

const NO_TOPIC = "__none";

function SubjectContentPage() {
  const { subjectId } = useParams({ from: "/ops/subjects/$subjectId" });
  const {
    data, saveChapter, moveChapter, saveTopic, saveMaterial,
  } = useStore();

  const [chapterDialog, setChapterDialog] = useState<{ id?: string; name: string } | null>(null);
  const [topicDialog, setTopicDialog] = useState<{ id?: string; chapterId: string; name: string } | null>(null);
  const [materialDialog, setMaterialDialog] = useState<
    (Partial<ContentMaterial> & { chapterId?: string; topicId?: string }) | null
  >(null);

  const subject = data.subjects.find((s) => s.id === subjectId);
  if (!subject) {
    return <div className="mx-auto max-w-7xl px-6 py-8 text-sm text-muted-foreground">Subject not found.</div>;
  }

  const chapters = data.chapters.filter((c) => c.subjectId === subject.id).sort((a, b) => a.order - b.order);
  const chapterIds = new Set(chapters.map((c) => c.id));
  const allTopics = data.topics.filter((t) => chapterIds.has(t.chapterId));
  const materials = data.contentMaterials.filter((m) => m.subjectId === subject.id);
  const batches = data.batches.filter((b) => b.subjectIds.includes(subject.id));

  const topicOptions = [
    { value: NO_TOPIC, label: "Chapter level (no topic)" },
    ...allTopics.map((t) => ({ value: t.id, label: t.name })),
  ];

  return (
    <div className="mx-auto max-w-7xl px-6 py-8">
      <div className="mb-4">
        <Link to="/ops/subjects">
          <Button variant="ghost" size="sm" className="gap-2">
            <ArrowLeft className="h-4 w-4" /> All subjects
          </Button>
        </Link>
      </div>
      <PageHeader
        title={`${subject.code} — ${subject.name}`}
        subtitle={`${data.departments.find((d) => d.id === subject.departmentId)?.name ?? ""} · ${teamLabel(subject.facultyIds ?? [], data.users)}`}
        action={
          <div className="flex flex-wrap gap-2">
            <RecentActivityButton module="subjects" />
            <Button className="gap-2" onClick={() => setChapterDialog({ name: "" })}>
              <Plus className="h-4 w-4" /> Add chapter
            </Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-6">
        <Kpi label="Chapters" value={chapters.length} accent="purple" />
        <Kpi label="Topics" value={allTopics.length} accent="indigo" />
        <Kpi label="Materials" value={materials.length} accent="green" />
        <Kpi
          label="Practice questions"
          value={data.questions.filter((q) => q.subjectId === subject.id && q.published && q.active !== false && (q.bank ?? "practice") === "practice").length}
          accent="coral"
        />
        <Kpi
          label="Assessment questions"
          value={data.questions.filter((q) => q.subjectId === subject.id && q.published && q.active !== false && q.bank === "assessment").length}
          accent="indigo"
        />
        <Kpi label="Batches enrolled" value={batches.length} accent="coral" />
      </div>

      <Tabs defaultValue="content" className="mt-6">
        <TabsList className="mb-4 flex-wrap">
          <TabsTrigger value="content">Content</TabsTrigger>
          <TabsTrigger value="setup">Subject setup</TabsTrigger>
          <TabsTrigger value="lessons">Interactive lessons</TabsTrigger>
          <TabsTrigger value="flashcards">Flashcards</TabsTrigger>
          <TabsTrigger value="practice">Practice</TabsTrigger>
          <TabsTrigger value="assessments">Assessments</TabsTrigger>
          <TabsTrigger value="tutor">AI Tutor</TabsTrigger>
        </TabsList>

        <TabsContent value="content" className="space-y-4">
        {chapters.map((ch, i) => {
          const chTopics = data.topics.filter((t) => t.chapterId === ch.id);
          const chMaterials = materials.filter((m) => m.chapterId === ch.id && !m.topicId);
          return (
            <SectionCard
              key={ch.id}
              title={`${i + 1}. ${ch.name}`}
              action={
                <div className="flex items-center gap-1">
                  <Button variant="ghost" size="icon" aria-label="Move up" onClick={() => moveChapter(ch.id, -1)}>
                    <ArrowUp className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Move down" onClick={() => moveChapter(ch.id, 1)}>
                    <ArrowDown className="h-4 w-4" />
                  </Button>
                  <Button variant="ghost" size="icon" aria-label="Rename chapter" onClick={() => setChapterDialog({ id: ch.id, name: ch.name })}>
                    <Pencil className="h-4 w-4" />
                  </Button>
                  <DeleteRecordButton kind="chapter" id={ch.id} label="Delete chapter" />
                </div>
              }
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setTopicDialog({ chapterId: ch.id, name: "" })}>
                    <Plus className="h-3.5 w-3.5" /> Topic
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => setMaterialDialog({ chapterId: ch.id, title: "", kind: "pdf", published: true })}
                  >
                    <Plus className="h-3.5 w-3.5" /> Material
                  </Button>
                </div>

                {chMaterials.length > 0 && (
                  <ul className="divide-y rounded-lg border">
                    {chMaterials.map((m) => (
                      <MaterialRow
                        key={m.id}
                        material={m}
                        onEdit={() => setMaterialDialog(m)}
                        onTogglePublish={() => saveMaterial({ ...m, published: !m.published })}
                      />
                    ))}
                  </ul>
                )}

                <ul className="space-y-2">
                  {chTopics.map((t) => {
                    const tMaterials = materials.filter((m) => m.topicId === t.id);
                    return (
                      <li key={t.id} className="rounded-lg border p-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-medium">{t.name}</span>
                          <div className="flex items-center gap-1">
                            <Badge variant="secondary" className="text-[10px]">{tMaterials.length} materials</Badge>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label="Add material to topic"
                              onClick={() => setMaterialDialog({ chapterId: ch.id, topicId: t.id, title: "", kind: "notes", published: true })}
                            >
                              <Plus className="h-4 w-4" />
                            </Button>
                            <Button variant="ghost" size="icon" aria-label="Rename topic" onClick={() => setTopicDialog({ id: t.id, chapterId: ch.id, name: t.name })}>
                              <Pencil className="h-4 w-4" />
                            </Button>
                            <DeleteRecordButton kind="topic" id={t.id} label="Delete topic" />
                          </div>
                        </div>
                        {tMaterials.length > 0 && (
                          <ul className="mt-2 divide-y rounded-md border">
                            {tMaterials.map((m) => (
                              <MaterialRow
                                key={m.id}
                                material={m}
                                onEdit={() => setMaterialDialog(m)}
                                onTogglePublish={() => saveMaterial({ ...m, published: !m.published })}
                              />
                            ))}
                          </ul>
                        )}
                      </li>
                    );
                  })}
                  {chTopics.length === 0 && (
                    <li className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                      No topics in this chapter yet.
                    </li>
                  )}
                </ul>
              </div>
            </SectionCard>
          );
        })}
        {chapters.length === 0 && (
          <SectionCard title="No content yet">
            <p className="text-sm text-muted-foreground">
              Add a chapter to start building the syllabus students will see in the Academic Agent.
            </p>
          </SectionCard>
        )}
        </TabsContent>

        <TabsContent value="setup"><SubjectSetupTab subjectId={subject.id} /></TabsContent>
        <TabsContent value="lessons"><SubjectLessonsTab subjectId={subject.id} /></TabsContent>
        <TabsContent value="flashcards"><SubjectFlashcardsTab subjectId={subject.id} /></TabsContent>
        <TabsContent value="practice"><SubjectPracticeTab subjectId={subject.id} /></TabsContent>
        <TabsContent value="assessments"><SubjectAssessmentsTab subjectId={subject.id} /></TabsContent>
        <TabsContent value="tutor">
          <TutorConfigEditor
            scope="subject"
            scopeId={subject.id}
            title={`AI Tutor — ${subject.name}`}
            subtitle="Starts from the institution defaults. Anything you change here applies only to this subject."
          />
        </TabsContent>
      </Tabs>

      <EntityDialog
        key={`ch-${chapterDialog?.id ?? "new"}-${chapterDialog ? "open" : "closed"}`}
        title={chapterDialog?.id ? "Rename chapter" : "New chapter"}
        fields={[{ key: "name", label: "Chapter name", type: "text" }]}
        initial={{ name: chapterDialog?.name ?? "" }}
        open={!!chapterDialog}
        onOpenChange={(o) => !o && setChapterDialog(null)}
        onSubmit={(v) => v.name && saveChapter({ id: chapterDialog?.id, subjectId: subject.id, name: v.name })}
      />

      <EntityDialog
        key={`tp-${topicDialog?.id ?? "new"}-${topicDialog ? "open" : "closed"}`}
        title={topicDialog?.id ? "Rename topic" : "New topic"}
        fields={[{ key: "name", label: "Topic name", type: "text" }]}
        initial={{ name: topicDialog?.name ?? "" }}
        open={!!topicDialog}
        onOpenChange={(o) => !o && setTopicDialog(null)}
        onSubmit={(v) =>
          v.name && topicDialog && saveTopic({ id: topicDialog.id, chapterId: topicDialog.chapterId, name: v.name })
        }
      />

      <EntityDialog
        key={`mt-${materialDialog?.id ?? "new"}-${materialDialog ? "open" : "closed"}`}
        title={materialDialog?.id ? "Edit material" : "New material"}
        fields={[
          { key: "title", label: "Title", type: "text" },
          { key: "kind", label: "Type", type: "select", options: kindOptions },
          { key: "url", label: "URL or Link", type: "text", placeholder: "https://example.com/material" },
          { key: "topicId", label: "Attach to topic", type: "select", options: topicOptions },
          {
            key: "transcript",
            label: "Transcript",
            type: "textarea",
            showIf: (v) => v.kind === "video" || v.kind === "link",
            placeholder:
              "00:00 Welcome — today we cover…\n00:24 First, the definition…\n\nThe AI Tutor answers questions about this video from its transcript.",
          },
          {
            key: "summary",
            label: "Summary / notes",
            type: "textarea",
            placeholder: "A short summary students can read beside the document.",
          },
          {
            key: "file",
            label: "Upload file",
            type: "file",
            placeholder: "Optional — upload the file instead of pasting a link (up to 8 MB).",
          },
          { key: "published", label: "Visible to students", type: "select", options: [
            { value: "yes", label: "Published" },
            { value: "no", label: "Draft" },
          ] },
        ]}
        initial={{
          title: materialDialog?.title ?? "",
          kind: materialDialog?.kind ?? "pdf",
          url: materialDialog?.url ?? "",
          topicId: materialDialog?.topicId ?? NO_TOPIC,
          transcript: materialDialog?.transcript ?? "",
          summary: materialDialog?.summary ?? "",
          file: "",
          file__name: "",
          published: materialDialog?.published === false ? "no" : "yes",
        }}
        open={!!materialDialog}
        onOpenChange={(o) => !o && setMaterialDialog(null)}
        onSubmit={(v) =>
          v.title &&
          materialDialog &&
          saveMaterial({
            id: materialDialog.id,
            subjectId: subject.id,
            chapterId: materialDialog.chapterId,
            topicId: v.topicId && v.topicId !== NO_TOPIC ? v.topicId : undefined,
            title: v.title,
            kind: (v.kind as ContentMaterialKind) || "pdf",
            url: v.file || v.url || undefined,
            transcript: v.transcript || undefined,
            summary: v.summary || undefined,
            published: v.published !== "no",
          })
        }
      />
    </div>
  );
}

function MaterialRow({
  material, onEdit, onTogglePublish,
}: {
  material: ContentMaterial;
  onEdit: () => void;
  onTogglePublish: () => void;
}) {
  return (
    <li className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm">
      <span className="flex items-center gap-2">
        <span className="text-muted-foreground"><KindIcon kind={material.kind} /></span>
        {material.title}
        {material.kind === "video" && !material.transcript && (
          <span className="rounded-full bg-amber-500/10 px-2 py-0.5 text-[10px] font-medium text-amber-700">
            No transcript
          </span>
        )}
      </span>
      <span className="flex items-center gap-2">
        <span className="text-xs text-muted-foreground">{material.published ? "Published" : "Draft"}</span>
        <Switch checked={material.published} onCheckedChange={onTogglePublish} aria-label="Toggle published" />
        <Button variant="ghost" size="icon" aria-label="Edit material" onClick={onEdit}>
          <Pencil className="h-4 w-4" />
        </Button>
        <DeleteRecordButton kind="material" id={material.id} label="Delete material" />
      </span>
    </li>
  );
}
