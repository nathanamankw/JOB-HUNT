import { shortlist } from "./match.js";

// Job sources with public APIs. Add an employer by adding its board name to a list.

const EMPLOYERS = {
  greenhouse: ["konradgroup", "applovin", "flexport", "mercury", "hootsuite", "alayacare", "brex", "braze", "coinbase", "elastic", "fivetran", "leagueinc", "shakepay", "tenstorrent", "robinhood", "samsara", "lyft", "doordashcanada", "airbnb", "bitgo", "questrade", "workleap", "block", "grafanalabs", "toast", "gusto", "scaleai", "anthropic", "zscaler", "faire", "dropbox", "d2l", "affirm", "instacart", "pagerduty", "reddit", "tailscale", "twilio", "geotab", "pinterest", "stripe", "gitlab", "okta", "databricks", "mongodb", "datadog"],
  lever: ["policyme", "eqbank", "fullscript", "achievers", "plooto", "waabi", "veeva", "magnetforensics", "pointclickcare", "waveapps", "caseware", "kepler"],
  ashby: ["sophos", "cribl", "quora", "clearco", "docker", "docebo", "miovision", "klue", "openai", "cerebras", "rewind", "loopio", "trulioo", "thinkific", "jobber", "hopper", "1password", "snowflake", "lightspeedhq", "relay", "float", "ramp", "neofinancial", "wealthsimple", "solink", "benevity", "cohere"],
  workable: ["borrowell", "nuvei"],
};

// Workday career sites whose robots.txt allows automated access. [company, tenant, server, site]
const WORKDAY = [
  ["Sun Life", "sunlife", "wd3", "Experienced-Jobs"],
  ["Sun Life", "sunlife", "wd3", "Campus"],
  ["CPP Investments", "cppib", "wd10", "cppinvestments"],
  ["HOOPP", "hoopp", "wd10", "HOOPP"],
  ["Capital One", "capitalone", "wd12", "Capital_One"],
  ["CHEO", "cheo", "wd10", "External_Site"],
  ["NAV CANADA", "navcanada", "wd10", "NAV_Careers"],
  ["BDC", "bdc", "wd10", "BDC_Careers"],
  ["Desjardins", "desjardins", "wd10", "Desjardins"],
  ["RSM", "rsm", "wd1", "RSMCareers"],
  ["Qualcomm", "qualcomm", "wd12", "External"],
  ["BMO", "bmo", "wd3", "External"],
  ["BMO", "bmo", "wd3", "Campus"],
  ["CIBC", "cibc", "wd3", "search"],
  ["CIBC", "cibc", "wd3", "campus"],
  ["Intact", "intactfc", "wd3", "intactfc"],
  ["BrokerLink", "intactfc", "wd3", "brokerlink"],
  ["Ontario Teachers'", "otppb", "wd3", "OntarioTeachers_Careers"],
  ["OMERS", "omers", "wd3", "OMERS_External"],
  ["Thomson Reuters", "thomsonreuters", "wd5", "External_Career_Site"],
  ["Ciena", "ciena", "wd5", "Careers"],
];

// Descriptions arrive as HTML, sometimes escaped twice; the matcher wants words.
export const plain = (html = "") =>
  html.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&").replace(/<\/(li|p|h\d|div)>|<br\s*\/?>/gi, ". ").replace(/<[^>]*>/g, " ").replace(/&nbsp;|&#160;/g, " ").replace(/&ndash;|&mdash;/g, "-").replace(/\s+/g, " ");

