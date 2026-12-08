/**
 * Tiny deterministic SQL subset interpreter used by the Learn-tab exercises.
 * Supports: SELECT cols|* FROM t [WHERE ...] [ORDER BY col [ASC|DESC]] [LIMIT n]
 * WHERE understands = != <> > < >= <=, AND, OR, LIKE, IN (...), and parentheses-free
 * chains evaluated left to right with AND binding tighter than OR.
 */

export type Row = Record<string, string | number>;

export type Table = {
  name: string;
  columns: string[];
  rows: Row[];
};

export type QueryResult = {
  columns: string[];
  rows: (string | number)[][];
  /** rows examined before filtering — used by the engine-trace exercise */
  scanned: number;
  /** true when the WHERE clause was a simple equality on the indexed column */
  usedIndex: boolean;
  indexColumn?: string;
};

export type RunOutcome =
  | { ok: true; result: QueryResult }
  | { ok: false; error: string };

const HELP =
  "I can only run SELECT … FROM … WHERE … ORDER BY … LIMIT here.";

/* ------------------------------- tokenizer ------------------------------- */

type Token = { t: "word" | "string" | "number" | "op" | "punc"; v: string };

function tokenize(sql: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < sql.length) {
    const c = sql[i]!;
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (c === ";") {
      i++;
      continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1;
      let s = "";
      while (j < sql.length && sql[j] !== c) {
        s += sql[j];
        j++;
      }
      out.push({ t: "string", v: s });
      i = j + 1;
      continue;
    }
    if (/[0-9]/.test(c)) {
      let j = i;
      let s = "";
      while (j < sql.length && /[0-9.]/.test(sql[j]!)) {
        s += sql[j];
        j++;
      }
      out.push({ t: "number", v: s });
      i = j;
      continue;
    }
    if (/[a-zA-Z_]/.test(c)) {
      let j = i;
      let s = "";
      while (j < sql.length && /[a-zA-Z_0-9]/.test(sql[j]!)) {
        s += sql[j];
        j++;
      }
      out.push({ t: "word", v: s });
      i = j;
      continue;
    }
    if (c === "<" || c === ">" || c === "!" || c === "=") {
      const two = sql.slice(i, i + 2);
      if (two === "<=" || two === ">=" || two === "!=" || two === "<>") {
        out.push({ t: "op", v: two });
        i += 2;
        continue;
      }
      out.push({ t: "op", v: c });
      i++;
      continue;
    }
    if (c === "*" || c === "," || c === "(" || c === ")") {
      out.push({ t: "punc", v: c });
      i++;
      continue;
    }
    throw new Error(`I don't understand the character "${c}".`);
  }
  return out;
}

/* -------------------------------- matching ------------------------------- */

type Cond = { col: string; op: string; value: string | number | (string | number)[] };
type Clause = { conds: Cond[] }; // AND-joined
type Where = { clauses: Clause[] }; // OR-joined

function likeMatch(value: string, pattern: string) {
  const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/%/g, ".*").replace(/_/g, ".");
  return new RegExp(`^${escaped}$`, "i").test(value);
}

function cmp(cell: string | number | undefined, c: Cond): boolean {
  if (cell === undefined) return false;
  if (c.op === "IN") {
    const list = c.value as (string | number)[];
    return list.some((v) => String(v).toLowerCase() === String(cell).toLowerCase());
  }
  if (c.op === "LIKE") return likeMatch(String(cell), String(c.value));

  const bothNumeric = typeof cell === "number" && typeof c.value === "number";
  const a = bothNumeric ? (cell as number) : String(cell).toLowerCase();
  const b = bothNumeric ? (c.value as number) : String(c.value).toLowerCase();
  switch (c.op) {
    case "=":
      return a === b;
    case "!=":
    case "<>":
      return a !== b;
    case ">":
      return a > b;
    case "<":
      return a < b;
    case ">=":
      return a >= b;
    case "<=":
      return a <= b;
    default:
      return false;
  }
}

/* --------------------------------- parser -------------------------------- */

