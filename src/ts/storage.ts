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

// —— 个人数据按用户隔离 ——
// 画像 / 路线 / 收藏属于「某个账号」的数据：存储键带 userId 后缀。
// 未登录时读到的永远是空集合，写入也不会落盘，避免把上一个账号的数据露给下一个访客。

/** 当前登录用户 id（未登录返回 null） */
export function currentUserId(): string | null {
  return read<User | null>(STORAGE_KEYS.CURRENT_USER, null)?.id ?? null
}

/** 某个账号的私有数据键；未登录时为 null */
export function userScopedKey(base: string, userId: string | null = currentUserId()): string | null {
  return userId ? `${base}:${userId}` : null
}

/**
 * 旧版本的全局个人数据（不带 userId）一次性迁移到当前登录用户名下。
 * 只在「已登录且该账号还没有自己的数据」时搬一次，随后删掉旧键，
 * 这样退出登录后不会再有数据残留在公共键里被读到。
 */
function migrateLegacyKey(base: string, scoped: string): void {
  let legacy: string | null = null
  try {
    legacy = localStorage.getItem(base)
  } catch {
    return
  }
  if (legacy === null) return
  try {
    if (localStorage.getItem(scoped) === null) localStorage.setItem(scoped, legacy)
    localStorage.removeItem(base)
  } catch {
    return
  }
  afterWrite?.()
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
      this.clearRoutesAndFavorites()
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
   * 当前城市名：优先用用户选择的城市，其次取当前景点库所属城市，最后回落到广州。
   * 用于「城市标签」与「景点列表」保持一致（避免标签写广州、数据却是别的城市）。
   */
  currentCityName(): string {
    const city = this.getCity()
    if (city?.name) return city.name
    const spots = this.getSpots()
    return spots[0]?.city || '广州市'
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
    this.clearRoutesAndFavorites()
    return [...citySpots]
  },
  /** 清空当前账号的路线与收藏（切城市后它们保存的景点快照已失效） */
  clearRoutesAndFavorites(): void {
    const routesKey = userScopedKey(STORAGE_KEYS.ROUTES)
    const favoritesKey = userScopedKey(STORAGE_KEYS.FAVORITES)
    if (routesKey) localStorage.removeItem(routesKey)
    if (favoritesKey) localStorage.removeItem(favoritesKey)
    afterWrite?.()
  },

  // —— 我的画像（按账号隔离：未登录恒为空） ——
  getProfiles(): Profile[] {
    const key = userScopedKey(STORAGE_KEYS.PROFILES)
    if (!key) return []
    migrateLegacyKey(STORAGE_KEYS.PROFILES, key)
    return read<Profile[]>(key, [])
  },
  addProfile(profile: Profile): void {
    const key = userScopedKey(STORAGE_KEYS.PROFILES)
    if (!key) return
    const list = this.getProfiles()
    list.unshift(profile)
    write(key, list)
  },
  /** 更新已有画像（同一 id 原位替换）；找不到时退化为新增 */
  updateProfile(profile: Profile): void {
    const key = userScopedKey(STORAGE_KEYS.PROFILES)
    if (!key) return
    const list = this.getProfiles()
    const index = list.findIndex((p) => p.id === profile.id)
    if (index >= 0) list[index] = profile
    else list.unshift(profile)
    write(key, list)
  },

  // —— 智能路线（按账号隔离） ——
  getRoutes(): Route[] {
    const key = userScopedKey(STORAGE_KEYS.ROUTES)
    if (!key) return []
    migrateLegacyKey(STORAGE_KEYS.ROUTES, key)
    return read<Route[]>(key, [])
  },
  saveRoutes(routes: Route[]): void {
    const key = userScopedKey(STORAGE_KEYS.ROUTES)
    if (!key) return
    write(key, routes)
  },

  // —— 路线收藏（按账号隔离） ——
  getFavorites(): Favorite[] {
    const key = userScopedKey(STORAGE_KEYS.FAVORITES)
    if (!key) return []
    migrateLegacyKey(STORAGE_KEYS.FAVORITES, key)
    return read<Favorite[]>(key, [])
  },
  addFavorite(favorite: Favorite): void {
    const key = userScopedKey(STORAGE_KEYS.FAVORITES)
    if (!key) return
    const list = this.getFavorites()
    list.unshift(favorite)
    write(key, list)
  },
  removeFavorite(id: string): void {
    const key = userScopedKey(STORAGE_KEYS.FAVORITES)
    if (!key) return
    write(
      key,
      this.getFavorites().filter((f) => f.id !== id),
    )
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
