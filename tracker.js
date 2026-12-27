// Application records: validation and merging, kept free of the DOM so it can be tested.

export const STATUSES = ["Saved", "Applied", "Interview", "Offer", "Rejected"];

export const safeLink = (link) => (/^https?:\/\//i.test(link || "") ? link : "");

export function clean(job) {
  if (!job || !job.title || !job.company) return null;
  const text = (v) => String(v || "").trim();
  return {
    id: text(job.id) || crypto.randomUUID(),
    title: text(job.title),
    company: text(job.company),
    link: safeLink(text(job.link)),
    status: STATUSES.includes(job.status) ? job.status : "Saved",
    applied: text(job.applied),
    notes: text(job.notes),
  };
}

// The applied date is set the first time a job moves past "Saved".
export function withStatus(job, status, today) {
  const applied = job.applied || (status === "Saved" || status === "Rejected" ? "" : today);
  return { ...job, status, applied };
}

// Imported records replace existing ones with the same id; nothing is removed.
export function merge(current, incoming) {
  const byId = new Map(current.map((j) => [j.id, j]));
  for (const job of incoming.map(clean)) if (job) byId.set(job.id, job);
  return [...byId.values()];
}

// The same opening can arrive from two sources, so fall back to the link, then company and title.
export function sameJob(record, posting) {
  const name = (j) => `${j.company}|${j.title}`.trim().toLowerCase();
  return record.id === posting.id || Boolean(record.link && record.link === posting.link) || name(record) === name(posting);
}
