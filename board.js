// The notice board: loads matched jobs and links each one to the tracker.
import { track, untrack, recordFor } from "./app.js";
import { keep, shortlist, byPriority, TIERS } from "./lib/match.js";
import snapshot from "./lib/snapshot.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};

const SEEN = "job-hunt:seen";
const HIDDEN = "job-hunt:hidden";
const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key)) || [];
  } catch {
    return [];
  }
};

// "New" means not on the board during an earlier visit. The first visit marks nothing.
const seen = new Set(read(SEEN));
const firstVisit = seen.size === 0;
const hidden = new Set(read(HIDDEN));
let feed = { jobs: [], failed: [] };

const isNew = (job) => !firstVisit && !seen.has(job.id);

function ago(date) {
  const hours = Math.max(0, Math.round((Date.now() - Date.parse(date)) / 36e5));
  if (hours < 24) return hours <= 1 ? "1 hour ago" : `${hours} hours ago`;
  const days = Math.round(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

const keyOf = (job) => `${job.company}|${job.title}|${job.location}`.toLowerCase();
const isDeleted = (job) => hidden.has(job.id) || hidden.has(keyOf(job));
// Applied jobs are checked off the board; they live under the Applied tab.
const isOpen = (job) => !isDeleted(job) && (recordFor(job)?.status ?? "Saved") === "Saved";

let lastDeleted;
const storeDeleted = () => localStorage.setItem(HIDDEN, JSON.stringify([...hidden]));

function remove(job) {
  hidden.add(job.id).add(keyOf(job));
  lastDeleted = job;
  storeDeleted();
  $("undo").hidden = false;
  render();
}

function experienceOf(job) {
  if (job.years != null) return job.years === 0 ? "No experience needed" : `Asks ${job.years}+ ${job.years === 1 ? "year" : "years"}`;
  if (job.mentions) return `Mentions ${job.mentions}`;
  if (job.junior) return "Listed as entry level";
  if (job.full) return job.entry ? "Junior title, no years stated" : "No years stated";
  return job.entry ? "Junior title, years not checked" : "Years not checked: open to confirm";
}
const fitsExperience = (job, choice) => choice === "all" || job.entry;

function item(job) {
  const saved = Boolean(recordFor(job));
  const title = el("div", {}, el("strong", { textContent: job.title }));
  if (isNew(job)) title.append(el("span", { className: "new", textContent: "New" }));

  const actions = el("div", { className: "actions" },
    el("a", { className: "apply", href: job.link, target: "_blank", rel: job.source === "Remote OK" ? "noopener" : "noopener noreferrer", textContent: "View" }),
    el("button", { type: "button", textContent: saved ? "Saved ✓" : "Save", onclick: () => (saved ? untrack(job) : track(job, "Saved")) }),
    el("button", { type: "button", textContent: "I applied", onclick: () => track(job, "Applied") }),
    el("button", { type: "button", textContent: "Delete", onclick: () => remove(job) }),
  );

  return el(
    "li",
    {},
    el("div", { className: "info" },
      title,
      el("span", { textContent: `${job.company} · ${job.location}` }),
      el("small", { className: "muted" },
        `Posted ${ago(job.posted)} · ${experienceOf(job)} · ${job.area} · via `,
        job.source === "Adzuna"
          ? el("a", { className: "adzuna", href: "https://www.adzuna.ca", target: "_blank", rel: "noopener", textContent: "Adzuna" })
          : job.source,
      ),
    ),
    actions,
  );
}

const HEADINGS = ["Ottawa and remote (Canada)", "Rest of Ontario", "Montreal and British Columbia"];

function withHeadings(jobs) {
  return jobs.flatMap((job, i) => {
    const tier = TIERS[job.where];
    if (i && TIERS[jobs[i - 1].where] === tier) return [item(job)];
    const count = jobs.filter((j) => TIERS[j.where] === tier).length;
    return [el("li", { className: "heading", textContent: `${HEADINGS[tier]} (${count})` }), item(job)];
  });
}

function render() {
  const area = $("f-area").value;
  const where = $("f-where").value;
  const oldest = Date.now() - Number($("f-age").value) * 864e5;
  const jobs = feed.jobs.filter(
    (j) => isOpen(j) && fitsExperience(j, $("f-exp").value) && (!area || j.area === area) && (!where || (where === "top" ? TIERS[j.where] === 0 : j.where === where)) && Date.parse(j.posted) >= oldest,
  );
  const sort = $("f-sort").value;
  if (sort === "priority") jobs.sort(byPriority);
  if (sort === "fit") jobs.sort((a, b) => b.score - a.score || byPriority(a, b));
  $("listings").replaceChildren(...(sort === "priority" ? withHeadings(jobs) : jobs.map(item)));

  if (!feed.jobs.length) return;
  $("count-jobs").textContent = feed.jobs.filter((j) => isOpen(j) && fitsExperience(j, $("f-exp").value)).length;
  const fresh = jobs.filter(isNew).length;
  $("status").textContent = [
    `${jobs.length} ${jobs.length === 1 ? "job" : "jobs"}`,
    fresh ? `${fresh} new since your last visit` : "",
    feed.updated ? `checked ${new Date(feed.updated).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}` : "saved list",
    feed.failed.length ? `${feed.failed.length} sources unavailable` : "",
    feed.adzuna ? "" : "Adzuna not connected yet",
  ].filter(Boolean).join(" · ");
}

const FEEDS = ["/api/jobs", "/api/adzuna", "/api/jobbank", "/api/workday", "/api/jooble"];
const CACHE = "job-hunt:feeds5";
// Start from the saved lists so the board is full while the slower feeds are still loading.
const SAVED = { "/api/jobs": "employers", "/api/adzuna": "adzuna", "/api/jobbank": "jobbank", "/api/workday": "workday" };
const results = new Map(Object.entries(SAVED).map(([url, group]) => [url, { jobs: shortlist(snapshot[group]), failed: [] }]));
for (const [url, result] of read(CACHE)) results.set(url, result);
const recent = (job) => Date.now() - Date.parse(job.posted) < 45 * 864e5;

// Feeds arrive at different speeds, so the board redraws as each one lands.
function combine() {
  const loaded = [...results.values()];
  const keys = new Set();
  const jobs = loaded
    .flatMap((r) => r.jobs)
    .sort((a, b) => Date.parse(b.posted) - Date.parse(a.posted))
    .filter((j) => {
      const key = `${j.company}|${j.title}|${j.location}`.toLowerCase();
      return !keys.has(key) && keys.add(key);
    });
  feed = {
    jobs,
    updated: loaded.map((r) => r.updated).filter(Boolean).sort().at(-1),
    failed: loaded.flatMap((r) => r.failed),
    adzuna: results.get("/api/adzuna")?.adzuna ?? true,
  };
  const areas = [...new Set(jobs.map((j) => j.area))].sort();
  const chosen = $("f-area").value;
  $("f-area").replaceChildren(new Option("All areas", ""), ...areas.map((a) => new Option(a, a)));
  $("f-area").value = areas.includes(chosen) ? chosen : "";
  render();
}

async function load() {
  let pending = FEEDS.length;
  if (results.size) combine();
  await Promise.all(FEEDS.map(async (url) => {
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error(response.status);
      const next = await response.json();
      // Adzuna's searches only return the newest matches, so its list builds up over time.
      const complete = url !== "/api/adzuna" && next.failed.length === 0 && next.total > 0;
      next.jobs = keep(results.get(url)?.jobs.filter(recent), next.jobs, complete).filter((j) => !next.tooMany?.includes(j.id));
      results.set(url, next);
    } catch {
      // Keep what was loaded before; the other feeds still show.
    }
    pending -= 1;
    if (results.size) {
      combine();
      if (pending) $("status").textContent += " · still loading more…";
    } else if (!pending) {
      $("status").textContent = "Could not load jobs. Try Refresh in a minute.";
    }
  }));
  try {
    localStorage.setItem(CACHE, JSON.stringify([...results]));
  } catch {
    // Storage is full: the board still works, it just loads from the network next time.
  }
  localStorage.setItem(SEEN, JSON.stringify([...new Set([...seen, ...feed.jobs.map((j) => j.id)])].slice(-10000)));
}

for (const id of ["f-area", "f-where", "f-exp", "f-age", "f-sort"]) $(id).onchange = render;
$("refresh").onclick = load;
document.addEventListener("tracker-change", render);
$("undo").querySelector("button").onclick = () => {
  hidden.delete(lastDeleted.id);
  hidden.delete(keyOf(lastDeleted));
  storeDeleted();
  $("undo").hidden = true;
  render();
};
load();
setInterval(load, 15 * 60 * 1000);