async function getJson(url, options = {}) {
  const response = await fetch(url, { signal: AbortSignal.timeout(20000), ...options });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const name = (slug) => slug.replace(/^\w/, (c) => c.toUpperCase());
const iso = (value) => (value ? new Date(value).toISOString() : "");

const readers = {
  async greenhouse(slug) {
    const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs?content=true`);
    return data.jobs.map((j) => ({
      id: `gh-${j.id}`, title: j.title, company: j.company_name || name(slug), location: j.location?.name,
      link: j.absolute_url, full: true, text: plain(j.content), posted: iso(j.first_published || j.updated_at), source: "Greenhouse",
    }));
  },
  async lever(slug) {
    const data = await getJson(`https://api.lever.co/v0/postings/${slug}?mode=json`);
    return data.map((j) => ({
      id: `lv-${j.id}`, title: j.text, company: name(slug),
      location: (j.categories?.allLocations || [j.categories?.location]).join("; "),
      remote: j.workplaceType === "remote", link: j.hostedUrl, full: true,
      // Requirements sit in the lists, not in the description.
      text: [j.descriptionPlain, ...(j.lists || []).map((l) => `${l.text}. ${plain(l.content)}`), j.additionalPlain].join(". "), posted: iso(j.createdAt), source: "Lever",
    }));
  },
  async workable(slug) {
    const data = await getJson(`https://apply.workable.com/api/v1/widget/accounts/${slug}?details=true`);
    return data.jobs.map((j) => ({
      id: `wk-${j.shortcode}`, title: j.title, company: data.name || name(slug),
      location: [j.city, j.state, j.country].filter(Boolean).join(", "),
      remote: j.telecommuting, link: j.url, full: true, text: plain(j.description), posted: iso(j.published_on || j.created_at), source: "Workable",
    }));
  },
  async ashby(slug) {
    const data = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${slug}`);
    return data.jobs.filter((j) => j.isListed !== false).map((j) => ({
      id: `ab-${j.id}`, title: j.title, company: name(slug),
      location: [j.location, ...(j.secondaryLocations || []).map((s) => s.location)].join("; "),
      remote: j.isRemote, link: j.jobUrl, full: true, text: j.descriptionPlain, posted: iso(j.publishedAt), source: "Ashby",
    }));
  },
};

// Workday gives the age as text, such as "Posted 3 Days Ago" or "Posted 30+ Days Ago".
export function workdayDate(text = "", now = Date.now()) {
  const days = /today/i.test(text) ? 0 : /yesterday/i.test(text) ? 1 : parseInt(text.match(/(\d+)\+? days/i)?.[1], 10);
  return Number.isNaN(days) ? "" : iso(now - (/\+/.test(text) ? days + 30 : days) * 864e5);
}

async function workday([company, tenant, server, site], searchText) {
  const host = `https://${tenant}.${server}.myworkdayjobs.com`;
  const page = await getJson(`${host}/wday/cxs/${tenant}/${site}/jobs`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText }),
  });
  return page.jobPostings.filter((j) => j.externalPath).map((j) => {
    // "3 Locations" says nothing, but the link names the main city.
    const city = decodeURIComponent(j.externalPath.split("/")[2] || "").replace(/-+/g, " ");
    return {
      id: `wd-${tenant}-${j.externalPath.split("_").pop()}`, title: j.title, company,
      location: /locations/i.test(j.locationsText || "") || !j.locationsText ? city : j.locationsText,
      link: `${host}/${site}${j.externalPath}`, posted: workdayDate(j.postedOn), source: "Workday",
    };
  });
}

// Workday refuses bursts, so its searches run one at a time.
const WORKDAY_SEARCHES = ["junior", "analyst Ottawa", "analyst Toronto"];
async function describe(job) {
  const [, host, tenant, site, path] = job.link.match(/^(https:\/\/([^.]+)\.[^/]+)\/([^/]+)(\/.*)$/).map((part) => part);
  const api = `${host}/wday/cxs/${tenant}/${site}${path}`;
  const data = await getJson(api, { headers: { Accept: "application/json" } });
  return plain(data.jobPostingInfo?.jobDescription);
}

async function workdayAll() {
  const result = await paced(WORKDAY_SEARCHES.flatMap((q) => WORKDAY.map((site) => [`${site[0]} (${site[3]}): ${q}`, () => workday(site, q)])), 1500);
  const matched = new Set(shortlist(result.jobs).map((j) => j.link));
  for (const job of result.jobs.filter((j) => matched.delete(j.link)).slice(0, 60)) {
    try {
      await new Promise((resolve) => setTimeout(resolve, 1000));
      job.text = await describe(job);
      job.full = true;
    } catch {
      // The job still shows, marked as not stating its experience.
    }
  }
  return result;
}

