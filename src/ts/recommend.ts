/**
 * 智能推荐引擎
 * 多目标评分（偏好标签 + 热门玩法 + 热度 + 年轻向）+ 贪心就近规划
 * 按三种策略生成可比较的游玩路线
 */
import type { Profile, Spot, DayPlan, Route, Strategy } from './types'
import { STRATEGY_DESC, STRATEGY_LABEL } from './types'
import { PLAYS } from './mockData'
import { uid } from './storage'

/** 策略权重配置：标签 / 玩法 / 热度 / 年轻向 / 距离 / 成本 的相对重要性 */
interface StrategyWeight {
  /** 偏好标签命中权重 */
  tag: number
  /** 热门玩法命中权重 */
  play: number
  /** 景点热度权重 */
  heat: number
  /** 年轻向点位权重 */
  young: number
  /** 每公里距离惩罚 */
  distance: number
  /** 每 10 元门票的惩罚 */
  cost: number
  /** 候选池门票上限 */
  maxTicket: number
  /** 候选池热度下限 */
  minHeat: number
  /** 每日可用游玩时长（小时） */
  dayHours: number
}

// 距离按真实公里数标定：广州市区景点间多为 1-20km
const STRATEGY_WEIGHTS: Record<Strategy, StrategyWeight> = {
  deep: { tag: 0.38, play: 1.3, heat: 0.7, young: 1.6, distance: 0.12, cost: 0.05, maxTicket: Infinity, minHeat: 2, dayHours: 9 },
  relaxed: { tag: 0.3, play: 1.0, heat: 0.7, young: 1.3, distance: 0.55, cost: 0.06, maxTicket: Infinity, minHeat: 1, dayHours: 8 },
  budget: { tag: 0.32, play: 1.0, heat: 0.6, young: 1.2, distance: 0.25, cost: 1.1, maxTicket: 120, minHeat: 1, dayHours: 10 },
}

/** Haversine 球面距离，返回真实公里数（基于 GCJ-02 经纬度） */
function distance(a: Spot, b: Spot): number {
  return distanceKm(a, b)
}

/**
 * 【优化】两点间球面距离（公里，Haversine，GCJ-02 经纬度）。
 * 从私有 distance 抽为公共导出，供行程拖拽重排后的统计重算、
 * 景点页「距离最近」排序等场景复用，避免多处各写一遍公式。
 */
