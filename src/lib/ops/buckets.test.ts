import { test } from "node:test";
import assert from "node:assert/strict";
import { BTL_LEVELS, ZERO_BTL, drawPaper, paperErrors, validBtl, type PaperSpec, type BtlLevel } from "./buckets";

type Q = { id: string; bucket: string; difficulty: "easy" | "medium" | "hard"; bloomLevel: BtlLevel };
const q = (id: string, bucket: string, difficulty: Q["difficulty"], bloomLevel: BtlLevel): Q => ({ id, bucket, difficulty, bloomLevel });
const bucketOf = (q: Q) => q.bucket;
const pool = [q("a1", "a", "easy", "remember"), q("a2", "a", "medium", "understand"), q("b1", "b", "easy", "understand"), q("b2", "b", "medium", "remember")];
const spec: PaperSpec = { bucketCounts: { a: 1, b: 1 }, total: 2, difficultyCounts: { easy: 1, medium: 1, hard: 0 }, btlCounts: { ...ZERO_BTL, remember: 1, understand: 1 } };
const errors = (s: PaperSpec, p = pool) => paperErrors(p, bucketOf, s, "chapter", (id) => id);

test("every question requires one of BTL-1 through BTL-6", () => {
  assert.equal(BTL_LEVELS.length, 6);
  assert.equal(validBtl("create"), true);
  assert.equal(validBtl(undefined), false);
  assert.equal(validBtl("invent"), false);
});
test("BTL counts must equal total", () => {
  assert.ok(errors({ ...spec, btlCounts: { ...ZERO_BTL, remember: 1 } }).includes("BTL counts add up to 1; the total is 2."));
});
test("BTL availability is checked", () => {
  assert.ok(errors({ ...spec, btlCounts: { ...ZERO_BTL, create: 2 } }).includes("Only 0 BTL-6 questions in the selected chapters; 2 needed."));
});
test("three-way integer infeasibility is blocked although all pairwise counts work", () => {
  assert.equal(drawPaper(pool, bucketOf, spec, 1), null);
  const e = errors(spec);
  assert.equal(e.length, 1);
  assert.match(e[0] ?? "", /Can't build a paper: BTL-[12] needs 1, but only 0 BTL-[12] questions fit the other counts\./);
  assert.deepEqual(errors({ ...spec, btlCounts: null }), []);
  assert.deepEqual(errors({ ...spec, difficultyCounts: null }), []);
});
test("valid three-way draws meet every count and randomize questions", () => {
  const rich = [...pool, q("a3", "a", "easy", "understand"), q("a4", "a", "easy", "understand"), q("b3", "b", "medium", "remember"), q("b4", "b", "medium", "remember")];
  assert.deepEqual(errors(spec, rich), []);
  const selections = new Set<string>();
  for (let seed = 1; seed <= 20; seed++) {
    const draw = drawPaper(rich, bucketOf, spec, seed);
    assert.ok(draw);
    assert.equal(draw.length, 2);
    assert.equal(draw.filter((q) => q.bucket === "a").length, 1);
    assert.equal(draw.filter((q) => q.bucket === "b").length, 1);
    assert.equal(draw.filter((q) => q.difficulty === "easy").length, 1);
    assert.equal(draw.filter((q) => q.bloomLevel === "remember").length, 1);
    selections.add(draw.map((q) => q.id).sort().join(","));
  }
  assert.ok(selections.size > 1);
});
test("BTL changes recheck previously valid papers and block new draws", () => {
  const rich = [...pool, q("extra", "a", "easy", "understand")];
  assert.deepEqual(errors(spec, rich), []);
  const moved = rich.map((x) => x.id === "extra" ? { ...x, bloomLevel: "remember" as const } : x);
  assert.equal(errors(spec, moved).length, 1);
  assert.equal(drawPaper(moved, bucketOf, spec, 1), null);
});
test("Any BTL preserves exact difficulty and bucket checks", () => {
  assert.deepEqual(errors({ ...spec, btlCounts: null }), []);
  const draw = drawPaper(pool, bucketOf, { ...spec, btlCounts: null }, 2);
  assert.equal(draw?.length, 2);
  assert.ok(errors({ ...spec, btlCounts: null, difficultyCounts: { easy: 2, medium: 1, hard: 0 } }).includes("Difficulty counts add up to 3; the total is 2."));
});
