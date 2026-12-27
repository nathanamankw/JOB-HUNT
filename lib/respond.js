// Fetches one group of sources, keeps the matches and sets how long Vercel caches them.
import { GROUPS, hasAdzuna } from "./sources.js";
import { shortlist, keep } from "./match.js";
import snapshot from "./snapshot.js";

export async function respond(group, seconds, response, retry = 1800) {
  const { jobs, failed, total, error, tooMany = [] } = await GROUPS[group]();
  const ok = total === 0 || failed.length < total;
  response.setHeader("Cache-Control", total ? `public, max-age=0, s-maxage=${failed.length > total / 4 ? retry : seconds}, stale-while-revalidate=86400` : "no-store");
  response.status(ok || snapshot[group] ? 200 : 502).json({
    updated: new Date().toISOString(), jobs: shortlist(keep(snapshot[group], jobs, group !== "adzuna" && failed.length === 0 && total > 0)).filter((j) => !tooMany.includes(j.id)), tooMany, failed, total, error, adzuna: hasAdzuna(),
  });
}
