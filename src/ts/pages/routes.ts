/**
 * 智能路线页：生成三条策略路线、行程展示、收藏
 *
 * 【优化】新增能力（2026-12-10 竞品调研落地方案）：
 * - 行程时间轴支持同一天内拖拽排序、删除景点、从候选池添加景点（穷游式编辑）
 * - 每天一个「一键优化顺序」按钮，贪心就近重排避免走回头路（去哪儿同款）
 * - 相邻景点之间标注驾车距离/通勤时间（高德 Driving，失败降级直线估算）
 * - 三套方案同屏对比表（去哪儿一次生成 3 套路线的思路）
 * - 生成等待时显示骨架屏动画（马蜂窝「生成中」反馈）
 * - 「导出行程单」按钮：打印版式输出，可另存 PDF（穷游导出 PDF 的纯前端实现）
 */
import $ from 'jquery'
import type { Route, DayPlan, Profile, Spot } from '../types'
import { storage } from '../storage'
import { getLatestProfile, getTagRanking, getPlayRanking } from '../profile'
import { generateRoutes, getStrategyDesc, sortByNearest, recalcRoute } from '../recommend'
import { PLAYS } from '../mockData'
import { isMapConfigured, mapUnavailableHtml, fetchLegs } from '../amap'
import { mountRouteMapPanel, type RouteMapPanel } from '../routeMapPanel'
import { currentUser } from '../auth'

let currentRoutes: Route[] = []
let profile: Profile | null = null
let routeMapPanel: RouteMapPanel | null = null
/** 【优化】当前正在地图卡片中展示的路线 id（编辑行程后用于判断是否重绘地图） */
let mapRouteId: string | null = null

