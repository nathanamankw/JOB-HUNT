// Decides which postings fit: field + role, level, location and how high they rank.

const words = (list) => new RegExp(`\\b(${list})\\b`, "i");

// Field words by area. The first area that matches wins, so narrower areas come first.
const FIELDS = [
  ["Cybersecurity and identity", words("cyber ?security|cyber|information security|info ?sec|network security|security (analyst|engineer|specialist|consultant|associate|advisor|administrator|operations|awareness)|threat|identity|access management|IAM|privacy|SOC analyst")],
  ["Risk, compliance and audit", words("risk|GRC|compliance|regulatory|assurance|SOX|audit|auditor|internal controls?|controls tester|fraud|AML|anti[- ]money laundering|business continuity|disaster recovery|resilience|investigator")],
  ["ERP and business systems", words("ERP|IFS|SAP|Oracle|NetSuite|Dynamics( 365)?|Workday|ServiceNow|Salesforce|CRM|HRIS|(payroll|billing|procurement|finance|financial|supply chain) systems?|business systems?|systems integration|integration|enterprise applications?|functional|configuration|SaaS|implementation|application (analyst|support|specialist|consultant)")],
  ["Data, BI and AI", words("data(?! entry)|database|analytics|business intelligence|BI|reporting|Power ?BI|Tableau|SQL|Python|machine learning|artificial intelligence|insights|master data|visualization|research analyst")],
  ["Software testing and development", words("QA|quality assurance|software test\\w*|tester|UAT|developer|programmer|automation engineer")],
  ["Support and service desk", words("help ?desk|service desk|desktop support|user support|technical support|IT support|application support|support analyst")],
  ["Supply chain and procurement", words("supply chain|logistics|procurement|purchasing|planning analyst")],
  ["Project, change and enablement", words("project|PMO|change|knowledge management|scrum|release|enablement|trainer|technical writer|transformation")],
  ["Finance, insurance and operations", words("FP&A|finance|financial|accounting|treasury|investment|insurance|banking|fintech|pricing|revenue|operations|claims|underwriting")],
  ["Cloud, IT and infrastructure", words("cloud|AWS|Azure|DevOps|network|infrastructure|information technology|technology|technical|systems?|digital|service management|asset management|governance|healthtech|public sector|defen[cs]e")],
  ["Business, process and product analysis", words("business analy\\w+|business architect\\w*|enterprise architect\\w*|process|requirements|product (analyst|owner|operations)|performance analyst|automation|RPA|AI|continuous improvement|business")],
];
// "IT" and "AI" in capitals only, so the pronoun "it" never counts.
const CAPS = [["Cloud, IT and infrastructure", /\bIT\b/], ["Data, BI and AI", /\bAI\b|\bML\b/]];

const ROLES = words("analyst|analytics|associate|consultant|specialist|coordinator|administrator|advisor|adviser|officer|developer|programmer|engineer|technician|tester|scientist|auditor|investigator|trainer|trainee|writer|agent|architect");
// Titles that fit without a separate field word.
const STANDALONE = words("help ?desk|service desk|scrum master|technical writer|management trainee|sales engineer|solutions (engineer|consultant)|customer success associate|technical account \\w+|account coordinator|product owner|auditor|data scientist|programmer analyst");
const GRADUATE = words("new grad\\w*|recent graduate|graduate (program|development)|rotational|development program|management trainee|early career|campus");

const TOO_SENIOR = words("senior|sr|lead|leader|manager|director|principal|staff|head|vp|vice president|chief|executive|supervisor|ii|iii|iv|level [2-9]");
// "Project Management Office" and similar name a field, not a manager's job.
const STUDENT = words("intern|internship|co-?op|student");
// Trades and other work that shares words such as "systems", "operations" or "security".
const OUT_OF_FIELD = words("HVAC|heating|mechanical|electrical|civil|automotive|fire alarm|plumbing|nurse|nursing|clinical care|chef|cook|driver|welder|cashier|warehouse|forklift|security (guard|officer)|data entry|mortgage (agent|broker)|real estate agent|insurance agent|social media|marketing (coordinator|specialist|associate)|sales (development|specialist|associate|representative)|business development|developer advocate|personal trainer|fitness|counsel|lawyer|paralegal|behaviou?r\\w*|psycholog\\w*|therap\\w+|clinical|laboratory|software (development )?(engineer|developer)(?!.*\\b(test|QA))");
// Gig work training AI models, which floods the remote feeds.
const GIG = words("AI (trainer|training)|AI safety evaluator|AI evaluation|mercor|alignerr|micro1|handshake");
const ENTRY = words("junior|jr|entry[- ]level|entry|associate|new grad|recent graduate|graduate|trainee|rotational|early career|campus|level 1|analyst I|0 ?- ?2 years|1 ?- ?3 years");
// Titles that plainly say the job is for new people. "Associate" alone does not.
const JUNIOR = words("junior|jr|entry[- ]level|new grad\\w*|recent graduate|graduate program|trainee|rotational|early career|analyst I|level 1|0 ?- ?2 years");
const INTERMEDIATE = words("intermediate|mid[- ]level");

