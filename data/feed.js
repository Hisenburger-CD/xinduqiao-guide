/* =========================================================
 * 「此刻」1:1 Instagram 视觉图文流（支持多图横滑轮播，全部真实实拍大片）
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
    shotDate: "实拍 · 姑弄村",
    likes: 684,
    targetType: "spot",
    targetId: "gunong",
    comments: [
      { u: "sichuan_lens", e: "✨", t: "这三张实拍质感绝了！全景吧台正对金山的位置要提前占吗？", ts: "28 分钟前" },
      { u: "姑弄村本地向导", e: "🏔️", t: "下午 16:30 前到最稳妥，点上方实时条能看今日能见度和空位情况", ts: "15 分钟前" }
    ]
  },
  {
    id: "ins_mulang",
    cat: "stay",
    verified: true,
    author: "木朗隐世酒店",
    avatar: "assets/mulang-3.jpg",
    location: "甲根坝镇 · 亚弄村 · 3340m",
    images: ["assets/mulang-3.jpg", "assets/mulang-2.jpg", "assets/mulang-1.jpg"],
    caption: "隐匿在甲根坝深处的静谧山居。房间里的深木窗框住一整幅雪落松林，入夜围坐在暗木壁炉与玻璃火塘前看窗外暮雪；晴日则在白色天幕下的冷杉长桌享一场高原私宴。",
    tags: ["#木朗隐世酒店", "#甲根坝野奢", "#川西顶奢山居"],
    shotDate: "实拍 · 甲根坝",
    likes: 592,
    targetType: "shop",
    targetId: "s4",
    comments: [
      { u: "linqi_travel", e: "✨", t: "窗外雪松和壁炉客厅太像杂志大片了！今晚还有房间吗？", ts: "42 分钟前" },
      { u: "木朗隐世管家", e: "🏔️", t: "点上方实时房态条可看今日余房，目前仅剩 2 间雪景木屋", ts: "18 分钟前" }
    ]
  },
  {
    id: "ins_wawu",
    cat: "cafe",
    verified: true,
    author: "WAWU 咖啡 · 瓦乌草甸空间",
    avatar: "assets/wawu-3.jpg",
    location: "塔公镇 · 各日马村 · 3600m",
    images: ["assets/wawu-3.jpg", "assets/wawu-1.jpg", "assets/wawu-2.jpg"],
    caption: "在高原石砌小屋里喝手冲，一抬头，整道彩虹正跨过窗外的金色草甸和漫步的白牦牛。长木桌、手织藏毯、晒透阳光的皮椅，把川西最温柔的松弛感全留在了这里。",
    tags: ["#WAWU咖啡", "#塔公草原咖啡", "#川西彩虹时刻"],
    shotDate: "实拍 · 塔公各日马村",
    likes: 536,
    targetType: "shop",
    targetId: "c3",
    comments: [
      { u: "latte_lover", e: "☕", t: "窗外彩虹配白牦牛也太梦幻了吧！现在去需要排队吗？", ts: "1 小时前" },
      { u: "WAWU 咖啡主理人", e: "✓", t: "长桌和靠窗位目前都空闲，点上方实时条可看实时空座", ts: "35 分钟前" }
    ]
  },
  {
    id: "ins_bluehi",
    cat: "cafe",
    verified: true,
    author: "Blue Hi 咖啡",
    avatar: "assets/bluehi-2.jpg",
    location: "新都桥镇 · 新二村 · 3460m",
    images: ["assets/bluehi-2.jpg", "assets/bluehi-1.jpg"],
    caption: "粗石墙面、原木天花板、La Marzocco 咖啡机与翻开的《CEREAL》杂志，整面铁艺方格落地窗把新都桥的青山与阳光完整框成一幅流动的画。",
    tags: ["#BlueHi咖啡", "#新都桥必去", "#川西美学空间"],
    shotDate: "实拍 · 新都桥镇",
    likes: 478,
    targetType: "shop",
    targetId: "c1",
    comments: [
      { u: "arch_notes", e: "✨", t: "新都桥审美天花板！橘色沙发配石墙和窗外山坡太高级了", ts: "2 小时前" }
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
    shotDate: "实拍 · 甲根坝",
    likes: 518,
    targetType: "spot",
    targetId: "wild_forest",
    comments: [
      { u: "offroad_azhe", e: "🚙", t: "普通两驱 SUV 能进去吗？", ts: "5 小时前" },
      { u: "新都桥本地发起人", e: "🧭", t: "建议四驱高底盘进，点进实况有详细路况和离线坐标", ts: "4 小时前" }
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
    images: ["assets/shop-food.jpg", "assets/bluehi-1.jpg"],
    caption: "在海拔 4500 米吹完冷风下山，没有什么是一口滚烫奶白的牦牛骨松茸汤锅治不好的。现切鲜肉、原汤续碗，再来一壶滚热酥油茶，浑身瞬间暖透。",
    tags: ["#新都桥美食", "#牦牛肉汤锅", "#明码标价"],
    shotDate: "4 天前",
    likes: 412,
    targetType: "shop",
    targetId: "f1",
    comments: []
  }
];
