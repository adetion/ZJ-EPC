# 中建数智 · 移动端（uni-app）

> 同一套 uni-app（Vue3 + Vite，H5 构建）代码，按访问域名自动呈现两套纯移动端应用：

| 应用 | 访问地址 | 面向对象 | 主题 |
| --- | --- | --- | --- |
| 领导决策驾驶舱 | https://jsc.zj.demo.wop.cc | 集团/公司决策领导 | 深色决策主题 |
| 项目管理中心 | https://xm.zj.demo.wop.cc | 项目组所有成员 | 浅色项目主题 |

## 技术栈与目录
```
uni-app/
├── index.html / vite.config.js / package.json
├── src/
│   ├── App.vue                   全局设计系统（lead 深色 / pm 浅色）
│   ├── main.js                   应用入口
│   ├── pages.json                路由（launch + lead/* + pm/*）
│   ├── data/seed.json            项目中心化演示数据（项目/任务/甘特/审批/合同/回款/风险等）
│   ├── store/index.js            移动端数据中台（项目/任务/审批/风险/指标/持久化）
│   ├── utils/                    mode 模式识别、format 格式化、icons 矢量图标、critical 关键路径、insight 聚合
│   ├── components/               共享组件：AppHeader/TabBar/ProjectCard/KpiCard/SectionCard/
│   │                             BottomSheet/GanttMobile/图表组件（Line/Bar/Donut/Gauge/Funnel）
│   └── pages/
│       ├── launch/               移动端入口（本地显示选择页；正式域名自动分流）
│       ├── lead/                 领导驾驶舱：首页/项目穿透/项目卡片/决策分析/预警/审批/我的
│       └── pm/                   项目管理中心：工作台/项目列表/项目工作台/全屏甘特/任务/审批/消息/我的
├── tools/shot-mobile.js          390×844 移动端截图/自检工具
└── screenshots/                  21 张移动端验收截图
```

## 本地开发 / 构建
```bash
cd uni-app
npm install
npm run dev:h5          # http://localhost:5173
npx uni build            # 产物：dist/build/h5
```

## 部署
- 将 `dist/build/h5` 分别部署到两个域名站点根目录（同一份产物）。
- 访问域名包含 `jsc` → 领导驾驶舱；包含 `xm` → 项目管理中心；本地开发默认显示入口选择页。
- Nginx 站点/证书/HTTPS 配置见仓库根目录 `DEPLOY.md`。

## 核心能力
- **项目中心化数据主线**：项目→任务/里程碑/甘特、经营（合同/回款/开票/成本/毛利）、风险问题、文档周报、验收、团队、采购、沟通。
- **移动甘特图**：日/周/月缩放、今日定位、关键路径、阶段折叠、拖动任务条改期（触摸）、点击任务更新进度/日期（PM 可编辑）、基线、全屏甘特。
- **决策驾驶舱**：经营 KPI、签约/回款趋势、项目健康度、类型分布、Top 项目穿透、风险预警、快速审批。
- **项目管理中心**：工作台 KPI/任务/项目/审批/动态、单项目 12 模块工作台、快捷操作（新建任务/风险/审批/文档/周报/验收）、任务中心、审批中心、消息中心、我的。
- **真实交互与持久化**：所有新增/审批/进度/日期调整写入移动端数据层 localStorage（按端隔离），刷新保持；支持重置演示数据。
