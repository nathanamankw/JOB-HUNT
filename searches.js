// Saved searches and the URL format for each job board.

export const GROUPS = [
  {
    name: "Cyber and risk",
    boolean: '("cybersecurity" OR "cyber security" OR risk OR GRC OR "IT audit") AND (analyst OR associate) NOT (senior OR manager)',
    phrases: ["cybersecurity analyst", "risk analyst", "GRC analyst", "IT audit associate"],
  },
  {
    name: "Cloud, systems and IT",
    boolean: '(cloud OR systems OR technology OR IT) AND (junior OR "entry level" OR associate) AND (analyst OR associate)',
    phrases: ["junior systems analyst", "cloud analyst", "IT analyst", "technology consultant", "solutions analyst"],
  },
  {
    name: "Data",
    boolean: '("data scientist" OR "data analyst" OR "business intelligence") AND (junior OR "entry level" OR associate OR "new grad")',
    phrases: ["junior data analyst", "data scientist", "business intelligence analyst", "automation analyst"],
  },
  {
    name: "ERP and business systems",
    boolean: '(IFS OR ERP OR "business systems" OR "business analyst") AND (analyst OR consultant OR associate) NOT (senior OR lead)',
    phrases: ["business analyst", "business systems analyst", "ERP analyst", "IFS consultant", "finance systems analyst"],
  },
];

const url = (base, params) => `${base}?${new URLSearchParams(params)}`;

// where is "ontario" or "remote".
export const BOARDS = [
  {
    name: "LinkedIn",
    boolean: true,
    note: "Entry and associate, past week",
    build: (q, where) =>
      url("https://www.linkedin.com/jobs/search/", {
        keywords: q,
        location: where === "remote" ? "Canada" : "Ontario, Canada",
        f_WT: where === "remote" ? "2" : "1,3",
        f_E: "2,3",
        f_TPR: "r604800",
      }),
  },
  {
    name: "Indeed",
    note: "Past week",
    build: (q, where) =>
      url("https://ca.indeed.com/jobs", { q, l: where === "remote" ? "Remote" : "Ontario", fromage: "7" }),
  },
  {
    name: "Glassdoor",
    note: "Set location on the site",
    build: (q, where) =>
      url("https://www.glassdoor.ca/Job/jobs.htm", { "sc.keyword": where === "remote" ? `${q} remote` : q, fromAge: "7" }),
  },
  {
    name: "Job Bank",
    note: "Government of Canada",
    build: (q, where) =>
      url("https://www.jobbank.gc.ca/jobsearch/jobsearch", {
        searchstring: where === "remote" ? `${q} remote` : q,
        locationstring: where === "remote" ? "" : "Ontario",
      }),
  },
  {
    name: "SimplyHired",
    note: "",
    build: (q, where) =>
      url("https://www.simplyhired.ca/search", { q, l: where === "remote" ? "Remote" : "Ontario" }),
  },
  {
    name: "Workopolis",
    note: "",
    build: (q, where) =>
      url("https://www.workopolis.com/search", { q, l: where === "remote" ? "Remote" : "Ontario" }),
  },
  {
    name: "ZipRecruiter",
    note: "",
    build: (q, where) =>
      url("https://www.ziprecruiter.com/jobs-search", { search: q, location: where === "remote" ? "Remote" : "Ontario, Canada" }),
  },
];
