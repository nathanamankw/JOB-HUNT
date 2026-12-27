// Decides which postings fit the keyword sheet: field, level and location.

const AREAS = [
  ["Cyber and risk", /cyber|\bGRC\b|\bIT audit|information security|security (analyst|associate|consultant)|compliance (analyst|associate)|\brisk\b.*\b(analyst|associate|consultant)|\b(analyst|associate|consultant)\b.*\brisk\b/i],
  ["ERP and business systems", /\bERP\b|\bIFS\b|business (systems?|analyst)|(finance|financial) systems|solutions? (analyst|consultant|associate)|implementation consultant/i],
  ["Data", /data(base)? (scientist|analyst)|business intelligence|\bBI (analyst|developer)|analytics (analyst|associate)|(automation|AI) analyst/i],
  ["Cloud, systems and IT", /\b(cloud|systems?|technology|technical|IT)\b.*\b(analyst|associate|consultant)\b|\b(analyst|associate|consultant)\b.*\b(cloud|systems|technology|IT)\b/i],
  ["Finance and operations", /\b(finance|financial|accounting|operations) (analyst|associate)\b|\b(analyst|associate), (finance|operations)\b/i],
  ["IT support and operations", /\b(help ?desk|service desk|desktop support|user support|technical support|(IT|information technology|application|systems?) support)\b|\b(IT|computer|network|systems? support|information technology) (technician|administrator|coordinator|specialist)\b|\b(systems?|database|cloud|network) administrator\b|\bQA (analyst|tester|specialist)\b/i],
  ["Specialists and coordinators", /\b(data|cyber|information security|cloud|ERP|business|technology|IT|risk|compliance|implementation|finance|systems)\b.*\b(specialist|coordinator)\b|\bproject (coordinator|analyst)\b/i],
  ["New grad programs", /new grad|graduate (program|development)|rotational/i],
  ["Other analyst roles", /\banalyst\b/i],
];

const TOO_SENIOR = /\b(senior|sr|lead|leader|manager|director|principal|staff|head|vp|vice president|architect|executive|ii|iii|iv)\b/i;
const STUDENT = /\b(intern|internship|co-?op|student)\b/i;
// Gig work training AI models, which floods the remote feeds.
const GIG = /\bAI (trainer|training)\b|\b(mercor|alignerr)\b/i;
// Trades that share words such as "systems" and "technician".
const TRADES = /\b(HVAC|heating|mechanical|electrical|automotive|fire alarm|plumbing)\b/i;
const ENTRY = /\b(junior|jr|entry|associate|new grad|graduate|rotational)\b/i;

const ONTARIO = /\bontario\b(?!, ?c(a\b|alif))|\b(toronto|ottawa|kanata|kitchener|mississauga|markham|brampton|guelph|oakville|vaughan|north york|scarborough|etobicoke|richmond hill|burlington|oshawa|whitby|pickering|barrie|newmarket|concord|nepean|sudbury|thunder bay|milton|ajax)\b|\b(waterloo|london|hamilton|windsor|kingston), ?(on\b|ontario)|, ?ON\b/i;
const OPEN_TO_CANADA = /canada|north america|americas|worldwide|anywhere/i;

// Returns "ontario", "remote" or null. `remote` is what the source says about the role.
export function place(location = "", remote = false) {
  if (ONTARIO.test(location)) return "ontario";
  const isRemote = remote || /remote|worldwide|anywhere/i.test(location) || /^\s*canada\s*$/i.test(location);
  return isRemote && OPEN_TO_CANADA.test(location) ? "remote" : null;
}

export function match(job) {
  const title = job.title || "";
  if (TOO_SENIOR.test(title) || STUDENT.test(title) || TRADES.test(title) || GIG.test(`${title} ${job.company}`)) return null;
  const area = AREAS.find(([, pattern]) => pattern.test(title))?.[0];
  const where = place(job.location, job.remote);
  if (!area || !where) return null;
  const score = (ENTRY.test(title) ? 3 : 0) + (/\b(ERP|IFS)\b/i.test(title) ? 2 : 0) + (where === "ontario" ? 1 : 0);
  return { ...job, area, where, score };
}

// Matched, recent, one entry per company + title + location, newest first.
export function shortlist(jobs, now = Date.now(), maxDays = 45) {
  const seen = new Set();
  return jobs
    .map(match)
    .filter((j) => j && j.link?.startsWith("https://") && now - Date.parse(j.posted) < maxDays * 864e5)
    .sort((a, b) => Date.parse(b.posted) - Date.parse(a.posted))
    .filter((j) => {
      const key = `${j.company}|${j.title}|${j.location}`.toLowerCase();
      return !seen.has(key) && seen.add(key);
    });
}

// A partial or failed refresh adds to what was there instead of replacing it.
export function keep(previous = [], next, complete) {
  if (complete) return next;
  const ids = new Set(next.map((j) => j.id));
  return [...next, ...previous.filter((j) => !ids.has(j.id))];
}
