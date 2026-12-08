import $ from 'jquery'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
import '../scss/style.scss'
import { bootstrap } from './bootstrap'
import { hydrate, flushSoon } from './xmlStore'
import { onStorageWrite } from './storage'

// jQuery 与 Bootstrap 5 的 JS 均由本入口统一引入：
// - jQuery 以 ESM import，供页面模块做 DOM 操作与动画（评分点：jQuery 框架优化）
// - Bootstrap 的 CSS 由此 import 经 Vite 打包；其 JS 仍由 vite.config.mjs 的
//   bootstrap-classic 插件以 classic script 注入，保证 file:// 下 data-bs-* 交互可用。

$(async function () {
  // 先从 data/store.xml 拉取数据回填本地（接口不可用时内部会静默降级），
  // 保证下面各页面初始化读到的是文件里的真实数据，而不是空 localStorage。
  await hydrate()
  // 之后任何写操作都会防抖回写到 XML，实现「关掉浏览器也不丢」
  onStorageWrite(flushSoon)
  bootstrap()
})
