/**
 * 高德地图（AMap）加载与渲染封装
 *
 * 【重要】API key 配置说明：
 * 1. 复制 .env.example 为 .env.local，填入高德开放平台申请的 key 与安全密钥
 * 2. key 通过 Vite 环境变量注入（.env.local 已 gitignore，不会进入公开仓库）
 * 3. 未配置环境变量时会显示友好降级提示，其余功能不受影响
 *
 * 合规说明：
 * - 使用 GCJ-02 坐标系（高德地图标准）
 * - 仅做景点位置展示与行程轨迹可视化，不涉及订票/交易/个人位置采集
 * - key 由使用者自行申请，务必在高德后台配置 Referer 白名单防止被盗用
 */

import type { Spot, Route } from './types'
import { distanceKm } from './recommend'

/**
 * 从 Vite 环境变量读取（必须用 import.meta.env.XXX 静态写法，Vite 才能在构建时替换）
 * 类型声明见 src/vite-env.d.ts
 */
const PLACEHOLDER = '请到高德开放平台(console.amap.com)自行申请 Web端JS API key 并替换此占位符'
const AMAP_KEY = import.meta.env.VITE_AMAP_KEY?.trim() || PLACEHOLDER
/** 安全密钥可为空：部分旧 key 未启用安全密钥，此时不应设置 _AMapSecurityConfig */
const AMAP_SECURITY_CODE = import.meta.env.VITE_AMAP_SECURITY_CODE?.trim() || ''

/** 高德 JS API 版本（含行政区划查询、地理编码、城市定位插件，供城市选择/搜索使用） */
const AMAP_JS_URL =
  'https://webapi.amap.com/maps?v=2.0&key=' +
  encodeURIComponent(AMAP_KEY) +
  // 【优化】追加 AMap.Driving：行程时间轴上标注相邻景点的驾车距离/通勤时间
  '&plugin=AMap.DistrictSearch,AMap.Geocoder,AMap.CitySearch,AMap.PlaceSearch,AMap.Driving'

/** 全局 AMap 类型声明（避免引入 @types，SDK 运行时从 CDN 加载） */
declare global {
  interface Window {
    AMap?: AmapNamespace
    _AMapSecurityConfig?: { securityJsCode: string }
  }
}

/** 城市选择/搜索所需的插件（插件通过 &plugin= 参数按需加载） */
interface AmapDistrictSearchResult {
  status: string
  info: string
  /** 行政区划列表 */
  districtList: AmapDistrict[]
}

interface AmapDistrict {
  adcode: string
  name: string
  level: string
  center?: { lng: number; lat: number }
  citycode?: string
  districts?: AmapDistrict[]
}

interface AmapGeocodeResult {
  status: string
  info: string
  geocodes: Array<{
    location: { lng: number; lat: number }
    city?: unknown
    [key: string]: unknown
  }>
}

/** 高德地图 SDK 的最小化类型定义 */
export interface AmapNamespace {
  Map: new (el: HTMLElement, options: Record<string, unknown>) => AmapMap
  Marker: new (options: Record<string, unknown>) => unknown
  Polyline: new (options: Record<string, unknown>) => AmapOverlay
  InfoWindow: new (options: Record<string, unknown>) => AmapInfoWindow
  MarkerClusterer?: new (map: AmapMap, markers: unknown[], options?: Record<string, unknown>) => unknown
  Bounds: new (southWest: [number, number], northEast: [number, number]) => unknown
  /** 行政区划查询插件 */
  DistrictSearch?: new (options: Record<string, unknown>) => AmapDistrictSearchService
  /** 地理编码/逆地理编码插件 */
  Geocoder?: new (options?: Record<string, unknown>) => AmapGeocoderService
  /** IP 城市定位插件（无需用户授权） */
  CitySearch?: new () => AmapCitySearchService
  /** 地点搜索（POI）插件，用于非内置城市的景点兜底拉取 */
  PlaceSearch?: new (options: Record<string, unknown>) => AmapPlaceSearchService
  /** 【优化】驾车路径规划插件：计算相邻景点真实通勤距离/时长 */
  Driving?: new (options?: Record<string, unknown>) => AmapDrivingService
}

