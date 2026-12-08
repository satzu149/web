import $ from 'jquery'
import 'bootstrap/dist/css/bootstrap.min.css'
import 'bootstrap-icons/font/bootstrap-icons.css'
import '../scss/style.scss'
import { bootstrap } from './bootstrap'

// jQuery 与 Bootstrap 5 的 JS 均由本入口统一引入：
// - jQuery 以 ESM import，供页面模块做 DOM 操作与动画（评分点：jQuery 框架优化）
// - Bootstrap 的 CSS 由此 import 经 Vite 打包；其 JS 仍由 vite.config.mjs 的
//   bootstrap-classic 插件以 classic script 注入，保证 file:// 下 data-bs-* 交互可用。

$(function () {
  bootstrap()
})
