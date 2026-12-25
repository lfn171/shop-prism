# 更新日志

本项目遵循 [语义化版本](https://semver.org/lang/zh-CN/)。
历史版本按时间倒序排列；早期版本的记录较详细，包含实现取舍与踩坑，便于回溯。

---

## v1.30.3 — 拼多多商品图片去重

- 打包全部时按文件内容比较主图和详情图，优先保留主图，在对应目录写入重复位置对照表。SKU 图独立保留。
- 单独打包主图或详情图时仅在所选图片内去重。去重完成不再显示为下载失败。

## v1.30.2 — 拼多多 SKU 组合

- 打开明细和导出前更新商品规格，分批读取 SKU，保留多行共用的规格值。
- 弹窗分行展示规格，表格保留组合并追加独立规格列。

## v1.30.1 — 商品包命名

- 「打包全部」下载的 ZIP 按商品标题命名，保留包内完整标题，自动清理文件名中的非法字符。
- 增加下载文件名回归测试，覆盖中文长标题和异步加载的商品信息。

## v1.30.0 — 商品资料打包

- 商品详情页「打包全部」将标题 TXT、SKU 明细 XLSX 和分目录的商品素材一起输出到 ZIP，未采集到的内容会在弹窗和包内说明。
- 拼多多按轮播和详情区域划分图片，按原图地址去重。打包等待异步采集完成，保留库存为 0 的规格。
- 离线回归测试可运行 `python tools/test-product-bundle.py`，需要 Playwright、Chromium 和 openpyxl。

## v1.29.0 — 2026-12-09

### 新增功能（对标全套选品与运营核心链路）

- **选品池、重点店铺关注与数据变化监控（`core/pool.js` + `page/pool.html` + `page/pool.js`）**：
  - 跨平台 `chrome.storage.local` 持久化：任意详情页或列表页一键「收藏入池」「关注店铺」，Popup 与详情面板随时直达全屏选品池工作台。
  - **多品同屏对比**：在选品池勾选 2~6 款商品，并排对比主图、价格、销量、评价/好评率、SKU 数与店铺，支持自定义备注及一键导出多表 XLSX（选品库 + 重点店铺 + 浏览监控历史）。
  - **浏览历史与自动变化监控**：访问商品详情页时自动记录价格/销量/评价快照；再次访问同一商品时自动计算差值并在面板顶部高亮提示（如「较上次：价格 -¥10 · 销量 +320」）。
- **标题优化诊断 & 全网搜索下拉热词（`core/suggest.js` + `ui/titleopt.js`）**：
  - 实时统计淘宝/1688 标准 60 字节占用率与健康评分，自动检测广告法常见敏感/极限词与重复词根并支持一键去违禁词。
  - 支持点击任意词根实时拉取淘宝 / 京东 / 1688 公开搜索联想下拉热词，点击一键追加到标题或导出 CSV。
- **全网找货 / 同款比价（`ui/sourcing.js`）**：自动提炼核心词一键直达 1688、拼多多批发、淘宝、京东、义乌购、亚马逊比价，并支持选择任意主图/SKU 图快速跳转 1688 图搜或复制/下载原图。
- **列表页升级（`ui/listpanel.js`）**：
  - 新增 **「主图对比墙」**（3 列竞品首图平铺对比，支持勾选批量打包下载车图/主图）。
  - 升级 **「市场分析」**：新增销量头部集中度（Top5 占比 CR5 与竞争格局评估）及全市场标题高频卖点词（点击词根即可反向筛选列表商品）。
  - 新增 **「查排名」**：输入自家商品 ID 或店铺名，实时高亮定位当前页排名位置；新增批量「入选品池」。
- **亚马逊 Amazon 全球站点支持（`adapters/amazon.js`）**：覆盖美/英/德/法/西/意/日/加/澳/墨/新/印 12 国站，支持解析内嵌 `colorImages` 全高清主图、剥离缩略后缀、提取 A+ 详情图、变体 SKU 矩阵与 ASIN，并接入列表页搜索扫描。

---

## v1.28.0 — 2026-12-09

### 新增功能（纯前端零后端依赖）

- **详情长图拼接（`core/stitch.js`）**：纯 Canvas 纵向拼接商品详情图，支持 750 / 790 / 800px 与原图宽度，自动按浏览器安全高度分段，单段直下、多段打包 ZIP。
- **SKU 完整明细表（`ui/skutable.js`）**：打通淘宝（`mtop.js` 补全 `skuBase` + `skuCore`）、京东（`pc_detailpage_wareBusiness`）、1688（`dataJson.skuModel`）与拼多多（`rawData`）的完整 SKU 矩阵（SKU ID / 规格组合 / 价格 / 库存 / 规格图），支持搜索、复制 TSV、导出 CSV / XLSX。
- **问大家 Q&A 提取与导出（`core/qa.js` + `ui/qa.js`）**：支持淘宝（`mtop.taobao.social.feed.aggregate` + 标签接口）、京东（`question.jd.com`）与 DOM 兜底，支持关键词检索及 CSV / XLSX 导出。
- **单品利润 & 保本 ROI 测算器（`ui/profit.js`）**：自动带入当前商品售价，实时测算单笔毛利、含退货净利、毛利率/净利率与保本 ROI。
- **跨平台店铺接口增强**：淘宝店铺榜单（`ui/shoprank.js`）升级为 `mtop.taobao.shop.simple.item.fetch` 接口优先 + HTML 兜底，并支持 CSV/XLSX 导出；京东补全 `BatchGetShopInfoByVenderId` 店铺档案；1688 补全 `queryDsrRateDataV2` DSR 评分档案。
- **列表页聚合分析（`ui/listpanel.js`）**：新增关键词筛选、价格/销量排序以及「聚合分析」标签页（均价、区间、价格带分布、热门店铺分布，支持一键导出多表 XLSX 报告）。
- **商家后台多工作表 XLSX & 参谋本地解密（`core/xlsx.js` + `core/sycm.js` + `ui/datapanel.js`）**：升级多工作表带样式 XLSX 生成；接入生意参谋 AES-128-CBC 本地解密与 18 项常用衍生指标自动补算。
- **详情页多工作表数据包导出**：一键导出包含「商品概览 / SKU明细 / 素材链接」三张工作表的 `.xlsx` 文件。

### 修复

- **工具箱接线与清理**：移除 4 个永久灰掉的占位按钮，正式接通买家秀下载、手机端链接，并为缩略图网格补齐悬停放大镜大图预览。
- **评价工作台两处分析 Bug（`page/rates.js`）**：修复小样本中差评因词频阈值 `>= 3` 误报「当前样本中没有中差评」的问题（自动降阈并在无高频词时展示原句摘录）；修复 SKU 差评率横向条形图按相对最大值缩放导致 1% 差评率画成满格红条的失真问题。
- **下载任务弹窗状态色（`ui/modal.js`）**：区分全部成功（绿）、部分失败（琥珀）与全部失败（红），不再在全失败时显示绿色进度条。
- **补齐 `panel.js` 缺失的 `callBackground` 导入**。

### 视觉升级（现代浅色通透风）

- 统一 **Popup / 详情面板 / 列表面板 / 商家数据面板 / 评价分析大工作台 / 全部弹窗** 六大界面的现代浅色通透视觉语言：毛玻璃浅色顶栏 + 深色棱镜方标 + 精细卡片层级 + 克制钴蓝 `#2563eb` 强调色 + 统一浅色毛玻璃收起竖条。
- 详情面板新增核心 KPI 条（价格 / 销量 / 评价 / 好评率），自动隐藏未采到的空字段「—」，显著提升信息密度；移除评价工作台顶栏的广告感横幅，改为轻盈本地状态指示条。

---

## v1.27.7 — 2026-12-06

### 文档

- **README 与 CHANGELOG 不再描述实现来源**：各章节改为直接说明「做了什么、怎么做的、
  取舍是什么」，去掉对第三方产品的引用与「移植 / 对照原文」一类表述。
- 源码注释同步整理：`model.js`、`similar.js`、`domestic.js`、`intl.js`、`collectors.js`、
  `registry.js` 等文件头改为描述自身职责与数据结构，不再出现第三方产品名。
  只动注释，逻辑零改动（改完逐个 `node --check` 通过）。

---

## v1.27.6 — 2026-12-06

### 修复

- **评价工作台的「下载设置」下拉右侧被裁掉**：`.dlset` 是绝对定位，而 `.tool-row` 一直是
  `static`，它的包含块会一路往上找到比视口还宽的容器，`right: 0` 于是溢出到可视区外。
  给 `.tool-row` 补 `position: relative`，把锚点收回工具行本身。

### 文档

- README 的 6 张截图换成当前 UI：石墨头部素材面板、400 条评价的数据表格、
  7 组 SKU 的 SKU 分析、带 SKU 列表的下载设置；版本徽章 1.21.0 → 1.27.5。

## v1.27.5 — 2026-12-06

### 调整

- **列表面板收起后的入口改成竖向小条**，与素材面板折叠条完全一致：
  石墨底 `#1a1d21` + 两个 `rgba(255,255,255,.18)` 圆角方块（30×30 / 8px 圆角），
  上格棱镜图标（展开），下格刷新图标（重新扫描）。条数移到 tooltip，竖条上不显示文字。
- **扩展图标改深色**：背景从蓝色渐变改成石墨渐变 `#1a1d21 → #2d3136`，
  棱镜与三色分光保持不变；16 / 32 仍走加粗单光束版本。
  与面板头部、popup 头部同一色系。

### 工程

- **发版方式变更**：从本版起只打 git tag，不再为每个版本上传 zip 附件；
  Release 页只保留里程碑（v1.17.0 / v1.21.1 / v1.27.5）。
  README 的安装说明改为「Download ZIP / git clone 后加载已解压目录」。

## v1.27.4 — 2026-12-06

### 调整

- **popup 与页面内面板统一视觉**：头部从蓝色渐变（`#0551fd → #4d86ff`）改为石墨底
  `#1a1d21`，与素材面板 `.top` 一致；版本号胶囊改成半透明白；状态卡去掉绿 / 橙底色块，
  只留左侧 3px 色条 + 图标做语义区分，标题统一 `--sp-ink`。
- **「打开商品列表面板」改用统一按钮组件** `.sp-btn.sp-btn--secondary`，
  和详情页面板里的「打开店铺页」同款（白底 + 描边 + 12px 圆角 + 32px 高），
  不再单独写一套蓝色实心按钮。

## v1.27.3 — 2026-12-06

### 修复

- **商品列表面板点 × 就彻底消失，找不到入口重开**（用户反馈）。
  之前 `×` 直接 `root.remove()`，没有任何地方能叫回来，只能刷新页面。现在：
  - `×` 改成**收起**：面板隐藏，右上角留一颗小胶囊「● 商品列表 30」，
    点胶囊就展开并重新扫描（和素材面板的折叠逻辑一致，不再有「关掉就没了」）
  - **popup 里加了「打开商品列表面板」按钮**：只要是列表页就固定显示，
    走 `DTS_OPEN_LIST` 消息让内容脚本重新挂载 / 展开，页面刷新也救得回来
  - popup 状态区分三态：已就绪 / 已收起 / 未打开，文案直接说清怎么找回

## v1.27.2 — 2026-12-06

### 修复

- **卡片判据错了：卡片内有多个指向同一商品的链接时直接判越界**。
  原来的规则是「容器里商品链接数 > 1 就 break」，但很多站点的卡片里
  图片一个链接、标题一个链接，都指向同一个商品——于是第一层就 break，
  永远停在那个空的 `<a>` 上，标题 / 价格 / 店铺全取不到。
  改为「容器里的商品链接是否都指向同一个 id」，出现别的 id 才算越界。
  实测 1688 搜索页 49 → 58 条（多出来的是之前被判越界的卡片）。
- **同一商品在页面里出现多次时留错了那条**：导航菜单、分类下拉、推荐位里
  都有商品链接，按出现顺序去重会把导航里的空壳留下、把真卡片挤掉。
  改为按字段丰富度打分（标题长度 + 主图 + 价格 + 销量 + 店铺），每个 id 只留最高分。
- **导航链接被当成商品**：京东店铺首页是装修页（一张大图 + 若干热区），
  168 个 `item.jd.com` 链接全是分类导航，之前会显示成 168 个「(无标题)」商品。
  加一条判据——没有主图也没有价格的卡片不算商品卡。
- **标题里混进运营标签**：剥掉末尾的「新品上市 / 爆款推荐 / 京东物流 / 限时秒杀 / 预售中 / 广告」。

### 验证

- 京东搜索页 30 条、类目页 30 条、店铺首页 63 条（图 + 标题 + ID），1688 搜索页 58 条
- 京东 30 条全选导出 CSV（8944 B / 31 行）、导出 xlsx（21.7 KB / 28 行）、
  下载主图 3 张打包 zip（121926 B，3 个 jpg，文件名 `ID_标题前24字`）全部成功

## v1.27.1 — 2026-12-06

### 修复

- **京东搜索页列表面板恒为 0 条**：新版搜索页把商品链接从 `<a href="item.jd.com/…">`
  换成了 `div[data-sku]` + JS 跳转，整页 274 张图、0 个商品链接，
  「链接反推卡片」必然扫出 0。补一条 `[data-sku]` 兜底路径
  （仅当链接路径为 0 且平台是京东时启用）。
  实测手机壳搜索页 30 个商品全部提取成功：标题 / 价格 / 销量 / 店铺 / 主图 / ID。
- **京东卡片标题取到整段卡片文本**：新版卡片没有 title 类名，商品名挂在内层 div 的
  `title` 属性上，补 `[title]` 取值；顺手剥掉「广告 / 新品 / 自营 / 京东物流」前缀。
- **京东店铺名恒为空**：店铺名类名是构建哈希（`_limit_3z0zc_23`），class 里没有
  shop 字样，前面所有候选都筛掉。补「以店结尾的叶子节点」兜底
  （旗舰店 / 专营店 / 专卖店 / 企业店 / 官方店 / 店），对淘宝、1688 同样成立，放在最后不影响原结果。

### 其他

- **跨境平台匹配放宽**：Shopee 补 `xiapibuy.com` / `shopeehk.com`
  二级域，TikTok Shop 补 `tokopedia.com`；eBay、速卖通主图选择器收紧
  （eBay 的 active 图节点、速卖通的哈希类名），减少抓到角标图。

## v1.27.0 — 2026-12-05

### 新增

- **xlsx 导出**（`source/core/xlsx.js`）：自写 OOXML，复用 `zip.js` 打包，
  不引入 SheetJS。列表页和数据面板都能导。
  - 列表面板加「导出 xlsx」按钮，与 CSV 共用勾选数据
  - 数据面板加「全部导出 xlsx」，多表时导出行数最多的那张
  - 中文用 inlineStr 直写，特殊字符转义，列宽按字符估算
  - 实测：1688 搜索页 58 条 → 54 KB xlsx，59 行（表头+58），zip 完整，中文/价格正确
- **订单页商品提取**：`trade.taobao.com/trade/itemlist`、`order.1688.com/order/`
  改走 list 模式，复用「链接反推卡片」扫描器。此前这两页落到数据面板，
  订单列表是 div 卡片不是 `<table>`，结果永远是 0 张表。面板标题改为「订单商品」。

### UI 重做（unslop 九轮 pass）

按 heydamir/unslop 的方法审计后重做，方向：
- Product：电商素材采集器，给需要批量下载商品图的中小卖家
- Character：克制、精确、工具感
- World：工作台 / 仪器面板——像 PhotoShop 的右侧面板
- Moments：只有商品缩略图与关键计数允许色彩
- Signature：section 标题左侧 2px 短竖线（仪器刻度）

改动（覆盖层 CSS，追加在 `style.css` 末尾，不动原有 class 与结构）：
- 去掉全部蓝色 hue 渐变（顶栏 / 折叠条 / 主按钮 / section 标题）与彩色阴影
- 一条中性 ramp（石墨灰），三个文字角色，一个 accent 只用在关键数字与选中态
- `.tool-tag` 蓝色胶囊改中性浅灰方角；`.tab.on` 蓝色改白底+发丝描边
- 4px grid 间距；Noto Sans SC / PingFang SC，行高 1.6，tabular-nums
- 去掉循环与弹性动画，只保留 160ms 解释性过渡

实测：顶栏 `linear-gradient(90deg,#0551fd,#3b82f6)` → `rgb(26,29,33)` 纯色无渐变；
字体切到 Noto Sans SC，行高 19.2px。

### 回归

淘宝 1/0/8/23、京东 6/1/6/19、1688 19/2/5/23、小红书 6/0/0/20、
17货源 6/1/0/25 —— 全部未受影响。

### 未验证

订单页需要登录态，本机没测。

---

## v1.26.0 — 2026-12-05

### 新增：同款货源按钮的跳转参数 + 4 个接口采集器

上一版做完了选择器规则与数据模型，这一版补齐剩下两块：

#### 1. 按钮跳转参数与三种跳转类型（similar.js）

按钮组件 `SimilarGoodsActionBtn` 的 `pageUrlMap`：

```
小天分销 → ufuwu.1688.com/page/fuwu_work_isv_container.htm?appkey=5190416&
小天铺货 → puhuo.huitun.com/goods_restock?
小天erp  → xterp.huitun.com/product/stock/gather?tab=3&
```

`handleLink()` 拼的是 `itemUrls=<encodeURIComponent(img)>`，有 platform 时再拼
`&platform=<值>`。之前写的 `imgUrl=` 是错的，现已改成 `buildJumpUrl()` 统一拼接。
各平台 jumpType：Allegro / TikTok / 飞瓜 / 美客多为 `小天erp`，
蝉妈妈为 `小天铺货`，飞瓜按钮另传 `platform: "dd"`。

同时实现 `handleClick` 的 stopPropagation + preventDefault、全局关闭事件
`dts-similar-goods-close`。

**尚未实现的**：`小天erp` 点开后还有一个「以图搜款」弹层
（`Ali1688SourceModal`，含 1688 图搜 / 词搜 / 同款图搜），它依赖一个独立的图搜后端
`tzsapi.diantoushi.com`。我们没有这个服务，直接打开 ERP 页面并带上 itemUrls。

弹层（`hover` 500ms + `SimilarGoodsPopover`）由 `isSimilarGoodsMode`
（btnText === "同款货源"）控制，只有按钮文案为「同款货源」时才启用；我们挂的按钮是
「发布同款」，本来也不会触发——这块不算缺失。

#### 2. 4 个采集器接口（collectors.js）

4 个采集器的接口与鉴权：

| 平台 | 接口 | 鉴权 / 参数 |
| --- | --- | --- |
| 59ds | `POST api.59ds.com/api/ware/info/` | `Admin-Token` cookie，body `{id, sort:"up"}` |
| 找家纺 | `api.zhaojiafang.com/v1/goods/goodsdetailnew/<id>` | `zjf_token` + MD5 签名（固定盐 `H5SIGNKEYZJFk3029ydhsuwei192bmch`），附 `/api/goods_detail/get_spec` |
| 苏宁 | `icps.suning.com/.../getAllPriceFourPage/<part>_<vendor>_<city>_<street>_1_pc_showSaleStatus.vhtm` | JSONP callback `showSaleStatus`，config 从页面内嵌取 |
| 当当 | `product.dangdang.com/index.php?r=callback/product-info|detail` | JSONP，`prodSpuInfo` / `prodSkuInfo` 从页面内嵌取 |

59ds 还实现了颜色 × 尺码的**笛卡尔组合**。
MD5 用纯 JS 实现，已用标准向量验证通过（`""`/`abc`/`hello` 全对）。

接口不可用时（未登录 / WAF）自动退回纯 DOM，不会让面板变空。

### 实测

- `buildJumpUrl()` 四种输出全部符合预期格式
- MD5 三个标准向量全对
- 回归全过：淘宝 1/0/8/23、京东 6/1/6/19、1688 19/2/5/23、
  小红书 6/0/0/20、17货源 6/1/0/25
- 59ds 首页可打开但未登录无 `Admin-Token`，接口返回 401（预期）
- 找家纺页面被雷池 WAF 拦（「客户端异常」），无 `zjf_token`（环境问题）

### 已知缺口

ERP「以图搜款」弹层依赖一个独立后端，纯前端扩展做不到。
除此之外，规则表、按钮逻辑、数据模型、4 个采集器接口都已实现。

---

## v1.25.0 — 2026-12-05

### 新增：同款货源按钮规则、统一商品模型、老模板接口采集

上一版只做了选择器，这一版把另外两套也实现了：

#### 1. 21 组 selectorGroups → 同款货源按钮（`source/adapters/similar.js`）

规则按平台分组：Allegro（home/list/detail）、蝉妈妈（goodsLibrary /
douyinSaleRank）、TikTok Shop 达人后台（productTable / shopProductTable /
dashboardProduct / ads）、飞瓜（commonList）、美客多（home/list/detail），
另有通用兜底表。共 6 张平台表 / 13 组 items 规则 / 2 个 detail 规则。

挂载引擎的几层抽象：
- `firstOf` / `allOf`：多选择器取首 / 去重 querySelectorAll
- `imgUrl`：srcset 取第一个候选
- 去重靠 `.dts_jxlm_simi_wrap`（老站点另有 `mountedAttr`）
- `useContainerParent` / `useCardFallback` / `raiseContainerLayer` / `mountSelf` / `mountStyle` 全部实现
- MutationObserver 补挂异步渲染（防抖 400ms）

按钮跳 `puhuo.huitun.com/goods_restock?imgUrl=…`。

#### 2. 统一商品模型（`source/adapters/model.js`）

模型层 6 个纯函数：
- `finalizeProduct`（校验 + min/max price）
- `normalizeSku`（skuId/price/stock/imageUrl/specs）
- `normalizeAttributes`（同名合并 values、品牌补进属性）
- `categoryPath`（显式 → 「类型」属性 → categories 拼接）
- `categoryId`
- `stripUndefined`（递归去 undefined）

输出结构：`{productId, productUrl, title, sellerName, categoryId,
categoryNamePath, attributes, skus, mainImages, detailImages, min_price, max_price,
sale_region}`。`_generic.js` 新增 `cfg.toModel` / `cfg.collectApi` 两个钩子，
只有 domestic 适配器会触发，其它平台返回 `product: undefined`。

#### 3. 老模板接口采集

`collectLegacy17()` 实现 `#data-show[data-product_id]` →
`/default/product/show_info` + `/default/product/get_description` 的完整链路：
cookie 用后台 `GetCookie` 取 `user_user_id` / `user_hash`（HttpOnly 也能拿到），
请求走后台 `FetchRequest`（带登录态），`ph` 取 `data-hash`。
新版 17zwd 已移除 `#data-show`（实测：页面 49 万字符里无 data-show / data-product_id），
所以自动退回 DOM 兜底——不是漏做，是站点改版了。

### 实测

统一模型单元测试（`node` 直接跑纯函数）：
同名属性合并、品牌补进属性、SKU 带 specs、`¥12.50`/`¥18.00` 解析、
min/max price、去 undefined —— 全部符合模型定义。

按钮规则结构校验：6 张表 / 13 组 items / 2 个 detail / observer 挂载。
真机上没有可访问的 Allegro / 美客多 / 蝉妈妈 / TikTok 后台，这部分只做了结构校验。

回归全过：
淘宝 1/0/8/23、京东 6/1/6/19、1688 19/2/5/23、小红书 6/0/0/20、
17货源 6/1/0/25、1688 列表页 58 个商品。

### 未验证

Allegro / 蝉妈妈 / TikTok 后台 / 飞瓜 / 美客多本机均打不开或需登录，
按钮规则未真机调过。

---

## v1.24.0 — 2026-12-05

### 新增

- **国内批发 / 垂类电商适配器** (`source/adapters/domestic.js`)：
  逐站核对页面结构后写成配置表，
  覆盖 17货源（17zwd）、聚衣网、新款网、找家纺、苏宁易购、当当网、59货源、童商网、
  唯品会、义乌购、义乌小商品城共 11 个站点（9 条配置 / 8 条路由规则），
  之前这些站点会掉进 intl 兜底或干脆不注入。
- **`skuPairs` 规格参数**：`pairsFromDom()` 支持 `<tr>` 两格、`<dt>/<dd>`、
  `标签：值` 三种形态，统一输出 `pairs: [{name, value}]`（统一成 `attributes`）。
- **`fields` / `fieldByLabel()`**：图标标签式字段解析，
  适配 React 模板的 `<i>发货</i><div>潮汕代发最低¥2.8起发全国</div>`，
  填进面板的「发货地 / 货号 / 规格」行。
- **`cleanPrice()`**：统一价格清洗。价格容器的 textContent 常带标签与销量，
  如 17货源「批发¥7.80~9.20」、1688「¥ 0 .83」、淘宝「¥ 36 1000+人付款」，
  只保留货币符号后的金额（含区间），拼回被空白拆开的小数。

### 实测结果（2026-12-05）

| 页面 | 结果 |
| --- | --- |
| 17货源 `cs.17zwd.com/item/<ID>` | 6 主图 / 1 视频 / 25 详情图 / 标题 / 店铺 / ID / 发货地 / 价格 ¥7.80~9.20 |
| 淘宝详情 | 1 / 0 / 8 / 23（未受影响） |
| 京东详情 | 6 / 1 / 6 / 19（未受影响） |
| 1688 详情 | 19 / 2 / 5 / 23（未受影响） |
| 小红书详情 | 6 / 0 / 0 / 20（未受影响） |
| 1688 列表页 | 56 个商品（未受影响） |

### 通用模块的拆解结论（跨境 / 国内）

`other_platform_detail` 一个模块 5700KB，看起来是「一个通用引擎 + 255 个站点选择器」，
实际拆开是两套东西：

1. **“发布同款 / 找同款货源”按钮挂载**：21 组 `selectorGroups`，
   只决定按钮插在卡片哪个位置（`.poly-card`、`.ui-search-layout__item`、`[data-role='offer-tile']` 等），
   **不负责抓商品字段**。
2. **商品采集器**：8 个 `Object(xxx.b)({sourcePlatform, collectProduct})` 工厂调用，
   每个平台一个 async 函数，统一输出
   `product{product_id, name, mainImages, detailImages, attributes, categoryNamePath, sellerName}` + `skus[]`。

所以它的“通用”是**统一数据模型 + 逐平台采集器**，不是一套选择器通吃。
17zwd 系（新款网 / 聚衣网 / 找家纺）共用 `#data-show[data-product_id]` 模板 +
`/default/product/show_info`、`/default/product/get_description` 两个接口（需 cookie 里的 uid/uh）；
59ds、zhaojiafang 走各自 REST 接口；苏宁、当当、童商网、5tsw 才是纯 DOM 选择器。
我们选择纯 DOM 路线，不接这些接口——换来的好处是不需要登录态。

### 未验证

- 苏宁易购：商品页强制跳转登录
- 当当网：滑动验证页
- 找家纺：雷池 WAF「客户端异常」
- 其余国内批发站（唯品会 / 义乌购 / 义乌小商品城 / 59货源 / 童商网）无有效商品链接可测

---

## v1.23.0 — 2026-12-05

### 新增

- **商品列表面板**：搜索页 / 店铺页 / 类目页的商品卡片采集
  - 新增 `source/adapters/list.js`：不写死选择器，改用「链接反推卡片」——
    从每个商品详情链接往上走，找到「内部只含这一个商品链接」的最大容器
  - 新增 `source/ui/listpanel.js`：勾选、导出 CSV、打包下载主图
  - 新增 `mode: 'list'` 路由（4 条规则，排在注册表最前面，
    避免被 ali_detail / jd_detail / tb_detail 的搜索页 host 抢走）

### 实测结果（2026-12-05）

| 页面 | 商品数 | 字段 |
| --- | --- | --- |
| 1688 搜索页 `s.1688.com` | 57 | 价格 0.83 / 销量 10万+ / 店铺「惠州市兴创源科技有限公司」/ ID / 主图（原图） |
| 淘宝搜索页 `s.taobao.com/search` | 29~32 | 价格 36 / 12.1 / 16.93 / 销量 / 店铺 / ID / 主图 |

导出的 CSV 实测 57 行，BOM + 双引号转义正常，可直接用 Excel 打开。

### 实现要点

价格这块两家排法完全不同，都踩过：

- **1688** 把价格拆成三段 `¥` / `0` / `.83`（priceSign + priceMain + priceSub），
  取子元素会得到 `0` 或 `83`
- **淘宝** 的价格容器里混着销量：`¥` / `36` / `1000+人付款`，
  对整段文本跑正则会得到 `361000`

统一解法：按行切分，找到 `¥` 所在行，把它后面**连续的纯数字行**拼起来，遇到非数字就停。
淘宝另有 `priceInt` / `priceFloat` 两个 span，需要单独拼回小数。

店铺名同理：1688 的卡片里同时有「整行（含回头率70%）」和「纯店铺名」两个元素，
按长度取最短、并过滤含 `%` 和「9年老店」这类标签的。

### 未验证

- **京东搜索页 / 店铺页**：本机自动化环境下页面不渲染商品（`#J_goodsList` 不存在，
  全页 `item.jd.com` 只出现 1 次），代码已写但没能真机验证
- 淘宝店铺页 `search.htm` 需登录态，未测

---

## v1.22.0 — 2026-12-05

### 新增

- **小红书素材采集真机跑通**。此前 `xhs.js` 是 76 行语义选择器盲写，从未验证；
  现改为「商城接口优先、页面内嵌数据次之、DOM 兜底」三层
- 新增主世界桥 `source/page/xhs.js`：借页面的 `window._webmsxyw(path)` 生成
  `X-t` / `X-s` 签名，在页面内完成跨域请求，content script 只传路径

### 实测结果

| 商品 | 主图 | 详情图 | SKU 数 | 其他 |
| --- | --- | --- | --- | --- |
| WW.复古轻奢长链项链 | 6 | 20 | 1 | 店铺「Whimsy-Whamsy的店」、已售 879 |
| 知音漫客 704 期礼盒 | 8 | 35 | 3 | 已售 102 |

接口为 `mall.xiaohongshu.com/api/store/jpd/edith/detail/h5/toc`，
实测**不要求登录**，只校验签名（假 ID 返回 `602 item not found`）。

### 说明

- `data.template` 是区块树（51 个 block，无数据），商品数据在 `data.template_data[0]`；
  `data.common_data` 是 JSON 字符串，需二次 parse 才能取到 `statisticInfo.skuNum`
- SKU 图为 0 属正常：小红书 `skuList` 恒为空数组，`variants[].imageUrl` 也是空串，
  规格图本身不提供
- 小红书商品页不展示评价区，评价采集暂不支持；点击「评价」会提示当前支持的平台

### 修复

- 评价不支持的提示文案从「只有淘宝/天猫、京东」更新为四平台

---

## v1.21.0 — 2026-12-04

### 新增

- **评价采集扩展到 4 个平台**：淘宝/天猫、京东、1688、拼多多（H5 与批发站）
- **跨境配置化适配器**（`source/adapters/intl.js`）：13 个平台共用一套引擎
- **平台注册表**（`source/adapters/registry.js`）：41 条路由规则，覆盖 270 个 host 片段
- **Temu 真机适配**：主图/详情图/店铺/已售可采集（评价未接）
- **通用页面数据桥**（`source/page/probe.js`）：按路径读取页面主世界的任意全局变量

### 改进

- 京东详情图改走 `api.m.jd.com/description/channel`，19 张（原滚屏方式 17 张）
- 拼多多批发站复用 H5 评价接口，跨域请求交由 background 完成
- 无星级平台（拼多多）的评价分析显示 `—` 而非 `0%`，避免误读
- popup 重做：状态优先、入口收敛，高度由 900+ 降至约 400px
- 评价表格：用户名单行省略、评价类型列加宽、列名改为「用户名」

### 修复

- 修复 `jdSign` 传参多包一层导致签名 body 为空、京东详情图恒为 0 的问题
- 修复评价采集在接口不返回总数时，首屏即判定「已全部加载」的问题
- 修复 `resolveTab` 候选域名缺少 `yangkeduo.com`，导致拼多多评价无法发起请求
- 修复 `withUnit` 把「已售 367件」拼成「367件人」的问题

### 移除

- 移除全部 `window.scrollTo` 调用（`jd.js` / `taobao.js` / `intl.js`）
  采集不再滚动宿主页面；缺失数据改由接口补齐
- 移除死文件 `source/ui/rates.js`

### 源码整理

- 清理 10 处未使用 import，合并 2 处重复 import
- `style-bsu.css` 重命名为 `style-buyershow.css`
- 补充架构文档与文件级职责说明

---

## v1.20.1 — 2026-12-04

### 修复

- 修复京东详情图恒为 0 的问题：`jdSign` 向页面桥传参时多包了一层 `{ payload }`，
  导致桥取到的 `body` 为空、签名始终失败。改为直接传递 payload
- 京东签名桥增加 PSign 就绪等待与 6 次重试；调用超时从 14s 调整为 30s
- 修复后京东详情图 19 张，此前依赖滚屏触发懒加载仅 17 张

---

## v1.20.0 — 2026-12-04

### 移除

- 移除 `jd.js`、`taobao.js`、`intl.js` 中全部 `window.scrollTo` 调用。
  扩展不再滚动宿主页面，缺失数据改由平台接口补齐

### 说明

此前为触发图片懒加载，采集时会滚动页面至底部再返回，造成页面自行滑动并停留在推荐位。
淘宝详情图改由 mtop descV8 接口获取（23 张，不受影响）；京东改由接口获取（见 v1.20.1）。

---

## v1.19.0 — 2026-12-03 · 注册表与双面板

上一版是「5 个平台 + 一个素材面板」。这一版把 43 个常见模块全部纳入路由，
并按「有没有素材可抓」分成两种面板。

### 1. 平台注册表（`source/adapters/registry.js`）

路由不再是 `content_scripts.js` 里手写的几个正则，而是一张**由模块清单生成的表**：

```
gen-registry.js（离线生成脚本）
  读模块清单的 43 个 host 规则
  → 归一化成 41 条注册项 / 270 条 host 规则
  → 输出 source/adapters/registry.js
```

每条注册项 = `{ name, mode, adapter, hosts[] }`，匹配方式是 **URL 子串命中**。
顺序有意义——detail 类排在 data 类前面，先命中先用。

为什么用子串而不是 hostname：很多规则带路径（`//sycm.taobao.com/portal`、
`//www.douyin.com/goods/`），只比 hostname 会漏。

### 2. 两种面板

| 模式 | 用在 | 面板做什么 |
| --- | --- | --- |
| `detail` | 20 条商品详情规则 | 素材面板：主图 / 主图视频 / SKU 图 / 详情图 + 商品信息 + 评价分析 |
| `data` | 21 条商家后台规则 | **数据页面板**：扫描当前页所有 `<table>`，单表复制 / 单表导出 CSV / 全部合并导出 |
| `off` | 抖音视频页、已下线的 amazon / tk_affiliate | 不注入 |

数据页面板是为商家后台单独做的（`source/ui/datapanel.js`）：

- 识别 `<table>` 与 `[role=table]`，自动处理 `colspan` 补齐、去空行、去重复表
- 复制成 TSV（直接粘进 Excel）/ 导出 CSV（带 BOM，中文不乱码）
- 后台页面多为异步渲染，所以挂了个 MutationObserver，表格出现后自动补扫
- 任意页面加 `?sp_data=1` 也能强制开出来

**detail 页不是详情页时自动降级成数据页**——比如淘宝搜索页、京东列表页，
原本会挂一个空面板，现在直接变成「抓这一页的商品表格」，反而更有用。

### 3. 京东接口化（`source/page/jd.js`）

京东的 h5st 签名是**页面内借京东自己的 `PSign` 算的**，不是走服务端：

```js
window.PSign.sign({appid, functionId, body, t}).then(r => r.h5st)
```

所以我们加了一个主世界桥 `source/page/jd.js`，和淘宝那个 mtop 桥同一套 postMessage 协议：

```
content script --postMessage(jdSign)--> 主世界 window.PSign.sign()
content script <--postMessage(h5st)-----
```

拿到 h5st 后，请求走 background 的 `FetchRequest`（带 referer + cookie，绕 CORS）。
用到的接口：

| 接口 | 拿什么 |
| --- | --- |
| `api.m.jd.com/description/channel` | 详情图（不用再点「商品详情」tab） |
| `api.m.jd.com/ware/image/getPlayUrl` | 主图视频 |
| `api.m.jd.com/ware/comment/getCommentList` | 评价（比 `club.jd.com` 更全） |

接口失败一律静默退回 DOM，所以「接口没通」不会导致面板空白，只是回到老行为。

### 4. 拼多多接口化（`source/adapters/pdd.js`）

| 站点 | 接口 |
| --- | --- |
| `pifa.pinduoduo.com` | `POST /pifa/goods/queryGoodsDetail`、`/pifa/goods/queryGoodsPropertyInfo`（只有 2 个） |
| `mobile.yangkeduo.com` | `GET /proxy/api/api/caterham/query/goods_detail_with_tags` |

返回结构没有公开文档，所以用「深搜图床 + 深搜字段名」的方式取：把所有 `pddpic/yangkeduo`
图床地址捞出来，再按 `gallery` / `topGallery` 分组切主图与详情图。取不到就退回原来的选择器。

### 5. 拼多多评价（`source/core/rate.js` → `fetchPddRates`）

商品详情接口已经加密化了（混淆路径 + 加密 body，要 `anti_content`），但**评价接口没有**，
可以直接打：

```
GET https://mobile.yangkeduo.com/proxy/api/reviews/{goodsId}/list?page=N
```

真机摸出来的约束（都写进代码注释了）：

| 约束 | 说明 |
| --- | --- |
| 分页参数只在 query | body 里传 `page` / `pageSize` 一律无效，只有 `?page=N` 生效 |
| 每页固定 10 条 | `pageSize` 改不动，50 条要翻 5 个底层页再拼 |
| 50 页封顶 | 第 50 页还有数据，第 51 页返回空 → 单商品最多 500 条 |
| 不需要 anti-content | 与商品详情接口不同，带 cookie 直接 GET 即可 |
| 是全量评价 | 400 条连翻无重复，含大量「默认好评」短评 |
| **不给星级** | `stars` 恒为 0，所以评价类型只能是「未标注」，好评率算不出来 |

因为不给星级，评价分析页里好/中/差三个卡片会显示 `—` 而不是 `0%`——
显示 0% 会让人误读成「全是差评」。

**批发站（`pifa.pinduoduo.com`）怎么取评价**：它自己的 `/pifa/goods/queryGoodsReviewList`
和商品详情接口一样要 `anti_content`，一律回 `40001`。但 pifa 与 H5 站共用同一套 `goodsId`，
所以统一打 H5 的评价接口——content script 直连跨域会被拦成 `403`，
改走 background（`<all_urls>` 权限，不受 CORS 限制），带 cookie 请求即得 200。

### 6. Temu 的真机适配（`source/adapters/intl.js` → `temuGroupInto`）

Temu 是跨境里第一个真机跑通的（2026-12，过了人机验证后实测）。它的坑很典型：

| 坑 | 表现 | 解法 |
| --- | --- | --- |
| class 全是哈希 | `_18lG-4NT` / `_22_BWn2A`，语义选择器全失效 | 不认 class，改用属性 + 结构 |
| 图片真懒加载 | 不滚动就 `naturalWidth=1`、`top=0`，主图和详情图分不出 | **不滚动页面**，只用当前 DOM 状态分组；用户滚过的部分位置生效，没滚过的按 DOM 顺序切 |
| 真实地址在 `data-src` | `src` 是 base64 占位 gif | 读 `data-src`，图床 `img.kwcdn.com` / `commimg.kwcdn.com` |
| 广告图混入 | `/upload_aimg/rec/`、`/upload_commimg/frontpage/` 不是商品图 | 只留 `/product/fancy/` 路径 |
| 字段也是哈希 | 「已售 367件」「107条评价」抓不到 | 正文正则兜底，取不到就留 `—`，不编假值 |
| **中英文混排** | 同一 URL 有时中文有时英文（`lang="en"`），只写中文正则会让字段全变 `—` | 每个字段都备中英两套正则：`已售/Sold`、`条评价/reviews`、`品牌/Brand` |

分组规则：`top < 900` 算主图、其余算详情图；位置判断失效时退回按 DOM 顺序切一刀
（Temu 的 DOM 顺序是主图在前、详情图在后）。

**这里踩过一个坑**：最初为了让懒加载的图全部出来，采集时会「滚到页面底部再滚回来」。
结果用户看到的是页面自己一直往下滑，还撞上推荐位的「售罄」商品。现在**绝对不滚用户的页面**——
代价是没滚到过的详情图不会渲染，所以详情图数量取决于用户自己滚到了哪里。

实测结果：标题 / 店铺（巧姨）/ 已售（367件）/ 9~10 张主图 / 10~22 张详情图，缩略图正常显示。
`SKU图` 为 0 是正常的——这个商品的型号是纯文字（M/L/10件），没有图。

---

### 7. Temu 模块实现对照

翻了它的 `temu_detail` 模块，核心就一句：

```js
getRawData() { return window.rawData?.store || {}; }
const e = t.goods || {};
const n = (e.gallery || e.bannerList || []).map(...)   // 主图
```

**它读的是 `window.rawData.store`**，不是 DOM 选择器。这个思路对，我们照做了
（`temuRawGoods()` 走 probe 桥取主世界数据，rawData 优先、DOM 兜底）。

但它的 DOM 部分没有参考价值，两个原因：

1. **它的选择器已经失效**。它写的是 `#leftContent img` / `#rightContent img`，
   我在这台机器的 Temu 商品页上实测：`#leftContent` 和 `#rightContent` 都是 **0 个元素**。
   Temu 改版了，它自己也跑不通。
2. **rawData 是 mobx 状态容器，初始是空的**。实测 `galleryStore` 只有
   `{translationImageMap:{}, isTranslate:false}`、`reviewStore.renderReviewInfo` 也是 `{}`。
   数据要等页面自己加载才填进去，所以它只能当「优先源」，拿不到还得靠 DOM。

结论：Temu 上两条路都得留着——rawData 初始为空、DOM 选择器又随改版失效，
位置/顺序分组反而更稳。

---

### 8. 跨境与其他 12 个平台（`source/adapters/intl.js`）
这些平台都没有可用的自有数据接口，全靠 DOM，所以用一张配置表生成适配器：

Temu / eBay / Shopee / Lazada / Ozon / 速卖通 / 阿里巴巴国际站 / TikTok Shop /
纺织宝 / 3e3e / 微商赢 / 慧聪 / 其他杂项兜底。

每个平台只写「标题 / 店铺 / 价格 / 主图 / SKU 图 / 详情图 选择器 + 图床正则 + ID 提取」，
13 个平台一共一个文件。小红书单独一个（`xhs.js`），因为它把数据塞在 `__INITIAL_STATE__` 里。

### 9. 覆盖总表

| 类别 | 数量 | 说明 |
| --- | --- | --- |
| 素材面板平台 | 12 | 淘宝/天猫、京东（含大药房/京东健康/国际站）、1688、抖音、拼多多、小红书、Temu、eBay、Shopee、Lazada、速卖通、Ozon |
| 数据页面板 | 21 条规则 | 抖店、拼多多商家、生意参谋、电商罗盘、千牛、京麦、1688工作台、万相台、千川、百应、灰豚… |
| 不注入 | 3 | 抖音视频页、`amazon_detail`、`tk_affiliate`（后两个在现网也已下线） |

### 10. 验证（真机）

用独立的 Chrome profile（`F:\program\webcut\.chrome-profile`，端口 9446）登录后实测：

| 平台 | 结果 |
| --- | --- |
| 淘宝/天猫 `1068511548637` | ✅ 主图 1 / SKU 图 8 / **详情图 23**（mtop 接口）/ SKU 数 64 / 评价 100+ / 收藏 456 |
| 京东 `100254674410` | ✅ 主图 6 / 视频 1 / SKU 6 / 详情 17，标题、店铺、已售 1万+、销售额约 348 万全部正确 |
| 拼多多批发 `gid=142350855` | ✅ 主图 8 / SKU 图 10 / 详情 9 / 店铺「腾鑫劳保用品经营部」/ 已售 83.3万+ |
| 拼多多 H5 `goods_id=142350855` | ✅ 标题、**详情图 10**、SKU 数 20（内嵌数据）；主图只能拿到 2 张 |
| 抖音 haohuo | ❌ 实测不可用：网页端强制扫码跳 APP（详见「抖音为什么做不了」） |

真机联调暴露并修掉的三个问题：

1. **`makeAdapter` 没有暴露 `idFromUrl`** —— pdd 适配器调用它直接抛 `TypeError`，
   面板永远停在「正在解析当前页面…」。已在 `_generic.js` 补上。
2. **拼多多批发站选择器全错** —— 主图的 class 挂在 `<img>` 自己身上（`img.goods-img`，
   不是 `[class*="goods-img"] img`）；详情图在 `.detailContent` 的 `img.goodsIntroImg`；
   店铺名在 `a.goods-link`；销量文案「已售83.3万+件」要剥前后缀。
3. **拼多多 H5 的 class 全是哈希值**（`txzZKbJX` 这种），DOM 选择器根本不可用。

### 11. 拼多多两条路的实测结论

- **批发站（pifa）**：接口 `POST /pifa/goods/queryGoodsDetail` 返回 `{"error_code":40001}`，
  需要 `anti_content` 风控参数，页面也没有暴露生成器 → **只能走 DOM**（现在 DOM 已经够用）。
- **H5 站**：旧的 `caterham/query/goods_detail_with_tags` 接口**已经失效**（返回 `{}`）。
  现网改成混淆路径 + 加密 body（`/proxy/api/rghnw/qdqf/brgw`，body 是 `{"d":"eJNmRId4…"}`），
  实现代价太大。改走**页面内嵌数据** `window.rawData.store.initDataObj`：
  `goods.detailGallery` 给 10 张详情图、`goods.skus` 给规格数、`goods.goodsName` 给标题。
  主图 SSR 只给 1 张，其余在加密接口里，所以 H5 的主图只能拿到 2 张。

### 12. 通用页面数据桥 `source/page/probe.js`

很多平台把数据挂在 `window` 全局上，隔离世界的 content script 看不到。加了一个按路径取值的桥：

```
content script --{type:'probe', path:'rawData.store.initDataObj'}--> 主世界
                <--{ok, data}------------------------------------------
```

坑：不能直接 `JSON.stringify`——拼多多的 mobx store 里有「长得像 Date 但不是 Date」的对象，
stringify 内部调它的 `toJSON` → `toISOString` 会抛错。所以桥里先手工深拷贝成纯数据
（只留 string/number/boolean/数组/纯对象，Date 转字符串，函数和 DOM 丢掉），再序列化。

这个桥是通用的：以后接小红书 `__INITIAL_STATE__`、或任何平台的内嵌数据都直接用它。

### 13. 京东接口化的实际收益

签名确实通了：`window.PSign` 存在，桥返回真实 `h5st`，`description/channel` **HTTP 200**，
响应 `content` 里有 7 个 `imgzone` 图床地址。

**但这个商品的 DOM 本身就有 17 张详情图，接口只给 7 张。** 合并逻辑是取多的，所以保留 DOM 的 17 张
——接口在这类商品上没有带来提升。它只在「详情区不渲染、必须点 tab 才出图」的商品上才有价值。
上一版说的「京东接口化收益最大」是过度乐观，这里更正。

---

## v1.18.0 — 2026-12-02 · 平台覆盖修复与快捷访问重做

### 1. 「只有淘宝能用」的真正原因：打包漏了一个文件

`source/adapters/_generic.js` 是京东 / 1688 / 抖音 / 拼多多四个适配器的共同基座，四个文件都是

```js
import { makeAdapter } from './_generic.js';
```

而 1.15~1.17 的安装包里**没有这个文件**（打包时被当成 `_` 开头的私有文件过滤掉了）。于是：

```
进京东商品页 → 动态 import('source/adapters/jd.js')
             → jd.js 再 import './_generic.js' → 404
             → boot() 抛异常 → 被 catch 吞掉，只 console.warn
             → 用户看到的就是「面板没出来」，也就是「只有淘宝能用」
```

淘宝能活下来，只是因为它没走 `_generic`（taobao.js 自带一套解析）。

修法：把 `_generic.js` 补回包内，并**把静默失败改成看得见的提示**——适配器加载失败或面板挂载失败时，页面左下角弹一条可点掉的深色提示，写明是哪个平台、失败在哪一步，不再只往 console 里丢一行。

> 打包校验（可复现）：
> ```bash
> node -e "…遍历所有 js，检查每个相对 import 目标是否存在…"   # 修复前 4 处 MISSING，修复后 0
> ```
> 另外用 DOM 桩在 Node 里逐个 `import()` 五个适配器并调用 `extract()`，五个都能正常返回对象。

### 2. 路由判定放宽（能挂的页面更多，不该挂的仍不挂）

| 平台 | 之前漏掉 / 误判 | 现在 |
| --- | --- | --- |
| 淘宝 | 只认 `detail.tmall` 开头 + `item.taobao` | 补 `item.m.` / `h5.m.` / `world.` / `chaoshi.detail` / `detail.m.tmall` |
| 京东 | 不认 `item.jd.hk` | 认 `item.jd.com`、`item.jd.hk`、`item.m.jd.*` |
| 1688 | — | 补 `detail.m.1688.com` |
| 抖音 | `www.douyin.com/video/…` 也会注入（页面上没有商品数据，面板是空的） | 只认 `haohuo.` 与 `/goods/`、`/product/`、`/shop/`、`?goods_id=`；抖店后台（`fxg` / `buyin`）不注入 |
| 拼多多 | `yangkeduo.com` 规则没锚定 | 锚定为 `(^|\.)yangkeduo\.com$`，并补 `pifa` 批发详情 |

详情页判定改成每个平台一个独立函数（`DETAIL[hit.key]()`），用 21 条真实 URL 跑过用例：
淘宝/天猫/天猫超市/天猫国际、京东/京东国际、1688 PC+移动、抖音精选+商城详情、拼多多 H5+批发 判定为「可采集」；
淘宝首页/搜索页、京东首页、抖音视频页、抖店后台、拼多多商家后台、生意参谋、灰豚 判定为「不注入」，全部符合预期。

### 3. 快捷访问：抖店的链接根本指错了地方

点 popup 里的「抖店」原来打开的是 `https://fxg.jinritemai.com`。实测这个根域返回的是**抖店官网（商家入驻介绍页）**——

```
<title>抖店官网 - 抖音小店，抖音电商官方商家入驻平台登录入口</title>
静态资源: .../ecom/fe-merchant-settle-pc/...   ← 入驻落地页那套
```

真正的商家工作台是 `https://fxg.jinritemai.com/ffa/mshop/homepage/index`（React 应用壳 + argus CSP）。这就是「点了没效果」的直接原因。

现在入口分成两组，URL 全部改成**真正的工作台路由**，不再是官网首页：

| 组 | 入口 |
| --- | --- |
| 买家端（进商品页即可采集） | 淘宝、天猫、京东、1688、抖音、拼多多 |
| 商家端（仅跳转，不采集） | 抖店 `/ffa/mshop/homepage/index`、拼多多商家 `/home/`、生意参谋 `/portal/home.htm`、电商罗盘 `/shop`、千牛 `/home.htm`、京麦 `shop.jd.com`、1688 工作台 `work.1688.com`、拼多多推广 `yingxiao.pinduoduo.com`、灰豚数据 |

商家端卡片文字刻意做成灰色，组标题挂「仅跳转」标签，避免和可采集入口混淆。

### 4. popup 顶部直接回答「什么情况下能用」

新增一块**支持矩阵**，把每个平台可用的详情页 URL 形态直接列出来，并写明：

- 需要已登录、且打开的是商品详情页；列表页 / 搜索页 / 首页不会注入
- 商家后台只做跳转不采集

当前页状态也不再是简单的「支持 / 不支持」两种，而是四种：

| 状态 | 文案 |
| --- | --- |
| 绿 | 已识别 京东 商品详情页，右侧面板已就绪 |
| 黄 | 已识别 京东 商品详情页，面板正在加载；若一直没出现，刷新一次页面 |
| 黄 | 当前在 京东 站内，但不是商品详情页 —— 打开具体商品后才会出现面板 |
| 灰 | 商家后台页面：插件不做采集（这里没有商品详情素材），上方入口仅用于跳转 |

状态优先通过 `chrome.tabs.sendMessage({action:'DTS_PING'})` 问页面里的 content script（能区分「是详情页」和「面板真的挂上了」），拿不到回包再退回按 hostname 判断。`DTS_PING` 的返回里因此新增了 `label` / `mounted` / `detail` 三个字段。

### 5. 模块路由表对照

模块清单（`worker_*_sanity.json`）一共 **44 个模块**，每个模块用 `host[]` 子串匹配决定在哪些页面注入。对照之后能看清两件事：

**（一）数据类工具的覆盖范围比我们大得多，但它们做的是数据，我们做的是素材**

| 模块 | 覆盖页面 | 我们 |
| --- | --- | --- |
| `tb_detail` | 淘宝/天猫/天猫国际/大药房/飞猪详情，**外加 `s.taobao.com/search` 搜索页** | 详情页 ✅，搜索页 ❌（列表页没有单个商品的素材） |
| `tb_shop` / `tb_trade` / `tb_sycm` / `tb_alimama` / `tb_liveplatform` | 店铺页、卖家中心、千牛、生意参谋、万相台、直播大屏 | ❌ 全部依赖服务端指数还原，本版不做 |
| `jd_detail` | `item.jd.com`、`item.jd.hk`、`i-item`、`ic-item`、`npcitem`、**`item.yiyaojd.com`（大药房）、`item.jkcsjd.com`、`item.jingdonghealth.cn`**、`search.jd.com` | 详情页 ✅（**这次补上了大药房 / 京东健康 / i-item 三个域**），搜索页 ❌ |
| `ali_detail` | `detail.1688.com/offer/` + 1688 搜索页 / 订单页 | 详情页 ✅ |
| `pdd_mobile` / `pdd_pfdetail` | `mobile.pinduoduo.com`、`mobile.yangkeduo.com`、`pifa.pinduoduo.com` | ✅ 完全一致 |
| `pdd_sycm` / `pdd_yingxiao` | 拼多多商家后台、推广后台 | ❌ 商家端不采集 |
| `douyin_detail` / `dy_web` / `dy_trade` / `dy_compass` / `dy_ocean` / `dy_strategy` | 精选商品、抖音网页版/直播、抖店后台、罗盘、千川、策略 | 只做 `haohuo` + `douyin.com/goods` ✅；后台一律 ❌ |
| `xhs_platform` / `amazon_*` / `shopee_*` / `lazada_*` / `ebay_*` / `temu_*` / `ozon_*` / `tiktok_*` / `smt_detail` / `alibaba_detail` | 小红书、亚马逊、Shopee、Lazada、eBay、Temu、Ozon、TikTok、速卖通、国际站 | ❌ 暂不支持 |

**（二）商家后台（抖店 / 拼多多商家 / 生意参谋 / 罗盘）要靠服务端**——指数还原和接口聚合都在云端完成。
我们的插件全部在页面内解析，那些页面没有商品素材可抓，所以只能做跳转。这一点在 popup 里写明了，不让用户误以为是 bug。

顺带确认了一件事：`pdd_mobile` 的 host 就是 `mobile.pinduoduo.com` + `mobile.yangkeduo.com`，和我们原来的判断一致，说明拼多多那条路是对的——之前它不工作纯粹是因为缺 `_generic.js`。

### 6. 本次的验证边界（别当成已经全平台真机跑过）

| 项 | 结论 |
| --- | --- |
| 5 个适配器能否加载并执行 `extract()` | ✅ Node + DOM 桩实测通过 |
| 21 条 URL 的路由 / 详情页判定 | ✅ 跑真实代码通过（现有 27 条用例，含京东大药房 / 京东健康 / i-item） |
| popup 布局与状态分支 | ✅ 无头 Chrome 截图核对 |
| 淘宝/天猫 真机采集 | ✅ 1.14~1.17 期间已实测（未改动） |
| 京东 真机采集 | ⚠️ 历史实测过，本次仅恢复其依赖；本机复测被登录墙拦住（`<title>京东-欢迎登录</title>`） |
| 1688 / 抖音 / 拼多多 真机采集 | ⚠️ 未验证：本机访问详情页均落到登录页。选择器是通用实现，站点改版可能失效——真机上如果某类图抓不到，优先看选择器 |
