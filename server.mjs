// Local preview only: serves the static files and /api/jobs the way Vercel does.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import jobs from "./api/jobs.js";
import adzuna from "./api/adzuna.js";
import jobbank from "./api/jobbank.js";
import workday from "./api/workday.js";
import jooble from "./api/jooble.js";

const api = { "/api/jobs": jobs, "/api/adzuna": adzuna, "/api/jobbank": jobbank, "/api/workday": workday, "/api/jooble": jooble };

const types = { html: "text/html", js: "text/javascript", css: "text/css" };

createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  if (api[path]) {
    response.status = (code) => ((response.statusCode = code), response);
    response.json = (body) => response.writeHead(response.statusCode, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    return api[path](request, response);
  }
  const file = path === "/" ? "index.html" : path.slice(1);
  if (!/^(lib\/)?[\w-]+\.(html|js|css)$/.test(file)) return response.writeHead(404).end();
  try {
    const body = await readFile(new URL(file, import.meta.url));
    response.writeHead(200, { "Content-Type": types[file.split(".").pop()] }).end(body);
  } catch {
    response.writeHead(404).end();
  }
}).listen(4173, "127.0.0.1", () => console.log("http://localhost:4173"));
