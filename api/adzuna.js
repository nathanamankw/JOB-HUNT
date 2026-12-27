import { respond } from "../lib/respond.js";

// Cached 8 hours: 24 searches per refresh has to stay within Adzuna's free limits.
export const config = { maxDuration: 120 };

export default (request, response) => respond("adzuna", 28800, response, 4 * 3600);
