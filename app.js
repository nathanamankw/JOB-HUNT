import { GROUPS, BOARDS } from "./searches.js";
import { STATUSES, clean, withStatus, merge, sameJob } from "./tracker.js";

const $ = (id) => document.getElementById(id);
const el = (tag, props = {}, ...children) => {
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
};
const options = (select, values) => select.replaceChildren(...values.map((v) => new Option(v, v)));

// Search

const group = () => GROUPS[$("group").selectedIndex];

function renderBoards() {
  const custom = $("custom").value.trim();
  $("boards").replaceChildren(
    ...BOARDS.map((board) => {
      // LinkedIn reads boolean strings, so it searches the whole area unless you pick or type something.
      const phrase = custom || $("phrase").value;
      const all = !custom && $("phrase").selectedIndex === 0;
      const query = all ? (board.boolean ? group()[$("level").value] : group().phrases[0]) : phrase;
      return el(
        "a",
        { className: "board", href: board.build(query, $("where").value), target: "_blank", rel: "noopener noreferrer" },
        el("strong", { textContent: board.name }),
        el("span", { textContent: all && board.boolean ? "All terms in this area" : query }),
        el("small", { textContent: board.note }),
      );
    }),
  );
}

function renderPhrases() {
  $("phrase").replaceChildren(new Option("Everything in this area", ""), ...group().phrases.map((p) => new Option(p, p)));
  renderBoards();
}

options($("group"), GROUPS.map((g) => g.name));
$("group").onchange = renderPhrases;
$("phrase").onchange = $("where").onchange = $("level").onchange = $("custom").oninput = renderBoards;
renderPhrases();

// Tracker

const KEY = "job-hunt:jobs";
const form = $("add");
let filter = "All";
let view = "jobs";
let jobs = load();

function load() {
  try {
    return merge([], JSON.parse(localStorage.getItem(KEY)) || []);
  } catch {
    return [];
  }
}

function save(next) {
  jobs = next;
  localStorage.setItem(KEY, JSON.stringify(jobs));
  render();
}

// Local calendar date as YYYY-MM-DD.
const today = () => new Date().toLocaleDateString("en-CA");

function resetForm() {
  form.reset();
  form.elements.id.value = "";
  $("save").textContent = "Add job";
  $("cancel").hidden = true;
}

function edit(job) {
  for (const name of ["id", "title", "company", "link", "status", "notes"]) form.elements[name].value = job[name];
  $("save").textContent = "Save changes";
  $("cancel").hidden = false;
  $("add-box").open = true;
  form.elements.title.focus();
}

function row(job) {
  const status = el("select", { ariaLabel: `Status of ${job.title}` });
  options(status, STATUSES);
  status.value = job.status;
  status.onchange = () => save(jobs.map((j) => (j.id === job.id ? withStatus(j, status.value, today()) : j)));

  const title = job.link
    ? el("a", { href: job.link, target: "_blank", rel: "noopener noreferrer", textContent: job.title })
    : job.title;

  const remove = () => {
    if (!confirm(`Delete ${job.title} at ${job.company}?`)) return;
    if (form.elements.id.value === job.id) resetForm();
    save(jobs.filter((j) => j.id !== job.id));
  };

  return el(
    "tr",
    {},
    el("td", {}, title),
    el("td", { textContent: job.company }),
    el("td", {}, status),
    el("td", { textContent: job.applied }),
    el("td", { textContent: job.notes }),
    el("td", {},
      el("button", { type: "button", textContent: "Edit", onclick: () => edit(job) }),
      el("button", { type: "button", textContent: "Delete", onclick: remove }),
    ),
  );
}

const applied = () => jobs.filter((j) => j.status !== "Saved");

function render() {
  const saved = jobs.filter((j) => j.status === "Saved");
  const list = view === "saved" ? saved : applied();

  $("filters").hidden = view !== "applied";
  $("filters").replaceChildren(
    ...["All", ...STATUSES.filter((s) => s !== "Saved")].map((name) => {
      const count = name === "All" ? applied().length : jobs.filter((j) => j.status === name).length;
      const button = el("button", { type: "button", textContent: `${name} (${count})`, onclick: () => { filter = name; render(); } });
      button.setAttribute("aria-pressed", String(filter === name));
      return button;
    }),
  );
  const shown = list.filter((j) => view === "saved" || filter === "All" || j.status === filter).reverse();
  $("jobs").replaceChildren(...shown.map(row));
  $("empty").hidden = shown.length > 0;
  $("list-title").textContent = view === "saved" ? "Saved" : "Applied";
  $("count-applied").textContent = $("tab-applied").textContent = applied().length;
  $("tab-saved").textContent = saved.length;
  document.dispatchEvent(new Event("tracker-change"));
}

function show(next) {
  view = next;
  $("view-jobs").hidden = view !== "jobs";
  $("view-list").hidden = view === "jobs";
  for (const tab of document.querySelectorAll("[data-view]")) {
    if (tab.dataset.view === view) tab.setAttribute("aria-current", "page");
    else tab.removeAttribute("aria-current");
  }
  resetForm();
  form.elements.status.value = view === "applied" ? "Applied" : "Saved";
  render();
}

// Used by the job board.
export const recordFor = (posting) => jobs.find((j) => sameJob(j, posting));

export function track(posting, status) {
  const old = recordFor(posting);
  const job = clean(old || posting);
  const dated = withStatus({ ...job, status }, status, today());
  save(old ? jobs.map((j) => (j.id === old.id ? dated : j)) : [...jobs, dated]);
}

export function untrack(posting) {
  save(jobs.filter((j) => !sameJob(j, posting)));
}

form.onsubmit = (event) => {
  event.preventDefault();
  const data = Object.fromEntries(new FormData(form));
  const old = jobs.find((j) => j.id === data.id);
  const job = clean({ ...old, ...data });
  if (!job) return;
  const dated = withStatus(job, job.status, today());
  save(old ? jobs.map((j) => (j.id === old.id ? dated : j)) : [...jobs, dated]);
  resetForm();
};
$("cancel").onclick = resetForm;

$("export").onclick = () => {
  const href = URL.createObjectURL(new Blob([JSON.stringify(jobs, null, 2)], { type: "application/json" }));
  el("a", { href, download: `job-hunt-${today()}.json` }).click();
  URL.revokeObjectURL(href);
};

$("import").onchange = async (event) => {
  const [file] = event.target.files;
  if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data)) throw new Error("not a list");
    save(merge(jobs, data));
  } catch {
    alert("That file is not a Job Hunt backup.");
  }
  event.target.value = "";
};

options(form.elements.status, STATUSES);
for (const tab of document.querySelectorAll("[data-view]")) tab.onclick = () => show(tab.dataset.view);
render();
