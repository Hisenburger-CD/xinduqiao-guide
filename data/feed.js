/* =========================================================
 * 「此刻」1:1 Instagram 视觉图文流（支持多图横滑轮播，不限实时）
 * 每条关联真实酒店 / 咖啡 / 餐馆 / 骑马 / 景点，点开看实时房态/排队/实况
 * ========================================================= */
window.XDQ = window.XDQ || {};

window.XDQ.FEED = [
  {
    id: "ins0",
    cat: "spot",
    verified: true,
    author: "姑弄村 · 雅拉雪山营地",
    avatar: "assets/gunong-room.jpg",
    location: "姑弄村 · 3500m · 直面雅拉雪山",
    images: ["assets/gunong-room.jpg", "assets/gunong-bar.jpg", "assets/gunong-terrace.jpg"],
    caption: "不必早起赶车去挤观景台。在姑弄村，躺在落地窗前就能把一整面雅拉日照金山收进眼底；黄昏去石砌全景吧台点一杯热饮看霞光退去，入夜在下沉火塘露台吹着微风等一弯新月。",
    tags: ["#姑弄村实拍", "#雅拉日照金山", "#川西小众秘境"],
    shotDate: "实拍无滤镜 · 姑弄村",
    likes: 684,
    targetType: "spot",
    targetId: "gunong",
    comments: [
      { u: "sichuan_lens", e: "✨", t: "这三张实拍质感绝了！全景吧台正对金山的位置要提前占吗？", ts: "28 分钟前" },
      { u: "姑弄村本地向导", e: "🏔️", t: "下午 16:30 前到最稳妥，点上方实时条能看今日能见度和空位情况", ts: "15 分钟前" }
    ]
  },
  {
    id: "ins1",
    cat: "stay",
    verified: true,
    author: "雪山之窗 · 藏式设计民宿",
    avatar: "assets/shop-stay.jpg",
    location: "新都桥镇 · 3460m",
    images: ["assets/shop-stay.jpg", "assets/cover.jpg", "assets/spot-yuzixi.jpg"],
    caption: "推开二楼窗帘的瞬间，雪山和晨光一起涌进原木房间。高原最奢侈的不是赶路打卡十个景点，而是地暖开到 22℃、开着弥散供氧睡到自然醒。",
    tags: ["#新都桥民宿", "#直面雪山", "#川西慢生活"],
    shotDate: "3 天前",
    likes: 342,
    targetType: "shop",
    targetId: "s1",
    comments: [
      { u: "linqi_travel", e: "✨", t: "这个落地窗视角绝了，请问今晚还有观景大床房吗？", ts: "2 小时前" },
      { u: "雪山之窗掌柜", e: "🏔️", t: "点上面实时房态条就能看到，今晚刚剩 2 间哦！", ts: "1 小时前" }
    ]
  },
  {
    id: "ins2",
    cat: "spot",
    verified: true,
    author: "新都桥本地发起人",
    avatar: "assets/cover.jpg",
    location: "甲根坝 · 冷杉林野生雪山垭口",
    images: ["assets/cover.jpg", "assets/spot-yuzixi.jpg"],
    caption: "顺着牧民走出的泥土小路穿过一片墨绿冷杉林，抬头就是一整面雪白贡嘎。没有围栏、没有人群，这才是我想带大家看到的真实川西。",
    tags: ["#川西野生机位", "#贡嘎雪山", "#小众秘境"],
    shotDate: "6 天前",
    likes: 518,
    targetType: "spot",
    targetId: "wild_forest",
    comments: [
      { u: "offroad_azhe", e: "🚙", t: "普通两驱 SUV 能进去吗？", ts: "5 小时前" },
      { u: "新都桥本地发起人", e: "🧭", t: "建议四驱高底盘进，点进实况有详细路况和离线坐标", ts: "4 小时前" }
    ]
  },
  {
    id: "ins3",
    cat: "cafe",
    verified: true,
    author: "此刻咖啡 · G318 光影空间",
    avatar: "assets/shop-cafe.jpg",
    location: "新都桥镇 · G318 光影大道",
    images: ["assets/shop-cafe.jpg", "assets/spot-tagong.jpg"],
    caption: "下午三点半的光最温柔，一杯热高原青稞拿铁、一杯冰分层美式，窗外是金色杨树与远处雪峰。来新都桥不必赶路，留一下午发呆就够了。",
    tags: ["#新都桥咖啡", "#青稞拿铁", "#川西下午茶"],
    shotDate: "2 天前",
    likes: 289,
    targetType: "shop",
    targetId: "c1",
    comments: [
      { u: "latte_lover", e: "☕", t: "上次去窗边位置刚好空着，青稞拿铁意外好喝！", ts: "昨天" }
    ]
  },
  {
    id: "ins4",
    cat: "horse",
    verified: true,
    author: "姑弄扎西规范马队",
    avatar: "assets/spot-tagong.jpg",
    location: "塔公草原 & 姑弄溪谷",
    images: ["assets/spot-tagong.jpg", "assets/cover.jpg"],
    caption: "在雅拉雪山脚下慢慢骑马穿过草甸，听马蹄踩过松软草皮的声音。我们把马队路线、牵马服务和一价全含价格做成透明标准，新手也能安心骑高原马。",
    tags: ["#新都桥规范骑马", "#雅拉雪山", "#拒绝踩坑"],
    shotDate: "上周",
    likes: 231,
    targetType: "horse",
    targetId: "h2",
    comments: [
      { u: "angel_mom", e: "🐎", t: "6 岁小朋友可以骑吗？", ts: "1 天前" },
      { u: "姑弄扎西规范马队", e: "✓", t: "可以的，姑弄溪谷 40 分钟路线牧民全程一对一牵着走", ts: "1 天前" }
    ]
  },
  {
    id: "ins5",
    cat: "food",
    verified: true,
    author: "阿妈高原牦牛肉汤锅",
    avatar: "assets/shop-food.jpg",
    location: "新都桥镇主街",
    images: ["assets/shop-food.jpg", "assets/shop-cafe.jpg"],
    caption: "在海拔 4500 米吹完冷风下山，没有什么是一口滚烫奶白的牦牛骨松茸汤锅治不好的。现切鲜肉、原汤续碗，再来一壶滚热酥油茶，浑身瞬间暖透。",
    tags: ["#新都桥美食", "#牦牛肉汤锅", "#明码标价"],
    shotDate: "4 天前",
    likes: 412,
    targetType: "shop",
    targetId: "f1",
    comments: []
  },
  {
    id: "ins6",
    cat: "spot",
    verified: true,
    author: "鱼子西山顶 · 老扎西",
    avatar: "assets/spot-yuzixi.jpg",
    location: "鱼子西观景台 · 4500m",
    images: ["assets/spot-yuzixi.jpg", "assets/spot-zheduo.jpg"],
    caption: "日出第一缕金光打在贡嘎群峰，经幡在零下十二度的风里猎猎作响。想看日照金山不用瞎赌运气，点下方实时条就能看今天山顶云层和路况。",
    tags: ["#鱼子西日照金山", "#贡嘎主峰", "#川西自驾"],
    shotDate: "今天 07:25",
    likes: 625,
    targetType: "spot",
    targetId: "yuzixi",
    comments: []
  }
];
