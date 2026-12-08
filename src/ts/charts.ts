/**
 * 轻量 SVG 图表
 * 不引入任何图表框架，用原生 SVG 绘制偏好统计图表
 */

export interface ChartDatum {
  label: string
  value: number
  /** 显示文本，默认等于 value */
  display?: string
}

/** 图表配色（CSS 变量定义于 style.scss） */
const SERIES = [
  'var(--chart-1)',
  'var(--chart-2)',
  'var(--chart-3)',
  'var(--chart-4)',
  'var(--chart-5)',
  'var(--chart-6)',
]

/**
 * 横向条形图
 * 用于标签偏好排行、路线指标对比
 */
export function barChart(data: ChartDatum[], maxValue?: number): string {
  if (!data.length) return '<p class="text-muted mb-0">暂无数据</p>'
  const max = maxValue || Math.max(...data.map((d) => d.value), 1)
  const rowHeight = 34
  const height = data.length * rowHeight + 8
  const labelWidth = 92
  const barX = labelWidth + 8
  const barWidth = 180

  const rows = data
    .map((d, i) => {
      const y = i * rowHeight + 6
      const w = Math.max(2, (d.value / max) * barWidth)
      const color = SERIES[i % SERIES.length]
      return `
        <text x="${labelWidth}" y="${y + 13}" text-anchor="end" class="chart-label">${escapeHtml(d.label)}</text>
        <rect x="${barX}" y="${y + 2}" width="${barWidth}" height="16" rx="8" class="chart-track" />
        <rect x="${barX}" y="${y + 2}" width="${w}" height="16" rx="8" fill="${color}" />
        <text x="${barX + barWidth + 8}" y="${y + 14}" class="chart-value">${escapeHtml(d.display ?? String(d.value))}</text>`
    })
    .join('')

  return `<svg viewBox="0 0 ${barX + barWidth + 52} ${height}" width="100%" role="img" aria-label="条形统计图">${rows}</svg>`
}

/**
 * 环形图
 * 用于游玩节奏、出行同伴等占比分布
 */
export function donutChart(data: ChartDatum[]): string {
  if (!data.length || data.every((d) => d.value === 0)) {
    return '<p class="text-muted mb-0">暂无数据</p>'
  }
  const r = 52
  const circumference = 2 * Math.PI * r
  const total = data.reduce((sum, d) => sum + d.value, 0)
  let offset = 0

  const arcs = data
    .map((d, i) => {
      const fraction = d.value / total
      const length = fraction * circumference
      const color = SERIES[i % SERIES.length]
      const arc = `<circle cx="70" cy="70" r="${r}" fill="none" stroke="${color}" stroke-width="18"
        stroke-dasharray="${length} ${circumference - length}"
        stroke-dashoffset="${-offset}" transform="rotate(-90 70 70)" />`
      offset += length
      return arc
    })
    .join('')

  const legend = data
    .map(
      (d, i) =>
        `<div class="d-flex align-items-center gap-2 small mt-1">
           <span class="chart-dot" style="background:${SERIES[i % SERIES.length]}"></span>
           <span class="flex-grow-1">${escapeHtml(d.label)}</span>
           <span class="fw-semibold">${d.value}</span>
         </div>`,
    )
    .join('')

  return `<div class="d-flex flex-wrap align-items-center gap-3">
    <svg viewBox="0 0 140 140" style="width:140px;height:140px;flex:none" role="img" aria-label="环形统计图">
      <circle cx="70" cy="70" r="${r}" fill="none" class="chart-track" stroke-width="18" />
      ${arcs}
      <text x="70" y="66" text-anchor="middle" class="chart-total">${total}</text>
      <text x="70" y="84" text-anchor="middle" class="chart-label">份问卷</text>
    </svg>
    <div class="flex-grow-1" style="min-width:130px">${legend}</div>
  </div>`
}

/** 简易 HTML 转义，防止模拟数据中的特殊字符破坏结构 */
function escapeHtml(text: string): string {
  return String(text).replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }
    return map[ch]
  })
}
