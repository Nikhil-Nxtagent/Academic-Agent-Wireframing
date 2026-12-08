import { createFileRoute, Link } from "@tanstack/react-router";
import { PageHeader, SectionCard } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { useStore } from "@/data/mockStore";
import { TutorConfigEditor } from "@/components/ops/TutorConfigEditor";

export const Route = createFileRoute("/ops/tutor")({
  head: () => ({
    meta: [
      { title: "AI Tutor setup — Operations Admin" },
      {
        name: "description",
        content:
          "Configure the AI Tutor persona, modes, teaching rules, grounding, prompts and guardrails for your institution.",
      },
      { property: "og:title", content: "AI Tutor setup — Operations Admin" },
      {
        property: "og:description",
        content: "Institution-wide AI Tutor persona, policies and guardrails.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: OpsTutorPage,
});

function OpsTutorPage() {
  const { institution, data } = useStore();
  const overridden = data.tutorConfigs.filter((t) => t.scope === "subject");

  return (
    <div className="mx-auto max-w-5xl px-6 py-8">
      <PageHeader
        title="AI Tutor"
        subtitle={`Institution defaults for ${institution.name}. Subjects can override any of these.`}
      />

      <div className="space-y-6">
        <TutorConfigEditor
          scope="institution"
          scopeId={institution.id}
          title="Institution defaults"
          subtitle="Applies to every subject unless a subject overrides it."
        />

        <SectionCard title="Subject overrides">
          {overridden.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No subject is overriding these defaults yet. Open a subject and use its{" "}
              <span className="font-medium">AI Tutor</span> tab to customise it.
            </p>
          ) : (
            <ul className="divide-y">
              {overridden.map((t) => {
                const subject = data.subjects.find((s) => s.id === t.scopeId);
                return (
                  <li key={t.id} className="flex items-center justify-between gap-3 py-2.5">
                    <div>
                      <p className="text-sm font-medium">{subject?.name ?? t.scopeId}</p>
                      <p className="text-[11px] text-muted-foreground">
                        {Object.keys(t.patch).length} settings overridden
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant="secondary">{subject?.code}</Badge>
                      <Link to="/ops/subjects/$subjectId" params={{ subjectId: t.scopeId }}>
                        <Button size="sm" variant="outline">Open</Button>
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </SectionCard>
      </div>
    </div>
  );
}
