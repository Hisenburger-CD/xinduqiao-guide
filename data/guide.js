/* =========================================================
 * 智能实时攻略推荐引擎（基于实时天气 + 路况 + 交通方式 + 停留时长）
 * ========================================================= */
window.XDQ = window.XDQ || {};

window.XDQ.WEATHER_MODES = {
  sunny: { label: "☀️ 晴好 · 金山高概率", badge: "看山黄金天", temp: "-6° 晴", prob: "90%", summary: "贡嘎与雅拉主峰清晰，优先安排高海拔观景台 + 草原阳光骑马。" },
  cloudy: { label: "⛅ 多云 · 间歇露峰", badge: "慢游等云散", temp: "-4° 多云", prob: "50%", summary: "山顶云层流动快，别盲目干等，安排低海拔小众溪谷 + 观景咖啡厅蹲守放晴。" },
  snow: { label: "🌨️ 降雪/暗冰 Plan B", badge: "室内避寒模式", temp: "-9° 小雪", prob: "15%", summary: "高海拔垭口易结暗冰且能见度低，自动为您切换「不踩空室内逛吃 + 藏香手作 + 供氧暖屋」路线！" }
};

window.XDQ.VEHICLES = [
  { id: "sedan", label: "🚗 两驱轿车" },
  { id: "suv", label: "🚙 四驱 / SUV" },
  { id: "ev", label: "⚡ 新能源电车" },
  { id: "carpool", label: "🙋 未开车 / 拼车" }
];

window.XDQ.DURATIONS = [
  { id: "half", label: "半天精华" },
  { id: "1d", label: "1 天环线" },
  { id: "2d", label: "2 天深度" }
];