/** 【优化】驾车路径规划服务（plugin=AMap.Driving 加载后可用） */
interface AmapDrivingService {
  /** origin/destination 为 [lng, lat]；status 为 complete 时 result.routes 含备选路线 */
  search: (
    origin: [number, number],
    destination: [number, number],
    callback: (status: string, result: AmapDrivingResult) => void,
  ) => void
}

/** 【优化】驾车路径规划结果：只取第一条路线的距离（米）与时间（秒） */
interface AmapDrivingResult {
  routes?: Array<{ distance: number; time: number }>
}

interface AmapPlaceSearchService {
  /** 搜索 POI；status 为 complete 时 result.poiList.pois 含结果 */
  search: (keyword: string, callback: (status: string, result: AmapPlaceSearchResult) => void) => void
}

interface AmapPlaceSearchResult {
  poiList?: {
    pois?: Array<{
      id: string
      name: string
      location: { lng: number; lat: number }
      address?: string
      [key: string]: unknown
    }>
  }
}

interface AmapCitySearchService {
  /** 按 IP 定位当前城市；status 为 complete 时 result 含 city/info */
  getLocalCity: (callback: (status: string, result: AmapCitySearchResult) => void) => void
}

interface AmapCitySearchResult {
  city: string
  province?: string
  info?: string
  adcode?: string
  rectangle?: string
  center?: [number, number]
}

interface AmapDistrictSearchService {
  /** 按关键词搜索行政区划；level 取 city 或 district；回调的第一个参数是 status */
  search: (
    keyword: string,
    callback: (status: string, result: AmapDistrictSearchResult) => void,
  ) => void
}

interface AmapGeocoderService {
  /** 地址→坐标（地理编码） */
  getLocation: (
    address: string,
    callback: (status: string, result: AmapGeocodeResult) => void,
  ) => void
}

interface AmapMap {
  add: (obj: unknown) => void
  remove: (obj: unknown) => void
  clearMap: () => void
  // 高德 JS API 2.0：setFitView(overlays, immediately, avoid, maxZoom)
  // avoid 为 [左, 上, 右, 下] 的像素边距数组（1.x 才是对象）
  setFitView: (overlays?: unknown[], immediately?: boolean, avoid?: number[], maxZoom?: number) => void
  /** 按经纬度包围盒定位视野，比 setFitView 更可靠 */
  setBounds?: (bounds: unknown, immediately?: boolean, avoid?: number[]) => void
  setZoom: (zoom: number) => void
  setZoomAndCenter?: (zoom: number, center: [number, number], immediately?: boolean) => void
  resize?: () => void
  on?: (event: string, cb: () => void) => void
  destroy?: () => void
}

/** 广州市中心（GCJ-02） */
const MAP_CENTER: [number, number] = [113.2644, 23.1291]

/**
 * 每个容器只创建一次地图实例。
 * 之前每次刷新列表都 new AMap.Map，旧实例只 clearMap 没有销毁，
 * 多个地图容器叠加在同一个 div 里，导致底图灰白、视野错乱、标记挤成一团。
 */
const mapCache = new WeakMap<HTMLElement, AmapMap>()

/**
 * 每次渲染都销毁旧实例并重建。
 * 实测同一实例在 clearMap/remove 后再次 add 会偶发 `Pixel(NaN, NaN)`，
 * 重建能保证投影与覆盖物状态干净；容器内的旧 DOM 也一并清空。
 */
function createMap(AMap: AmapNamespace, container: HTMLElement): AmapMap {
  const previous = mapCache.get(container)
  if (previous) {
    try {
      previous.destroy?.()
    } catch {
      /* 实例已失效时忽略 */
    }
    mapCache.delete(container)
    container.innerHTML = ''
  }
  const map = new AMap.Map(container, {
    zoom: 11,
    center: MAP_CENTER,
    viewMode: '2D',
  })
  mapCache.set(container, map)
  return map
}

/**
 * 等待地图首帧就绪（DOM 与投影计算完成）后再添加覆盖物。
 * 若在投影未就绪时 add，高德计算标记像素坐标会得到 NaN，抛
 * `Invalid Object: Pixel(NaN, NaN)`，导致整个地图渲染失败。
 */
