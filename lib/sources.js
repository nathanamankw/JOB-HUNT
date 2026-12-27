// Job sources with public APIs. Add an employer by adding its board name to a list.

const EMPLOYERS = {
  greenhouse: ["hootsuite", "alayacare", "brex", "braze", "coinbase", "elastic", "fivetran", "leagueinc", "shakepay", "tenstorrent", "robinhood", "samsara", "lyft", "doordashcanada", "airbnb", "bitgo", "questrade", "workleap", "block", "grafanalabs", "toast", "gusto", "scaleai", "anthropic", "zscaler", "faire", "dropbox", "d2l", "affirm", "instacart", "pagerduty", "reddit", "tailscale", "twilio", "geotab", "pinterest", "stripe", "gitlab", "okta", "databricks", "mongodb", "datadog"],
  lever: ["fullscript", "achievers", "plooto", "waabi", "veeva", "magnetforensics", "pointclickcare", "waveapps", "caseware", "kepler"],
  ashby: ["clearco", "docker", "docebo", "miovision", "klue", "openai", "cerebras", "rewind", "loopio", "trulioo", "thinkific", "jobber", "hopper", "1password", "snowflake", "lightspeedhq", "relay", "float", "ramp", "neofinancial", "wealthsimple", "solink", "benevity", "cohere"],
  workable: ["borrowell", "nuvei"],
};

// Workday career sites whose robots.txt allows automated access. [company, tenant, server, site]
const WORKDAY = [
  ["Sun Life", "sunlife", "wd3", "Experienced-Jobs"],
  ["Sun Life", "sunlife", "wd3", "Campus"],
  ["CPP Investments", "cppib", "wd10", "cppinvestments"],
  ["HOOPP", "hoopp", "wd10", "HOOPP"],
  ["Capital One", "capitalone", "wd12", "Capital_One"],
];

async function getJson(url, options = {}) {
  const response = await fetch(url, { signal: AbortSignal.timeout(8000), ...options });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const name = (slug) => slug.replace(/^\w/, (c) => c.toUpperCase());
const iso = (value) => (value ? new Date(value).toISOString() : "");

const readers = {
  async greenhouse(slug) {
    const data = await getJson(`https://boards-api.greenhouse.io/v1/boards/${slug}/jobs`);
    return data.jobs.map((j) => ({
      id: `gh-${j.id}`, title: j.title, company: j.company_name || name(slug), location: j.location?.name,
      link: j.absolute_url, posted: iso(j.first_published || j.updated_at), source: "Greenhouse",
    }));
  },
  async lever(slug) {
    const data = await getJson(`https://api.lever.co/v0/postings/${slug}?mode=json`);
    return data.map((j) => ({
      id: `lv-${j.id}`, title: j.text, company: name(slug),
      location: (j.categories?.allLocations || [j.categories?.location]).join("; "),
      remote: j.workplaceType === "remote", link: j.hostedUrl, posted: iso(j.createdAt), source: "Lever",
    }));
  },
  async workable(slug) {
    const data = await getJson(`https://apply.workable.com/api/v1/widget/accounts/${slug}`);
    return data.jobs.map((j) => ({
      id: `wk-${j.shortcode}`, title: j.title, company: data.name || name(slug),
      location: [j.city, j.state, j.country].filter(Boolean).join(", "),
      remote: j.telecommuting, link: j.url, posted: iso(j.published_on || j.created_at), source: "Workable",
    }));
  },
  async ashby(slug) {
    const data = await getJson(`https://api.ashbyhq.com/posting-api/job-board/${slug}`);
    return data.jobs.filter((j) => j.isListed !== false).map((j) => ({
      id: `ab-${j.id}`, title: j.title, company: name(slug),
      location: [j.location, ...(j.secondaryLocations || []).map((s) => s.location)].join("; "),
      remote: j.isRemote, link: j.jobUrl, posted: iso(j.publishedAt), source: "Ashby",
    }));
  },
};

// Workday gives the age as text, such as "Posted 3 Days Ago" or "Posted 30+ Days Ago".
export function workdayDate(text = "", now = Date.now()) {
  const days = /today/i.test(text) ? 0 : /yesterday/i.test(text) ? 1 : parseInt(text.match(/(\d+)\+? days/i)?.[1], 10);
  return Number.isNaN(days) ? "" : iso(now - (/\+/.test(text) ? days + 30 : days) * 864e5);
}

async function workday([company, tenant, server, site]) {
  const host = `https://${tenant}.${server}.myworkdayjobs.com`;
  const searches = ["analyst Toronto", "analyst Ontario", "consultant Toronto", "associate Toronto"].map((searchText) =>
    getJson(`${host}/wday/cxs/${tenant}/${site}/jobs`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ appliedFacets: {}, limit: 20, offset: 0, searchText }),
    }),
  );
  const pages = await Promise.all(searches);
  return pages.flatMap((page) => page.jobPostings.filter((j) => j.externalPath).map((j) => {
    // "3 Locations" says nothing, but the link names the main city.
    const city = decodeURIComponent(j.externalPath.split("/")[2] || "").replace(/-+/g, " ");
    return {
      id: `wd-${tenant}-${j.externalPath.split("_").pop()}`, title: j.title, company,
      location: /locations/i.test(j.locationsText || "") || !j.locationsText ? city : j.locationsText,
      link: `${host}/${site}${j.externalPath}`, posted: workdayDate(j.postedOn), source: "Workday",
    };
  }));
}

