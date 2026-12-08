import { defineConfig } from 'vite'
import { resolve, relative, sep, dirname, basename } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { mkdirSync, copyFileSync, existsSync, readFileSync, writeFileSync, readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import ts from 'typescript'
import xqInclude from 'vite-plugin-xq-include'
import xqMultiInput from 'vite-plugin-xq-multi-input'

const __dirname = fileURLToPath(new URL('.', import.meta.url))
const require = createRequire(import.meta.url)

// Bootstrap 的 JS 走 classic <script>，不在 main.ts 里 ESM import：
// type="module" 脚本在 file://（origin 为 null）下会被 Chromium 按 CORS 拦掉不执行，
// classic script 则不受限制，这样双击 html/ 产物时 data-bs-* 交互仍然可用。
// 文件拷进 publicDir，dev 由 Vite 直接按根路径提供，build 由 Vite 原样拷到产物根。
const VENDOR_SUBPATH = 'bootstrap/dist/js/bootstrap.bundle.min.js'
const VENDOR_DEST = 'bootstrap/bootstrap.bundle.min.js'

function bootstrapClassic() {
  let cfg
  const copyVendor = () => {
    const src = require.resolve(VENDOR_SUBPATH)
    const dest = resolve(cfg.publicDir, VENDOR_DEST)
    mkdirSync(dirname(dest), { recursive: true })
    copyFileSync(src, dest)
  }
  return {
    name: 'bootstrap-classic',
    configResolved(resolved) {
      cfg = resolved
    },
    buildStart: copyVendor,
    configureServer: copyVendor,
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        // dev 走站点根路径；build 产物要按页面所在层级回到产物根，才能兼容 file://
        let src
        if (cfg.command !== 'build') {
          src = '/' + VENDOR_DEST
        } else {
          const rel = ctx?.filename ? relative(cfg.root, dirname(ctx.filename)) : ''
          const depth = rel ? rel.split(sep).length : 0
          src = (depth ? '../'.repeat(depth) : './') + VENDOR_DEST
        }
        return {
          html,
          tags: [{ tag: 'script', attrs: { defer: '', src }, injectTo: 'bodyClose' }],
        }
      },
    },
  }
}

// 课件翻页引擎：把 src/ts/deck.ts 用 typescript 转译为无模块语法的 IIFE，
// 输出 public/deck/deck.js，再以 classic <script defer> 注入 pages/ppt 页面。
// 原因与 bootstrap-classic 相同：type="module" 在 file:// 下不执行，
// 而课件的翻页 / 进度条 / 测验交互必须双击产物即可用。
// deck.ts 不存在（非课件工程）时插件整体失效，对原型工程零影响。
const DECK_SRC = 'ts/deck.ts'
const DECK_DEST = 'deck/deck.js'
const HLJS_DEST = 'deck/highlight.min.js'

function deckClassic() {
  let cfg
  let hasHljs = false
  // highlight.js 浏览器 bundle（依赖 @highlightjs/cdn-assets）：随 deck.js 一起拷贝，
  // 并在 deck.js 之前注入（defer 顺序执行，deck.ts 调 window.hljs 时已就绪）。
  // 依赖缺失时静默跳过，代码块降级为无高亮的 pre。
  const copyHljs = () => {
    try {
      const src = require.resolve('@highlightjs/cdn-assets/highlight.min.js')
      const dest = resolve(cfg.publicDir, HLJS_DEST)
      mkdirSync(dirname(dest), { recursive: true })
      copyFileSync(src, dest)
      hasHljs = true
    } catch {
      hasHljs = false
    }
  }
  const emit = () => {
    const srcFile = resolve(cfg.root, DECK_SRC)
    if (!existsSync(srcFile)) return
    const code = readFileSync(srcFile, 'utf8')
    const out = ts.transpileModule(code, {
      fileName: 'deck.ts',
      compilerOptions: {
        target: ts.ScriptTarget.ES2020,
        module: ts.ModuleKind.None,
        alwaysStrict: true,
      },
    })
    const dest = resolve(cfg.publicDir, DECK_DEST)
    mkdirSync(dirname(dest), { recursive: true })
    writeFileSync(dest, out.outputText)
    copyHljs()
  }
  const isDeckPage = (filename) => /[\\/]pages[\\/]ppt([\\/]|$)/.test(filename || '')
  return {
    name: 'deck-classic',
    configResolved(resolved) {
      cfg = resolved
    },
    buildStart: emit,
    configureServer(server) {
      emit()
      // dev 下编辑 deck.ts 即时重编译（classic script 无 HMR，刷新页面生效）
      server.watcher.on('change', (file) => {
        if (file.replace(/\\/g, '/').endsWith('/' + DECK_SRC)) emit()
      })
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        if (!isDeckPage(ctx?.filename)) return html
        const relSrc = (dest) => {
          if (cfg.command !== 'build') return '/' + dest
          const rel = ctx?.filename ? relative(cfg.root, dirname(ctx.filename)) : ''
          const depth = rel ? rel.split(sep).length : 0
          return (depth ? '../'.repeat(depth) : './') + dest
        }
        const tags = []
        if (hasHljs) {
          tags.push({ tag: 'script', attrs: { defer: '', src: relSrc(HLJS_DEST) }, injectTo: 'bodyClose' })
        }
        // 章节清单：存在多个 deck 页时注入内联 classic script（先于 defer 的 deck.js 执行），
        // deck.ts 据此在导航条渲染「上一章 / 下一章」；href 为页面间相对路径，file:// 可用。
        const chapterFiles = Object.values(pptInputs())
        if (chapterFiles.length > 1 && ctx?.filename) {
          const cur = resolve(ctx.filename)
          const idx = chapterFiles.findIndex((f) => resolve(f) === cur)
          const list = chapterFiles.map((f) => {
            let title = basename(f, '.html')
            try {
              const h = readFileSync(f, 'utf8')
              title =
                (/<xq-include[^>]*\btitle="([^"]*)"/.exec(h) || [])[1] ||
                (/<title[^>]*>([^<]*)</i.exec(h) || [])[1] ||
                title
            } catch { /* 读不到就用文件名 */ }
            let href = relative(dirname(cur), resolve(f)).replace(/\\/g, '/')
            if (!href.startsWith('.')) href = './' + href
            return { title: title.trim(), href }
          })
          const js =
            'window.__DECK_CHAPTERS__=' +
            JSON.stringify(list).replace(/</g, '\\u003c') +
            ';window.__DECK_INDEX__=' + idx + ';'
          tags.push({ tag: 'script', attrs: {}, children: js, injectTo: 'bodyClose' })
        }
        tags.push({ tag: 'script', attrs: { defer: '', src: relSrc(DECK_DEST) }, injectTo: 'bodyClose' })
        return { html, tags }
      },
    },
  }
}

