/* =========================================================
 * 「此刻」Instagram 美学精选图文流（不限实时，可发往期与近几日质感大片）
 * 每条帖子关联一个真实酒店 / 咖啡 / 餐馆 / 骑马 / 景点，点击即可查看实时房态/排队/实况！
 * ========================================================= */
window.XDQ = window.XDQ || {};

window.XDQ.FEED = [
  {
    id: "ins1",
    cat: "stay",
    author: "雪山之窗藏式设计民宿",
    avatar: "assets/shop-stay.jpg",
    location: "新都桥镇 · 3460m",
    img: "assets/shop-stay.jpg",
    caption: "推开二楼窗帘的瞬间，雪山和晨光一起涌进原木房间。高原最奢侈的不是打卡十个景点，而是地暖开到 22℃、开着弥散供氧睡到自然醒。",
    tags: ["#新都桥民宿", "#直面雪山", "#川西慢生活"],
    shotDate: "3 天前实拍 · 原图直出",
    likes: 342,
    targetType: "shop",
    targetId: "s1",
    comments: [
      { u: "林栖", e: "✨", t: "这个落地窗视角绝了，请问今晚还有大床房吗？", ts: "2 小时前" },
      { u: "雪山之窗掌柜", e: "🏔️", t: "点下面实时房态卡片就能看到，今晚刚剩 2 间哦！", ts: "1 小时前" }
    ]
  },
  {
    id: "ins2",
    cat: "spot",
    author: "新都桥本地发起人",
    avatar: "assets/cover.jpg",
    location: "甲根坝 · 冷杉林野生垭口",
    img: "assets/cover.jpg",
    caption: "顺着牧民走出的泥土小路穿过一片墨绿冷杉林，抬头就是一整面雪白贡嘎。没有围栏、没有人群，这才是我想带大家看到的真实川西。",
    tags: ["#川西野生机位", "#贡嘎雪山", "#小众秘境"],
    shotDate: "上周午后实拍",
    likes: 518,
    targetType: "spot",
    targetId: "wild_forest",
    comments: [
      { u: "越野阿哲", e: "🚙", t: "普通城市 SUV 能进去吗？", ts: "5 小时前" },
      { u: "本地发起人", e: "🧭", t: "建议四驱高底盘进，点进详情有精确路况和离线避坑提示", ts: "4 小时前" }
    ]
  },
  {
    id: "ins3",
    cat: "cafe",
    author: "此刻咖啡 · G318 光影空间",
    avatar: "assets/shop-cafe.jpg",
    location: "新都桥镇 · G318 光影大道",
    img: "assets/shop-cafe.jpg",
    caption: "下午三点半的光最温柔，一杯热高原青稞拿铁、一杯冰分层美式，窗外是金色杨树与远处雪峰。来新都桥不必赶路，留一下午发呆就够了。",
    tags: ["#新都桥咖啡", "#青稞拿铁", "#川西下午茶"],
    shotDate: "2 天前拍摄",
    likes: 289,
    targetType: "shop",
    targetId: "c1",
    comments: [
      { u: "豆浆不加糖", e: "☕", t: "上次去窗边位置刚好空着，青稞拿铁意外好喝！", ts: "昨天" }
    ]
  },
  {
    id: "ins4",
    cat: "horse",
    author: "姑弄扎西规范马队 #XD-008",
    avatar: "assets/spot-tagong.jpg",
    location: "塔公草原 & 姑弄溪谷",
    img: "assets/spot-tagong.jpg",
    caption: "在雅拉雪山脚下慢慢骑马穿过草甸，听马蹄踩过松软草皮的声音。我们把马队路线、牵马服务和一价全含价格都做成透明标准，让新手也能安心体验草原骑行。",
    tags: ["#新都桥规范骑马", "#雅拉雪山", "#拒绝踩坑"],
    shotDate: "上周晴日实拍",
    likes: 231,
    targetType: "horse",
    targetId: "h2",
    comments: [
      { u: "带娃的安琪", e: "🐎", t: "6 岁小朋友可以骑吗？", ts: "1 天前" },
      { u: "扎西马队", e: "✓", t: "可以的，姑弄溪谷 40 分钟路线牧民全程一对一稳稳牵着走", ts: "1 天前" }
    ]
  },
  {
    id: "ins5",
    cat: "food",
    author: "阿妈高原牦牛肉汤锅",
    avatar: "assets/shop-food.jpg",
    location: "新都桥镇主街",
    img: "assets/shop-food.jpg",
    caption: "在海拔 4500 米吹完冷风下山，没有什么是一口滚烫奶白的牦牛骨松茸汤锅治不好的。现切鲜肉、原汤续碗，再来一壶滚热酥油茶，浑身瞬间暖透。",
    tags: ["#新都桥美食", "#高原牦牛肉汤锅", "#明码标价"],
    shotDate: "4 天前晚市实拍",
    likes: 412,
    targetType: "shop",
    targetId: "f1",
    comments: []
  },
  {
    id: "ins6",
    cat: "spot",
    author: "山顶观景民宿 · 老扎西",
    avatar: "assets/spot-yuzixi.jpg",
    location: "鱼子西观景台 · 4500m",
    img: "assets/spot-yuzixi.jpg",
    caption: "日出第一缕金光打在贡嘎群峰，经幡在零下十二度的风里猎猎作响。想看日照金山不用瞎赌运气，点开下方实时状态就能看今天山顶云层和路况。",
    tags: ["#鱼子西日照金山", "#贡嘎主峰", "#川西自驾"],
    shotDate: "今晨 07:25 实拍",
    likes: 625,
    targetType: "spot",
    targetId: "yuzixi",
    comments: []
  }
];
