/**
 * 城市定位与搜索 + 景点数据联动
 *
 * 能力：
 * 1. 定位当前城市 —— 浏览器授权后取经纬度，用高德逆地理编码反查城市；
 *    授权失败 / 被拒时降级为高德 IP 城市查询（无需权限）。
 * 2. 搜索城市 —— 用高德行政区划查询（DistrictSearch）匹配城市名。
 * 3. 拉取城市景点 —— 内置城市用精细库（cities.ts）；非内置城市用高德
 *    POI 搜索兜底（名称+坐标+地址，门票/评分/玩法用近似值）。
 */
import { loadAMap, isMapConfigured, type AmapNamespace } from './amap'
import type { CityInfo, Spot } from './types'
import { CITY_SPOTS, BUILTIN_CITIES } from './cities'

/** 高德逆地理编码结果类型（运行时字段，未纳入 amap.ts 的公开类型） */
interface AmapRegeoResult {
  status: string
  regeocode?: {
    addressComponent?: {
      city?: string | string[] | undefined
      province?: string
    }
  }
}

/** 用浏览器定位 + 高德逆地理编码定位当前城市 */
export async function locateCurrentCity(): Promise<CityInfo> {
  if (!isMapConfigured()) throw new Error('地图未配置，无法定位城市')

  const AMap = await loadAMap()

  // 尝试浏览器授权定位
  let position: { lng: number; lat: number } | null = null
  try {
    position = await new Promise<{ lng: number; lat: number }>((resolve, reject) => {
      if (!('geolocation' in navigator)) {
        reject(new Error('浏览器不支持定位'))
        return
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => resolve({ lng: pos.coords.longitude, lat: pos.coords.latitude }),
        (err) => reject(err),
        { timeout: 8000, maximumAge: 300000, enableHighAccuracy: false },
      )
    })
  } catch {
    position = null
  }

  if (position) {
    const city = await regeoToCity(AMap, position.lng, position.lat)
    if (city) return { ...city, fromLocation: true }
  }

  // 降级：IP 城市（高德提供了 city 查询接口，无需权限与插件之外的额外请求）
  const ipCity = await ipCityName()
  if (ipCity) return ipCity

  throw new Error('未能定位到你的城市，请使用下方搜索框手动选择')
}

/** 用高德逆地理编码把坐标反查成城市 */
async function regeoToCity(AMap: AmapNamespace, lng: number, lat: number): Promise<CityInfo | null> {
  const Geocoder = AMap.Geocoder
  if (!Geocoder) return null

  const geocoder = new Geocoder()
  return await new Promise<CityInfo | null>((resolve) => {
    ;(geocoder as unknown as {
      getAddress: (
        loc: [number, number],
        cb: (status: string, result: AmapRegeoResult) => void,
      ) => void
    })
      .getAddress?.([lng, lat], (status, result) => {
        if (status !== 'complete' || !result.regeocode) {
          resolve(null)
          return
        }
        const comp = result.regeocode.addressComponent
        const cityRaw = comp?.city
        const cityName = Array.isArray(cityRaw) ? (cityRaw[0] ?? '') : (cityRaw ?? '')
        if (cityName) {
          resolve({ name: cityName, lng, lat })
        } else {
          resolve(null)
        }
      })
  })
}

/** 高德 IP 定位（无需用户授权），用 CitySearch 插件 */
async function ipCityName(): Promise<CityInfo | null> {
  const AMap = await loadAMap()
  const CitySearch = AMap.CitySearch
  if (!CitySearch) return null

  const service = new CitySearch()
  return await new Promise<CityInfo | null>((resolve) => {
    service.getLocalCity((status, result) => {
      if (status !== 'complete' || !result.city) {
        resolve(null)
        return
      }
      const center = result.center
      resolve({
        name: result.city,
        lng: center?.[0] ?? 0,
        lat: center?.[1] ?? 0,
        adcode: result.adcode,
      })
    })
  })
}

/** 按关键词搜索城市（高德行政区划查询；内置城市优先匹配） */
export async function searchCity(keyword: string): Promise<CityInfo[]> {
  if (!isMapConfigured()) throw new Error('地图未配置，无法搜索城市')
  const kw = keyword.trim()
  if (!kw) return []

  // 内置城市优先：命中则排最前，避免直辖市搜索返回「北京城区」而非「北京市」
  const builtinHits = BUILTIN_CITIES.filter((c) => c.name.includes(kw) || kw.includes(c.name.replace(/市$/, '')))
    .map((c) => ({ name: c.name, lng: c.lng, lat: c.lat, adcode: c.adcode }))

  const AMap = await loadAMap()
  const DistrictSearch = AMap.DistrictSearch
  if (!DistrictSearch) throw new Error('行政区划查询插件未加载')

  const service = new DistrictSearch({ level: 'city', subdistrict: 1, extensions: 'base' })

  const remote = await new Promise<CityInfo[]>((resolve, reject) => {
    service.search(kw, (status, result) => {
      if (status !== 'complete') {
        reject(new Error('城市搜索失败，请稍后重试'))
        return
      }
      const list = (result.districtList ?? [])
        .filter((d) => d.level === 'city' && d.center)
        .map((d) => ({
          name: d.name,
          lng: d.center!.lng,
          lat: d.center!.lat,
          adcode: d.adcode,
        }))
      resolve(list)
    })
  })

  // 去重：内置城市命中排在前面，远程结果过滤掉与内置重名的
  const seen = new Set(builtinHits.map((c) => c.name))
  const merged = [...builtinHits, ...remote.filter((c) => !seen.has(c.name) && seen.add(c.name))]
  return merged.slice(0, 8)
}

