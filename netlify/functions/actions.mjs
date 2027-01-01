// Netlify Function（新式 Functions 2.0 语法）：全部业务 API。数据持久化在 Netlify Blobs（重启/重新部署不丢）。
// 为什么不用旧式 handler(event)：Lambda 兼容模式不会自动注入 Blobs 上下文，getStore() 会抛
// "The environment has not been configured to use Netlify Blobs"；即便手动 connectLambda(event)，
// 它也只注入缓存 edgeURL、不注入 uncachedEdgeURL，consistency:"strong" 的读仍会抛 BlobsConsistencyError。
// 新式 default export 由运行时自动注入完整 Blobs 上下文（含 uncachedEdgeURL），strong 一致性可用——
// 本站是整库 JSON 读-改-写，必须 strong，否则注册后立刻登录可能读到旧数据甚至覆盖新数据。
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
    const save = async (db) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, JSON.stringify(db)); };
    try { return { db: JSON.parse(fs.readFileSync(file, "utf8")), save }; }
    catch { return { db: freshDb(), save }; }
  }
  const store = getStore({ name: STORE_NAME, consistency: "strong" });
  let db = await store.get(DB_KEY, { type: "json" });
  if (!db || !Array.isArray(db.listings)) db = freshDb();          // 首次访问自动种子 40 个示例账号
  else if (!db.listings.length) seedListings(db);
  return { db, save: async (d) => { await store.setJSON(DB_KEY, d); } };
}

const json = (status, obj) => new Response(JSON.stringify(obj), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", "x-content-type-options": "nosniff" },
});

export default async (req) => {
  if (req.method === "GET") return json(200, { ok: true });
  if (req.method !== "POST") return json(405, { error: "方法不允许" });
  const text = await req.text();
  if (text.length > 1_000_000) return json(413, { error: "请求过大" });
  try {
    const { action, args } = JSON.parse(text || "{}");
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
};
