/**
 * 智能路线页：生成三条策略路线、行程展示、收藏
 */
import $ from 'jquery'
import type { Route, DayPlan, Profile } from '../types'
import { storage } from '../storage'
import { getLatestProfile, getTagRanking, getPlayRanking } from '../profile'
import { generateRoutes, getStrategyDesc } from '../recommend'
import { PLAYS } from '../mockData'
import { isMapConfigured, mapUnavailableHtml } from '../amap'
import { mountRouteMapPanel, type RouteMapPanel } from '../routeMapPanel'
import { currentUser } from '../auth'

let currentRoutes: Route[] = []
let profile: Profile | null = null
let routeMapPanel: RouteMapPanel | null = null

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
    $('#route-results').fadeOut(150)
    $('#route-map-card').addClass('d-none')
    // 重新生成后旧路线已失效，销毁地图与切换按钮
    routeMapPanel?.destroy()
    routeMapPanel = null

    setTimeout(() => {
      currentRoutes = generateRoutes(profile!, storage.getSpots())
      storage.saveRoutes(currentRoutes)
      renderResults()
      $btn.prop('disabled', false).html('<i class="bi bi-magic me-1"></i>重新生成路线')
      $('#route-results').fadeIn(250)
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
}

/** 在地图卡片中渲染指定路线的行程轨迹（支持按天切换） */
function showRouteMap(route: Route): void {
  $('#route-map-card').removeClass('d-none')
  $('#route-map-name').text(route.name)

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
  const spotsHtml = day.spots
    .map((spot, i) => {
      const playBadges = (spot.plays ?? [])
        .map((p) => PLAYS.find((x) => x.id === p))
        .filter((p): p is NonNullable<typeof p> => Boolean(p))
        .slice(0, 3)
        .map((p) => `<span class="badge bg-info-subtle text-info-emphasis rounded-pill">${p.name}</span>`)
        .join(' ')
      const hot = spot.heat >= 4 ? '<i class="bi bi-fire text-danger ms-1" title="热门"></i>' : ''

      return `<div class="d-flex align-items-start gap-3 py-2 border-bottom">
        <span class="badge bg-primary rounded-circle flex-none" style="width:28px;height:28px;line-height:28px">${i + 1}</span>
        <div class="flex-grow-1">
          <div class="fw-semibold"><i class="bi ${spot.icon} text-${spot.theme} me-1"></i>${spot.name}${hot}</div>
          <div class="small text-muted">${spot.district} · 建议 ${spot.duration} 小时</div>
          <div class="small mt-1">${playBadges}</div>
        </div>
        <span class="badge bg-danger-subtle text-danger-emphasis">${spot.ticket ? '¥' + spot.ticket : '免费'}</span>
      </div>`
    })
    .join('')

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
      </div>
    </div>
  </div>`
}

function paceLabel(pace: Profile['pace']): string {
  return pace === 'relaxed' ? '轻松' : pace === 'intense' ? '紧凑' : '适中'
}