export function initRoutes(): void {
  profile = getLatestProfile(storage.getProfiles())

  if (!profile) {
    $('#no-profile').removeClass('d-none')
    $('#route-content').addClass('d-none')
    return
  }

  // 展示画像摘要
  const ranking = getTagRanking(profile)
  const plays = getPlayRanking(profile)
  $('#profile-summary').html(`
    <div class="row g-2 align-items-center">
      <div class="col-md-3"><span class="text-muted small">出游人</span><div class="fw-semibold">${profile.name}</div></div>
      <div class="col-md-3"><span class="text-muted small">游玩天数</span><div class="fw-semibold">${profile.days} 天</div></div>
      <div class="col-md-3"><span class="text-muted small">预算</span><div class="fw-semibold text-danger">¥${profile.budget}</div></div>
      <div class="col-md-3"><span class="text-muted small">节奏 · 同伴</span><div class="fw-semibold">${paceLabel(profile.pace)} · ${profile.companion || '未填'}</div></div>
    </div>
    <div class="row g-2 mt-3">
      <div class="col-md-6">
        <div class="small text-muted mb-1">偏好标签</div>
        ${ranking.map((t) => `<span class="badge bg-primary-subtle text-primary-emphasis rounded-pill me-2 mb-1">${t.name} ×${t.weight}</span>`).join('')}
      </div>
      <div class="col-md-6">
        <div class="small text-muted mb-1">想玩的玩法</div>
        ${
          plays.length
            ? plays
                .map(
                  (p) =>
                    `<span class="badge bg-info-subtle text-info-emphasis rounded-pill me-2 mb-1"><i class="bi ${p.icon} me-1"></i>${p.name}</span>`,
                )
                .join('')
            : '<span class="text-muted small">没有选择玩法，路线将只按偏好推荐</span>'
        }
      </div>
    </div>
  `)

  // 生成按钮
  $('#generate-btn').on('click', function () {
    const $btn = $(this)
    $btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-2"></span>规划中…')
    // 【优化】生成等待期先渲染骨架屏（shimmer 动画），替代空白等待
    $('#route-results').html(buildSkeletonHtml()).fadeIn(150)
    $('#route-compare').addClass('d-none')
    $('#route-map-card').addClass('d-none')
    // 重新生成后旧路线已失效，销毁地图与切换按钮
    routeMapPanel?.destroy()
    routeMapPanel = null
    mapRouteId = null

    setTimeout(() => {
      currentRoutes = generateRoutes(profile!, storage.getSpots())
      storage.saveRoutes(currentRoutes)
      renderResults()
      $btn.prop('disabled', false).html('<i class="bi bi-magic me-1"></i>重新生成路线')
      $('#route-results').hide().fadeIn(250)
      $('#route-results')[0]?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 500)
  })

  // 自动首次生成
  $('#generate-btn').trigger('click')
}

/** 渲染三条路线结果 */
function renderResults(): void {
  const $container = $('#route-results')
  $container.html(
    currentRoutes
      .map((route, index) => {
        const strategyClass = ['primary', 'success', 'warning'][index]
        const strategyIcon = ['bi-stars', 'bi-emoji-smile', 'bi-piggy-bank'][index]
        const favorited = storage.isFavorited(route.id)
        return `<div class="card shadow-sm mb-4 route-card border-${strategyClass}">
          <div class="card-header bg-${strategyClass}-subtle d-flex flex-wrap justify-content-between align-items-center gap-2">
            <div class="d-flex align-items-center gap-2">
              <span class="text-${strategyClass} fs-5"><i class="bi ${strategyIcon}"></i></span>
              <div>
                <h5 class="mb-0">${route.name}</h5>
                <small class="text-muted">${getStrategyDesc(route.strategy)}</small>
              </div>
            </div>
            <div class="d-flex gap-2">
              <span class="badge bg-${strategyClass} rounded-pill px-3 py-2">匹配度 ${route.matchScore}%</span>
              <button class="btn btn-sm btn-outline-${strategyClass} btn-show-map" data-id="${route.id}"><i class="bi bi-map me-1"></i>地图</button>
              <button class="btn btn-sm btn-outline-secondary btn-print-route" data-id="${route.id}" title="打印行程单，可在打印对话框中另存为 PDF"><i class="bi bi-printer me-1"></i>导出</button>
              <button class="btn btn-sm ${favorited ? 'btn-warning' : 'btn-outline-warning'} btn-favorite" data-id="${route.id}">
                <i class="bi ${favorited ? 'bi-star-fill' : 'bi-star'}"></i> ${favorited ? '已收藏' : '收藏'}
              </button>
            </div>
          </div>
          <div class="card-body">
            ${
              route.playHits?.length
                ? `<div class="mb-3 small text-muted">玩法覆盖：${route.playHits
                    .map((name) => `<span class="badge bg-info-subtle text-info-emphasis rounded-pill me-1">${name}</span>`)
                    .join('')}<span class="ms-2"><i class="bi bi-fire text-danger me-1"></i>${route.hotSpotCount ?? 0} 个热门点位</span></div>`
                : ''
            }
            <div class="row g-2 mb-3 text-center">
              <div class="col-6 col-md-3"><div class="border rounded py-2"><div class="small text-muted">门票总额</div><div class="fw-bold text-danger">¥${route.totalCost}</div></div></div>
              <div class="col-6 col-md-3"><div class="border rounded py-2"><div class="small text-muted">预计里程</div><div class="fw-bold">${route.totalDistance} km</div></div></div>
              <div class="col-6 col-md-3"><div class="border rounded py-2"><div class="small text-muted">平均评分</div><div class="fw-bold text-warning-emphasis"><i class="bi bi-star-fill"></i> ${route.avgRating}</div></div></div>
              <div class="col-6 col-md-3"><div class="border rounded py-2"><div class="small text-muted">景点数量</div><div class="fw-bold">${route.days.reduce((s, d) => s + d.spots.length, 0)} 个</div></div></div>
            </div>
            <div class="accordion" id="accordion-${route.id}">${route.days.map((day, i) => buildDayHtml(day, i, route.id)).join('')}</div>
          </div>
        </div>`
      })
      .join(''),
  )

  // 【优化】同屏对比区 + 相邻景点通勤标注（异步填充，不阻塞渲染）
  renderCompare()
  annotateAllLegs()

  // 地图查看按钮（事件委托）
  $(document).off('click', '.btn-show-map').on('click', '.btn-show-map', function () {
    const id = String($(this).data('id'))
    const route = currentRoutes.find((r) => r.id === id)
    if (route) showRouteMap(route)
  })

  // 收藏按钮事件（事件委托）
  $(document).off('click', '.btn-favorite').on('click', '.btn-favorite', function () {
    // 收藏属于账号数据：未登录时不落盘，直接提示去登录
    if (!currentUser()) {
      $('#auth-required').removeClass('d-none')
      $('#auth-required')[0]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }
    const id = String($(this).data('id'))
    const route = currentRoutes.find((r) => r.id === id)
    if (!route) return
    if (storage.isFavorited(id)) {
      const target = storage.getFavorites().find((f) => f.route.id === id)
      if (target) storage.removeFavorite(target.id)
      $(this).removeClass('btn-warning').addClass('btn-outline-warning').html('<i class="bi bi-star"></i> 收藏')
    } else {
      storage.addFavorite({ id: `fav_${Date.now()}`, route, createdAt: new Date().toISOString() })
      $(this).removeClass('btn-outline-warning').addClass('btn-warning').html('<i class="bi bi-star-fill"></i> 已收藏')
    }
  })

  // 【优化】删除某个景点（行程元素的「删」）
  $(document).off('click', '.btn-del-spot').on('click', '.btn-del-spot', function () {
    const routeId = String($(this).data('route'))
    const dayIndex = Number($(this).data('day'))
    const spotIndex = Number($(this).data('idx'))
    const route = currentRoutes.find((r) => r.id === routeId)
    const day = route?.days[dayIndex]
    if (!route || !day) return
    const removed = day.spots.splice(spotIndex, 1)[0]
    persistAndRerender(route)
    showToast(`已从第 ${day.day} 天移除「${removed.name}」`)
  })

  // 【优化】向某一天添加景点（行程元素的「增」）：候选池为当前城市未进本路线的景点
  $(document).off('change', '.add-spot-select').on('change', '.add-spot-select', function () {
    const routeId = String($(this).data('route'))
    const dayIndex = Number($(this).data('day'))
    const spotId = String($(this).val() ?? '')
    if (!spotId) return
    const route = currentRoutes.find((r) => r.id === routeId)
    const day = route?.days[dayIndex]
    const spot = storage.getSpots().find((s) => s.id === spotId)
    if (!route || !day || !spot) return
    day.spots.push(spot)
    persistAndRerender(route)
    showToast(`已将「${spot.name}」加入第 ${day.day} 天`)
  })

  // 【优化】一键优化顺序：贪心就近重排当天景点（对标去哪儿「一键优化，避免走回头路」）
  $(document).off('click', '.btn-optimize-day').on('click', '.btn-optimize-day', function () {
    const routeId = String($(this).data('route'))
    const dayIndex = Number($(this).data('day'))
    const route = currentRoutes.find((r) => r.id === routeId)
    const day = route?.days[dayIndex]
    if (!route || !day) return
    const before = day.distance
    day.spots = sortByNearest(day.spots)
    persistAndRerender(route)
    const saved = Math.max(0, Math.round((before - day.distance) * 10) / 10)
    showToast(saved > 0 ? `第 ${day.day} 天已按就近原则重排，少走约 ${saved} km` : `第 ${day.day} 天已是最优顺序`)
  })

  // 【优化】导出行程单：填充打印区后调起浏览器打印（可另存 PDF）
  $(document).off('click', '.btn-print-route').on('click', '.btn-print-route', function () {
    const id = String($(this).data('id'))
    const route = currentRoutes.find((r) => r.id === id)
    if (!route) return
    fillPrintArea(route)
    window.print()
  })

  initDragAndDrop()
}

/** 在地图卡片中渲染指定路线的行程轨迹（支持按天切换） */
function showRouteMap(route: Route): void {
  $('#route-map-card').removeClass('d-none')
  $('#route-map-name').text(route.name)
  mapRouteId = route.id

  if (!isMapConfigured()) {
    $('#route-map').html(mapUnavailableHtml('MAP_KEY_NOT_CONFIGURED'))
    $('#route-map-status').removeClass('bg-primary-subtle text-primary-emphasis').addClass('bg-secondary-subtle text-secondary-emphasis').text('地图未配置')
    $('#route-map-days').empty()
    return
  }

  const el = document.getElementById('route-map')
  if (!el) return
  routeMapPanel?.destroy()
  routeMapPanel = null
  el.innerHTML = ''

  $('#route-map-status').addClass('bg-primary-subtle text-primary-emphasis').text('高德地图')
  mountRouteMapPanel({
    container: el,
    dayGroup: document.getElementById('route-map-days'),
    route,
    initialDay: null,
  })
    .then((panel) => {
      routeMapPanel = panel
    })
    .catch((err: Error) => {
      $(el).html(mapUnavailableHtml(err.message))
      $('#route-map-status').addClass('bg-secondary-subtle').text('地图加载失败')
    })

  $('#route-map-card')[0]?.scrollIntoView({ behavior: 'smooth', block: 'center' })
}

/** 单日行程折叠面板 */
function buildDayHtml(day: DayPlan, index: number, routeId: string): string {
  // 【优化】每行可拖拽（draggable）+ 删除按钮；相邻景点间留出通勤标注占位
  const spotsHtml = day.spots
    .map((spot, i) => {
      const playBadges = (spot.plays ?? [])
        .map((p) => PLAYS.find((x) => x.id === p))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 3)
        .map((p) => `<span class="badge bg-info-subtle text-info-emphasis rounded-pill">${p.name}</span>`)
        .join(' ')
      const hot = spot.heat >= 4 ? '<i class="bi bi-fire text-danger ms-1" title="热门"></i>' : ''

      const row = `<div class="d-flex align-items-start gap-3 py-2 border-bottom spot-row" draggable="true"
        data-route="${routeId}" data-day="${index}" data-idx="${i}" title="按住可拖拽调整顺序（限同一天内）">
        <span class="badge bg-primary rounded-circle flex-none" style="width:28px;height:28px;line-height:28px">${i + 1}</span>
        <div class="flex-grow-1">
          <div class="fw-semibold"><i class="bi ${spot.icon} text-${spot.theme} me-1"></i>${spot.name}${hot}</div>
          <div class="small text-muted">${spot.district} · 建议 ${spot.duration} 小时</div>
          <div class="small mt-1">${playBadges}</div>
        </div>
        <span class="badge bg-danger-subtle text-danger-emphasis">${spot.ticket ? '¥' + spot.ticket : '免费'}</span>
        <button type="button" class="btn btn-link btn-sm text-danger p-0 ms-1 btn-del-spot"
          data-route="${routeId}" data-day="${index}" data-idx="${i}" title="从这一天移除"><i class="bi bi-x-lg"></i></button>
      </div>`

      // 【优化】两个景点之间的通勤标注占位（fetchLegs 异步填充驾车距离/时长）
      const leg =
        i < day.spots.length - 1
          ? `<div class="route-leg small text-muted" data-leg="${routeId}-${index}-${i}"><i class="bi bi-arrow-down me-1"></i>通勤计算中…</div>`
          : ''
      return row + leg
    })
    .join('')

  // 【优化】添加景点候选池：当前城市景点中未被本路线使用的
  const route = currentRoutes.find((r) => r.id === routeId)
  const usedIds = new Set(route ? route.days.flatMap((d) => d.spots.map((s) => s.id)) : [])
  const candidates = storage.getSpots().filter((s) => !usedIds.has(s.id))
  const addSelect = candidates.length
    ? `<select class="form-select form-select-sm w-auto add-spot-select" data-route="${routeId}" data-day="${index}">
        <option value="">＋ 向这一天添加景点…</option>
        ${candidates.map((s) => `<option value="${s.id}">${s.name}（${s.district} · ${s.ticket ? '¥' + s.ticket : '免费'}）</option>`).join('')}
      </select>`
    : '<span class="small text-muted">当前城市景点已全部排进路线</span>'

  return `<div class="accordion-item">
    <h2 class="accordion-header">
      <button class="accordion-button ${index > 0 ? 'collapsed' : ''}" type="button" data-bs-toggle="collapse"
        data-bs-target="#day-${routeId}-${index}" aria-expanded="${index === 0}">
        第 ${day.day} 天 <span class="ms-auto me-3 small text-muted">${day.spots.length} 个景点 · ${day.duration} 小时 · ¥${day.cost}</span>
      </button>
    </h2>
    <div id="day-${routeId}-${index}" class="accordion-collapse collapse ${index === 0 ? 'show' : ''}" data-bs-parent="#accordion-${routeId}">
      <div class="accordion-body">${spotsHtml}
        <div class="mt-2 small text-muted"><i class="bi bi-signpost-split me-1"></i>当日行程约 ${day.distance} km</div>
        <div class="d-flex flex-wrap align-items-center gap-2 mt-2">
          <button type="button" class="btn btn-sm btn-outline-primary btn-optimize-day" data-route="${routeId}" data-day="${index}">
            <i class="bi bi-arrow-down-up me-1"></i>一键优化顺序
          </button>
          ${addSelect}
          <span class="small text-muted ms-auto"><i class="bi bi-hand-index me-1"></i>按住景点可拖拽排序</span>
        </div>
      </div>
    </div>
  </div>`
}

