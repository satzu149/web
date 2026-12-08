/**
 * XML 数据持久化
 *
 * 【为什么需要】
 * 纯 localStorage 的数据只属于「当前域名 + 当前端口」这一个浏览器上下文：
 * dev server 端口从 5173 变成 5174、换浏览器、清一次缓存，注册的账号与收藏就全都没了。
 *
 * 【怎么解决】
 * 由 vite.config.mjs 的 localXmlStore 插件在开发/预览服务器上提供 /api/store 接口，
 * 把整份数据以 XML 落盘到仓库根目录的 data/store.xml。页面启动时先拉取这份 XML
 * 回填 localStorage（hydrate），之后每次写入再防抖回写文件。
 *
 * 一份 XML 多个入口共用：换端口、换浏览器、换设备（同一台机器）都能读到同样的数据。
 *
 * 【降级】
 * 构建产物用 file:// 打开、或部署到纯静态主机时没有 /api/store，
 * hydrate 会静默降级为纯 localStorage，同时在后台页提供 XML 导出/导入兜底。
 */

import type { Spot, User, Profile, Route, Favorite, RouteTemplate, DayPlan, Strategy } from './types'
import { STORAGE_KEYS } from './types'
import { storage } from './storage'

/** 服务端接口 */
const API = '/api/store'
/** 回写防抖间隔（毫秒） */
const FLUSH_DELAY = 300
/** 拉取超时：避免静态部署时长时间白等 */
const HYDRATE_TIMEOUT = 1500

export type DataSource = 'server' | 'local' | 'none'

let available = false
let source: DataSource = 'none'
/** 上一次成功写入的 XML，内容相同时跳过请求 */
let lastXml = ''
let flushTimer: number | null = null
let dirty = false

/** 当前数据来源：server=已从 XML 读取，local=仅浏览器本地，none=接口不可用 */
export function currentSource(): DataSource {
  return source
}

/** 接口是否可用（dev / preview 服务器在跑） */
export function isPersistenceAvailable(): boolean {
  return available
}

/** XML 转义 */
function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

// —— 序列化 ——

function spotXml(spot: Spot, indent: string): string {
  const attrs = [
    `id="${esc(spot.id)}"`,
    `name="${esc(spot.name)}"`,
    `city="${esc(spot.city)}"`,
    `district="${esc(spot.district)}"`,
    `lng="${spot.lng}"`,
    `lat="${spot.lat}"`,
    `address="${esc(spot.address)}"`,
    `ticket="${spot.ticket}"`,
    `duration="${spot.duration}"`,
    `rating="${spot.rating}"`,
    `heat="${spot.heat}"`,
    `young="${spot.young}"`,
    `icon="${esc(spot.icon)}"`,
    `theme="${esc(spot.theme)}"`,
  ].join(' ')
  const pad = indent + '  '
  const tags = (spot.tags ?? []).map((t) => `<tag>${esc(t)}</tag>`).join('')
  const plays = (spot.plays ?? []).map((p) => `<play>${esc(p)}</play>`).join('')
  return [
    `${indent}<spot ${attrs}>`,
    `${pad}<tags>${tags}</tags>`,
    `${pad}<plays>${plays}</plays>`,
    `${pad}<desc>${esc(spot.desc)}</desc>`,
    `${indent}</spot>`,
  ].join('\n')
}

function userXml(user: User, indent: string): string {
  const attrs = [
    `id="${esc(user.id)}"`,
    `username="${esc(user.username)}"`,
    `email="${esc(user.email)}"`,
    `phone="${esc(user.phone)}"`,
    `password-hash="${esc(user.passwordHash)}"`,
    `created-at="${esc(user.createdAt)}"`,
  ].join(' ')
  return `${indent}<user ${attrs}/>`
}