function waitForMapReady(map: AmapMap, container: HTMLElement): Promise<void> {
  return new Promise<void>((resolve) => {
    let settled = false
    const done = (): void => {
      if (settled) return
      settled = true
      resolve()
    }
    map.on?.('complete', done)
    // 实测高德 2.0 在容器尺寸就绪后仍需约半秒完成投影初始化，
    // 过早 add 会算出 NaN 像素；这里以 600ms 兜底，complete 提前触发则更早。
    const start = Date.now()
    const tick = (): void => {
      if (settled) return
      if (container.offsetWidth > 0 && container.offsetHeight > 0 && Date.now() - start >= 600) {
        done()
        return
      }
      requestAnimationFrame(tick)
    }
    requestAnimationFrame(tick)
    // 兜底：complete 与轮询都未触发时不至于永久等待
    setTimeout(done, 1500)
  })
}

/**
 * 等容器具备真实尺寸后再自适应视野。
 * 若在布局完成前调用，高德会按 0 尺寸计算，表现为底图不显示、标记集中在一小块。
 */
function fitViewWhenReady(
  map: AmapMap,
  container: HTMLElement,
  spots: Spot[],
  tries = 0,
): void {
  if (!spots.length) return
  if (container.offsetWidth > 0 && container.offsetHeight > 0) {
    requestAnimationFrame(() => {
      const lngs = spots.map((s) => s.lng)
      const lats = spots.map((s) => s.lat)
      const minLng = Math.min(...lngs)
      const maxLng = Math.max(...lngs)
      const minLat = Math.min(...lats)
      const maxLat = Math.max(...lats)
      const AMap = window.AMap
      if (!AMap) return
      // 单天行程点位集中时包围盒会退化成一条线甚至一个点，
      // setBounds 会把地图放到最大级别（只剩一个街区），这里用最小跨度兜底
      const cLng = (minLng + maxLng) / 2
      const cLat = (minLat + maxLat) / 2
      const halfLng = Math.max((maxLng - minLng) / 2, 0.008)
      const halfLat = Math.max((maxLat - minLat) / 2, 0.008)
      // setFitView 对数组坐标的标记经常算不出边界，直接用经纬度包围盒更稳
      const bounds = new AMap.Bounds([cLng - halfLng, cLat - halfLat], [cLng + halfLng, cLat + halfLat])
      if (map.setBounds) {
        map.setBounds(bounds, true, [60, 60, 60, 60])
      } else {
        map.setFitView(undefined, true)
      }
    })
    return
  }
  if (tries >= 30) return
  requestAnimationFrame(() => fitViewWhenReady(map, container, spots, tries + 1))
}

interface AmapOverlay {
  setMap: (map: AmapMap | null) => void
}

interface AmapInfoWindow {
  open: (map: AmapMap, position: unknown) => void
  close: () => void
  setContent: (content: string) => void
}

let loadPromise: Promise<AmapNamespace> | null = null

/** 是否已配置真实 key（占位符未替换时为 false） */
export function isMapConfigured(): boolean {
  return !AMAP_KEY.startsWith('请到')
}

/**
 * 加载高德地图 SDK（单例，重复调用复用同一 Promise）
 */
export function loadAMap(): Promise<AmapNamespace> {
  if (window.AMap) return Promise.resolve(window.AMap)
  if (loadPromise) return loadPromise

  loadPromise = new Promise<AmapNamespace>((resolve, reject) => {
    if (!isMapConfigured()) {
      reject(new Error('MAP_KEY_NOT_CONFIGURED'))
      return
    }
    // 安全密钥：仅当配置了有效值时才设置（无安全密钥的 key 设置占位符反而会导致 INVALID_USER_SCODE）
    if (AMAP_SECURITY_CODE) {
      window._AMapSecurityConfig = { securityJsCode: AMAP_SECURITY_CODE }
    }
    const script = document.createElement('script')
    script.src = AMAP_JS_URL
    script.async = true
    script.onload = () => {
      if (window.AMap) resolve(window.AMap)
      else reject(new Error('AMap SDK 加载失败'))
    }
    script.onerror = () => reject(new Error('AMap SDK 网络加载失败，请检查网络与 key 配置'))
    document.head.appendChild(script)
  })
  return loadPromise
}

