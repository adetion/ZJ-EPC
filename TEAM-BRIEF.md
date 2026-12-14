# 中建数智平台 · 团队开发契约（TEAM-BRIEF）

> 本项目是对泛微 e-cology「全程数字化运营平台」演示系统（`https://enterprise.e-cology.com.cn/wui/index.html?#/main?_key=5wywwo`，登录后为「数字化运营平台」）的**全量仿制**，品牌替换为 **中建数智平台**（CSCEC Digital Intelligence Platform）。
> 目标：像素级还原布局 + 完整业务模块 + 可交互的流程/表单/门户/建模/报表引擎，形成可演示的完整系统。

## 0. 必读资料（按顺序）
1. `reference/screenshots/` —— 目标系统真实截图（1700×1050）与页面文本 dump。**每页务必对照截图还原布局、表格列、指标卡、文案结构**。
2. `assets/js/pages/workbench.js` + `portal-market.js` —— 已完成的两个示范页面，**严格模仿其代码风格与布局模式**。
3. `assets/js/core/ui.js` —— UI 组件库（所有页面必须复用）。
4. `assets/js/core/charts.js` —— 图表封装（基于 ECharts 5）。
5. `assets/js/core/db.js` —— 共享业务数据（客户/项目/合同/供应商/流程模板/组织），保持数据口径一致。
6. `assets/js/core/store.js` —— 全局状态与持久化（待办、通知、审批、审计、设置）。

## 1. 环境与运行
- 纯静态前端，**无构建、无外部 CDN、无 npm 依赖**。浏览器原生 ES Module。
- 静态服务器已启动：`http://127.0.0.1:8899`（工作目录即站点根目录）。
- 登录：演示账号 `admin` / `123456`（任意非空账号密码均可）。
- 自查工具：
  ```bash
  cd /Users/adetion/Desktop/adetion/plan
  node tools/shot.js /portal/sales /tmp/sales.png
  ```
  若输出 `ERRORS: none` 且截图正常，即可交付。**必须在真实浏览器中验证自己的每个页面。**
- 不得修改：`index.html`、`assets/js/app.js`、`assets/js/core/*`、`assets/css/theme.css`、`components.css`、`portal.css`。
- 只允许写自己的文件（见各自任务写作用域）。页面专属样式写进已分配给自己的 `assets/css/pages/xxx.css`；若一次任务多页共用同一 CSS 文件，由该任务独占。

## 2. 页面模块契约（每个页面一个 ES Module）
```js
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import * as C from '../core/charts.js';
import { store } from '../core/store.js';
import { navigate } from '../core/router.js';
import { CUSTOMERS, PROJECTS, CONTRACTS, SUPPLIERS, USERS, FLOW_TEMPLATES } from '../core/db.js';

export default {
  // 返回页面 HTML 字符串（挂载在 .content 内）
  render(ctx) { return `<div class="page">...</div>`; },
  // 绑定事件、初始化图表
  mount(ctx) {
    const root = document.querySelector('.my-page');
    root.querySelectorAll('[data-xxx]').forEach(el => el.addEventListener('click', () => { ... }));
    C.render('chartId', C.bar({ ... }));   // data-echart="chartId" 的容器
  },
  manualTabs: true // 可选：若自行处理所有页签切换
};
```
`ctx` 提供：`{ store, path, query, params, navigate(path), toast(msg,type), modal(opts), drawer(opts), confirm(opts), refresh(), openSearch(keyword), openPortalMap() }`。
- `UI.modal({title, body, foot, size:'sm'|''|'lg'|'xl', hero:true, onMount(el, close)})`
- `UI.drawer({title, body, foot, width, onMount(el, close)})`
- `UI.toast('已保存')`、`UI.confirm({text,onOk})`
- 页面级页签可用底部通用绑定：给 tab 容器加 `data-tabs`，子项 `class="tab" data-tab-key="x"`，并导出 `onTab(key, ctx)`；或自行绑定（推荐，更可控）。

