/**
 * 模拟数据层
 * 所有景点均为虚构演示数据，不涉及真实商户、订票或交易
 */
import type { Tag, Spot, RouteTemplate } from './types'

/** 偏好标签体系（问卷与画像共用） */
export const TAGS: Tag[] = [
  { id: 'nature', name: '自然风光', icon: 'bi-tree' },
  { id: 'history', name: '历史文化', icon: 'bi-bank' },
  { id: 'food', name: '地道美食', icon: 'bi-cup-hot' },
  { id: 'family', name: '亲子陪伴', icon: 'bi-people' },
  { id: 'photo', name: '摄影打卡', icon: 'bi-camera' },
  { id: 'relax', name: '休闲放松', icon: 'bi-cup' },
  { id: 'shopping', name: '购物逛街', icon: 'bi-bag' },
  { id: 'adventure', name: '户外运动', icon: 'bi-bicycle' },
  { id: 'night', name: '夜景夜生活', icon: 'bi-moon-stars' },
  { id: 'art', name: '艺术展览', icon: 'bi-palette' },
]

/** 24 个模拟景点，分布于 3 个虚构城市，坐标用于就近规划 */
export const DEFAULT_SPOTS: Spot[] = [
  // —— 星海市（海滨） ——
  { id: 's01', name: '星海湾观景台', city: '星海市', district: '海湾新区', tags: ['nature', 'photo', 'night'], x: 14, y: 18, ticket: 0, duration: 2, rating: 4.8, desc: '俯瞰整片海湾的绝佳位置，日落时分光线最佳，适合慢节奏散步与摄影。', icon: 'bi-sunset', theme: 'primary' },
  { id: 's02', name: '星海公园', city: '星海市', district: '海湾新区', tags: ['nature', 'family', 'relax'], x: 22, y: 20, ticket: 0, duration: 3, rating: 4.6, desc: '开放式滨海公园，草坪宽广、设施完善，亲子与休闲的首选地。', icon: 'bi-tree', theme: 'success' },
  { id: 's03', name: '海月渔村', city: '星海市', district: '渔港片区', tags: ['food', 'photo'], x: 18, y: 30, ticket: 60, duration: 2.5, rating: 4.5, desc: '保留渔港风貌的老村，可品尝海鲜小吃，街巷色彩适合人文摄影。', icon: 'bi-fish', theme: 'warning' },
  { id: 's04', name: '星海博物馆', city: '星海市', district: '文化中心', tags: ['history', 'art'], x: 26, y: 16, ticket: 40, duration: 2, rating: 4.7, desc: '常设海洋文化与城市历史展览，展陈设计现代，适合半日参观。', icon: 'bi-bank', theme: 'info' },
  { id: 's05', name: '云顶灯塔', city: '星海市', district: '海湾新区', tags: ['photo', 'night', 'relax'], x: 12, y: 26, ticket: 20, duration: 1.5, rating: 4.4, desc: '白色灯塔立在礁石之上，夜晚灯光与海面交相辉映，是城市地标。', icon: 'bi-lighthouse', theme: 'primary' },
  { id: 's06', name: '星海老街', city: '星海市', district: '老城区', tags: ['food', 'shopping', 'history'], x: 24, y: 28, ticket: 0, duration: 3, rating: 4.3, desc: '骑楼街巷汇聚本地小吃与手信店铺，适合边逛边吃。', icon: 'bi-shop', theme: 'warning' },
  { id: 's07', name: '滨海骑行道', city: '星海市', district: '海湾新区', tags: ['adventure', 'nature'], x: 28, y: 22, ticket: 15, duration: 2, rating: 4.6, desc: '沿海岸线铺设的专用骑行道，可租借单车，沿途风景开阔。', icon: 'bi-bicycle', theme: 'success' },
  { id: 's08', name: '星海艺术中心', city: '星海市', district: '文化中心', tags: ['art', 'relax'], x: 20, y: 12, ticket: 50, duration: 2, rating: 4.5, desc: '定期举办当代艺术与影像展览，空间设计极具现代感。', icon: 'bi-palette', theme: 'purple' },

  // —— 云州市（历史名城） ——
  { id: 's09', name: '云州古城墙', city: '云州市', district: '古城片区', tags: ['history', 'photo'], x: 60, y: 22, ticket: 30, duration: 2, rating: 4.7, desc: '保存完好的明代城墙，可登城远眺，清晨与傍晚光影尤为出片。', icon: 'bi-arch', theme: 'warning' },
  { id: 's10', name: '云州博物馆', city: '云州市', district: '古城片区', tags: ['history', 'art', 'family'], x: 68, y: 26, ticket: 0, duration: 3, rating: 4.8, desc: '免费开放的综合性博物馆，馆藏丰富，设有儿童互动展厅。', icon: 'bi-bank', theme: 'info' },
  { id: 's11', name: '青石老街', city: '云州市', district: '老城片区', tags: ['food', 'shopping', 'history'], x: 66, y: 34, ticket: 0, duration: 2.5, rating: 4.4, desc: '青石板铺就的传统街巷，老字号小吃与文创店铺集中。', icon: 'bi-shop-window', theme: 'warning' },
  { id: 's12', name: '云州园林', city: '云州市', district: '古城片区', tags: ['nature', 'relax', 'photo'], x: 72, y: 20, ticket: 35, duration: 2.5, rating: 4.6, desc: '典型的江南古典园林，亭台水榭布局精巧，适合慢游与写生。', icon: 'bi-flower1', theme: 'success' },
  { id: 's13', name: '城南书院', city: '云州市', district: '老城片区', tags: ['history', 'art', 'relax'], x: 62, y: 32, ticket: 20, duration: 1.5, rating: 4.3, desc: '古书院改建的文化空间，环境清幽，常有书画与讲座活动。', icon: 'bi-journal-bookmark', theme: 'secondary' },
  { id: 's14', name: '云州美食广场', city: '云州市', district: '新城片区', tags: ['food', 'shopping'], x: 70, y: 36, ticket: 0, duration: 2, rating: 4.2, desc: '集合本地特色餐饮的小吃广场，价格亲民，选择多样。', icon: 'bi-egg-fried', theme: 'danger' },
  { id: 's15', name: '城市美术馆', city: '云州市', district: '新城片区', tags: ['art', 'photo'], x: 74, y: 30, ticket: 25, duration: 2, rating: 4.5, desc: '公益性美术馆，主打本土艺术家作品，建筑本身也是打卡点。', icon: 'bi-palette', theme: 'purple' },
  { id: 's16', name: '云州夜市', city: '云州市', district: '老城片区', tags: ['food', 'night', 'shopping'], x: 64, y: 38, ticket: 0, duration: 2, rating: 4.3, desc: '夜间开放的综合市集，小吃、手作、演艺氛围热闹。', icon: 'bi-lantern', theme: 'danger' },

  // —— 临江市（山水） ——
  { id: 's17', name: '临江大峡谷', city: '临江市', district: '峡谷片区', tags: ['nature', 'adventure', 'photo'], x: 40, y: 70, ticket: 80, duration: 4, rating: 4.9, desc: '山势险峻、溪流清澈，设有观景栈道与徒步路线，适合深度户外。', icon: 'bi-mountains', theme: 'success' },
  { id: 's18', name: '临江湖公园', city: '临江市', district: '湖滨片区', tags: ['nature', 'family', 'relax'], x: 50, y: 72, ticket: 0, duration: 3, rating: 4.6, desc: '环湖公园，湖面开阔、步道平缓，适合家庭散步与野餐。', icon: 'bi-water', theme: 'primary' },
  { id: 's19', name: '飞瀑观景台', city: '临江市', district: '峡谷片区', tags: ['nature', 'photo'], x: 38, y: 80, ticket: 30, duration: 2, rating: 4.7, desc: '近距离观赏多级瀑布的观景平台，雨后水量充沛时最为壮观。', icon: 'bi-waterfall', theme: 'info' },
  { id: 's20', name: '临江动物园', city: '临江市', district: '湖滨片区', tags: ['family', 'adventure'], x: 52, y: 80, ticket: 90, duration: 4, rating: 4.4, desc: '依山而建的动物园，设有亲子互动区与科普讲解。', icon: 'bi-emoji-smile', theme: 'warning' },
  { id: 's21', name: '竹林步道', city: '临江市', district: '峡谷片区', tags: ['nature', 'relax', 'photo'], x: 44, y: 84, ticket: 10, duration: 2, rating: 4.5, desc: '穿行于茂密竹林的平缓步道，空气清新，夏季格外凉爽。', icon: 'bi-tree', theme: 'success' },
  { id: 's22', name: '临江大桥夜景', city: '临江市', district: '湖滨片区', tags: ['night', 'photo'], x: 48, y: 68, ticket: 0, duration: 1.5, rating: 4.3, desc: '跨江大桥夜间亮灯，江面倒影成景，是城市夜景代表。', icon: 'bi-moon-stars', theme: 'primary' },
  { id: 's23', name: '山地自行车公园', city: '临江市', district: '峡谷片区', tags: ['adventure', 'nature'], x: 36, y: 74, ticket: 40, duration: 3, rating: 4.6, desc: '专业山地车赛道与租赁服务，按难度分级，适合运动爱好者。', icon: 'bi-bicycle', theme: 'danger' },
  { id: 's24', name: '临江温泉小镇', city: '临江市', district: '温泉片区', tags: ['relax', 'family'], x: 54, y: 86, ticket: 120, duration: 3, rating: 4.5, desc: '天然温泉主题小镇，设施完善，适合行程尾声放松身心。', icon: 'bi-thermometer-sun', theme: 'warning' },
]

/** 默认路线模板 */
export const DEFAULT_TEMPLATES: RouteTemplate[] = [
  { id: 't01', name: '星海海滨深度游', strategy: 'deep', tagIds: ['nature', 'photo', 'night'], days: 3, desc: '围绕海滨风光与城市夜景，安排充实而深入的三日行程。', enabled: true },
  { id: 't02', name: '云州文化轻松行', strategy: 'relaxed', tagIds: ['history', 'art', 'food'], days: 2, desc: '古城与博物馆为主，景点集中、步行可达，节奏舒缓。', enabled: true },
  { id: 't03', name: '临江山水省钱游', strategy: 'budget', tagIds: ['nature', 'adventure'], days: 2, desc: '优先免费与低价景点，串联峡谷与湖滨自然风光。', enabled: true },
]