function profileXml(profile: Profile, indent: string): string {
  const attrs = [
    `id="${esc(profile.id)}"`,
    `name="${esc(profile.name)}"`,
    `days="${profile.days}"`,
    `budget="${profile.budget}"`,
    `pace="${esc(profile.pace)}"`,
    `companion="${esc(profile.companion)}"`,
    `created-at="${esc(profile.createdAt)}"`,
  ].join(' ')
  const pad = indent + '  '
  const prefs = Object.entries(profile.preferences ?? {})
    .map(([tag, weight]) => `<pref tag="${esc(tag)}">${weight}</pref>`)
    .join('')
  const plays = (profile.plays ?? []).map((p) => `<play>${esc(p)}</play>`).join('')
  return [
    `${indent}<profile ${attrs}>`,
    `${pad}<preferences>${prefs}</preferences>`,
    `${pad}<plays>${plays}</plays>`,
    `${indent}</profile>`,
  ].join('\n')
}

function dayXml(day: DayPlan, indent: string): string {
  const attrs = [
    `day="${day.day}"`,
    `cost="${day.cost}"`,
    `distance="${day.distance}"`,
    `duration="${day.duration}"`,
  ].join(' ')
  const pad = indent + '  '
  const spots = day.spots.map((s) => spotXml(s, pad + '  ')).join('\n')
  return [
    `${indent}<day ${attrs}>`,
    `${pad}<spots>`,
    spots,
    `${pad}</spots>`,
    `${indent}</day>`,
  ]
    .filter(Boolean)
    .join('\n')
}

function routeXml(route: Route, indent: string): string {
  const attrs = [
    `id="${esc(route.id)}"`,
    `name="${esc(route.name)}"`,
    `strategy="${esc(route.strategy)}"`,
    `profile-id="${esc(route.profileId)}"`,
    `total-cost="${route.totalCost}"`,
    `total-distance="${route.totalDistance}"`,
    `avg-rating="${route.avgRating}"`,
    `match-score="${route.matchScore}"`,
    `hot-spot-count="${route.hotSpotCount ?? 0}"`,
    `created-at="${esc(route.createdAt)}"`,
  ].join(' ')
  const pad = indent + '  '
  // 玩法命中名是中文展示名，直接作为元素文本
  const hits = (route.playHits ?? []).map((h) => `<hit>${esc(h)}</hit>`).join('')
  const days = route.days.map((d) => dayXml(d, pad + '  ')).join('\n')
  return [
    `${indent}<route ${attrs}>`,
    `${pad}<play-hits>${hits}</play-hits>`,
    `${pad}<days>`,
    days,
    `${pad}</days>`,
    `${indent}</route>`,
  ].join('\n')
}

function templateXml(tpl: RouteTemplate, indent: string): string {
  const attrs = [
    `id="${esc(tpl.id)}"`,
    `name="${esc(tpl.name)}"`,
    `strategy="${esc(tpl.strategy)}"`,
    `days="${tpl.days}"`,
    `enabled="${tpl.enabled}"`,
  ].join(' ')
  const pad = indent + '  '
  const tagIds = (tpl.tagIds ?? []).map((t) => `<tag>${esc(t)}</tag>`).join('')
  return [
    `${indent}<template ${attrs}>`,
    `${pad}<tag-ids>${tagIds}</tag-ids>`,
    `${pad}<desc>${esc(tpl.desc)}</desc>`,
    `${indent}</template>`,
  ].join('\n')
}

/**
 * 把当前全部数据导出为 XML 文本。
 * 读取走 storage 的 getter，缺失时会自动初始化为默认景点/模板，保证导出内容完整。
 */