/** 生成景点标记（带编号与配色） */
function makeMarker(AMap: AmapNamespace, spot: Spot, index: number): unknown {
  const color = ['#7c6cf0', '#5a9bf0', '#fd7e14'][index % 3]
  return new AMap.Marker({
    position: [spot.lng, spot.lat],
    title: spot.name,
    label: {
      content: `<div style="background:${color};color:#fff;border-radius:50%;width:22px;height:22px;line-height:22px;text-align:center;font-size:12px;font-weight:bold;box-shadow:0 2px 6px rgba(0,0,0,.3)">${index + 1}</div>`,
      direction: 'top',
    },
  })
}

/** 在容器中渲染景点散点地图；返回清理函数 */
export async function renderSpotMap(
  container: HTMLElement,
  spots: Spot[],
  onMarkerClick?: (spot: Spot) => void,
): Promise<() => void> {
  const AMap = await loadAMap()
  const map = createMap(AMap, container)
  await waitForMapReady(map, container)

  const infoWindow = new AMap.InfoWindow({
    isCustom: false,
    offset: [0, -24],
  })

  const markers: unknown[] = []
  spots.forEach((spot, i) => {
    const marker = makeMarker(AMap, spot, i)
    marker && markers.push(marker)
    ;(marker as { on?: (e: string, cb: () => void) => void })?.on?.('click', () => {
      const content = `<div style="padding:8px 12px;min-width:180px">
        <strong style="font-size:14px">${spot.name}</strong><br/>
        <span style="color:#888;font-size:12px">${spot.city} · ${spot.district} · ${spot.address}</span><br/>
        <span style="color:#dc3545;font-weight:bold">¥${spot.ticket}</span>
        <span style="color:#888;font-size:12px"> · ${spot.duration}小时 · ★${spot.rating}</span>
      </div>`
      infoWindow.setContent?.(content)
      infoWindow.open(map, [spot.lng, spot.lat])
      onMarkerClick?.(spot)
    })
  })

  map.add(markers)
  fitViewWhenReady(map, container, spots)

  // 地图实例由 createMap 统一销毁，这里只需关闭信息窗
  return () => {
    infoWindow.close()
  }
}

/** 每日行程轨迹配色（与页面主题一致，供地图与图例共用） */
export const DAY_COLORS = ['#7c6cf0', '#5a9bf0', '#fd7e14', '#6f42c1', '#dc3545']

/**
 * 行程地图控制器。
 * 路线一次渲染完成后，可通过 showDay 切换「只看某一天」/「看全部」，
 * 无需重建地图实例，避免切换时的白屏闪烁。
 */
export interface RouteMapHandle {
  /** 只显示指定天（0 起）；传 null 显示全部并按整体范围缩放视野 */
  showDay: (dayIndex: number | null) => void
  /** 容器尺寸变化（如全屏、窗口缩放）后重算地图尺寸并重新适配视野 */
  resize: () => void
  /** 销毁地图实例与覆盖物 */
  destroy: () => void
}

/**
 * 在容器中渲染路线的每日行程轨迹。
 * 所有天的标记与轨迹一次性创建，由 showDay 控制显隐并自动缩放视野，
 * 解决多天路线挤在同一个视野里、标记互相遮挡看不清的问题。
 */
