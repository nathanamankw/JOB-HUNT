import { respond } from "../lib/respond.js";

// Paced requests take about two minutes, so the result is cached for 6 hours.
export const config = { maxDuration: 180 };

export default (request, response) => respond("workday", 6 * 3600, response);