// 课件入口：递归扫描 src/pages/ppt/**/*.html，每个文件注册一个入口
// （ppt-<课时名>，目录下的 index.html 以目录名计）。
// xq-multi-input 只补录同目录的其它 .html，不会递归子目录，课时 deck 必须在这里注册。
// 注册顺序按目录名排序（`NN-标题` 的零填充编号即授课顺序），决定 PDF 导出的章节顺序。
// src/pages/ppt 不存在（非课件工程）时返回空对象，对原型工程零影响。
function pptInputs() {
  const base = resolve(__dirname, 'src/pages/ppt')
  if (!existsSync(base)) return {}
  const inputs = {}
  const walk = (dir) => {
    const entries = readdirSync(dir, { withFileTypes: true })
      .sort((a, b) => a.name.localeCompare(b.name))
    for (const e of entries) {
      const full = resolve(dir, e.name)
      if (e.isDirectory()) walk(full)
      else if (e.name.endsWith('.html')) {
        const name = relative(base, full)
          .split(sep)
          .join('/')
          .replace(/\.html$/, '')
          .replace(/\/index$/, '')
        inputs[name ? 'ppt-' + name.replace(/\//g, '-') : 'ppt'] = full
      }
    }
  }
  walk(base)
  return inputs
}

// file:// 兼容：Vite 默认给产物 <link>/<script> 注入 crossorigin 属性，
// 而带 crossorigin 的请求在 file://（origin 为 'null'）下会被 Chromium 按 CORS 拦截，
// 导致直接双击打开 html 产物 / 导出 PDF 时样式完全不生效。
// 这里在 html 生成末尾去掉 crossorigin，让 <link rel=stylesheet> 能在 file:// 下正常加载。
// （注：type=module 的 <script> 在 file:// 下仍受 CORS 限制不会执行，
//  所以 Bootstrap 的 JS 改由上面的 bootstrap-classic 以 classic script 注入。）
const stripCrossorigin = {
  name: 'strip-crossorigin-for-file',
  transformIndexHtml: {
    order: 'post',
    handler(html) {
      return html.replaceAll(' crossorigin', '')
    },
  },
}

export default defineConfig({
  // 源码根目录（vite-plugin-xq-multi-input 内部用 path.join(process.cwd(), root) 拼接，
  // 因此 root 必须是相对路径；设为 'src' 即把 src/ 作为源码根，html/ 产物生成在 src 同级）
  root: 'src',
  // 静态资源目录：放在项目根（src 的同级），存放 favicon 等不参与打包的资源。
  // bootstrap 的 CSS 与 bootstrap-icons 由 src/ts/main.ts import 经 Vite 打包；
  // bootstrap 的 JS 由 bootstrap-classic 插件把 vendor 文件拷到这里，再以 classic script 引用。
  publicDir: '../public',
  // 相对路径，方便构建产物直接以 file:// 打开 / 导出 PDF
  base: './',
  // 开发/预览时自动打开浏览器（默认打开首页 /，多页应用可改成具体页面如 '/pages/about/index.html'）
  server: {
    open: true,
  },
  plugins: [
    xqInclude(),
    xqMultiInput(),
    bootstrapClassic(),
    deckClassic(),
    stripCrossorigin,
  ],
  build: {
    outDir: '../html',
    emptyOutDir: true,
    rollupOptions: {
      // 每个页面目录定义一个入口即可，xq-multi-input 会自动加入同目录其它 .html
      // 课件课时目录由 pptInputs() 递归注册（非课件工程返回空对象）
      input: {
        index: resolve(__dirname, 'src/index.html'),
        about: resolve(__dirname, 'src/pages/about/index.html'),
        components: resolve(__dirname, 'src/pages/components/index.html'),
        contact: resolve(__dirname, 'src/pages/contact/index.html'),
        questionnaire: resolve(__dirname, 'src/pages/questionnaire/index.html'),
        spots: resolve(__dirname, 'src/pages/spots/index.html'),
        routes: resolve(__dirname, 'src/pages/routes/index.html'),
        favorites: resolve(__dirname, 'src/pages/favorites/index.html'),
        admin: resolve(__dirname, 'src/pages/admin/index.html'),
        ...pptInputs(),
      },
    },
  },
})
