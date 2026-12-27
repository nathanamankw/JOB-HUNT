// Local preview only: serves the static files and /api/jobs the way Vercel does.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import handler from "./api/jobs.js";

const types = { html: "text/html", js: "text/javascript", css: "text/css" };

createServer(async (request, response) => {
  const path = new URL(request.url, "http://localhost").pathname;
  if (path === "/api/jobs") {
    response.status = (code) => ((response.statusCode = code), response);
    response.json = (body) => response.writeHead(response.statusCode, { "Content-Type": "application/json" }).end(JSON.stringify(body));
    return handler(request, response);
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
