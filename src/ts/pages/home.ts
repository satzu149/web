/**
 * 首页模块：数据概览、我的画像、热门玩法入口、城市定位/搜索（切换城市联动全局数据）
 */
import $ from 'jquery'
import { storage } from '../storage'
import { getTagRanking, getLatestProfile, getPlayRanking } from '../profile'
import { PLAYS } from '../mockData'
import { locateCurrentCity, searchCity, fetchCitySpots } from '../city'
import { isMapConfigured, renderCityMap, mapUnavailableHtml, resetMap } from '../amap'
import type { CityInfo } from '../types'

/** 城市地图清理函数（只有一个实例，切换城市时销毁旧的） */
let cleanupCityMap: (() => void) | null = null
/** 城市搜索防抖与并发序号 */
let citySearchTimer: number | undefined
let citySearchSeq = 0

export function initHome(): void {
  // 恢复上次选中的城市（默认广州），并把景点库对齐到该城市
  const saved = storage.getCity()
  if (saved && saved.name !== '广州市') {
    // 对齐景点库：内置城市直接切；非内置走 POI（异步，先渲染城市名）
    const builtin = storage.switchCitySpots(saved.name)
    if (!builtin) {
      fetchCitySpots(saved).then((spots) => {
        if (spots) storage.saveSpots(spots)
        renderAll()
      })
    }
  }
  renderAll()
  initCityPicker()
}

/** 按当前数据渲染首页主体（统计、画像、玩法、城市徽章） */
function renderAll(): void {
  const spots = storage.getSpots()
  const profiles = storage.getProfiles()
  const routes = storage.getRoutes()
  const favorites = storage.getFavorites()
  const city = storage.getCity()

  $('#stat-spots').text(spots.length)
  $('#stat-profiles').text(profiles.length)
  $('#stat-routes').text(routes.length)
  $('#stat-favorites').text(favorites.length)

  // hero 城市名
  const cityName = city?.name ?? '广州'
  $('#hero-city-name').text(cityName.replace(/市$/, ''))
  setCurrentCityBadge(cityName)

  // 渲染最新画像
  const profile = getLatestProfile(profiles)
  if (profile) {
    const ranking = getTagRanking(profile)
    const plays = getPlayRanking(profile)
    $('#home-profile-tags').html(
      ranking
        .map(
          (tag) => `<span class="badge bg-primary-subtle text-primary-emphasis rounded-pill px-3 py-2 me-2 mb-2">
            <i class="bi ${tag.icon} me-1"></i>${tag.name} <span class="opacity-75">×${tag.weight}</span></span>`,
        )
        .join(''),
    )
    $('#home-profile-plays').html(
      plays.length
        ? plays
            .map(
              (play) => `<span class="badge bg-info-subtle text-info-emphasis rounded-pill px-3 py-2 me-2 mb-2">
                <i class="bi ${play.icon} me-1"></i>${play.name}</span>`,
            )
            .join('')
        : '<span class="text-muted small">还没选玩法，去问卷里勾几个会更准。</span>',
    )
    $('#home-profile-summary').text(`${profile.name}，计划 ${profile.days} 天，预算 ¥${profile.budget}。`)
    $('#home-profile-empty').addClass('d-none')
    $('#home-profile-box').removeClass('d-none')
  } else {
    $('#home-profile-empty').removeClass('d-none')
    $('#home-profile-box').addClass('d-none')
  }

  // 热门玩法：按当前城市景点覆盖数排序
  const ranked = PLAYS.map((play) => ({
    ...play,
    count: spots.filter((s) => s.plays?.includes(play.id)).length,
  }))
    .filter((p) => p.count > 0)
    .sort((a, b) => b.count - a.count)

  $('#home-plays').html(
    ranked
      .map(
        (play) => `<a class="play-chip" href="/pages/spots/index.html?play=${play.id}" title="${play.desc}">
          <i class="bi ${play.icon}"></i><span>${play.name}</span><span class="play-chip-count">${play.count}</span>
        </a>`,
      )
      .join(''),
  )

  // 卡片依次淡入
  $('.home-card').css('opacity', 0).each(function (index) {
    $(this)
      .delay(index * 60)
      .animate({ opacity: 1 }, 260)
  })
}

/** 初始化首页城市定位 / 搜索（位置入口） */
function initCityPicker(): void {
  // 定位按钮
  $('#city-locate-btn').on('click', function () {
    const $btn = $(this)
    $btn.prop('disabled', true).html('<span class="spinner-border spinner-border-sm me-1"></span>定位中…')
    locateCurrentCity()
      .then((city) => {
        switchToCity(city)
        showCityNotice(`已定位到 ${city.name}${city.fromLocation ? '（本机位置）' : '（IP 定位）'}，景点与玩法已同步更新`)
      })
      .catch((err: Error) => {
        console.warn('[city] 定位失败：', err)
        showCityNotice(err.message || '定位失败，请用搜索框手动选择城市')
      })
      .finally(() => {
        $btn.prop('disabled', false).html('<i class="bi bi-crosshair"></i> 定位')
      })
  })

  // 搜索输入（防抖 + 实时联想下拉）
  $('#city-search-input')
    .on('input', function () {
      const kw = String($(this).val() ?? '')
      window.clearTimeout(citySearchTimer)
      if (!kw.trim()) {
        hideSuggest()
        return
      }
      citySearchTimer = window.setTimeout(() => runCitySearch(kw), 300)
    })
    .on('keydown', function (e) {
      if (e.key === 'Enter') {
        e.preventDefault()
        const kw = String($(this).val() ?? '').trim()
        if (!kw) return
        window.clearTimeout(citySearchTimer)
        runCitySearch(kw)
      }
    })
    .on('blur', () => {
      window.setTimeout(hideSuggest, 200)
    })

  // 收起城市地图
  $('#city-map-close').on('click', () => {
    $('#city-map-card').addClass('d-none')
    cleanupCityMap?.()
    cleanupCityMap = null
    const el = document.getElementById('city-map')
    if (el) resetMap(el)
  })
}

