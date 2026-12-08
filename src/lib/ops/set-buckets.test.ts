import { test } from "node:test";
import assert from "node:assert/strict";
import { checkSetBuckets, drawSetPaper, layoutSlots, memberClash, poolOf, setsUsing, type PoolQ, type SetBucketsCtx } from "./set-buckets";

const q = (id: string, extra: Partial<PoolQ> = {}): PoolQ => ({ id, difficulty: "easy", type: "mcq", ...extra });
const A = ["a1", "a2", "a3", "a4", "a5", "a6"].map((id) => q(id));
const B = ["b1", "b2", "b3", "b4", "b5"].map((id) => q(id));
const names: Record<string, string> = { A: "Alpha", B: "Beta" };
const ctx = (over: Partial<SetBucketsCtx> = {}): SetBucketsCtx => ({
  total: 10,
  rows: [{ bucketId: "A", gives: 6 }, { bucketId: "B", gives: 4 }],
  pins: [],
  pools: { A, B },
  members: { A: A.map((x) => x.id), B: B.map((x) => x.id) },
  nameOf: (id) => names[id] ?? id,
  ...over,
});
const errs = (over: Partial<SetBucketsCtx>) => checkSetBuckets(ctx(over)).errors.join(" | ");

test("pool = bucket questions + rule matches, limited to eligible questions", () => {
  const eligible = [q("m1"), q("r1", { difficulty: "hard" }), q("x")];
  const pool = poolOf({ bucketId: "A", gives: 1, rule: { difficulty: "hard" } }, ["m1", "draft"], eligible);
  assert.deepEqual(pool.map((x) => x.id), ["m1", "r1"]);
});

test("gives must add up to the total", () => {
  assert.equal(errs({}), "");
  assert.match(errs({ total: 12 }), /Bucket counts add up to 10; the total is 12\./);
});

test("gives is 1-500 and cannot exceed the pool", () => {
  assert.match(errs({ rows: [{ bucketId: "A", gives: 0 }, { bucketId: "B", gives: 4 }] }), /Alpha gives \(1–500\)/);
  assert.match(errs({ rows: [{ bucketId: "A", gives: 4 }, { bucketId: "B", gives: 6 }] }), /Only 5 questions in Beta; 6 needed\./);
});

test("at most 50 buckets, each once", () => {
  const rows = Array.from({ length: 51 }, (_, i) => ({ bucketId: `k${i}`, gives: 1 }));
  assert.match(checkSetBuckets(ctx({ rows, total: 51 })).errors.join("|"), /at most 50 buckets/);
  assert.match(errs({ rows: [{ bucketId: "A", gives: 5 }, { bucketId: "A", gives: 5 }] }), /Alpha is attached twice/);
});

test("a question may be in only one bucket of a set; rule overlaps are only flagged", () => {
  assert.deepEqual(memberClash("B", [{ bucketId: "A", gives: 1 }], { A: ["s"], B: ["s", "t"] }), { otherId: "A", count: 1 });
  assert.match(errs({ members: { A: ["a1"], B: ["a1"] } }), /1 question in both Alpha and Beta/);
  const r = checkSetBuckets(ctx({ pools: { A, B: [...B, A[0]!] } }));
  assert.deepEqual(r.errors, []);
  assert.match(r.warnings[0]!, /Rule overlap: 1 question fit both Alpha and Beta/);
});

test("a pinned bucket owns positions from its pin for as many as it gives", () => {
  const rows = [{ bucketId: "A", gives: 6 }, { bucketId: "B", gives: 4, pinnedPosition: 2 }];
  assert.deepEqual(layoutSlots(rows, [], 10).map((s) => s.bucketId).join(""), "ABBBBAAAAA");
  assert.match(errs({ rows: [{ bucketId: "A", gives: 6 }, { bucketId: "B", gives: 4, pinnedPosition: 8 }] }), /needs positions 8–11; the paper has 10/);
  assert.match(errs({ rows: [{ bucketId: "A", gives: 6, pinnedPosition: 1 }, { bucketId: "B", gives: 4, pinnedPosition: 5 }] }), /overlap/);
});

test("question pins: once per position and question, within gives, in the pool, in the right block", () => {
  const pin = (bucketId: string, questionId: string, position: number) => ({ bucketId, questionId, position });
  assert.equal(errs({ pins: [pin("A", "a1", 3)] }), "");
  assert.match(errs({ pins: [pin("A", "a1", 3), pin("B", "b1", 3)] }), /Position 3 is pinned more than once/);
  assert.match(errs({ pins: [pin("A", "a1", 3), pin("A", "a1", 4)] }), /pinned more than once/);
  assert.match(errs({ pins: [pin("A", "zz", 3)] }), /not in Alpha's pool/);
  assert.match(errs({ pins: [pin("A", "a1", 11)] }), /positions run 1–10/);
  const rows = [{ bucketId: "A", gives: 9 }, { bucketId: "B", gives: 1 }];
  assert.match(checkSetBuckets(ctx({ rows, pools: { A: [...A, q("a7"), q("a8"), q("a9")], B }, pins: [pin("B", "b1", 1), pin("B", "b2", 2)] })).errors.join("|"), /Beta has 2 pinned questions but gives 1/);
  const blocked = [{ bucketId: "A", gives: 6, pinnedPosition: 1 }, { bucketId: "B", gives: 4 }];
  assert.match(errs({ rows: blocked, pins: [pin("B", "b1", 2)] }), /sits inside Alpha's positions \(1–6\)/);
  assert.match(errs({ rows: blocked, pins: [pin("A", "a1", 8)] }), /Alpha owns positions 1–6; its question pinned at 8 must be inside/);
});

test("every paper keeps pins and blocks in place and never repeats a question", () => {
  const c = ctx({
    rows: [{ bucketId: "A", gives: 6 }, { bucketId: "B", gives: 4, pinnedPosition: 7 }],
    pins: [{ bucketId: "A", questionId: "a3", position: 2 }, { bucketId: "B", questionId: "b5", position: 10 }],
  });
  const seen = new Set<string>();
  for (let i = 0; i < 30; i++) {
    const paper = drawSetPaper(c)!;
    assert.equal(paper.length, 10);
    assert.equal(new Set(paper.map((x) => x.id)).size, 10);
    assert.equal(paper[1]!.id, "a3");
    assert.equal(paper[9]!.id, "b5");
    assert.ok(paper.slice(6).every((x) => x.id.startsWith("b")));
    assert.ok(paper.slice(0, 6).every((x) => x.id.startsWith("a")));
    seen.add(paper.map((x) => x.id).join());
  }
  assert.ok(seen.size > 1);
  assert.equal(drawSetPaper(ctx({ total: 11 })), null);
});

test("sets using a bucket are those in Buckets mode that attach it", () => {
  const sets = [
    { title: "S1", mode: "buckets", setBuckets: [{ bucketId: "A", gives: 1 }] },
    { title: "S2", mode: "auto", setBuckets: [{ bucketId: "A", gives: 1 }] },
  ];
  assert.deepEqual(setsUsing("A", sets).map((s) => s.title), ["S1"]);
});
