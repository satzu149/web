# demo

基于 **Vite 8 + xq 插件**的 HTML 产品原型工程（由 `xq-template` 生成）。

所有源码统一放在 `src/` 下；`npm run build` 的构建产物输出到 `src` 同级的 `html/` 目录。

## 快速开始

```bash
npm install
npm run dev      # 开发服务器，编辑 src/ 下的 HTML（页面位于 src/pages/...）
npm run build    # 构建所有页面到 html/
npm run pdf      # 合并 html/ 下所有页面，导出 prototype.pdf
```

> 首次使用 `npm run pdf` 前需安装一次浏览器内核：
> ```bash
> npx playwright install chromium
> ```

## 命令一览

| 命令 | 说明 |
| --- | --- |
| `npm run dev` | 启动 Vite 开发服务器 |
| `npm run build` | 构建全部 HTML 页面到 `html/` |
| `npm run banner` / `build:full` | 构建并生成版权信息头（xq-banner） |
| `npm run preview` | 预览构建产物 |
| `npm run pdf` | 按 `vite.config.mjs` 入口注册顺序把所有页面合并导出为 `prototype.pdf` |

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
