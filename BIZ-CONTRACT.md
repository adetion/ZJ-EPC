# 中建数智平台 · 业务中台开发契约（深度功能版）

> 本轮目标：把“展示型页面”升级为**真实业务系统**——所有数据读写走业务中台 `Biz`，所有审批走流程引擎，所有操作产生审计与通知，前后模块数据联动。
> 必读：`assets/js/core/biz.js`、`assets/js/core/crud.js`、`assets/js/pages/workbench.js`（已示范）。
> 禁止再使用页面内硬编码业务数据；禁止出现「演示数据/静态表格」式假交互。只允许修改各自任务列出的文件。

## 1. 数据中台 Biz（唯一数据源）

```js
import { Biz } from '../core/biz.js';

Biz.list('customers', { q:'中建', filters:{level:'A'}, sort:{key:'createdAt',dir:'desc'}, page:1, pageSize:10 })
Biz.get('customers', id); Biz.create('customers', data); Biz.update('customers', id, patch); Biz.remove('customers', id);
Biz.all('projects'); Biz.count('tickets', {status:'处理中'}); Biz.sum('contracts','amount');
Biz.currentUser(); Biz.can('finance'); Biz.userOptions(); Biz.relatedOptions('customers');
Biz.nextCode('ZJZH-XS','contract'); Biz.audit('动作','详情'); Biz.notify({type,title,detail,link,to});
```
主要集合（种子已初始化，可直接用）：
`customers(含 contacts/followUps), opportunities, quotes, contracts(含 paymentPlan/changes/files/riskItems), projects(含 milestones/tasks/members/timesheets/changes/acceptance), suppliers, purchaseRequests, purchaseOrders, expenseClaims(含 items/invoices), budgets, invoices, payments, tickets(含 records), meetings, vehicles, visitors, assets, employees, jobs, resumes, attendance, performance, knowledgeDocs, workflow{defs,instances,tasks}, notices, audit, forms, modelApps, modelRecords, reports, integrations, portalConfig`

常用业务动作（已实现，优先复用，不要重复造）：
- `Biz.addFollowUp(customerId,{type,content})` 客户跟进
- `Biz.moveOpportunity(id, stage, extra)` 商机阶段推进（赢单/输单）
- `Biz.quoteToContract(quoteId)` 报价转合同草稿
- `Biz.receivePayment(contractId, amount)` 合同收款（自动更新收款计划）
- `Biz.invoiceContract(contractId, amount)` 合同开票
- `Biz.setProjectProgress(projectId, progress)` 项目进度
- `Biz.advanceTicket(ticketId,'受理'|'处理'|'确认'|'关闭', note)` 工单流转
- `Biz.submitExpense(id)` 报销提交审批、`Biz.payExpense(id)` 报销付款
- `Biz.requestToOrder(requestId, supplierId)` 采购申请转订单、`Biz.receiveOrder(id)`、`Biz.payOrder(id)`
- `Biz.bookMeeting({room,date,start,end,...})` 会议冲突校验预订
- `Biz.punch('上班'|'下班')` 考勤打卡
- `Biz.moveResume(id,status)`、`Biz.scorePerformance(id,score)`
- `Biz.toCSV(entity, rows)` 导出

## 2. 流程引擎（必须接入）

```js
// 发起：flowKey 见 FLOW_TEMPLATES（f001~f022）
const inst = Biz.startFlow('f004', {
  title: '合同审批：' + contract.name,
  amount: contract.amount,
  related: { entity: 'contracts', id: contract.id },   // 关键：完成后回写业务
  form: contract                                            // 表单快照
});
Biz.update('contracts', contract.id, { status:'审批中', instanceId: inst.id });

// 任务处理
Biz.myTasks('todo'|'done'); Biz.approveTask(taskId, opinion); Biz.rejectTask(taskId, opinion);
Biz.transferTask(taskId, toUser); Biz.addSignTask(taskId, user); Biz.withdrawInstance(instId);
Biz.instance(instId); Biz.flowStats();
```
流程完成后通过 Hook 回写业务（写进本域的 `modules/xxx.js`，app.js 启动时自动 import 并执行 `register(Biz)`）：

