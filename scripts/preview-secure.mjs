// Local-only static preview with the production security headers. Not a deployment server.
import { createServer } from "node:http";
import { createReadStream } from "node:fs";
import { pipeline } from "node:stream/promises";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";

const root = path.resolve(".vercel/output/static");
const config = JSON.parse(await readFile("vercel.json", "utf8"));
const headers = Object.fromEntries(
  config.headers[0].headers.map(({ key, value }) => [key, value]),
);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript",
  ".css": "text/css",
  ".json": "application/json",
  ".xml": "application/xml",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".m4a": "audio/mp4",
  ".avif": "image/avif",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".ico": "image/x-icon",
  ".woff2": "font/woff2",
  ".woff": "font/woff",
  ".txt": "text/plain; charset=utf-8",
  ".pdf": "application/pdf",
  ".webmanifest": "application/manifest+json",
};
createServer(async (request, response) => {
  try {
    const url = new URL(request.url, "http://127.0.0.1");
    if (url.pathname === "/") {
      response.writeHead(308, { ...headers, Location: "/en/" });
      return response.end();
    }
    // The platform injects this script in production. A local preview
    // deliberately sends no analytics and needs no external connection.
    if (url.pathname === "/_vercel/insights/script.js") {
      response.writeHead(204, { ...headers, "Content-Type": types[".js"] });
      return response.end();
    }
    let file = path.resolve(root, "." + decodeURIComponent(url.pathname));
    if (!file.startsWith(root + path.sep)) {
      response.writeHead(400);
      return response.end();
    }
    let status = 200;
    try {
      if ((await stat(file)).isDirectory())
        file = path.join(file, "index.html");
      await stat(file);
    } catch {
      file = path.join(root, "404.html");
      status = 404;
    }
    const { size } = await stat(file);
    const media = /\.(mp4|m4a)$/.test(file);
    const responseHeaders = {
      ...headers,
      "Content-Type": types[path.extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store",
      "Content-Length": size,
    };
    // A browser may seek to a keyframe or cancel an upcoming shot. Serve
    // single byte ranges for media without reading a whole film into memory.
    let start = 0,
      end = size - 1;
    if (media) {
      responseHeaders["Accept-Ranges"] = "bytes";
      const range =
        request.method === "GET" &&
        /^bytes=(\d*)-(\d*)$/.exec(request.headers.range || "");
      if (range && (range[1] || range[2])) {
        start = range[1]
          ? Number(range[1])
          : Math.max(0, size - Number(range[2]));
        if (range[1] && range[2]) end = Math.min(end, Number(range[2]));
        if (start > end) {
          response.writeHead(416, {
            ...headers,
            "Content-Range": `bytes */${size}`,
          });
          return response.end();
        }
        status = 206;
        responseHeaders["Content-Range"] = `bytes ${start}-${end}/${size}`;
        responseHeaders["Content-Length"] = end - start + 1;
      }
    }
    response.writeHead(status, responseHeaders);
    if (request.method === "HEAD" || !size) return response.end();
    await pipeline(createReadStream(file, { start, end }), response);
  } catch {
    if (response.headersSent || response.destroyed) return;
    response.writeHead(400);
    response.end();
  }
}).listen(4354, "127.0.0.1", () =>
  console.log("Secure preview: http://127.0.0.1:4354/en/"),
);
