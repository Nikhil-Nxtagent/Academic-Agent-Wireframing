import { useMemo, useRef, useState } from "react";
import { Code2, Download, Eye, GraduationCap, Sparkles, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { LESSON_CATALOG } from "@/components/academic/study/lessons";
import { useStore } from "@/data/mockStore";
import { downloadFile } from "./question-io";
import { htmlToLesson, lessonToHtml } from "./html-to-lesson";

/** Sample HTML page admins can download and use as the shape for their import. */
const LESSON_HTML_TEMPLATE = `<!doctype html>
<html>
  <head><title>Lesson title</title></head>
  <body>
    <h1>Lesson title</h1>
    <p>A short intro shown at the top of the lesson.</p>
    <h2>Section title</h2>
    <p>Explain the idea in plain language. Use <strong>bold</strong> and <em>italics</em>.</p>
    <ul>
      <li>First key point</li>
      <li>Second key point</li>
    </ul>
    <table>
      <caption>Example table</caption>
      <tr><th>Column A</th><th>Column B</th></tr>
      <tr><td>Value</td><td>Value</td></tr>
    </table>
    <pre><code class="language-sql">SELECT * FROM students;</code></pre>
    <blockquote>A callout becomes a highlighted note.</blockquote>
  </body>
</html>`;

/** Wraps lesson HTML in a readable, self-contained page for the sandboxed preview frame. */
function withPreviewStyles(html: string) {
  const css = `
    :root { color-scheme: light dark; }
    body { font-family: system-ui, sans-serif; line-height: 1.6; max-width: 760px; margin: 0 auto; padding: 24px; }
    table { border-collapse: collapse; margin: 12px 0; }
    th, td { border: 1px solid rgba(127,127,127,.4); padding: 6px 10px; text-align: left; }
    pre { padding: 12px; border-radius: 6px; background: rgba(127,127,127,.12); overflow-x: auto; }
    blockquote { margin: 12px 0; padding: 8px 14px; border-left: 3px solid rgba(127,127,127,.5); background: rgba(127,127,127,.08); }
  `;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body>${html}</body></html>`;
}

/**
 * Binds interactive learning to topics. Two routes:
 *  - pick a code-registered lesson from the library, or
 *  - author/import a HTML lesson from the portal (scalable, no code deploy).
 * Published lessons appear in the student's Study → Learn tab.
 */
export function SubjectLessonsTab({ subjectId }: { subjectId: string }) {
  const { data, setLessonBinding, saveAuthoredLesson, deleteAuthoredLesson } = useStore();
  const [editor, setEditor] = useState<{ topicId: string; topicName: string; text: string; id?: string } | null>(null);
  const [preview, setPreview] = useState<{ topicName: string; html: string } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const importTopic = useRef<string | null>(null);

  const chapters = useMemo(
    () => data.chapters.filter((c) => c.subjectId === subjectId).sort((a, b) => a.order - b.order),
    [data.chapters, subjectId],
  );

  const authoredFor = (topicId: string) =>
    data.authoredLessons.find((l) => l.subjectId === subjectId && l.topicId === topicId);

  const saveAuthored = () => {
    if (!editor) return;
    if (!/<[a-z][\s\S]*>/i.test(editor.text)) return toast.error("Please paste an HTML page");
    const conv = htmlToLesson(editor.text, editor.topicName);
    if (!conv.lesson.sections.some((s) => s.blocks.length > 0)) {
      return toast.error("No readable content was found in that HTML");
    }
    const lesson = conv.lesson;
    conv.warnings.slice(0, 2).forEach((w) => toast.warning(w));
    // Authored HTML lessons go live as soon as they are saved and stay live.
    saveAuthoredLesson({ id: editor.id, subjectId, topicId: editor.topicId, lesson, published: true });
    setEditor(null);
    toast.success("Lesson saved and live for students");
  };

  const onImportFile = async (file: File) => {
    const topicId = importTopic.current;
    if (!topicId) return;
    const text = await file.text();
    if (!/<[a-z][\s\S]*>/i.test(text)) {
      return toast.error("That file isn't an HTML page");
    }
    const topic = data.topics.find((t) => t.id === topicId);
    const { lesson, warnings } = htmlToLesson(text, topic?.name ?? "Imported lesson");
    if (!lesson.sections.some((s) => s.blocks.length > 0)) {
      return toast.error("No readable content was found in that HTML file");
    }
    setEditor({
      topicId,
      topicName: topic?.name ?? "Topic",
      id: authoredFor(topicId)?.id,
      text,
    });
    warnings.slice(0, 2).forEach((w) => toast.warning(w));
    toast.success(`Imported ${lesson.sections.length} section${lesson.sections.length === 1 ? "" : "s"} from ${file.name}`);
  };

  return (
    <div className="grid gap-4">
      <input
        ref={fileRef}
        type="file"
        accept=".html,.htm"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) void onImportFile(f);
          e.target.value = "";
        }}
      />

      <Card className="flex flex-wrap items-start gap-3 p-4">
        <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="min-w-[240px] flex-1 text-sm text-muted-foreground">
          {LESSON_CATALOG.length} interactive lessons ship in the code library. For anything else,
          import an HTML page — headings become sections, paragraphs become prose, lists become key
          points, and tables and code come through as lesson blocks. You can also paste HTML
          directly.
        </p>
        <Button
          variant="outline"
          size="sm"
          className="gap-1.5"
          onClick={() => downloadFile("lesson-template.html", LESSON_HTML_TEMPLATE)}
        >
          <Download className="h-3.5 w-3.5" /> HTML template
        </Button>
      </Card>

      {chapters.map((ch) => {
        const topics = data.topics.filter((t) => t.chapterId === ch.id);
        return (
          <Card key={ch.id} className="p-4">
            <div className="mb-3 flex items-center gap-2">
              <GraduationCap className="h-4 w-4 text-muted-foreground" />
              <span className="font-medium">{ch.name}</span>
              <Badge variant="secondary">{topics.length} topics</Badge>
            </div>
            <div className="grid gap-2">
              {topics.map((t) => {
                const binding = data.lessonBindings.find((l) => l.topicId === t.id);
                const authored = authoredFor(t.id);
                return (
                  <div key={t.id} className="grid gap-2 rounded-lg border p-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <span className="min-w-[160px] flex-1 text-sm font-medium">{t.name}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-xs text-muted-foreground">
                          {binding?.published ? "Published" : "Hidden"}
                        </span>
                        <Switch
                          checked={!!binding?.published}
                          disabled={!binding?.lessonKey}
                          aria-label="Publish library lesson"
                          onCheckedChange={(v) =>
                            binding &&
                            setLessonBinding({
                              subjectId,
                              topicId: t.id,
                              lessonKey: binding.lessonKey,
                              published: v,
                            })
                          }
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t pt-2">
                      <Badge variant={authored ? "default" : "outline"} className="gap-1">
                        <Code2 className="h-3 w-3" />
                        {authored ? "Authored · live" : "No authored lesson"}
                      </Badge>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setEditor({
                            topicId: t.id,
                            topicName: t.name,
                            id: authored?.id,
                            text: authored
                              ? lessonToHtml(authored.lesson as Parameters<typeof lessonToHtml>[0])
                              : LESSON_HTML_TEMPLATE.replace(/Lesson title/g, t.name),
                          })
                        }
                      >
                        {authored ? "Edit HTML" : "Author lesson"}
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        onClick={() => { importTopic.current = t.id; fileRef.current?.click(); }}
                      >
                        <Upload className="h-3.5 w-3.5" /> Import HTML
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="gap-1.5"
                        disabled={!authored}
                        title={authored ? undefined : "Import or author a lesson first"}
                        onClick={() =>
                          authored &&
                          setPreview({
                            topicName: t.name,
                            html: lessonToHtml(authored.lesson as Parameters<typeof lessonToHtml>[0]),
                          })
                        }
                      >
                        <Eye className="h-3.5 w-3.5" /> Preview HTML
                      </Button>
                      {authored && (
                        <Button variant="ghost" size="icon" aria-label="Delete authored lesson" onClick={() => deleteAuthoredLesson(authored.id)}>
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                );
              })}
              {topics.length === 0 && (
                <p className="rounded-lg border border-dashed p-4 text-center text-xs text-muted-foreground">
                  Add topics to this chapter first.
                </p>
              )}
            </div>
          </Card>
        );
      })}
      {chapters.length === 0 && (
        <Card className="border-dashed p-8 text-center text-sm text-muted-foreground">
          No chapters yet — build the syllabus in the Content tab first.
        </Card>
      )}

      <Dialog open={!!editor} onOpenChange={(o) => !o && setEditor(null)}>
        <DialogContent className="max-h-[88vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Interactive lesson — {editor?.topicName}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Write or paste an HTML page. Headings become sections, paragraphs become prose,
            lists become key points, and tables and code become lesson blocks. An authored lesson
            overrides the library one.
          </p>
          <Textarea
            rows={20}
            spellCheck={false}
            className="font-mono text-xs"
            value={editor?.text ?? ""}
            onChange={(e) => setEditor((s) => (s ? { ...s, text: e.target.value } : s))}
          />
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => editor && downloadFile(`lesson-${editor.topicId}.html`, editor.text)}
            >
              Download
            </Button>
            <Button variant="ghost" onClick={() => setEditor(null)}>Cancel</Button>
            <Button onClick={saveAuthored}>Save lesson</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={!!preview} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Preview — {preview?.topicName}</DialogTitle>
          </DialogHeader>
          <iframe
            title={`Preview of ${preview?.topicName ?? "lesson"}`}
            sandbox=""
            srcDoc={preview ? withPreviewStyles(preview.html) : ""}
            className="h-[65vh] min-h-[320px] w-full rounded-md border bg-background"
          />
          <DialogFooter>
            <Button variant="outline" onClick={() => setPreview(null)}>Close</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
