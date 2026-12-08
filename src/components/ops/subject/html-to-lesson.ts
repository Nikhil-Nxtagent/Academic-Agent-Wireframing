import type {
  Lesson,
  LessonBlock,
  LessonSection,
} from "@/components/academic/study/lessons/lesson-types";

/**
 * Converts an imported HTML document into the interactive-lesson block schema.
 * Headings become sections, paragraphs become prose, lists become key points,
 * tables and code come through as table/code blocks. The result is a normal
 * authored lesson — same rendering path as JSON-authored lessons.
 */

let seq = 0;
const nextId = (prefix: string) => `${prefix}${++seq}`;

/** Flatten an element's text, turning strong/b and em/i into markdown. */
function inline(node: Node): string {
  let out = "";
  node.childNodes.forEach((n) => {
    if (n.nodeType === Node.TEXT_NODE) {
      out += (n.textContent ?? "").replace(/\s+/g, " ");
    } else if (n.nodeType === Node.ELEMENT_NODE) {
      const tag = (n as Element).tagName.toLowerCase();
      if (tag === "br") out += " ";
      else if (tag === "strong" || tag === "b") {
        const t = inline(n);
        if (t) out += `**${t}**`;
      } else if (tag === "em" || tag === "i") {
        const t = inline(n);
        if (t) out += `*${t}*`;
      } else out += inline(n);
    }
  });
  return out
    .replace(/\*\*\s*\*\*/g, "")
    .replace(/\*\s*\*/g, "")
    .replace(/\s+([.,;:!?)])/g, "$1")
    .trim();
}

function textOf(el: Element): string {
  return (el.textContent ?? "").replace(/\s+/g, " ").trim();
}

function tableBlock(el: Element, warnings: string[]): LessonBlock | null {
  const rows = Array.from(el.querySelectorAll("tr")).map((tr) =>
    Array.from(tr.children).map((c) => inline(c)),
  );
  const caption = el.querySelector("caption") ? textOf(el.querySelector("caption")!) : undefined;
  if (!rows.length) return null;
  let columns: string[];
  let data: string[][];
  const hasHead = el.querySelector("th") !== null;
  if (hasHead || rows.length === 1) {
    columns = rows[0]!;
    data = rows.slice(1);
  } else {
    columns = rows[0]!;
    data = rows.slice(1);
  }
  if (!columns.length) return null;
  if (!data.length) warnings.push("A table had no body rows — only its header was kept.");
  return {
    kind: "table",
    id: nextId("b"),
    caption,
    columns,
    rows: data,
  };
}

function codeBlock(el: Element): LessonBlock | null {
  const codeEl = el.querySelector("code");
  const code = (codeEl ?? el).textContent ?? "";
  if (!code.trim()) return null;
  const cls = codeEl?.getAttribute("class") ?? el.getAttribute("class") ?? "";
  const lang = /language-([\w-]+)/.exec(cls)?.[1];
  return { kind: "code", id: nextId("b"), code: code.replace(/\s+$/, ""), ...(lang ? { language: lang } : {}) };
}

function elementToBlock(el: Element, warnings: string[]): LessonBlock[] {
  switch (el.tagName.toLowerCase()) {
    case "p": {
      const text = inline(el);
      return text ? [{ kind: "prose", id: nextId("b"), text }] : [];
    }
    case "ul":
    case "ol": {
      const points = Array.from(el.querySelectorAll(":scope > li"))
        .map(inline)
        .filter(Boolean);
      return points.length ? [{ kind: "keyPoints", id: nextId("b"), points }] : [];
    }
    case "dl": {
      const points: string[] = [];
      let current = "";
      Array.from(el.children).forEach((child) => {
        const text = inline(child);
        if (!text) return;
        if (child.tagName.toLowerCase() === "dt") {
          if (current) points.push(current);
          current = `**${text}**`;
        } else {
          current = current ? `${current} — ${text}` : text;
        }
      });
      if (current) points.push(current);
      return points.length ? [{ kind: "keyPoints", id: nextId("b"), points }] : [];
    }
    case "table":
      return tableBlock(el, warnings) ? [tableBlock(el, warnings)!] : [];
    case "pre": {
      const b = codeBlock(el);
      return b ? [b] : [];
    }
    case "blockquote": {
      const text = inline(el);
      return text ? [{ kind: "callout", id: nextId("b"), tone: "info", title: "Note", text }] : [];
    }
    case "h4":
    case "h5":
    case "h6": {
      const text = textOf(el);
      return text ? [{ kind: "prose", id: nextId("b"), text: `**${text}**` }] : [];
    }
    case "img": {
      warnings.push(
        `Image "${el.getAttribute("alt") || "unnamed"}" was skipped — lessons render text, tables and code.`,
      );
      return [];
    }
    case "hr":
      return [];
    default: {
      // Containers and unknown wrappers: descend into them.
      if (["div", "section", "article", "figure", "main", "span", "a"].includes(el.tagName.toLowerCase())) {
        const inner = buildBlocksFromChildren(el, warnings);
        if (inner.length) return inner;
        const text = inline(el);
        return text ? [{ kind: "prose", id: nextId("b"), text }] : [];
      }
      const text = inline(el);
      return text ? [{ kind: "prose", id: nextId("b"), text }] : [];
    }
  }
}

function buildBlocksFromChildren(root: Element, warnings: string[]): LessonBlock[] {
  const blocks: LessonBlock[] = [];
  root.childNodes.forEach((n) => {
    if (n.nodeType === Node.ELEMENT_NODE) {
      blocks.push(...elementToBlock(n as Element, warnings));
    } else if (n.nodeType === Node.TEXT_NODE) {
      const text = (n.textContent ?? "").replace(/\s+/g, " ").trim();
      if (text) blocks.push({ kind: "prose", id: nextId("b"), text });
    }
  });
  return blocks;
}

