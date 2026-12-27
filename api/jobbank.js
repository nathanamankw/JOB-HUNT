import { respond } from "../lib/respond.js";

// Slow on purpose (5 seconds between requests), so it is cached for 6 hours.
export const config = { maxDuration: 280 };

export default (request, response) => respond("jobbank", 21600, response);
