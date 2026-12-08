# demo

基于 **Vite 8 + xq 插件**的 HTML 产品原型工程（由 `xq-template` 生成）。

所有源码统一放在 `src/` 下；`npm run build` 的构建产物输出到 `src` 同级的 `html/` 目录。

## 快速开始

在F:\web\demo>路径下

```bash
npm install
npm run dev      # 开发服务器，编辑 src/ 下的 HTML（页面位于 src/pages/...）
npm run build    # 构建所有页面到 html/
npm run pdf      # 合并 html/ 下所有页面，导出 prototype.pdf
```

开发服务器默认在 <http://localhost:5173/>，打开即是**登录 / 注册页**；注册一个账号后会自动跳到首页。

### 配置高德地图（可选，但地图功能需要）

地图 key 通过环境变量注入，`.env.local` 已被 `.gitignore` 忽略，不会进仓库：

```bash
cp .env.example .env.local
```

然后在 `.env.local` 里填入自己的高德「Web端(JS API)」凭据：

```
VITE_AMAP_KEY=你的Key
VITE_AMAP_SECURITY_CODE=你的安全密钥
```

申请步骤见 `.env.example` 里的注释。**改完必须重启 `npm run dev`**（Vite 只在启动时读取环境变量）。  
未配置时景点页与路线页会显示「地图未配置」的降级提示，其余功能不受影响。

> 首次使用 `npm run pdf` 前需安装一次浏览器内核：
>
> ```bash
> npx playwright install chromium
> ```

### 数据说明（XML 文件持久化）

账号、画像、景点、路线、收藏会同时写入两处：

| 存储位置               | 作用                                                                               |
| ------------------ | -------------------------------------------------------------------------------- |
| `data/store.xml`   | **唯一事实来源**。由 Vite 插件提供的 `/api/store` 接口读写，`npm run dev` / `npm run preview` 期间生效 |
| 浏览器 `localStorage` | 运行时缓存，保证页面读取是同步的；每次修改会防抖回写到 XML                                                  |

因此**换端口（5173→5174）、换浏览器、清缓存都不会丢数据**——启动时会先拉取 `data/store.xml` 回填。  
`data/*.xml` 已加入 `.gitignore`，个人账号数据不会进公开仓库。

管理后台 →「数据备份」页签可以：

- 查看当前持久化状态与各类数据条数；
- 「立即保存到文件」强制落盘；
- 「导出 XML」下载备份、「从 XML 导入」还原（在无服务端的静态环境下也能用）。

> 用 `file://` 直接打开构建产物、或部署到纯静态主机时没有 `/api/store` 接口，  
> 系统会自动降级为纯 localStorage，此时请用后台的导出/导入功能备份数据。

## 命令一览

| 命令                              | 说明                                                   |
| ------------------------------- | ---------------------------------------------------- |
| `npm run dev`                   | 启动 Vite 开发服务器                                        |
| `npm run build`                 | 构建全部 HTML 页面到 `html/`                                |
| `npm run typecheck`             | TypeScript 类型检查（无输出即通过）                              |
| `npm run banner` / `build:full` | 构建并生成版权信息头（xq-banner）                                |
| `npm run preview`               | 预览构建产物                                               |
| `npm run pdf`                   | 按 `vite.config.mjs` 入口注册顺序把所有页面合并导出为 `prototype.pdf` |

## 目录结构

```
src/index.html                 # 站点入口：登录 / 注册合一页
src/pages/home/index.html      # 首页：我的画像 + 热门玩法入口
src/pages/questionnaire/       # 偏好问卷（标签 + 玩法 + 节奏）
src/pages/spots/               # 景点与玩法浏览（含高德地图）
src/pages/routes/              # 三条策略路线生成与行程地图
src/pages/favorites/           # 收藏路线
src/pages/admin/               # 管理后台（景点 / 模板 / 偏好统计）
src/partials/header.html       # 公共头部与左侧导航
src/partials/footer.html       # 公共底部（仅收尾标签）
src/ts/main.ts                 # 入口脚本（import bootstrap / bootstrap-icons 的 CSS、xq-util、样式）
src/scss/style.scss            # 站点样式（Bootstrap 变量扩展、主题色）
public/bootstrap/              # 构建期由 bootstrap-classic 插件拷入的 vendor JS（已 gitignore）
export-pdf.mjs                 # Playwright 合并导出 PDF
vite.config.mjs                # xq 插件接线 + Bootstrap JS 注入 + file:// 兼容处理
tsconfig.json                  # TypeScript 配置（src 下为 TS 入口）
```

> 页面内用 `<xq-include file="/partials/header.html">` 复用公共片段：  
> 路径以 `/` 开头时相对源码根 `src/`，即 `src/partials/header.html`。

## 新增页面

1. 在 `src/pages/` 下新建子目录与 `index.html`；
2. 在 `vite.config.mjs` 的 `rollupOptions.input` 增加一条入口：
   ```js
   order: resolve(__dirname, 'src/pages/order/index.html'),
   ```
   `vite-plugin-xq-multi-input` 会自动纳入构建；
3. 用 `<xq-include file="/partials/header.html"></xq-include>` 复用公共片段。
