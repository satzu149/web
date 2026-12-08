/**
 * 真实景点数据层（广州）
 * 景点名称、地址与经纬度（GCJ-02）来自公开资料与官方开放数据。
 * 门票/时长/评分为近似参考值，不涉及真实商户、订票或交易。
 */
import type { Tag, Play, Spot, RouteTemplate } from './types'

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

/**
 * 热门玩法体系：比「标签」更具体，直接对应年轻人出门的实际玩法
 * 推荐算法会给命中玩法额外加权，景点卡片也会展示可玩玩法
 */
export const PLAYS: Play[] = [
  { id: 'citywalk', name: 'Citywalk 扫街', icon: 'bi-signpost-split', desc: '老街骑楼、小巷与潮流小店慢慢逛' },
  { id: 'sunset', name: '落日机位', icon: 'bi-sunset', desc: '赶一场江边或山顶的日落' },
  { id: 'nightview', name: '夜景灯光', icon: 'bi-moon-stars', desc: '灯光秀、江景与城市夜色' },
  { id: 'cafe', name: '咖啡探店', icon: 'bi-cup-hot', desc: '街角咖啡与烘焙，坐一下午' },
  { id: 'photospot', name: '出片打卡', icon: 'bi-camera', desc: '随手一拍就能发朋友圈' },
  { id: 'picnic', name: '草坪野餐', icon: 'bi-sun', desc: '带块野餐垫躺半天' },
  { id: 'cycling', name: '沿江骑行', icon: 'bi-bicycle', desc: '江边绿道骑车吹风' },
  { id: 'livehouse', name: '音乐现场', icon: 'bi-music-note-beamed', desc: 'Livehouse、乐队与电音' },
  { id: 'market', name: '夜市扫街', icon: 'bi-shop', desc: '从街头吃到街尾' },
  { id: 'exhibit', name: '看展', icon: 'bi-palette', desc: '美术馆、博物馆与特展' },
  { id: 'thrill', name: '刺激项目', icon: 'bi-lightning-charge', desc: '过山车、滑雪与极限体验' },
  { id: 'hike', name: '徒步登高', icon: 'bi-mountains', desc: '爬一座山，出一身汗' },
  { id: 'dimsum', name: '广式早茶', icon: 'bi-egg-fried', desc: '一盅两件，叹到中午' },
  { id: 'cruise', name: '游船', icon: 'bi-water', desc: '水上巡游看两岸' },
  { id: 'waterpark', name: '玩水', icon: 'bi-droplet', desc: '夏天就是要泡在水里' },
  { id: 'zoo', name: '动物互动', icon: 'bi-emoji-smile', desc: '看动物、撸小可爱' },
  { id: 'heritage', name: '非遗体验', icon: 'bi-brush', desc: '粤剧、广彩与手作' },
  { id: 'shopping', name: '潮流购物', icon: 'bi-bag', desc: '潮牌、买手店与商圈' },
]

/**
 * 40 个广州真实景点，经纬度为 GCJ-02（高德地图坐标系）
 * 覆盖荔湾老城、越秀人文、天河新城、海珠江畔、白云山、番禺长隆、从化增城等区域
 * heat 为热度（1-5），young 标记偏年轻客群的点位
 */
