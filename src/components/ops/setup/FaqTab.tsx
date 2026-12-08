import { Link } from "@tanstack/react-router";
import {
  Accordion, AccordionContent, AccordionItem, AccordionTrigger,
} from "@/components/ui/accordion";
import { Card } from "@/components/ui/card";
import { faqEntries, type FaqEntry } from "./knowledge";
import { highlight, matches } from "./useKnowledgeSearch";

export function faqText(f: FaqEntry): string[] {
  return [f.question, ...f.answer, ...f.keywords];
}

export function FaqBody({ f, query }: { f: FaqEntry; query: string }) {
  return (
    <div className="grid gap-2 text-sm text-muted-foreground">
      {f.answer.map((p, i) => (
        <p key={i}>{highlight(p, query)}</p>
      ))}
      {f.links && f.links.length > 0 && (
        <div className="flex flex-wrap gap-3 pt-1">
          {f.links.map((l) => (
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

export function FaqTab({ query }: { query: string }) {
  const results = faqEntries.filter((f) => matches(query, faqText(f)));

  if (results.length === 0) {
    return <p className="py-10 text-center text-sm text-muted-foreground">No answer matches “{query}”.</p>;
  }

  return (
    <Card className="p-2 sm:p-4">
      <Accordion type="multiple" defaultValue={query ? results.map((r) => r.id) : []}>
        {results.map((f) => (
          <AccordionItem key={f.id} value={f.id}>
            <AccordionTrigger className="text-left font-medium">
              {highlight(f.question, query)}
            </AccordionTrigger>
            <AccordionContent>
              <FaqBody f={f} query={query} />
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </Card>
  );
}
