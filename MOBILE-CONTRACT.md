# 中建数智移动端（uni-app）开发契约

## 1. 工程与运行
- 目录：`uni-app/`（uni-app Vue3 + Vite，H5 构建；全部页面为纯移动端）
- 开发服务已启动：`http://localhost:5173/`（热更新；改完等 1~2 秒自动编译）
- 构建：`cd uni-app && npx uni build` → `uni-app/dist/build/h5`
- 部署：同一份构建产物部署到两个域名，按 hostname 自动识别模式
  - 领导决策驾驶舱：`https://jsc.zj.demo.wop.cc` → `store.mode = 'lead'`
  - 项目管理中心：`https://xm.zj.demo.wop.cc` → `store.mode = 'pm'`
- 本地页面直达：先访问 `#/pages/launch/index`（本地会显示选择页；测试时点对应入口即设置 mode 并 reLaunch）
- 截图自检：`node tools/shot-mobile.js <hash路由> <输出文件> [lead|pm]`（390×844 iPhone 视口，输出 ERRORS: none 才算通过）
- 手机视口规范：设计宽度 750rpx；使用 rpx；适配 `env(safe-area-inset-*)`；不要横向溢出；点击热区 ≥ 64rpx。

## 2. 设计规范（必须遵守）
- App 根容器：`<view class="app-page" :class="store.mode">`，其中 `lead` 为深色决策主题（深蓝底、金色/蓝色数据高亮），`pm` 为浅色主题（白卡片、蓝主色）。
- 统一使用 `AppHeader`、`TabBar`、`SectionCard`、`KpiCard`、`StatusTag`、`ProgressBar`、`BottomSheet`、`SearchBar`、`EmptyState`、图表组件。
- 禁止 emoji；禁止硬编码模拟数字（全部来自 store/业务数据）；空数据必须有 `EmptyState` 或明确空态文案。
- 颜色：主蓝 `#2F7FE0`，成功 `#22B573`，警告 `#F2A93B`，危险 `#E4555F`，深色卡片 `rgba(255,255,255,.06)`。
- 字体：标题 30~34rpx 700；正文 24~26rpx；辅助 20~22rpx；金额用 `.money`.
- 页面底部：非 Tab 页用 `<AppHeader back>`；Tab 页面末尾 `<TabBar active="...">`。

## 3. 数据层 `src/store/index.js`（只读 API，禁止直接改 db 其它集合）
```js
import { store, projects, projectById, projectStats, projectTasks, projectPhases,
  projectRisks, projectIssues, projectDocs, projectWeekly, projectBudgets, projectCosts,
  projectContracts, projectPayments, projectInvoices, projectSettlements, projectTravels,
  projectComms, projectFeeds, projectShares, projectStages, projectApprovals, projectMembers,
  leadStats, pmHomeStats, allMyTasks, updateTask, addTask, removeTask, updateMilestone, addMilestone,
  updateProject, setProjectProgress, approvals, approvalById, approve, batchApprove, alerts,
  myNotices, unreadCount, readNotice, readAllNotices, hrMetrics, searchAll, me, saveDB, resetDB, toast, navigate
} from '../../store/index.js';
```
- `store.mode`：`lead` / `pm`；`store.user`；`store.db`（只读访问）
- 项目数据：`projects()`、`projectById(id)`；甘特数据 `project.tasks`（`start/end/progress/status/owner/phaseId/deps/baselineStart`）、`project.phases`、`project.milestones`（`date`）
- 审批：`approvals('pending')`、`approvalById(id)`、`approve(id, opinion, 'approve'|'reject')`（已含业务回写、通知）
- 任务：`allMyTasks()`、`updateTask(projectId, taskId, patch)`、`addTask(projectId, payload)`、`removeTask`
- 驾驶舱：`leadStats()`（KPI、趋势、健康分布、Top 项目、风险项目、待审批）；`pmHomeStats()`
- 预警：`alerts()`；人效：`hrMetrics()`；搜索：`searchAll(q)`
- 持久化：操作 API 内部已 saveDB；自定义数据改动需调用 `saveDB()`；不要重置他人数据。

