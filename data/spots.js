/* =========================================================
 * 景点库（大众经典 / 小众秘境 / 野生机位）+ 实时天气路况 + G318/S434 动线
 * ========================================================= */
window.XDQ = window.XDQ || {};

window.XDQ.META = {
  updatedAt: "今天 07:20",
  temp: "-6°",
  weather: "晴",
  weatherMode: "sunny", // sunny | cloudy | snow（控制实时攻略自动切换）
  sunset: "18:12",
  sunrise: "07:54",
  gonggaProb: 88
};

// tier: classic(大众经典) | niche(小众秘境) | wild(野生机位)
// level: good(清晰可见) | ok(半遮/一般) | bad(云雾/警示)
window.XDQ.SPOTS = [
  {
    id: "gunong",
    tier: "niche",
    name: "姑弄村 · 雅拉雪山观景谷",
    area: "姑弄村",
    alt: 3600,
    level: "good",
    img: "assets/gunong-room.jpg",
    images: ["assets/gunong-room.jpg", "assets/gunong-bar.jpg", "assets/gunong-terrace.jpg"],
    text: "雅拉雪山全露 · 傍晚日照金山与蓝调新月绝佳",
    tip: "距塔公草原仅 15 分钟车程（距新都桥镇约 50 分钟），有全景落地窗咖啡吧、野奢观景木屋与下沉石板火塘露台，极适合慢节奏看日落。",
    vehicle: "轿车直达",
    vehicleKey: "sedan",
    signal: "有4G（谷底较弱）",
    fee: "免费（部分草甸停车 ¥10）",
    crowd: "免排队 · 人极少",
    bestTime: "16:30 - 18:30 日照金山 / 蓝调时刻",
    pitfall: "村里小路会车较窄，切勿把车直接开进湿地草皮，请停在硬化碎石区；日落后降温快，露台看月亮记得穿防风羽绒。",
    by: "姑弄村实拍 · 本地核实",
    lng: 101.50491,
    lat: 30.35716,
    mx: 158,
    my: 114,
    likes: 326,
    comments: [
      { u: "露营阿凯", e: "⛺", t: "比塔公清静太多了，在全景玻璃吧台看着雅拉变金红太震撼", ts: "19 分钟前" }
    ]
  },
  {
    id: "yuzixi",
    tier: "classic",
    name: "鱼子西观景台",
    area: "新都桥镇",
    alt: 4200,
    level: "good",
    img: "assets/spot-yuzixi.jpg",
    text: "云层极薄，日照金山概率 90%+",
    tip: "早 7:30 前或傍晚 17:30 上山，山顶 -12℃ 务必带羽绒服、帽子与手套。",
    vehicle: "建议SUV / 拼四驱越野",
    vehicleKey: "suv",
    signal: "有4G信号",
    fee: "卫生费 ¥20/人",
    crowd: "排队约 15 车",
    bestTime: "07:20 日出 / 17:40 日落",
    pitfall: "最后 6 公里为碎石搓板路，底盘低的轿车雨雪天容易托底，建议镇里拼四驱车上山。",
    by: "山顶观景民宿 · 老扎西",
    lng: 101.58609,
    lat: 30.21272,
    mx: 112,
    my: 214,
    likes: 156,
    comments: [
      { u: "阿林自驾中", e: "🚙", t: "刚到观景台，贡嘎群峰全露，太震撼了！", ts: "12 分钟前" },
      { u: "川西小鹿", e: "📷", t: "拼本地老司机的越野车上去省心多了", ts: "28 分钟前" }
    ]
  },
  {
    id: "gedi",
    tier: "classic",
    name: "格底拉姆 · 天空之城",
    area: "新都桥镇",
    alt: 4200,
    level: "ok",
    img: "assets/cover.jpg",
    text: "贡嘎主峰半遮，阵风吹开时露全貌",
    tip: "午后风力 5-6 级体感很冷，木屋灯塔旁有热姜茶咖啡屋可避风。",
    vehicle: "轿车慢开可达",
    vehicleKey: "sedan",
    signal: "有4G信号",
    fee: "卫生费 ¥30/人",
    crowd: "排队约 8 车",
    bestTime: "16:30 - 18:15",
    pitfall: "日落前 30 分钟山顶停车场车位紧张，建议 16:00 前到达顺便喝杯咖啡等光。",
    by: "格底拉姆咖啡 · 阿秋",
    lng: 101.62609,
    lat: 30.22501,
    mx: 96,
    my: 254,
    likes: 108,
    comments: [
      { u: "小陈爱拍照", e: "☕", t: "灯塔和雪山同框太绝了，记得戴防风帽", ts: "22 分钟前" }
    ]
  },
  {
    id: "tagong",
    tier: "classic",
    name: "塔公草原 & 木雅金塔",
    area: "塔公草原",
    alt: 3730,
    level: "good",
    img: "assets/spot-tagong.jpg",
    text: "碧空万里，雅拉雪山与金顶清晰同框",
    tip: "下午 15:00-17:30 顺光最温柔，铺装路极好开，适合顺路体验规范草原骑马。",
    vehicle: "轿车直达",
    vehicleKey: "sedan",
    signal: "5G满格",
    fee: "草原观景免费 / 寺庙 ¥20",
    crowd: "宽敞不挤",
    bestTime: "14:30 - 17:30",
    pitfall: "路边私人拦车骑马容易中途加价，想骑马请直接看「玩乐」里的明码标价认证马队。",
    by: "塔公 · 雪域咖啡",
    lng: 101.52065,
    lat: 30.32143,
    mx: 224,
    my: 56,
    likes: 132,
    comments: [
      { u: "旅拍小卓", e: "✨", t: "今天光线绝美，雅拉主峰一丝云都没有", ts: "34 分钟前" }
    ]
  },
  {
    id: "balang",
    tier: "niche",
    name: "八郎生都村 360° 观景台",
    area: "塔公草原",
    alt: 4100,
    level: "good",
    img: "assets/spot-tagong.jpg",
    text: "360° 无遮挡同时看贡嘎与雅拉雪山",
    tip: "比鱼子西人少一半！山顶风大但停车位充足，日落时粉色余晖绝美。",
    vehicle: "轿车慢开可达",
    vehicleKey: "sedan",
    signal: "有4G信号",
    fee: "卫生费 ¥20/人",
    crowd: "人少 · 好停车",
    bestTime: "16:30 - 18:20",
    pitfall: "从塔公拐上盘山土路有几处连续发卡弯，下山天黑请开近光灯慢行。",
    by: "新都桥本地向导 · 顿珠",
    lng: 101.45796,
    lat: 30.33033,
    mx: 264,
    my: 86,
    likes: 119,
    comments: []
  },
  {
    id: "wild_forest",
    tier: "wild",
    name: "甲根坝冷杉林野生雪山垭口",
    area: "甲根坝",
    alt: 4050,
    level: "good",
    img: "assets/cover.jpg",
    text: "本地牧民采菌小路，森林直通贡嘎雪峰",
    tip: "零商业化、完全免费！森林尽头是一条通向雪山的牧道，极具电影感。",
    vehicle: "必须四驱 + 高底盘",
    vehicleKey: "4wd",
    signal: "📵 无信号（需提前离线）",
    fee: "免费 · 无痕游览",
    crowd: "几乎无人",
    bestTime: "10:00 - 15:00",
    pitfall: "全程无补给无信号！两驱轿车严禁硬闯，请提前收藏本页离线坐标并带走全部垃圾。",
    by: "新都桥本地发起人 · 实地勘点",
    lng: 101.66688,
    lat: 29.79581,
    mx: 138,
    my: 244,
    likes: 268,
    comments: [
      { u: "坦克300车主", e: "🏔️", t: "真的一个游客都没有，森林+雪山太顶了，已带走所有垃圾", ts: "40 分钟前" }
    ]
  },
  {
    id: "zheduo",
    tier: "classic",
    name: "折多山垭口（进山路况点）",
    area: "折多山",
    alt: 4298,
    level: "bad",
    img: "assets/spot-zheduo.jpg",
    text: "夜间降雪，康定侧背阴弯道有暗冰",
    tip: "建议上午 10 点太阳晒化暗冰后通行，两驱车后备箱务必备防滑链。",
    vehicle: "需防滑链 / 谨慎慢行",
    vehicleKey: "sedan",
    signal: "有4G信号",
    fee: "免费（G318 国道）",
    crowd: "上午易缓行",
    bestTime: "10:30 - 15:30 通行",
    pitfall: "垭口海拔骤升易高反，拍照别超过 15 分钟，不要剧烈跑跳。",
    by: "折多山下 · 加油站阿姐",
    lng: 101.80407,
    lat: 30.07434,
    mx: 306,
    my: 186,
    likes: 242,
    comments: [
      { u: "川A老司机", e: "⛓️", t: "刚过 K2890，背阴处确实滑，大家千万别急刹", ts: "15 分钟前" }
    ]
  }
];