export function dumpStoreXml(): string {
  const users = storage.getUsers()
  const currentUser = storage.getCurrentUser()
  const spots = storage.getSpots()
  const profiles = storage.getProfiles()
  const routes = storage.getRoutes()
  const favorites = storage.getFavorites()
  const templates = storage.getTemplates()

  const lines: string[] = []
  lines.push('<?xml version="1.0" encoding="UTF-8"?>')
  lines.push(`<travel-store version="1" saved-at="${new Date().toISOString()}">`)

  lines.push('  <users>')
  users.forEach((u) => lines.push(userXml(u, '    ')))
  lines.push('  </users>')

  lines.push('  <current-user>')
  if (currentUser) lines.push(userXml(currentUser, '    '))
  lines.push('  </current-user>')

  lines.push('  <spots>')
  spots.forEach((s) => lines.push(spotXml(s, '    ')))
  lines.push('  </spots>')

  lines.push('  <profiles>')
  profiles.forEach((p) => lines.push(profileXml(p, '    ')))
  lines.push('  </profiles>')

  lines.push('  <routes>')
  routes.forEach((r) => lines.push(routeXml(r, '    ')))
  lines.push('  </routes>')

  lines.push('  <favorites>')
  favorites.forEach((f) => {
    lines.push(`    <favorite id="${esc(f.id)}" created-at="${esc(f.createdAt)}">`)
    lines.push(routeXml(f.route, '      '))
    lines.push('    </favorite>')
  })
  lines.push('  </favorites>')

  lines.push('  <templates>')
  templates.forEach((t) => lines.push(templateXml(t, '    ')))
  lines.push('  </templates>')

  lines.push('</travel-store>')
  return lines.join('\n') + '\n'
}

// —— 解析 ——

function attr(el: Element, name: string): string {
  return el.getAttribute(name) ?? ''
}

function numAttr(el: Element, name: string, fallback = 0): number {
  const raw = el.getAttribute(name)
  if (raw === null || raw === '') return fallback
  const value = Number(raw)
  return Number.isFinite(value) ? value : fallback
}

function boolAttr(el: Element, name: string): boolean {
  return el.getAttribute(name) === 'true'
}

function childText(el: Element, selector: string): string {
  return el.querySelector(selector)?.textContent ?? ''
}

function childList(el: Element, selector: string): string[] {
  return Array.from(el.querySelectorAll(selector)).map((n) => n.textContent ?? '')
}

function readSpot(el: Element): Spot {
  return {
    id: attr(el, 'id'),
    name: attr(el, 'name'),
    city: attr(el, 'city'),
    district: attr(el, 'district'),
    tags: childList(el, 'tags > tag'),
    plays: childList(el, 'plays > play'),
    heat: numAttr(el, 'heat', 3),
    young: boolAttr(el, 'young'),
    lng: numAttr(el, 'lng'),
    lat: numAttr(el, 'lat'),
    address: attr(el, 'address'),
    ticket: numAttr(el, 'ticket'),
    duration: numAttr(el, 'duration', 2),
    rating: numAttr(el, 'rating', 4),
    desc: childText(el, 'desc'),
    icon: attr(el, 'icon') || 'bi-geo-alt',
    theme: attr(el, 'theme') || 'primary',
  }
}

function readUser(el: Element): User {
  return {
    id: attr(el, 'id'),
    username: attr(el, 'username'),
    email: attr(el, 'email'),
    phone: attr(el, 'phone'),
    passwordHash: attr(el, 'password-hash'),
    createdAt: attr(el, 'created-at'),
  }
}

function readProfile(el: Element): Profile {
  const preferences: Record<string, number> = {}
  el.querySelectorAll('preferences > pref').forEach((pref) => {
    const tag = attr(pref, 'tag')
    const weight = Number(pref.textContent ?? '')
    if (tag && Number.isFinite(weight)) preferences[tag] = weight
  })
  return {
    id: attr(el, 'id'),
    name: attr(el, 'name'),
    preferences,
    plays: childList(el, 'plays > play'),
    days: numAttr(el, 'days', 1),
    budget: numAttr(el, 'budget'),
    pace: (attr(el, 'pace') || 'normal') as Profile['pace'],
    companion: attr(el, 'companion'),
    createdAt: attr(el, 'created-at'),
  }
}

function readRoute(el: Element): Route {
  const days: DayPlan[] = Array.from(el.querySelectorAll('days > day')).map((dayEl) => ({
    day: numAttr(dayEl, 'day', 1),
    spots: Array.from(dayEl.querySelectorAll('spots > spot')).map(readSpot),
    cost: numAttr(dayEl, 'cost'),
    distance: numAttr(dayEl, 'distance'),
    duration: numAttr(dayEl, 'duration'),
  }))
  return {
    id: attr(el, 'id'),
    name: attr(el, 'name'),
    strategy: (attr(el, 'strategy') || 'deep') as Strategy,
    profileId: attr(el, 'profile-id'),
    days,
    totalCost: numAttr(el, 'total-cost'),
    totalDistance: numAttr(el, 'total-distance'),
    avgRating: numAttr(el, 'avg-rating', 4),
    matchScore: numAttr(el, 'match-score'),
    playHits: childList(el, 'play-hits > hit'),
    hotSpotCount: numAttr(el, 'hot-spot-count'),
    createdAt: attr(el, 'created-at'),
  }
}

