// 把所有构建产物（html/）下的 HTML 页面合并导出为一个 PDF。
// 页面顺序以 vite.config.mjs 里 build.rollupOptions.input 的注册顺序为准，
// 未被注册（由 xq-multi-input 目录扫描带入）的页面按路径排在末尾。
// 课件模式：npm run pdf -- --ppt（别名 --slides）只导出含 .deck 的课件页，
// 按横版 16:9（297×167mm）分页，依赖 _ppt.scss 的 @media print 规则。
// --only 03,05（或 --only=03）只导出路径含这些片段的课件，仍按注册顺序排列。
// 依赖: playwright（首次需 npx playwright install chromium）+ pdf-lib
import { chromium } from 'playwright'
import { readdirSync, existsSync, writeFileSync, readFileSync } from 'node:fs'
import { join, extname, resolve, relative, sep } from 'node:path'
import { pathToFileURL } from 'node:url'
import { PDFDocument, PDFDict, PDFArray, PDFName, PDFNumber, PDFHexString } from 'pdf-lib'

const argv = process.argv.slice(2)
const PPT_MODE = argv.includes('--ppt') || argv.includes('--slides')
const OUTPUT = PPT_MODE ? 'ppt.pdf' : 'prototype.pdf'
// --only 支持「--only 01,03」与「--only=01,03」两种写法
const onlyFlag = argv.find((a) => a === '--only' || a.startsWith('--only='))
const ONLY = onlyFlag
  ? (onlyFlag.includes('=') ? onlyFlag.slice(onlyFlag.indexOf('=') + 1) : argv[argv.indexOf(onlyFlag) + 1] ?? '')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean)
  : []
const toPosix = (p) => p.split(sep).join('/')

// 读 vite.config.mjs 拿 root / outDir / 入口注册顺序；读不到则退回按路径排序
async function loadViteConfig() {
  const file = resolve('vite.config.mjs')
  if (!existsSync(file)) return null
  try {
    let config = (await import(pathToFileURL(file).href)).default
    if (typeof config === 'function') config = await config({ command: 'build', mode: 'production' })
    return config ?? null
  } catch (err) {
    console.warn(`! 读取 vite.config.mjs 失败，改用文件名排序导出：${err.message}`)
    return null
  }
}

function collectHtml(dir) {
  let files = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name)
    if (entry.isDirectory()) {
      files = files.concat(collectHtml(full))
    } else if (extname(entry.name) === '.html') {
      files.push(full)
    }
  }
  return files
}

const config = await loadViteConfig()
const srcDir = resolve(config?.root ?? 'src')
const OUT_DIR = resolve(srcDir, config?.build?.outDir ?? '../html')

if (!existsSync(OUT_DIR)) {
  console.error(`✗ 未找到构建产物目录 "${OUT_DIR}"，请先运行: npm run build`)
  process.exit(1)
}

const allFiles = collectHtml(OUT_DIR).sort()

// 按注册顺序把 src 入口映射到 html 产物路径
const ordered = []
const picked = new Set()
const input = config?.build?.rollupOptions?.input
const entries = Array.isArray(input) ? input : input ? Object.values(input) : []
for (const entry of entries) {
  const rel = toPosix(relative(srcDir, resolve(String(entry))))
  const target = join(OUT_DIR, rel)
  if (!existsSync(target)) {
    console.warn(`! 入口 ${rel} 在构建产物中未找到，已跳过（是否忘了 npm run build？）`)
    continue
  }
  if (picked.has(target)) continue
  ordered.push(target)
  picked.add(target)
}
const extras = allFiles.filter((file) => !picked.has(file))
if (extras.length) {
  console.log(`· ${extras.length} 个页面未在 vite.config.mjs 注册入口，按路径排在末尾`)
}
const htmlFiles = [...ordered, ...extras]

if (htmlFiles.length === 0) {
  console.error('✗ 没有找到任何 HTML 页面')
  process.exit(1)
}

const isDeckFile = (file) => /class="[^"]*\bdeck\b/.test(readFileSync(file, 'utf8'))
let deckFiles = PPT_MODE ? htmlFiles.filter(isDeckFile) : htmlFiles
if (PPT_MODE && deckFiles.length === 0) {
  console.error('✗ 课件模式未找到任何课件页（含 .deck 容器），请先确认课件页已构建')
  process.exit(1)
}
if (ONLY.length) {
  if (!PPT_MODE) console.warn('! --only 只在课件模式（--ppt）下有意义，已忽略')
  else {
    const matched = deckFiles.filter((f) => ONLY.some((k) => toPosix(relative(OUT_DIR, f)).includes(k)))
    const missed = ONLY.filter((k) => !deckFiles.some((f) => toPosix(relative(OUT_DIR, f)).includes(k)))
    if (missed.length) console.error(`✗ --only 未匹配任何课件: ${missed.join(', ')}\n  可用课件:\n${deckFiles.map((f) => `    · ${toPosix(relative(OUT_DIR, f))}`).join('\n')}`)
    if (!matched.length) process.exit(1)
    deckFiles = matched
  }
}

console.log(`发现 ${deckFiles.length} 个页面，按注册顺序渲染 PDF：`)
for (const file of deckFiles) console.log(`  · ${toPosix(relative(OUT_DIR, file))}`)
console.log('')

