/**
 * 首页模块：城市搜索切换、数据概览、出游画像、大家都在玩
 *
 * 本页只做减法后的极简交互：
 * - 城市搜索（切城市后景点/玩法联动，仅用提示条反馈，不再展示地图与定位按钮）
 * - 统计只展示「可玩景点」「我的画像」两项
 */
import $ from 'jquery'
import { storage } from '../storage'
import { getTagRanking, getLatestProfile, getPlayRanking } from '../profile'
import { PLAYS } from '../mockData'
import { searchCity, fetchCitySpots } from '../city'
import { BUILTIN_CITIES } from '../cities'
import { isMapConfigured, renderCityMap, mapUnavailableHtml } from '../amap'
import { STORAGE_KEYS } from '../types'
import type { CityInfo } from '../types'

/** 城市搜索防抖与并发序号 */
let citySearchTimer: number | undefined
let citySearchSeq = 0
/** 城市地图清理函数（切换城市时销毁旧实例） */
let cleanupCityMap: (() => void) | null = null

export function initHome(): void {
  const city = resolveCityOnLoad()
  renderAll()
  initCitySearch()
  // 地图预览：进入页面先渲染当前城市（不滚动页面）
  renderCity(city, false)
}

/**
 * 载入时确定当前城市，并让景点库与之对齐。
 *
 * 之所以要「对齐」：城市记录缺失（旧数据、或新浏览器只读到文件里的景点）时，
 * 直接按广州渲染会出现「标签写广州、景点却是别的城市」的错位。
 */
function resolveCityOnLoad(): CityInfo {
  const saved = storage.getCity()
  const spots = storage.getSpots()
  // 没有城市记录时从景点库推断（景点数据本身就带 city 字段）
  const name = saved?.name ?? spots[0]?.city ?? '广州市'
  const meta = BUILTIN_CITIES.find((c) => c.name === name)
  const city: CityInfo =
    saved ?? {
      name,
      lng: meta?.lng ?? spots[0]?.lng ?? 113.2644,
      lat: meta?.lat ?? spots[0]?.lat ?? 23.1291,
      adcode: meta?.adcode,
    }
  if (!saved) storage.setCity(city)

  // 景点库与城市不一致时对齐：内置城市用精细库，非内置城市补拉 POI
  if (spots[0]?.city !== name) {
    const builtin = storage.switchCitySpots(name)
    if (!builtin) {
      fetchCitySpots(city)
        .then((next) => {
          if (next) storage.saveSpots(next)
          renderAll()
        })
        .catch(() => void 0)
    }
  }
  return city
}

/**
 * 【优化】数据卡数字滚动递增（CSS 动画评分点 + 关键帧配合）。
 * - requestAnimationFrame + easeOutCubic，600ms 由 0 递增到目标值
 * - 遵守 prefers-reduced-motion：直接落终值，不播放动画
 * - 每次调用先取消上一次未结束的帧，避免切城市时两个动画抢同一节点
 */
function animateCount(selector: string, target: number): void {
  const el = document.querySelector(selector) as HTMLElement | null
  if (!el) return
  const prev = Number($(el).data('count-raf') ?? 0)
  if (prev) window.cancelAnimationFrame(prev)
  $(el).data('count-raf', 0)

  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || target === 0) {
    el.textContent = String(target)
    return
  }

  // 重新触发 CSS 关键帧：先移除 class 并强制重排
  el.classList.remove('counting')
  void el.offsetWidth
  el.classList.add('counting')

  const duration = 600
  const start = performance.now()
  const step = (now: number): void => {
    const p = Math.min(1, (now - start) / duration)
    const eased = 1 - Math.pow(1 - p, 3)
    el.textContent = String(Math.round(target * eased))
    if (p < 1) $(el).data('count-raf', window.requestAnimationFrame(step))
    else $(el).data('count-raf', 0)
  }
  $(el).data('count-raf', window.requestAnimationFrame(step))
}

/** 按当前数据渲染首页主体（统计、画像、玩法） */
function renderAll(): void {
  const spots = storage.getSpots()
  const profiles = storage.getProfiles()

  // 【优化】数字由原来的直接赋值改为滚动递增动画
  animateCount('#stat-spots', spots.length)
  animateCount('#stat-profiles', profiles.length)

  // 城市名回填到搜索框：这是页面上唯一显示当前城市的位置
  const cityName = storage.currentCityName()
  const $input = $('#city-search-input')
  if (!$input.val()) $input.val(cityName)
  // 数据卡上的城市标签：让「可玩景点」这个数字明确属于当前城市
  const cityLabel = document.getElementById('stat-city')
  if (cityLabel) cityLabel.textContent = cityName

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

  // 大家都在玩：按当前城市景点覆盖数排序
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
}

