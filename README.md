# 旅途推荐

**基于用户偏好的旅游路线智能推荐系统** —— Web 开发技术期末考查作品。  
工程骨架由 `xq-template` 生成，在原生 HTML 原型上逐步实现为可完整演示的 Web 应用。

## 项目简介

系统面向年轻游客：用户先注册账号，再通过问卷表达自己的出游偏好（自然风光、人文历史、美食购物、拍照打卡等）、想玩的玩法（Citywalk、日落机位、咖啡探店、夜市扫街、看展、音乐现场等）、天数、预算与节奏；系统在地图上定位或搜索城市，结合该城市的真实景点数据，一次生成 **深度 / 省心 / 省钱** 三条可直接照着走的路线，并给出可解释的匹配度。

页面采用**手机系统小组件风格的独立卡片布局**：24px 圆角、24px 网格间距、极淡阴影，皇家蓝 + 剑饰金 + 甲胄银的克制配色；交互动画只做颜色与透明度过渡，支持 `prefers-reduced-motion`。

## 核心功能

| 模块 | 说明 |
| --- | --- |
| 账号 | 注册 / 登录 / 退出；**画像、路线、收藏按用户 id 分桶保存**，未登录时个人数据一律为 0 |
| 城市定位与搜索 | 浏览器定位 + 高德逆地理编码，拒绝授权时降级 IP 定位；搜索框用行政区划联想，切换城市后景点与玩法同步更新 |
| 景点数据 | 内置广州（40 条）、深圳 / 成都 / 北京 / 上海（各 15 条）真实景点；其它城市用高德 POI 实时拉取兜底 |
| 偏好问卷 | 正则校验、标签权重、玩法多选；再次进入会带出上次画像，提交为原位更新，不会重复累加 |
| 智能推荐 | 一次生成三条策略路线，支持按天切换的行程地图与全屏查看 |
| 收藏与管理 | 收藏路线、后台景点 / 模板 / 偏好统计与 XML 数据备份 |
| 持久化 | `data/store.xml` 为唯一事实来源，跨端口、跨浏览器、清缓存都不丢数据 |

## 技术栈与实现要点

- **Vite 8 + 原生 HTML + TypeScript + SCSS + Bootstrap 5 + jQuery**（未使用 Vue/React 等框架）。
- 高德地图 JS API 2.0：`DistrictSearch / Geocoder / CitySearch / PlaceSearch` 插件，景点坐标采用 GCJ-02。
- 推荐算法：标签权重 × 偏好 + 玩法命中 + 热度 + 年轻向 − 距离 − 门票；匹配度 = 偏好覆盖 35% + 玩法覆盖 25% + 单点密度 40%；三条路线顺序生成并互相避让。
- 图表为原生 SVG 自绘，不引入图表库；动画只用 CSS transition，无动画库、无 `transform` 位移。
- 密码仅做演示级哈希存本地，不上传服务器；`.env.local`（高德密钥）与 `data/*.xml`（个人数据）均不入库。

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

画像、路线、收藏在 XML 中带 `owner="<用户 id>"` 属性，按账号归档：不同账号互不可见，未登录时全部为 0。  
景点与模板是公共内容，随当前城市切换。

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
src/pages/home/index.html      # 首页：城市搜索 + 数据卡 + 城市地图 + 画像/玩法面板
src/pages/questionnaire/       # 偏好问卷（标签 + 玩法 + 节奏，支持回填更新）
src/pages/spots/               # 景点与玩法浏览（按城市筛选 + 高德地图）
src/pages/routes/              # 三条策略路线生成与按天切换的行程地图
src/pages/favorites/           # 收藏路线（按账号隔离，详情含地图）
src/pages/admin/               # 管理后台（景点 / 模板 / 偏好统计 / 数据备份）
src/partials/header.html       # 左侧导航卡片 + 右上角账号卡片
src/partials/footer.html       # 公共底部（仅收尾标签）
src/ts/main.ts                 # 入口脚本：先 hydrate() 再 bootstrap()
src/ts/storage.ts              # 读写封装，画像/路线/收藏按 userId 分桶
src/ts/xmlStore.ts             # XML 序列化、按 owner 归档、/api/store 同步
src/ts/city.ts                 # 定位 / 城市搜索 / 非内置城市 POI 兜底
src/ts/cities.ts               # 内置城市元信息与五城景点库
src/ts/recommend.ts            # 三条策略路线推荐与匹配度计算
src/ts/routeMapPanel.ts        # 路线地图「按天切换」公共组件
src/scss/style.scss            # 站点样式（小组件卡片、Saber 主题、Bootstrap 变量覆盖）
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
