/* ============================================================
   中建数智平台 · 全程数字化运营平台体验门户（独立整页）
   ============================================================ */
import { icon } from '../core/icons.js';
import { navigate } from '../core/router.js';

const LOGO = `<svg viewBox="0 0 24 24" fill="none"><path d="M4 19.5V8.6L12 4.5l8 4.1v10.9" stroke="#fff" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/><path d="M8 11v8.5M12 9.2v10.3M16 11v8.5" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/><path d="M2.8 19.5h18.4" stroke="#fff" stroke-width="1.7" stroke-linecap="round"/></svg>`;

const NAV = [
  { id: 'overview', label: '整体体验' },
  { id: 'architecture', label: '架构总图' },
  { id: 'process', label: '业务过程' },
  { id: 'lowcode', label: '低代码能力' },
  { id: 'system', label: '系统体验' },
  { id: 'cloud', label: '云商城' },
  { id: 'value', label: '价值亮点' }
];

const STATS = [
  { v: '77', unit: '+', label: '业务应用模块' },
  { v: '22', unit: '+', label: '标准流程模板' },
  { v: '6', unit: '大', label: '低代码引擎' },
  { v: '14', unit: '个', label: '业务门户' },
  { v: '100', unit: '%', label: '业务全程在线' }
];

const ARCH = {
  front: {
    title: '前端入口', icon: 'layout-dashboard', groups: [
      { title: '工作门户', items: [['工作桌面', '/workbench'], ['领导门户', '/workbench'], ['共享中心', '/shared']] },
      { title: '职能门户', items: [['市场门户', '/portal/market'], ['销售门户', '/portal/sales'], ['采购门户', '/portal/purchase'], ['合同门户', '/portal/contract']] },
      { title: '组织门户', items: [['项目门户', '/portal/project'], ['客服门户', '/portal/service'], ['人事门户', '/portal/hr'], ['财务门户', '/portal/finance'], ['行政门户', '/portal/admin']] },
      { title: '共享门户', items: [['数据报表', '/reports'], ['知识文档', '/knowledge'], ['智能分析', '/analysis/sales']] },
      { title: '专项门户', items: [['平台体验', '/experience'], ['业务过程', '/business-process'], ['低代码中心', '/engine']] }
    ]
  },
  mid: {
    title: '中台技术', icon: 'layers', groups: [
      { title: '用户管理', items: [['统一用户信息'], ['统一用户授权'], ['统一用户认证'], ['统一用户审计']] },
      { title: '门户前端资源', items: [['门户模板库'], ['门户框架库'], ['门户主题库'], ['数据报表库'], ['移动门户库']] },
      { title: '门户智能组件', items: [['智能助手'], ['智能搜索'], ['智能推荐'], ['可视化编辑器']] },
      { title: '门户权限管理', items: [['页面权限'], ['栏目权限'], ['流程权限'], ['数据权限'], ['分级授权']] }
    ]
  },
  back: {
    title: '后台支撑', icon: 'server', groups: [
      { title: '低代码平台', items: [['门户引擎', '/engine/portal-designer'], ['组织引擎', '/platform/org'], ['流程引擎', '/engine/flow-designer'], ['表单引擎', '/engine/form-designer'], ['建模引擎', '/engine/model-designer'], ['报表引擎', '/reports']] },
      { title: '运维中心', items: [['访问控制'], ['访问统计'], ['下载管理'], ['定时任务']] },
      { title: '安全管理', items: [['终端安全'], ['接入安全'], ['数据安全'], ['水印管理']] },
      { title: '权限管控', items: [['统一用户认证'], ['多维组织架构'], ['分级分权管控'], ['安全审计', '/platform/audit']] }
    ]
  },
  data: [
    { title: '流程数据', icon: 'git-branch', items: ['流程运行数据', '流程效率数据', '流程监控数据'] },
    { title: '业务数据', icon: 'database', items: ['销售数据', '采购数据', '合同数据', '项目数据', '财务数据'] },
    { title: '办公数据', icon: 'calendar', items: ['日程数据', '考勤数据', '邮件数据', '文档数据'] },
    { title: '集成数据', icon: 'plug', items: ['供应商数据集成', '客户数据集成', '资金数据集成', 'SAP / 财务集成'] }
  ]
};

