/**
 * 路线收藏页：收藏列表、删除、详情查看（含行程地图预览）
 */
import $ from 'jquery'
import type { Route, Favorite } from '../types'
import { STRATEGY_LABEL, STRATEGY_DESC } from '../types'
import { storage } from '../storage'
import { isMapConfigured, renderRouteMap, mapUnavailableHtml, resetMap, DAY_COLORS } from '../amap'

/** 当前弹窗中展示的路线 */
let detailRoute: Route | null = null
/** 地图渲染序号：防止快速开关弹窗时旧结果覆盖新地图 */
let mapSeq = 0
let cleanupDetailMap: (() => void) | null = null

export function initFavorites(): void {
  renderFavorites()

  // 删除收藏（事件委托 + 动画）
  $(document).on('click', '.btn-remove-fav', function () {
    const id = String($(this).data('id'))
    const $card = $(`#fav-${id}`)
    $card.fadeOut(220, () => {
      storage.removeFavorite(id)
      renderFavorites()
    })
  })

  // 查看详情
  $(document).on('click', '.btn-view-fav', function () {
    const id = String($(this).data('id'))
    const fav = storage.getFavorites().find((f) => f.id === id)
    if (!fav) return
    detailRoute = fav.route
    showDetail(fav)
  })

  const modalEl = document.getElementById('fav-detail-modal')
  // 必须等弹窗完全显示后再初始化地图：display:none 时容器尺寸为 0，高德会多重渲染出错
  modalEl?.addEventListener('shown.bs.modal', () => {
    if (detailRoute) renderDetailMap(detailRoute)
  })
  // 关闭时销毁地图实例，释放 WebGL 上下文与事件监听
  modalEl?.addEventListener('hidden.bs.modal', () => {
    mapSeq++
    cleanupDetailMap?.()
    cleanupDetailMap = null
    const el = document.getElementById('fav-detail-map')
    if (el) {
      resetMap(el)
      el.innerHTML = ''
    }
    setMapLoading(false)
  })
}

/** 填充分弹窗内容并展开 */
function showDetail(fav: Favorite): void {
  const route = fav.route
  $('#fav-detail-title').text(route.name)
  $('#fav-detail-body').html(buildDetail(route))
  $('#fav-map-legend').html(buildLegend(route))

  const modalEl = document.getElementById('fav-detail-modal')
  if (!modalEl) return
  const api = (window as unknown as {
    bootstrap: { Modal: new (el: HTMLElement) => { show(): void } }
  }).bootstrap.Modal
  new api(modalEl).show()
}

/** 每日行程配色图例，与地图轨迹颜色一致 */
function buildLegend(route: Route): string {
  return route.days
    .map(
      (day, i) =>
        `<span><span class="d-inline-block rounded-circle me-1" style="width:9px;height:9px;background:${
          DAY_COLORS[i % DAY_COLORS.length]
        }"></span>第 ${day.day} 天</span>`,
    )
    .join('')
}

/** 在弹窗中渲染该收藏路线的行程地图 */
function renderDetailMap(route: Route): void {
  const el = document.getElementById('fav-detail-map')
  if (!el) return
  const seq = ++mapSeq

  if (!isMapConfigured()) {
    el.innerHTML = mapUnavailableHtml('MAP_KEY_NOT_CONFIGURED')
    return
  }

  // 上一轮可能仍在加载，先清空容器，让地图重新接管
  cleanupDetailMap?.()
  cleanupDetailMap = null
  el.innerHTML = ''
  setMapLoading(true)

  renderRouteMap(el, route)
    .then((cleanup) => {
      if (seq !== mapSeq) {
        cleanup()
        return
      }
      cleanupDetailMap = cleanup
      setMapLoading(false)
    })
    .catch((err: Error) => {
      if (seq !== mapSeq) return
      console.error('[fav-map] 渲染失败：', err)
      el.innerHTML = mapUnavailableHtml(err.message)
      setMapLoading(false)
    })
}

/** 加载提示层显隐（d-none 与 d-flex 是互斥的 display 工具类，需成对切换） */
function setMapLoading(show: boolean): void {
  const $loading = $('#fav-detail-map-loading')
  if (show) $loading.removeClass('d-none').addClass('d-flex')
  else $loading.addClass('d-none').removeClass('d-flex')
}