export async function renderRouteMap(
  container: HTMLElement,
  route: Route,
  options: { initialDay?: number | null } = {},
): Promise<RouteMapHandle> {
  const AMap = await loadAMap()
  const map = createMap(AMap, container)
  await waitForMapReady(map, container)

  const infoWindow = new AMap.InfoWindow({ isCustom: false, offset: [0, -24] })
  /** 按天分组的覆盖物：dayOverlays[0] 是第 1 天的标记与轨迹 */
  const dayOverlays: AmapOverlay[][] = route.days.map(() => [])
  const allSpots = route.days.flatMap((day) => day.spots)

  route.days.forEach((day, dayIndex) => {
    const color = DAY_COLORS[dayIndex % DAY_COLORS.length]
    const path: [number, number][] = []

    day.spots.forEach((spot, spotIndex) => {
      const marker = makeMarker(AMap, spot, spotIndex)
      ;(marker as { on?: (e: string, cb: () => void) => void })?.on?.('click', () => {
        const content = `<div style="padding:8px 12px;min-width:170px">
          <strong>第${day.day}天 · ${spot.name}</strong><br/>
          <span style="color:#888;font-size:12px">${spot.address}</span><br/>
          <span style="color:#dc3545">¥${spot.ticket}</span> · ${spot.duration}小时
        </div>`
        infoWindow.setContent?.(content)
        infoWindow.open(map, [spot.lng, spot.lat])
      })
      dayOverlays[dayIndex].push(marker as AmapOverlay)
      path.push([spot.lng, spot.lat])
    })

    if (path.length > 1) {
      const polyline = new AMap.Polyline({
        path,
        strokeColor: color,
        strokeWeight: 5,
        strokeOpacity: 0.85,
        strokeStyle: 'solid',
        lineJoin: 'round',
      })
      dayOverlays[dayIndex].push(polyline)
    }
  })

  // 先整体加入地图，再由 applyDay 按当前选中的天设置显隐
  const flattened: AmapOverlay[] = []
  dayOverlays.forEach((list) => flattened.push(...list))
  map.add(flattened)

  let current: number | null = clampDay(options.initialDay ?? null, route.days.length)

  /** 按当前选中的天切换覆盖物显隐，并缩放视野 */
  const applyDay = (): void => {
    infoWindow.close()
    dayOverlays.forEach((overlays, i) => {
      const visible = current === null || i === current
      overlays.forEach((overlay) => {
        try {
          overlay.setMap(visible ? map : null)
        } catch {
          /* 覆盖物已随地图销毁时忽略 */
        }
      })
    })
    const spots = current === null ? allSpots : (route.days[current]?.spots ?? [])
    fitViewWhenReady(map, container, spots)
  }

  applyDay()

  return {
    showDay(dayIndex: number | null): void {
      current = clampDay(dayIndex, route.days.length)
      applyDay()
    },
    resize(): void {
      try {
        map.resize?.()
      } catch {
        /* 旧版本无 resize 时由内部自适应 */
      }
      const spots = current === null ? allSpots : (route.days[current]?.spots ?? [])
      // 尺寸变化后需要重新算投影，稍等一帧再适配视野
      setTimeout(() => fitViewWhenReady(map, container, spots), 80)
    },
    destroy(): void {
      infoWindow.close()
      resetMap(container)
    },
  }
}

/** 把天数索引收敛到合法范围；null 表示全部 */
function clampDay(dayIndex: number | null, total: number): number | null {
  if (dayIndex === null || total <= 0) return null
  return Math.max(0, Math.min(total - 1, dayIndex))
}

/**
 * 在容器中渲染单个城市中心点地图（首页「位置入口」）。
 * 定位/搜索到城市后，把视野切到该城市并标记城市中心 + 名称气泡。
 */
export async function renderCityMap(
  container: HTMLElement,
  city: { name: string; lng: number; lat: number },
): Promise<() => void> {
  const AMap = await loadAMap()
  const map = createMap(AMap, container)
  await waitForMapReady(map, container)

  const marker = new AMap.Marker({
    position: [city.lng, city.lat],
    title: city.name,
    label: {
      content: `<div style="background:#7c6cf0;color:#fff;border-radius:999px;padding:2px 10px;font-size:12px;font-weight:bold;box-shadow:0 2px 6px rgba(0,0,0,.3)">${city.name}</div>`,
      direction: 'top',
    },
  })
  map.add(marker)

  // 城市中心点只有单个坐标，用定焦在合适级别展示
  requestAnimationFrame(() => {
    const AMap2 = window.AMap
    if (!AMap2) return
    try {
      ;(map as unknown as { setZoomAndCenter: (z: number, c: [number, number]) => void }).setZoomAndCenter?.(
        11,
        [city.lng, city.lat],
      )
    } catch {
      map.setZoom(11)
    }
  })

  return () => {
    /* 地图实例由 createMap 统一销毁，这里无额外资源 */
  }
}