```js
export function register(Biz) {
  Biz.seedOnce('crm-seed', (biz) => { /* 补充本域种子数据，注意幂等 */ });
  Biz.onFlowComplete('f003', (inst, biz) => {   // 报价审批
    const q = inst.related && biz.get('quotes', inst.related.id);
    if (q) biz.update('quotes', q.id, { status: inst.status === 'approved' ? '已通过' : '已驳回', instanceId: inst.id });
  });
}
```
必须接入的典型流程：
- CRM：f001 客户报备（通过→建客户/更新客户）、f003 报价审批（通过→报价已通过，可转合同）
- 合同：f004 合同审批（通过→草稿转执行中、生成项目可选）、f005 用印、f006 变更
- 项目：f007 立项（通过→项目激活）、f008 移交
- 采购：f009 采购申请（通过→可转订单）、f010 寻源、f011 供应商准入（通过→供应商合格）
- 客服：f012 投诉/工单处理（通过→工单关闭）
- 财务：f016 报销单（通过→已通过，可付款）、f017 付款申请
- 人事：f013 招聘需求（通过→岗位发布）、f014 面试安排、f015 在职证明
- 行政：f018~f022 出差/办公用品/用印/会议室/用车（通过→写入考勤/资产/会议室/车辆）

## 3. 业务页面脚手架 crud.js（强烈推荐）

```js
import { crudPage, openForm, flowTab, money, date, userTag } from '../core/crud.js';
import { Biz } from '../core/biz.js';

export default crudPage({
  key:'crm-customers', title:'客户中心', entity:'customers', permission:'crm',
  subtitle:'客户主数据、联系人、跟进记录与 360° 视图', searchKeys:['客户名称','客户经理'],
  stats:[{label:'客户总数',calc:(b)=>b.all('customers').length,icon:'users'},
         {label:'A 类客户',calc:(b)=>b.count('customers',{level:'A'}),icon:'award'}],
  filters:[{key:'level',label:'客户等级',options:['A','B','C']},{key:'status',label:'客户状态',options:['合作中','跟进中','潜在客户']}],
  columns:[{key:'name',title:'客户名称'},{key:'level',title:'等级',render:(r)=>UI.tag(r.level+'类','green')},...],
  createFields:[{key:'name',label:'客户名称',required:true},{key:'industry',label:'所属行业'},{key:'manager',label:'客户经理',type:'user',required:true}],
  detailTabs:[{key:'base',label:'基本信息',render:(r)=>...},{key:'flow',label:'审批流程',render:(r)=>flowTab(r)}],
  rowActions:[{label:'跟进',onClick:(r,ctx)=>{/* openForm 记录跟进→Biz.addFollowUp→ctx.refreshView() */}}],
});
```
`crudPage` 已内置：权限校验、统计卡、搜索、筛选、分页、新增/编辑表单（必填校验）、详情抽屉、多页签、删除确认、CSV 导出、审计。复杂业务页面可以用 Biz + openForm 自定义，但交互必须完整。

## 4. 运行时扩展模块（引擎团队）

- `assets/js/modules/form-runtime.js`（engine-flow 负责）：导出 `listForms()`, `getForm(key)`, `renderFormBody(def, values)`, `collectFormBody(root, def)`, `openDynamicForm(key, values, onSubmit)`。流程发起页（flow-collab）会动态 import 使用；表单设计器保存的定义通过 `Biz.saveFormDef(def)` 落库。
- `assets/js/modules/portal-runtime.js`（engine-portal 负责）：导出 `register(Biz)`，注册 `window.__portalRuntime = { render(ctx), mount(ctx, root) }`；工作桌面检测到 `Biz.db.portalConfig` 且有该运行时后渲染自定义门户布局。门户设计器通过 `Biz.savePortalConfig(cfg)` 保存。
- `assets/js/modules/analytics.js`（insights 负责，可选）：导出指标计算函数供报表/分析复用。
- 建模引擎记录：`Biz.modelApps()`、`Biz.saveModelApp(app)`、`Biz.modelRecords(appId,tableId)`、`Biz.addModelRecord/updateModelRecord/removeModelRecord`。

