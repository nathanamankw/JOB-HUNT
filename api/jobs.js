import { collect, hasAdzuna } from "../lib/sources.js";
import { shortlist } from "../lib/match.js";

export default async function handler(request, response) {
  const { jobs, failed, total } = await collect();
  // Vercel's cache holds the list for an hour, which also keeps us within each source's limits.
  const ok = failed.length < total;
  response.setHeader("Cache-Control", ok ? "public, max-age=0, s-maxage=3600, stale-while-revalidate=600" : "no-store");
  response.status(ok ? 200 : 502).json({
    updated: new Date().toISOString(), jobs: shortlist(jobs), failed, total, adzuna: hasAdzuna(),
  });
}