## 3. UI 组件 / CSS 速查（全部已实现，直接使用）
```
布局：.page  .grid-main-side(.wide-side)  .grid-2 .grid-3 .grid-4  .stack  .portal-stack
卡片：.card .card-head .card-title .card-extra .card-body(.tight/.flush) .card-foot
     .widget-head-tabs（标题+页签+MORE 同一行）  .more-link  .icon-refresh
页签：.tabs .tab(.active) .tab-count  .segmented .seg-item  .tabs-line
按钮：.btn .btn-primary .btn-danger .btn-ghost .btn-sm .btn-xs .btn-lg .btn-block .btn-link .link-btn
表单：.input .select .textarea .form-item .form-label .form-grid(.cols-3) .filter-bar .search-box .checkbox .switch
表格：.data-table（thead 灰底） .lite-table（无边框） .table-wrap .table-footer .pager .cell-money .cell-center
     UI.table({columns,rows,rowKey,emptyText})  UI.pager(total,page,size)
指标：.kpi-strip .kpi-item .kpi-value .kpi-label
     UI.kpiStrip([{value,label,unit}])  UI.statGrid([{value,label,icon,color}])  .stat-grid .stat-cell .stat-icon .stat-value .stat-label
标签：UI.tag(text,'blue|green|orange|red|purple|gray|cyan|gold')  UI.statusTag('履约中')  .badge .status-dot
进度：UI.progress(pct,'green')  UI.progressRow(pct)  .progress .bar
头像：UI.avatar('陈一凡','sm|lg|xl')  .avatar-group
列表：.plain-list .list-item .li-title .li-desc .li-date  .doc-list .flow-list .flow-row
时间轴：.timeline .timeline-item(.active/.done) .timeline-dot .timeline-title .timeline-meta
门户通用：.portal-banner(.market/.sales/.purchase/.contract/.project/.service/.hr/.finance/.admin)
     .banner-copy .banner-eyebrow .banner-title .banner-desc  .banner-art .art-ring .art-icon-big .art-chip
     .portal-profile-card .portal-profile-hero .profile-stats .profile-stat .ps-value .ps-label
     .follow-card(.a-level) .fc-head .fc-name .fc-body .fc-chip(.warn) .fc-warn .fc-link
     .kanban .kb-col .kb-head .kb-body .kb-card .kb-name .kb-meta
     .ranking .podium .podium-item .podium-avatar .podium-medal .podium-base .podium-name .podium-val
     .risk-box .risk-title .risk-item .quick-grid .quick-item .qi-icon
     .metric-line .mini-metric .sub-grid .sub-stat .info-list
数值：UI.fmtNum(n)  UI.fmtMoney(n)  UI.fmtDate(v,'YYYY-MM-DD')  UI.amount(n,'元',{strong,color})
弹窗：UI.modal / UI.drawer / UI.toast / UI.confirm / UI.dropdown
其它：UI.empty(text,desc)  UI.notice(text,type)  UI.formItem(label,control,{required,tip})
```
图标：`icon('users', 16)`。图标库键名见 `assets/js/core/icons.js`（常用：layout-dashboard database store trending-up shopping-cart file-pen-line folder-kanban headset users wallet building-2 bar-chart-3 brain-circuit line-chart workflow file-text stamp handshake badge-check target calendar clock bell search settings plus chevron-down/right/left refresh-cw user log-out circle-help message-square check-circle x triangle-alert trending-down arrow-right download upload filter eye trash-2 credit-card receipt factory truck package clipboard-list graduation-cap briefcase map-pin phone smartphone monitor printer car coffee utensils door-open users-round user-plus award book-open library file-check folder-open git-branch layers puzzle rocket shield sparkles timer gauge pie-chart activity globe link server cpu cloud mic send bot paperclip thumbs-up star flag tag info shield-check banknote coins contact id-card map navigation compass route trophy medal crown gem hard-hat construction container forklift wrench hammer drill circle-user file-stack inbox alarm-clock scan-line wand-sparkles columns-3 rows-3 mouse-pointer-2 maximize-2 minimize-2 table-2 list-tree square-pen pen-line save command).