const NUMBERS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
// "3+ years", "1-2 years", "three to five years", "minimum of 2 years".
const YEARS = /\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)(?:\s*\(\d+\))?\s*(?:\+|plus|or more)?\s*(?:(?:-|–|—|to)\s*(?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)\s*\+?\s*)?(?:years?|yrs?)\b/gi;

// The fewest years a posting asks for, or null when it does not say.
// Several requirements can appear; the largest one is what rules an applicant in or out.
export function yearsOf(text = "") {
  let most = null;
  // Each sentence is read alone, so talk of experience elsewhere does not count.
  for (const found of text.split(/[.;!?•\n]+/).flatMap((line) => [...line.matchAll(YEARS)])) {
    const around = found.input;
    // Skip company history and ages.
    if (!/experience|experienced|working (in|as|with)/i.test(around) || /years? (old|of age|in business)|for (over|more than) /i.test(around)) continue;
    const years = NUMBERS[found[1].toLowerCase()] ?? Number(found[1]);
    if (years <= 15) most = Math.max(most ?? 0, years);
  }
  return most;
}

export function areaOf(title) {
  if (GRADUATE.test(title)) return "Graduate and trainee programs";
  if (!ROLES.test(title) && !STANDALONE.test(title)) return null;
  const field = FIELDS.find(([, pattern]) => pattern.test(title)) || CAPS.find(([, pattern]) => pattern.test(title));
  if (field) return field[0];
  return STANDALONE.test(title) || /\banalyst\b/i.test(title) ? "Other analyst roles" : null;
}

const OTTAWA = /\b(ottawa(?!, ?(ks|kansas|il|illinois|oh|ohio))|kanata|nepean|orl[eé]ans|gloucester, ?on|gatineau)\b/i;
const ONTARIO = /\bontario\b(?!, ?c(a\b|alif))|\b(toronto|kitchener|mississauga|markham|brampton|guelph|oakville|vaughan|north york|scarborough|etobicoke|richmond hill|burlington|oshawa|whitby|pickering|barrie|newmarket|concord|sudbury|thunder bay|milton|ajax)\b|\b(waterloo|london|hamilton|windsor|kingston), ?(on\b|ontario)|, ?ON\b/i;
const MONTREAL = /\b(montr[eé]al|laval|longueuil|brossard)\b/i;
const BC = /\bbritish columbia\b|, ?BC\b|\bvancouver\b(?!, ?(wa\b|washington))|\bburnaby\b/i;
const OPEN_TO_CANADA = /canada|north america|americas|worldwide|anywhere/i;

// Ottawa and remote-Canada rank first, then the rest of Ontario, then Montreal and BC.
export const TIERS = { ottawa: 0, remote: 0, ontario: 1, montreal: 2, bc: 2 };

// `remote` is what the source says about the role.
export function place(location = "", remote = false) {
  if (OTTAWA.test(location)) return "ottawa";
  const isRemote = remote || /remote|worldwide|anywhere/i.test(location) || /^\s*canada\s*$/i.test(location);
  const canadian = OPEN_TO_CANADA.test(location) || ONTARIO.test(location) || MONTREAL.test(location) || BC.test(location);
  if (isRemote && canadian) return "remote";
  if (ONTARIO.test(location)) return "ontario";
  if (MONTREAL.test(location)) return "montreal";
  return BC.test(location) ? "bc" : null;
}

export function match(job) {
  const title = (job.title || "").replace(/\b(project|change|knowledge|service|asset|data|product) management\b/gi, "$1");
  if (TOO_SENIOR.test(title) || STUDENT.test(title) || OUT_OF_FIELD.test(title) || GIG.test(`${title} ${job.company}`)) return null;
  // Only some sources send a description. A result matched earlier keeps its number.
  const years = yearsOf(job.text) ?? job.years ?? (INTERMEDIATE.test(title) ? 3 : null);
  if (years >= 3) return null;
  const area = areaOf(title);
  const where = place(job.location, job.remote);
  if (!area || !where) return null;
  const score = (ENTRY.test(title) ? 3 : 0) + (/\b(ERP|IFS)\b/i.test(title) ? 2 : 0) + (2 - TIERS[where]);
  const { text, ...rest } = job;
  // True only when the posting or its title says so; a guess is not a confirmation.
  const entry = years !== null || JUNIOR.test(title) || Boolean(job.junior || job.mentions);
  return { ...rest, area, where, score, years, entry };
}

const nameOf = (j) => `${j.company}|${j.title}|${j.location}`.toLowerCase();

// Matched, recent, one entry per company + title + location, newest first.
export function shortlist(jobs, now = Date.now(), maxDays = 45) {
  const seen = new Set();
  return jobs
    .map(match)
    .filter((j) => j && j.link?.startsWith("https://") && now - Date.parse(j.posted) < maxDays * 864e5)
    .sort((a, b) => Date.parse(b.posted) - Date.parse(a.posted))
    .filter((j) => !seen.has(nameOf(j)) && seen.add(nameOf(j)));
}

// Board order: location tier, then newest.
export const byPriority = (a, b) => TIERS[a.where] - TIERS[b.where] || Date.parse(b.posted) - Date.parse(a.posted);

// A partial or failed refresh adds to what was there instead of replacing it.
export function keep(previous = [], next, complete) {
  if (complete) return next;
  const ids = new Set(next.map((j) => j.id));
  return [...next, ...previous.filter((j) => !ids.has(j.id))];
}
