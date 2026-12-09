/**
 * 本地存储封装
 * 统一读写 localStorage，所有数据仅保存在浏览器本地，不上传服务器
 */
import { STORAGE_KEYS } from './types'
import type { Spot, Profile, Route, Favorite, RouteTemplate, User, CityInfo } from './types'
import { DEFAULT_SPOTS, DEFAULT_TEMPLATES } from './mockData'
import { CITY_SPOTS } from './cities'

/** 安全读取：解析失败时回退到默认值 */
function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

/** 数据写入后的回调（由 xmlStore 注入，用于把变更同步到 XML 文件） */
let afterWrite: (() => void) | null = null

/** 注册写入钩子：每次 localStorage 变更后触发，用于回写 data/store.xml */
export function onStorageWrite(fn: () => void): void {
  afterWrite = fn
}

/** 写入本地存储 */
function write<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (err) {
    console.warn('[storage] 写入失败', key, err)
  }
  afterWrite?.()
}

/** 生成唯一 ID */
export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export const storage = {
  /** 景点：首次访问时用默认数据（广州）初始化；只做字段/格式迁移，不做单一城市假设 */
  getSpots(): Spot[] {
    const spots = read<Spot[] | null>(STORAGE_KEYS.SPOTS, null)
    if (!spots) {
      write(STORAGE_KEYS.SPOTS, DEFAULT_SPOTS)
      return [...DEFAULT_SPOTS]
    }
    // 数据版本迁移（仅字段/格式，不涉及城市切换）：
    // 1) 旧格式景点没有 lng/lat/address（平面坐标时代）
    // 2) 景点库升级：没有 plays/heat/young 字段，说明是玩法体系上线前的旧数据
    const needsMigration =
      spots.some((s) => !('lng' in s) || !('lat' in s) || !('address' in s)) ||
      spots.some((s) => !Array.isArray(s.plays) || typeof s.heat !== 'number')
    if (needsMigration) {
      write(STORAGE_KEYS.SPOTS, DEFAULT_SPOTS)
      // 旧路线与收藏保存的是景点快照，继续保留会与当前景点库不一致
      localStorage.removeItem(STORAGE_KEYS.ROUTES)
      localStorage.removeItem(STORAGE_KEYS.FAVORITES)
      return [...DEFAULT_SPOTS]
    }
    return spots
  },
  saveSpots(spots: Spot[]): void {
    write(STORAGE_KEYS.SPOTS, spots)
  },
  resetSpots(): Spot[] {
    write(STORAGE_KEYS.SPOTS, DEFAULT_SPOTS)
    return [...DEFAULT_SPOTS]
  },
  /**
   * 切换到指定城市的景点库。
   * - 内置城市：用 CITY_SPOTS 的精细数据。
   * - 非内置城市：返回 null，由调用方走高德 POI 兜底拉取后再 saveSpots。
   * 切换成功后清空旧城市的路线与收藏（它们的景点快照已失效）。
   */
  switchCitySpots(cityName: string): Spot[] | null {
    const citySpots = CITY_SPOTS[cityName]
    if (!citySpots) return null
    write(STORAGE_KEYS.SPOTS, citySpots)
    localStorage.removeItem(STORAGE_KEYS.ROUTES)
    localStorage.removeItem(STORAGE_KEYS.FAVORITES)
    return [...citySpots]
  },

  getProfiles(): Profile[] {
    return read<Profile[]>(STORAGE_KEYS.PROFILES, [])
  },
  addProfile(profile: Profile): void {
    const list = this.getProfiles()
    list.unshift(profile)
    write(STORAGE_KEYS.PROFILES, list)
  },

  getRoutes(): Route[] {
    return read<Route[]>(STORAGE_KEYS.ROUTES, [])
  },
  saveRoutes(routes: Route[]): void {
    write(STORAGE_KEYS.ROUTES, routes)
  },

  getFavorites(): Favorite[] {
    return read<Favorite[]>(STORAGE_KEYS.FAVORITES, [])
  },
  addFavorite(favorite: Favorite): void {
    const list = this.getFavorites()
    list.unshift(favorite)
    write(STORAGE_KEYS.FAVORITES, list)
  },
  removeFavorite(id: string): void {
    write(STORAGE_KEYS.FAVORITES, this.getFavorites().filter((f) => f.id !== id))
  },
  isFavorited(routeId: string): boolean {
    return this.getFavorites().some((f) => f.route.id === routeId)
  },

  getTemplates(): RouteTemplate[] {
    const list = read<RouteTemplate[] | null>(STORAGE_KEYS.TEMPLATES, null)
    if (!list) {
      write(STORAGE_KEYS.TEMPLATES, DEFAULT_TEMPLATES)
      return [...DEFAULT_TEMPLATES]
    }
    // 旧版模板（含旧城市地标或旧文案）自动替换为当前模板
    const staleHints = ['西湖', '河坊街', '九溪', '龙井', '杭州', '地标深度游', '西关人文', '羊城山水']
    const stale = list.some((t) => staleHints.some((h) => t.name.includes(h) || t.desc.includes(h)))
    if (stale) {
      write(STORAGE_KEYS.TEMPLATES, DEFAULT_TEMPLATES)
      return [...DEFAULT_TEMPLATES]
    }
    return list
  },
  saveTemplates(list: RouteTemplate[]): void {
    write(STORAGE_KEYS.TEMPLATES, list)
  },
  resetTemplates(): RouteTemplate[] {
    write(STORAGE_KEYS.TEMPLATES, DEFAULT_TEMPLATES)
    return [...DEFAULT_TEMPLATES]
  },

  // —— 注册用户 ——
  getUsers(): User[] {
    return read<User[]>(STORAGE_KEYS.USERS, [])
  },
  addUser(user: User): void {
    const list = this.getUsers()
    list.push(user)
    write(STORAGE_KEYS.USERS, list)
  },
  getCurrentUser(): User | null {
    return read<User | null>(STORAGE_KEYS.CURRENT_USER, null)
  },
  setCurrentUser(user: User | null): void {
    if (user) write(STORAGE_KEYS.CURRENT_USER, user)
    else {
      localStorage.removeItem(STORAGE_KEYS.CURRENT_USER)
      afterWrite?.()
    }
  },

  // —— 首页位置入口：定位/搜索选中的城市 ——
  getCity(): CityInfo | null {
    return read<CityInfo | null>(STORAGE_KEYS.CITY, null)
  },
  setCity(city: CityInfo | null): void {
    if (city) write(STORAGE_KEYS.CITY, city)
    else {
      localStorage.removeItem(STORAGE_KEYS.CITY)
      afterWrite?.()
    }
  },
}