/**
 * 拉取指定城市的景点库。
 * - 内置城市：直接返回 CITY_SPOTS 的精细数据。
 * - 非内置城市：用高德 POI 搜索拉取真实景点（名称+坐标+地址），
 *   门票/评分/玩法用近似值兜底。
 * 返回 null 表示既无内置数据、POI 拉取也失败。
 */
export async function fetchCitySpots(city: CityInfo): Promise<Spot[] | null> {
  // 1) 内置城市精细库
  const builtin = CITY_SPOTS[city.name]
  if (builtin) return builtin

  // 2) POI 兜底
  if (!isMapConfigured()) return null
  const AMap = await loadAMap()
  const PlaceSearch = AMap.PlaceSearch
  if (!PlaceSearch) return null

  // 搜城市名下的旅游景点（type 用「风景名胜」；高德 type 码 110000 为地名，
  // 景点类目常用 风景名胜 110101）
  const service = new PlaceSearch({
    city: city.name.replace(/市$/, ''),
    citylimit: true,
    pageSize: 30,
    pageIndex: 1,
  })

  const pois = await new Promise<Spot[] | null>((resolve) => {
    service.search('景点 公园 博物馆 古镇 步行街', (status, result) => {
      if (status !== 'complete' || !result.poiList?.pois?.length) {
        resolve(null)
        return
      }
      const spots: Spot[] = result.poiList.pois
        .filter((p) => p.name && p.location)
        .slice(0, 30)
        .map((p, i) => poiToSpot(city, p.name, p.address ?? '', p.location.lng, p.location.lat, i))
      resolve(spots)
    })
  })
  return pois
}

/** 把高德 POI 转成 Spot（门票/评分/玩法用近似值，标签按名称关键词推断） */
function poiToSpot(
  city: CityInfo,
  name: string,
  address: string,
  lng: number,
  lat: number,
  index: number,
): Spot {
  const kw = name
  let tags: string[] = ['relax', 'photo']
  let plays: string[] = ['photospot', 'citywalk']
  let icon = 'bi-geo-alt'
  let theme = 'primary'
  let heat = 3
  let ticket = 0

  if (/公园|湿地|植物园|森林|山|岛|湖|河|海/.test(kw)) {
    tags = ['nature', 'relax', 'photo']
    plays = ['picnic', 'photospot', 'hike']
    icon = 'bi-tree'; theme = 'success'; heat = 4
  } else if (/博物馆|美术馆|科技馆|纪念馆|展览/.test(kw)) {
    tags = ['art', 'history', 'family']
    plays = ['exhibit']
    icon = 'bi-bank'; theme = 'info'; heat = 3
  } else if (/古镇|古城|古街|老街|巷|寺|庙|祠|塔/.test(kw)) {
    tags = ['history', 'art', 'photo']
    plays = ['heritage', 'citywalk', 'photospot']
    icon = 'bi-bank'; theme = 'secondary'; heat = 4
  } else if (/乐园|欢乐|世界|影城|滑雪|温泉|水/.test(kw)) {
    tags = ['adventure', 'family']
    plays = ['thrill', 'waterpark']
    icon = 'bi-lightning-charge'; theme = 'purple'; heat = 4; ticket = 100
  } else if (/步行街|广场|商圈|中心|mall/.test(kw)) {
    tags = ['shopping', 'food']
    plays = ['shopping', 'market', 'cafe']
    icon = 'bi-bag'; theme = 'warning'; heat = 3
  } else if (/动物园|海洋|熊猫|植物/.test(kw)) {
    tags = ['family', 'nature']
    plays = ['zoo', 'photospot']
    icon = 'bi-emoji-smile'; theme = 'success'; heat = 4
  }

  return {
    id: `poi_${city.adcode ?? 'city'}_${index}`,
    name,
    city: city.name,
    district: '',
    address: address || city.name,
    tags,
    plays,
    heat,
    young: heat >= 4,
    lng,
    lat,
    ticket,
    duration: 2,
    rating: 4.3,
    desc: `${city.name}热门景点（由地图数据自动匹配，信息以实地为准）。`,
    icon,
    theme,
  }
}
