const http = require("http");
const fs = require("fs");
const path = require("path");
const { handleApiRequest } = require("./server-api");

const ROOT_DIR = __dirname;
const HOST = process.env.HOST || "127.0.0.1";
const INITIAL_PORT = Number(process.env.PORT) || 8000;

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webp": "image/webp",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8"
};

function resolveFilePath(urlPath) {
  let cleanPath = "/";
  try {
    cleanPath = decodeURIComponent((urlPath || "/").split("?")[0]);
  } catch {
    return null;
  }
  if (cleanPath === "/") cleanPath = "/index.html";
  else if (cleanPath === "/admin" || cleanPath === "/admin/") cleanPath = "/admin.html";
  else if (/^\/l\/[a-zA-Z0-9-_]+\/?$/.test(cleanPath)) cleanPath = "/index.html";

  const normalized = path.normalize(cleanPath).replace(/^(\.\.[/\\])+/, "");
  const fullPath = path.join(ROOT_DIR, normalized);
  if (!fullPath.startsWith(ROOT_DIR)) return null;
  return fullPath;
}

function createServer() {
  return http.createServer(async (req, res) => {
    if ((req.url || "").startsWith("/api/")) {
      const handled = await handleApiRequest(req, res);
      if (handled) return;
    }

    const filePath = resolveFilePath(req.url);
    if (!filePath) {
      res.writeHead(400, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Bad Request");
      return;
    }

    fs.readFile(filePath, (err, data) => {
      if (err) {
        const status = err.code === "ENOENT" ? 404 : 500;
        res.writeHead(status, { "Content-Type": "text/plain; charset=utf-8" });
        res.end(status === 404 ? "Not Found" : "Internal Server Error");
        return;
      }

      const ext = path.extname(filePath).toLowerCase();
      res.writeHead(200, {
        "Content-Type": MIME_TYPES[ext] || "application/octet-stream",
        "Cache-Control": "no-store"
      });
      res.end(data);
    });
  });
}

function start(port) {
  const server = createServer();
  server.on("error", err => {
    if (err.code === "EADDRINUSE") {
      start(port + 1);
      return;
    }
    console.error("Server error:", err);
    process.exit(1);
  });

  server.listen(port, HOST, () => {
    console.log("");
    console.log("  리본 AI홈케어 서버가 실행되었습니다.");
    console.log(`  - 홈페이지:       http://${HOST}:${port}/`);
    console.log(`  - 어드민 관리:    http://${HOST}:${port}/admin.html`);
    console.log(`  - 복제 랜딩 예시: http://${HOST}:${port}/l/family-promo`);
    console.log(`  - 모바일 미리보기: http://${HOST}:${port}/mobile.html`);
    console.log("  종료하려면 Ctrl+C를 누르세요.");
    console.log("");
  });
}

start(INITIAL_PORT);