const BIZ_STEPS = [
  { no: '01', name: '市场线索', icon: 'store', desc: '活动获客 · 线索登记 · 客户注册', data: '线索 173 条', route: '/portal/market' },
  { no: '02', name: '客户报备', icon: 'target', desc: '客户建档 · 报备审批 · 等级评定', data: '客户 16 家', route: '/portal/sales' },
  { no: '03', name: '商机跟进', icon: 'trending-up', desc: '联系记录 · 商机推进 · 三会管理', data: '商机 12 个', route: '/portal/sales' },
  { no: '04', name: '报价投标', icon: 'file-text', desc: '报价审批 · 标书制作 · 竞争分析', data: '报价 26 单', route: '/portal/sales' },
  { no: '05', name: '合同签订', icon: 'file-pen-line', desc: '合同起草 · 审批用印 · 履约跟踪', data: '合同 14 份', route: '/portal/contract' },
  { no: '06', name: '项目立项', icon: 'folder-kanban', desc: '立项审批 · 预算编制 · 团队组建', data: '项目 32 个', route: '/portal/project' },
  { no: '07', name: '采购供应', icon: 'shopping-cart', desc: '采购申请 · 寻源比价 · 订单交付', data: '采购 729.50 万', route: '/portal/purchase' },
  { no: '08', name: '项目交付', icon: 'hard-hat', desc: '实施计划 · 里程碑 · 验收交付', data: '交付率 92%', route: '/portal/project' },
  { no: '09', name: '收款结算', icon: 'banknote', desc: '开票申请 · 回款跟踪 · 收入确认', data: '回款 4,342.60 万', route: '/portal/finance' },
  { no: '10', name: '客户服务', icon: 'headset', desc: '服务工单 · 满意度 · 二次销售', data: '满意度 4.82', route: '/portal/service' }
];

const ENGINES = [
  { name: '流程引擎', icon: 'git-branch', color: 'blue', desc: '可视化流程设计、条件分支、并行会签、超时提醒、流程监控与效率分析，支撑 22+ 标准流程模板。', metrics: ['22 流程模板', '1,684 在办'], route: '/engine/flow-designer' },
  { name: '表单引擎', icon: 'file-text', color: 'cyan', desc: '拖拽式表单搭建，支持 20+ 字段类型、明细表、校验规则、字段权限与多端适配。', metrics: ['132 张表单', '20+ 字段类型'], route: '/engine/form-designer' },
  { name: '门户引擎', icon: 'layout-dashboard', color: 'teal', desc: '多维门户搭建，内置待办、公告、指标、图表等 30+ 组件，支持个性化布局与分级授权。', metrics: ['14 个门户', '86 个应用'], route: '/engine/portal-designer' },
  { name: '建模引擎', icon: 'database', color: 'green', desc: '无代码数据建模，自定义数据表、字段、视图、关联与权限，快速构建业务应用。', metrics: ['86 个应用', '312 张数据表'], route: '/engine/model-designer' },
  { name: '报表引擎', icon: 'bar-chart-3', color: 'orange', desc: '多数据源报表与看板设计，支持指标钻取、订阅推送、定时导出与智能分析。', metrics: ['156 张报表', '32 个看板'], route: '/reports' },
  { name: '集成引擎', icon: 'plug', color: 'purple', desc: '开箱即用的连接器生态，打通 SAP、财务、HR、钉钉、电子签章与统一身份认证。', metrics: ['12 个系统', '56 个接口'], route: '/platform/integration' }
];

