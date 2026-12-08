/** Case-insensitive term matching across a record's searchable text. */
export function matches(query: string, haystack: (string | undefined)[]): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const text = haystack.filter(Boolean).join(" \n ").toLowerCase();
  return q.split(/\s+/).every((term) => text.includes(term));
}

/** Wraps matched terms in a highlighted span. */
export function highlight(text: string, query: string) {
  const terms = query.trim().split(/\s+/).filter(Boolean);
  if (terms.length === 0) return text;
  const escaped = terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  const re = new RegExp(`(${escaped.join("|")})`, "ig");
  const parts = text.split(re);
  return parts.map((part, i) =>
    escaped.some((e) => new RegExp(`^${e}$`, "i").test(part)) ? (
      <mark key={i} className="rounded bg-accent-purple-soft/70 px-0.5 text-foreground">
        {part}
      </mark>
    ) : (
      <span key={i}>{part}</span>
    ),
  );
}