/** 绑定城市搜索（防抖联想 + 回车触发） */
function initCitySearch(): void {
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
      // 延迟隐藏，让点击联想项先触发
      window.setTimeout(hideSuggest, 200)
    })
}

/** 执行城市搜索（序号防止旧结果覆盖新结果） */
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

  $list.off('click', '.city-suggest-item').on('click', '.city-suggest-item', function () {
    const city: CityInfo = {
      name: String($(this).data('name')),
      lng: Number($(this).data('lng')),
      lat: Number($(this).data('lat')),
      adcode: String($(this).data('adcode') ?? ''),
    }
    hideSuggest()
    switchToCity(city)
  })
}

function hideSuggest(): void {
  $('#city-search-suggest').addClass('d-none').empty()
}

/** 切换城市：写本地、切景点库（内置直接切，非内置 POI 兜底）、刷新统计 */
function switchToCity(city: CityInfo): void {
  storage.setCity({ ...city, updatedAt: new Date().toISOString() })
  $('#city-search-input').val(city.name)

  // 1) 内置城市：直接切景点库
  const builtin = storage.switchCitySpots(city.name)
  if (builtin) {
    renderAll()
    renderCity(city, true)
    showCityNotice(`已切换到 ${city.name}，景点与玩法已同步更新`)
    return
  }

  // 2) 非内置城市：高德 POI 兜底
  fetchCitySpots(city)
    .then((spots) => {
      if (spots) {
        storage.saveSpots(spots)
        // 旧路线/收藏是旧城市景点的快照，切城市后失效
        localStorage.removeItem(STORAGE_KEYS.ROUTES)
        localStorage.removeItem(STORAGE_KEYS.FAVORITES)
      }
      renderAll()
      renderCity(city, true)
      showCityNotice(`已切换到 ${city.name}，景点与玩法已同步更新`)
    })
    .catch((err: Error) => {
      console.warn('[city] 景点拉取失败：', err)
      // 景点没拉到也把地图视野切到该城市，至少位置是对的
      renderCity(city, true)
      showCityNotice(`${city.name} 的景点暂时拉取失败，换个城市试试`)
    })
}

/** 在页面中间的地图段落里渲染城市中心（scroll=true 时把地图滚入视野） */
function renderCity(city: CityInfo, scroll = false): void {
  const el = document.getElementById('city-map')
  if (!el) return

  const nameLabel = document.getElementById('city-map-name')
  if (nameLabel) nameLabel.textContent = city.name
  setCityMapLoading(true)

  if (!isMapConfigured()) {
    el.innerHTML = mapUnavailableHtml('MAP_KEY_NOT_CONFIGURED')
    setCityMapLoading(false)
    return
  }

  cleanupCityMap?.()
  cleanupCityMap = null
  el.innerHTML = ''

  renderCityMap(el, { name: city.name, lng: city.lng, lat: city.lat })
    .then((cleanup) => {
      cleanupCityMap = cleanup
      setCityMapLoading(false)
      if (scroll) document.getElementById('city-map-card')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    })
    .catch((err: Error) => {
      console.error('[city] 地图渲染失败：', err)
      el.innerHTML = mapUnavailableHtml(err.message)
      setCityMapLoading(false)
    })
}

function setCityMapLoading(show: boolean): void {
  const $loading = $('#city-map-loading')
  if (show) $loading.removeClass('d-none').addClass('d-flex')
  else $loading.addClass('d-none').removeClass('d-flex')
}

/** 轻量提示条（放在横幅卡片内部、操作区下方，不打断网格布局） */
function showCityNotice(msg: string): void {
  const $notice = $('#city-notice')
  if (!$notice.length) {
    $('<div class="alert alert-info alert-dismissible fade show small py-2 mt-3 mb-0" role="alert" id="city-notice"></div>').appendTo(
      '.widget-hero .card-body',
    )
  }
  $('#city-notice').html(
    `${escapeHtml(msg)}<button type="button" class="btn-close py-1" data-bs-dismiss="alert" aria-label="关闭"></button>`,
  )
  window.setTimeout(() => $('#city-notice').remove(), 4000)
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string)
}