function paceLabel(pace: Profile['pace']): string {
  return pace === 'relaxed' ? '轻松' : pace === 'intense' ? '紧凑' : '适中'
}

// ============ 【优化】以下为 2026-12-10 竞品调研落地的新增助手 ============

/** 【优化】编辑行程（增/删/调序/优化）后的统一收尾：重算统计 → 落盘 → 重渲染 → 同步地图 */
function persistAndRerender(route: Route): void {
  recalcRoute(route)
  storage.saveRoutes(currentRoutes)
  renderResults()
  refreshMapIfShowing(route)
}

/** 【优化】若被编辑的路线正展示在地图卡片中，则按新顺序重绘（保持所见即所得） */
function refreshMapIfShowing(route: Route): void {
  if (mapRouteId === route.id && !$('#route-map-card').hasClass('d-none')) {
    showRouteMap(route)
  }
}

/**
 * 【优化】行程拖拽排序（原生 HTML5 Drag & Drop，事件委托，不引第三方库）。
 * 只允许同一天内调序；拖到目标行上方松开即插入到该位置之前。
 */
function initDragAndDrop(): void {
  /** 正在拖拽的源位置（data-* 在重渲染后失效，故拖拽期间存模块变量） */
  let dragCtx: { routeId: string; day: number; idx: number } | null = null

  $(document)
    .off('dragstart', '.spot-row')
    .on('dragstart', '.spot-row', function (e) {
      const oe = e.originalEvent as DragEvent
      dragCtx = {
        routeId: String($(this).data('route')),
        day: Number($(this).data('day')),
        idx: Number($(this).data('idx')),
      }
      if (oe.dataTransfer) {
        oe.dataTransfer.effectAllowed = 'move'
        oe.dataTransfer.setData('text/plain', '')
      }
      $(this).addClass('dragging')
    })
    .off('dragend', '.spot-row')
    .on('dragend', '.spot-row', function () {
      $(this).removeClass('dragging')
      $('.spot-row').removeClass('drag-over')
      dragCtx = null
    })
    .off('dragover', '.spot-row')
    .on('dragover', '.spot-row', function (e) {
      // 只有同一天的行才允许作为放置目标
      if (!dragCtx || String($(this).data('route')) !== dragCtx.routeId || Number($(this).data('day')) !== dragCtx.day) return
      e.preventDefault()
      const oe = e.originalEvent as DragEvent
      if (oe.dataTransfer) oe.dataTransfer.dropEffect = 'move'
      $('.spot-row.drag-over').removeClass('drag-over')
      $(this).addClass('drag-over')
    })
    .off('drop', '.spot-row')
    .on('drop', '.spot-row', function (e) {
      e.preventDefault()
      if (!dragCtx) return
      const route = currentRoutes.find((r) => r.id === dragCtx!.routeId)
      const day = route?.days[dragCtx.day]
      const targetIdx = Number($(this).data('idx'))
      if (!route || !day || targetIdx === dragCtx.idx) return
      // 先摘出源景点，再插到目标位置
      const [moved] = day.spots.splice(dragCtx.idx, 1)
      day.spots.splice(targetIdx, 0, moved)
      showToast(`已把「${moved.name}」调整到第 ${targetIdx + 1} 个`)
      persistAndRerender(route)
    })
}