const browser = await chromium.launch().catch((err) => {
  console.error(`✗ 无法启动 Chromium：${err.message}`)
  console.error('  请先安装浏览器内核: npx playwright install chromium')
  process.exit(1)
})
const merged = await PDFDocument.create()

// 课件模式收集书签信息：章节（页面 <title>）→ 每张幻灯片（data-title / 首个标题）
const chapters = []

// 给合并文档写 PDF 书签大纲（两级：章节 → 幻灯片）。
// pdf-lib 没有公开 outline API，这里按其低层对象（context/catalog）手工构造
// /Outlines 树（PDF 1.7 §12.3.3）。前提：每张 .slide 恰好渲染一页（print CSS 保证），
// 个别内容溢出的幻灯片书签会落在其首页，不影响跳转。
function addOutlines(doc, chapterList) {
  const ctx = doc.context
  const n = (s) => PDFName.of(s)
  const outlinesDict = PDFDict.withContext(ctx)
  outlinesDict.set(n('Type'), n('Outlines'))
  const outlinesRef = ctx.register(outlinesDict)
  const chapterRefs = []
  for (const ch of chapterList) {
    if (!ch.slides.length) continue
    const chDict = PDFDict.withContext(ctx)
    chDict.set(n('Title'), PDFHexString.fromText(ch.title))
    chDict.set(n('Parent'), outlinesRef)
    const chRef = ctx.register(chDict)
    chapterRefs.push([chDict, chRef])
    const kids = ch.slides.map((s) => {
      const d = PDFDict.withContext(ctx)
      d.set(n('Title'), PDFHexString.fromText(s.title || '未命名'))
      d.set(n('Parent'), chRef)
      const dest = PDFArray.withContext(ctx)
      dest.push(doc.getPage(s.pageIndex).ref)
      dest.push(n('Fit'))
      d.set(n('Dest'), dest)
      return [d, ctx.register(d)]
    })
    chDict.set(n('First'), kids[0][1])
    chDict.set(n('Last'), kids[kids.length - 1][1])
    chDict.set(n('Count'), PDFNumber.of(kids.length))
    kids.forEach(([d], i) => {
      if (i > 0) d.set(n('Prev'), kids[i - 1][1])
      if (i < kids.length - 1) d.set(n('Next'), kids[i + 1][1])
    })
  }
  if (!chapterRefs.length) return 0
  outlinesDict.set(n('First'), chapterRefs[0][1])
  outlinesDict.set(n('Last'), chapterRefs[chapterRefs.length - 1][1])
  outlinesDict.set(n('Count'), PDFNumber.of(chapterRefs.length))
  chapterRefs.forEach(([d], i) => {
    if (i > 0) d.set(n('Prev'), chapterRefs[i - 1][1])
    if (i < chapterRefs.length - 1) d.set(n('Next'), chapterRefs[i + 1][1])
  })
  doc.catalog.set(n('Outlines'), outlinesRef)
  return chapterRefs.length
}

for (const file of deckFiles) {
  const page = await browser.newPage()
  await page.goto(pathToFileURL(file).href, { waitUntil: 'load' })
  // 等待字体/异步资源就绪，避免 PDF 中文/图标缺失
  await page
    .evaluate(() => (document.fonts ? document.fonts.ready : true))
    .catch(() => {})
  if (PPT_MODE) {
    const titles = await page.evaluate(() =>
      Array.from(document.querySelectorAll('.deck .slide')).map((s) =>
        (s.getAttribute('data-title') || '').trim() ||
        (s.querySelector('h1,h2,h3')?.textContent || '').trim() ||
        '未命名'),
    )
    chapters.push({
      title: (await page.title()).trim() || file,
      startPage: merged.getPageCount(),
      slides: titles,
    })
  }
  await page
    .pdf(
      PPT_MODE
        ? {
            // 横版 16:9，分页由 _ppt.scss 的 @media print 控制（每张 .slide 一页）
            width: '297mm',
            height: '167mm',
            printBackground: true,
            margin: { top: '0', bottom: '0', left: '0', right: '0' },
          }
        : {
            format: 'A4',
            printBackground: true,
            margin: { top: '12mm', bottom: '12mm', left: '10mm', right: '10mm' },
          },
    )
    .then(async (buf) => {
      const doc = await PDFDocument.load(buf)
      const pages = await merged.copyPages(doc, doc.getPageIndices())
      pages.forEach((p) => merged.addPage(p))
    })
  await page.close()
  console.log(`  ✓ ${toPosix(relative(OUT_DIR, file))}`)
}

await browser.close()

if (PPT_MODE) {
  const mapped = chapters.map((ch) => ({
    title: ch.title,
    slides: ch.slides.map((t, i) => ({ title: t, pageIndex: ch.startPage + i })),
  }))
  const n = addOutlines(merged, mapped)
  console.log(`· 已写入书签：${n} 章 / ${mapped.reduce((a, c) => a + c.slides.length, 0)} 条`)
}

const pdfBytes = await merged.save()
writeFileSync(OUTPUT, pdfBytes)
console.log(`\n✓ 已合并导出: ${OUTPUT}（共 ${merged.getPageCount()} 页）`)