function readTemplate(el: Element): RouteTemplate {
  return {
    id: attr(el, 'id'),
    name: attr(el, 'name'),
    strategy: (attr(el, 'strategy') || 'deep') as Strategy,
    tagIds: childList(el, 'tag-ids > tag'),
    days: numAttr(el, 'days', 1),
    desc: childText(el, 'desc'),
    enabled: boolAttr(el, 'enabled'),
  }
}

/** 直接写 localStorage（不触发回写钩子，避免 hydrate 期间产生回环） */
function rawSet(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    /* 容量不足时忽略 */
  }
}

/** 取直接子元素（XML 全小写标签，按 nodeName 精确匹配） */
function childEls(el: Element, name: string): Element[] {
  return Array.from(el.children).filter((c) => c.nodeName === name)
}

/** 读取 localStorage 里的数组（不触发任何钩子） */
function readLocalList<T>(key: string): T[] {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    return Array.isArray(parsed) ? (parsed as T[]) : []
  } catch {
    return []
  }
}

/**
 * 把本地独有的记录补进当前列表（按 id 去重）。
 *
 * 为什么需要：注册/收藏后如果回写还没完成就刷新页面，文件里还没有这条新记录，
 * 直接「以文件为准」会把它冲掉。合并能保证刚产生的数据不丢。
 * 删除操作不受影响：文件里删掉后本地也没有该 id，不会复活。
 */
function mergeInto<T extends { id: string }>(key: string, extras: T[]): boolean {
  if (!extras.length) return false
  const current = readLocalList<T>(key)
  const ids = new Set(current.map((x) => x?.id).filter(Boolean))
  const pending = extras.filter((x) => x && x.id && !ids.has(x.id))
  if (!pending.length) return false
  rawSet(key, [...pending, ...current])
  return true
}

/**
 * 把 XML 回填到 localStorage。
 * 返回 false 表示 XML 无法解析或不是本项目的格式。
 *
 * 关键规则：某个节点「不存在」时不动本地数据（让 storage 用默认值初始化）；
 * 节点存在但为空才写成空数组（表示用户真的清空了这类数据）。
 */
export function restoreStoreXml(xml: string): boolean {
  if (!xml || !xml.includes('<travel-store')) return false
  let doc: Document
  try {
    doc = new DOMParser().parseFromString(xml, 'application/xml')
  } catch {
    return false
  }
  if (doc.querySelector('parsererror')) return false
  const root = doc.documentElement
  if (!root || root.nodeName !== 'travel-store') return false

  try {
    const usersNode = root.querySelector('users')
    if (usersNode) rawSet(STORAGE_KEYS.USERS, childEls(usersNode, 'user').map(readUser))

    const currentNode = root.querySelector('current-user')
    if (currentNode) {
      const cur = childEls(currentNode, 'user')[0]
      if (cur) rawSet(STORAGE_KEYS.CURRENT_USER, readUser(cur))
      else localStorage.removeItem(STORAGE_KEYS.CURRENT_USER)
    }

    // 景点节点缺失时不覆盖：让 storage 用默认景点库初始化（首次迁移场景）
    const spotsNode = root.querySelector('spots')
    if (spotsNode) {
      const list = childEls(spotsNode, 'spot').map(readSpot)
      if (list.length) rawSet(STORAGE_KEYS.SPOTS, list)
    }

    const profilesNode = root.querySelector('profiles')
    if (profilesNode) rawSet(STORAGE_KEYS.PROFILES, childEls(profilesNode, 'profile').map(readProfile))

    const routesNode = root.querySelector('routes')
    if (routesNode) rawSet(STORAGE_KEYS.ROUTES, childEls(routesNode, 'route').map(readRoute))

    const favsNode = root.querySelector('favorites')
    if (favsNode) {
      rawSet(
        STORAGE_KEYS.FAVORITES,
        childEls(favsNode, 'favorite')
          .map((favEl) => {
            const routeEl = childEls(favEl, 'route')[0]
            return {
              id: attr(favEl, 'id'),
              createdAt: attr(favEl, 'created-at'),
              route: routeEl ? readRoute(routeEl) : null,
            }
          })
          .filter((f): f is Favorite => Boolean(f.route)),
      )
    }

    const tplNode = root.querySelector('templates')
    if (tplNode) rawSet(STORAGE_KEYS.TEMPLATES, childEls(tplNode, 'template').map(readTemplate))
    return true
  } catch (err) {
    console.warn('[xmlStore] 解析 XML 失败', err)
    return false
  }
}