window.XDQ.NEWS = [
  { type: "warn", tag: "暗冰预警", text: "折多山康定侧 K2890-K2896 背阴弯道有暗冰，建议 10:00 后通过" },
  { type: "ok", tag: "补给正常", text: "新都桥镇中石油正常营业，国网 120kW 快充桩空闲 4/6" },
  { type: "info", tag: "天气趋势", text: "今天白天晴好日照金山概率高，今晚 20:00 后塔公可能有零星小雪" }
];

window.XDQ.ROUTE = [
  { id: "r-zheduo", name: "折多山", road: "G318", alt: 4298, km: 0, drive: "起点", status: "warn", statusText: "背阴有暗冰", desc: "康巴第一关 · 翻过垭口即入摄影天堂", lng: 101.80407, lat: 30.07434, mx: 306, my: 186 },
  { id: "r-xdq", name: "新都桥镇", road: "G318", alt: 3460, km: 40, drive: "约 55 分钟", status: "ok", statusText: "路况畅通", desc: "吃住逛补给中枢 · 供氧酒店与快充桩集中", lng: 101.49180, lat: 30.04671, mx: 184, my: 176 },
  { id: "r-tagong", name: "塔公草原", road: "G248", alt: 3730, km: 75, drive: "约 45 分钟", status: "ok", statusText: "晴 · 视野佳", desc: "雅拉雪山金顶同框 · WAWU 咖啡与草原伴骑", lng: 101.52065, lat: 30.32143, mx: 224, my: 56 },
  { id: "r-gunong", name: "姑弄村", road: "塔公北", alt: 3600, km: 82, drive: "距塔公 15 分钟", status: "ok", statusText: "路况畅通", desc: "小众溪流藏寨 · 雅拉雪山营地与规范骑马", lng: 101.50491, lat: 30.35716, mx: 158, my: 114 },
  { id: "r-jiagenba", name: "甲根坝", road: "G248南", alt: 3340, km: 72, drive: "距镇 40 分钟", status: "ok", statusText: "路况畅通", desc: "木朗隐世酒店 · 俄色林与冷杉林秘境通道", lng: 101.55703, lat: 29.84651, mx: 116, my: 248 }
];