/** 渲染失败时清除实例缓存，允许下次重新创建（避免复用已被清空 DOM 的地图） */
export function resetMap(container: HTMLElement): void {
  const map = mapCache.get(container)
  mapCache.delete(container)
  try {
    map?.destroy?.()
  } catch {
    /* 实例已失效时忽略 */
  }
}

// ============ 【优化】相邻景点通勤计算（对标去哪儿「景点间距」标注） ============

/** 一段通勤信息：distanceKm 公里、minutes 分钟；estimated=true 表示直线估算值 */
export interface LegInfo {
  distanceKm: number
  minutes: number
  estimated: boolean
}

/** 已算过的点对结果缓存：三条路线常共用相邻点，避免重复调 Driving 接口 */
const legCache = new Map<string, LegInfo>()

/** 直线估算兜底：城市道路按直线 ×1.35 绕行系数、均速 30km/h 估算 */
function estimateLeg(a: Spot, b: Spot): LegInfo {
  const km = distanceKm(a, b) * 1.35
  return {
    distanceKm: Math.round(km * 10) / 10,
    minutes: Math.max(3, Math.round((km / 30) * 60)),
    estimated: true,
  }
}

/** 单段驾车查询：5 秒超时或插件缺失时回落到直线估算，绝不抛出 */
function fetchOneLeg(a: Spot, b: Spot): Promise<LegInfo> {
  const key = `${a.lng},${a.lat}-${b.lng},${b.lat}`
  const cached = legCache.get(key)
  if (cached) return Promise.resolve(cached)

  const finish = (leg: LegInfo): LegInfo => {
    legCache.set(key, leg)
    return leg
  }

  const AMap = window.AMap
  // 【优化】把构造器存成局部常量：TS 无法跨 Promise 回调保留可选属性的类型收窄，
  // 直接写 AMap.Driving 会报 "possibly undefined"，用局部量可让收窄在闭包内生效。
  const DrivingCtor = AMap?.Driving
  if (!DrivingCtor || !isMapConfigured()) return Promise.resolve(finish(estimateLeg(a, b)))

  return new Promise<LegInfo>((resolve) => {
    const timer = window.setTimeout(() => resolve(finish(estimateLeg(a, b))), 5000)
    try {
      new DrivingCtor({}).search([a.lng, a.lat], [b.lng, b.lat], (status, result) => {
        window.clearTimeout(timer)
        const first = result?.routes?.[0]
        if (status === 'complete' && first) {
          resolve(
            finish({
              distanceKm: Math.round((first.distance / 1000) * 10) / 10,
              minutes: Math.max(1, Math.round(first.time / 60)),
              estimated: false,
            }),
          )
        } else {
          resolve(finish(estimateLeg(a, b)))
        }
      })
    } catch {
      window.clearTimeout(timer)
      resolve(finish(estimateLeg(a, b)))
    }
  })
}

/**
 * 计算一天内相邻景点的逐段通勤（串行请求，防止触发高德 QPS 限制）。
 * 返回长度 = spots.length - 1；任何一段失败都降级为直线估算。
 */
export async function fetchLegs(spots: Spot[]): Promise<LegInfo[]> {
  const legs: LegInfo[] = []
  for (let i = 1; i < spots.length; i++) {
    legs.push(await fetchOneLeg(spots[i - 1], spots[i]))
  }
  return legs
}

/** 地图不可用时的友好提示 HTML */
export function mapUnavailableHtml(reason?: string): string {
  const msg = reason === 'MAP_KEY_NOT_CONFIGURED'
    ? '地图功能需要在 <code>src/ts/amap.ts</code> 中配置高德地图 API key（Web端 JS API）。'
    : '地图加载失败，请检查网络连接与高德地图 key 配置。'
  return `<div class="d-flex flex-column align-items-center justify-content-center h-100 text-center p-4 bg-light rounded">
    <i class="bi bi-map text-secondary fs-1 mb-2"></i>
    <div class="text-muted small">${msg}</div>
    <div class="text-muted small mt-1">景点列表与路线推荐功能不受影响，可正常使用。</div>
  </div>`
}
