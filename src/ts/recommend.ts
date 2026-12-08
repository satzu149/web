/**
 * 智能推荐引擎
 * 标签加权评分 + 贪心就近规划，按三种策略生成多条游玩路线
 */
import type { Profile, Spot, DayPlan, Route, Strategy } from './types'
import { STRATEGY_DESC, STRATEGY_LABEL } from './types'
import { uid } from './storage'

/** 策略权重配置：标签 / 距离 / 成本 三者的相对重要性 */
interface StrategyWeight {
  tag: number
  distance: number
  cost: number
  /** 候选池过滤：只保留与偏好标签相关的景点 */
  preferTaggedOnly: boolean
  /** 候选池门票上限 */
  maxTicket: number
}

const STRATEGY_WEIGHTS: Record<Strategy, StrategyWeight> = {
  deep: { tag: 1.0, distance: 0.3, cost: 0.02, preferTaggedOnly: true, maxTicket: Infinity },
  relaxed: { tag: 0.5, distance: 1.2, cost: 0.05, preferTaggedOnly: false, maxTicket: Infinity },
  budget: { tag: 0.4, distance: 0.4, cost: 0.8, preferTaggedOnly: false, maxTicket: 100 },
}

/** 欧氏距离（平面坐标） */
function distance(a: Spot, b: Spot): number {
  return Math.sqrt((a.x - b.x) ** 2 + (a.y - b.y) ** 2)
}

/** 标签加权匹配分：景点标签命中的画像权重之和 + 评分微调 */
function tagScore(spot: Spot, profile: Profile): number {
  const hit = spot.tags.reduce((sum, tag) => sum + (profile.preferences[tag] || 0), 0)
  return hit + (spot.rating - 4)
}

/** 每日景点数（按节奏） */
function spotsPerDay(profile: Profile): number {
  return profile.pace === 'intense' ? 4 : profile.pace === 'relaxed' ? 2 : 3
}

/** 贪心就近规划单条路线 */
function planOne(profile: Profile, spots: Spot[], strategy: Strategy): Route {
  const weight = STRATEGY_WEIGHTS[strategy]

  // 1) 候选池过滤
  let candidates = spots.filter((s) => s.ticket <= weight.maxTicket)
  if (weight.preferTaggedOnly) {
    const tagged = candidates.filter((s) => s.tags.some((t) => profile.preferences[t] !== undefined))
    if (tagged.length >= profile.days) candidates = tagged
  }

  // 2) 预算约束：门票总额不超过总预算的 50%（其余留给餐饮交通）
  const ticketBudget = profile.budget * 0.5
  const perDaySlots = spotsPerDay(profile)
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
        const tag = tagScore(spot, profile)
        const dist = current ? distance(current, spot) : 0
        // 综合得分：标签匹配加分、距离惩罚、成本惩罚、评分加成
        const value =
          tag * weight.tag -
          dist * weight.distance -
          (spot.ticket / 10) * weight.cost +
          (spot.rating - 4) * 0.5

        const costOk = totalTicket + spot.ticket <= ticketBudget
        const timeOk = dayDuration + spot.duration <= 10
        if (costOk && timeOk && value > bestValue) {
          bestValue = value
          bestIndex = index
        }
      })

      // 当天已排满或无满足约束的景点，提前结束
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
        distance: Math.round(dayDistance * 5) / 10, // 1 坐标单位 ≈ 0.5km
        duration: Math.round(dayDuration * 10) / 10,
      })
    }
  }

  const allSpots = days.flatMap((day) => day.spots)
  const avgRating = allSpots.length
    ? allSpots.reduce((sum, s) => sum + s.rating, 0) / allSpots.length
    : 0
  // 匹配度：标签平均分归一化到 0-100
  const avgTag = allSpots.length
    ? allSpots.reduce((sum, s) => sum + tagScore(s, profile), 0) / allSpots.length
    : 0
  const matchScore = Math.min(100, Math.round(avgTag * 12))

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
    createdAt: new Date().toISOString(),
  }
}

/** 生成三条策略路线 */
export function generateRoutes(profile: Profile, spots: Spot[]): Route[] {
  const strategies: Strategy[] = ['deep', 'relaxed', 'budget']
  return strategies.map((strategy) => planOne(profile, spots, strategy))
}

/** 获取策略说明（供页面展示） */
export function getStrategyDesc(strategy: Strategy): string {
  return STRATEGY_DESC[strategy]
}
