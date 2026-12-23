/* =========================================================
 * 看山实况、路况快讯、G318/S434 动线与川西生存指南
 * 非技术人员直接修改本文件即可更新点位与路况
 * ========================================================= */
window.XDQ = window.XDQ || {};

window.XDQ.META = {
  updatedAt: "今天 07:20",
  temp: "-6°",
  weather: "晴",
  sunset: "18:12",
  sunrise: "07:54",
  gonggaProb: 85
};

// 看山点位：level 可选 good(能看到) / ok(半遮) / bad(看不到/警示)
window.XDQ.SPOTS = [
  {
    id: "yuzixi",
    name: "鱼子西",
    area: "甲根坝",
    alt: 4500,
    level: "good",
    img: "assets/spot-yuzixi.jpg",
    text: "云层极薄，日照金山概率 90%+",
    tip: "早 7:30 前或傍晚 17:30 上山，山顶 -12℃ 务必带羽绒服、帽子与手套。",
    by: "山顶观景民宿 · 老扎西",
    likes: 142,
    comments: [
      { u: "阿林自驾中", e: "🚙", t: "刚到观景台，贡嘎群峰全露，太震撼了！", ts: "12 分钟前" },
      { u: "川西小鹿", e: "📷", t: "非四驱车慢点开也能上，就是碎石路有点颠", ts: "28 分钟前" }
    ]
  },
  {
    id: "gedi",
    name: "格底拉姆",
    area: "甲根坝",
    alt: 4200,
    level: "ok",
    img: "assets/cover.jpg",
    text: "贡嘎主峰半遮，阵风吹开时偶尔露全貌",
    tip: "午后风力 5-6 级体感很冷，车辆切勿停在急弯处，咖啡屋有热姜茶。",
    by: "格底拉姆咖啡 · 阿秋",
    likes: 96,
    comments: [
      { u: "小陈爱拍照", e: "☕", t: "在灯塔旁边等了 20 分钟终于露峰顶了", ts: "22 分钟前" }
    ]
  },
  {
    id: "zheduo",
    name: "折多山垭口",
    area: "折多山",
    alt: 4298,
    level: "bad",
    img: "assets/spot-zheduo.jpg",
    text: "夜间小雪，康定侧背阴弯道有暗冰",
    tip: "建议上午 10 点太阳出来后通行，两驱车务必备防滑链，低速控距。",
    by: "折多山下 · 加油站阿姐",
    likes: 238,
    comments: [
      { u: "川A老司机", e: "⛓️", t: "刚过 K2890，背阴处确实滑，大家千万别急刹", ts: "15 分钟前" }
    ]
  },
  {
    id: "tagong",
    name: "塔公草原",
    area: "塔公草原",
    alt: 3730,
    level: "good",
    img: "assets/spot-tagong.jpg",
    text: "碧空万里，雅拉雪山与木雅金塔清晰同框",
    tip: "下午 15:00-17:30 光线最温柔，适合在塔公寺对面二楼喝咖啡拍金顶。",
    by: "塔公 · 雪域咖啡",
    likes: 118,
    comments: [
      { u: "旅拍小卓", e: "✨", t: "今天光线绝美，藏装出片率 100%", ts: "34 分钟前" }
    ]
  }
];

// 路况与补给快讯
window.XDQ.NEWS = [
  { type: "warn", tag: "暗冰预警", text: "折多山康定侧 K2890-K2896 背阴弯道有暗冰，建议 10:00 后通过" },
  { type: "ok", tag: "补给正常", text: "新都桥镇中石油正常营业，国家电网快充桩 4/6 空闲" },
  { type: "info", tag: "天气提醒", text: "今晚 20:00 后塔公方向可能有零星小雪，次日晨雾概率低" }
];

// G318 -> S434 自驾动线节点（用于海拔图、路线时间轴与 SVG 动线地图）
window.XDQ.ROUTE = [
  {
    id: "r-zheduo",
    name: "折多山",
    road: "G318",
    alt: 4298,
    km: 0,
    drive: "起点",
    status: "warn",
    statusText: "背阴有暗冰",
    desc: "康巴第一关 · 翻过垭口即入摄影天堂",
    lng: 101.796,
    lat: 30.077,
    mx: 302,
    my: 186
  },
  {
    id: "r-xdq",
    name: "新都桥镇",
    road: "G318",
    alt: 3460,
    km: 40,
    drive: "约 55 分钟",
    status: "ok",
    statusText: "路况畅通",
    desc: "吃住补给核心中枢 · 供氧民宿与快充桩集中",
    lng: 101.493,
    lat: 30.050,
    mx: 184,
    my: 176
  },
  {
    id: "r-gunong",
    name: "姑弄村",
    road: "S434",
    alt: 3500,
    km: 46,
    drive: "约 15 分钟",
    status: "ok",
    statusText: "路况畅通",
    desc: "溪流藏寨与野营草甸 · 直面雅拉雪山",
    lng: 101.470,
    lat: 30.085,
    mx: 162,
    my: 118
  },
  {
    id: "r-tagong",
    name: "塔公草原",
    road: "S434",
    alt: 3730,
    km: 75,
    drive: "约 45 分钟",
    status: "ok",
    statusText: "晴 · 视野佳",
    desc: "塔公寺金顶、木雅大寺与雅拉雪山全景",
    lng: 101.531,
    lat: 30.315,
    mx: 222,
    my: 62
  },
  {
    id: "r-jiagenba",
    name: "甲根坝",
    road: "S215",
    alt: 3600,
    km: 60,
    drive: "约 40 分钟",
    status: "ok",
    statusText: "通鱼子西/格底拉姆",
    desc: "通往鱼子西、格底拉姆观景台的必经藏乡",
    lng: 101.522,
    lat: 29.860,
    mx: 116,
    my: 248
  }
];

// 川西自驾生存清单（可勾选持久化）
window.XDQ.SURVIVAL = [
  { id: "c1", title: "防滑链（后备箱常备）", sub: "11 月至次年 4 月翻折多山/高尔寺山必备" },
  { id: "c2", title: "提前离线收藏吃住咖店铺", sub: "进姑弄村、鱼子西盘山路经常无 4G/5G 信号" },
  { id: "c3", title: "高反与保暖装备", sub: "葡萄糖口服液、便携氧气、防风羽绒服、墨镜" },
  { id: "c4", title: "电车电量保持 40% 以上", sub: "低温续航打 7 折，优先在新都桥镇快充补满" },
  { id: "c5", title: "确认餐馆春节/淡季营业", sub: "川西淡季很多店不定时休业，出发前先看营业绿标" }
];

window.XDQ.SUPPLY = [
  { icon: "⛽", name: "新都桥镇中石油加油站", meta: "92# / 95# / 柴油充足 · 24h 营业", lng: 101.494, lat: 30.052 },
  { icon: "⚡", name: "新都桥镇国网超充站", meta: "6 根 120kW 快充 · 当前空闲 4 根", lng: 101.491, lat: 30.047 },
  { icon: "🏥", name: "新都桥镇中心卫生院", meta: "高反吸氧 / 基础急救 · 镇中心主街", phone: "0836-2866120", lng: 101.496, lat: 30.051 }
];
