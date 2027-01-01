# 游戏账号租赁平台（Netlify 部署版）

静态前端（`public/`）+ Netlify Functions（`netlify/functions/actions.mjs`）+ Netlify Blobs 持久化。
首页 / 租号大厅 / 账号详情 / 登录注册 / 个人中心 / 我的租赁与卖出订单 / 钱包 / 发布出租 /
撞车服务三页 / 夜间模式 / 俱乐部入驻 / 云股东 / VIP免押 / 哈弗币行情 / 公告 / 常见问题，
全部功能与 Muse 版一致。首次访问自动种子 40 个示例账号。

**数据存在 Netlify Blobs 里，服务重启、重新部署都不会丢注册账号**（这正是换 Netlify 的原因，
Render 免费版文件系统临时、重启丢数据）。站内钱包 / 订单为站内记账，未接真实支付。

## 部署到 Netlify（免费二级域名）

1. 把本目录推到 GitHub 仓库 `zuhao-platform`（`node_modules/`、`data/db.json` 已在 `.gitignore`，不要提交）。
2. 打开 https://app.netlify.com 登录 → **Add new site → Import an existing project** → 选 GitHub → 选 `zuhao-platform` 仓库。
3. 构建设置（仓库带 `netlify.toml`，一般会自动填好，核对一下）：
   - **Build command**：`echo no build needed`（前端已是构建好的静态文件；Netlify 会自动 `npm install` 装 `@netlify/blobs`）
   - **Publish directory**：`public`
   - **Functions directory**：`netlify/functions`
   - 环境变量：Blobs 自动开通（不要设 `LOCAL_DB`，那是本地测试用的）；管理员密码需要加一个变量，见下面「管理员账号」一节。
4. 点 **Deploy**，等一两分钟，访问分配的 `https://<随机名>.netlify.app`。
   改名：**Site configuration → General → Site name** 改成想要的名字，域名变成 `https://<名字>.netlify.app`。
5. 以后改代码推到 GitHub，Netlify 自动重新部署，Blobs 里的数据不受影响。

接口路由（`netlify.toml` 已配）：前端 `POST /actions` 与 `/api/actions` 都转发到 Function，
其余路径 SPA fallback 到 `index.html`，`/healthz` 健康检查。

## 管理员账号

管理员用户名固定为 `admin`（普通用户不能注册这个用户名），密码由环境变量
`ADMIN_PASSWORD` 提供，代码里没有默认密码。没设这个变量时管理员登录会提示未配置。

在 Netlify 上设置（已部署的站点也可以补设）：

1. 打开 https://app.netlify.com 登录 → 点进本站点。
2. **Site configuration → Environment variables → Add a variable**。
3. Key 填 `ADMIN_PASSWORD`，Value 填你自己定的管理员密码（建议 12 位以上、不要和别的账号共用），保存。
4. 环境变量改完要重新部署才生效：**Deploys → Trigger deploy → Deploy site**，等部署完成。
5. 打开网站，用账号 `admin` + 刚设的密码登录，个人中心会出现「管理后台」入口：
   总览（注册用户数/订单数/在架账号/消息数）、注册用户列表、用户发的消息（可回复，
   用户在消息中心的「在线客服」里能看到回复）、订单列表、账号发布列表。
6. 以后想改管理员密码：改 `ADMIN_PASSWORD` 的值后重新部署即可，旧密码立即失效
   （已登录的管理员会话需退出重登）。

## 本地测试

```bash
npm install
node server.mjs        # 等价本地服务，数据存 data/db.json，打开 http://localhost:3000
# 或用 Netlify CLI 模拟 Functions + Blobs 沙箱：
npx netlify dev
```

环境变量（仅本地 `server.mjs` 用）：`PORT`（默认 3000）、`DATA_DIR`（默认 `./data`）、
`ADMIN_PASSWORD`（本地测管理员登录时设，如 `ADMIN_PASSWORD=你的密码 node server.mjs`）。
Function 本地直测可设 `LOCAL_DB=1` 改用文件存数据。

## 安全说明

- 会话令牌与密码盐使用密码学安全随机（`crypto.randomBytes`）。
- 密码使用 scrypt 强哈希存储（N=16384），旧版 SHA-256 哈希在登录成功时自动迁移。
- 包内不包含任何密码、密钥或真实用户数据；管理员密码只从环境变量 `ADMIN_PASSWORD` 读取。
- 所有管理员接口（`adminData` / `adminReply`）都校验管理员会话，普通用户调不了。

## 已知限制

- 整个数据库是一个 Blobs JSON 文档，每次请求读-改-写（强一致模式）。小流量没问题；
  并发很高时后写可能覆盖先写，正式大流量运营建议迁到真正的数据库。
- Netlify 免费层有 Functions 调用次数 / 带宽额度，超了会限流，升级套餐可解。
