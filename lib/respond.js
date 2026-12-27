// Fetches one group of sources, keeps the matches and sets how long Vercel caches them.
import { GROUPS, hasAdzuna } from "./sources.js";
import { shortlist } from "./match.js";

export async function respond(group, seconds, response, retry = 1800) {
  const { jobs, failed, total } = await GROUPS[group]();
  const ok = total === 0 || failed.length < total;
  response.setHeader("Cache-Control", ok && total ? `public, max-age=0, s-maxage=${failed.length > total / 4 ? retry : seconds}, stale-while-revalidate=86400` : "no-store");
  response.status(ok ? 200 : 502).json({
    updated: new Date().toISOString(), jobs: shortlist(jobs), failed, total, adzuna: hasAdzuna(),
  });
}