export function distanceKm(a: { lng: number; lat: number }, b: { lng: number; lat: number }): number {
  const R = 6371 // 地球平均半径（km）
  const rad = (deg: number) => (deg * Math.PI) / 180
  const dLat = rad(b.lat - a.lat)
  const dLng = rad(b.lng - a.lng)
  const lat1 = rad(a.lat)
  const lat2 = rad(b.lat)
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

/**
 * 【优化】贪心就近重排一天的景点（对标去哪儿「一键优化顺序，避免走回头路」）。
 * 从离几何中心最远的端点出发，每一步选离当前点最近的下一个点，
 * 使总折返最少；原数组不被修改。
 */
export function sortByNearest(spots: Spot[]): Spot[] {
  if (spots.length <= 2) return [...spots]
  // 起点选离质心最远的点：从城区一端向另一端推进，避免从中间出发来回折返
  const cLng = spots.reduce((s, p) => s + p.lng, 0) / spots.length
  const cLat = spots.reduce((s, p) => s + p.lat, 0) / spots.length
  const remaining = [...spots]
  let startIndex = 0
  let maxDist = -1
  remaining.forEach((p, i) => {
    const d = distanceKm(p, { lng: cLng, lat: cLat })
    if (d > maxDist) {
      maxDist = d
      startIndex = i
    }
  })
  const ordered: Spot[] = []
  let current = remaining.splice(startIndex, 1)[0]
  ordered.push(current)
  while (remaining.length) {
    let bestIndex = 0
    let bestDist = Infinity
    remaining.forEach((p, i) => {
      const d = distanceKm(current, p)
      if (d < bestDist) {
        bestDist = d
        bestIndex = i
      }
    })
    current = remaining.splice(bestIndex, 1)[0]
    ordered.push(current)
  }
  return ordered
}

/**
 * 【优化】重算路线统计数据：用户拖拽调序 / 增删景点 / 一键优化后调用。
 * 就地更新 day 与 route 上的 cost / duration / distance / totalCost /
 * totalDistance / avgRating / hotSpotCount，保证卡片统计与行程内容一致。
 */
export function recalcRoute(route: Route): void {
  const round1 = (n: number): number => Math.round(n * 10) / 10
  route.days.forEach((day) => {
    day.cost = round1(day.spots.reduce((s, x) => s + x.ticket, 0))
    day.duration = round1(day.spots.reduce((s, x) => s + x.duration, 0))
    let dist = 0
    for (let i = 1; i < day.spots.length; i++) {
      dist += distanceKm(day.spots[i - 1], day.spots[i])
    }
    day.distance = round1(dist)
  })
  const all = route.days.flatMap((d) => d.spots)
  route.totalCost = round1(all.reduce((s, x) => s + x.ticket, 0))
  route.totalDistance = round1(route.days.reduce((s, d) => s + d.distance, 0))
  route.avgRating = all.length ? round1(all.reduce((s, x) => s + x.rating, 0) / all.length) : 0
  route.hotSpotCount = all.filter((s) => s.heat >= 4).length
}

/** 用户选中的玩法 id（兼容旧画像） */
function userPlays(profile: Profile): string[] {
  return Array.isArray(profile.plays) ? profile.plays : []
}

/**
 * 出行同伴带来的「年轻向」偏好系数
 * 朋友结伴 / 伴侣同行 更看重潮流街区、夜景与出片机位；亲子家庭更看重经典与亲子点
 */
function youngFactor(companion: string): number {
  if (companion.includes('朋友')) return 1
  if (companion.includes('伴侣')) return 0.85
  if (companion.includes('独自')) return 0.7
  return 0.25
}

/** 标签加权匹配分：景点标签命中的画像权重之和 */
function tagScore(spot: Spot, profile: Profile): number {
  return spot.tags.reduce((sum, tag) => sum + (profile.preferences[tag] || 0), 0)
}

/** 玩法命中分：用户选择的玩法里，景点能满足几个 */
function playScore(spot: Spot, profile: Profile): number {
  const chosen = userPlays(profile)
  if (!chosen.length) return 0
  const hit = spot.plays.filter((p) => chosen.includes(p)).length
  return hit * 2.2
}

/** 每日景点数（按节奏，热门策略至少 3 个） */
function spotsPerDay(profile: Profile, strategy: Strategy): number {
  const base = profile.pace === 'intense' ? 4 : profile.pace === 'relaxed' ? 2 : 3
  return strategy === 'deep' ? Math.max(base, 3) : base
}

/** 贪心就近规划单条路线 */
function planOne(profile: Profile, spots: Spot[], strategy: Strategy, used: Set<string>): Route {
  const weight = STRATEGY_WEIGHTS[strategy]
  const chosenPlays = userPlays(profile)
  const young = youngFactor(profile.companion)

  // 1) 候选池：门票与热度过滤；热门策略优先保留与偏好标签相关的点
  let candidates = spots.filter((s) => s.ticket <= weight.maxTicket && s.heat >= weight.minHeat)
  if (strategy === 'deep') {
    const tagged = candidates.filter((s) => s.tags.some((t) => profile.preferences[t] !== undefined))
    if (tagged.length >= profile.days * 2) candidates = tagged
  }
  if (!candidates.length) candidates = [...spots]

  // 2) 预算约束：门票总额不超过总预算的 50%（其余留给餐饮交通）
  const ticketBudget = Math.max(40, profile.budget * 0.5)
  const perDaySlots = spotsPerDay(profile, strategy)
  const days: DayPlan[] = []
  let remaining = [...candidates]
  let current: Spot | null = null
  let totalTicket = 0

  for (let d = 1; d <= profile.days && remaining.length; d++) {
    const daySpots: Spot[] = []
    let dayCost = 0
    let dayDuration = 0
    let dayDistance = 0

    for (let i = 0; i < perDaySlots && remaining.length; i++) {
      let bestIndex = -1
      let bestValue = -Infinity

      remaining.forEach((spot, index) => {
        const dist = current ? distance(current, spot) : 0
        // 综合得分：标签匹配 + 玩法命中 + 热度 + 年轻向，减去距离与门票惩罚
        // 已被前面路线用过的点轻微降权，让三条路线各有侧重而不是复制同一条
        const value =
          tagScore(spot, profile) * weight.tag +
          playScore(spot, profile) * weight.play +
          spot.heat * weight.heat +
          (spot.young ? young : 0) * weight.young +
          (spot.rating - 4) * 2 -
          dist * weight.distance -
          (spot.ticket / 10) * weight.cost -
          (used.has(spot.id) ? 5.5 : 0)

        const costOk = totalTicket + spot.ticket <= ticketBudget
        // 首日第一个点不检查时长上限，避免出现「一天一个点也排不进」的空行程
        const timeOk = dayDuration === 0 || dayDuration + spot.duration <= weight.dayHours
        if (costOk && timeOk && value > bestValue) {
          bestValue = value
          bestIndex = index
        }
      })

      if (bestIndex < 0) break

      const chosen = remaining.splice(bestIndex, 1)[0]
      daySpots.push(chosen)
      dayCost += chosen.ticket
      dayDuration += chosen.duration
      totalTicket += chosen.ticket
      if (current) dayDistance += distance(current, chosen)
      current = chosen
    }

    if (daySpots.length) {
      days.push({
        day: d,
        spots: daySpots,
        cost: dayCost,
        distance: Math.round(dayDistance * 10) / 10,
        duration: Math.round(dayDuration * 10) / 10,
      })
    }
  }

  const allSpots = days.flatMap((day) => day.spots)
  const avgRating = allSpots.length ? allSpots.reduce((sum, s) => sum + s.rating, 0) / allSpots.length : 0

  // 匹配度：偏好覆盖率 + 玩法覆盖率 + 单点匹配密度
  // 覆盖率回答「你喜欢的类型是否都安排上了」，密度回答「每个点是不是都对味」
  const prefSum = Object.values(profile.preferences).reduce((sum, w) => sum + w, 0) || 1
  const coveredTags = new Set(allSpots.flatMap((s) => s.tags))
  const tagCoverage =
    Object.entries(profile.preferences).reduce((sum, [tag, w]) => sum + (coveredTags.has(tag) ? w : 0), 0) / prefSum
  const coveredPlays = new Set(allSpots.flatMap((s) => s.plays))
  const playCoverage = chosenPlays.length
    ? chosenPlays.filter((p) => coveredPlays.has(p)).length / chosenPlays.length
    : tagCoverage
  const avgTagRatio = allSpots.length
    ? allSpots.reduce((sum, s) => sum + tagScore(s, profile) / prefSum, 0) / allSpots.length
    : 0
  const matchScore = Math.max(
    0,
    Math.min(97, Math.round((tagCoverage * 0.35 + playCoverage * 0.25 + avgTagRatio * 0.4) * 100)),
  )

  // 玩法命中统计：整条路线覆盖最多的几种玩法
  const playCount: Record<string, number> = {}
  allSpots.forEach((s) => s.plays.forEach((p) => (playCount[p] = (playCount[p] || 0) + 1)))
  const playHits = PLAYS.filter((p) => playCount[p.id])
    .sort((a, b) => playCount[b.id] - playCount[a.id])
    .slice(0, 3)
    .map((p) => p.name)

  return {
    id: uid('route'),
    name: `${STRATEGY_LABEL[strategy]} · ${profile.days}日游`,
    strategy,
    profileId: profile.id,
    days,
    totalCost: allSpots.reduce((sum, s) => sum + s.ticket, 0),
    totalDistance: Math.round(days.reduce((sum, d) => sum + d.distance, 0) * 10) / 10,
    avgRating: Math.round(avgRating * 10) / 10,
    matchScore,
    playHits,
    hotSpotCount: allSpots.filter((s) => s.heat >= 4).length,
    createdAt: new Date().toISOString(),
  }
}

/** 生成三条策略路线（后一条会避开前面已用过的景点，避免三条完全雷同） */
export function generateRoutes(profile: Profile, spots: Spot[]): Route[] {
  const strategies: Strategy[] = ['deep', 'relaxed', 'budget']
  const used = new Set<string>()
  return strategies.map((strategy) => {
    const route = planOne(profile, spots, strategy, used)
    route.days.forEach((day) => day.spots.forEach((s) => used.add(s.id)))
    return route
  })
}

/** 获取策略说明（供页面展示） */
export function getStrategyDesc(strategy: Strategy): string {
  return STRATEGY_DESC[strategy]
}