const SCENARIOS = [
  { name: '市场管理', icon: 'store', route: '/portal/market', desc: '活动 · 线索 · 客户注册', tag: '市场' },
  { name: '销售管理', icon: 'trending-up', route: '/portal/sales', desc: '客户 · 商机 · 报价 · 合同', tag: '销售' },
  { name: '合同管理', icon: 'file-pen-line', route: '/portal/contract', desc: '起草 · 审批 · 用印 · 履约', tag: '合同' },
  { name: '项目管理', icon: 'folder-kanban', route: '/portal/project', desc: '立项 · 计划 · 交付 · 验收', tag: '项目' },
  { name: '采购管理', icon: 'shopping-cart', route: '/portal/purchase', desc: '申请 · 寻源 · 比价 · 订单', tag: '采购' },
  { name: '客服管理', icon: 'headset', route: '/portal/service', desc: '工单 · 满意度 · 二次销售', tag: '客服' },
  { name: '人事管理', icon: 'users', route: '/portal/hr', desc: '招聘 · 绩效 · 培训 · 薪酬', tag: '人事' },
  { name: '财务管理', icon: 'wallet', route: '/portal/finance', desc: '预算 · 报销 · 收付款 · 发票', tag: '财务' },
  { name: '行政管理', icon: 'building-2', route: '/portal/admin', desc: '会议 · 用车 · 接待 · 资产', tag: '行政' },
  { name: '知识管理', icon: 'book-open', route: '/knowledge', desc: '知识地图 · 文档 · 专家库', tag: '知识' },
  { name: '档案管理', icon: 'library', route: '/portal/contract', desc: '电子档案 · 归档 · 借阅', tag: '档案' },
  { name: '公文管理', icon: 'file-check', route: '/portal/admin', desc: '收文 · 发文 · 签报 · 归档', tag: '公文' },
  { name: '风控管理', icon: 'shield', route: '/portal/contract', desc: '合同风险 · 项目预警 · 合规', tag: '风控' },
  { name: '流程管理', icon: 'workflow', route: '/workflow', desc: '流程中心 · 效率 · 监控', tag: '流程' },
  { name: '智能化应用搭建', icon: 'puzzle', route: '/engine', desc: '低代码 · 建模 · 集成', tag: '智能' },
  { name: '智能语音助手', icon: 'mic', route: '/experience', desc: '语音识别 · 智能问答', tag: '智能' },
  { name: '智能化系统监控', icon: 'activity', route: '/platform/audit', desc: '访问监控 · 安全审计', tag: '智能' }
];

const CLOUD = [
  { name: '智慧工地管理平台', icon: 'hard-hat', price: '¥ 128,000/年', downloads: '3,268', tags: ['智慧建造', 'IoT'], hot: true },
  { name: '数字供应链平台', icon: 'truck', price: '¥ 98,000/年', downloads: '2,847', tags: ['采购', '供应商'] },
  { name: '合同全生命周期管理', icon: 'file-pen-line', price: '¥ 68,000/年', downloads: '4,126', tags: ['合同', '风控'], hot: true },
  { name: '费控与报销平台', icon: 'receipt', price: '¥ 46,000/年', downloads: '5,238', tags: ['财务', '费控'] },
  { name: '电子档案管理平台', icon: 'library', price: '¥ 52,000/年', downloads: '2,036', tags: ['档案', '信创'] },
  { name: '人事共享服务平台', icon: 'users', price: '¥ 58,000/年', downloads: '3,124', tags: ['人事', '共享'] },
  { name: '企业知识管理平台', icon: 'book-open', price: '¥ 39,000/年', downloads: '1,986', tags: ['知识', 'AI'] },
  { name: '中建低代码开发平台', icon: 'puzzle', price: '¥ 158,000/年', downloads: '2,758', tags: ['低代码', '引擎'], hot: true }
];

const VALUES = [
  { icon: 'workflow', title: '一体化运营', desc: '从市场到收款、从合同到项目，业务全过程在线，数据自动流转，打破系统与部门壁垒。' },
  { icon: 'brain-circuit', title: 'AI 智能助理', desc: '智能问答、智能审核、风险识别、报告生成，让 AI 融入每一个业务场景。' },
  { icon: 'shield', title: '信创安全', desc: '全面适配信创环境，三级等保合规，分级授权、数据加密、全程审计。' },
  { icon: 'puzzle', title: '低代码敏捷', desc: '六大引擎可视化搭建，业务人员也能快速构建应用，响应变化从月到天。' },
  { icon: 'bar-chart-3', title: '数据驱动', desc: '统一数据底座，经营看板实时洞察，指标预警主动推送，辅助科学决策。' },
  { icon: 'plug', title: '生态集成', desc: '连接 SAP、财务、HR、钉钉、电子签章等异构系统，构建开放集成生态。' }
];