window.XDQ.buildSmartGuide = function ({ vehicle = "sedan", duration = "1d", weather = "sunny" }) {
  const w = window.XDQ.WEATHER_MODES[weather] || window.XDQ.WEATHER_MODES.sunny;
  const alerts = {
    sedan: weather === "snow"
      ? "⚠️ 轿车提示：折多山及高海拔土路有暗冰，请先去镇上「318 防滑链驿站」备链，切勿单车冲鱼子西或野生垭口。"
      : "🚗 轿车提示：G318 与 S434 塔公/姑弄全柏油路极好开；傍晚去鱼子西建议在镇上拼本地四驱越野，省底盘更安全。",
    suv: weather === "snow"
      ? "🚙 四驱提示：雪地模式低速通过背阴弯道，暂不建议深入无信号野生冷杉林。"
      : "🔓 四驱专属解锁：您的底盘与四驱可直达「甲根坝冷杉林野生雪山垭口」（零商业化、几乎无人，请提前离线收藏）！",
    ev: "⚡ 电车贴士：高原低温续航约打 7 折，建议先在新都桥镇国网 120kW 快充补到 80% 以上（当前空闲 4/6 桩），住宿优先选带充电桩民宿。",
    carpool: "🙋 拼车贴士：已自动为您串联新都桥镇核心步行逛吃点 + 本地老司机上门接送的越野拼车与规范骑马路线。"
  };

  // 雨雪天 Plan B 室内逛吃避寒攻略
  if (weather === "snow") {
    const stops = [
      { time: "10:30", tag: "安全补给", title: "318 靠谱防滑链与氧气驿站", reason: "免费检查胎压/租装防滑链，备好便携氧气再出发", act: "shop", id: "g3" },
      { time: "12:00", tag: "暖胃必吃", title: "阿妈高原牦牛肉汤锅", reason: "雪天喝现熬牦牛骨松茸原汤最回血，明码标价不宰客", act: "shop", id: "f1" },
      { time: "14:30", tag: "特色逛店", title: "木雅手作 · 藏香与高原文创馆", reason: "阴雪天室内 30 分钟搓制天然藏香，挑不踩雷川西伴手礼", act: "shop", id: "g1" },
      { time: "16:30", tag: "暖炉咖啡", title: "此刻咖啡 · G318 光影空间", reason: "地暖超足+进店送热红枣水，坐等云层散开看晚霞", act: "shop", id: "c1" },
      { time: "19:00", tag: "供氧安睡", title: "雪山之窗藏式设计民宿", reason: "全屋 24h 弥散式供氧 + 水地暖，次日推窗大概率看雪后晴天金山", act: "shop", id: "s1" }
    ];
    return {
      title: "雨雪暗冰 · 室内暖心避寒 Plan B",
      badge: w.badge,
      alert: alerts[vehicle],
      stops: duration === "half" ? stops.slice(1, 4) : stops
    };
  }

  // 多云半遮慢游攻略
  if (weather === "cloudy") {
    const stops = [
      { time: "10:00", tag: "小众秘境", title: "姑弄村溪谷草甸", reason: "低海拔 3500m 不易高反，溪流藏寨配云雾一样极具电影感", act: "spot", id: "gunong" },
      { time: "11:30", tag: "规范骑马", title: "姑弄溪谷新手休闲慢骑（40分钟）", reason: "认证马队 ¥120 一价全含，绝不中途加价，新手亲子都能玩", act: "horse", id: "h1" },
      { time: "13:30", tag: "特色藏餐", title: "康巴阿佳地道藏餐", reason: "热乎牦牛肉包子+甜茶，凭风物卡直接送现打酥油茶", act: "shop", id: "f2" },
      { time: "15:30", tag: "咖啡蹲云", title: "雪域二楼 · 塔公寺观景咖", reason: "二楼窗台暖气足，边喝酥油 Dirty 边等雅拉雪山云开露峰", act: "shop", id: "c3" },
      { time: "18:30", tag: "逛买伴手礼", title: "阿爸牧场鲜烤牦牛肉干", reason: "本地人复购老店，免费试吃再买，晚上回镇上吃汤锅", act: "shop", id: "g2" }
    ];
    return {
      title: "多云漫游 · 溪谷骑马 + 观景咖啡蹲守线",
      badge: w.badge,
      alert: alerts[vehicle],
      stops: duration === "half" ? stops.slice(0, 3) : stops
    };
  }

  // 晴好天气（根据车型与时长精准分化）
  const halfStops = [
    { time: "13:30", tag: "小众必去", title: "姑弄村溪谷草甸", reason: "距镇 15 分钟柏油路，先在低海拔看雅拉雪山适应海拔", act: "spot", id: "gunong" },
    { time: "15:00", tag: "规范骑马", title: "姑弄溪谷新手慢骑 ¥120", reason: "顺路体验本地挂牌马队，明码标价含牵马跟拍", act: "horse", id: "h1" },
    vehicle === "suv"
      ? { time: "17:00", tag: "四驱野生", title: "甲根坝冷杉林野生雪山垭口", reason: "四驱专属！避开人潮直达原始森林雪山机位等日照金山", act: "spot", id: "wild_forest" }
      : { time: "17:00", tag: "日照金山", title: vehicle === "sedan" || vehicle === "carpool" ? "拼四驱越野上鱼子西看日落" : "鱼子西 360° 观景台", reason: "今日云薄金山概率 90%，17:40 前登顶最佳", act: vehicle === "sedan" || vehicle === "carpool" ? "service" : "spot", id: vehicle === "sedan" || vehicle === "carpool" ? "svc1" : "yuzixi" }
  ];

  const oneDayStops = [
    { time: "09:30", tag: "小众晨光", title: "姑弄村溪谷草甸", reason: "人少光线柔，适合喝杯热茶拍藏寨炊烟与雪山", act: "spot", id: "gunong" },
    { time: "11:30", tag: "大众经典", title: "塔公草原 & 木雅金塔", reason: "S434 柏油路直达，今日碧空万里雅拉主峰清晰可见", act: "spot", id: "tagong" },
    { time: "13:00", tag: "特色藏餐", title: "康巴阿佳地道藏餐", reason: "塔公镇明码标价老店，吃饱后顺路去草原伴骑", act: "shop", id: "f2" },
    { time: "14:30", tag: "规范骑马", title: "塔公草原雅拉雪山伴骑（1.5h）", reason: "¥240 一价全含走私密牧道，避开路边拉客乱象", act: "horse", id: "h2" },
    vehicle === "suv"
      ? { time: "17:00", tag: "野生秘境", title: "甲根坝冷杉林野生垭口 / 鱼子西", reason: "四驱畅行！看贡嘎主峰金色日落余晖", act: "spot", id: "wild_forest" }
      : { time: "17:00", tag: "日照金山", title: vehicle === "ev" ? "八郎生都 360° 观景台（好开省电）" : "本地四驱拼车冲鱼子西金山", reason: vehicle === "ev" ? "比鱼子西人少一半且从塔公顺路直上，不绕路省续航" : "免轿车托底担忧，老司机接送看 90% 概率日照金山", act: vehicle === "ev" ? "spot" : "service", id: vehicle === "ev" ? "balang" : "svc1" },
    { time: "19:30", tag: "暖身收官", title: "阿妈高原牦牛肉汤锅", reason: "下山喝热腾腾牛骨松茸汤，再去木雅手作逛逛", act: "shop", id: "f1" }
  ];

  const twoDayStops = [
    ...oneDayStops.slice(0, 4),
    { time: "Day1 晚", tag: "供氧好睡", title: "雪山之窗藏式设计民宿", reason: "全屋弥散供氧+地暖+充电桩，微信直订免平台差价", act: "shop", id: "s1" },
    { time: "Day2 上午", tag: "深度骑行", title: "冷嘎措规范马帮 / 甲根坝森林骑行", reason: "第二天适应海拔后，安排深度雪湖或冷杉林马背穿越", act: "horse", id: "h3" },
    { time: "Day2 午后", tag: "逛吃买", title: "此刻咖啡 + 木雅手作 + 阿爸牦牛肉干", reason: "慢逛新都桥特色好店，挑齐伴手礼从容返程", act: "shop", id: "g1" }
  ];

  return {
    title: duration === "half" ? "晴好半日 · 姑弄骑马 + 金山日落速通线" : duration === "2d" ? "晴好 2 日 · 经典+小众+野生+骑马全体验" : "晴好 1 日 · 塔公雅拉 + 规范骑马 + 贡嘎金山环线",
    badge: w.badge,
    alert: alerts[vehicle],
    stops: duration === "half" ? halfStops : duration === "2d" ? twoDayStops : oneDayStops
  };
};
