/**
 * 全局类型定义
 * 旅游路线智能推荐系统 —— 所有模块共享的数据结构
 */

/** 偏好标签 */
export interface Tag {
  id: string
  name: string
  icon: string
}

/** 景点（全部为模拟数据） */
export interface Spot {
  id: string
  name: string
  city: string
  district: string
  tags: string[]
  /** 平面坐标 x（0-100），用于贪心就近规划 */
  x: number
  /** 平面坐标 y（0-100） */
  y: number
  /** 门票价格（元） */
  ticket: number
  /** 建议游玩时长（小时） */
  duration: number
  /** 评分（0-5） */
  rating: number
  desc: string
  /** bootstrap-icons 图标类名 */
  icon: string
  /** 主题色 token（Bootstrap 语义色） */
  theme: string
}

/** 用户画像（由问卷构建） */
export interface Profile {
  id: string
  name: string
  /** tagId -> 偏好权重（1-5） */
  preferences: Record<string, number>
  /** 游玩天数 */
  days: number
  /** 总预算（元） */
  budget: number
  /** 游玩节奏 */
  pace: 'relaxed' | 'normal' | 'intense'
  /** 出行同伴 */
  companion: string
  createdAt: string
}

/** 单日行程 */
export interface DayPlan {
  day: number
  spots: Spot[]
  cost: number
  distance: number
  duration: number
}

/** 推荐策略 */
export type Strategy = 'deep' | 'relaxed' | 'budget'

/** 生成的游玩路线 */
export interface Route {
  id: string
  name: string
  strategy: Strategy
  profileId: string
  days: DayPlan[]
  totalCost: number
  totalDistance: number
  avgRating: number
  /** 与用户画像的匹配度（0-100） */
  matchScore: number
  createdAt: string
}

/** 路线模板（管理后台维护） */
export interface RouteTemplate {
  id: string
  name: string
  strategy: Strategy
  tagIds: string[]
  days: number
  desc: string
  enabled: boolean
}

/** 收藏的路线（存快照，避免原路线被清理后失效） */
export interface Favorite {
  id: string
  route: Route
  createdAt: string
}

/** 存储键集合 */
export const STORAGE_KEYS = {
  SPOTS: 'travel_spots',
  PROFILES: 'travel_profiles',
  ROUTES: 'travel_routes',
  FAVORITES: 'travel_favorites',
  TEMPLATES: 'travel_templates',
} as const

/** 策略中文名映射 */
export const STRATEGY_LABEL: Record<Strategy, string> = {
  deep: '深度体验',
  relaxed: '轻松省心',
  budget: '省钱性价比',
}

/** 策略说明映射 */
export const STRATEGY_DESC: Record<Strategy, string> = {
  deep: '偏好权重优先，每天少而精，充分体验标签匹配度高的景点',
  relaxed: '距离惩罚优先，减少跨区奔波，节奏舒缓适合家庭出游',
  budget: '门票成本优先，在预算内串联更多高性价比景点',
}
