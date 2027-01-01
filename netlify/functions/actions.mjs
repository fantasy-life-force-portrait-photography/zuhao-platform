// Netlify Function：全部业务 API。数据持久化在 Netlify Blobs（重启/重新部署不丢）。
// 本地等价测试可设 LOCAL_DB=1 改用 data/db.json 文件（仅本地，Netlify 上不要设）。
import { getStore } from "@netlify/blobs";
import { createActions, freshDb, seedListings } from "../../lib/core.mjs";

const STORE_NAME = "zuhao-db";
const DB_KEY = "db.json";

async function loadDb() {
  if (process.env.LOCAL_DB === "1") {
    const fs = await import("node:fs");
    const path = await import("node:path");
    const file = process.env.DATA_DIR
      ? path.join(process.env.DATA_DIR, "db.json")
      : path.join(process.cwd(), "data", "db.json");
    try { return { db: JSON.parse(fs.readFileSync(file, "utf8")), save: async (db) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(db)); } }; }
    catch { const db = freshDb(); return { db, save: async (d) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(d)); } }; }
  }
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  let db = await store.get(DB_KEY, { type: "json" });
  if (!db || !Array.isArray(db.listings)) db = freshDb();          // 首次访问自动种子 40 个示例账号
  else if (!db.listings.length) seedListings(db);
  return { db, save: async (d) => { await store.setJSON(DB_KEY, d); } };
}

const json = (statusCode, obj) => ({
  statusCode,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
  body: JSON.stringify(obj),
});

export async function handler(event) {
  if (event.httpMethod === "GET") return json(200, { ok: true });
  if (event.httpMethod !== "POST") return json(405, { error: "方法不允许" });
  if ((event.body || "").length > 1_000_000) return json(413, { error: "请求过大" });
  try {
    const { action, args } = JSON.parse(event.body || "{}");
    const { db, save } = await loadDb();
    const actions = createActions(db);
    const fn = actions[action];
    if (!fn) return json(404, { error: "接口不存在" });
    const data = fn(args || {});
    await save(db);
    return json(200, { data, changedData: true });
  } catch (e) {
    return json(400, { error: e && e.message ? e.message : "请求失败" });
  }
}
