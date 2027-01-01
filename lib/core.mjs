// 游戏账号租赁平台 · 业务核心（Netlify Functions 与本地 server.mjs 共用）
// 安全：会话令牌/盐用 crypto.randomBytes 强随机，密码 scrypt 强哈希，旧 SHA-256 登录时自动迁移。
import crypto from "node:crypto";

// ---------- 安全：密码学安全随机 + scrypt 强哈希 ----------
const randHex = (bytes) => crypto.randomBytes(bytes).toString("hex");
const newSalt = () => randHex(16);
const newToken = () => randHex(32);
function hashPw(pw, salt) {
  const derived = crypto.scryptSync(String(pw), Buffer.from(salt, "hex"), 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$16384$${derived.toString("hex")}`;
}
function legacyHashPw(pw, salt) {
  return crypto.createHash("sha256").update(`${salt}:${pw}`).digest("hex");
}
function verifyPw(pw, salt, stored) {
  // 兼容旧版 SHA-256 哈希，登录成功后自动迁移为 scrypt
  const candidate = stored.startsWith("scrypt$") ? hashPw(pw, salt) : legacyHashPw(pw, salt);
  const a = Buffer.from(candidate), b = Buffer.from(stored);
  return { ok: a.length === b.length && crypto.timingSafeEqual(a, b), legacy: !stored.startsWith("scrypt$") };
}

// ---------- 数据层：本地 JSON 文件持久化 ----------
const RANKS = ["钻石", "巅峰", "黑鹰", "铂金", "黄金", "钻石", "巅峰", "黑鹰"];
const MELEE = ["黑伤", "电锯", "挽歌", "处刑者", "暗星", "北极星", "凌霄戍卫", "蚀金玫瑰"];
const WSKINS = ["蚀金玫瑰", "天际线", "午夜邮差", "狂怒", "北极星", "暗星", "重塑", "黑鹰"];
const OSKINS = ["红狼-电锯惊魂", "无名-夜鹰", "无名-守夜人", "蜂医-医生", "深蓝-盾峰", "威龙-吴彦祖", "蝶-原皮", "牧羊人-荒原"];
const OWNERS = ["阿强电竞", "小陈号行", "夜猫子", "大飞俱乐部", "老K", "星辰电竞", "阿哲", "南风俱乐部", "官方严选", "小鱼干"];

export function seedListings(db) {
  for (let i = 0; i < 40; i++) {
    const coins = 180 + ((i * 137) % 2100);
    const ratio = 38 + ((i * 7) % 34) + (i % 3) * 0.37;
    const price = Math.round((coins * 100) / ratio * 100) / 100;
    const discount = 7.6 + (i % 9) * 0.2;
    const origPrice = Math.round(price / (discount / 10) * 100) / 100;
    const insurance = [9, 9, 6, 9, 4, 6][i % 6];
    const stamina = 5 + (i % 3);
    const load = 5 + ((i + 1) % 3);
    const rank = RANKS[i % RANKS.length];
    const zone = i % 5 === 0 ? "official" : i % 3 === 0 ? "club" : "personal";
    db.listings.push({
      id: db.nextId.listings++, ownerId: null,
      ownerName: zone === "official" ? "官方严选" : OWNERS[i % OWNERS.length],
      title: `${rank}${coins}m${insurance}格${stamina}体${load}负`,
      code: `NO${10086 + i * 13}`, zone, game: "三角洲行动", coins, price, origPrice,
      deposit: [0, 300, 500, 1000, 1000, 800, 2000][i % 7],
      ratio: Math.round(ratio * 100) / 100,
      days: 15 + ((i * 11) % 110), insurance, stamina, loadLevel: load,
      melee: MELEE[i % MELEE.length],
      weaponSkins: [WSKINS[i % 8], WSKINS[(i + 3) % 8], WSKINS[(i + 5) % 8]].join(" "),
      operatorSkins: [OSKINS[i % 8], OSKINS[(i + 2) % 8]].join(" "),
      loginMethod: ["QQ扫码", "微信扫码", "QQ账号密码", "微信账号密码"][i % 4],
      nextSeason: ["下赛季保钻石", "下赛季保巅峰", "不保段位", "下赛季保铂金"][i % 4],
      banRecord: i % 9 === 0 ? "有历史封禁（已解封）" : "无封禁",
      realnameStatus: i % 6 === 0 ? "未实名" : "已实名",
      awm: (i * 37) % 320, barrett: (i * 13) % 60, helmet6: (i * 7) % 40, armor6: (i * 5) % 36,
      coffee: (i * 3) % 25, redegg: (i * 2) % 18, turtle: i % 12,
      diveLevel: ["满级", "8级", "6级", "未解锁"][i % 4],
      washLevel: ["满级", "7级", "5级", "未解锁"][(i + 1) % 4],
      kd: (1.2 + (i % 20) * 0.17).toFixed(2),
      online: i % 4 === 3 ? 0 : 1,
      onlineTime: ["全天在线", "08:00-24:00", "18:00-次日02:00", "09:00-23:00"][i % 4],
      region: ["华东", "华南", "华北", "华中", "西南", "全国"][i % 6],
      status: i === 17 ? "rented" : i === 29 ? "off" : "on",
      extraItems: `6头×${(i * 7) % 40}、6甲×${(i * 5) % 36}、AWM子弹×${(i * 37) % 320}、咖啡豆×${(i * 3) % 25}、红蛋×${(i * 2) % 18}`,
      consumableAmount: (i % 5) * 120, prepaid: i % 4 === 0 ? 1 : 0,
      note: i % 3 === 0 ? "整号打包，皮肤齐全，押金秒退，上号秒发。" : "纯币充足，保险格满配，欢迎议价咨询。",
      coverIdx: i % 2, accountLevel: "", allowBargain: 1, expCardDays: 0,
      createdAt: new Date(Date.now() - i * 3600_000 * 7).toISOString(),
    });
  }
}

export function freshDb() {
  const db = {
    users: [], sessions: [], listings: [], orders: [], favorites: [],
    messages: [], bargains: [], walletTx: [], applications: [],
    nextId: { users: 1, listings: 1, orders: 1, favorites: 1, messages: 1, bargains: 1, walletTx: 1, applications: 1 },
  };
  seedListings(db);
  return db;
}

export function createActions(db) {
const now = () => new Date().toISOString();
const round2 = (n) => Math.round(n * 100) / 100;
function pubUser(u) {
  return { id: u.id, username: u.username, phone: u.phone, balance: u.balance, shareholderBalance: u.shareholderBalance, vipLevel: u.vipLevel, realname: u.realname, idcard: u.idcard ? u.idcard.slice(0, 4) + "********" + u.idcard.slice(-4) : "", createdAt: u.createdAt, nickname: u.nickname, signature: u.signature, hasPayPassword: !!u.payPasswordHash, wechat: u.wechat, alipay: u.alipay, frozen: u.frozen, totalIncome: u.totalIncome, totalWithdrawn: u.totalWithdrawn, shareholderOpen: u.shareholderOpen, isAdmin: false };
}
function authUser(token) {
  if (!token) return null;
  const s = db.sessions.find((x) => x.token === token);
  if (!s) return null;
  return db.users.find((u) => u.id === s.userId) || null;
}
function requireUser(token) {
  const u = authUser(token);
  if (!u) throw new Error("请先登录");
  return u;
}
// ---------- 管理员账号 ----------
// 管理员用户名固定 admin，密码只来自环境变量 ADMIN_PASSWORD（代码里没有默认密码）。
// 未配置环境变量时管理员登录不可用。管理员会话 userId=0，不对应任何注册用户。
const ADMIN_USER_ID = 0;
const adminPassword = () => process.env.ADMIN_PASSWORD || "";
function isAdminToken(token) {
  if (!token) return false;
  const s = db.sessions.find((x) => x.token === token);
  return !!s && s.userId === ADMIN_USER_ID;
}
function requireAdmin(token) {
  if (!isAdminToken(token)) throw new Error("无权限：仅管理员可访问");
}
const adminPubUser = {
  id: ADMIN_USER_ID, username: "admin", phone: "", balance: 0, shareholderBalance: 0, vipLevel: "",
  realname: "", idcard: "", createdAt: new Date(0).toISOString(), nickname: "管理员", signature: "",
  hasPayPassword: false, wechat: "", alipay: "", frozen: 0, totalIncome: 0, totalWithdrawn: 0,
  shareholderOpen: 0, isAdmin: true,
};
function addMessage(userId, peer, kind, content, listingId = null) {
  db.messages.push({ id: db.nextId.messages++, userId, peer, kind, content, listingId, createdAt: now() });
}
const byNew = (a, b) => (a.createdAt < b.createdAt ? 1 : -1);
const pubOrder = (o) => ({ id: o.id, listingId: o.listingId, title: o.title, amount: o.amount, deposit: o.deposit, status: o.status, createdAt: o.createdAt, orderNo: o.orderNo, days: o.days, sellerName: o.sellerName, deliverInfo: o.deliverInfo, review: o.review });
const ok = (message) => ({ ok: true, message });
function str(v, min, max, label) {
  const s = typeof v === "string" ? v.trim() : "";
  if (s.length < min || s.length > max) throw new Error(`${label}长度不正确`);
  return s;
}
function num(v, min, label) {
  const n = Number(v);
  if (!Number.isFinite(n) || n < min) throw new Error(`${label}不正确`);
  return n;
}

// ---------- 业务动作（与 Muse 版 actions.ts 一一对应） ----------
const actions = {
  seedListings() {
    if (db.listings.length) return { seeded: 0 };
    seedListings(db);
    return { seeded: 40 };
  },
  listListings() {
    return { listings: [...db.listings].sort(byNew).slice(0, 300) };
  },
  register(a) {
    const username = str(a.username, 2, 20, "用户名");
    const password = str(a.password, 6, 32, "密码");
    const phone = str(a.phone, 11, 11, "手机号");
    if (username.toLowerCase() === "admin") throw new Error("admin 为管理员保留用户名，不可注册");
    if (!/^1\d{10}$/.test(phone)) throw new Error("手机号格式不正确");
    if (db.users.some((u) => u.username === username)) throw new Error("用户名已被注册");
    if (db.users.some((u) => u.phone === phone)) throw new Error("手机号已被注册");
    const salt = newSalt();
    const u = { id: db.nextId.users++, username, phone, salt, passwordHash: hashPw(password, salt), balance: 0, shareholderBalance: 0, vipLevel: "", realname: "", idcard: "", nickname: "", signature: "", payPasswordHash: "", wechat: "", alipay: "", frozen: 0, totalIncome: 0, totalWithdrawn: 0, shareholderOpen: 0, createdAt: now() };
    db.users.push(u);
    const token = newToken();
    db.sessions.push({ token, userId: u.id, createdAt: now() });
    addMessage(u.id, "系统通知", "系统", "欢迎来到游戏账号租赁平台！租号前请先阅读买家须知，押金在订单结束后秒退回钱包。");
    return { token, user: pubUser(u) };
  },
  login(a) {
    const account = str(a.account, 1, 40, "账号");
    if (account.toLowerCase() === "admin") {
      const pw = adminPassword();
      if (!pw) throw new Error("管理员登录未配置：请先在部署环境设置 ADMIN_PASSWORD 环境变量");
      const given = Buffer.from(String(a.password || "")), expected = Buffer.from(pw);
      if (given.length !== expected.length || !crypto.timingSafeEqual(given, expected)) throw new Error("账号或密码不正确");
      const token = newToken();
      db.sessions.push({ token, userId: ADMIN_USER_ID, createdAt: now() });
      return { token, user: adminPubUser };
    }
    const u = db.users.find((x) => x.username === account || x.phone === account);
    if (!u) throw new Error("账号或密码不正确");
    const check = verifyPw(String(a.password || ""), u.salt, u.passwordHash);
    if (!check.ok) throw new Error("账号或密码不正确");
    if (check.legacy) { u.salt = newSalt(); u.passwordHash = hashPw(String(a.password), u.salt); }
    const token = newToken();
    db.sessions.push({ token, userId: u.id, createdAt: now() });
    return { token, user: pubUser(u) };
  },
  resetPassword(a) {
    const phone = str(a.phone, 1, 20, "手机号");
    const newPassword = str(a.newPassword, 6, 32, "新密码");
    const u = db.users.find((x) => x.phone === phone);
    if (!u) throw new Error("该手机号未注册");
    const salt = newSalt();
    db.applications.push({ id: db.nextId.applications++, userId: u.id, kind: "找回密码申请", payload: `手机号：${phone}；新密码哈希：${salt}:${hashPw(newPassword, salt)}`, status: "待客服审核", createdAt: now() });
    return ok("找回申请已提交，客服审核通过后新密码生效；审核前请用原密码登录或联系客服");
  },
  me(a) { if (isAdminToken(a.token)) return { user: adminPubUser }; const u = authUser(a.token); return { user: u ? pubUser(u) : null }; },
  logout(a) { db.sessions = db.sessions.filter((s) => s.token !== a.token); return ok("已退出"); },
  changePassword(a) {
    const u = requireUser(a.token);
    if (!verifyPw(String(a.oldPassword || ""), u.salt, u.passwordHash).ok) throw new Error("原密码不正确");
    const np = str(a.newPassword, 6, 32, "新密码");
    u.salt = newSalt(); u.passwordHash = hashPw(np, u.salt);
    return ok("密码修改成功");
  },
  publishListing(a) {
    const u = requireUser(a.token);
    const row = {
      id: db.nextId.listings++, ownerId: u.id, ownerName: u.username,
      title: str(a.title, 2, 60, "标题"), code: `NO${Date.now() % 100000}`, zone: "personal", game: "三角洲行动",
      coins: Math.round(num(a.coins, 1, "纯币")), price: num(a.price, 1, "价格"),
      origPrice: Number(a.origPrice) || num(a.price, 1, "价格"), deposit: num(a.deposit, 0, "押金"),
      ratio: num(a.ratio, 1, "比例"), days: Math.min(365, Math.max(1, Math.round(num(a.days, 1, "租期")))),
      insurance: Math.round(Number(a.insurance) || 9), stamina: Math.round(Number(a.stamina) || 7), loadLevel: Math.round(Number(a.loadLevel) || 7),
      melee: String(a.melee || "").slice(0, 40), weaponSkins: String(a.weaponSkins || "").slice(0, 200),
      operatorSkins: String(a.operatorSkins || "").slice(0, 200), loginMethod: String(a.loginMethod || "QQ扫码"),
      nextSeason: a.nextSeason || "下赛季保段位", banRecord: a.banRecord || "无封禁", realnameStatus: a.realnameStatus || "已实名",
      awm: Math.round(Number(a.awm) || 0), barrett: Math.round(Number(a.barrett) || 0),
      helmet6: Math.round(Number(a.helmet6) || 0), armor6: Math.round(Number(a.armor6) || 0),
      coffee: Math.round(Number(a.coffee) || 0), redegg: Math.round(Number(a.redegg) || 0), turtle: Math.round(Number(a.turtle) || 0),
      diveLevel: a.diveLevel || "", washLevel: a.washLevel || "", kd: a.kd || "-",
      online: 1, onlineTime: a.onlineTime || "全天在线", region: a.region || "全国",
      status: a.onShelf === false ? "off" : "on", extraItems: String(a.extraItems || "").slice(0, 300),
      consumableAmount: Number(a.consumableAmount) || 0, prepaid: a.prepaid ? 1 : 0,
      note: String(a.note || "").slice(0, 300), coverIdx: u.id % 2,
      accountLevel: a.accountLevel || "", allowBargain: a.allowBargain === false ? 0 : 1,
      expCardDays: Math.round(Number(a.expCardDays) || 0), createdAt: now(),
    };
    db.listings.push(row);
    return { id: row.id, message: "发布成功，已上架到租号大厅" };
  },
  myListings(a) { const u = requireUser(a.token); return { listings: db.listings.filter((l) => l.ownerId === u.id).sort(byNew) }; },
  setListingStatus(a) {
    const u = requireUser(a.token);
    const l = db.listings.find((x) => x.id === a.id && x.ownerId === u.id);
    if (!l) throw new Error("商品不存在或无权限");
    if (!["on", "off"].includes(a.status)) throw new Error("状态不正确");
    l.status = a.status;
    return ok(a.status === "on" ? "已上架" : "已下架");
  },
  deleteListing(a) {
    const u = requireUser(a.token);
    db.listings = db.listings.filter((l) => !(l.id === a.id && l.ownerId === u.id));
    return ok("已删除");
  },
  toggleFavorite(a) {
    const u = requireUser(a.token);
    const i = db.favorites.findIndex((f) => f.userId === u.id && f.listingId === a.listingId);
    if (i >= 0) { db.favorites.splice(i, 1); return { favorited: false, message: "已取消收藏" }; }
    db.favorites.push({ id: db.nextId.favorites++, userId: u.id, listingId: a.listingId, createdAt: now() });
    return { favorited: true, message: "收藏成功，可在个人中心查看" };
  },
  myFavorites(a) {
    const u = requireUser(a.token);
    const favs = db.favorites.filter((f) => f.userId === u.id).sort(byNew);
    return { listings: favs.map((f) => db.listings.find((l) => l.id === f.listingId)).filter(Boolean) };
  },
  createOrder(a) {
    const u = requireUser(a.token);
    if (!u.realname) throw new Error("请先完成实名认证");
    const l = db.listings.find((x) => x.id === a.listingId);
    if (!l) throw new Error("商品不存在");
    if (l.status !== "on") throw new Error("该账号已租出或已下架");
    if (l.ownerId === u.id) throw new Error("不能租自己发布的账号");
    const orderNo = `DD${Date.now()}${randHex(3)}`;
    const o = { id: db.nextId.orders++, userId: u.id, listingId: l.id, title: l.title, amount: l.price, deposit: l.deposit, status: "待支付", orderNo, days: l.days, sellerName: l.ownerName, deliverInfo: "", review: "", createdAt: now() };
    db.orders.push(o);
    l.status = "rented";
    addMessage(u.id, l.ownerName || "号主", "订单", `订单 ${orderNo} 已生成（待支付 ¥${(l.price + l.deposit).toFixed(2)}，含押金 ¥${l.deposit.toFixed(2)}），请在我的租赁完成支付。`, l.id);
    return { orderId: o.id, status: "待支付", message: `订单已生成（待支付 ¥${(l.price + l.deposit).toFixed(2)}），请到我的租赁支付`, balance: u.balance };
  },
  myOrders(a) { const u = requireUser(a.token); return { orders: db.orders.filter((o) => o.userId === u.id).sort(byNew).map(pubOrder) }; },
  payOrder(a) {
    const u = requireUser(a.token);
    const o = db.orders.find((x) => x.id === a.orderId && x.userId === u.id);
    if (!o) throw new Error("订单不存在");
    if (o.status !== "待支付") throw new Error("订单状态不可支付");
    const total = o.amount + o.deposit;
    if (u.balance < total) throw new Error(`钱包余额不足，还差 ¥${(total - u.balance).toFixed(2)}，请先充值`);
    u.balance = round2(u.balance - total);
    o.status = "待发货";
    db.walletTx.push({ id: db.nextId.walletTx++, userId: u.id, type: "租号支付", amount: -total, note: o.title, balanceAfter: u.balance, createdAt: now() });
    return ok("支付成功，等待号主发货（上号信息）");
  },
  cancelOrder(a) {
    const u = requireUser(a.token);
    const o = db.orders.find((x) => x.id === a.orderId && x.userId === u.id);
    if (!o) throw new Error("订单不存在");
    if (o.status !== "待支付") throw new Error("只有待支付订单可取消");
    o.status = "已取消";
    const l = db.listings.find((x) => x.id === o.listingId);
    if (l) l.status = "on";
    return ok("订单已取消，商品恢复上架");
  },
  urgeDeliver(a) {
    const u = requireUser(a.token);
    const o = db.orders.find((x) => x.id === a.orderId && x.userId === u.id);
    if (!o) throw new Error("订单不存在");
    if (o.status !== "待发货") throw new Error("订单不在待发货状态");
    const l = db.listings.find((x) => x.id === o.listingId);
    if (l && l.ownerId) return ok("已提醒号主发货，请等待号主填写上号信息");
    const info = `上号方式：${(l && l.loginMethod) || "QQ扫码"}，请按号主指引扫码上号，租期${o.days}天。`;
    o.status = "已发货"; o.deliverInfo = info;
    addMessage(u.id, o.sellerName || "号主", "订单", `订单 ${o.orderNo} 已发货。${info}`, o.listingId);
    return ok("号主已发货，上号信息见订单详情");
  },
  mySaleOrders(a) {
    const u = requireUser(a.token);
    const ids = new Set(db.listings.filter((l) => l.ownerId === u.id).map((l) => l.id));
    return { orders: db.orders.filter((o) => ids.has(o.listingId)).sort(byNew).map(pubOrder) };
  },
  deliverOrder(a) {
    const u = requireUser(a.token);
    const o = db.orders.find((x) => x.id === a.orderId);
    if (!o) throw new Error("订单不存在");
    const l = db.listings.find((x) => x.id === o.listingId);
    if (!l || l.ownerId !== u.id) throw new Error("无权限发货");
    if (o.status !== "待发货") throw new Error("订单不在待发货状态");
    const info = str(a.info, 2, 300, "上号信息");
    o.status = "已发货"; o.deliverInfo = info;
    addMessage(o.userId, u.username, "订单", `订单 ${o.orderNo} 已发货。上号信息：${info}`, o.listingId);
    return ok("发货成功，买家已收到上号信息");
  },
  confirmReceipt(a) {
    const u = requireUser(a.token);
    const o = db.orders.find((x) => x.id === a.orderId && x.userId === u.id);
    if (!o) throw new Error("订单不存在");
    if (o.status !== "已发货") throw new Error("只有已发货订单可确认");
    o.status = "待评价";
    return ok("已确认，评价后订单完成且押金秒退");
  },
  reviewOrder(a) {
    const u = requireUser(a.token);
    const o = db.orders.find((x) => x.id === a.orderId && x.userId === u.id);
    if (!o) throw new Error("订单不存在");
    if (o.status !== "待评价") throw new Error("只有待评价订单可评价");
    o.status = "已完成"; o.review = str(a.review, 1, 200, "评价");
    const l = db.listings.find((x) => x.id === o.listingId);
    if (l) l.status = "on";
    if (o.deposit > 0) {
      u.balance = round2(u.balance + o.deposit);
      db.walletTx.push({ id: db.nextId.walletTx++, userId: u.id, type: "押金退回", amount: o.deposit, note: o.title, balanceAfter: u.balance, createdAt: now() });
    }
    return ok(`评价成功，订单已完成，押金 ¥${o.deposit.toFixed(2)} 已秒退回钱包`);
  },
  refundOrder(a) {
    const u = requireUser(a.token);
    const o = db.orders.find((x) => x.id === a.orderId && x.userId === u.id);
    if (!o) throw new Error("订单不存在");
    if (!["待发货", "已发货"].includes(o.status)) throw new Error("当前状态不可申请售后");
    o.status = "售后退款";
    db.applications.push({ id: db.nextId.applications++, userId: u.id, kind: "售后退款", payload: `订单${o.orderNo}：${str(a.reason, 2, 200, "退款原因")}`, status: "已提交，待审核", createdAt: now() });
    addMessage(u.id, "在线客服", "客服", `您的订单 ${o.orderNo} 售后退款申请已提交，客服审核后处理。`);
    return ok("售后退款申请已提交");
  },
  bargain(a) {
    const u = requireUser(a.token);
    if (!u.realname) throw new Error("请先完成实名认证");
    const l = db.listings.find((x) => x.id === a.listingId);
    if (!l) throw new Error("商品不存在");
    const offer = num(a.offer, 1, "出价");
    const note = String(a.note || "").slice(0, 200);
    db.bargains.push({ id: db.nextId.bargains++, userId: u.id, listingId: l.id, offer, note, status: "待号主回复", createdAt: now() });
    addMessage(u.id, l.ownerName || "号主", "议价", `您对「${l.title}」出价 ¥${offer.toFixed(2)}（现价 ¥${l.price.toFixed(2)}）${note ? "，留言：" + note : ""}，等待号主回复。`, l.id);
    return ok("议价已发送，可在消息中心查看记录");
  },
  confirmOnline(a) {
    const u = requireUser(a.token);
    const l = db.listings.find((x) => x.id === a.listingId);
    if (!l) throw new Error("商品不存在");
    l.online = 1;
    addMessage(u.id, l.ownerName || "号主", "咨询", `号主「${l.ownerName}」已确认在线（${l.onlineTime}），可立即租赁「${l.title}」。`, l.id);
    return ok("号主已确认在线，可以立即租赁");
  },
  sendMessage(a) {
    const u = requireUser(a.token);
    const peer = str(a.peer, 1, 40, "接收方");
    const content = str(a.content, 1, 500, "消息内容");
    addMessage(u.id, peer, String(a.kind || "咨询").slice(0, 10), `我：${content}`, a.listingId ?? null);
    if (peer === "在线客服") {
      addMessage(u.id, "在线客服", "客服", "客服：您好，已收到您的问题。租号流程：选号→下单支付（租金+押金）→号主发上号方式→订单结束押金秒退。如需人工处理，请留下订单号，我们会尽快跟进。");
    }
    return ok("已发送");
  },
  myMessages(a) {
    const u = requireUser(a.token);
    return {
      messages: db.messages.filter((m) => m.userId === u.id).sort(byNew).slice(0, 200)
        .map((m) => ({ id: m.id, peer: m.peer, kind: m.kind, content: m.content, listingId: m.listingId, createdAt: m.createdAt })),
      bargains: db.bargains.filter((b) => b.userId === u.id).sort(byNew)
        .map((b) => ({ id: b.id, listingId: b.listingId, offer: b.offer, note: b.note, status: b.status, createdAt: b.createdAt })),
    };
  },
  wallet(a) {
    const u = requireUser(a.token);
    return { tx: db.walletTx.filter((t) => t.userId === u.id).sort(byNew).slice(0, 200)
      .map((t) => ({ id: t.id, type: t.type, amount: t.amount, note: t.note, createdAt: t.createdAt, balanceAfter: t.balanceAfter })) };
  },
  recharge(a) {
    const u = requireUser(a.token);
    const amount = num(a.amount, 1, "充值金额");
    if (amount > 100000) throw new Error("充值金额不正确");
    u.balance = round2(u.balance + amount);
    db.walletTx.push({ id: db.nextId.walletTx++, userId: u.id, type: "演示充值", amount, note: "站内演示充值，未接真实支付", balanceAfter: u.balance, createdAt: now() });
    return { balance: u.balance, message: `演示充值 ¥${amount.toFixed(2)} 成功（站内记录，未接真实支付）` };
  },
  apply(a) {
    const u = a.token ? authUser(a.token) : null;
    const kind = str(a.kind, 1, 30, "申请类型");
    const payload = str(a.payload, 2, 2000, "申请内容");
    db.applications.push({ id: db.nextId.applications++, userId: u ? u.id : null, kind, payload, status: "已提交，待审核", createdAt: now() });
    if (u) addMessage(u.id, "系统通知", "系统", `您的「${kind}」申请已提交，状态：已提交，待审核。可在个人中心查看申请记录。`);
    return ok("提交成功，已保存申请记录");
  },
  myApplications(a) {
    const u = requireUser(a.token);
    return { applications: db.applications.filter((x) => x.userId === u.id).sort(byNew)
      .map((x) => ({ id: x.id, kind: x.kind, payload: x.payload, status: x.status, createdAt: x.createdAt })) };
  },
  realname(a) {
    const u = requireUser(a.token);
    u.realname = str(a.name, 2, 20, "姓名");
    u.idcard = str(a.idcard, 15, 18, "身份证号");
    return ok("实名认证已提交保存");
  },
  openVip(a) {
    const u = requireUser(a.token);
    const price = { VIP1: 99, VIP2: 299, VIP3: 699, VIP4: 1299, VIP5: 2499 }[a.level];
    if (!price) throw new Error("VIP等级不正确");
    if (u.balance < price) throw new Error(`余额不足，开通${a.level}需 ¥${price}，请先到钱包演示充值`);
    u.vipLevel = a.level;
    u.balance = round2(u.balance - price);
    db.walletTx.push({ id: db.nextId.walletTx++, userId: u.id, type: "开通VIP", amount: -price, note: a.level, balanceAfter: u.balance, createdAt: now() });
    db.applications.push({ id: db.nextId.applications++, userId: u.id, kind: "VIP开通", payload: `${a.level} ¥${price}`, status: "已开通", createdAt: now() });
    return ok(`${a.level} 开通成功`);
  },
  updateProfile(a) {
    const u = requireUser(a.token);
    const phone = String(a.phone || "").trim();
    if (phone && phone !== u.phone) {
      if (!/^1\d{10}$/.test(phone)) throw new Error("手机号格式不正确");
      if (db.users.some((x) => x.phone === phone && x.id !== u.id)) throw new Error("手机号已被注册");
    }
    u.nickname = String(a.nickname || "").slice(0, 20);
    u.signature = String(a.signature || "").slice(0, 60);
    if (phone) u.phone = phone;
    u.wechat = String(a.wechat || "").slice(0, 40);
    u.alipay = String(a.alipay || "").slice(0, 40);
    return ok("资料保存成功");
  },
  setPayPassword(a) {
    const u = requireUser(a.token);
    u.payPasswordHash = hashPw(str(a.payPassword, 6, 20, "支付密码"), u.salt);
    return ok("支付密码已保存");
  },
  withdraw(a) {
    const u = requireUser(a.token);
    const amount = num(a.amount, 10, "提现金额");
    if (!["支付宝", "微信", "银行卡"].includes(a.method)) throw new Error("提现方式不正确");
    const account = str(a.account, 2, 60, "到账账号");
    const realname = str(a.realname, 2, 20, "真实姓名");
    if (u.balance < amount) throw new Error("可用余额不足");
    u.balance = round2(u.balance - amount);
    u.frozen = round2(u.frozen + amount);
    u.totalWithdrawn = round2(u.totalWithdrawn + amount);
    db.walletTx.push({ id: db.nextId.walletTx++, userId: u.id, type: "提现", amount: -amount, note: `${a.method} ${account}`, balanceAfter: u.balance, createdAt: now() });
    db.applications.push({ id: db.nextId.applications++, userId: u.id, kind: "提现申请", payload: `金额：${amount}；方式：${a.method}；到账账号：${account}；真实姓名：${realname}；备注：${a.note || "无"}`, status: "审核中", createdAt: now() });
    return ok("提现申请已提交，金额已转入冻结，审核后到账");
  },
  openShareholder(a) {
    const u = requireUser(a.token);
    u.shareholderOpen = 1;
    db.applications.push({ id: db.nextId.applications++, userId: u.id, kind: "云股东开通", payload: `用户${u.username}开通云股东`, status: "已开通", createdAt: now() });
    return ok("云股东已开通，邀请链接已生成");
  },
  editListing(a) {
    const u = requireUser(a.token);
    const l = db.listings.find((x) => x.id === a.id && x.ownerId === u.id);
    if (!l) throw new Error("商品不存在或无权限");
    l.title = str(a.title, 2, 60, "标题");
    l.price = num(a.price, 1, "价格");
    return ok("编辑保存成功");
  },
  adminData(a) {
    requireAdmin(a.token);
    const users = [...db.users].sort(byNew).slice(0, 500);
    const msgs = [...db.messages].sort(byNew).slice(0, 500);
    const orders = [...db.orders].sort(byNew).slice(0, 500);
    const listings = [...db.listings].sort(byNew).slice(0, 500);
    const userName = new Map(users.map((u) => [u.id, u.username]));
    const listingTitle = new Map(listings.map((l) => [l.id, l.title]));
    const fromUser = (content) => String(content).startsWith("我：");
    return {
      counts: {
        users: users.length, orders: orders.length,
        listingsOn: listings.filter((l) => l.status === "on").length, listingsTotal: listings.length,
        messages: msgs.length, userMessages: msgs.filter((m) => fromUser(m.content)).length,
      },
      users: users.map((u) => ({ id: u.id, username: u.username, phone: u.phone, balance: u.balance, shareholderBalance: u.shareholderBalance, vipLevel: u.vipLevel, realnameStatus: u.realname ? "已实名" : "未实名", createdAt: u.createdAt })),
      messages: msgs.map((m) => ({ id: m.id, userId: m.userId, username: userName.get(m.userId) || `用户${m.userId}`, peer: m.peer, kind: m.kind, content: m.content, listingId: m.listingId ?? null, listingTitle: m.listingId ? (listingTitle.get(m.listingId) || "") : "", fromUser: fromUser(m.content), createdAt: m.createdAt })),
      orders: orders.map((o) => ({ id: o.id, orderNo: o.orderNo, username: userName.get(o.userId) || `用户${o.userId}`, title: o.title, amount: o.amount, deposit: o.deposit, status: o.status, sellerName: o.sellerName, createdAt: o.createdAt })),
      listings: listings.map((l) => ({ id: l.id, title: l.title, code: l.code, ownerName: l.ownerName, zone: l.zone, price: l.price, deposit: l.deposit, status: l.status, createdAt: l.createdAt })),
    };
  },
  adminReply(a) {
    requireAdmin(a.token);
    const u = db.users.find((x) => x.id === a.userId);
    if (!u) throw new Error("用户不存在");
    const content = str(a.content, 1, 500, "回复内容");
    addMessage(u.id, "在线客服", "客服", `客服：${content}`, a.listingId ?? null);
    return ok(`已回复用户「${u.username}」，对方在消息中心可看到`);
  },
};
  return actions;
}
