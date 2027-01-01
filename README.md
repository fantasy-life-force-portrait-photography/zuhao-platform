# 游戏账号租赁平台（独立部署版）

零依赖 Node 服务：首页 / 租号大厅 / 账号详情 / 登录注册 / 个人中心 / 我的租赁与卖出订单 /
钱包 / 发布出租 / 撞车服务三页（出售AW / 购买AW / 加入我们）/ 夜间模式 / 俱乐部入驻 /
云股东 / VIP免押 / 哈弗币行情 / 公告 / 常见问题，全部功能与 Muse 版一致。
首次启动自动预置 40 个示例账号。

## 本地运行

```bash
node server.js
# 或
npm start
```

打开 http://localhost:3000

## 环境变量

| 变量 | 说明 | 默认 |
| --- | --- | --- |
| `PORT` | 监听端口（Render 会自动注入，不要手动改） | `3000` |
| `HOST` | 监听地址 | `0.0.0.0` |
| `DATA_DIR` | 数据目录（`db.json` 所在处） | `./data` |

不需要任何密钥或密码环境变量。

## 部署到 Render（免费二级域名）

1. 把本目录推到一个 GitHub 仓库（`data/db.json` 已在 `.gitignore` 里，不要提交）。
2. 打开 https://render.com 登录 → **New +** → **Web Service** → 连接该仓库。
3. 配置：
   - **Runtime**：Node
   - **Build Command**：`echo no build needed`（零依赖，无需构建；留空也可以）
   - **Start Command**：`node server.js`
   - **Instance Type**：Free
   - 环境变量：无需添加（`PORT` 由 Render 自动注入）。
4. 点 **Create Web Service**，等部署完成，访问分配的 `https://<名字>.onrender.com` 二级域名即可。
   仓库里已带 `render.yaml`，也可以用 **New + → Blueprint** 一键导入。

以后改代码：推到 GitHub，Render 会自动重新部署。

## 数据与免费层限制（重要）

- 数据保存在本地文件 `data/db.json`（用户、订单、钱包、发布、消息等）。
- **Render 免费层文件系统是临时的**：服务休眠（约 15 分钟无访问）后下次访问需约 1 分钟唤醒；
  每次重启 / 重新部署，`db.json` 会丢失，注册账号、订单、余额等数据清零，
  只剩 40 个示例账号种子。正式运营请升级付费实例并挂 Persistent Disk，
  把 `DATA_DIR` 指向挂载目录，或改接外部数据库。
- 站内钱包 / 订单为站内记账，未接真实支付通道。

## 安全说明

- 会话令牌与密码盐使用密码学安全随机（`crypto.randomBytes`）。
- 密码使用 scrypt 强哈希存储（N=16384），旧版 SHA-256 哈希在登录成功时自动迁移。
- 包内不包含任何密码、密钥或真实用户数据。