async function himalayas(q, page = 1) {
  const params = new URLSearchParams({ q, country: "CA", seniority: "Entry-level", sort: "recent", page });
  const data = await getJson(`https://himalayas.app/jobs/api/search?${params}`);
  return data.jobs.map((j) => ({
    id: `hm-${j.guid}`, title: j.title, company: j.companyName,
    location: j.locationRestrictions?.join(", ") || "Worldwide",
    remote: true, junior: j.seniority?.length === 1 && j.seniority[0] === "Entry-level", link: j.applicationLink, full: true, text: plain(j.description), posted: iso(j.pubDate * 1000), source: "Himalayas",
  }));
}

async function remoteOk() {
  const data = await getJson("https://remoteok.com/api", { headers: { "User-Agent": "job-board" } });
  // The first entry is the feed's terms of use: credit Remote OK and link back.
  return data.slice(1).map((j) => ({
    id: `ok-${j.id}`, title: j.position, company: j.company, location: j.location,
    remote: true, link: j.url.replace("remoteOK.com", "remoteok.com"), full: true, text: plain(j.description), posted: iso(j.date), source: "Remote OK",
  }));
}

async function remotive() {
  const data = await getJson("https://remotive.com/api/remote-jobs");
  return data.jobs.map((j) => ({
    id: `rm-${j.id}`, title: j.title, company: j.company_name, location: j.candidate_required_location,
    remote: true, link: j.url, full: true, text: plain(j.description), posted: iso(j.publication_date), source: "Remotive",
  }));
}

async function jobicy() {
  const data = await getJson("https://jobicy.com/api/v2/remote-jobs?count=100&geo=canada");
  return data.jobs.map((j) => ({
    id: `jc-${j.id}`, title: j.jobTitle, company: j.companyName, location: j.jobGeo,
    remote: true, junior: /entry|junior/i.test(j.jobLevel || ""), link: j.url, full: true, text: plain(j.jobDescription), posted: iso(j.pubDate), source: "Jobicy",
  }));
}

// Adzuna gathers postings from many boards. It runs only when its keys are set in Vercel.
// Adzuna sends only an excerpt but searches the whole posting, so a phrase search shows what the
// posting says about experience. `mentions` is recorded on the jobs such a search finds.
const says = (phrase, mentions, where, extra = {}) => ({ what_phrase: phrase, where, mentions, ...extra });
const titled = (title_only, where, page = 1) => ({ title_only, where, page });
const IT = { category: "it-jobs" };
const MONEY = { category: "accounting-finance-jobs" };
const ANALYST = { title_only: "analyst" };
const ADZUNA = [
  titled("junior", "Ottawa"), titled("junior", "Ontario"), titled("junior", "Ontario", 2), titled("junior", "British Columbia"),
  titled("junior", "Montreal"), titled("junior remote", ""), titled("entry level", "Ontario"), titled("new grad", ""), titled("trainee", "Ontario"),
  says("1-2 years", "1–2 years", "Ottawa"), says("1-2 years", "1–2 years", "Ontario", IT), says("1-2 years", "1–2 years", "Ontario", MONEY),
  says("1-2 years", "1–2 years", "Ontario", ANALYST), says("1-2 years", "1–2 years", "British Columbia", ANALYST),
  says("0-2 years", "0–2 years", "Ontario"), says("1 year of experience", "1 year", "Ontario", IT),
  says("2 years of experience", "2 years", "Ottawa"), says("2 years of experience", "2 years", "Ontario", ANALYST), says("2 years of experience", "2 years", "Ontario", IT),
  says("entry level", "entry level", "Ontario", ANALYST),
  titled("analyst", "Ottawa"), titled("specialist", "Ottawa"), titled("analyst", "Ontario"), titled("analyst remote", ""),
];
// Postings these find ask for too much, whatever else they mention.
const ADZUNA_TOO_MANY = [
  says("3 years of experience", "", "Ontario", ANALYST), says("5 years of experience", "", "Ontario", ANALYST), says("5 years of experience", "", "Ottawa"),
  says("3-5 years", "", "Ontario", ANALYST), says("3-5 years", "", "Ontario", IT), says("3 years experience", "", "Ontario", ANALYST),
];

