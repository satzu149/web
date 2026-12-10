/**
 * 景点浏览页：列表渲染、标签筛选、搜索、详情弹窗
 * 【优化】新增「排序方式」：综合 / 评分最高 / 门票最低 / 距市中心最近（Haversine 直线距离）
 */
import $ from 'jquery'
import type { Spot } from '../types'
import { TAGS, PLAYS } from '../mockData'
import { storage } from '../storage'
import { isMapConfigured, renderSpotMap, mapUnavailableHtml, resetMap } from '../amap'
import { distanceKm } from '../recommend'

let allSpots: Spot[] = []
let activeTag = 'all'
let activePlay = 'all'
let keyword = ''
/** 【优化】当前排序方式（default / rating / ticket / distance） */
let activeSort = 'default'
let mapRenderSeq = 0

export function initSpots(): void {
  allSpots = storage.getSpots()

  // 标题城市名跟随当前城市（城市记录缺失时用景点库自身的 city，避免标签与数据错位）
  $('#spots-city-name').text(storage.currentCityName().replace(/市$/, ''))

  // 支持从首页玩法入口带入 ?play=citywalk
  const initialPlay = new URLSearchParams(location.search).get('play')
  if (initialPlay && PLAYS.some((p) => p.id === initialPlay)) activePlay = initialPlay

  // 渲染偏好筛选
  $('#filter-tags').html(
    `<button type="button" class="btn btn-sm btn-primary filter-btn active" data-tag="all">全部 <span class="badge bg-light text-dark">${allSpots.length}</span></button>` +
      TAGS.map((tag) => {
        const count = allSpots.filter((s) => s.tags.includes(tag.id)).length
        return `<button type="button" class="btn btn-sm btn-outline-secondary filter-btn" data-tag="${tag.id}">
          <i class="bi ${tag.icon} me-1"></i>${tag.name} <span class="badge bg-secondary-subtle text-secondary-emphasis">${count}</span>
        </button>`
      }).join(''),
  )

  // 渲染玩法筛选
  $('#filter-plays').html(
    `<button type="button" class="btn btn-sm btn-info play-filter-btn ${activePlay === 'all' ? 'active' : ''}" data-play="all">全部玩法</button>` +
      PLAYS.map((play) => {
        const count = allSpots.filter((s) => s.plays?.includes(play.id)).length
        const active = activePlay === play.id
        return `<button type="button" class="btn btn-sm ${active ? 'btn-info' : 'btn-outline-info'} play-filter-btn" data-play="${play.id}" title="${play.desc}">
          <i class="bi ${play.icon} me-1"></i>${play.name} <span class="badge bg-light text-dark">${count}</span>
        </button>`
      }).join(''),
  )

  // 偏好筛选点击（jQuery 事件 + 动画）
  $(document).on('click', '.filter-btn', function () {
    activeTag = String($(this).data('tag'))
    $('.filter-btn').removeClass('active btn-primary').addClass('btn-outline-secondary')
    $(this).addClass('active btn-primary').removeClass('btn-outline-secondary')
    renderSpots()
  })

  // 玩法筛选点击
  $(document).on('click', '.play-filter-btn', function () {
    activePlay = String($(this).data('play'))
    $('.play-filter-btn').removeClass('active btn-info').addClass('btn-outline-info')
    $(this).addClass('active btn-info').removeClass('btn-outline-info')
    renderSpots()
  })

  // 搜索输入
  $('#spot-search').on('input', function () {
    keyword = String($(this).val() ?? '').trim().toLowerCase()
    renderSpots()
  })

  // 【优化】排序方式点击（与筛选按钮同一套 active 样式逻辑）
  $(document).on('click', '.sort-btn', function () {
    activeSort = String($(this).data('sort'))
    $('.sort-btn').removeClass('active btn-primary').addClass('btn-outline-secondary')
    $(this).addClass('active btn-primary').removeClass('btn-outline-secondary')
    renderSpots()
  })

  // 详情弹窗：点击卡片查看按钮
  $(document).on('click', '.btn-detail', function () {
    const id = String($(this).data('id'))
    const spot = allSpots.find((s) => s.id === id)
    if (!spot) return
    $('#detail-title').text(spot.name)
    $('#detail-body').html(buildDetailHtml(spot))
    const modalEl = document.getElementById('spot-detail-modal')
    if (modalEl) {
      const api = (window as unknown as {
        bootstrap: { Modal: new (el: HTMLElement) => { show(): void } }
      }).bootstrap.Modal
      new api(modalEl).show()
    }
  })

  initMap()
  renderSpots()
}