## 5. 硬性质量要求（逐条验收）

1. **真实数据**：页面所有数字/表格/图表/统计均由 Biz 实时计算；增删改后立即刷新并持久化（刷新浏览器仍在）。
2. **全链路流程**：业务单据必须能“发起审批 → 待办 → 审批/驳回/转办/加签 → 业务状态回写 → 通知 + 审计”。不允许“点一下只弹 toast”。
3. **跨模块联动**：报价→合同、合同→项目、项目→采购、合同→收款/开票、报销→预算、招聘→员工、工单→客户等关联可跳转/带出数据。
4. **表单校验**：必填、金额>0、日期合法、重复单据/会议冲突/预算超限等业务校验，错误 toast 明确。
5. **权限生效**：页面用 `permission`；不可见菜单/无权限页面要有兜底；切换演示角色后菜单和页面权限变化。
6. **导出/打印/附件/评论/操作日志**：至少各业务单据支持导出 CSV；详情提交操作写入 `Biz.audit`；通知进入消息中心。
7. **空态/加载/异常**：无数据空态、无权限提示、错误提示；不允许白屏或 console 报错。
8. **品牌一致**：中建数智平台，无旧品牌词，无 emoji，无“建设中/演示数据/假按钮”。
9. 每页自测：`node tools/shot.js <路由> /tmp/xxx.png` 输出 `ERRORS: none`；另用 puppeteer 脚本验证至少一条完整业务链路（创建→提交→审批→回写）。

## 6. 团队分工（本轮）

| 成员 | 负责路由/文件 | 核心深度 |
| --- | --- | --- |
| portal-sales | `/crm/customers` `/crm/opportunities` `/crm/quotes` `/service/tickets` + 市场/销售/客服门户 + `modules/crm.js` `modules/service.js` | 客户 360、跟进、商机管道、报价审批转合同、工单 SLA 全流程 |
| portal-ops | `/contracts` `/projects` + 合同/项目门户 + `modules/contract.js` `modules/project.js` | 合同全生命周期、收付款计划/开票/变更/风险；项目立项/任务/里程碑/工时/变更/验收 |
| portal-backoffice | `/purchase/center` `/suppliers` `/finance/center` `/admin/facility` + 采购/财务/行政门户 + `modules/purchase.js` `modules/finance.js` `modules/admin.js` | 采购申请→比价→订单→收货→付款；供应商准入/评级；报销/预算/发票/收付款；会议冲突/资产/车辆/访客 |
| platform-admin | `/platform/*` + `/hr/center` + 人事门户 + 共享中心 + `modules/hr.js` | 权限/组织真实生效；审计中心；系统设置与导入导出；招聘→面试→offer→入职、考勤、绩效 |
| insights | `/reports` `/analysis/customer` `/analysis/sales` `/business-process` + `modules/analytics.js` | 全部报表/分析从 Biz 实时计算，可筛选/下钻/导出，经营看板与流程效率真实数据 |
| flow-collab | `/workflow` `/workflow/task/:id` `/knowledge` + overlays | 流程引擎完整操作、动态表单、流程监控；知识文档版本/权限；全局搜索/通知/AI 实时数据 |
| engine-flow | `/engine` `/engine/flow-designer` `/engine/form-designer` + `modules/form-runtime.js` | 设计器 ↔ 运行时闭环：发布流程定义可在流程中心发起并流转；表单定义可在发起时渲染 |
| engine-portal | `/engine/portal-designer` `/engine/model-designer` `/model/runtime` + `modules/portal-runtime.js` | 门户配置真实应用到工作桌面；建模数据表→记录 CRUD 运行时；集成中心真实同步日志 |

> 详细任务以共享任务书为准。完成后 `send_message` 给 lead：路由、文件、截图、业务链路验证结果、已知问题。不要修改 `core/*`（biz/crud 已提供全部通用能力，如缺能力先报告 Lead）。
