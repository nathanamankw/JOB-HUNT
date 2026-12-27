import test from "node:test";
import assert from "node:assert/strict";
import { BOARDS, GROUPS, PLACES } from "./searches.js";
import { clean, merge, withStatus, sameJob } from "./tracker.js";
import { match, place, shortlist, keep, byPriority, yearsOf } from "./lib/match.js";
import { workdayDate, parseJobBank, jobBankYears, adzunaPlace } from "./lib/sources.js";

test("every board builds an https link that carries the query", () => {
  for (const board of BOARDS)
    for (const where of Object.keys(PLACES)) {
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
  assert.equal(match(posting).area, "Risk, compliance and audit");
  assert.equal(match({ ...posting, title: "Data Analyst", location: "Remote - Canada" }).where, "remote");
  for (const title of ["Senior Data Analyst", "Business Analyst II", "Risk Manager", "Data Analyst Intern", "Account Executive"])
    assert.equal(match({ ...posting, title }), null, title);
});

test("locations outside Ontario and Canada-eligible remote are dropped", () => {
  assert.equal(place("Ontario, CA"), null);
  assert.equal(place("London, UK"), null);
  assert.equal(place("Remote - US", true), null);
  assert.equal(place("Calgary, AB"), null);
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

test("Job Bank entries are read from the feed", () => {
  const [job] = parseJobBank(`<feed><entry><title type="html"><![CDATA[systems analyst]]></title>
    <link rel="alternate" href="https://www.jobbank.gc.ca/jobsearch/jobposting/123"/><updated>2026-01-02T10:00:00Z</updated>
    <summary type="html"><![CDATA[<strong>Location:</strong> North York (ON)  <br /><strong>Employer:</strong> A &amp; B<br />]]></summary></entry></feed>`);
  assert.deepEqual([job.id, job.title, job.company, job.location], ["jb-123", "Systems analyst", "A & B", "North York, ON"]);
});

test("wider roles match without letting in unrelated ones", () => {
  for (const title of ["IT Support Technician", "Help Desk Agent", "Compensation Analyst", "Project Coordinator"])
    assert.ok(match({ ...posting, title }), title);
  for (const title of ["Security Guard", "HVAC Technician", "Sales Associate"]) assert.equal(match({ ...posting, title }), null, title);
});

test("Adzuna locations are shortened", () => {
  assert.equal(adzunaPlace({ area: ["Canada", "Ontario", "Ottawa region"], display_name: "Ottawa, Ottawa region" }), "Ottawa, ON");
  assert.equal(adzunaPlace({ area: ["Canada"], display_name: "Canada" }), "Canada");
});

test("a tracked job is recognised from another source", () => {
  const record = { id: "a", link: "https://x.test/1", company: "Acme", title: "Analyst" };
  assert.ok(sameJob(record, { id: "b", company: "acme", title: "analyst" }));
  assert.ok(!sameJob(record, { id: "b", link: "https://x.test/2", company: "Acme", title: "Consultant" }));
});

test("a failed refresh does not shrink the list", () => {
  const before = [{ id: "1" }, { id: "2" }];
  assert.deepEqual(keep(before, [], false).map((j) => j.id), ["1", "2"]);
  assert.deepEqual(keep(before, [{ id: "3" }], true).map((j) => j.id), ["3"]);
});

test("locations are ranked Ottawa and remote, then Ontario, then Montreal and BC", () => {
  assert.equal(place("Kanata, ON"), "ottawa");
  assert.equal(place("Toronto, ON; Remote (Canada)"), "remote");
  assert.equal(place("Toronto, ON"), "ontario");
  assert.equal(place("Montréal, QC"), "montreal");
  assert.equal(place("Vancouver, BC"), "bc");
  assert.equal(place("Vancouver, WA"), null);
  const jobs = shortlist(["Vancouver, BC", "Toronto, ON", "Ottawa, ON"].map((location, i) => ({ ...posting, location, link: `https://x.test/${i}` })));
  assert.deepEqual(jobs.sort(byPriority).map((j) => j.where), ["ottawa", "ontario", "bc"]);
});

test("the wider field and role lists match, senior and 5+ year roles do not", () => {
  for (const title of ["SOC Analyst", "Privacy Officer", "Project Management Office Coordinator", "ServiceNow Developer", "Scrum Master", "Management Trainee", "Treasury Analyst", "UAT Tester", "Identity and Access Management Analyst"])
    assert.ok(match({ ...posting, title }), title);
  for (const title of ["Project Manager", "Security Officer", "Data Entry Clerk", "Civil Engineer", "Software Sales Representative"])
    assert.equal(match({ ...posting, title }), null, title);
  assert.equal(match({ ...posting, text: "Requires 7+ years of relevant experience." }), null);
  assert.ok(match({ ...posting, text: "We have served clients for 10 years. 1-3 years of experience." }));
});

test("plain software development is left out, testing is not", () => {
  assert.equal(match({ ...posting, title: "Software Engineer (Python)" }), null);
  assert.ok(match({ ...posting, title: "Software Developer in Test" }));
});

test("years of experience are read from descriptions", () => {
  assert.equal(yearsOf("1-2 years of experience in analytics"), 1);
  assert.equal(yearsOf("Minimum of three (3) years' related experience"), 3);
  assert.equal(yearsOf("3+ yrs experience; 1 year of SQL experience"), 3);
  assert.equal(yearsOf("We have been in business for 20 years."), null);
  assert.equal(match({ ...posting, text: "2 years of experience" }).entry, true);
  assert.equal(match({ ...posting, text: "3 years of experience" }), null);
  assert.equal(match({ ...posting, title: "Intermediate Business Analyst" }), null);
  assert.equal(match(match({ ...posting, text: "2 years of experience" })).years, 2);
});

test("a year in a title is not a sign of an entry role", () => {
  const title = "Business Analyst, Temporary (until August 2027)";
  assert.equal(match({ ...posting, title }).entry, false);
  assert.equal(match({ ...posting, title: "Associate, Risk" }).entry, false);
  assert.equal(match({ ...posting, title: "Junior Business Analyst" }).entry, true);
  assert.equal(match({ ...posting, title: "Behaviour Analyst" }), null);
  assert.equal(match({ ...posting, text: "Five (5) years recent related experience in a consultant position (Essential)" }), null);
});

test("a source can vouch for the level, but stated years win", () => {
  const plainTitle = { ...posting, title: "Business Analyst" };
  assert.equal(match(plainTitle).entry, false);
  assert.equal(match({ ...plainTitle, mentions: "1–2 years" }).entry, true);
  assert.equal(match({ ...plainTitle, junior: true }).entry, true);
  assert.equal(match({ ...plainTitle, junior: true, text: "5 years of experience" }), null);
});

test("Job Bank's experience line is read", () => {
  const page = (text) => `<p property="experienceRequirements qualification"> <span>${text}</span></p>`;
  assert.equal(jobBankYears(page("2 years to less than 3 years")), 2);
  assert.equal(jobBankYears(page("7 months to less than 1 year")), 0);
  assert.equal(jobBankYears(page("5 years or more")), 5);
  assert.equal(jobBankYears("<p>none</p>"), null);
});
