import type { Highlight } from "../viewer/highlights";

const MARK_ATTR = "data-hl-id";

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Collect the text nodes inside `host`, skipping anything already marked. */
function collectTextNodes(host: HTMLElement) {
  const walker = document.createTreeWalker(host, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = (node as Text).parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      if (parent.closest(`[${MARK_ATTR}]`)) return NodeFilter.FILTER_REJECT;
      if (parent.closest("[data-selection-bar]")) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName;
      if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA")
        return NodeFilter.FILTER_REJECT;
      if (!node.nodeValue || !node.nodeValue.trim())
        return NodeFilter.FILTER_REJECT;
      return NodeFilter.FILTER_ACCEPT;
    },
  });
  const nodes: { node: Text; start: number }[] = [];
  let combined = "";
  let n = walker.nextNode();
  while (n) {
    const text = (n as Text).nodeValue ?? "";
    nodes.push({ node: n as Text, start: combined.length });
    combined += text;
    n = walker.nextNode();
  }
  return { nodes, combined };
}

function wrapRange(
  nodes: { node: Text; start: number }[],
  from: number,
  to: number,
  id: string,
) {
  const targets = nodes.filter(
    (e) => e.start < to && e.start + (e.node.nodeValue?.length ?? 0) > from,
  );
  for (const entry of targets) {
    const len = entry.node.nodeValue?.length ?? 0;
    const localStart = Math.max(0, from - entry.start);
    const localEnd = Math.min(len, to - entry.start);
    if (localEnd <= localStart) continue;
    let target = entry.node;
    if (localStart > 0) target = target.splitText(localStart);
    if (localEnd - localStart < (target.nodeValue?.length ?? 0)) {
      target.splitText(localEnd - localStart);
    }
    const mark = document.createElement("mark");
    mark.setAttribute(MARK_ATTR, id);
    mark.className = "lesson-highlight";
    target.parentNode?.insertBefore(mark, target);
    mark.appendChild(target);
  }
}

/**
 * Paints saved notes back onto the lesson as highlighter marks and removes
 * marks whose note has been deleted. Safe to call repeatedly.
 */
export function paintLessonHighlights(
  host: HTMLElement | null,
  items: Highlight[],
) {
  if (!host) return;
  const ids = new Set(items.map((h) => h.id));

  // Drop marks whose note is gone.
  host.querySelectorAll<HTMLElement>(`mark[${MARK_ATTR}]`).forEach((el) => {
    const id = el.getAttribute(MARK_ATTR);
    if (id && ids.has(id)) return;
    const parent = el.parentNode;
    if (!parent) return;
    while (el.firstChild) parent.insertBefore(el.firstChild, el);
    parent.removeChild(el);
    (parent as HTMLElement).normalize?.();
  });

  for (const item of items) {
    if (host.querySelector(`mark[${MARK_ATTR}="${CSS.escape(item.id)}"]`))
      continue;
    const needle = item.text.trim();
    if (needle.length < 3) continue;
    const { nodes, combined } = collectTextNodes(host);
    if (!nodes.length) return;
    const pattern = needle
      .split(/\s+/)
      .map(escapeRe)
      .join("[\\s\\u00a0]+");
    const match = new RegExp(pattern).exec(combined);
    if (!match) continue;
    wrapRange(nodes, match.index, match.index + match[0].length, item.id);
  }
}

/** Scrolls a painted highlight into view and flashes it. */
export function scrollToLessonHighlight(host: HTMLElement | null, id: string) {
  const el = host?.querySelector<HTMLElement>(
    `mark[${MARK_ATTR}="${CSS.escape(id)}"]`,
  );
  if (!el) return false;
  el.scrollIntoView({ behavior: "smooth", block: "center" });
  el.classList.add("lesson-highlight-flash");
  window.setTimeout(() => el.classList.remove("lesson-highlight-flash"), 1600);
  return true;
}