// Adzuna repeats region names, so show the town and province only.
export function adzunaPlace({ area = [], display_name: label = "" } = {}) {
  const town = label.split(",")[0].trim();
  if (area.includes("Ontario")) return town && town !== "Ontario" ? `${town}, ON` : "Ontario";
  if (area.includes("British Columbia")) return `${town || "British Columbia"}, BC`;
  if (area.includes("Quebec")) return `${town || "Quebec"}, QC`;
  return [town, "Canada"].filter((part, i, all) => part && all.indexOf(part) === i).join(", ");
}

async function adzuna({ mentions, where, page = 1, ...search }) {
  const params = new URLSearchParams({
    app_id: process.env.ADZUNA_APP_ID.trim(), app_key: process.env.ADZUNA_APP_KEY.trim(),
    ...search, max_days_old: "30", sort_by: "date", results_per_page: "50",
  });
  if (where) params.set("where", where);
  const data = await getJson(`https://api.adzuna.com/v1/api/jobs/ca/search/${page}?${params}`);
  return data.results.map((j) => ({
    id: `az-${j.id}`, title: j.title.replace(/<[^>]+>/g, ""), company: j.company?.display_name || "Unknown",
    location: adzunaPlace(j.location),
    remote: /\bremote\b/i.test(j.title) || /fully remote|100% remote|remote (position|role|opportunity)/i.test(j.description), text: j.description, ...(mentions && { mentions }), link: j.redirect_url, posted: iso(j.created), source: "Adzuna",
  }));
}

export const hasAdzuna = () => Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY);

// Jooble allows 100 requests a day. 16 searches, cached 8 hours, uses 48.
const JOOBLE = [
  ...["junior analyst", "entry level analyst", "new grad", "1-2 years experience analyst", "junior IT", "junior business analyst"].map((q) => [q, "Ottawa, ON"]),
  ...["junior analyst", "entry level analyst", "new grad", "junior data analyst", "junior business analyst", "junior cybersecurity", "IT support entry level", "remote junior"].map((q) => [q, "Ontario"]),
  ["junior analyst", "Montreal, QC"], ["junior analyst", "Vancouver, BC"],
];

async function jooble(keywords, location) {
  const data = await getJson(`https://ca.jooble.org/api/${process.env.JOOBLE_API_KEY.trim()}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ keywords, location, page: "1", ResultOnPage: 50 }),
  });
  // A bare "Canada" is how US listings from a place of that name arrive, so it is not trusted.
  return data.jobs.filter((j) => !/^\s*canada\s*$/i.test(j.location || "")).map((j) => ({
    id: `jo-${j.id}`, title: j.title.replace(/<[^>]+>/g, ""), company: j.company || "Unknown", location: j.location,
    remote: /\bremote\b/i.test(`${j.title} ${j.type}`), text: j.snippet, link: j.link, posted: iso(j.updated), source: "Jooble",
  }));
}

const joobleAll = () =>
  process.env.JOOBLE_API_KEY ? paced(JOOBLE.map((q) => [`Jooble: ${q[0]} ${q[1]}`, () => jooble(...q)]), 500) : run([]);

const decode = (text = "") =>
  text.replace(/<!\[CDATA\[|\]\]>/g, "").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&amp;/g, "&").trim();

// Job Bank publishes its search results as an Atom feed.
export function parseJobBank(xml) {
  return xml.split("<entry>").slice(1).map((entry) => {
    const tag = (name) => decode(entry.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`))?.[1]);
    const summary = tag("summary");
    const field = (label) => summary.match(new RegExp(`${label}:</strong>([^<]*)`))?.[1].trim() || "";
    const link = decode(entry.match(/<link[^>]*href="([^"]+)"/)?.[1]);
    const title = tag("title");
    return {
      id: `jb-${link.split("/").pop()}`, title: title.charAt(0).toUpperCase() + title.slice(1),
      company: field("Employer") || "Unknown", location: field("Location").replace(/\s*\(([A-Z]{2})\)/, ", $1"),
      link, posted: iso(tag("updated")), source: "Job Bank",
    };
  });
}

// The newest Ontario postings, then keyword searches for older ones in your fields.
const JOB_BANK = [
  ...[1, 2].map((page) => ({ fprov: "ON", page })),
  ...["analyst", "systems", "technician", "coordinator", "administrator", "information", "business", "financial"].map((searchstring) => ({ fprov: "ON", searchstring })),
  { fprov: "BC", searchstring: "analyst" },
  { fprov: "QC", searchstring: "analyst" },
];