export function htmlToLesson(
  html: string,
  fallbackTitle: string,
): { lesson: Lesson; warnings: string[] } {
  const warnings: string[] = [];
  const doc = new DOMParser().parseFromString(html, "text/html");
  doc.querySelectorAll("script,style,noscript,nav,footer,form").forEach((el) => el.remove());
  const body = doc.body;

  const headingEls = Array.from(body.querySelectorAll("h1,h2,h3"));
  let title = fallbackTitle;
  let sectionHeads = headingEls;
  if (headingEls[0]?.tagName.toLowerCase() === "h1") {
    title = textOf(headingEls[0]) || fallbackTitle;
    sectionHeads = headingEls.slice(1);
  } else {
    const docTitle = doc.querySelector("title")?.textContent?.trim();
    if (docTitle) title = docTitle;
  }

  // Content before the first section heading becomes the intro.
  const introBlocks: LessonBlock[] = [];
  if (sectionHeads.length) {
    let node = body.firstElementChild;
    while (node && node !== sectionHeads[0]) {
      introBlocks.push(...elementToBlock(node, warnings));
      node = node.nextElementSibling;
    }
  }

  const sections: LessonSection[] = sectionHeads.map((head) => {
    const parts: Element[] = [];
    let node = head.nextElementSibling;
    while (node && !/^(h1|h2|h3)$/i.test(node.tagName)) {
      parts.push(node);
      node = node.nextElementSibling;
    }
    const container = doc.createElement("div");
    parts.forEach((p) => container.appendChild(p.cloneNode(true)));
    return {
      id: nextId("s"),
      title: textOf(head) || "Section",
      blocks: buildBlocksFromChildren(container, warnings),
    };
  });

  if (!sectionHeads.length) {
    // No headings — the whole document is a single section.
    const container = doc.createElement("div");
    Array.from(body.children).forEach((c) => container.appendChild(c.cloneNode(true)));
    sections.push({
      id: nextId("s"),
      title,
      blocks: buildBlocksFromChildren(container, warnings),
    });
  }

  const filled = sections.filter((s) => s.blocks.length > 0);
  if (!filled.length) {
    filled.push({ id: nextId("s"), title, blocks: introBlocks.length ? introBlocks : [{ kind: "prose", id: nextId("b"), text: "(No readable content was found in this file.)" }] });
    introBlocks.length = 0;
  }

  // The intro panel shows prose before the first heading; fall back to the
  // first prose block of the first section when the page had no lead-in.
  let intro = introBlocks
    .filter((b): b is Extract<LessonBlock, { kind: "prose" }> => b.kind === "prose")
    .map((b) => b.text)
    .join(" ");
  if (!intro) {
    const firstProse = filled[0]!.blocks.find(
      (b): b is Extract<LessonBlock, { kind: "prose" }> => b.kind === "prose",
    );
    if (firstProse) {
      intro = firstProse.text;
      filled[0]!.blocks = filled[0]!.blocks.filter((b) => b !== firstProse);
    }
  }

  const words = filled
    .flatMap((s) => s.blocks)
    .map((b) => {
      if (b.kind === "prose") return b.text;
      if (b.kind === "keyPoints") return b.points.join(" ");
      if (b.kind === "code") return b.code;
      if (b.kind === "table") return b.rows.flat().join(" ");
      if (b.kind === "callout") return b.text;
      return "";
    })
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;

  return {
    lesson: {
      subjectId: "",
      topicId: "",
      title,
      readingMin: Math.max(1, Math.round(words / 200)),
      intro,
      outcomes: [],
      sections: filled,
      wrapUp: "",
    },
    warnings,
  };
}

/** True when the pasted/uploaded text is HTML rather than lesson JSON. */
export function looksLikeHtml(text: string): boolean {
  return /^\s*<(!doctype|html|body|div|section|article|p|h[1-6]|ul|ol|table|main|head)\b/i.test(text);
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const md = (s: string) =>
  esc(s).replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>").replace(/\*(.+?)\*/g, "<em>$1</em>");

/** Turns a saved lesson back into editable HTML. */
export function lessonToHtml(lesson: { title?: string; intro?: string; sections?: LessonSection[] }): string {
  const out: string[] = [`<h1>${esc(lesson.title ?? "Lesson")}</h1>`];
  if (lesson.intro) out.push(`<p>${md(lesson.intro)}</p>`);
  for (const s of lesson.sections ?? []) {
    out.push(`<h2>${esc(s.title)}</h2>`);
    for (const b of s.blocks as Array<Record<string, any>>) {
      if (b.kind === "prose") out.push(`<p>${md(b.text)}</p>`);
      else if (b.kind === "keyPoints") out.push(`<ul>\n${b.points.map((p: string) => `  <li>${md(p)}</li>`).join("\n")}\n</ul>`);
      else if (b.kind === "callout") out.push(`<blockquote>${md(b.text)}</blockquote>`);
      else if (b.kind === "code") out.push(`<pre><code${b.language ? ` class="language-${b.language}"` : ""}>${esc(b.code)}</code></pre>`);
      else if (b.kind === "table")
        out.push(`<table>${b.caption ? `<caption>${esc(b.caption)}</caption>` : ""}\n  <tr>${b.columns.map((c: string) => `<th>${md(c)}</th>`).join("")}</tr>\n${b.rows.map((r: string[]) => `  <tr>${r.map((c) => `<td>${md(c)}</td>`).join("")}</tr>`).join("\n")}\n</table>`);
    }
  }
  return out.join("\n");
}
