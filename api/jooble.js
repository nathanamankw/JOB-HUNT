import { respond } from "../lib/respond.js";

// Cached 8 hours to stay within Jooble's 100 requests a day.
export const config = { maxDuration: 120 };

export default (request, response) => respond("jooble", 8 * 3600, response, 4 * 3600);
