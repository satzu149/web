/**
 * 多城市景点数据与城市元信息
 *
 * 设计：
 * - CITY_SPOTS 按城市名索引，每座城市一份精细景点库（经纬度 GCJ-02、门票、
 *   时长、评分、玩法、热度、年轻向，与广州库同构）。
 * - 内置城市：广州（复用 mockData.DEFAULT_SPOTS，40 条完整）、深圳、成都、
 *   北京、上海。切换到这些城市时直接使用精细数据，景点/玩法/推荐全部联动。
 * - 内置之外的城市：由 city 模块用高德 POI 实时拉取兜底（名称+坐标+地址），
 *   门票/评分/玩法用近似值。
 *
 * 数据来源：公开资料与官方开放数据整理，门票/时长/评分为近似参考值，
 * 不涉及真实商户、订票或交易。
 */
import type { Spot } from './types'
import { DEFAULT_SPOTS } from './mockData'

export interface CityMeta {
  /** 城市名（含「市」） */
  name: string
  /** 行政区划代码（用于高德 POI 兜底的城市限定） */
  adcode: string
  /** 城市中心坐标（GCJ-02） */
  lng: number
  lat: number
}

/** 内置城市元信息（顺序即首页默认展示顺序） */
export const BUILTIN_CITIES: CityMeta[] = [
  { name: '广州市', adcode: '440100', lng: 113.2644, lat: 23.1291 },
  { name: '深圳市', adcode: '440300', lng: 114.0579, lat: 22.5431 },
  { name: '成都市', adcode: '510100', lng: 104.0668, lat: 30.5728 },
  { name: '北京市', adcode: '110000', lng: 116.4074, lat: 39.9042 },
  { name: '上海市', adcode: '310000', lng: 121.4737, lat: 31.2304 },
]