/** 渲染收藏列表 */
function renderFavorites(): void {
  const favorites = storage.getFavorites()
  $('#fav-count').text(favorites.length)
  const $list = $('#favorite-list')

  if (!favorites.length) {
    $list.html(`<div class="col-12"><div class="alert alert-info text-center py-5">
      <i class="bi bi-star fs-1 d-block mb-3"></i>
      <h5 class="alert-heading">还没有收藏的路线</h5>
      <p class="mb-3">前往智能路线页生成并收藏你喜欢的行程方案。</p>
      <a href="../routes/index.html" class="btn btn-primary"><i class="bi bi-magic me-1"></i>去生成路线</a>
    </div></div>`)
    return
  }

  $list.html(
    favorites
      .map((fav) => {
        const route = fav.route
        const strategyClass = ['primary', 'success', 'warning'][['deep', 'relaxed', 'budget'].indexOf(route.strategy)]
        return `<div class="col-md-6 col-lg-4" id="fav-${fav.id}">
          <div class="card h-100 shadow-sm favorite-card">
            <div class="card-header bg-${strategyClass}-subtle d-flex justify-content-between align-items-center">
              <span class="badge bg-${strategyClass} rounded-pill">${STRATEGY_LABEL[route.strategy]}</span>
              <small class="text-muted">${formatDate(fav.createdAt)}</small>
            </div>
            <div class="card-body d-flex flex-column">
              <h5 class="card-title">${route.name}</h5>
              <p class="card-text small text-muted">${STRATEGY_DESC[route.strategy]}</p>
              <div class="row g-2 small text-center mb-3">
                <div class="col-4"><div class="border rounded py-1">匹配度<br /><strong>${route.matchScore}%</strong></div></div>
                <div class="col-4"><div class="border rounded py-1">门票<br /><strong class="text-danger">¥${route.totalCost}</strong></div></div>
                <div class="col-4"><div class="border rounded py-1">里程<br /><strong>${route.totalDistance}km</strong></div></div>
              </div>
              <div class="mt-auto d-flex gap-2">
                <button class="btn btn-sm btn-outline-primary flex-grow-1 btn-view-fav" data-id="${fav.id}">
                  <i class="bi bi-map me-1"></i>详情与地图
                </button>
                <button class="btn btn-sm btn-outline-danger btn-remove-fav" data-id="${fav.id}">
                  <i class="bi bi-trash"></i>
                </button>
              </div>
            </div>
          </div>
        </div>`
      })
      .join(''),
  )
}

/** 收藏路线的完整行程详情 */
function buildDetail(route: Route): string {
  return `<div class="mb-3 row g-2">
    <div class="col-6 col-md-3"><div class="border rounded p-2 text-center small">策略<br /><strong>${STRATEGY_LABEL[route.strategy]}</strong></div></div>
    <div class="col-6 col-md-3"><div class="border rounded p-2 text-center small">天数<br /><strong>${route.days.length} 天</strong></div></div>
    <div class="col-6 col-md-3"><div class="border rounded p-2 text-center small">门票总额<br /><strong class="text-danger">¥${route.totalCost}</strong></div></div>
    <div class="col-6 col-md-3"><div class="border rounded p-2 text-center small">匹配度<br /><strong class="text-primary">${route.matchScore}%</strong></div></div>
  </div>
  ${route.days
    .map(
      (day) => `<div class="mb-3">
        <h6 class="border-bottom pb-1">第 ${day.day} 天 <small class="text-muted fw-normal">${day.spots.length} 个景点 · ¥${day.cost}</small></h6>
        <div class="small">${day.spots.map((s) => `<div class="py-1"><i class="bi ${s.icon} text-${s.theme} me-2"></i>${s.name} <span class="text-muted">· ${s.duration}h · ¥${s.ticket}</span></div>`).join('')}</div>
      </div>`,
    )
    .join('')}` +
    `<div class="small text-muted"><i class="bi bi-signpost-split me-1"></i>全程约 ${route.totalDistance} km</div>`
}

function formatDate(iso: string): string {
  const d = new Date(iso)
  return `${d.getMonth() + 1}/${d.getDate()}`
}