export function runQuery(sql: string, table: Table, indexColumn?: string): RunOutcome {
  let tokens: Token[];
  try {
    tokens = tokenize(sql);
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (tokens.length === 0) return { ok: false, error: "Type a query to run it." };

  let p = 0;
  const peek = () => tokens[p];
  const isWord = (w: string) => peek()?.t === "word" && peek()!.v.toUpperCase() === w;
  const eatWord = (w: string) => {
    if (!isWord(w)) return false;
    p++;
    return true;
  };

  if (!eatWord("SELECT")) return { ok: false, error: `Queries start with SELECT. ${HELP}` };

  // select list
  let cols: string[] = [];
  if (peek()?.t === "punc" && peek()!.v === "*") {
    p++;
    cols = [...table.columns];
  } else {
    for (;;) {
      const tk = peek();
      if (!tk || tk.t !== "word") return { ok: false, error: "Expected a column name after SELECT." };
      const col = table.columns.find((c) => c.toLowerCase() === tk.v.toLowerCase());
      if (!col)
        return {
          ok: false,
          error: `There is no column called "${tk.v}" in ${table.name}. Columns: ${table.columns.join(", ")}.`,
        };
      cols.push(col);
      p++;
      if (peek()?.t === "punc" && peek()!.v === ",") {
        p++;
        continue;
      }
      break;
    }
  }

  if (!eatWord("FROM")) return { ok: false, error: `Add a FROM clause, e.g. FROM ${table.name}. ${HELP}` };
  const tbl = peek();
  if (!tbl || tbl.t !== "word") return { ok: false, error: "Expected a table name after FROM." };
  if (tbl.v.toLowerCase() !== table.name.toLowerCase())
    return { ok: false, error: `The only table here is "${table.name}".` };
  p++;

  // WHERE
  let where: Where | null = null;
  if (isWord("WHERE")) {
    p++;
    const clauses: Clause[] = [];
    let conds: Cond[] = [];
    for (;;) {
      const colTok = peek();
      if (!colTok || colTok.t !== "word")
        return { ok: false, error: "Expected a column name in the WHERE clause." };
      const col = table.columns.find((c) => c.toLowerCase() === colTok.v.toLowerCase());
      if (!col) return { ok: false, error: `There is no column called "${colTok.v}".` };
      p++;

      let op: string;
      const opTok = peek();
      if (opTok?.t === "op") {
        op = opTok.v;
        p++;
      } else if (opTok?.t === "word" && opTok.v.toUpperCase() === "LIKE") {
        op = "LIKE";
        p++;
      } else if (opTok?.t === "word" && opTok.v.toUpperCase() === "IN") {
        op = "IN";
        p++;
      } else {
        return { ok: false, error: `Expected a comparison after "${col}" (=, !=, >, <, >=, <=, LIKE, IN).` };
      }

      let value: string | number | (string | number)[];
      if (op === "IN") {
        if (!(peek()?.t === "punc" && peek()!.v === "("))
          return { ok: false, error: "IN needs a list in brackets, e.g. IN ('CSE', 'ECE')." };
        p++;
        const list: (string | number)[] = [];
        for (;;) {
          const v = peek();
          if (!v) return { ok: false, error: "Unclosed IN list." };
          if (v.t === "punc" && v.v === ")") {
            p++;
            break;
          }
          if (v.t === "punc" && v.v === ",") {
            p++;
            continue;
          }
          list.push(v.t === "number" ? Number(v.v) : v.v);
          p++;
        }
        value = list;
      } else {
        const v = peek();
        if (!v || (v.t !== "string" && v.t !== "number" && v.t !== "word"))
          return { ok: false, error: "Expected a value to compare against." };
        value = v.t === "number" ? Number(v.v) : v.v;
        p++;
      }

      conds.push({ col, op, value });

      if (isWord("AND")) {
        p++;
        continue;
      }
      if (isWord("OR")) {
        p++;
        clauses.push({ conds });
        conds = [];
        continue;
      }
      break;
    }
    clauses.push({ conds });
    where = { clauses };
  }

  // ORDER BY
  let orderCol: string | null = null;
  let orderDesc = false;
  if (isWord("ORDER")) {
    p++;
    if (!eatWord("BY")) return { ok: false, error: "Write ORDER BY <column>." };
    const t = peek();
    if (!t || t.t !== "word") return { ok: false, error: "Expected a column name after ORDER BY." };
    const col = table.columns.find((c) => c.toLowerCase() === t.v.toLowerCase());
    if (!col) return { ok: false, error: `There is no column called "${t.v}".` };
    orderCol = col;
    p++;
    if (isWord("DESC")) {
      orderDesc = true;
      p++;
    } else if (isWord("ASC")) {
      p++;
    }
  }

  // LIMIT
  let limit: number | null = null;
  if (isWord("LIMIT")) {
    p++;
    const t = peek();
    if (!t || t.t !== "number") return { ok: false, error: "LIMIT needs a number, e.g. LIMIT 1." };
    limit = Number(t.v);
    p++;
  }

  if (p < tokens.length)
    return { ok: false, error: `I got lost near "${tokens[p]!.v}". ${HELP}` };

  // evaluate
  let rows = table.rows;
  let usedIndex = false;
  if (where) {
    const single =
      where.clauses.length === 1 &&
      where.clauses[0]!.conds.length === 1 &&
      where.clauses[0]!.conds[0]!;
    if (indexColumn && single && single.op === "=" && single.col === indexColumn) usedIndex = true;
    rows = rows.filter((r) =>
      where!.clauses.some((cl) => cl.conds.every((c) => cmp(r[c.col], c))),
    );
  }
  const scanned = usedIndex ? 1 : table.rows.length;

  let out = [...rows];
  if (orderCol) {
    const col = orderCol;
    out.sort((a, b) => {
      const x = a[col];
      const y = b[col];
      if (typeof x === "number" && typeof y === "number") return x - y;
      return String(x).localeCompare(String(y));
    });
    if (orderDesc) out.reverse();
  }
  if (limit !== null) out = out.slice(0, limit);

  return {
    ok: true,
    result: {
      columns: cols,
      rows: out.map((r) => cols.map((c) => r[c] ?? "")),
      scanned,
      usedIndex,
      indexColumn,
    },
  };
}

/** Deterministic comparison of two result sets (column names + cell values, order matters). */
export function sameResult(a: QueryResult, b: QueryResult) {
  if (a.columns.length !== b.columns.length) return false;
  if (a.columns.some((c, i) => c.toLowerCase() !== b.columns[i]!.toLowerCase())) return false;
  if (a.rows.length !== b.rows.length) return false;
  return a.rows.every((row, i) => row.every((cell, j) => String(cell) === String(b.rows[i]![j])));
}