/** 执行城市搜索（带序号防止旧结果覆盖新结果） */
function runCitySearch(kw: string): void {
  const seq = ++citySearchSeq
  searchCity(kw)
    .then((cities) => {
      if (seq !== citySearchSeq) return
      renderSuggest(cities)
    })
    .catch((err: Error) => {
      if (seq !== citySearchSeq) return
      console.warn('[city] 搜索失败：', err)
      renderSuggest([])
    })
}

/** 渲染搜索联想下拉 */
function renderSuggest(cities: CityInfo[]): void {
  const $list = $('#city-search-suggest')
  if (!cities.length) {
    hideSuggest()
    return
  }
  $list
    .removeClass('d-none')
    .html(
      cities
        .map(
          (c) => `<button type="button" class="list-group-item list-group-item-action d-flex align-items-center gap-2 city-suggest-item"
              data-lng="${c.lng}" data-lat="${c.lat}" data-adcode="${c.adcode ?? ''}" data-name="${escapeHtml(c.name)}">
            <i class="bi bi-geo-alt text-primary"></i><span>${escapeHtml(c.name)}</span>
          </button>`,
        )
        .join(''),
    )

  // 选择联想项
  $list.off('click', '.city-suggest-item').on('click', '.city-suggest-item', function () {
    const city: CityInfo = {
      name: String($(this).data('name')),
      lng: Number($(this).data('lng')),
      lat: Number($(this).data('lat')),
      adcode: String($(this).data('adcode') ?? ''),
    }
    $('#city-search-input').val(city.name)
    hideSuggest()
    switchToCity(city)
    showCityNotice(`已切换到 ${city.name}，景点与玩法已同步更新`)
  })
}

function hideSuggest(): void {
  $('#city-search-suggest').addClass('d-none').empty()
}

/** 切换到城市：更新徽章/hero、切换景点库（内置直接切，非内置 POI 兜底）、渲染地图 */
function switchToCity(city: CityInfo): void {
  setCurrentCityBadge(city.name)
  $('#hero-city-name').text(city.name.replace(/市$/, ''))
  storage.setCity({ ...city, updatedAt: new Date().toISOString() })

  // 1) 内置城市：直接切景点库，同步首页统计与玩法
  const builtin = storage.switchCitySpots(city.name)
  if (builtin) {
    renderAll()
    renderCity(city)
    return
  }

  // 2) 非内置城市：POI 拉取兜底
  setCityMapLoading(true)
  fetchCitySpots(city)
    .then((spots) => {
      if (spots) {
        storage.saveSpots(spots)
        localStorage.removeItem('travel_routes')
        localStorage.removeItem('travel_favorites')
        renderAll()
      }
      renderCity(city)
    })
    .catch((err: Error) => {
      console.warn('[city] 景点拉取失败：', err)
      renderCity(city)
    })
}

/** 在城市地图卡片里渲染城市中心 */
function renderCity(city: CityInfo): void {
  const el = document.getElementById('city-map')
  if (!el) return

  $('#city-map-card').removeClass('d-none')
  $('#city-map-name').text(city.name)
  setCityMapLoading(true)

  if (!isMapConfigured()) {
    el.innerHTML = mapUnavailableHtml('MAP_KEY_NOT_CONFIGURED')
    setCityMapLoading(false)
    $('#city-map-card')[0]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    return
  }

  cleanupCityMap?.()
  cleanupCityMap = null
  el.innerHTML = ''

  renderCityMap(el, { name: city.name, lng: city.lng, lat: city.lat })
    .then((cleanup) => {
      cleanupCityMap = cleanup
      setCityMapLoading(false)
      $('#city-map-card')[0]?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
    .catch((err: Error) => {
      console.error('[city] 地图渲染失败：', err)
      el.innerHTML = mapUnavailableHtml(err.message)
      setCityMapLoading(false)
    })
}

function setCurrentCityBadge(name: string): void {
  $('#city-current-badge').html(`<i class="bi bi-pin me-1"></i>${escapeHtml(name)}`)
}

function setCityMapLoading(show: boolean): void {
  const $loading = $('#city-map-loading')
  if (show) $loading.removeClass('d-none').addClass('d-flex')
  else $loading.addClass('d-none').removeClass('d-flex')
}

/** 显示一条短暂的提示 */
function showCityNotice(msg: string): void {
  const $notice = $('#city-notice')
  if (!$notice.length) {
    $('<div class="alert alert-info alert-dismissible fade show small py-2 mt-2" role="alert" id="city-notice"></div>').insertAfter(
      '#city-search-wrap',
    )
  }
  $('#city-notice').html(`${escapeHtml(msg)}<button type="button" class="btn-close py-1" data-bs-dismiss="alert" aria-label="关闭"></button>`)
  window.setTimeout(() => $('#city-notice').remove(), 4000)
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)
}