/** 【优化】为所有路线的相邻景点填充通勤标注（fetchLegs 内部有缓存与降级） */
function annotateAllLegs(): void {
  currentRoutes.forEach((route) => {
    route.days.forEach((day, dayIndex) => {
      if (day.spots.length < 2) return
      void fetchLegs(day.spots).then((legs) => {
        legs.forEach((leg, legIndex) => {
          const text = leg.estimated
            ? `直线约 ${leg.distanceKm} km · 车程约 ${leg.minutes} 分钟（估算）`
            : `驾车约 ${leg.distanceKm} km · ${leg.minutes} 分钟`
          $(`[data-leg="${route.id}-${dayIndex}-${legIndex}"]`).html(`<i class="bi bi-arrow-down me-1"></i>${text}`)
        })
      })
    })
  })
}

/** 【优化】三套方案同屏对比（高亮每项最优：匹配度最高 / 费用最低 / 里程最短 / 评分最高） */
function renderCompare(): void {
  const $card = $('#route-compare')
  if (currentRoutes.length < 2) {
    $card.addClass('d-none')
    return
  }
  const metric = (r: Route): number[] => [
    r.matchScore,
    r.days.reduce((s, d) => s + d.spots.length, 0),
    r.totalCost,
    r.totalDistance,
    r.avgRating,
  ]
  const values = currentRoutes.map(metric)
  // 每项的最优列：费用与里程取最小，其余取最大
  const bestOf = (i: number, min: boolean): number => {
    const col = values.map((v) => v[i])
    const target = min ? Math.min(...col) : Math.max(...col)
    return col.indexOf(target)
  }
  const best = [bestOf(0, false), bestOf(1, false), bestOf(2, true), bestOf(3, true), bestOf(4, false)]
  const labels = ['匹配度', '景点数量', '门票总额', '预计里程', '平均评分']
  const fmt = (i: number, v: number): string =>
    i === 0 ? `${v}%` : i === 1 ? `${v} 个` : i === 2 ? `¥${v}` : i === 3 ? `${v} km` : `★${v}`

  const head = currentRoutes
    .map((r, i) => `<th class="text-${['primary', 'success', 'warning'][i]}">${r.name}</th>`)
    .join('')
  const rows = labels
    .map((label, i) => {
      const cells = currentRoutes
        .map((r, c) => `<td class="${c === best[i] ? 'fw-bold text-success' : ''}">${fmt(i, metric(r)[i])}${c === best[i] ? ' <i class="bi bi-check-circle-fill"></i>' : ''}</td>`)
        .join('')
      return `<tr><th scope="row" class="text-muted fw-normal">${label}</th>${cells}</tr>`
    })
    .join('')

  $('#route-compare-body').html(`<div class="table-responsive">
    <table class="table table-bordered text-center align-middle mb-0">
      <thead class="table-light"><tr><th scope="col"></th>${head}</tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>
  <div class="small text-muted mt-2"><i class="bi bi-lightbulb me-1"></i>相同画像参数下三种策略的差异：看匹配度选深度，看费用选省钱，看里程选省心。</div>`)
  $card.removeClass('d-none')
}