window.XDQ.SURVIVAL = [
  { id: "c1", title: "防滑链（后备箱常备）", sub: "11 月至次年 4 月翻折多山/高尔寺山必备" },
  { id: "c2", title: "提前离线收藏景点与店铺", sub: "进姑弄村、野生森林垭口经常无手机信号" },
  { id: "c3", title: "高反与防风保暖装备", sub: "葡萄糖、便携氧气、羽绒服、墨镜、手套" },
  { id: "c4", title: "电车电量保持 40% 以上", sub: "高原低温续航打 7 折，优先在新都桥镇快充补满" },
  { id: "c5", title: "确认餐馆淡季/春节营业", sub: "出行前先看「吃住逛」绿标，避免吃闭门羹" }
];

window.XDQ.SUPPLY = [
  { id: "sup_ev1",  kind: "ev",  kindLabel: "超充", badge: "空 4/6 桩",   name: "新都桥国网 120kW 超充站",   area: "新都桥镇", meta: "6 根 120kW 快充 · 当前空闲 4 根 · 无需排队", lng: 101.49100, lat: 30.04700 },
  { id: "sup_ev2",  kind: "ev",  kindLabel: "快充", badge: "空 3/4 桩",   name: "塔公镇特来电快充站",         area: "塔公草原", meta: "4 根快充桩 · 进姑弄村/八郎生都前补电首选",  lng: 101.52180, lat: 30.31980 },
  { id: "sup_gas1", kind: "gas", kindLabel: "加油", badge: "24h 营业",    name: "新都桥中石油加油站",         area: "新都桥镇", meta: "92# / 95# / 柴油充足 · 24h 营业不排队",     lng: 101.49400, lat: 30.05200 },
  { id: "sup_gas2", kind: "gas", kindLabel: "加油", badge: "92/95 充足",  name: "甲根坝中石化加油点",         area: "甲根坝",   meta: "92# / 95# 正常供应 · 去木朗/冷嘎措前补油",  lng: 101.55610, lat: 29.84820 },
  { id: "sup_med1", kind: "med", kindLabel: "吸氧", badge: "24h 急救",    name: "新都桥中心卫生院（吸氧）",   area: "新都桥镇", meta: "高反吸氧 / 应急医疗 · 镇中心主街", phone: "0836-2866120", lng: 101.49216, lat: 30.04886 },
  { id: "sup_med2", kind: "med", kindLabel: "氧气", badge: "氧瓶+防滑链", name: "318 氧气与防滑链驿站",       area: "新都桥镇", meta: "医用钢瓶/便携氧 + 师傅免费安装防滑链", shopId: "g3", lng: 101.51450, lat: 30.04220 },
  { id: "sup_wc1",  kind: "wc",  kindLabel: "净厕", badge: "免费借 · 暖气", name: "Blue Hi 咖啡 · 洁净洗手间", area: "新都桥镇", meta: "联盟商家免费借用 · 室内暖气干净免排", shopId: "c1", lng: 101.48220, lat: 30.05680 },
  { id: "sup_wc2",  kind: "wc",  kindLabel: "净厕", badge: "免费借 · 干净", name: "WAWU 咖啡 · 洁净洗手间",    area: "塔公草原", meta: "各日马村草甸沿线 · 干净室内卫生间",   shopId: "c3", lng: 101.57004, lat: 30.34549 },
  { id: "sup_wc3",  kind: "wc",  kindLabel: "净厕", badge: "免费借 · 暖气", name: "姑弄日落吧台 · 洁净洗手间", area: "姑弄村",   meta: "姑弄村室内暖气卫生间 · 顺便看雅拉雪山", shopId: "c4", lng: 101.49640, lat: 30.35809 }
];
