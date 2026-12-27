import test from "node:test";
import assert from "node:assert/strict";
import { BOARDS, GROUPS } from "./searches.js";
import { clean, merge, withStatus } from "./tracker.js";
import { match, place, shortlist } from "./lib/match.js";
import { workdayDate } from "./lib/sources.js";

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

const posting = { title: "Junior Risk Analyst", company: "Acme", location: "Toronto, ON", link: "https://x.test/1", posted: new Date().toISOString() };

test("matching keeps entry roles in Ontario or remote Canada", () => {
  assert.equal(match(posting).area, "Cyber and risk");
  assert.equal(match({ ...posting, title: "Data Analyst", location: "Remote - Canada" }).where, "remote");
  for (const title of ["Senior Data Analyst", "Business Analyst II", "Risk Manager", "Data Analyst Intern", "Account Executive"])
    assert.equal(match({ ...posting, title }), null, title);
});

test("locations outside Ontario and Canada-eligible remote are dropped", () => {
  assert.equal(place("Ontario, CA"), null);
  assert.equal(place("London, UK"), null);
  assert.equal(place("Remote - US", true), null);
  assert.equal(place("Vancouver, Canada"), null);
  assert.equal(place("Canada"), "remote");
});

test("shortlist drops old and duplicate postings", () => {
  const old = { ...posting, title: "Data Analyst", posted: "2000-01-01" };
  assert.equal(shortlist([posting, { ...posting }, old]).length, 1);
});

test("Workday ages become dates", () => {
  const now = Date.parse("2026-01-31T00:00:00Z");
  assert.equal(workdayDate("Posted Today", now).slice(0, 10), "2026-01-31");
  assert.equal(workdayDate("Posted 3 Days Ago", now).slice(0, 10), "2026-01-28");
  assert.equal(workdayDate("Posted 30+ Days Ago", now).slice(0, 10), "2025-12-02");
  assert.equal(workdayDate("", now), "");
});