## 4. 共享组件（`src/components/`）
| 组件 | 用途 / Props |
| --- | --- |
| `AppHeader` | title、subtitle、back、showBell、bellCount、rightText；slot `actions` |
| `TabBar` | active（home/projects/tasks/approvals/alerts/me） |
| `ProjectCard` | project（自动计算经营指标、点击进入对应端项目详情） |
| `KpiCard` | label、value、unit、sub、trend、accent（gold/blue）、type |
| `SectionCard` | title、more；@more；默认 slot |
| `StatusTag` | status |
| `ProgressBar` | value、color、lg |
| `BottomSheet` | visible、title、subtitle、@close |
| `SearchBar` | v-model、placeholder、@confirm |
| `EmptyState` | text |
| `GanttMobile` | **核心**：project、editable、fullscreen；内部支持日/周/月、缩放、今天、关键路径、折叠、拖动任务条改期、双指缩放、点击任务弹层更新进度/日期（PM 可编辑）；@changed |
| `charts/LineChart` | labels、series[{name,data,color}]、legend |
| `charts/BarChart` | labels、data、colors、height、formatter |
| `charts/DonutChart` | data[{name,value}]、size、centerValue、centerLabel |
| `charts/GaugeChart` | value、max、label、color |
| `charts/FunnelChart` | data[{name,value}] |

## 5. 路由与页面归属（只改自己任务列出的文件）
| 路由 | 负责人 | 说明 |
| --- | --- | --- |
| `pages/launch/index` | Lead | 启动分流/选择页（已完成） |
| `pages/lead/home/index` | engine-portal | 领导决策驾驶舱首页 |
| `pages/lead/projects/index` | portal-ops | 领导端项目穿透列表 |
| `pages/lead/project/detail` | portal-ops | 领导端单项目全业务穿透（含只读甘特） |
| `pages/lead/insight/index` | insights | 决策分析（经营/资金/风险/组织） |
| `pages/lead/alerts/index` | insights | 风险预警中心 |
| `pages/lead/approvals/index`、`pages/lead/approval/detail` | flow-collab | 领导审批列表/详情（同意/驳回/批示） |
| `pages/pm/home/index` | portal-sales | 项目管理中心首页 |
| `pages/pm/projects/index` | portal-sales | 项目列表（全部项目） |
| `pages/pm/project/detail` | engine-flow | 单项目全业务工作台（20 模块移动化 + 甘特 + 快捷操作） |
| `pages/pm/project/gantt` | engine-flow | 全屏甘特 |
| `pages/pm/tasks/index` | portal-backoffice | 我的任务中心 |
| `pages/pm/messages/index` | portal-backoffice | 消息中心 |
| `pages/pm/me/index` | portal-backoffice | 我的（工作台） |
| `pages/pm/approvals/index`、`pages/pm/approval/detail` | flow-collab | 项目审批列表/详情 |
| `pages/lead/me/index` | platform-admin | 领导端我的/设置/身份切换 |

> 如需新增页面先在任务中说明，Lead 负责 `pages.json` 注册。禁止改 `pages.json`、`src/store`、`src/App.vue`、`src/main.js`、共享组件（除自己任务文件）。缺 API/组件先报告 Lead。

## 6. 验收标准
1. 页面在 390×844 视口截图 `ERRORS: none`，无横向溢出、无遮挡、safe-area 正常。
2. 数据全部来自 store；操作（审批/任务进度/流程）真实回写并刷新。
3. 交互完整：卡片可点击进入下一级；筛选/搜索/空态/加载态齐全；底部 Tab 正常切换。
4. 甘特页面必须支持：日/周/月、拖动任务条改期并持久化、点击任务更新进度/日期（PM）、关键路径、今日定位、双指缩放。
5. 项目详情所有模块至少 2 个真实交互；严谨、精致、商务移动端视觉。
6. 完成后 send_message 给 lead：路由、文件、截图路径、验证结果、已知问题。
