import { Link } from "@tanstack/react-router";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { Card } from "@/components/ui/card";
import { conceptArticles, type ConceptArticle } from "./knowledge";
import { highlight, matches } from "./useKnowledgeSearch";

export function conceptText(a: ConceptArticle): string[] {
  return [a.title, a.summary, ...a.body, ...a.keywords];
}

export function ConceptBody({ a, query }: { a: ConceptArticle; query: string }) {
  return (
    <div className="grid gap-2 text-sm text-muted-foreground">
      {a.body.map((p, i) => (
        <p key={i}>{highlight(p, query)}</p>
      ))}
      {a.links && a.links.length > 0 && (
        <div className="flex flex-wrap gap-3 pt-1">
          {a.links.map((l) => (
            <Link
              key={l.to}
              to={l.to}
              className="text-sm font-medium text-accent-purple hover:underline"
            >
              {l.label} →
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function ConceptsTab({ query }: { query: string }) {
  const results = conceptArticles.filter((a) => matches(query, conceptText(a)));

  if (results.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">Nothing matches “{query}”.</p>;
  }

  return (
    <Card className="p-2 sm:p-4">
      <Accordion type="multiple" defaultValue={query ? results.map((r) => r.id) : []}>
        {results.map((a) => (
          <AccordionItem key={a.id} value={a.id}>
            <AccordionTrigger className="text-left">
              <div>
                <div className="font-medium">{highlight(a.title, query)}</div>
                <div className="text-sm font-normal text-muted-foreground">
                  {highlight(a.summary, query)}
                </div>
              </div>
            </AccordionTrigger>
            <AccordionContent>
              <ConceptBody a={a} query={query} />
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </Card>
  );
}