async function himalayas(q) {
  const params = new URLSearchParams({ q, country: "CA", sort: "recent" });
  const data = await getJson(`https://himalayas.app/jobs/api/search?${params}`);
  return data.jobs.map((j) => ({
    id: `hm-${j.guid}`, title: j.title, company: j.companyName,
    location: j.locationRestrictions?.join(", ") || "Worldwide",
    remote: true, link: j.applicationLink, posted: iso(j.pubDate * 1000), source: "Himalayas",
  }));
}

async function remoteOk() {
  const data = await getJson("https://remoteok.com/api", { headers: { "User-Agent": "job-board" } });
  // The first entry is the feed's terms of use: credit Remote OK and link back.
  return data.slice(1).map((j) => ({
    id: `ok-${j.id}`, title: j.position, company: j.company, location: j.location,
    remote: true, link: j.url.replace("remoteOK.com", "remoteok.com"), posted: iso(j.date), source: "Remote OK",
  }));
}

async function remotive() {
  const data = await getJson("https://remotive.com/api/remote-jobs");
  return data.jobs.map((j) => ({
    id: `rm-${j.id}`, title: j.title, company: j.company_name, location: j.candidate_required_location,
    remote: true, link: j.url, posted: iso(j.publication_date), source: "Remotive",
  }));
}

async function jobicy() {
  const data = await getJson("https://jobicy.com/api/v2/remote-jobs?count=50&geo=canada");
  return data.jobs.map((j) => ({
    id: `jc-${j.id}`, title: j.jobTitle, company: j.companyName, location: j.jobGeo,
    remote: true, link: j.url, posted: iso(j.pubDate), source: "Jobicy",
  }));
}

// Adzuna gathers postings from many boards. It runs only when its keys are set in Vercel.
const QUERIES = ["cyber security analyst", "risk analyst", "systems analyst", "cloud analyst", "IT analyst", "data analyst", "data scientist", "business analyst", "ERP analyst", "ERP consultant"];

async function adzuna(what) {
  const params = new URLSearchParams({
    app_id: process.env.ADZUNA_APP_ID, app_key: process.env.ADZUNA_APP_KEY,
    what, where: "Ontario", max_days_old: "14", sort_by: "date", results_per_page: "50",
  });
  const data = await getJson(`https://api.adzuna.com/v1/api/jobs/ca/search/1?${params}`);
  return data.results.map((j) => ({
    id: `az-${j.id}`, title: j.title.replace(/<[^>]+>/g, ""), company: j.company?.display_name || "Unknown",
    location: [...(j.location?.area || []), j.location?.display_name].join(", "),
    link: j.redirect_url, posted: iso(j.created), source: "Adzuna",
  }));
}

export const hasAdzuna = () => Boolean(process.env.ADZUNA_APP_ID && process.env.ADZUNA_APP_KEY);

// A source that fails is reported and skipped, so one outage does not empty the board.
export async function collect() {
  const tasks = Object.entries(EMPLOYERS).flatMap(([kind, slugs]) => slugs.map((slug) => [slug, () => readers[kind](slug)]));
  tasks.push(...WORKDAY.map((site) => [`${site[0]} (${site[3]})`, () => workday(site)]));
  tasks.push(["Remotive", remotive], ["Jobicy", jobicy], ["Remote OK", remoteOk]);
  const searches = ["analyst", "data analyst", "business analyst", "security analyst", "systems analyst", "ERP consultant", "junior"];
  tasks.push(...searches.map((q) => [`Himalayas: ${q}`, () => himalayas(q)]));
  if (hasAdzuna()) tasks.push(...QUERIES.map((q) => [`Adzuna: ${q}`, () => adzuna(q)]));
  const results = await Promise.allSettled(tasks.map(([, run]) => run()));
  return {
    total: tasks.length,
    jobs: results.flatMap((r) => (r.status === "fulfilled" ? r.value : [])),
    failed: tasks.filter((_, i) => results[i].status === "rejected").map(([label]) => label),
  };
}