## 4. 图表（在 mount 中初始化）
```js
C.render('chartId', C.line({categories, series:[{name,data,color}]}));
C.bar / C.stackedArea / C.donut({data:[{name,value}],centerText,centerSub,legendRight})
C.gauge({value,name,color}) / C.radar({indicators:[{name,max}],series:[{name,data}]})
C.funnel({data}) / C.pie({data}) / C.horizontalRank({data:[{name,value}]})
```
HTML 容器：`<div class="chart sm" data-echart="chartId"></div>`（尺寸：.xs 150 / .sm 200 / 260 / .lg 320）。
图表必须在 mount 中调用 C.render，导航离开后自动销毁。

## 5. 品牌与数据口径
- 平台名：**中建数智平台**（副标题：全程数字化运营平台）；运营方：中建数智科技有限公司；集团：中国建筑集团有限公司。
- 演示用户：陈一凡（数字化管理部 · 业务经理），顶栏显示 `陈一凡/演示账号`。
- 客户实体统一使用 `db.js` 的 `CUSTOMERS`（中建三局、中建八局一公司、中建科工、中建五局、中建安装、中建装饰、中建西部建设、中建交通、中建地产、中建国际、中建一局发展、中建四局六公司等）。
- 项目/合同/供应商/流程模板同理，不要另造与 `db.js` 冲突的名称；可用 `db.js` 数据再派生。
- 所有页面文案必须品牌化为「中建 / 中建数智」，不得出现「泛微、e-cology、维森、上海亘岩、Ecology、泛微demo」等原品牌字样（参考截图中的原品牌全部替换）。
- 业务口径：建筑工程数字化（智慧工地、BIM 协同、装配式建筑、数字供应链、合同全生命周期、项目指挥调度等）。

## 6. 视觉规范
- 目标分辨率 1700×1050；内容区左右留白 16/20px；卡片间距 16px；卡片圆角 5px，白底，细边框/极浅阴影。
- 字号：正文 13px；表格 12.8px；卡片标题 14/600；指标数字 20-23px/700；门户 banner 标题 26/700。
- 颜色：主色 #1f6fd6，深蓝 #0b3b73，青 #23b7e5，绿 #22b573，橙 #f2a93b，红 #e4555f，文字 #1d2b45/#55637a/#8a99ad，背景 #eef2f7。
- 门户页结构：`banner（仅左栏） + 左栏多个业务卡片 + 右栏个人信息卡/统计/快捷/文档`，与截图一致。
- 表格首列标题可点击、行 hover 高亮；按钮/页签/更多链接都要有交互反馈（toast / modal / 跳转）。
- 不要使用 emoji；图表与图标要有专业感；不要出现「建设中 / TODO / Lorem」等内容（除团队占位页，交付时必须替换）。

## 7. 交付自检清单（每页必须满足）
- [ ] 浏览器无 console/page error（用 tools/shot.js 验证截图 + ERRORS: none）。
- [ ] 布局与 reference 截图对应页面一致（banner、左右栏、卡片、表头、指标卡、图表位置）。
- [ ] 页签切换、筛选、行点击、MORE 链接、按钮均有真实反馈。
- [ ] 至少 2 个图表（分析/报表页要求更多）；表格数据 ≥5 行。
- [ ] 文案品牌化为「中建数智平台 / 中建」，无原品牌残留。
- [ ] 不修改他人文件；不新增外部网络请求。
- [ ] 页面标题与导航一致；刷新后不丢失（数据可 localStorage 持久化，通过 store）。

## 8. 协作规则
- 每位成员只写自己任务列出的文件；发现核心库缺陷时，**不要修改 core**，在消息中报告 Lead。
- 页面内联数据可以，但跨页共享数据请 import `db.js`；审批/待办/通知类操作必须走 `store` API（`approveTask`、`addTodo`、`pushNotice`、`audit`）。
- 完成后向 Lead 发送消息：页面路由、文件清单、截图路径、已知问题。