// —— 同步 ——

/**
 * 启动时从服务端拉取 XML 回填本地数据。
 * - 服务端有数据：以文件为准（文件才是唯一事实来源）
 * - 服务端没有文件：把当前浏览器里的数据写上去（首次迁移）
 * - 接口不可用：静默降级
 */
export async function hydrate(): Promise<DataSource> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), HYDRATE_TIMEOUT)
  try {
    const res = await fetch(API, { cache: 'no-store', signal: controller.signal })
    available = true
    if (res.ok) {
      const xml = await res.text()
      // 回填前先留一份本地快照，用于合并「文件里还没有、但本地刚产生」的记录
      const localUsers = readLocalList<User>(STORAGE_KEYS.USERS)
      const localProfiles = readLocalList<Profile>(STORAGE_KEYS.PROFILES)
      const localRoutes = readLocalList<Route>(STORAGE_KEYS.ROUTES)
      const localFavorites = readLocalList<Favorite>(STORAGE_KEYS.FAVORITES)

      if (restoreStoreXml(xml)) {
        lastXml = xml
        source = 'server'

        const merged =
          mergeInto(STORAGE_KEYS.USERS, localUsers) ||
          mergeInto(STORAGE_KEYS.PROFILES, localProfiles) ||
          mergeInto(STORAGE_KEYS.ROUTES, localRoutes) ||
          mergeInto(STORAGE_KEYS.FAVORITES, localFavorites)

        // 文件里没有景点数据（首次迁移）或需要合并时，补一次全量写回
        if (merged || !/<spots>[\s\S]*?<spot\s/.test(xml)) {
          dirty = true
          await flushNow()
        }
        return source
      }
    }
    // 首次运行或文件损坏：把本地现有数据推上去
    source = 'local'
    dirty = true
    await flushNow()
    return source
  } catch {
    available = false
    source = 'none'
    return source
  } finally {
    window.clearTimeout(timer)
  }
}

/** 立即把当前数据写入 XML 文件，返回是否成功 */
export async function flushNow(): Promise<boolean> {
  if (!available) return false
  const xml = dumpStoreXml()
  if (!dirty && xml === lastXml) return true
  try {
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'Content-Type': 'application/xml; charset=utf-8' },
      body: xml,
    })
    if (!res.ok) return false
    lastXml = xml
    dirty = false
    return true
  } catch {
    return false
  }
}

/** 数据变化后延迟回写，避免连续写入产生多次请求 */
export function flushSoon(): void {
  if (!available) return
  dirty = true
  if (flushTimer !== null) window.clearTimeout(flushTimer)
  flushTimer = window.setTimeout(() => {
    flushTimer = null
    void flushNow()
  }, FLUSH_DELAY)
}

// 页面卸载时用 sendBeacon 兜底：防止最后一次修改因防抖还没发出去
window.addEventListener('pagehide', () => {
  if (!available || !dirty) return
  const xml = dumpStoreXml()
  try {
    const blob = new Blob([xml], { type: 'application/xml' })
    navigator.sendBeacon?.(API, blob)
  } catch {
    /* 发送失败时下次启动会以文件内容为准 */
  }
})
