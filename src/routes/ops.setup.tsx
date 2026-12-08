import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { zodValidator, fallback } from "@tanstack/zod-adapter";
import { z } from "zod";
import { ExternalLink, Search, X, BookOpen, HelpCircle, Compass } from "lucide-react";
import { PageHeader } from "@/components/admin/common";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { SetupChecklist } from "@/components/ops/setup/SetupChecklist";
import { ExploreTab, ModuleCard, moduleText } from "@/components/ops/setup/ExploreTab";
import { ConceptsTab, ConceptBody, conceptText } from "@/components/ops/setup/ConceptsTab";
import { FaqTab, FaqBody, faqText } from "@/components/ops/setup/FaqTab";
import { conceptArticles, faqEntries, moduleGuides } from "@/components/ops/setup/knowledge";
import { highlight, matches } from "@/components/ops/setup/useKnowledgeSearch";
import { useStore } from "@/data/mockStore";

const searchSchema = z.object({
  tab: fallback(z.string(), "start").default("start"),
});

export const Route = createFileRoute("/ops/setup")({
  validateSearch: zodValidator(searchSchema),
  head: () => ({
    meta: [
      { title: "Setup & knowledge hub — Operations Admin" },
      {
        name: "description",
        content:
          "Step-by-step onboarding plus a searchable guide to every module, concept and common question in the Operations Admin portal.",
      },
      { property: "og:title", content: "Setup & knowledge hub — Operations Admin" },
      {
        property: "og:description",
        content: "Onboard a new university step by step, then search the full portal knowledge base.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: SetupPage,
});

const TABS = ["start", "explore", "how", "faq"] as const;

function SetupPage() {
  const { institution } = useStore();
  const navigate = useNavigate({ from: "/ops/setup" });
  const { tab } = Route.useSearch();
  const active = (TABS as readonly string[]).includes(tab) ? tab : "start";
  const [query, setQuery] = useState("");
  const searching = query.trim().length > 0;

  const moduleHits = moduleGuides.filter((m) => matches(query, moduleText(m)));
  const conceptHits = conceptArticles.filter((a) => matches(query, conceptText(a)));
  const faqHits = faqEntries.filter((f) => matches(query, faqText(f)));
  const totalHits = moduleHits.length + conceptHits.length + faqHits.length;

  return (
    <div className="mx-auto max-w-6xl px-6 py-8">
      <PageHeader
        title="Setup & knowledge hub"
        subtitle={`Onboard ${institution.name} step by step — and search everything the Operations portal can do`}
        action={
          <Button asChild variant="outline" className="gap-2">
            <Link to="/academic/dashboard">
              Preview as student <ExternalLink className="h-4 w-4" />
            </Link>
          </Button>
        }
      />

      {/* One search box spans the directory, the concept articles and the FAQ. */}
      <div className="relative mb-5">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search the portal — modules, how things work, common questions…"
          className="h-11 pl-9 pr-9"
          aria-label="Search the Operations portal knowledge base"
        />
        {searching && (
          <button
            onClick={() => setQuery("")}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {searching ? (
        <div className="grid gap-6">
          <div className="text-sm text-muted-foreground">
            {totalHits} result{totalHits === 1 ? "" : "s"} for “{query}”
          </div>

          {moduleHits.length > 0 && (
            <section>
              <SectionHeading icon={<Compass className="h-4 w-4" />} label="Modules" count={moduleHits.length} />
              <div className="grid gap-4 md:grid-cols-2">
                {moduleHits.map((m) => (
                  <ModuleCard key={m.id} m={m} query={query} />
                ))}
              </div>
            </section>
          )}

          {conceptHits.length > 0 && (
            <section>
              <SectionHeading icon={<BookOpen className="h-4 w-4" />} label="How things work" count={conceptHits.length} />
              <div className="grid gap-3">
                {conceptHits.map((a) => (
                  <Card key={a.id} className="p-5">
                    <h3 className="font-semibold">{highlight(a.title, query)}</h3>
                    <p className="mb-2 text-sm text-muted-foreground">{highlight(a.summary, query)}</p>
                    <ConceptBody a={a} query={query} />
                  </Card>
                ))}
              </div>
            </section>
          )}

          {faqHits.length > 0 && (
            <section>
              <SectionHeading icon={<HelpCircle className="h-4 w-4" />} label="FAQ & troubleshooting" count={faqHits.length} />
              <div className="grid gap-3">
                {faqHits.map((f) => (
                  <Card key={f.id} className="p-5">
                    <h3 className="mb-2 font-semibold">{highlight(f.question, query)}</h3>
                    <FaqBody f={f} query={query} />
                  </Card>
                ))}
              </div>
            </section>
          )}

          {totalHits === 0 && (
            <Card className="p-10 text-center text-sm text-muted-foreground">
              Nothing matches “{query}”. Try a shorter term, like “batch”, “teacher”, “import” or “delete”.
            </Card>
          )}
        </div>
      ) : (
        <Tabs
          value={active}
          onValueChange={(v) => navigate({ search: (prev) => ({ ...prev, tab: v }) })}
        >
          <TabsList className="mb-5">
            <TabsTrigger value="start">Get started</TabsTrigger>
            <TabsTrigger value="explore">Explore the portal</TabsTrigger>
            <TabsTrigger value="how">How things work</TabsTrigger>
            <TabsTrigger value="faq">FAQ &amp; troubleshooting</TabsTrigger>
          </TabsList>

          <TabsContent value="start">
            <SetupChecklist />
          </TabsContent>
          <TabsContent value="explore">
            <ExploreTab query="" />
          </TabsContent>
          <TabsContent value="how">
            <ConceptsTab query="" />
          </TabsContent>
          <TabsContent value="faq">
            <FaqTab query="" />
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}

function SectionHeading({ icon, label, count }: { icon: React.ReactNode; label: string; count: number }) {
  return (
    <div className="mb-3 flex items-center gap-2">
      <span className="text-muted-foreground">{icon}</span>
      <h2 className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">{label}</h2>
      <Badge variant="secondary">{count}</Badge>
    </div>
  );
}
