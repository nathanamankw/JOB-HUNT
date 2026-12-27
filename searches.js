// Saved searches and the URL format for each job board.

const SENIOR = "NOT (senior OR manager OR director OR lead)";
const LEVEL = '(junior OR associate OR "entry level" OR "new grad")';
const group = (name, fields, roles, phrases) => ({ name, boolean: `(${fields}) AND (${roles}) AND ${LEVEL} ${SENIOR}`, broad: `(${fields}) AND (${roles}) ${SENIOR}`, phrases });

export const GROUPS = [
  group("Cybersecurity and identity", '"cyber security" OR cybersecurity OR "information security" OR "identity and access" OR privacy', "analyst OR specialist OR consultant",
    ["cybersecurity analyst", "information security analyst", "identity and access analyst", "privacy analyst", "threat intelligence analyst"]),
  group("Risk, compliance and audit", 'risk OR GRC OR compliance OR "IT audit" OR "internal controls"', "analyst OR associate OR auditor",
    ["risk analyst", "GRC analyst", "compliance analyst", "IT audit associate", "fraud analyst", "AML investigator"]),
  group("ERP and business systems", 'ERP OR IFS OR SAP OR "business systems" OR ServiceNow', "analyst OR consultant OR specialist",
    ["ERP analyst", "IFS consultant", "business systems analyst", "functional analyst", "implementation consultant"]),
  group("Data, BI and AI", '"data analyst" OR "business intelligence" OR "Power BI" OR analytics OR AI', 'analyst OR developer OR "data scientist"',
    ["data analyst", "business intelligence analyst", "reporting analyst", "data scientist", "automation analyst"]),
  group("Cloud, IT and infrastructure", "cloud OR infrastructure OR network OR IT OR technology", "analyst OR administrator OR technician",
    ["cloud analyst", "IT analyst", "systems administrator", "network technician", "IT service management analyst"]),
  group("Support and testing", '"help desk" OR "service desk" OR "technical support" OR QA OR UAT', "analyst OR technician OR tester",
    ["help desk technician", "service desk analyst", "QA analyst", "UAT tester", "application support analyst"]),
  group("Business, project and change", '"business analyst" OR "process improvement" OR "project coordinator" OR "change management"', "analyst OR coordinator OR associate",
    ["business analyst", "process analyst", "project coordinator", "change analyst", "product analyst"]),
  group("Finance, supply chain and operations", 'FP&A OR "financial reporting" OR treasury OR "supply chain" OR "revenue operations"', "analyst OR associate OR coordinator",
    ["financial analyst", "supply chain analyst", "finance systems analyst", "operations analyst", "pricing analyst"]),
];

export const PLACES = {
  ottawa: { label: "Ottawa", search: "Ottawa, Ontario, Canada", short: "Ottawa, ON" },
  remote: { label: "Remote (Canada)", search: "Canada", short: "Remote" },
  ontario: { label: "Ontario", search: "Ontario, Canada", short: "Ontario" },
  montreal: { label: "Montreal", search: "Montreal, Quebec, Canada", short: "Montreal, QC" },
  bc: { label: "British Columbia", search: "British Columbia, Canada", short: "British Columbia" },
};

const url = (base, params) => `${base}?${new URLSearchParams(params)}`;
const withRemote = (q, where) => (where === "remote" ? `${q} remote` : q);

// `where` is a key of PLACES.
export const BOARDS = [
  {
    name: "LinkedIn",
    boolean: true,
    note: "Entry and associate, past week",
    build: (q, where) =>
      url("https://www.linkedin.com/jobs/search/", {
        keywords: q,
        location: PLACES[where].search,
        f_WT: where === "remote" ? "2" : "1,3",
        f_E: "2,3",
        f_TPR: "r604800",
      }),
  },
  { name: "Indeed", note: "Past week", build: (q, where) => url("https://ca.indeed.com/jobs", { q, l: PLACES[where].short, fromage: "7" }) },
  { name: "Glassdoor", note: "Set location on the site", build: (q, where) => url("https://www.glassdoor.ca/Job/jobs.htm", { "sc.keyword": withRemote(q, where), fromAge: "7" }) },
  {
    name: "Job Bank",
    note: "Government of Canada",
    build: (q, where) =>
      url("https://www.jobbank.gc.ca/jobsearch/jobsearch", { searchstring: withRemote(q, where), locationstring: where === "remote" ? "" : PLACES[where].short }),
  },
  { name: "SimplyHired", note: "", build: (q, where) => url("https://www.simplyhired.ca/search", { q, l: PLACES[where].short }) },
  { name: "Workopolis", note: "", build: (q, where) => url("https://www.workopolis.com/search", { q, l: PLACES[where].short }) },
  { name: "ZipRecruiter", note: "", build: (q, where) => url("https://www.ziprecruiter.com/jobs-search", { search: q, location: PLACES[where].search }) },
];
