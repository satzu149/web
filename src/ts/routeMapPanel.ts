/**
 * 行程地图面板：天切换按钮 + 高德路线地图
 *
 * 收藏详情与智能路线页共用，避免两处各写一遍切换逻辑。
 * 交互约定：
 * - 「全部」显示整条路线（所有天数），自动缩放到全部点位范围；
 * - 「第 N 天」只显示当天的标记与轨迹，视野缩放到当天点位；
 * - 切换不重建地图实例，只切换覆盖物显隐，避免白屏闪烁。
 */
import type { Route } from './types'
import { renderRouteMap, type RouteMapHandle } from './amap'

export interface RouteMapPanelOptions {
  /** 地图容器（需已在文档中且有尺寸） */
  container: HTMLElement
  /** 天切换按钮组容器；不传则只渲染地图、不显示切换按钮 */
  dayGroup?: HTMLElement | null
  route: Route
  /** 初始选中天（0 起）；null / 不传表示全部 */
  initialDay?: number | null
  /** 地图渲染完成回调（用于关闭 loading 遮罩） */
  onReady?: () => void
}

export interface RouteMapPanel {
  showDay: (dayIndex: number | null) => void
  resize: () => void
  destroy: () => void
}

export async function mountRouteMapPanel(options: RouteMapPanelOptions): Promise<RouteMapPanel> {
  const { container, dayGroup, route, onReady } = options
  let current: number | null = options.initialDay ?? null
  let handle: RouteMapHandle | null = null
  let destroyed = false
  // 组件销毁时统一解绑按钮事件，防止重复打开弹窗后越绑越多
  const abort = new AbortController()

  /** 重绘天切换按钮并同步选中态 */
  const renderButtons = (): void => {
    if (!dayGroup) return
    const allActive = current === null
    dayGroup.innerHTML = [
      `<button type="button" class="btn ${allActive ? 'btn-primary' : 'btn-outline-primary'}" data-day="all">
        <i class="bi bi-grid-3x3-gap me-1"></i>全部</button>`,
      ...route.days.map(
        (day, i) =>
          `<button type="button" class="btn ${current === i ? 'btn-primary' : 'btn-outline-primary'}" data-day="${i}">
            第 ${day.day} 天</button>`,
      ),
    ].join('')
  }

  renderButtons()

  dayGroup?.addEventListener(
    'click',
    (event) => {
      const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-day]')
      if (!btn) return
      const raw = btn.dataset.day
      current = raw === 'all' ? null : Number(raw)
      renderButtons()
      handle?.showDay(current)
    },
    { signal: abort.signal },
  )

  try {
    handle = await renderRouteMap(container, route, { initialDay: current })
  } catch (err) {
    abort.abort()
    throw err
  }

  // 异步渲染期间被关闭（弹窗快速开关）时立即销毁，避免野实例留在页面上
  if (destroyed) {
    handle.destroy()
    return { showDay: () => {}, resize: () => {}, destroy: () => {} }
  }

  onReady?.()

  return {
    showDay(dayIndex: number | null): void {
      current = dayIndex
      renderButtons()
      handle?.showDay(dayIndex)
    },
    resize(): void {
      handle?.resize()
    },
    destroy(): void {
      destroyed = true
      abort.abort()
      handle?.destroy()
      handle = null
      if (dayGroup) dayGroup.innerHTML = ''
    },
  }
}