/** 城市名 → 精细景点库（广州复用 mockData 的 40 条完整数据） */
export const CITY_SPOTS: Record<string, Spot[]> = {
  广州市: DEFAULT_SPOTS,

  深圳市: [
    { id: 'sz01', name: '深圳湾公园', city: '深圳市', district: '南山区', address: '滨海大道深圳湾公园', tags: ['nature', 'photo', 'relax'], plays: ['cycling', 'sunset', 'picnic'], heat: 5, young: true, lng: 113.95402, lat: 22.52194, ticket: 0, duration: 2.5, rating: 4.7, desc: '沿深圳湾的滨海公园，红树林、海鸟与对岸香港的山峦同框，骑行与看日落都是绝佳体验。', icon: 'bi-tree', theme: 'success' },
    { id: 'sz02', name: '深圳人才公园', city: '深圳市', district: '南山区', address: '科苑南路3329号', tags: ['photo', 'relax', 'night'], plays: ['nightview', 'citywalk', 'photospot'], heat: 4, young: true, lng: 113.94819, lat: 22.51221, ticket: 0, duration: 1.5, rating: 4.5, desc: '高楼环抱的城市公园，湖面与玻璃栈道倒映天际线，夜晚灯光秀与城市夜景是热门机位。', icon: 'bi-building', theme: 'primary' },
    { id: 'sz03', name: '世界之窗', city: '深圳市', district: '南山区', address: '深南大道9037号', tags: ['adventure', 'family', 'photo'], plays: ['thrill', 'photospot', 'nightview'], heat: 4, young: true, lng: 113.97232, lat: 22.53682, ticket: 220, duration: 5, rating: 4.5, desc: '把世界著名地标微缩于一园的主题公园，埃菲尔铁塔、金字塔等可看可拍，晚上还有灯光秀。', icon: 'bi-lightning-charge', theme: 'purple' },
    { id: 'sz04', name: '欢乐谷', city: '深圳市', district: '南山区', address: '侨城西街1号', tags: ['adventure', 'family'], plays: ['thrill', 'waterpark'], heat: 4, young: true, lng: 113.97802, lat: 22.54716, ticket: 230, duration: 6, rating: 4.6, desc: '大型主题乐园，过山车、跳楼机等刺激项目齐全，是年轻人解压与家庭出游的热门选择。', icon: 'bi-lightning-charge', theme: 'purple' },
    { id: 'sz05', name: '深圳湾万象城', city: '深圳市', district: '南山区', address: '科苑南路2666号', tags: ['shopping', 'food'], plays: ['shopping', 'cafe'], heat: 3, young: true, lng: 113.94107, lat: 22.51784, ticket: 0, duration: 2, rating: 4.4, desc: '高端购物中心，品牌齐全，餐饮选择丰富，临海位置适合逛街后散步看海。', icon: 'bi-bag', theme: 'warning' },
    { id: 'sz06', name: '梧桐山', city: '深圳市', district: '罗湖区', address: '莲塘街道梧桐山', tags: ['nature', 'adventure', 'photo'], plays: ['hike', 'sunset', 'photospot'], heat: 4, young: true, lng: 114.20689, lat: 22.58227, ticket: 0, duration: 5, rating: 4.6, desc: '深圳第一高峰，登山道多样，登顶俯瞰深圳与香港，是徒步爱好者的经典线路。', icon: 'bi-mountains', theme: 'success' },
    { id: 'sz07', name: '深圳博物馆', city: '深圳市', district: '福田区', address: '市民中心A区', tags: ['history', 'art', 'family'], plays: ['exhibit'], heat: 3, young: false, lng: 114.06212, lat: 22.54879, ticket: 0, duration: 2, rating: 4.5, desc: '展示深圳改革开放与本地历史的综合性博物馆，免费参观，适合了解城市发展脉络。', icon: 'bi-bank', theme: 'info' },
    { id: 'sz08', name: '莲花山公园', city: '深圳市', district: '福田区', address: '红荔路6030号', tags: ['nature', 'family', 'relax'], plays: ['picnic', 'hike', 'photospot'], heat: 4, young: false, lng: 114.06084, lat: 22.55647, ticket: 0, duration: 2, rating: 4.4, desc: '山顶邓小平雕像俯瞰福田CBD，草坪开阔，放风筝与野餐都合适，是市民休闲热点。', icon: 'bi-tree', theme: 'success' },
    { id: 'sz09', name: '东部华侨城', city: '深圳市', district: '盐田区', address: '大梅沙东部华侨城', tags: ['adventure', 'family', 'nature'], plays: ['thrill', 'photospot'], heat: 3, young: true, lng: 114.28157, lat: 22.60253, ticket: 180, duration: 6, rating: 4.4, desc: '山海主题的度假区，茶溪谷与大侠谷各有特色，观光缆车与生态园适合亲子。', icon: 'bi-mountains', theme: 'success' },
    { id: 'sz10', name: '大梅沙海滨公园', city: '深圳市', district: '盐田区', address: '梅沙街道盐梅路', tags: ['nature', 'family', 'relax'], plays: ['waterpark', 'picnic'], heat: 4, young: true, lng: 114.30743, lat: 22.59604, ticket: 0, duration: 3, rating: 4.4, desc: '深圳最著名的免费海滨浴场，沙滩开阔，夏天玩水避暑，海风与日落都惬意。', icon: 'bi-droplet', theme: 'info' },
    { id: 'sz11', name: '蛇口海上世界', city: '深圳市', district: '南山区', address: '太子路海上世界', tags: ['shopping', 'food', 'night'], plays: ['shopping', 'market', 'nightview'], heat: 4, young: true, lng: 113.91159, lat: 22.48887, ticket: 0, duration: 2.5, rating: 4.4, desc: '明华轮地标周边的滨海商圈，餐厅酒吧林立，夜晚喷泉表演与异国风情街很有氛围。', icon: 'bi-shop', theme: 'warning' },
    { id: 'sz12', name: '深圳华侨城创意园', city: '深圳市', district: '南山区', address: '恩平街创意园', tags: ['art', 'shopping', 'photo'], plays: ['exhibit', 'cafe', 'photospot'], heat: 4, young: true, lng: 113.98371, lat: 22.54135, ticket: 0, duration: 2, rating: 4.5, desc: '旧厂房改造的文创园区，画廊、设计店、咖啡馆聚集，涂鸦墙与工业风建筑很出片。', icon: 'bi-palette', theme: 'purple' },
    { id: 'sz13', name: '仙湖植物园', city: '深圳市', district: '罗湖区', address: '莲塘街道仙湖路160号', tags: ['nature', 'photo', 'relax'], plays: ['hike', 'photospot', 'picnic'], heat: 3, young: true, lng: 114.17272, lat: 22.57844, ticket: 15, duration: 3, rating: 4.5, desc: '依山傍湖的植物园，弘法寺坐落其中，苏铁园、桫椤谷与仙人掌温室值得一看。', icon: 'bi-tree', theme: 'success' },
    { id: 'sz14', name: '深圳湾万象天地', city: '深圳市', district: '南山区', address: '深南大道9668号', tags: ['shopping', 'food'], plays: ['shopping', 'cafe', 'livehouse'], heat: 4, young: true, lng: 113.94857, lat: 22.54022, ticket: 0, duration: 2, rating: 4.4, desc: '开放式街区商业，潮流品牌与餐饮云集，户外空间常有市集与音乐活动，年轻人聚集地。', icon: 'bi-bag', theme: 'warning' },
    { id: 'sz15', name: '深圳当代艺术与城市规划馆', city: '深圳市', district: '福田区', address: '福中路184号', tags: ['art', 'photo'], plays: ['exhibit', 'photospot'], heat: 3, young: true, lng: 114.06483, lat: 22.54626, ticket: 0, duration: 2, rating: 4.5, desc: '充满未来感的建筑，常设当代艺术与城市展，流动的曲面空间本身就很出片。', icon: 'bi-palette', theme: 'purple' },
  ],

  成都市: [
    { id: 'cd01', name: '宽窄巷子', city: '成都市', district: '青羊区', address: '长顺街附近', tags: ['history', 'food', 'shopping'], plays: ['citywalk', 'cafe', 'shopping'], heat: 5, young: true, lng: 104.05557, lat: 30.66928, ticket: 0, duration: 2.5, rating: 4.6, desc: '成都最具代表性的历史文化街区，宽巷子、窄巷子、井巷子，老成都院落与茶馆、小吃、文创店交织。', icon: 'bi-shop', theme: 'warning' },
    { id: 'cd02', name: '锦里古街', city: '成都市', district: '武侯区', address: '武侯祠大街231号', tags: ['history', 'food', 'night'], plays: ['citywalk', 'market', 'nightview'], heat: 5, young: true, lng: 104.05497, lat: 30.64568, ticket: 0, duration: 2, rating: 4.5, desc: '仿古商业街，三国文化氛围浓厚，红灯笼下的小吃摊与川剧变脸表演，夜晚尤其热闹。', icon: 'bi-shop', theme: 'warning' },
    { id: 'cd03', name: '武侯祠', city: '成都市', district: '武侯区', address: '武侯祠大街231号', tags: ['history', 'art', 'family'], plays: ['heritage', 'photospot'], heat: 4, young: false, lng: 104.04701, lat: 30.64602, ticket: 50, duration: 2, rating: 4.6, desc: '纪念诸葛亮的祠庙，与刘备惠陵合建，红墙竹影是经典拍照点，三国文化爱好者的必到之地。', icon: 'bi-bank', theme: 'info' },
    { id: 'cd04', name: '成都大熊猫繁育研究基地', city: '成都市', district: '成华区', address: '熊猫大道1375号', tags: ['family', 'nature', 'photo'], plays: ['zoo', 'photospot'], heat: 5, young: true, lng: 104.14293, lat: 30.73628, ticket: 55, duration: 3, rating: 4.8, desc: '看熊猫宝宝卖萌的必去之地，幼年大熊猫活动区人气最高，建议早上开园就去。', icon: 'bi-emoji-smile', theme: 'success' },
    { id: 'cd05', name: '杜甫草堂', city: '成都市', district: '青羊区', address: '青华路37号', tags: ['history', 'art', 'relax'], plays: ['heritage', 'photospot'], heat: 4, young: false, lng: 104.03678, lat: 30.66261, ticket: 50, duration: 2, rating: 4.5, desc: '诗圣杜甫流寓成都时的故居，园林清幽，茅屋与诗碑掩映在竹林间，适合慢慢品味。', icon: 'bi-brush', theme: 'secondary' },
    { id: 'cd06', name: '春熙路', city: '成都市', district: '锦江区', address: '春熙路商圈', tags: ['shopping', 'food'], plays: ['shopping', 'cafe', 'photospot'], heat: 4, young: true, lng: 104.08118, lat: 30.65944, ticket: 0, duration: 2, rating: 4.4, desc: '成都最繁华的商业街，IFS 大熊猫与太古里就在旁边，购物、美食与街拍一站式。', icon: 'bi-bag', theme: 'warning' },
    { id: 'cd07', name: '成都远洋太古里', city: '成都市', district: '锦江区', address: '中纱帽街8号', tags: ['shopping', 'photo', 'art'], plays: ['shopping', 'cafe', 'photospot'], heat: 4, young: true, lng: 104.08522, lat: 30.65645, ticket: 0, duration: 2, rating: 4.5, desc: '开放式低密街区商业，大慈寺旁的现代建筑群，潮流品牌与川西院落混搭，街拍圣地。', icon: 'bi-bag', theme: 'warning' },
    { id: 'cd08', name: '青城山', city: '成都市', district: '都江堰市', address: '青城山镇', tags: ['nature', 'adventure', 'history'], plays: ['hike', 'photospot'], heat: 4, young: true, lng: 103.56991, lat: 30.89992, ticket: 90, duration: 5, rating: 4.6, desc: '道教名山，前山看宫观、后山看山水，绿荫蔽日、溪流潺潺，是成都周边徒步避暑的好去处。', icon: 'bi-mountains', theme: 'success' },
    { id: 'cd09', name: '都江堰', city: '成都市', district: '都江堰市', address: '公园路', tags: ['history', 'nature', 'family'], plays: ['heritage', 'photospot'], heat: 4, young: false, lng: 103.61334, lat: 31.00016, ticket: 80, duration: 4, rating: 4.7, desc: '两千多年历史的伟大水利工程，鱼嘴、飞沙堰、宝瓶口至今仍在灌溉成都平原。', icon: 'bi-bank', theme: 'info' },
    { id: 'cd10', name: '文殊院', city: '成都市', district: '青羊区', address: '文殊院街66号', tags: ['history', 'food', 'relax'], plays: ['heritage', 'cafe', 'citywalk'], heat: 3, young: false, lng: 104.07316, lat: 30.67622, ticket: 0, duration: 1.5, rating: 4.4, desc: '清幽的千年古刹，周边是文殊坊，素斋与盖碗茶闻名，闹市中的安静一隅。', icon: 'bi-bank', theme: 'info' },
    { id: 'cd11', name: '东郊记忆', city: '成都市', district: '成华区', address: '建设南支路4号', tags: ['art', 'photo', 'shopping'], plays: ['livehouse', 'photospot', 'cafe'], heat: 4, young: true, lng: 104.12779, lat: 30.66735, ticket: 0, duration: 2, rating: 4.4, desc: '老工业厂区改造的文创园，音乐演出、livehouse 与涂鸦工业风建筑，是年轻人的潮流聚集地。', icon: 'bi-music-note-beamed', theme: 'purple' },
    { id: 'cd12', name: '人民公园', city: '成都市', district: '青羊区', address: '祠堂街9号', tags: ['relax', 'family', 'food'], plays: ['cafe', 'picnic', 'citywalk'], heat: 4, young: false, lng: 104.05682, lat: 30.66023, ticket: 0, duration: 1.5, rating: 4.4, desc: '喝盖碗茶、掏耳朵、摆龙门阵的成都慢生活缩影，鹤鸣茶社人气最旺。', icon: 'bi-cup-hot', theme: 'secondary' },
    { id: 'cd13', name: '九眼桥', city: '成都市', district: '锦江区', address: '九眼桥', tags: ['night', 'food', 'relax'], plays: ['nightview', 'livehouse', 'cruise'], heat: 4, young: true, lng: 104.08921, lat: 30.64428, ticket: 0, duration: 2, rating: 4.3, desc: '成都夜生活地标，酒吧一条街沿锦江铺开，夜景与夜游锦江都很受欢迎。', icon: 'bi-moon-stars', theme: 'primary' },
    { id: 'cd14', name: '成都博物馆', city: '成都市', district: '青羊区', address: '小河街1号', tags: ['history', 'art', 'family'], plays: ['exhibit'], heat: 3, young: false, lng: 104.06529, lat: 30.65747, ticket: 0, duration: 2, rating: 4.5, desc: '展示成都历史与天府文化的博物馆，皮影、川剧与成都记忆展都值得一看。', icon: 'bi-bank', theme: 'info' },
    { id: 'cd15', name: '都江堰熊猫谷', city: '成都市', district: '都江堰市', address: '玉堂镇熊猫谷', tags: ['family', 'nature'], plays: ['zoo', 'photospot'], heat: 3, young: true, lng: 103.64221, lat: 30.96048, ticket: 55, duration: 3, rating: 4.5, desc: '半野生放养的大熊猫基地，环境清幽，能近距离看熊猫，人少体验好。', icon: 'bi-emoji-smile', theme: 'success' },
  ],

  北京市: [
    { id: 'bj01', name: '故宫博物院', city: '北京市', district: '东城区', address: '景山前街4号', tags: ['history', 'art', 'family'], plays: ['heritage', 'photospot', 'exhibit'], heat: 5, young: false, lng: 116.39723, lat: 39.91753, ticket: 60, duration: 4, rating: 4.9, desc: '明清两代皇宫，世界最大木结构建筑群，红墙黄瓦、中轴线上的必看地标。', icon: 'bi-bank', theme: 'info' },
    { id: 'bj02', name: '天安门广场', city: '北京市', district: '东城区', address: '长安街', tags: ['history', 'family'], plays: ['photospot', 'citywalk'], heat: 5, young: false, lng: 116.39772, lat: 39.90355, ticket: 0, duration: 1.5, rating: 4.8, desc: '世界上最大的城市广场，人民英雄纪念碑与国旗升降仪式是必看内容。', icon: 'bi-bank', theme: 'info' },
    { id: 'bj03', name: '颐和园', city: '北京市', district: '海淀区', address: '新建宫门路19号', tags: ['nature', 'history', 'family'], plays: ['photospot', 'cruise', 'hike'], heat: 5, young: false, lng: 116.27551, lat: 39.99885, ticket: 30, duration: 4, rating: 4.7, desc: '皇家园林，昆明湖与万寿山交相辉映，十七孔桥与长廊是经典景观。', icon: 'bi-tree', theme: 'success' },
    { id: 'bj04', name: '八达岭长城', city: '北京市', district: '延庆区', address: 'G6京藏高速八达岭出口', tags: ['nature', 'adventure', 'history'], plays: ['hike', 'photospot'], heat: 5, young: true, lng: 116.01752, lat: 40.35906, ticket: 40, duration: 5, rating: 4.7, desc: '明长城精华段，登临远眺群山起伏，是到北京必打卡的世界文化遗产。', icon: 'bi-mountains', theme: 'success' },
    { id: 'bj05', name: '南锣鼓巷', city: '北京市', district: '东城区', address: '南锣鼓巷', tags: ['history', 'shopping', 'food'], plays: ['citywalk', 'cafe', 'shopping'], heat: 4, young: true, lng: 116.40329, lat: 39.93591, ticket: 0, duration: 2, rating: 4.4, desc: '老北京胡同与文艺小店交织，逛胡同、吃小吃、淘文创，是年轻人citywalk热点。', icon: 'bi-shop', theme: 'warning' },
    { id: 'bj06', name: '什刹海', city: '北京市', district: '西城区', address: '前海西街', tags: ['relax', 'night', 'photo'], plays: ['citywalk', 'cruise', 'nightview'], heat: 4, young: true, lng: 116.38458, lat: 39.93897, ticket: 0, duration: 2, rating: 4.4, desc: '前海、后海、西海连成的湖区，酒吧街、胡同与荷花市场，夜晚很有情调。', icon: 'bi-water', theme: 'info' },
    { id: 'bj07', name: '798艺术区', city: '北京市', district: '朝阳区', address: '酒仙桥路4号', tags: ['art', 'photo', 'shopping'], plays: ['exhibit', 'photospot', 'cafe'], heat: 4, young: true, lng: 116.49856, lat: 39.98442, ticket: 0, duration: 3, rating: 4.5, desc: '包豪斯老厂房改造的艺术区，画廊、雕塑与涂鸦遍布，北京最具人气的文艺地标。', icon: 'bi-palette', theme: 'purple' },
    { id: 'bj08', name: '天坛公园', city: '北京市', district: '东城区', address: '天坛路甲1号', tags: ['history', 'nature', 'family'], plays: ['heritage', 'photospot', 'picnic'], heat: 4, young: false, lng: 116.41092, lat: 39.88244, ticket: 15, duration: 2.5, rating: 4.7, desc: '明清帝王祭天祈谷的场所，祈年殿造型优美，古柏苍翠，是皇家祭祀建筑代表。', icon: 'bi-bank', theme: 'info' },
    { id: 'bj09', name: '景山公园', city: '北京市', district: '西城区', address: '景山西街44号', tags: ['history', 'photo', 'relax'], plays: ['hike', 'photospot', 'sunset'], heat: 4, young: true, lng: 116.39594, lat: 39.92742, ticket: 2, duration: 1.5, rating: 4.6, desc: '万春亭是俯瞰故宫全景与北京中轴线的最佳机位，夕阳时分尤其出片。', icon: 'bi-camera', theme: 'primary' },
    { id: 'bj10', name: '恭王府', city: '北京市', district: '西城区', address: '前海西街17号', tags: ['history', 'art'], plays: ['heritage', 'photospot'], heat: 3, young: false, lng: 116.38374, lat: 39.93821, ticket: 40, duration: 2.5, rating: 4.6, desc: '清代规模最大的王府，花园精美，福字碑与园林建筑值得细看。', icon: 'bi-bank', theme: 'info' },
    { id: 'bj11', name: '三里屯', city: '北京市', district: '朝阳区', address: '三里屯路', tags: ['shopping', 'food', 'night'], plays: ['shopping', 'cafe', 'livehouse'], heat: 4, young: true, lng: 116.45558, lat: 39.93537, ticket: 0, duration: 2, rating: 4.4, desc: '北京最潮的商圈，太古里开放式街区，潮流品牌、酒吧与餐厅云集，夜生活丰富。', icon: 'bi-bag', theme: 'warning' },
    { id: 'bj12', name: '香山公园', city: '北京市', district: '海淀区', address: '买卖街40号', tags: ['nature', 'photo', 'adventure'], plays: ['hike', 'photospot'], heat: 4, young: false, lng: 116.19395, lat: 39.99495, ticket: 10, duration: 4, rating: 4.5, desc: '秋季红叶名冠京城，香炉峰登顶可远眺京城，春夏绿意盎然同样宜人。', icon: 'bi-mountains', theme: 'success' },
    { id: 'bj13', name: '国家博物馆', city: '北京市', district: '东城区', address: '东长安街16号', tags: ['history', 'art', 'family'], plays: ['exhibit'], heat: 4, young: false, lng: 116.40212, lat: 39.90463, ticket: 0, duration: 3, rating: 4.8, desc: '中国最高级别的博物馆，国宝级文物荟萃，免费预约，值得留出半天时间。', icon: 'bi-bank', theme: 'info' },
    { id: 'bj14', name: '北海公园', city: '北京市', district: '西城区', address: '文津街1号', tags: ['nature', 'history', 'family'], plays: ['cruise', 'photospot', 'picnic'], heat: 4, young: false, lng: 116.39035, lat: 39.92412, ticket: 10, duration: 2.5, rating: 4.5, desc: '中国现存最古老的皇家园林之一，白塔倒映湖面，划船游园体验经典。', icon: 'bi-tree', theme: 'success' },
    { id: 'bj15', name: '环球影城', city: '北京市', district: '通州区', address: '梨园镇花庄桥', tags: ['adventure', 'family'], plays: ['thrill', 'photospot'], heat: 5, young: true, lng: 116.68645, lat: 39.86826, ticket: 418, duration: 6, rating: 4.7, desc: '环球影业主题乐园，哈利波特魔法世界等主题园区，沉浸式体验人气爆棚。', icon: 'bi-lightning-charge', theme: 'purple' },
  ],

  上海市: [
    { id: 'sh01', name: '外滩', city: '上海市', district: '黄浦区', address: '中山东一路', tags: ['photo', 'history', 'night'], plays: ['photospot', 'nightview', 'citywalk'], heat: 5, young: true, lng: 121.49095, lat: 31.23897, ticket: 0, duration: 2, rating: 4.8, desc: '万国建筑博览群与陆家嘴天际线隔江相望，白天看历史建筑，夜晚看璀璨灯光。', icon: 'bi-building', theme: 'primary' },
    { id: 'sh02', name: '东方明珠', city: '上海市', district: '浦东新区', address: '世纪大道1号', tags: ['photo', 'family', 'night'], plays: ['photospot', 'nightview'], heat: 5, young: true, lng: 121.49957, lat: 31.23966, ticket: 199, duration: 2.5, rating: 4.5, desc: '上海地标，玻璃栈道与空中餐厅，俯瞰浦江两岸，夜景尤其震撼。', icon: 'bi-building', theme: 'primary' },
    { id: 'sh03', name: '豫园', city: '上海市', district: '黄浦区', address: '豫园老街', tags: ['history', 'shopping', 'food'], plays: ['citywalk', 'market', 'shopping'], heat: 5, young: true, lng: 121.49249, lat: 31.22939, ticket: 40, duration: 2.5, rating: 4.6, desc: '江南古典园林与城隍庙商圈，九曲桥、湖心亭与各色小吃，是上海老城厢精华。', icon: 'bi-bank', theme: 'info' },
    { id: 'sh04', name: '上海迪士尼度假区', city: '上海市', district: '浦东新区', address: '申迪西路2555号', tags: ['adventure', 'family', 'night'], plays: ['thrill', 'photospot', 'nightview'], heat: 5, young: true, lng: 121.65842, lat: 31.14466, ticket: 435, duration: 8, rating: 4.8, desc: '亚洲最大迪士尼乐园，主题园区丰富，烟花秀与花车巡游是招牌体验。', icon: 'bi-lightning-charge', theme: 'purple' },
    { id: 'sh05', name: '田子坊', city: '上海市', district: '黄浦区', address: '泰康路210弄', tags: ['shopping', 'photo', 'food'], plays: ['citywalk', 'cafe', 'shopping'], heat: 4, young: true, lng: 121.46897, lat: 31.20822, ticket: 0, duration: 2, rating: 4.4, desc: '石库门里弄改造的创意街区，小店、画廊与咖啡馆错落，充满市井文艺气息。', icon: 'bi-shop', theme: 'warning' },
    { id: 'sh06', name: '武康路', city: '上海市', district: '徐汇区', address: '武康路', tags: ['history', 'photo', 'relax'], plays: ['citywalk', 'cafe', 'photospot'], heat: 5, young: true, lng: 121.44296, lat: 31.20798, ticket: 0, duration: 2, rating: 4.6, desc: '梧桐掩映的百年马路，武康大楼是地标，咖啡馆与老洋房聚集，citywalk 经典路线。', icon: 'bi-cup-hot', theme: 'warning' },
    { id: 'sh07', name: '陆家嘴', city: '上海市', district: '浦东新区', address: '陆家嘴环路', tags: ['shopping', 'photo', 'night'], plays: ['photospot', 'shopping', 'nightview'], heat: 5, young: true, lng: 121.50152, lat: 31.23839, ticket: 0, duration: 2, rating: 4.5, desc: '摩天大楼云集的金融中心，上海中心、金茂大厦、环球金融中心三件套同框。', icon: 'bi-building', theme: 'primary' },
    { id: 'sh08', name: '南京路步行街', city: '上海市', district: '黄浦区', address: '南京东路', tags: ['shopping', 'food'], plays: ['shopping', 'citywalk'], heat: 4, young: true, lng: 121.47891, lat: 31.23815, ticket: 0, duration: 2, rating: 4.4, desc: '中华第一商业街，从南京东路一路逛到外滩，老字号与商场云集。', icon: 'bi-bag', theme: 'warning' },
    { id: 'sh09', name: '上海博物馆', city: '上海市', district: '黄浦区', address: '人民大道201号', tags: ['history', 'art', 'family'], plays: ['exhibit'], heat: 4, young: false, lng: 121.47698, lat: 31.22977, ticket: 0, duration: 3, rating: 4.7, desc: '青铜器、陶瓷与书画收藏享誉海内外，免费参观，文博爱好者必到。', icon: 'bi-bank', theme: 'info' },
    { id: 'sh10', name: '徐家汇', city: '上海市', district: '徐汇区', address: '虹桥路', tags: ['shopping', 'food'], plays: ['shopping', 'cafe'], heat: 3, young: true, lng: 121.43955, lat: 31.18847, ticket: 0, duration: 2, rating: 4.3, desc: '老牌商圈，商场密集，港汇恒隆等大型商场云集，购物餐饮方便。', icon: 'bi-bag', theme: 'warning' },
    { id: 'sh11', name: '新天地', city: '上海市', district: '黄浦区', address: '马当路', tags: ['shopping', 'food', 'night'], plays: ['cafe', 'shopping', 'nightview'], heat: 4, young: true, lng: 121.47588, lat: 31.21771, ticket: 0, duration: 2, rating: 4.5, desc: '石库门与现代商业融合的街区，餐厅、酒吧与品牌店云集，是上海精致生活代表。', icon: 'bi-shop', theme: 'warning' },
    { id: 'sh12', name: '朱家角古镇', city: '上海市', district: '青浦区', address: '朱家角镇', tags: ['history', 'nature', 'photo'], plays: ['citywalk', 'cruise', 'photospot'], heat: 4, young: false, lng: 121.04775, lat: 31.11222, ticket: 0, duration: 3, rating: 4.4, desc: '江南水乡古镇，放生桥、老街与乌篷船，感受小桥流水人家的慢生活。', icon: 'bi-water', theme: 'info' },
    { id: 'sh13', name: '上海环球港', city: '上海市', district: '普陀区', address: '中山北路3300号', tags: ['shopping', 'family'], plays: ['shopping'], heat: 3, young: false, lng: 121.41025, lat: 31.23511, ticket: 0, duration: 2, rating: 4.2, desc: '大型综合商场，中庭穹顶气势恢宏，品牌齐全，适合家庭休闲购物。', icon: 'bi-bag', theme: 'warning' },
    { id: 'sh14', name: '豫园老街', city: '上海市', district: '黄浦区', address: '方浜中路', tags: ['history', 'food', 'shopping'], plays: ['market', 'shopping', 'citywalk'], heat: 4, young: true, lng: 121.49316, lat: 31.22924, ticket: 0, duration: 2, rating: 4.3, desc: '城隍庙周边老街，上海小吃与民俗手工艺汇集，感受老上海烟火气。', icon: 'bi-shop', theme: 'warning' },
    { id: 'sh15', name: '上海自然博物馆', city: '上海市', district: '静安区', address: '山海关路399号', tags: ['nature', 'family', 'art'], plays: ['exhibit', 'zoo'], heat: 4, young: true, lng: 121.45968, lat: 31.24566, ticket: 30, duration: 3, rating: 4.6, desc: '恐龙骨架与标本丰富的自然博物馆，适合亲子与科普爱好者，建筑本身也很有设计感。', icon: 'bi-bank', theme: 'info' },
  ],
}
