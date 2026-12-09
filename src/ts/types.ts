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

/** 热门玩法（年轻人出行视角下的具体玩法，与偏好标签是两个维度） */
export interface Play {
  id: string
  name: string
  icon: string
  desc: string
}

/** 景点（真实地图数据，坐标为 GCJ-02） */
export interface Spot {
  id: string
  name: string
  city: string
  district: string
  tags: string[]
  /** 该景点可玩的热门玩法 id */
  plays: string[]
  /** 热度（1-5，越高越是当下热门） */
  heat: number
  /** 是否偏年轻客群（潮流街区、夜景、潮流玩法等） */
  young: boolean
  /** 经度（GCJ-02，高德地图坐标系） */
  lng: number
  /** 纬度（GCJ-02，高德地图坐标系） */
  lat: number
  /** 详细地址 */
  address: string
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
  /** 选中的热门玩法 id */
  plays: string[]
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
  /** 命中的玩法名（用于卡片上展示「为什么推荐」） */
  playHits: string[]
  /** 行程覆盖的热门景点数 */
  hotSpotCount: number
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

/** 注册用户（纯本地演示，密码以简单哈希存储，不上传服务器） */
export interface User {
  id: string
  /** 登录账号（唯一） */
  username: string
  /** 邮箱（唯一） */
  email: string
  /** 手机号 */
  phone: string
  /** 密码哈希（演示用途，非生产级加密） */
  passwordHash: string
  /** 注册时间 */
  createdAt: string
}

/** 首页「位置入口」选中的城市（定位或搜索得到，仅展示用） */
export interface CityInfo {
  name: string
  lng: number
  lat: number
  adcode?: string
  fromLocation?: boolean
  /** 记录时间，用于展示「上次定位」 */
  updatedAt?: string
}

/** 存储键集合 */
export const STORAGE_KEYS = {
  SPOTS: 'travel_spots',
  PROFILES: 'travel_profiles',
  ROUTES: 'travel_routes',
  FAVORITES: 'travel_favorites',
  TEMPLATES: 'travel_templates',
  USERS: 'travel_users',
  CURRENT_USER: 'travel_current_user',
  /** 首页「位置入口」定位/选中的城市（用于展示，不改推荐逻辑） */
  CITY: 'travel_city',
} as const

/** 策略中文名映射 */
export const STRATEGY_LABEL: Record<Strategy, string> = {
  deep: '热门玩法',
  relaxed: '轻松周末',
  budget: '高性价比',
}

/** 策略说明映射 */
export const STRATEGY_DESC: Record<Strategy, string> = {
  deep: '按你的偏好与玩法命中率排序，优先当季热门，每天 2-3 个点并留足拍照时间',
  relaxed: '距离优先，同片区串成一条线，不跨区奔波，适合不想赶行程的周末',
  budget: '门票与人均花费优先，多用免费又出片的热门点位，预算内打卡更多',
}