/** 【优化】轻量操作反馈（Bootstrap Toast，对标穷游编辑行程后的即时提示） */
function showToast(message: string): void {
  const id = `toast-${Date.now()}`
  $('#routes-toast').append(`<div class="toast align-items-center border-0 shadow" id="${id}" role="status" aria-live="polite">
    <div class="d-flex">
      <div class="toast-body"><i class="bi bi-check-circle text-success me-2"></i>${message}</div>
      <button type="button" class="btn-close me-2 m-auto" data-bs-dismiss="toast" aria-label="关闭"></button>
    </div>
  </div>`)
  const el = document.getElementById(id)
  const api = (window as unknown as { bootstrap?: { Toast?: new (el: HTMLElement, o?: object) => { show(): void } } }).bootstrap?.Toast
  if (el && api) new api(el, { delay: 2600 }).show()
}

/** 【优化】路线生成等待态的骨架屏（shimmer 动画，样式见 style.scss） */
function buildSkeletonHtml(): string {
  const lines = Array.from({ length: 4 }, (_, i) => `<div class="skeleton-line mb-2" style="width:${88 - i * 12}%"></div>`).join('')
  return [0, 1, 2]
    .map(
      () => `<div class="card shadow-sm mb-4"><div class="card-body">
        <div class="skeleton-line mb-3" style="width:32%;height:16px"></div>${lines}
      </div></div>`,
    )
    .join('')
}