export default {
  render() {
    const archBlock = (col) => `<div class="exp-arch-col">
      <div class="exp-arch-label"><span class="eal-ico">${icon(col.icon, 16)}</span>${col.title}</div>
      <div class="exp-arch-groups">${col.groups.map(g => `<div class="exp-arch-group">
        <div class="exp-arch-gtitle">${g.title}</div>
        <div class="exp-arch-chips">${g.items.map(([label, route]) => `<button class="exp-chip" ${route ? `data-nav="${route}"` : ''}>${label}</button>`).join('')}</div>
      </div>`).join('')}</div>
    </div>`;

    return `<div class="exp-page">
      <header class="exp-nav" id="expNav">
        <div class="exp-nav-inner">
          <div class="exp-brand" data-nav="/workbench">
            <span class="exp-logo">${LOGO}</span>
            <span class="exp-brand-text">
              <b>中建数智平台</b>
              <i>全程数字化运营平台</i>
            </span>
          </div>
          <nav class="exp-menu">${NAV.map(n => `<a class="exp-menu-item" data-scroll="${n.id}">${n.label}</a>`).join('')}</nav>
          <div class="exp-nav-right">
            <span class="exp-nav-phone">${icon('phone', 13)} 400-880-6688</span>
            <button class="exp-btn exp-btn-light" data-nav="/workbench">进入工作桌面 ${icon('arrow-right', 14)}</button>
          </div>
        </div>
        <div class="exp-progress"><i id="expProgress"></i></div>
      </header>

      <section class="exp-hero" id="top">
        <div class="exp-hero-bg">
          <div class="eh-glow a"></div><div class="eh-glow b"></div><div class="eh-glow c"></div>
          <div class="eh-grid"></div>
          <svg class="eh-lines" viewBox="0 0 1440 900" preserveAspectRatio="none">
            <path d="M-80 900 C 320 720, 520 380, 860 300 S 1280 220, 1560 90" />
            <path d="M-40 960 C 380 800, 640 500, 1000 420 S 1360 330, 1560 240" />
            <path d="M60 860 C 360 700, 520 300, 820 220 S 1240 130, 1520 30" />
          </svg>
          <div class="eh-skyline"></div>
        </div>
        <div class="exp-hero-inner">
          <div class="exp-hero-copy">
            <div class="exp-hero-eyebrow"><span class="dotline"></span>智能 · 协同 · 信创</div>
            <h1 class="exp-hero-title">中建数智平台</h1>
            <div class="exp-hero-subtitle">全程数字化运营平台</div>
            <div class="exp-hero-en">CSCEC DIGITAL INTELLIGENCE PLATFORM</div>
            <p class="exp-hero-desc">面向中国建筑集团的一体化数字运营中枢，以流程为血脉、以数据为引擎，<br>连接市场、销售、采购、合同、项目、客服、人事、财务、行政全业务过程，<br>助力组织实现「数据关联、业务协同、智能运营」。</p>
            <div class="exp-hero-actions">
              <button class="exp-btn exp-btn-primary" data-nav="/workbench">立即体验平台 ${icon('arrow-right', 15)}</button>
              <button class="exp-btn exp-btn-ghost" data-open-map>${icon('network', 15)} 查看门户总图</button>
            </div>
            <div class="exp-hero-stats">
              ${STATS.map(s => `<div class="eh-stat"><div class="ehs-num">${s.v}<span>${s.unit}</span></div><div class="ehs-label">${s.label}</div></div>`).join('')}
            </div>
          </div>
          <div class="exp-hero-visual">
            <div class="eh-orbit o1"></div><div class="eh-orbit o2"></div><div class="eh-orbit o3"></div>
            <div class="eh-core">
              <div class="eh-core-logo">${LOGO}</div>
              <div class="eh-core-name">中建数智</div>
              <div class="eh-core-sub">DIGITAL CORE</div>
            </div>
            ${[
              { icon: 'store', label: '市场', cls: 'p1', route: '/portal/market' },
              { icon: 'file-pen-line', label: '合同', cls: 'p2', route: '/portal/contract' },
              { icon: 'folder-kanban', label: '项目', cls: 'p3', route: '/portal/project' },
              { icon: 'wallet', label: '财务', cls: 'p4', route: '/portal/finance' },
              { icon: 'users', label: '人事', cls: 'p5', route: '/portal/hr' },
              { icon: 'git-branch', label: '流程', cls: 'p6', route: '/workflow' }
            ].map(p => `<div class="eh-planet ${p.cls}" data-nav="${p.route}">
              <span class="ehp-ico">${icon(p.icon, 18)}</span><span>${p.label}</span></div>`).join('')}
            <div class="eh-float-card fc1"><span class="efc-ico">${icon('check-circle', 14)}</span>流程审批中 <b>12</b> 条</div>
            <div class="eh-float-card fc2"><span class="efc-ico">${icon('bar-chart-3', 14)}</span>本月签约 <b>3,527.50</b> 万</div>
          </div>
        </div>
        <div class="exp-scroll-tip"><span>滚动探索</span><i></i></div>
      </section>

      <section class="exp-section exp-overview" id="overview">
        <div class="exp-container">
          <div class="exp-section-head reveal">
            <div class="exp-eyebrow">OVERVIEW · 整体体验</div>
            <h2 class="exp-h2">组织一体化运营，数据关联，业务协同</h2>
            <p class="exp-lead">涵盖从工作汇报、审批、客户、项目、合同、采购、费控、知识、档案、风控等各个业务场景的数字化应用，打通内外，实现业务过程的全程数字化。</p>
          </div>
          <div class="exp-overview-grid">
            <div class="exp-overview-main reveal">
              <div class="eo-badge">${icon('sparkles', 15)} 一个平台 · 六大引擎 · 多类门户</div>
              <h3>让业务过程全程数字化</h3>
              <p>中建数智平台以统一数字化底座为支撑，将组织、流程、数据、权限、门户统一到一个平台之上。业务人员在同一个工作桌面即可完成审批、协作、查询与决策，管理层通过经营看板实时洞察组织运行状态。</p>
              <div class="eo-points">
                ${[['流程驱动', '业务过程自动流转，节点清晰可追溯'], ['数据贯通', '业务数据自动沉淀，指标实时计算'], ['角色门户', '按角色定制门户，千人千面'], ['智能辅助', 'AI 助手与智能审核贯穿全流程']].map(([t, d]) => `<div class="eo-point"><span class="eop-ico">${icon('check', 13)}</span><div><b>${t}</b><p>${d}</p></div></div>`).join('')}
              </div>
              <button class="exp-btn exp-btn-primary" data-nav="/workbench">进入工作桌面 ${icon('arrow-right', 14)}</button>
            </div>
            <div class="exp-overview-side reveal">
              <div class="eo-stat-card">
                <div class="eos-head">${icon('activity', 15)} 平台运行概况</div>
                <div class="eos-grid">
                  ${[['1,684', '在办流程'], ['86', '业务应用'], ['132', '电子表单'], ['99.6%', '接口成功率'], ['12', '集成系统'], ['4.82', '客户满意度']].map(([v, l]) => `<div class="eos-item"><div class="eos-val">${v}</div><div class="eos-label">${l}</div></div>`).join('')}
                </div>
              </div>
              <div class="eo-message-card">
                <div class="eom-quote">“</div>
                <p>中建数智平台帮助我们实现了从市场到项目交付的全过程在线，管理层第一次能够实时看到每一个项目的进度、收款与风险。</p>
                <div class="eom-user"><span class="eom-avatar">中建</span><div><b>某工程局数字化负责人</b><i>集团数字化转型实践</i></div></div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section class="exp-section exp-dark exp-arch" id="architecture">
        <div class="exp-container">
          <div class="exp-section-head reveal">
            <div class="exp-eyebrow light">ARCHITECTURE · 架构总图</div>
            <h2 class="exp-h2 light">一个数字化底座，支撑全业务过程</h2>
            <p class="exp-lead light">前端入口、中台技术、后台支撑三层架构，配合数据协同能力，构建可扩展、可复用、可治理的数字化运营体系。</p>
          </div>
          <div class="exp-arch-wrap reveal">
            <div class="exp-arch-row">
              ${archBlock(ARCH.front)}
              ${archBlock(ARCH.mid)}
              ${archBlock(ARCH.back)}
            </div>
            <div class="exp-arch-data">
              <div class="exp-arch-label"><span class="eal-ico">${icon('network', 16)}</span>数据协同</div>
              <div class="exp-data-groups">
                ${ARCH.data.map(g => `<div class="exp-data-group">
                  <div class="exp-data-title">${icon(g.icon, 13)} ${g.title}</div>
                  <div class="exp-data-chips">${g.items.map(it => `<span class="exp-data-chip">${it}</span>`).join('')}</div>
                </div>`).join('')}
              </div>
            </div>
          </div>
          <div class="exp-arch-foot reveal">
            ${[['统一组织', '多维组织架构与分级授权'], ['统一流程', '流程引擎驱动业务流转'], ['统一数据', '业务数据自动沉淀'], ['统一门户', '角色化门户与个性化工作台']].map(([t, d]) => `<div class="eaf-item"><span class="eaf-ico">${icon('check-check', 14)}</span><div><b>${t}</b><p>${d}</p></div></div>`).join('')}
          </div>
        </div>
      </section>

      <section class="exp-section exp-process" id="process">
        <div class="exp-container">
          <div class="exp-section-head reveal">
            <div class="exp-eyebrow">PROCESS · 业务过程</div>
            <h2 class="exp-h2">从市场线索到客户服务，端到端全程数字化</h2>
            <p class="exp-lead">以客户为中心、以合同为主线、以项目为载体，打通市场、销售、合同、采购、项目、财务、客服的业务断点，让数据在流程中自动流转。</p>
          </div>
          <div class="exp-flow reveal">
            ${BIZ_STEPS.map((s, i) => `<div class="exp-flow-step" data-nav="${s.route}">
              <div class="efs-top"><span class="efs-no">${s.no}</span><span class="efs-ico">${icon(s.icon, 16)}</span></div>
              <div class="efs-name">${s.name}</div>
              <div class="efs-desc">${s.desc}</div>
              <div class="efs-data">${icon('activity', 11)} ${s.data}</div>
              ${i < BIZ_STEPS.length - 1 ? '<span class="efs-arrow">' + icon('chevron-right', 13) + '</span>' : ''}
            </div>`).join('')}
          </div>
          <div class="exp-process-panel reveal">
            <div class="epp-left">
              <h3>业务全程在线，数据自动关联</h3>
              <p>每一次客户拜访、每一份报价、每一份合同、每一个项目，都会在平台中形成结构化数据，并与客户、项目、合同、收款自动关联，形成完整的业务数据链路。</p>
              <div class="epp-tags">
                ${['客户 360° 视图', '合同全生命周期', '项目经营分析', '回款风险预警', '供应链协同', '客户服务闭环'].map(t => `<span>${icon('check', 11)} ${t}</span>`).join('')}
              </div>
            </div>
            <div class="epp-right">
              ${[['市场', '线索转化率 30.1%', 'store'], ['销售', '签约额 3,527.50 万', 'trending-up'], ['合同', '履约率 94.6%', 'file-pen-line'], ['项目', '交付率 92.0%', 'folder-kanban']].map(([t, v, ic]) => `<div class="epp-metric"><span class="epp-mico">${icon(ic, 15)}</span><div><b>${t}</b><p>${v}</p></div></div>`).join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="exp-section exp-lowcode" id="lowcode">
        <div class="exp-container">
          <div class="exp-section-head reveal">
            <div class="exp-eyebrow">LOW-CODE · 低代码能力</div>
            <h2 class="exp-h2">六大引擎，让业务人员也能搭建应用</h2>
            <p class="exp-lead">可视化、可配置、可扩展的低代码能力，覆盖流程、表单、门户、建模、报表、集成全场景，帮助组织快速响应业务变化。</p>
          </div>
          <div class="exp-engine-grid">
            ${ENGINES.map(e => `<div class="exp-engine-card reveal">
              <div class="eec-head">
                <span class="eec-ico ${e.color}">${icon(e.icon, 22)}</span>
                <div><div class="eec-name">${e.name}</div><div class="eec-metrics">${e.metrics.join(' · ')}</div></div>
              </div>
              <p class="eec-desc">${e.desc}</p>
              <button class="exp-link" data-nav="${e.route}">立即体验 ${icon('arrow-right', 13)}</button>
            </div>`).join('')}
          </div>
        </div>
      </section>

      <section class="exp-section exp-system exp-dark" id="system">
        <div class="exp-container">
          <div class="exp-section-head reveal">
            <div class="exp-eyebrow light">SYSTEM · 系统体验</div>
            <h2 class="exp-h2 light">覆盖组织全业务场景的数字化应用</h2>
            <p class="exp-lead light">17 类业务场景、77+ 应用模块，开箱即用、按需配置，快速构建组织自己的数字化运营体系。</p>
          </div>
          <div class="exp-scenario-grid">
            ${SCENARIOS.map(s => `<div class="exp-scenario-card reveal" data-nav="${s.route}">
              <div class="esc-top"><span class="esc-ico">${icon(s.icon, 20)}</span><span class="esc-tag">${s.tag}</span></div>
              <div class="esc-name">${s.name}</div>
              <div class="esc-desc">${s.desc}</div>
              <div class="esc-cta">立即体验 ${icon('arrow-right', 12)}</div>
            </div>`).join('')}
          </div>
        </div>
      </section>

      <section class="exp-section exp-cloud" id="cloud">
        <div class="exp-container">
          <div class="exp-section-head reveal">
            <div class="exp-eyebrow">CLOUD MARKET · 云商城</div>
            <h2 class="exp-h2">成熟的数字化应用，开箱即用</h2>
            <p class="exp-lead">基于中建数智低代码底座构建的行业应用，覆盖智慧建造、供应链、合同、费控、档案、人事、知识等场景，可按需订阅、快速上线。</p>
          </div>
          <div class="exp-cloud-grid">
            ${CLOUD.map(c => `<div class="exp-cloud-card reveal">
              ${c.hot ? '<span class="ecc-hot">HOT</span>' : ''}
              <div class="ecc-top"><span class="ecc-ico">${icon(c.icon, 24)}</span><div class="ecc-tags">${c.tags.map(t => `<span>${t}</span>`).join('')}</div></div>
              <div class="ecc-name">${c.name}</div>
              <div class="ecc-meta"><span>${icon('download', 12)} ${c.downloads} 次下载</span></div>
              <div class="ecc-foot"><span class="ecc-price">${c.price}</span><button class="exp-btn exp-btn-sm" data-nav="/workbench">立即体验</button></div>
            </div>`).join('')}
          </div>
        </div>
      </section>

      <section class="exp-section exp-value" id="value">
        <div class="exp-container">
          <div class="exp-section-head reveal">
            <div class="exp-eyebrow">VALUE · 价值亮点</div>
            <h2 class="exp-h2">让 AI 融入业务，让运营更智能</h2>
            <p class="exp-lead">为组织运营配备一位 7×24 小时的 AI 业务助理，为各个业务场景的智能化运营提供服务，助力组织数字化转型与高质量发展。</p>
          </div>
          <div class="exp-value-grid">
            ${VALUES.map(v => `<div class="exp-value-card reveal">
              <span class="evc-ico">${icon(v.icon, 22)}</span>
              <div class="evc-name">${v.title}</div>
              <p class="evc-desc">${v.desc}</p>
            </div>`).join('')}
          </div>
          <div class="exp-logos reveal">
            <div class="exp-logos-title">服务中国建筑集团及下属单位 · 覆盖 30+ 区域公司</div>
            <div class="exp-logo-row">
              ${['中建三局', '中建八局', '中建科工', '中建五局', '中建安装', '中建装饰', '中建交通', '中建国际', '中建西部建设', '中建地产'].map(n => `<span class="exp-logo-item">${n}</span>`).join('')}
            </div>
          </div>
        </div>
      </section>

      <section class="exp-cta">
        <div class="exp-container">
          <div class="exp-cta-box reveal">
            <div>
              <h2>开启中建数智平台的数字化之旅</h2>
              <p>一次登录，即可体验市场、销售、采购、合同、项目、客服、人事、财务、行政全业务过程。</p>
            </div>
            <div class="exp-cta-actions">
              <button class="exp-btn exp-btn-primary exp-btn-lg" data-nav="/workbench">进入工作桌面 ${icon('arrow-right', 15)}</button>
              <button class="exp-btn exp-btn-outline exp-btn-lg" data-scroll="architecture">了解平台架构</button>
            </div>
          </div>
        </div>
      </section>

      <footer class="exp-footer">
        <div class="exp-container">
          <div class="exp-footer-top">
            <div class="exp-footer-brand">
              <span class="exp-logo lg">${LOGO}</span>
              <div><div class="efb-name">中建数智平台</div><div class="efb-sub">全程数字化运营平台</div></div>
            </div>
            <div class="exp-footer-cols">
              <div class="efc-col"><div class="efc-title">平台能力</div><a data-nav="/engine">低代码中心</a><a data-nav="/workflow">流程中心</a><a data-nav="/reports">数据报表</a><a data-nav="/analysis/sales">智能分析</a></div>
              <div class="efc-col"><div class="efc-title">业务门户</div><a data-nav="/portal/market">市场门户</a><a data-nav="/portal/sales">销售门户</a><a data-nav="/portal/contract">合同门户</a><a data-nav="/portal/project">项目门户</a></div>
              <div class="efc-col"><div class="efc-title">系统管理</div><a data-nav="/platform/org">组织权限</a><a data-nav="/platform/integration">集成中心</a><a data-nav="/platform/audit">审计日志</a><a data-nav="/platform/settings">系统设置</a></div>
              <div class="efc-col"><div class="efc-title">联系我们</div><span>服务热线：400-880-6688</span><span>邮箱：service@demo.com</span><span>地址：北京市海淀区中建大厦</span></div>
            </div>
          </div>
          <div class="exp-footer-bottom">
            <span>© 2026 中建数智科技有限公司 · 中建数智平台 V9.6.2</span>
            <span>京ICP备 2026006688号 · 三级等保认证 · 推荐使用 Chrome 浏览器</span>
          </div>
        </div>
      </footer>

      <button class="exp-backtop" id="expBackTop" title="回到顶部">${icon('chevron-up', 18)}</button>
    </div>`;
  },

  mount(ctx) {
    const page = document.querySelector('.exp-page');
    const nav = document.querySelector('#expNav');
    const menuItems = [...page.querySelectorAll('.exp-menu-item')];
    const sections = NAV.map(n => document.getElementById(n.id)).filter(Boolean);

    page.querySelectorAll('[data-nav]').forEach(el => {
      el.addEventListener('click', () => {
        const v = el.dataset.nav;
        if (v && v.startsWith('/')) navigate(v);
      });
    });
    page.querySelectorAll('[data-scroll]').forEach(el => {
      el.addEventListener('click', () => {
        const target = document.getElementById(el.dataset.scroll);
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    page.querySelector('[data-open-map]')?.addEventListener('click', () => {
      if (ctx.openPortalMap) ctx.openPortalMap();
    });

    const onScroll = () => {
      const top = page.scrollTop;
      const max = page.scrollHeight - page.clientHeight;
      const prog = document.querySelector('#expProgress');
      if (prog) prog.style.width = Math.min(100, Math.max(0, (top / max) * 100)) + '%';
      nav.classList.toggle('solid', top > 40);
      let active = 'overview';
      sections.forEach(sec => { if (sec.offsetTop - 160 <= top) active = sec.id; });
      menuItems.forEach(m => m.classList.toggle('active', m.dataset.scroll === active));
      const bt = document.querySelector('#expBackTop');
      if (bt) bt.classList.toggle('show', top > 600);
    };
    page.addEventListener('scroll', onScroll);
    onScroll();
    document.querySelector('#expBackTop')?.addEventListener('click', () => page.scrollTo({ top: 0, behavior: 'smooth' }));

    if ('IntersectionObserver' in window) {
      const io = new IntersectionObserver((entries) => {
        entries.forEach(en => { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
      }, { root: page, threshold: 0.08, rootMargin: '0px 0px -40px 0px' });
      page.querySelectorAll('.reveal').forEach(el => io.observe(el));
    } else {
      page.querySelectorAll('.reveal').forEach(el => el.classList.add('in'));
    }
  }
};