/** 初始化地图：仅做配置检查；实际渲染由 renderSpots() 统一触发，避免重复创建 */
function initMap(): void {
  const $map = $('#spot-map')
  if (!isMapConfigured()) {
    $map.html(mapUnavailableHtml('MAP_KEY_NOT_CONFIGURED'))
    $('#map-status').removeClass('bg-primary-subtle text-primary-emphasis').addClass('bg-secondary-subtle text-secondary-emphasis').text('地图未配置')
  }
}

/** 按当前景点列表刷新地图 */
function updateMap(spots: Spot[]): void {
  const el = document.getElementById('spot-map')
  if (!el || !isMapConfigured()) return
  // 复用同一地图实例，旧覆盖物由 renderSpotMap 内部统一清理
  // 用序号防止竞态：SDK 异步加载期间可能被多次调用（初始化 + 筛选联动），
  // 只有最后一次调用的渲染结果才允许写入，避免旧的失败回调覆盖已成功的地图。
  const seq = ++mapRenderSeq
  renderSpotMap(el, spots, (spot) => {
    // 点击地图标记时高亮对应卡片
    $(`.spot-card[data-id="${spot.id}"]`).addClass('border-primary')
    setTimeout(() => $(`.spot-card[data-id="${spot.id}"]`).removeClass('border-primary'), 1500)
  })
    .then(() => {
      if (seq !== mapRenderSeq) return
      $('#map-status').removeClass('bg-secondary-subtle').addClass('bg-primary-subtle text-primary-emphasis').text('地图已加载')
    })
    .catch((err: Error) => {
      if (seq !== mapRenderSeq) return
      console.error('[spot-map] 渲染失败：', err)
      resetMap(el)
      $(el).html(mapUnavailableHtml(err.message))
      $('#map-status').addClass('bg-secondary-subtle').text('地图加载失败')
    })
}

/** 根据筛选条件渲染景点卡片 */
function renderSpots(): void {
  const list = allSpots.filter((spot) => {
    const tagOk = activeTag === 'all' || spot.tags.includes(activeTag)
    const playOk = activePlay === 'all' || (spot.plays ?? []).includes(activePlay)
    const keywordOk =
      !keyword ||
      spot.name.toLowerCase().includes(keyword) ||
      spot.city.includes(keyword) ||
      spot.district.includes(keyword) ||
      spot.tags.some((t) => TAGS.find((tag) => tag.id === t)?.name.includes(keyword)) ||
      (spot.plays ?? []).some((p) => PLAYS.find((play) => play.id === p)?.name.includes(keyword))
    return tagOk && playOk && keywordOk
  })

  // 【优化】按当前排序方式排序（在筛选结果副本上排序，不改原始数据顺序）
  const city = storage.getCity()
  const distTo = (s: Spot): number => (city ? distanceKm(s, city) : 0)
  if (activeSort === 'rating') list.sort((a, b) => b.rating - a.rating)
  else if (activeSort === 'ticket') list.sort((a, b) => a.ticket - b.ticket)
  else if (activeSort === 'distance' && city) list.sort((a, b) => distTo(a) - distTo(b))

  $('#spot-count').text(list.length)
  const $grid = $('#spot-grid')
  $grid.fadeOut(120, () => {
    $grid.html(
      list.length
        ? list.map(buildCardHtml).join('')
        : '<div class="col-12"><div class="alert alert-info">没有符合条件的景点，试试更换筛选条件。</div></div>',
    )
    $grid.fadeIn(180)
    updateMap(list)
  })
}