export const DEFAULT_SPOTS: Spot[] = [
  // —— 城市地标（珠江新城 / 广州塔） ——
  { id: 's01', name: '广州塔', city: '广州市', district: '海珠区', address: '阅江西路222号', tags: ['photo', 'night', 'relax'], plays: ['sunset', 'nightview', 'photospot'], heat: 5, young: true, lng: 113.32452, lat: 23.10642, ticket: 150, duration: 2.5, rating: 4.8, desc: '昵称“小蛮腰”，塔高600米，可登塔俯瞰珠江新城与珠江两岸，入夜后塔身灯光变幻，是广州最具辨识度的城市地标。', icon: 'bi-building', theme: 'primary' },
  { id: 's02', name: '花城广场', city: '广州市', district: '天河区', address: '珠江新城花城广场', tags: ['photo', 'relax', 'night'], plays: ['citywalk', 'nightview', 'picnic'], heat: 5, young: true, lng: 113.32448, lat: 23.12196, ticket: 0, duration: 1.5, rating: 4.6, desc: '广州的城市客厅，东西塔、广州大剧院与图书馆环绕四周，草坪开阔，夜晚灯光秀与音乐喷泉是热门打卡点。', icon: 'bi-building', theme: 'primary' },
  { id: 's03', name: '海心沙亚运公园', city: '广州市', district: '天河区', address: '临江大道海心沙', tags: ['photo', 'night', 'relax'], plays: ['sunset', 'nightview', 'picnic'], heat: 4, young: true, lng: 113.32702, lat: 23.11296, ticket: 0, duration: 1.5, rating: 4.4, desc: '珠江中的江心岛，2010年亚运会开闭幕式场地，隔江正对广州塔，是拍摄塔身全景与日落夜景的理想位置。', icon: 'bi-moon-stars', theme: 'primary' },
  { id: 's04', name: '广东省博物馆', city: '广州市', district: '天河区', address: '珠江东路2号', tags: ['art', 'history', 'family'], plays: ['exhibit', 'photospot'], heat: 4, young: true, lng: 113.32456, lat: 23.11784, ticket: 0, duration: 2.5, rating: 4.7, desc: '外形如“月光宝盒”的省级综合博物馆，馆藏岭南文物与自然标本丰富，免费预约参观，适合亲子与文化爱好者。', icon: 'bi-bank', theme: 'info' },
  { id: 's05', name: '广州图书馆', city: '广州市', district: '天河区', address: '珠江东路4号', tags: ['art', 'relax', 'family'], plays: ['exhibit', 'cafe'], heat: 2, young: false, lng: 113.32512, lat: 23.11986, ticket: 0, duration: 1.5, rating: 4.6, desc: '珠江新城文化建筑群之一，馆舍现代、藏书量大，设有亲子阅读区与展览空间，是雨天与午后歇脚的好去处。', icon: 'bi-journal-bookmark', theme: 'secondary' },
  { id: 's30', name: '广州大剧院', city: '广州市', district: '天河区', address: '珠江西路1号', tags: ['art', 'photo'], plays: ['exhibit', 'photospot'], heat: 4, young: true, lng: 113.32386, lat: 23.1184, ticket: 0, duration: 1.5, rating: 4.6, desc: '扎哈·哈迪德设计的“圆润双砾”，外形像两块被江水冲刷的石头，常有话剧、音乐剧与音乐会，外立面也是出片圣地。', icon: 'bi-palette', theme: 'purple' },

  // —— 天河商圈（年轻人聚集） ——
  { id: 's31', name: '天环广场', city: '广州市', district: '天河区', address: '天河路218号', tags: ['shopping', 'food', 'photo'], plays: ['shopping', 'cafe', 'photospot'], heat: 5, young: true, lng: 113.32472, lat: 23.13204, ticket: 0, duration: 2, rating: 4.4, desc: '天河路商圈核心的“双鱼”建筑，潮牌、买手店与网红餐饮密集，晚上天幕灯光亮起后是年轻人逛街拍照的常去地。', icon: 'bi-bag', theme: 'warning' },
  { id: 's29', name: '正佳极地海洋世界', city: '广州市', district: '天河区', address: '天河路228号正佳广场', tags: ['family', 'art', 'relax'], plays: ['zoo', 'photospot'], heat: 4, young: false, lng: 113.32294, lat: 23.13316, ticket: 198, duration: 3, rating: 4.4, desc: '开在商场里的室内海洋馆，有企鹅、白鲸与海底隧道，空调恒温，是广州夏天遛娃与约会都不出错的室内项目。', icon: 'bi-emoji-smile', theme: 'info' },

  // —— 荔湾老城（西关风情） ——
  { id: 's06', name: '沙面岛', city: '广州市', district: '荔湾区', address: '沙面北街', tags: ['history', 'photo', 'relax'], plays: ['citywalk', 'photospot', 'cafe'], heat: 5, young: true, lng: 113.24254, lat: 23.10748, ticket: 0, duration: 2, rating: 4.6, desc: '珠江白鹅潭畔的欧陆风情历史街区，保留大量近代洋行与领事馆建筑，绿树成荫，适合散步、拍婚纱与建筑摄影。', icon: 'bi-tree', theme: 'success' },
  { id: 's07', name: '陈家祠', city: '广州市', district: '荔湾区', address: '中山七路恩龙里34号', tags: ['history', 'art', 'photo'], plays: ['heritage', 'photospot'], heat: 3, young: false, lng: 113.24372, lat: 23.12926, ticket: 10, duration: 1.5, rating: 4.7, desc: '广东现存规模最大的清代宗祠建筑，木雕、砖雕、灰塑与陶塑脊饰极为精美，被誉为“岭南建筑艺术明珠”。', icon: 'bi-bank', theme: 'info' },
  { id: 's08', name: '永庆坊', city: '广州市', district: '荔湾区', address: '恩宁路99号', tags: ['history', 'shopping', 'photo'], plays: ['citywalk', 'cafe', 'heritage'], heat: 5, young: true, lng: 113.24528, lat: 23.11736, ticket: 0, duration: 2, rating: 4.5, desc: '恩宁路旧城微改造街区，骑楼、青砖屋与文创店铺交错，咖啡店与买手店藏在巷子里，粤剧艺术博物馆就在旁边。', icon: 'bi-shop', theme: 'warning' },
  { id: 's09', name: '上下九步行街', city: '广州市', district: '荔湾区', address: '上下九路', tags: ['food', 'shopping', 'night'], plays: ['market', 'citywalk', 'dimsum'], heat: 4, young: true, lng: 113.24704, lat: 23.11903, ticket: 0, duration: 2.5, rating: 4.3, desc: '广州最繁华的传统商业步行街之一，骑楼连绵，汇聚肠粉、艇仔粥、双皮奶等西关小吃与老字号商铺。', icon: 'bi-bag', theme: 'danger' },
  { id: 's10', name: '荔枝湾', city: '广州市', district: '荔湾区', address: '龙津西路', tags: ['nature', 'relax', 'food'], plays: ['cruise', 'citywalk', 'dimsum'], heat: 3, young: false, lng: 113.23812, lat: 23.12486, ticket: 0, duration: 1.5, rating: 4.4, desc: '“一湾溪水绿，两岸荔枝红”的西关水乡，可乘小船游览，沿岸有梁家祠、文塔与地道的泮塘小吃。', icon: 'bi-water', theme: 'success' },
  { id: 's38', name: '粤剧艺术博物馆', city: '广州市', district: '荔湾区', address: '恩宁路127号', tags: ['art', 'history'], plays: ['heritage', 'exhibit'], heat: 3, young: false, lng: 113.24486, lat: 23.11653, ticket: 0, duration: 1.5, rating: 4.6, desc: '园林式博物馆，岭南建筑与戏台水榭相映，可听折子戏、看戏服头面，免费开放，是永庆坊行程里最舒服的一站。', icon: 'bi-brush', theme: 'info' },

  // —— 越秀人文（老城核心） ——
  { id: 's11', name: '光孝寺', city: '广州市', district: '越秀区', address: '光孝路109号', tags: ['history', 'relax'], plays: ['heritage'], heat: 2, young: false, lng: 113.25103, lat: 23.12894, ticket: 5, duration: 1.5, rating: 4.5, desc: '岭南历史最悠久的佛教寺院之一，寺内古建筑与菩提树保存完好，环境清幽，是闹市中的静心之地。', icon: 'bi-bank', theme: 'secondary' },
  { id: 's12', name: '六榕寺', city: '广州市', district: '越秀区', address: '六榕路87号', tags: ['history', 'photo'], plays: ['heritage'], heat: 2, young: false, lng: 113.25892, lat: 23.12788, ticket: 5, duration: 1.5, rating: 4.4, desc: '以花塔闻名的千年古刹，苏轼题“六榕”二字，塔身色彩斑斓，登塔可俯瞰老城街巷。', icon: 'bi-bank', theme: 'info' },
  { id: 's13', name: '北京路步行街', city: '广州市', district: '越秀区', address: '北京路', tags: ['shopping', 'food', 'history'], plays: ['shopping', 'market', 'dimsum'], heat: 4, young: true, lng: 113.26695, lat: 23.12496, ticket: 0, duration: 2.5, rating: 4.5, desc: '广州千年商业中心，街面保留宋代路面遗迹，两侧骑楼商铺与小吃云集，夜间人流如织。', icon: 'bi-shop', theme: 'warning' },
  { id: 's14', name: '越秀公园', city: '广州市', district: '越秀区', address: '解放北路988号', tags: ['nature', 'history', 'family'], plays: ['picnic', 'hike'], heat: 3, young: false, lng: 113.26403, lat: 23.14096, ticket: 0, duration: 2.5, rating: 4.6, desc: '广州最大的综合性公园，园内有五羊石像、镇海楼与明代城墙遗迹，登高可览老城全景。', icon: 'bi-tree', theme: 'success' },
  { id: 's15', name: '中山纪念堂', city: '广州市', district: '越秀区', address: '东风中路259号', tags: ['history', 'photo'], plays: ['heritage', 'photospot'], heat: 3, young: false, lng: 113.25942, lat: 23.13518, ticket: 10, duration: 1.5, rating: 4.6, desc: '为纪念孙中山先生而建的八角形宫殿式建筑，蓝琉璃瓦与红柱庄严恢宏，内部可参观生平史迹展。', icon: 'bi-bank', theme: 'primary' },
  { id: 's16', name: '南越王博物院', city: '广州市', district: '越秀区', address: '解放北路867号', tags: ['history', 'art', 'family'], plays: ['exhibit', 'heritage'], heat: 3, young: true, lng: 113.26012, lat: 23.13704, ticket: 0, duration: 2, rating: 4.7, desc: '依托西汉南越王墓建立的主题博物院，出土文物精美，是了解岭南两千年文明的重要窗口，免费预约。', icon: 'bi-bank', theme: 'info' },
  { id: 's17', name: '广州动物园', city: '广州市', district: '越秀区', address: '先烈中路120号', tags: ['family', 'nature'], plays: ['zoo', 'picnic'], heat: 3, young: false, lng: 113.29786, lat: 23.14188, ticket: 20, duration: 3, rating: 4.4, desc: '建园多年的城市动物园，展区绿树环绕，有大熊猫、金丝猴等动物，门票亲民，适合亲子半日游。', icon: 'bi-emoji-smile', theme: 'warning' },
  { id: 's27', name: '东山口', city: '广州市', district: '越秀区', address: '庙前西街一带', tags: ['shopping', 'photo', 'food'], plays: ['citywalk', 'cafe', 'photospot'], heat: 5, young: true, lng: 113.2946, lat: 23.1258, ticket: 0, duration: 2, rating: 4.6, desc: '广州最出片的潮流街区：红砖洋楼、独立咖啡店、买手店与古着店密集，工作日下午也坐满人，Citywalk 首选。', icon: 'bi-shop', theme: 'purple' },
  { id: 's37', name: '石室圣心大教堂', city: '广州市', district: '越秀区', address: '一德路56号', tags: ['history', 'photo'], plays: ['photospot', 'citywalk'], heat: 4, young: true, lng: 113.26312, lat: 23.11756, ticket: 0, duration: 1, rating: 4.6, desc: '全部用花岗岩砌成的哥特式双塔教堂，玫瑰窗与尖券门在阳光下非常好看，免费参观，注意开放时段与着装。', icon: 'bi-bank', theme: 'secondary' },
  { id: 's40', name: '流花湖公园', city: '广州市', district: '越秀区', address: '流花路100号', tags: ['nature', 'relax', 'family'], plays: ['picnic', 'cycling', 'sunset'], heat: 2, young: false, lng: 113.25542, lat: 23.14002, ticket: 0, duration: 1.5, rating: 4.3, desc: '老城区里的大片湖面与落羽杉林，环湖步道平缓，傍晚光线透过水杉很好看，适合散步与野餐。', icon: 'bi-tree', theme: 'success' },
  { id: 's28', name: '二沙岛', city: '广州市', district: '越秀区', address: '大通路', tags: ['nature', 'relax', 'photo'], plays: ['picnic', 'cycling', 'sunset'], heat: 4, young: true, lng: 113.32086, lat: 23.11892, ticket: 0, duration: 2, rating: 4.5, desc: '珠江上的“富人岛”，环岛绿道适合骑车，草坪随处可见，正对广州塔与珠江新城天际线，是本地人看落日的首选。', icon: 'bi-sun', theme: 'success' },

  // —— 白云山与天河（城市绿肺 / 新城） ——
  { id: 's18', name: '白云山', city: '广州市', district: '白云区', address: '广园中路801号', tags: ['nature', 'adventure', 'photo'], plays: ['hike', 'sunset', 'picnic'], heat: 4, young: true, lng: 113.29614, lat: 23.18682, ticket: 5, duration: 4, rating: 4.7, desc: '广州“市肺”，主峰摩星岭海拔382米，可徒步或乘缆车上山，登顶俯瞰全城，是市民夜爬看日出的热门去处。', icon: 'bi-mountains', theme: 'success' },
  { id: 's19', name: '华南植物园', city: '广州市', district: '天河区', address: '天源路1190号', tags: ['nature', 'family', 'photo'], plays: ['picnic', 'photospot', 'hike'], heat: 3, young: false, lng: 113.36302, lat: 23.18924, ticket: 20, duration: 3, rating: 4.6, desc: '中国科学院华南植物园，园区面积广阔，热带亚热带植物种类繁多，温室群与棕榈大道适合亲子科普与拍照。', icon: 'bi-tree', theme: 'success' },
  { id: 's20', name: '珠江夜游', city: '广州市', district: '越秀区', address: '大沙头码头', tags: ['night', 'photo', 'relax'], plays: ['cruise', 'nightview'], heat: 5, young: true, lng: 113.27986, lat: 23.11502, ticket: 88, duration: 2, rating: 4.7, desc: '从大沙头码头登船夜游珠江，沿途可见广州塔、海心沙、二沙岛与两岸灯光，是体验广州夜景的经典方式。', icon: 'bi-water', theme: 'danger' },

  // —— 海珠与黄埔（江畔 / 历史） ——
  { id: 's21', name: '太古仓码头', city: '广州市', district: '海珠区', address: '革新路124号', tags: ['night', 'food', 'photo'], plays: ['nightview', 'livehouse', 'market'], heat: 5, young: true, lng: 113.25288, lat: 23.09296, ticket: 0, duration: 2, rating: 4.4, desc: '由百年太古仓仓库改造的滨江文创园区，红砖仓库、游艇码头与餐吧聚集，入夜有驻唱与露天酒吧，江风很舒服。', icon: 'bi-music-note-beamed', theme: 'danger' },
  { id: 's22', name: '黄埔军校旧址', city: '广州市', district: '黄埔区', address: '长洲岛军校路170号', tags: ['history', 'family'], plays: ['heritage', 'cruise'], heat: 2, young: false, lng: 113.42486, lat: 23.09012, ticket: 0, duration: 2.5, rating: 4.6, desc: '1924年创办的陆军军官学校旧址，校本部与纪念馆复原陈列，可乘船登长洲岛，是重要的近代史教育基地。', icon: 'bi-bank', theme: 'secondary' },
  { id: 's26', name: '珠江琶醍', city: '广州市', district: '海珠区', address: '阅江中路磨碟沙大街118号', tags: ['night', 'food', 'photo'], plays: ['livehouse', 'nightview', 'market'], heat: 5, young: true, lng: 113.33452, lat: 23.10752, ticket: 0, duration: 2.5, rating: 4.5, desc: '旧啤酒厂改造的滨江园区，精酿酒吧、Livehouse 与江景餐厅连成一片，正对广州塔，是广州年轻人夜生活的主场。', icon: 'bi-music-note-beamed', theme: 'danger' },
  { id: 's25', name: '海珠湿地公园', city: '广州市', district: '海珠区', address: '新滘中路168号', tags: ['nature', 'photo', 'relax'], plays: ['hike', 'photospot', 'picnic'], heat: 4, young: true, lng: 113.32582, lat: 23.07764, ticket: 20, duration: 3, rating: 4.6, desc: '城市中央的国家湿地公园，果林、花海与水杉栈道四季不同景，春天油菜花与秋天芦苇最出片，适合慢慢走。', icon: 'bi-tree', theme: 'success' },
  { id: 's39', name: '黄埔古港', city: '广州市', district: '海珠区', address: '石基村埠头路', tags: ['history', 'food', 'relax'], plays: ['citywalk', 'market', 'dimsum'], heat: 3, young: true, lng: 113.39712, lat: 23.08946, ticket: 0, duration: 2, rating: 4.4, desc: '清代“海上丝绸之路”的著名港口，如今是带着市井气的古村，姜撞奶、艇仔粥与旧码头遗迹混在一起，慢慢逛很舒服。', icon: 'bi-shop', theme: 'warning' },

  // —— 番禺（主题乐园 / 岭南水乡） ——
  { id: 's23', name: '长隆旅游度假区', city: '广州市', district: '番禺区', address: '汉溪大道东299号', tags: ['family', 'adventure', 'night'], plays: ['thrill', 'zoo', 'waterpark'], heat: 5, young: true, lng: 113.32604, lat: 22.99784, ticket: 350, duration: 6, rating: 4.8, desc: '包含长隆野生动物世界、欢乐世界与水上乐园的大型度假区，过山车与动物观赏齐全，适合安排一整天。', icon: 'bi-lightning-charge', theme: 'purple' },
  { id: 's24', name: '岭南印象园', city: '广州市', district: '番禺区', address: '大学城外环西路', tags: ['history', 'art', 'family'], plays: ['heritage', 'photospot'], heat: 2, young: false, lng: 113.39506, lat: 23.04512, ticket: 60, duration: 3, rating: 4.4, desc: '依山而建的岭南水乡风情园，镬耳墙、窄巷与蚝壳墙还原老广州街市，穿插粤剧、木偶与民俗表演。', icon: 'bi-palette', theme: 'purple' },
  { id: 's32', name: '沙湾古镇', city: '广州市', district: '番禺区', address: '沙湾镇大巷涌路', tags: ['history', 'food', 'art'], plays: ['heritage', 'dimsum', 'citywalk'], heat: 3, young: false, lng: 113.34012, lat: 22.90326, ticket: 0, duration: 3, rating: 4.5, desc: '广东音乐发源地之一，青砖石巷、蚝壳墙与留耕堂保存完好，姜撞奶和沙湾鱼皮是必吃，商业化程度不高。', icon: 'bi-brush', theme: 'secondary' },
  { id: 's33', name: '大夫山森林公园', city: '广州市', district: '番禺区', address: '禺山西路688号', tags: ['nature', 'adventure', 'family'], plays: ['cycling', 'picnic', 'hike'], heat: 4, young: true, lng: 113.31582, lat: 22.96107, ticket: 0, duration: 3, rating: 4.4, desc: '番禺的“城市绿肺”，环山绿道三十多公里，可租双人自行车边骑边停，湖面与草坡适合野餐，周末人不少。', icon: 'bi-bicycle', theme: 'success' },
  { id: 's34', name: '莲花山旅游区', city: '广州市', district: '番禺区', address: '石楼镇西门路123号', tags: ['nature', 'history', 'photo'], plays: ['hike', 'sunset', 'photospot'], heat: 2, young: false, lng: 113.49124, lat: 23.02432, ticket: 54, duration: 3, rating: 4.4, desc: '古采石场留下的悬崖与石柱很壮观，山顶望海观音与江景落日是看点，春天还有桃花，适合自驾半日。', icon: 'bi-mountains', theme: 'success' },

  // —— 花都与增城（近郊度假） ——
  { id: 's35', name: '广州融创雪世界', city: '广州市', district: '花都区', address: '凤凰北路63号融创文旅城', tags: ['adventure', 'family'], plays: ['thrill', 'waterpark'], heat: 4, young: true, lng: 113.27048, lat: 23.41831, ticket: 298, duration: 4, rating: 4.5, desc: '华南最大的室内滑雪场，常年零下，滑雪道分初级到高级，也有娱雪区，广州夏天想玩雪基本都来这里。', icon: 'bi-snow', theme: 'info' },
  { id: 's36', name: '白水寨', city: '广州市', district: '增城区', address: '派潭镇白水寨风景名胜区', tags: ['nature', 'adventure', 'photo'], plays: ['hike', 'photospot'], heat: 3, young: true, lng: 113.76534, lat: 23.53062, ticket: 60, duration: 4, rating: 4.5, desc: '落差428米的瀑布沿山而下，亲水栈道一路向上，全程台阶较多，登顶后视野开阔，是广州周边徒步的热门路线。', icon: 'bi-mountains', theme: 'success' },
]

/** 默认路线模板（广州主题，后台可维护） */
export const DEFAULT_TEMPLATES: RouteTemplate[] = [
  { id: 't01', name: '潮流街区 Citywalk', strategy: 'deep', tagIds: ['shopping', 'photo', 'food'], days: 2, desc: '东山口—永庆坊—沙面，红砖洋楼、咖啡店与骑楼老街串成一条线，走走停停。', enabled: true },
  { id: 't02', name: '江景落日周末', strategy: 'relaxed', tagIds: ['night', 'photo', 'relax'], days: 2, desc: '二沙岛看落日，海心沙吹江风，入夜再去琶醍，一条线把广州的夜走完。', enabled: true },
  { id: 't03', name: '学生党省钱打卡', strategy: 'budget', tagIds: ['nature', 'history', 'photo'], days: 2, desc: '免费公园、博物馆与江边机位优先，预算内打卡尽量多的热门点位。', enabled: true },
]