/** 【优化】把路线渲染成打印版行程单（逐日时间轴 + 合计，@media print 时独占页面） */
function fillPrintArea(route: Route): void {
  const daysHtml = route.days
    .map((day) => {
      const rows = day.spots
        .map(
          (spot, i) => `<tr>
            <td>${i + 1}</td><td>${spot.name}</td><td>${spot.district}</td>
            <td>${spot.duration} 小时</td><td>${spot.ticket ? '¥' + spot.ticket : '免费'}</td>
          </tr>`,
        )
        .join('')
      return `<h3>第 ${day.day} 天（${day.spots.length} 个景点 · 约 ${day.duration} 小时 · 门票 ¥${day.cost}）</h3>
        <table><thead><tr><th>#</th><th>景点</th><th>区域</th><th>建议时长</th><th>门票</th></tr></thead><tbody>${rows}</tbody></table>`
    })
    .join('')
  $('#print-area').html(`
    <h1>${route.name} · 行程单</h1>
    <p>出游人：${profile?.name ?? '—'} ｜ 匹配度 ${route.matchScore}% ｜ 门票合计 ¥${route.totalCost} ｜ 全程约 ${route.totalDistance} km ｜ 导出时间：${new Date().toLocaleString('zh-CN')}</p>
    ${daysHtml}
    <p class="print-footer">由「旅途推荐」智能路线生成 · 已按就近原则规划，少走回头路</p>
  `)
}