/** 单个景点卡片 */
function buildCardHtml(spot: Spot): string {
  const tagBadges = spot.tags
    .map((t) => {
      const tag = TAGS.find((x) => x.id === t)
      return tag ? `<span class="badge bg-secondary-subtle text-secondary-emphasis rounded-pill">${tag.name}</span>` : ''
    })
    .join(' ')

  const playBadges = (spot.plays ?? [])
    .map((p) => {
      const play = PLAYS.find((x) => x.id === p)
      return play
        ? `<a class="badge bg-info-subtle text-info-emphasis rounded-pill text-decoration-none" href="/pages/spots/index.html?play=${play.id}"><i class="bi ${play.icon} me-1"></i>${play.name}</a>`
        : ''
    })
    .join(' ')

  const hot = spot.heat >= 4 ? '<span class="badge bg-danger ms-1" title="当下热门"><i class="bi bi-fire"></i></span>' : ''

  // 【优化】按距离排序时在卡片上显示与市中心的直线距离，让排序结果可感知
  const city = storage.getCity()
  const distanceLine =
    activeSort === 'distance' && city
      ? `<div class="small text-muted mb-2"><i class="bi bi-signpost me-1"></i>距${city.name}中心约 ${distanceKm(spot, city).toFixed(1)} km</div>`
      : ''

  return `<div class="col-md-6 col-lg-4">
    <div class="card h-100 shadow-sm spot-card" data-id="${spot.id}">
      <div class="card-header d-flex align-items-center justify-content-between bg-${spot.theme}-subtle">
        <span class="text-${spot.theme}"><i class="bi ${spot.icon} fs-4"></i></span>
        <span class="badge bg-warning text-dark"><i class="bi bi-star-fill me-1"></i>${spot.rating}${hot}</span>
      </div>
      <div class="card-body d-flex flex-column">
        <h5 class="card-title mb-1">${spot.name}</h5>
        <p class="card-text text-muted small mb-2"><i class="bi bi-geo-alt me-1"></i>${spot.city} · ${spot.district}</p>
        ${distanceLine}
        <div class="mb-1">${tagBadges}</div>
        <div class="mb-2 d-flex flex-wrap gap-1">${playBadges}</div>
        <p class="card-text small flex-grow-1">${spot.desc}</p>
        <div class="d-flex justify-content-between align-items-center mt-3">
          <span class="fw-bold text-danger">${spot.ticket ? '¥' + spot.ticket : '免费'}<small class="text-muted fw-normal"> /人</small></span>
          <button class="btn btn-sm btn-outline-primary btn-detail" data-id="${spot.id}">
            查看详情 <i class="bi bi-arrow-right"></i>
          </button>
        </div>
      </div>
    </div>
  </div>`
}

/** 详情弹窗内容 */
function buildDetailHtml(spot: Spot): string {
  const tagBadges = spot.tags
    .map((t) => {
      const tag = TAGS.find((x) => x.id === t)
      return tag
        ? `<span class="badge bg-primary-subtle text-primary-emphasis rounded-pill px-3 py-2 me-2 mb-2"><i class="bi ${tag.icon} me-1"></i>${tag.name}</span>`
        : ''
    })
    .join('')

  const playBadges = (spot.plays ?? [])
    .map((p) => {
      const play = PLAYS.find((x) => x.id === p)
      return play
        ? `<span class="badge bg-info-subtle text-info-emphasis rounded-pill px-3 py-2 me-2 mb-2"><i class="bi ${play.icon} me-1"></i>${play.name}</span>`
        : ''
    })
    .join('')

  return `<div class="row g-3">
    <div class="col-12"><p class="mb-0">${spot.desc}</p></div>
    <div class="col-md-6"><strong>所在区域：</strong>${spot.city} · ${spot.district}</div>
    <div class="col-md-6"><strong>详细地址：</strong>${spot.address ?? '—'}</div>
    <div class="col-md-6"><strong>坐标（GCJ-02）：</strong>${spot.lng.toFixed(6)}, ${spot.lat.toFixed(6)}</div>
    <div class="col-md-6"><strong>门票价格：</strong><span class="text-danger fw-bold">${spot.ticket ? '¥' + spot.ticket : '免费'}</span> / 人</div>
    <div class="col-md-6"><strong>建议时长：</strong>${spot.duration} 小时</div>
    <div class="col-md-6"><strong>综合评分：</strong><i class="bi bi-star-fill text-warning"></i> ${spot.rating} / 5</div>
    <div class="col-12"><hr class="my-2" /><strong>可玩玩法</strong><div class="mt-2">${playBadges || '<span class="text-muted small">暂无</span>'}</div></div>
    <div class="col-12"><hr class="my-2" /><strong>偏好标签</strong><div class="mt-2">${tagBadges}</div></div>
  </div>`
}
