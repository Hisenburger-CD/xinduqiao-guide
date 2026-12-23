# 此刻·新都桥（川西自驾吃住咖与实时看山指南）

面向川西新都桥沿线（折多山 → 新都桥镇 → 姑弄村 → 塔公草原 → 甲根坝 / 鱼子西 / 格底拉姆）自驾游客的纯前端移动端网页版（H5 / PWA）。

## 在线访问地址

- **国内免梯子直连版（Cloudflare Pages）**：https://xinduqiao-guide.pages.dev
- **Cloudflare Workers 备用版**：https://xinduqiao-guide.lidengbo7.workers.dev

## 核心功能

1. **实况（首页）**：首屏看山卡片、Instagram 风格限时动态（Stories）、4:3.4 看山信息流（支持商家 5 秒发实况 + 手机选图）、G318/S434 自驾动线海拔图、川西出发前自检清单与补给导航。
2. **吃住咖**：按分类 / 自驾动线路段 / 川西实用标签（弥散式供氧、全屋地暖、电车充电桩、最佳出片时段、春节营业等）多维筛选，支持**列表 / G318-S434 交互式动线图**切换及弱网离线收藏。
3. **风物卡**：¥68 轻享版 / ¥99 畅玩版双档位 3D 钱包卡、选店扫码核销闭环与核销记录、本地严选服务预约意向管理。
4. **商家工作台**：创始 30 家联盟招商进度与客流测算、实地谈店话术锦囊、自定义店名亚克力立牌预览与高清 PNG 导出、带进度流转的洽谈跟进 CRM。

## 项目目录结构

```text
├── index.html             # 主页面入口
├── manifest.json / sw.js  # PWA 添加桌面与弱网离线缓存
├── assets/                # 封面与川西实景/店铺配图
├── data/                  # 非技术人员直接改这里即可更新内容
│   ├── spots.js           # 看山点位、路况快讯、动线节点、生存清单
│   ├── shops.js           # 吃住咖商家列表与川西实测参数
│   └── pass.js            # 风物卡套餐、本地服务与谈店话术
├── css/                   # tokens.css / components.css / pages.css
└── js/                    # store.js / ui.js / app.js / pages/*.js
```

## 日常更新与发布

1. 修改 `data/shops.js`、`data/spots.js` 或替换 `assets/` 中的图片（并在 `sw.js` 中把缓存版本号 `xdq-v4` 递增为 `xdq-v5`）。
2. 提交并推送到 GitHub：
   ```bash
   git add .
   git commit -m "update: 更新商家与实况信息"
   git push
   ```
3. 同步更新线上网站（或将本仓库直接绑定到 Cloudflare Pages 实现 `git push` 自动部署）。
