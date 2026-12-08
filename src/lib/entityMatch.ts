/**
 * Shared name-normalisation and near-match helpers.
 *
 * Used by the student bulk import wizard and the manual create dialogs so a
 * batch/department can never be created twice with different spelling,
 * casing or punctuation.
 */

/** Lowercase, trim, collapse whitespace, strip punctuation/separators. */
export function normalizeKey(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

/** Normalised email (lowercased, trimmed). */
export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Ignore dots and +tags so ravi.k@x and ravik@x compare as near-identical. */
export function emailLocalKey(value: string): string {
  const [local = "", domain = ""] = normalizeEmail(value).split("@");
  return `${local.replace(/[.+_-]/g, "").split("+")[0]}@${domain}`;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      cur[j] = Math.min(cur[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    prev = cur;
  }
  return prev[b.length];
}

/** 0..1 similarity of two normalised strings. */
export function similarity(a: string, b: string): number {
  const x = normalizeKey(a);
  const y = normalizeKey(b);
  if (!x && !y) return 1;
  const max = Math.max(x.length, y.length);
  if (!max) return 0;
  return 1 - levenshtein(x, y) / max;
}

export interface MatchCandidate {
  id: string;
  name: string;
}

export interface NearMatch {
  id: string;
  name: string;
  score: number;
}

/** Exact match on the normalised key. */
export function exactMatch(name: string, candidates: MatchCandidate[]): MatchCandidate | null {
  const key = normalizeKey(name);
  if (!key) return null;
  return candidates.find((c) => normalizeKey(c.name) === key) ?? null;
}

/** Closest candidate above the threshold (default 0.82), excluding exact hits. */
export function nearMatch(
  name: string,
  candidates: MatchCandidate[],
  threshold = 0.82,
): NearMatch | null {
  const key = normalizeKey(name);
  if (!key) return null;
  let best: NearMatch | null = null;
  for (const c of candidates) {
    const ckey = normalizeKey(c.name);
    if (ckey === key) return null;
    const score = similarity(key, ckey);
    if (score >= threshold && (!best || score > best.score)) {
      best = { id: c.id, name: c.name, score };
    }
  }
  return best;
}

/** Title-case a human name, preserving intentional inner capitals sparingly. */
export function titleCaseName(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((w) => (w.length <= 1 ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1).toLowerCase()))
    .join(" ");
}