// Runs tasks one after another for sources that limit how fast they can be called.
async function paced(tasks, gap) {
  const jobs = [];
  const failed = [];
  let error;
  for (const [i, [label, task]] of tasks.entries()) {
    if (i) await new Promise((resolve) => setTimeout(resolve, gap));
    try {
      jobs.push(...(await task()));
    } catch (reason) {
      error = reason.message;
      console.warn(label, error);
      failed.push(label);
    }
  }
  return { total: tasks.length, jobs, failed, error };
}

async function jobBankSearch(params) {
  const response = await fetch(`https://www.jobbank.gc.ca/jobsearch/feed/jobSearchRSSfeed?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return parseJobBank(await response.text());
}

// "2 years to less than 3 years" asks for 2; months, training or no experience ask for 0.
export function jobBankYears(html) {
  const line = html.match(/experienceRequirements[^>]*>\s*<span>([^<]+)/)?.[1];
  if (!line) return null;
  return Number(line.match(/^\s*(\d+) years?/i)?.[1] ?? 0);
}

// Job Bank's robots.txt asks for 5 seconds between requests.
async function jobBank() {
  const result = await paced(JOB_BANK.map((params, i) => [`Job Bank ${i + 1}`, () => jobBankSearch(params)]), 5000);
  const matched = new Set(shortlist(result.jobs).map((j) => j.link));
  for (const job of result.jobs.filter((j) => matched.delete(j.link)).slice(0, 25)) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
    try {
      const response = await fetch(job.link, { signal: AbortSignal.timeout(8000) });
      if (response.ok) Object.assign(job, { years: jobBankYears(await response.text()), full: true });
    } catch {
      // The job still shows, marked as not checked.
    }
  }
  return result;
}

// A source that fails is reported and skipped, so one outage does not empty the board.
async function run(tasks) {
  const results = await Promise.allSettled(tasks.map(([, task]) => task()));
  // The largest boards can time out when everything loads at once; a second try alone usually works.
  const again = results.flatMap((r, i) => (r.status === "rejected" ? [i] : []));
  if (again.length < tasks.length / 2) {
    const retried = await Promise.allSettled(again.map((i) => tasks[i][1]()));
    again.forEach((i, n) => (results[i] = retried[n]));
  }
  return {
    total: tasks.length,
    jobs: results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
    failed: tasks.filter((_, i) => results[i].status === "rejected").map(([label]) => label),
  };
}

function employers() {
  const tasks = Object.entries(EMPLOYERS).flatMap(([kind, slugs]) => slugs.map((slug) => [slug, () => readers[kind](slug)]));
  tasks.push(["Remotive", remotive], ["Jobicy", jobicy], ["Remote OK", remoteOk]);
  const searches = ["analyst", "data", "junior", "associate", "specialist", "coordinator", "support", "operations", "security", "compliance", "finance", "implementation", "consultant", "business", "technical", "project"];
  tasks.push(...searches.flatMap((q) => [1, 2].map((page) => [`Himalayas: ${q} ${page}`, () => himalayas(q, page)])));
  return run(tasks);
}

async function adzunaAll() {
  if (!hasAdzuna()) return run([]);
  // Adzuna refuses bursts: 2.6 seconds apart stays under 25 calls a minute.
  const searches = [...ADZUNA, ...ADZUNA_TOO_MANY];
  const tooMany = new Set();
  const result = await paced(searches.map((q, i) => [`Adzuna ${i + 1}`, async () => {
    const jobs = await adzuna(q);
    if (i < ADZUNA.length) return jobs;
    jobs.forEach((j) => tooMany.add(j.id));
    return [];
  }]), 2600);
  // The same job can come from a plain search and a phrase search: keep the one that says more.
  result.jobs.sort((a, b) => Boolean(b.mentions) - Boolean(a.mentions));
  const seen = new Set();
  result.jobs = result.jobs.filter((j) => !seen.has(j.id) && seen.add(j.id));
  return { ...result, tooMany: [...tooMany] };
}

export const GROUPS = { employers, adzuna: adzunaAll, jobbank: jobBank, workday: workdayAll, jooble: joobleAll };
