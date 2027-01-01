// 本地等价测试服务（Netlify 上不用它）：静态 public/ + /actions 接口，数据存 data/db.json
// 启动：node server.mjs   环境变量：PORT（默认 3000）、DATA_DIR（默认 ./data）
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createActions, freshDb } from "./lib/core.mjs";

const root = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT || 3000);
const PUBLIC_DIR = path.join(root, "public");
const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(root, "data");
const DB_FILE = path.join(DATA_DIR, "db.json");

let db;
try { db = JSON.parse(fs.readFileSync(DB_FILE, "utf8")); } catch { db = freshDb(); }
function saveDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, DB_FILE);
}
saveDb();

const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".svg": "image/svg+xml", ".json": "application/json", ".ico": "image/x-icon" };
const sendJson = (res, status, obj) => {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(obj));
};

http.createServer((req, res) => {
  res.setHeader("x-content-type-options", "nosniff");
  res.setHeader("x-frame-options", "SAMEORIGIN");
  const url = new URL(req.url, "http://localhost");
  if (url.pathname === "/healthz") return sendJson(res, 200, { ok: true });
  if ((url.pathname === "/actions" || url.pathname === "/api/actions") && req.method === "POST") {
    let size = 0; const chunks = [];
    req.on("data", (c) => { size += c.length; if (size > 1_000_000) req.destroy(); else chunks.push(c); });
    req.on("end", () => {
      try {
        const { action, args } = JSON.parse(Buffer.concat(chunks).toString("utf8") || "{}");
        const fn = createActions(db)[action];
        if (!fn) return sendJson(res, 404, { error: "接口不存在" });
        const data = fn(args || {});
        saveDb();
        sendJson(res, 200, { data, changedData: true });
      } catch (e) { sendJson(res, 400, { error: e?.message || "请求失败" }); }
    });
    return;
  }
  if (req.method !== "GET" && req.method !== "HEAD") return sendJson(res, 405, { error: "方法不允许" });
  let rel = decodeURIComponent(url.pathname);
  if (rel === "/") rel = "/index.html";
  const file = path.normalize(path.join(PUBLIC_DIR, rel));
  if (!file.startsWith(PUBLIC_DIR)) { res.writeHead(403); return res.end("Forbidden"); }
  fs.readFile(file, (err, buf) => {
    if (err) return fs.readFile(path.join(PUBLIC_DIR, "index.html"), (e2, html) => {
      if (e2) { res.writeHead(500); return res.end("Server Error"); }
      res.writeHead(200, { "content-type": MIME[".html"] });
      res.end(req.method === "HEAD" ? undefined : html);
    });
    const ext = path.extname(file).toLowerCase();
    res.writeHead(200, { "content-type": MIME[ext] || "application/octet-stream", "cache-control": ext === ".html" ? "no-cache" : "public, max-age=604800, immutable" });
    res.end(req.method === "HEAD" ? undefined : buf);
  });
}).listen(PORT, "0.0.0.0", () => console.log(`本地测试服务: http://0.0.0.0:${PORT}  数据文件: ${DB_FILE}`));
