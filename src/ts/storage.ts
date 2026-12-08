/**
 * 本地存储封装
 * 统一读写 localStorage，所有数据仅保存在浏览器本地，不上传服务器
 */
import { STORAGE_KEYS } from './types'
import type { Spot, Profile, Route, Favorite, RouteTemplate } from './types'
import { DEFAULT_SPOTS, DEFAULT_TEMPLATES } from './mockData'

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

/** 写入本地存储 */
function write<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (err) {
    console.warn('[storage] 写入失败', key, err)
  }
}

/** 生成唯一 ID */
export function uid(prefix = 'id'): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`
}

export const storage = {
  /** 景点：首次访问时用默认模拟数据初始化 */
  getSpots(): Spot[] {
    const spots = read<Spot[] | null>(STORAGE_KEYS.SPOTS, null)
    if (!spots) {
      write(STORAGE_KEYS.SPOTS, DEFAULT_SPOTS)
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
    return list
  },
  saveTemplates(list: RouteTemplate[]): void {
    write(STORAGE_KEYS.TEMPLATES, list)
  },
  resetTemplates(): RouteTemplate[] {
    write(STORAGE_KEYS.TEMPLATES, DEFAULT_TEMPLATES)
    return [...DEFAULT_TEMPLATES]
  },
}
