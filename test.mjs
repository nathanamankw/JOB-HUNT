import test from "node:test";
import assert from "node:assert/strict";
import { BOARDS, GROUPS } from "./searches.js";
import { clean, merge, withStatus } from "./tracker.js";

test("every board builds an https link that carries the query", () => {
  for (const board of BOARDS)
    for (const where of ["ontario", "remote"]) {
      const link = new URL(board.build(GROUPS[0].boolean, where));
      assert.equal(link.protocol, "https:");
      assert.ok([...link.searchParams.values()].some((v) => v.startsWith(GROUPS[0].boolean)), board.name);
    }
});

test("unsafe links and unknown statuses are dropped", () => {
  const job = clean({ title: "Analyst", company: "Acme", link: "javascript:alert(1)", status: "??" });
  assert.equal(job.link, "");
  assert.equal(job.status, "Saved");
  assert.equal(clean({ title: "no company" }), null);
});

test("applied date is set once", () => {
  const applied = withStatus({ applied: "" }, "Applied", "2026-01-02");
  assert.equal(applied.applied, "2026-01-02");
  assert.equal(withStatus(applied, "Interview", "2026-02-01").applied, "2026-01-02");
});

test("import updates by id without removing anything", () => {
  const a = clean({ id: "1", title: "A", company: "x" });
  const b = clean({ id: "2", title: "B", company: "y" });
  const out = merge([a, b], [{ ...a, title: "A2" }, null]);
  assert.deepEqual(out.map((j) => j.title), ["A2", "B"]);
});
