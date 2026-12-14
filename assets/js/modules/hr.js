/* ============================================================
   业务域模块 · 人事 / 组织 / 集成 / 审计（深度功能版）
   - 本域种子数据（幂等） / 流程完成回调 / 全局水印
   - 由 app.js 启动时 import 并执行 register(Biz)
   ============================================================ */
import { Biz } from '../core/biz.js';
import { store } from '../core/store.js';
import { icon } from '../core/icons.js';
import { DEPARTMENTS } from '../core/db.js';
import * as UI from '../core/ui.js';

const clone = (o) => JSON.parse(JSON.stringify(o));
const uid = (p = 'id') => p + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const pad = (n) => String(n).padStart(2, '0');
const day = (offset = 0) => { const d = new Date(); d.setDate(d.getDate() + offset); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const fmtNow = () => `${day(0)} ${pad(new Date().getHours())}:${pad(new Date().getMinutes())}`;

/* ---------------- 种子标记（幂等） ---------------- */
function seedFlags(biz) {
  if (!biz.db.meta) biz.db.meta = {};
  if (!biz.db.meta.flags) biz.db.meta.flags = {};
  return biz.db.meta.flags;
}

/* ============================================================
   1. 人事 / 组织种子
   ============================================================ */
function migrateHrData(biz) {
  const db = biz.db;
  const names = new Set((db.employees || []).map(e => e.name));
  let changed = false;
  (db.resumes || []).forEach(r => {
    if (r.status === '已发 offer' && names.has(r.name)) { r.status = '面试通过'; changed = true; }
  });
  if (changed) biz.persist();
}

export function ensureHrSeed(biz = Biz) {
  const flags = seedFlags(biz);
  if (flags.hr) { migrateHrData(biz); return; }
  flags.hr = true;
  const db = biz.db;

  /* 部门 */
  if (!db.departments) db.departments = clone(DEPARTMENTS);

  /* 标准岗位 */
  if (!db.posts) {
    db.posts = [
      { id: 'post01', name: '业务经理', code: 'POST-BM-01', dept: '数字化管理部', level: 'P7', duty: '数字化需求统筹、平台运营与推广', status: '启用' },
      { id: 'post02', name: '客户经理', code: 'POST-AM-01', dept: '市场营销部', level: 'P6', duty: '客户关系维护、商机挖掘与客户报备', status: '启用' },
      { id: 'post03', name: '项目经理', code: 'POST-PM-01', dept: '项目管理部', level: 'P7', duty: '项目全生命周期管理、进度与成本管控', status: '启用' },
      { id: 'post04', name: '采购专员', code: 'POST-PU-01', dept: '采购管理部', level: 'P5', duty: '采购寻源、询比价、订单执行与对账', status: '启用' },
      { id: 'post05', name: '财务专员', code: 'POST-FN-01', dept: '财务资金部', level: 'P5', duty: '费用审核、资金结算与财务凭证处理', status: '启用' },
      { id: 'post06', name: '人事专员', code: 'POST-HR-01', dept: '人力资源部', level: 'P5', duty: '招聘、入转调离、考勤与薪酬核算', status: '启用' },
      { id: 'post07', name: '行政专员', code: 'POST-AD-01', dept: '行政服务部', level: 'P4', duty: '办公用品、会议室、用车与后勤保障', status: '启用' },
      { id: 'post08', name: '产品经理', code: 'POST-PD-01', dept: '数据智能中心', level: 'P7', duty: '产品规划、需求分析与版本迭代', status: '启用' },
      { id: 'post09', name: '实施顾问', code: 'POST-IM-01', dept: '项目管理部', level: 'P6', duty: '需求调研、方案配置与上线培训', status: '启用' },
      { id: 'post10', name: '销售经理', code: 'POST-SM-01', dept: '销售管理部', level: 'P7', duty: '区域销售目标达成与大客户经营', status: '启用' },
      { id: 'post11', name: '客服专员', code: 'POST-CS-01', dept: '客户服务部', level: 'P4', duty: '工单受理、客户回访与满意度维护', status: '启用' },
      { id: 'post12', name: '招聘主管', code: 'POST-RC-01', dept: '人力资源部', level: 'P7', duty: '招聘渠道管理、面试组织与人才库运营', status: '启用' },
      { id: 'post13', name: '测试工程师', code: 'POST-QA-01', dept: '数据智能中心', level: 'P5', duty: '测试方案设计、缺陷跟踪与质量保障', status: '启用' }
    ];
  }

  /* 员工档案增强 */
  db.employees.forEach((e, i) => {
    e.employeeNo = e.employeeNo || 'YG2026' + String(100 + i);
    e.status = e.status || '在职';
    e.changes = e.changes || [];
    if (!e.contract) e.contract = { type: '固定期限劳动合同', start: e.joinDate || day(-600), end: e.contractEnd || day(200 + i * 10), status: '履行中' };
    if (!e.education) e.education = ['本科', '硕士'][i % 2];
    if (!e.idCard) e.idCard = '31010119' + (85 + (i % 10)) + '0' + (10 + (i % 20)) + '1234';
    if (!e.emergency) e.emergency = { name: '紧急联系人', phone: '139****' + (3000 + i) };
  });

  /* 招聘岗位补充 */
  if (db.jobs.length < 8) {
    db.jobs.push(
      { id: 'job6', title: '智能建造产品经理', dept: '数据智能中心', headcount: 2, hired: 0, requirements: '本科及以上，具备建筑行业数字化产品经验。', status: '招聘中', salary: '22-35K', publishAt: day(-12), resumes: 18, code: 'ZP2026007' },
      { id: 'job7', title: '大客户销售经理', dept: '销售管理部', headcount: 3, hired: 0, requirements: '5 年以上建筑行业大客户销售经验，资源整合能力强。', status: '招聘中', salary: '20-30K+提成', publishAt: day(-8), resumes: 26, code: 'ZP2026008' }
    );
  }
  db.jobs.forEach((j, i) => {
    j.code = j.code || 'ZP2026' + pad(1 + i);
    j.status = j.status || '招聘中';
    j.hired = j.hired || 0;
    j.publishAt = j.publishAt || day(-20 + i * 2);
  });

  /* 简历补充 */
  const extraResumes = [
    { name: '许嘉禾', gender: '男', age: 28, education: '硕士研究生', exp: '4 年', city: '上海', channel: '猎聘网', post: '智能建造产品经理', match: 92, status: '面试中', jobId: 'job6', phone: '136****7011', email: 'xujiahe@cand.demo', expected: '25-30K' },
    { name: '潘雨桐', gender: '女', age: 26, education: '本科', exp: '3 年', city: '北京', channel: 'BOSS直聘', post: '大客户销售经理', match: 88, status: '待筛选', jobId: 'job7', phone: '136****7012', email: 'panyutong@cand.demo', expected: '20-28K' },
    { name: '葛俊熙', gender: '男', age: 30, education: '本科', exp: '6 年', city: '深圳', channel: '内推', post: '实施顾问', match: 85, status: '已发 offer', jobId: 'job3', phone: '136****7013', email: 'gejunxi@cand.demo', expected: '18-24K' },
    { name: '童雅琴', gender: '女', age: 25, education: '硕士研究生', exp: '2 年', city: '杭州', channel: '官网投递', post: 'HRBP', match: 80, status: '已入职', jobId: 'job5', phone: '136****7014', email: 'tongyaqin@cand.demo', expected: '14-18K' }
  ];
  extraResumes.forEach((r, i) => {
    db.resumes.push({
      ...r, id: 'rs' + (6 + i), applyAt: day(-10 + i * 2),
      interviews: r.status === '面试中' ? [{ id: 'it' + (10 + i), round: '专业面试', interviewer: '周婉婷', time: day(1) + ' 10:00', result: '待面试' }] : []
    });
  });
  db.resumes.forEach((r, i) => { r.match = r.match || 80 + (i % 15); r.status = r.status || '待筛选'; r.applyAt = r.applyAt || day(-15 + i); });

  /* 人事扩展数据 */
  db.hr = db.hr || {};
  db.hr.offers = db.hr.offers || [
    { id: 'of01', resumeId: 'rs9', name: '葛俊熙', post: '实施顾问', dept: '项目管理部', salary: '18-24K', status: '已发放', time: day(-3) },
    { id: 'of02', resumeId: 'rs10', name: '童雅琴', post: 'HRBP', dept: '人力资源部', salary: '14-18K', status: '已入职', time: day(-8) }
  ];
  db.hr.certificates = db.hr.certificates || [
    { id: 'cert01', employee: '陈一凡', purpose: '签证办理', language: '中英文', status: '已开具', time: day(-6), code: 'ZM2026001' },
    { id: 'cert02', employee: '林俊豪', purpose: '银行贷款', language: '中文', status: '已开具', time: day(-2), code: 'ZM2026002' }
  ];
  db.hr.interviewRecords = db.hr.interviewRecords || [
    { id: 'ir01', resumeId: 'rs1', candidate: '贺洋', round: '技术面试', interviewer: '周婉婷', time: day(0) + ' 14:00', result: '待面试', post: '高级 Java 开发工程师' },
    { id: 'ir02', resumeId: 'rs4', candidate: '段默然', round: 'HR 面试', interviewer: '周婉婷', time: day(1) + ' 10:30', result: '待面试', post: '实施顾问' }
  ];

  /* 考勤补充：近 8 天其他员工记录 */
  const existing = new Set(db.attendance.map(a => a.user + '|' + a.date));
  const staff = db.employees.filter(e => e.status === '在职').slice(0, 20);
  for (let d = 0; d < 8; d++) {
    const date = day(-d);
    const wd = new Date(date).getDay();
    if (wd === 0 || wd === 6) continue;
    staff.forEach((e, i) => {
      const key = e.name + '|' + date;
      if (existing.has(key)) return;
      const late = (i + d) % 11 === 3;
      db.attendance.push({
        id: uid('att'), user: e.name, date,
        clockIn: late ? '09:' + pad(12 + ((i + d) % 20)) : '08:' + pad(40 + ((i * 3 + d) % 19)),
        clockOut: '18:' + pad(5 + ((i + d) % 40)),
        status: late ? '迟到' : '正常', hours: late ? 7.5 : 8.2, location: '上海市闵行区中建大厦', source: '系统同步'
      });
    });
  }

  /* 绩效补充：覆盖更多员工 + 上一周期 */
  const haveP = new Set(db.performance.map(p => p.employeeId));
  db.employees.slice(0, 22).forEach((e, i) => {
    if (haveP.has(e.id)) return;
    db.performance.push({
      id: 'pf' + (100 + i), employeeId: e.id, name: e.name, dept: e.dept, cycle: '2026 Q4',
      selfScore: 80 + (i % 12), managerScore: null, finalScore: null, level: '--', status: '待评分', reviewer: '周婉婷', createdAt: day(-15 + i)
    });
  });
  db.performance.forEach((p, i) => {
    p.cycle = p.cycle || '2026 Q4';
    p.reviewer = p.reviewer || '周婉婷';
    p.createdAt = p.createdAt || day(-20 + i);
  });
  if (!db.performance.some(p => p.cycle === '2026 Q3')) {
    db.employees.slice(0, 10).forEach((e, i) => {
      const finalScore = +(82 + (i % 14) + 0.5).toFixed(1);
      db.performance.push({
        id: 'pfq3' + i, employeeId: e.id, name: e.name, dept: e.dept, cycle: '2026 Q3',
        selfScore: 80 + (i % 10), managerScore: 80 + (i % 12), finalScore,
        level: finalScore >= 90 ? 'A' : finalScore >= 85 ? 'B+' : 'B', status: '已评分', reviewer: '周婉婷', comment: '季度目标达成良好。', createdAt: day(-100 + i)
      });
    });
  }

  migrateHrData(biz);
  biz.persist();
}

/* ============================================================
   2. 集成中心种子
   ============================================================ */
export function ensureIntegrationSeed(biz = Biz) {
  const flags = seedFlags(biz);
  if (flags.integration) return;
  flags.integration = true;
  const db = biz.db;
  db.integrations = db.integrations || { connectors: [], apis: [], logs: [], datasources: [] };
  const it = db.integrations;
  const connectors = [
    { id: 'sap', name: 'SAP ERP', type: '核心 ERP 系统', icon: 'server', color: 'blue', status: '已连接', endpoint: 'https://demo.com/api/v2', auth: 'OAuth2', calls: 2148, avg: 186, lastTest: day(-1) + ' 18:20', desc: '采购订单、供应商主数据双向同步' },
    { id: 'nc', name: '财务 NC', type: '财务核算系统', icon: 'banknote', color: 'green', status: '已连接', endpoint: 'https://demo.com/ws', auth: 'AppKey + Secret', calls: 1286, avg: 212, lastTest: day(-1) + ' 18:15', desc: '会计凭证、费用报销单推送与回传' },
    { id: 'hr', name: 'HR 系统', type: '人力资源系统', icon: 'users', color: 'cyan', status: '已连接', endpoint: 'https://demo.com/openapi', auth: 'OAuth2', calls: 862, avg: 145, lastTest: day(-2) + ' 09:40', desc: '组织架构、人员信息、岗位数据同步' },
    { id: 'ding', name: '钉钉', type: '协同办公平台', icon: 'message-square', color: 'blue', status: '已连接', endpoint: 'https://oapi.dingtalk.com', auth: 'AppKey + Secret', calls: 1542, avg: 96, lastTest: day(-1) + ' 17:02', desc: '待办推送、审批结果通知、组织通讯录' },
    { id: 'wx', name: '企业微信', type: '协同办公平台', icon: 'send', color: 'teal', status: '已连接', endpoint: 'https://qyapi.weixin.qq.com', auth: 'CorpSecret', calls: 1268, avg: 88, lastTest: day(-1) + ' 16:35', desc: '应用消息、流程提醒、扫码登录' },
    { id: 'sign', name: '电子签章', type: '合同签署服务', icon: 'file-signature', color: 'purple', status: '已连接', endpoint: 'https://demo.com/api', auth: '双向 TLS 证书', calls: 386, avg: 368, lastTest: day(-3) + ' 11:26', desc: '合同在线签署、用印回执与存证' },
    { id: 'sms', name: '短信网关', type: '消息服务', icon: 'smartphone', color: 'orange', status: '已连接', endpoint: 'https://demo.com/api/v1', auth: 'AppKey + Secret', calls: 624, avg: 74, lastTest: day(-1) + ' 15:12', desc: '验证码、审批提醒、风险预警短信' },
    { id: 'invoice', name: '发票云', type: '财务税务服务', icon: 'receipt', color: 'gold', status: '异常', endpoint: 'https://demo.com/api', auth: 'OAuth2', calls: 0, avg: 0, lastTest: day(-1) + ' 10:08', desc: '发票 OCR 识别、验真与进项归集', error: '网关超时（504），请检查授权凭证' },
    { id: 'sso', name: '单点登录', type: '身份认证服务', icon: 'key-round', color: 'gray', status: '未连接', endpoint: 'https://demo.com/api', auth: 'SAML 2.0', calls: 0, avg: 0, lastTest: '', desc: 'SAML / OAuth2 统一身份认证对接' }
  ];
  const apis = [
    { id: 'api01', name: 'SAP 采购订单同步', code: 'INT-SAP-PO-001', type: 'SAP RFC', method: 'POST', url: 'https://demo.com/api/po/sync', status: '启用', avg: 186, calls: 2148, owner: '陈一凡' },
    { id: 'api02', name: '财务 NC 凭证推送', code: 'INT-NC-VOUCHER-002', type: 'WebService', method: 'POST', url: 'https://demo.com/ws/voucher', status: '启用', avg: 212, calls: 1286, owner: '陈一凡' },
    { id: 'api03', name: 'HR 组织人员同步', code: 'INT-HR-ORG-003', type: 'REST API', method: 'GET', url: 'https://demo.com/openapi/org/users', status: '启用', avg: 145, calls: 862, owner: '周婉婷' },
    { id: 'api04', name: '钉钉待办推送', code: 'INT-DING-TODO-004', type: 'REST API', method: 'POST', url: 'https://oapi.dingtalk.com/topapi/workrecord', status: '启用', avg: 96, calls: 1542, owner: '陈一凡' },
    { id: 'api05', name: '企业微信消息推送', code: 'INT-WX-MSG-005', type: 'REST API', method: 'POST', url: 'https://qyapi.weixin.qq.com/cgi-bin/message', status: '启用', avg: 88, calls: 1268, owner: '陈一凡' },
    { id: 'api06', name: '电子签章用印回调', code: 'INT-SIGN-CB-006', type: 'REST API', method: 'POST', url: 'https://demo.com/api/callback/seal', status: '启用', avg: 368, calls: 386, owner: '邵俊杰' },
    { id: 'api07', name: '短信网关验证码', code: 'INT-SMS-CODE-007', type: 'REST API', method: 'POST', url: 'https://demo.com/api/v1/send', status: '启用', avg: 74, calls: 624, owner: '陈一凡' },
    { id: 'api08', name: '发票云 OCR 识别', code: 'INT-INV-OCR-008', type: 'REST API', method: 'POST', url: 'https://demo.com/api/ocr', status: '异常', avg: 0, calls: 0, owner: '高远志' },
    { id: 'api09', name: '单点登录票据校验', code: 'INT-SSO-TICKET-009', type: 'WebService', method: 'POST', url: 'https://demo.com/api/ticket/validate', status: '停用', avg: 0, calls: 0, owner: '陈一凡' },
    { id: 'api10', name: 'BIM 模型文件同步', code: 'INT-BIM-FILE-010', type: '文件交换', method: 'SFTP', url: 'sftp://demo.com/models', status: '启用', avg: 1420, calls: 96, owner: '许博文' },
    { id: 'api11', name: '供应商主数据同步', code: 'INT-SUP-MDM-011', type: 'SAP RFC', method: 'POST', url: 'https://demo.com/api/supplier', status: '启用', avg: 254, calls: 342, owner: '苏婉清' },
    { id: 'api12', name: '项目进度数据上报', code: 'INT-PRJ-PROG-012', type: '消息队列', method: 'PUB', url: 'kafka://demo.com/project/progress', status: '启用', avg: 36, calls: 1086, owner: '许博文' }
  ];
  const datasources = [
    { id: 'ds01', name: 'SAP HANA 生产库', type: 'SAP HANA', icon: 'database', color: 'blue', status: '正常', tables: 286, last: day(0) + ' 18:20', desc: '采购、库存、供应商主数据', host: 'demo.com:30015' },
    { id: 'ds02', name: '平台业务库', type: 'MySQL 8.0', icon: 'server', color: 'green', status: '正常', tables: 142, last: day(0) + ' 18:22', desc: '门户、流程、合同、项目业务数据', host: 'demo.com:3306' },
    { id: 'ds03', name: '财务核算库', type: 'Oracle 19c', icon: 'banknote', color: 'cyan', status: '正常', tables: 96, last: day(0) + ' 18:15', desc: '凭证、总账、资金与费用数据', host: 'demo.com:1521' },
    { id: 'ds04', name: '报表分析库', type: '达梦 DM8', icon: 'bar-chart-3', color: 'purple', status: '正常', tables: 68, last: day(0) + ' 18:10', desc: '经营分析、口径汇总与指标模型', host: 'demo.com:5236' },
    { id: 'ds05', name: '缓存与会话库', type: 'Redis 7', icon: 'zap', color: 'orange', status: '正常', tables: 0, last: day(0) + ' 18:24', desc: '登录会话、待办缓存与令牌', host: 'demo.com:6379' },
    { id: 'ds06', name: '附件对象存储', type: 'MinIO / OSS', icon: 'cloud', color: 'teal', status: '正常', tables: 0, last: day(0) + ' 18:18', desc: '合同附件、BIM 模型与影像资料', host: 'demo.com:9000' }
  ];
  /* 近 7 日日志（供调用趋势图与同步日志使用） */
  const logs = [];
  const taskPools = [
    { task: 'SAP 采购订单增量同步', source: 'SAP ERP', kind: '数据同步' },
    { task: '财务 NC 凭证批量推送', source: '财务 NC', kind: '数据同步' },
    { task: 'HR 组织人员全量同步', source: 'HR 系统', kind: '数据同步' },
    { task: '钉钉待办状态回写', source: '钉钉', kind: '数据同步' },
    { task: '企业微信通讯录同步', source: '企业微信', kind: '数据同步' },
    { task: '电子签章用印回执同步', source: '电子签章', kind: '数据同步' },
    { task: '发票云 OCR 结果拉取', source: '发票云', kind: '数据同步' },
    { task: '项目进度数据上报', source: '项目管理系统', kind: '数据同步' }
  ];
  for (let d = 6; d >= 0; d--) {
    const count = d === 0 ? 5 : 4;
    for (let i = 0; i < count; i++) {
      const t = taskPools[(d * 3 + i) % taskPools.length];
      const failed = (d === 1 && i === 2) || (d === 2 && i === 3);
      const partial = d === 3 && i === 1;
      const cnt = failed ? 0 : partial ? 46 : 32 + ((d * 7 + i * 13) % 180);
      logs.push({
        id: uid('ilog'), type: t.kind, task: t.task, source: t.source,
        time: day(-d) + ' ' + pad(17 - i * 2) + ':' + pad((d * 11 + i * 7) % 60),
        result: failed ? '失败' : partial ? '部分成功' : '成功', count: cnt,
        cost: failed ? '30.0s' : (0.6 + ((d + i) % 9) * 0.4).toFixed(1) + 's',
        calls: failed ? 1 : 40 + ((d * 13 + i * 17) % 160), date: day(-d)
      });
    }
  }
  it.connectors = connectors;
  it.apis = apis;
  it.datasources = datasources;
  it.logs = logs;
  it.tasks = [
    { id: 'task01', name: 'SAP 供应商主数据同步', source: 'SAP ERP', target: 'suppliers', desc: '从 SAP ERP 同步供应商主数据，新增/更新合格供应商', schedule: '每日 02:00', status: '正常' },
    { id: 'task02', name: '财务付款单推送', source: '财务 NC', target: 'payments', desc: '将已审批通过的报销单推送至财务 NC 生成付款单', schedule: '每小时', status: '正常' },
    { id: 'task03', name: 'HR 组织人员同步', source: 'HR 系统', target: 'employees', desc: '同步组织架构、人员与岗位信息到平台员工档案', schedule: '每日 06:00', status: '正常' },
    { id: 'task04', name: '发票云发票拉取', source: '发票云', target: 'invoices', desc: '拉取发票云已验真发票并关联合同与报销单', schedule: '每 30 分钟', status: '异常' }
  ];
  biz.persist();
}

/* ============================================================
   3. 审计历史种子（近 14 天，供筛选/图表）
   ============================================================ */
export function ensureAuditSeed(biz = Biz) {
  const flags = seedFlags(biz);
  if (flags.auditHist) return;
  flags.auditHist = true;
  const db = biz.db;
  const employees = db.employees || [];
  const names = employees.length ? employees.map(e => e.name) : ['陈一凡', '林俊豪', '周婉婷', '高远志', '苏婉清'];
  const actions = [
    ['登录', '通过账号密码登录中建数智平台'], ['审批', '同意「采购申请」流程'], ['新增', '新增客户档案'],
    ['修改', '更新项目进度'], ['导出', '导出客户清单'], ['权限', '更新角色权限配置'],
    ['系统设置', '更新平台主题与水印配置'], ['集成', '测试连接器'], ['考勤', '上班打卡'],
    ['招聘', '安排候选人面试'], ['流程', '发起「费用报销单」流程'], ['财务', '登记合同收款']
  ];
  const hasHistory = db.audit.some(a => a.id && String(a.id).startsWith('ASH'));
  if (!hasHistory) {
    const list = [];
    for (let d = 13; d >= 0; d--) {
      const n = d === 0 ? 6 : 3;
      for (let i = 0; i < n; i++) {
        const [action, detail] = actions[(d * 5 + i * 3) % actions.length];
        const date = day(-d);
        list.push({
          id: 'ASH' + d + '-' + i, time: date + ' ' + pad(8 + ((d + i) % 10)) + ':' + pad((d * 17 + i * 11) % 60),
          user: names[(d + i) % names.length], role: ['系统管理员', '部门主管', '普通用户', '人事专员', '财务专员'][(d + i) % 5],
          action, detail, ip: '10.18.' + (20 + ((d * 3 + i) % 180)) + '.' + (10 + i), handled: false
        });
      }
    }
    db.audit = [...db.audit, ...list];
    biz.persist();
  }
}

/* ============================================================
   4. 全局水印（真实应用到全站，可关闭）
   ============================================================ */
export function normalizeWatermarkText(text) {
  const t = String(text || '').trim();
  if (!t || t.includes('演示环境')) return '中建数智平台 · 内部资料';
  return t;
}
let lastWmSig = '';
export function applyWatermark(settings = store.state.settings) {
  let layer = document.querySelector('.zj-watermark-layer');
  if (!settings.watermark) { lastWmSig = ''; if (layer) layer.remove(); return; }
  const text = normalizeWatermarkText(settings.watermarkText);
  const opacity = Math.max(0.03, Math.min(0.6, Number(settings.watermarkOpacity != null ? settings.watermarkOpacity : 8) / 100));
  const angle = Number(String(settings.watermarkAngle || 18).replace('°', '')) || 18;
  const sig = text + '|' + opacity + '|' + angle;
  if (sig === lastWmSig && layer) return;
  lastWmSig = sig;
  if (!layer) {
    layer = document.createElement('div');
    layer.className = 'zj-watermark-layer';
    document.body.appendChild(layer);
  }
  layer.style.opacity = String(opacity);
  const tiles = Array.from({ length: 60 }).map(() => `<span>${UI.esc(text)}</span>`).join('');
  layer.innerHTML = `<div class="zj-watermark-grid" style="transform:rotate(-${angle}deg)">${tiles}</div>`;
}

/* ============================================================
   5. 业务动作（供人事中心 / 人事门户 / 共享中心复用）
   ============================================================ */
export function todayStr() { return day(0); }
export function isActiveEmployee(e) { return !!e && ['在职', '试用期'].includes(e.status); }
export function fmtNowStr() { return fmtNow(); }

export function jobOptions() {
  return Biz.all('jobs').map(j => ({ value: j.id, label: `${j.title}（${j.dept}）` }));
}

/** 发起招聘需求流程 f013，通过后发布岗位 */
export function startRecruitFlow(data) {
  const job = Biz.create('jobs', {
    title: data.title, dept: data.dept, headcount: Number(data.headcount) || 1, hired: 0,
    requirements: data.requirements || '', salary: data.salary || '', status: '审批中',
    publishAt: '', resumes: 0, code: 'ZP' + new Date().getFullYear() + String(Biz.all('jobs').length + 1).padStart(3, '0')
  });
  const inst = Biz.startFlow('f013', {
    title: '招聘需求申请：' + job.title,
    form: { post: job.title, dept: job.dept, headcount: job.headcount, salary: job.salary, requirements: job.requirements },
    related: { entity: 'jobs', id: job.id }
  });
  Biz.update('jobs', job.id, { instanceId: inst.id });
  Biz.audit('招聘', `发起招聘需求「${job.title}」并提交审批`);
  return { job, inst };
}

/** 安排面试：写入面试记录 + 发起 f014 审批 */
export function arrangeInterview(resume, payload) {
  const conflict = findInterviewConflict(payload.interviewer, payload.time);
  if (conflict) throw new Error(`面试官 ${payload.interviewer} 在 ${conflict.time} 已有面试安排（${conflict.candidate}），请间隔 1 小时以上`);
  const interview = { id: uid('itv'), round: payload.round || '专业面试', interviewer: payload.interviewer, time: payload.time, result: '待面试', mode: payload.mode || '现场面试', note: payload.note || '' };
  Biz.update('resumes', resume.id, { status: '面试中', interviews: [...(resume.interviews || []), interview] });
  const hr = Biz.db.hr;
  hr.interviewRecords.unshift({ id: interview.id, resumeId: resume.id, candidate: resume.name, round: interview.round, interviewer: interview.interviewer, time: interview.time, result: '待面试', post: resume.post });
  Biz.persist();
  const inst = Biz.startFlow('f014', {
    title: '面试安排：' + resume.name + '（' + interview.round + '）',
    form: { candidate: resume.name, post: resume.post, round: interview.round, interviewer: interview.interviewer, time: interview.time },
    related: { entity: 'resumes', id: resume.id }
  });
  Biz.update('resumes', resume.id, { instanceId: inst.id });
  Biz.audit('招聘', `安排面试：${resume.name} · ${interview.time} · 面试官 ${interview.interviewer}`);
  Biz.notify({ type: '待办', title: `面试安排待审批：${resume.name}`, detail: `${interview.round} · ${interview.time} · 面试官 ${interview.interviewer}`, link: '/hr/center', to: interview.interviewer });
  return { interview, inst };
}

export function findInterviewConflict(interviewer, time) {
  const target = new Date(String(time).replace(/-/g, '/')).getTime();
  if (isNaN(target)) throw new Error('面试时间格式不正确');
  const records = [];
  Biz.all('resumes').forEach(r => (r.interviews || []).forEach(i => records.push({ ...i, candidate: r.name })));
  (Biz.db.hr?.interviewRecords || []).forEach(i => records.push(i));
  return records.find(i => i.interviewer === interviewer && i.result === '待面试' && i.time !== time && Math.abs(new Date(String(i.time).replace(/-/g, '/')).getTime() - target) < 3600000);
}

/** 面试结果登记 */
export function recordInterviewResult(interviewId, result, score, comment) {
  const resume = Biz.all('resumes').find(r => (r.interviews || []).some(i => i.id === interviewId));
  if (resume) {
    resume.interviews = resume.interviews.map(i => i.id === interviewId ? { ...i, result, score, comment, recordedAt: fmtNow() } : i);
    Biz.persist();
    if (result === '通过') Biz.update('resumes', resume.id, { status: '面试通过' });
    else if (result === '淘汰') Biz.update('resumes', resume.id, { status: '未通过' });
  }
  const rec = (Biz.db.hr.interviewRecords || []).find(i => i.id === interviewId);
  if (rec) { rec.result = result; rec.score = score; rec.comment = comment; Biz.persist(); }
  Biz.audit('招聘', `面试结果登记：${(resume || {}).name || interviewId} · ${result}${score ? ' · 评分 ' + score : ''}`);
  return true;
}

/** 发 offer */
export function sendOffer(resume) {
  Biz.update('resumes', resume.id, { status: '已发 offer' });
  const job = Biz.get('jobs', resume.jobId) || {};
  const offer = { id: uid('of'), resumeId: resume.id, name: resume.name, post: resume.post, dept: job.dept || '人力资源部', salary: resume.expected || '18-25K', status: '已发放', time: todayStr() };
  Biz.db.hr.offers.unshift(offer);
  Biz.audit('招聘', `向 ${resume.name} 发放录用通知（${resume.post}）`);
  Biz.notify({ type: '人事', title: `Offer 已发放：${resume.name}`, detail: `${resume.post} · 期望薪资 ${resume.expected || '面议'}，待候选人确认入职`, link: '/hr/center' });
  return offer;
}

/** offer 录用入职：生成员工档案 */
export function hireResume(resume, extra = {}) {
  const job = Biz.get('jobs', resume.jobId) || {};
  const exists = Biz.all('employees').find(e => e.email === resume.email || e.name === resume.name);
  if (exists) throw new Error('该候选人已存在员工档案：' + exists.name);
  const emp = Biz.create('employees', {
    userId: 'u9' + String(Biz.all('employees').length + 1).padStart(2, '0'),
    name: resume.name, loginId: 'staff' + String(Biz.all('employees').length + 1),
    dept: extra.dept || job.dept || '人力资源部', post: extra.post || resume.post,
    role: extra.role || '普通用户', phone: resume.phone, email: resume.email,
    joinDate: extra.joinDate || todayStr(), status: '在职', employeeNo: 'YG2026' + String(100 + Biz.all('employees').length),
    contractEnd: day(365), education: resume.education || '本科',
    changes: [{ id: uid('chg'), type: '入职', from: '', to: extra.post || resume.post, date: todayStr(), reason: '招聘录用', operator: Biz.currentUser().name }],
    contract: { type: '固定期限劳动合同', start: todayStr(), end: day(365), status: '履行中' }
  });
  Biz.update('resumes', resume.id, { status: '已入职', employeeId: emp.id });
  const offer = (Biz.db.hr.offers || []).find(o => o.resumeId === resume.id || o.name === resume.name);
  if (offer) { offer.status = '已入职'; Biz.persist(); }
  const j = Biz.get('jobs', resume.jobId);
  if (j) Biz.update('jobs', j.id, { hired: (j.hired || 0) + 1 });
  Biz.audit('人事', `候选人 ${resume.name} 录用入职，生成员工档案 ${emp.employeeNo}`);
  Biz.notify({ type: '人事', title: `新员工入职：${emp.name}`, detail: `${emp.dept} · ${emp.post}，请人事专员办理入职手续`, link: '/hr/center' });
  return emp;
}

/** 在职证明流程 f015 */
export function startCertificateFlow(employeeName, purpose, language) {
  const inst = Biz.startFlow('f015', {
    title: '员工在职证明：' + employeeName + '（' + purpose + '）',
    form: { employee: employeeName, purpose, language, applyDate: todayStr() },
    related: { entity: 'employees', id: (Biz.all('employees').find(e => e.name === employeeName) || {}).id }
  });
  Biz.audit('人事', `发起在职证明申请：${employeeName} · ${purpose}`);
  return inst;
}

/** 通用办事流程发起（共享中心使用） */
export function startServiceFlow(flowKey, title, form = {}) {
  const inst = Biz.startFlow(flowKey, { title, form });
  Biz.audit('行政', `发起办事流程：${title}`);
  return inst;
}

/* ============================================================
   6. 流程完成回调
   ============================================================ */
export function register(biz) {
  biz.seedOnce('platform-admin-domain', (b) => {
    ensureHrSeed(b);
    ensureIntegrationSeed(b);
    ensureAuditSeed(b);
  });
  // 登录后应用已保存的全局水印（登录页不显示水印），设置变更时实时同步
  try {
    if (store.user) applyWatermark(store.state.settings);
    store.subscribe((st) => {
      try { if (st.user) applyWatermark(st.settings || store.state.settings); } catch (e) { /* ignore */ }
    });
  } catch (e) { /* ignore */ }

  biz.onFlowComplete('f013', (inst, b) => {
    const job = inst.related && b.get('jobs', inst.related.id);
    if (!job) return;
    if (inst.status === 'approved') {
      b.update('jobs', job.id, { status: '招聘中', publishAt: todayStr(), instanceId: inst.id });
      b.notify({ type: '人事', title: `岗位已发布：${job.title}`, detail: `${job.dept} · 招聘 ${job.headcount} 人，已同步至招聘渠道`, link: '/hr/center' });
      b.audit('招聘', `招聘需求审批通过，岗位发布：${job.title}`);
    } else if (inst.status === 'rejected') {
      b.update('jobs', job.id, { status: '已驳回', instanceId: inst.id });
      b.audit('招聘', `招聘需求被驳回：${job.title}`);
    }
  });

  biz.onFlowComplete('f014', (inst, b) => {
    const resume = inst.related && b.get('resumes', inst.related.id);
    if (!resume) return;
    const form = inst.form || {};
    if (inst.status === 'approved') {
      b.db.hr.interviewRecords = (b.db.hr.interviewRecords || []).map(i => i.resumeId === resume.id && i.time === form.time ? { ...i, result: '待面试', approved: true } : i);
      b.persist();
      b.notify({ type: '人事', title: `面试安排已确认：${resume.name}`, detail: `${form.round || '专业面试'} · ${form.time} · 面试官 ${form.interviewer}`, link: '/hr/center', to: form.interviewer });
      b.audit('招聘', `面试安排审批通过：${resume.name} · ${form.time}`);
    } else if (inst.status === 'rejected') {
      b.audit('招聘', `面试安排被驳回：${resume.name}`);
    }
  });

  biz.onFlowComplete('f015', (inst, b) => {
    if (inst.status !== 'approved') return;
    const form = inst.form || {};
    const cert = {
      id: uid('cert'), code: 'ZM' + new Date().getFullYear() + String((b.db.hr.certificates || []).length + 1).padStart(3, '0'),
      employee: form.employee || inst.initiator, purpose: form.purpose || '在职证明', language: form.language || '中文',
      status: '已开具', time: todayStr(), instanceId: inst.id
    };
    b.db.hr.certificates = b.db.hr.certificates || [];
    b.db.hr.certificates.unshift(cert);
    b.persist();
    b.notify({ type: '人事', title: `在职证明已开具：${cert.employee}`, detail: `${cert.purpose} · ${cert.language}，可在共享中心下载`, link: '/shared' });
    b.audit('人事', `在职证明开具：${cert.employee} · ${cert.code}`);
  });

  // 第二轮人事全流程（f061~f073）种子与完成回调
  registerHr2(biz);
}

/* ============================================================
   7. 第二轮：人事全流程（f061~f073）/ 培训 / 人才库 / 编制
   ============================================================ */
export const HR_FLOW_MAP = {
  '岗位发布申请': 'f061', '录用审批': 'f062', '员工入职办理': 'f063', '转正申请': 'f064',
  '调岗申请': 'f065', '离职申请': 'f066', '合同续签': 'f067', '请假申请': 'f068',
  '加班申请': 'f069', '出差申请': 'f070', '补卡申请': 'f071', '培训申请': 'f072', '薪酬调整申请': 'f073'
};
const HR_TYPE_ORDER = ['转正申请', '调岗申请', '离职申请', '合同续签', '请假申请', '加班申请', '出差申请', '补卡申请', '培训申请', '薪酬调整申请'];

function employeeOptions(biz = Biz, filter = null) {
  return (biz.all('employees') || [])
    .filter(e => e.status !== '离职' && (!filter || filter(e)))
    .map(e => ({ value: e.name, label: `${e.name}（${e.dept} · ${e.post}）` }));
}
function trainingOptions(biz = Biz) {
  return (biz.all('trainings') || []).map(t => ({ value: t.id, label: `${t.title}（${t.date}）` }));
}
function hrAttr(key, value) {
  return value == null ? '' : ` value="${UI.esc(value)}"`;
}
function defaultDept(biz = Biz) { return biz.currentUser().dept; }

/* 每种人事流程的申请表单字段 */
export function hrTypeFields(type, biz = Biz) {
  const emp = employeeOptions(biz);
  const map = {
    '转正申请': [
      { key: 'employee', label: '员工', type: 'select', options: emp, required: true },
      { key: 'confirmDate', label: '转正日期', type: 'date', required: true, defaultValue: todayStr() },
      { key: 'probation', label: '试用期表现', type: 'textarea', required: true, placeholder: '请填写试用期工作总结与业绩表现' }
    ],
    '调岗申请': [
      { key: 'employee', label: '员工', type: 'select', options: emp, required: true },
      { key: 'toDept', label: '调整后部门', type: 'dept', required: true },
      { key: 'toPost', label: '调整后岗位', type: 'select', options: postOptions(biz), required: true },
      { key: 'effectiveDate', label: '生效日期', type: 'date', required: true, defaultValue: todayStr() },
      { key: 'reason', label: '调岗原因', type: 'textarea', required: true }
    ],
    '离职申请': [
      { key: 'employee', label: '员工', type: 'select', options: emp, required: true },
      { key: 'lastDate', label: '最后工作日', type: 'date', required: true },
      { key: 'handover', label: '交接人', type: 'select', options: emp },
      { key: 'reason', label: '离职原因', type: 'textarea', required: true }
    ],
    '合同续签': [
      { key: 'employee', label: '员工', type: 'select', options: emp, required: true },
      { key: 'contractType', label: '合同类型', type: 'select', options: ['固定期限劳动合同', '无固定期限劳动合同'], defaultValue: '固定期限劳动合同' },
      { key: 'newEnd', label: '新合同到期日', type: 'date', required: true },
      { key: 'reason', label: '续签说明', type: 'textarea' }
    ],
    '请假申请': [
      { key: 'employee', label: '申请人', type: 'select', options: emp, required: true },
      { key: 'leaveType', label: '请假类型', type: 'select', options: ['事假', '病假', '年假', '婚假', '产假', '调休'], defaultValue: '年假' },
      { key: 'startDate', label: '开始日期', type: 'date', required: true },
      { key: 'endDate', label: '结束日期', type: 'date', required: true },
      { key: 'days', label: '请假天数', type: 'number', required: true, defaultValue: 1 },
      { key: 'reason', label: '请假事由', type: 'textarea', required: true }
    ],
    '加班申请': [
      { key: 'employee', label: '申请人', type: 'select', options: emp, required: true },
      { key: 'date', label: '加班日期', type: 'date', required: true, defaultValue: todayStr() },
      { key: 'hours', label: '加班时长（小时）', type: 'number', required: true, defaultValue: 4 },
      { key: 'reason', label: '加班事由', type: 'textarea', required: true }
    ],
    '出差申请': [
      { key: 'employee', label: '申请人', type: 'select', options: emp, required: true },
      { key: 'destination', label: '出差地点', required: true, placeholder: '如 上海-北京' },
      { key: 'startDate', label: '开始日期', type: 'date', required: true },
      { key: 'endDate', label: '结束日期', type: 'date', required: true },
      { key: 'amount', label: '预计费用（元）', type: 'money' },
      { key: 'reason', label: '出差事由', type: 'textarea', required: true }
    ],
    '补卡申请': [
      { key: 'employee', label: '申请人', type: 'select', options: emp, required: true },
      { key: 'date', label: '补卡日期', type: 'date', required: true, defaultValue: todayStr() },
      { key: 'clockIn', label: '补卡时间', required: true, placeholder: '如 09:00' },
      { key: 'reason', label: '补卡原因', type: 'textarea', required: true }
    ],
    '培训申请': [
      { key: 'employee', label: '申请人', type: 'select', options: emp, required: true },
      { key: 'trainingId', label: '培训课程', type: 'select', options: trainingOptions(biz), required: true },
      { key: 'reason', label: '申请说明', type: 'textarea' }
    ],
    '薪酬调整申请': [
      { key: 'employee', label: '员工', type: 'select', options: emp, required: true },
      { key: 'oldSalary', label: '原月薪（元）', type: 'money' },
      { key: 'newSalary', label: '调整后月薪（元）', type: 'money', required: true },
      { key: 'effectiveDate', label: '生效日期', type: 'date', required: true, defaultValue: todayStr() },
      { key: 'reason', label: '调薪原因', type: 'textarea', required: true }
    ]
  };
  return map[type] || [];
}
function postOptions(biz = Biz) {
  return (biz.all('posts') || []).map(p => ({ value: p.name, label: p.name }));
}

/* ---------------- 第二轮种子 ---------------- */
export function ensureHr2Seed(biz = Biz) {
  const flags = seedFlags(biz);
  if (flags.hr2) return;
  flags.hr2 = true;
  const db = biz.db;
  db.hr = db.hr || {};
  const me = biz.currentUser().name;

  /* 员工：员工类型 / 薪资 / 转正信息 */
  (db.employees || []).forEach((e, i) => {
    e.employeeType = e.employeeType || (i % 7 === 0 ? '试用' : '正式');
    if (e.salary == null) e.salary = [12800, 15600, 18600, 21000, 24600, 16500, 13800, 19600][i % 8];
    e.regularDate = e.regularDate || (e.employeeType === '正式' ? (e.joinDate || day(-400)) : null);
    e.probation = e.probation != null ? e.probation : e.employeeType === '试用';
  });

  /* 培训报名数据 */
  (db.trainings || []).forEach((t, i) => {
    t.signups = t.signups || [me, '林俊豪', '周婉婷', '高远志', '苏婉清'].slice(0, 2 + (i % 4));
    t.participants = Math.max(Number(t.participants) || 0, t.signups.length);
    t.status = t.status || '报名中';
  });
  /* 人才库 */
  (db.talentPool || []).forEach((t, i) => {
    t.match = t.match || 78 + ((i * 3) % 20);
    t.status = t.status || '人才库';
  });
  /* 新人事扩展数据 */
  db.hr.salaryChanges = db.hr.salaryChanges || [];
  db.hr.attendanceAdjustments = db.hr.attendanceAdjustments || [
    { id: 'adj01', type: '请假申请', employee: '林俊豪', startDate: day(-6), endDate: day(-5), days: 2, status: '已通过', instanceId: '', note: '年假 2 天' },
    { id: 'adj02', type: '加班申请', employee: '周婉婷', startDate: day(-3), endDate: day(-3), days: 1, hours: 4, status: '已通过', instanceId: '', note: '项目上线加班' },
    { id: 'adj03', type: '补卡申请', employee: '高远志', startDate: day(-2), endDate: day(-2), days: 1, status: '已通过', instanceId: '', note: '上午忘打卡' }
  ];
  /* 部门编制 */
  if (!db.hrHeadcount) {
    const counts = {};
    (db.employees || []).filter(e => e.status !== '离职').forEach(e => { counts[e.dept] = (counts[e.dept] || 0) + 1; });
    db.hrHeadcount = Object.keys(counts).map(dept => {
      const onDuty = counts[dept];
      return { id: 'hc_' + dept, dept, approved: onDuty + Math.max(1, Math.round(onDuty * 0.25)), onDuty, gap: 0, updatedAt: todayStr() };
    });
    db.hrHeadcount.forEach(h => { h.gap = h.approved - h.onDuty; h.onDuty = counts[h.dept] || 0; h.gap = h.approved - h.onDuty; });
  }
  /* 已有 hrRequests 补充申请人/员工字段 */
  (db.hrRequests || []).forEach((r, i) => {
    r.employee = r.employee || r.applicant || me;
    r.employeeId = r.employeeId || ((db.employees || []).find(e => e.name === r.employee) || {}).id;
    r.flowKey = r.flowKey || HR_FLOW_MAP[r.type] || '';
    r.instanceId = r.instanceId || '';
  });
  /* 为「审批中」的示例申请补建真实流程实例，便于在入离调转页签直接审批 */
  let seededInstances = 0;
  (db.hrRequests || []).forEach(r => {
    if (r.status !== '审批中' || r.instanceId || !r.flowKey || seededInstances >= 3) return;
    try {
      const form = {
        employee: r.employee, type: r.type, startDate: r.startDate, endDate: r.endDate,
        days: r.days, date: r.startDate, hours: 4, confirmDate: r.startDate,
        reason: r.reason || '', trainingId: ((db.trainings || [])[0] || {}).id
      };
      const inst = biz.startFlow(r.flowKey, { title: r.title || r.type, amount: Number(r.amount) || 0, form, related: { entity: 'hrRequests', id: r.id } });
      r.instanceId = inst.id;
      seededInstances++;
    } catch (e) { /* ignore */ }
  });
  biz.persist();
}

/* ---------------- 人事申请发起 ---------------- */
export function startHrRequest(type, data = {}) {
  const flowKey = HR_FLOW_MAP[type];
  if (!flowKey) throw new Error('不支持的人事流程类型：' + type);
  const me = Biz.currentUser();
  const emp = (Biz.all('employees') || []).find(e => e.name === (data.employee || me.name)) || {};
  const title = `${type}：${data.employee || me.name}`;
  const req = Biz.create('hrRequests', {
    code: Biz.nextCode('HR', 'hrRequest'), type, title, applicant: data.employee || me.name,
    employee: data.employee || me.name, employeeId: emp.id || '',
    dept: emp.dept || me.dept, status: '审批中', flowKey,
    startDate: data.startDate || data.date || '', endDate: data.endDate || data.date || '',
    days: Number(data.days) || 0, amount: Number(data.amount) || 0,
    reason: data.reason || '', detail: data, applicantAccount: me.name,
    createdAt: todayStr(), instanceId: ''
  });
  const inst = Biz.startFlow(flowKey, {
    title, amount: Number(data.amount) || Number(data.newSalary) || 0,
    form: { ...data, type, employee: data.employee || me.name, applicant: data.employee || me.name },
    related: { entity: 'hrRequests', id: req.id }
  });
  Biz.update('hrRequests', req.id, { instanceId: inst.id });
  Biz.audit('人事', `发起「${title}」流程（${inst.code}）`);
  return { req: Biz.get('hrRequests', req.id), inst };
}

/* ---------------- 审批 ---------------- */
export function pendingTasksOf(instanceId) {
  return (Biz.db.workflow.tasks || []).filter(t => t.instanceId === instanceId && t.status === 'pending');
}
export function approveRequest(instanceId, opinion = '同意') {
  const tasks = pendingTasksOf(instanceId);
  if (!tasks.length) throw new Error('该流程没有待处理任务');
  const results = tasks.map(t => { try { return Biz.approveTask(t.id, opinion); } catch (e) { return null; } }).filter(Boolean);
  return results;
}
export function rejectRequest(instanceId, opinion = '驳回') {
  const tasks = pendingTasksOf(instanceId);
  if (!tasks.length) throw new Error('该流程没有待处理任务');
  const results = tasks.map(t => { try { return Biz.rejectTask(t.id, opinion); } catch (e) { return null; } }).filter(Boolean);
  return results;
}

/* ---------------- 培训 / 人才库 / 编制 ---------------- */
export function signupTraining(trainingId, name = Biz.currentUser().name) {
  const t = Biz.get('trainings', trainingId);
  if (!t) throw new Error('培训不存在');
  t.signups = t.signups || [];
  if (t.signups.includes(name)) return { t, already: true };
  t.signups.push(name);
  Biz.persist();
  Biz.audit('人事', `培训报名：${t.title} · ${name}`);
  Biz.notify({ type: '人事', title: `培训报名成功：${t.title}`, detail: `${name} 已报名，培训时间 ${t.date} · ${t.trainer}`, link: '/boards/hr' });
  return { t, already: false };
}
export function cancelTrainingSignup(trainingId, name = Biz.currentUser().name) {
  const t = Biz.get('trainings', trainingId);
  if (!t) throw new Error('培训不存在');
  t.signups = (t.signups || []).filter(x => x !== name);
  Biz.persist();
  Biz.audit('人事', `取消培训报名：${t.title} · ${name}`);
  return t;
}
export function createTraining(data) {
  const t = Biz.create('trainings', {
    title: data.title, trainer: data.trainer || '人力资源部', date: data.date || day(7),
    hours: Number(data.hours) || 4, type: data.type || '内部培训', fee: Number(data.fee) || 0,
    participants: 0, signups: [], status: '报名中', dept: data.dept || '全公司', createdAt: todayStr()
  });
  Biz.audit('人事', `新建培训：${t.title}`);
  return t;
}
export function addTalent(data) {
  const t = Biz.create('talentPool', {
    name: data.name, post: data.post, exp: data.exp || '3 年', city: data.city || '上海',
    source: data.source || '内推', status: '人才库', phone: data.phone || '136****0000',
    email: data.email || 'talent@demo.com', match: Number(data.match) || 82,
    addDate: todayStr(), note: data.note || ''
  });
  Biz.audit('人事', `人才库新增：${t.name}（${t.post}）`);
  return t;
}
/** 人才库发起录用审批 f062 */
export function startTalentOffer(talentId) {
  const t = Biz.get('talentPool', talentId);
  if (!t) throw new Error('人才记录不存在');
  if (!['人才库', '面试中', '面试通过'].includes(t.status)) throw new Error('当前状态不可发起录用审批');
  const inst = Biz.startFlow('f062', {
    title: `录用审批：${t.name}（${t.post}）`,
    form: { talentId: t.id, name: t.name, post: t.post, exp: t.exp, city: t.city, source: t.source },
    related: { entity: 'talentPool', id: t.id }
  });
  Biz.update('talentPool', t.id, { instanceId: inst.id, status: '录用审批中' });
  Biz.audit('人事', `人才库发起录用审批：${t.name}`);
  return { talent: Biz.get('talentPool', t.id), inst };
}
/** 人才库发起入职办理 f063 */
export function startTalentOnboard(talentId) {
  const t = Biz.get('talentPool', talentId);
  if (!t) throw new Error('人才记录不存在');
  if (t.status !== '待入职') throw new Error('仅「待入职」人才可办理入职');
  const inst = Biz.startFlow('f063', {
    title: `员工入职办理：${t.name}（${t.post}）`,
    form: { talentId: t.id, name: t.name, post: t.post, dept: t.dept || '人力资源部', joinDate: todayStr() },
    related: { entity: 'talentPool', id: t.id }
  });
  Biz.update('talentPool', t.id, { instanceId: inst.id, status: '入职办理中' });
  Biz.audit('人事', `人才库发起入职办理：${t.name}`);
  return { talent: Biz.get('talentPool', t.id), inst };
}
export function updateHeadcount(dept, approved) {
  ensureHr2Seed();
  const rows = Biz.db.hrHeadcount || [];
  const onDuty = Biz.all('employees').filter(e => e.dept === dept && e.status !== '离职').length;
  let row = rows.find(h => h.dept === dept);
  if (!row) { row = { id: 'hc_' + dept, dept, onDuty, gap: 0 }; rows.push(row); }
  row.approved = Math.max(0, Number(approved) || 0);
  row.onDuty = onDuty;
  row.gap = row.approved - onDuty;
  row.updatedAt = todayStr();
  Biz.persist();
  Biz.audit('人事', `调整部门编制：${dept} 编制 ${row.approved} 人`);
  return row;
}

/* ---------------- 流程完成回调（第二轮） ---------------- */
function hrRequestOf(inst, b) {
  return inst.related && inst.related.entity === 'hrRequests' ? b.get('hrRequests', inst.related.id) : null;
}
function markRequest(inst, b, approved) {
  const req = hrRequestOf(inst, b);
  if (!req) return null;
  b.update('hrRequests', req.id, { status: approved ? '已通过' : '已驳回', completedAt: new Date().toISOString() });
  return req;
}
function pushAttendance(b, rec) {
  b.db.attendance = b.db.attendance || [];
  b.db.attendance.unshift({ id: 'att_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5), source: '人事流程', createdAt: new Date().toISOString(), ...rec });
  b.persist();
}
function pushAdjustment(b, rec) {
  b.db.hr.attendanceAdjustments = b.db.hr.attendanceAdjustments || [];
  b.db.hr.attendanceAdjustments.unshift({ id: 'adj_' + Date.now().toString(36), createdAt: todayStr(), ...rec });
  b.persist();
}
function dateRange(start, end, max = 10) {
  const out = [];
  if (!start) return out;
  const s = new Date(String(start).replace(/-/g, '/'));
  const e = end ? new Date(String(end).replace(/-/g, '/')) : s;
  if (isNaN(s.getTime())) return out;
  for (let d = new Date(s); d <= e && out.length < max; d.setDate(d.getDate() + 1)) {
    const p = (x) => String(x).padStart(2, '0');
    out.push(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`);
  }
  return out;
}
function ensureAttendanceDay(b, user, date) {
  b.db.attendance = b.db.attendance || [];
  let rec = b.db.attendance.find(a => a.user === user && a.date === date);
  if (!rec) {
    rec = { id: 'att_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 4), user, date, clockIn: '', clockOut: '', hours: 0, status: '正常', location: '上海市闵行区中建大厦', source: '人事流程' };
    b.db.attendance.unshift(rec);
  }
  return rec;
}
function applyFlowEffect(flowKey, inst, b) {
  const f = inst.form || {};
  const empName = f.employee || f.name || (hrRequestOf(inst, b) || {}).employee;
  const emp = (b.all('employees') || []).find(e => e.name === empName);
  const request = hrRequestOf(inst, b);
  const stamp = todayStr();
  if (flowKey === 'f064' && emp) {
    const changes = [...(emp.changes || []), { id: 'chg_' + Date.now(), type: '转正', from: emp.status, to: '在职', date: f.confirmDate || stamp, reason: f.probation || '试用期考核通过，同意转正', operator: b.currentUser().name }];
    b.update('employees', emp.id, { status: '在职', employeeType: '正式', probation: false, regularDate: f.confirmDate || stamp, changes });
    b.notify({ type: '人事', title: `员工转正：${emp.name}`, detail: `转正日期 ${f.confirmDate || stamp}，已更新员工档案状态`, link: '/hr/center' });
  } else if (flowKey === 'f065' && emp) {
    const toDept = f.toDept || emp.dept, toPost = f.toPost || emp.post;
    const changes = [...(emp.changes || []), { id: 'chg_' + Date.now(), type: '调岗', from: emp.dept + ' / ' + emp.post, to: toDept + ' / ' + toPost, date: f.effectiveDate || stamp, reason: f.reason || '', operator: b.currentUser().name }];
    b.update('employees', emp.id, { dept: toDept, post: toPost, changes });
    b.notify({ type: '人事', title: `员工调岗：${emp.name}`, detail: `调整至 ${toDept} · ${toPost}`, link: '/hr/center' });
  } else if (flowKey === 'f066' && emp) {
    const changes = [...(emp.changes || []), { id: 'chg_' + Date.now(), type: '离职', from: emp.status, to: '离职', date: f.lastDate || stamp, reason: f.reason || '', operator: b.currentUser().name }];
    b.update('employees', emp.id, { status: '离职', changes, contract: { ...(emp.contract || {}), status: '已终止' } });
    b.notify({ type: '人事', title: `员工离职：${emp.name}`, detail: `最后工作日 ${f.lastDate || stamp}，请办理交接`, link: '/hr/center' });
  } else if (flowKey === 'f067' && emp) {
    const end = f.newEnd || '';
    const changes = [...(emp.changes || []), { id: 'chg_' + Date.now(), type: '合同续签', from: (emp.contract || {}).end || emp.contractEnd, to: end, date: stamp, reason: f.reason || '劳动合同续签', operator: b.currentUser().name }];
    b.update('employees', emp.id, { contractEnd: end, contract: { type: f.contractType || '固定期限劳动合同', start: stamp, end, status: '履行中' }, changes });
    b.notify({ type: '人事', title: `合同续签：${emp.name}`, detail: `新合同到期日 ${end}`, link: '/hr/center' });
  } else if (flowKey === 'f068') {
    const days = dateRange(f.startDate, f.endDate);
    days.forEach(d => { const rec = ensureAttendanceDay(b, empName, d); rec.status = '请假'; rec.leaveType = f.leaveType || '事假'; rec.source = '请假流程'; });
    b.persist();
    pushAdjustment(b, { type: '请假申请', employee: empName, startDate: f.startDate, endDate: f.endDate, days: Number(f.days) || days.length, status: '已通过', instanceId: inst.id, note: f.reason || '' });
  } else if (flowKey === 'f069') {
    const rec = ensureAttendanceDay(b, empName, f.date || stamp);
    rec.overtimeHours = (rec.overtimeHours || 0) + (Number(f.hours) || 0);
    rec.source = '加班流程';
    b.persist();
    pushAdjustment(b, { type: '加班申请', employee: empName, startDate: f.date || stamp, endDate: f.date || stamp, hours: Number(f.hours) || 0, days: 0, status: '已通过', instanceId: inst.id, note: f.reason || '' });
  } else if (flowKey === 'f070') {
    const days = dateRange(f.startDate, f.endDate);
    days.forEach(d => { const rec = ensureAttendanceDay(b, empName, d); rec.status = '出差'; rec.source = '出差流程'; rec.location = f.destination || rec.location; });
    b.persist();
    pushAdjustment(b, { type: '出差申请', employee: empName, startDate: f.startDate, endDate: f.endDate, days: Number(f.days) || days.length, status: '已通过', instanceId: inst.id, note: f.destination || '' });
  } else if (flowKey === 'f071') {
    const rec = ensureAttendanceDay(b, empName, f.date || stamp);
    rec.clockIn = f.clockIn || rec.clockIn || '09:00';
    rec.status = '补卡';
    rec.source = '补卡流程';
    b.persist();
    pushAdjustment(b, { type: '补卡申请', employee: empName, startDate: f.date || stamp, endDate: f.date || stamp, days: 1, status: '已通过', instanceId: inst.id, note: `${f.clockIn || ''} ${f.reason || ''}` });
  } else if (flowKey === 'f072') {
    const tr = f.trainingId ? b.get('trainings', f.trainingId) : null;
    if (tr) {
      tr.signups = tr.signups || [];
      if (!tr.signups.includes(empName)) tr.signups.push(empName);
      b.persist();
    }
    b.db.hr.trainingApplications = b.db.hr.trainingApplications || [];
    b.db.hr.trainingApplications.unshift({ id: 'tra_' + Date.now(), trainingId: tr ? tr.id : '', title: tr ? tr.title : '培训申请', employee: empName, status: '已通过', instanceId: inst.id, date: stamp });
    b.persist();
  } else if (flowKey === 'f073' && emp) {
    const oldSalary = Number(f.oldSalary) || Number(emp.salary) || 0;
    const newSalary = Number(f.newSalary) || oldSalary;
    b.db.hr.salaryChanges = b.db.hr.salaryChanges || [];
    b.db.hr.salaryChanges.unshift({ id: 'sal_' + Date.now(), employee: emp.name, employeeId: emp.id, oldSalary, newSalary, effectiveDate: f.effectiveDate || stamp, reason: f.reason || '', instanceId: inst.id, createdAt: stamp });
    b.update('employees', emp.id, { salary: newSalary, changes: [...(emp.changes || []), { id: 'chg_' + Date.now(), type: '调薪', from: String(oldSalary), to: String(newSalary), date: f.effectiveDate || stamp, reason: f.reason || '', operator: b.currentUser().name }] });
    b.notify({ type: '人事', title: `薪酬调整：${emp.name}`, detail: `月薪 ${oldSalary} → ${newSalary} 元，生效日期 ${f.effectiveDate || stamp}`, link: '/hr/center' });
  } else if (flowKey === 'f061') {
    const job = (inst.related && inst.related.entity === 'jobs' && b.get('jobs', inst.related.id)) || (f.title ? (b.all('jobs') || []).find(j => j.title === f.title) : null);
    if (job) b.update('jobs', job.id, { status: '招聘中', publishAt: stamp, instanceId: inst.id });
    else if (f.title) {
      b.create('jobs', { title: f.title, dept: f.dept || '人力资源部', headcount: Number(f.headcount) || 1, hired: 0, requirements: f.requirements || '', salary: f.salary || '', status: '招聘中', publishAt: stamp, resumes: 0, code: 'ZP' + new Date().getFullYear() + String((b.all('jobs') || []).length + 1).padStart(3, '0') });
    }
    b.notify({ type: '人事', title: '岗位发布审批通过', detail: (job ? job.title : f.title) + ' 已发布至招聘渠道', link: '/hr/center' });
  } else if (flowKey === 'f062') {
    const t = inst.related && inst.related.entity === 'talentPool' ? b.get('talentPool', inst.related.id) : null;
    if (t) {
      b.update('talentPool', t.id, { status: '待入职', offerDate: stamp, instanceId: inst.id });
      b.notify({ type: '人事', title: `录用审批通过：${t.name}`, detail: `${t.post} · 待办理入职手续`, link: '/boards/hr' });
    }
  } else if (flowKey === 'f063') {
    const t = inst.related && inst.related.entity === 'talentPool' ? b.get('talentPool', inst.related.id) : null;
    if (t) {
      const exists = (b.all('employees') || []).find(e => e.email === t.email || e.name === t.name);
      if (!exists) {
        const emp2 = b.create('employees', {
          name: t.name, loginId: 'staff' + String((b.all('employees') || []).length + 1), dept: t.dept || '人力资源部', post: t.post,
          role: '普通用户', phone: t.phone, email: t.email, joinDate: f.joinDate || stamp, status: '在职', employeeType: '试用', probation: true,
          employeeNo: 'YG' + new Date().getFullYear() + String((b.all('employees') || []).length + 1).padStart(4, '0'),
          contractEnd: day(365), education: '本科', salary: 15000, changes: [{ id: 'chg_' + Date.now(), type: '入职', from: '', to: t.post, date: f.joinDate || stamp, reason: '人才库录用入职', operator: b.currentUser().name }],
          contract: { type: '固定期限劳动合同', start: f.joinDate || stamp, end: day(365), status: '履行中' }
        });
        b.update('talentPool', t.id, { status: '已入职', employeeId: emp2.id, instanceId: inst.id });
        b.notify({ type: '人事', title: `新员工入职：${t.name}`, detail: `${emp2.dept} · ${emp2.post}，员工编号 ${emp2.employeeNo}`, link: '/hr/center' });
      }
    }
  }
  b.audit('人事', `${flowKey} 流程审批通过，业务数据已回写`);
}

export function registerHr2(biz) {
  biz.seedOnce('platform-admin-hr2', (b) => { ensureHr2Seed(b); });
  ['f061', 'f062', 'f063', 'f064', 'f065', 'f066', 'f067', 'f068', 'f069', 'f070', 'f071', 'f072', 'f073'].forEach(flowKey => {
    biz.onFlowComplete(flowKey, (inst, b) => {
      const approved = inst.status === 'approved';
      try { markRequest(inst, b, approved); } catch (e) { /* ignore */ }
      if (approved) {
        try { applyFlowEffect(flowKey, inst, b); } catch (e) { console.error('[hr flow effect]', flowKey, e); }
      } else if (flowKey === 'f062') {
        const t = inst.related && inst.related.entity === 'talentPool' ? b.get('talentPool', inst.related.id) : null;
        if (t) b.update('talentPool', t.id, { status: '人才库', instanceId: inst.id });
      }
    });
  });
}

/* ---------------- 通用 UI 助手（看板 / 人事中心 / 门户复用） ---------------- */
import { openForm } from '../core/crud.js';
import { navigate } from '../core/router.js';

export function openHrRequestForm(ctx, type, preset = {}) {
  const fields = hrTypeFields(type);
  if (!fields.length) { UI.toast('暂不支持该类型申请', 'warn'); return; }
  openForm({
    title: '发起' + type, fields, size: 'lg', submitText: '提交审批', ctx,
    onSubmit(data) {
      try {
        const { req, inst } = startHrRequest(type, { ...preset, ...data });
        UI.toast(`「${req.title}」已提交审批（${inst.code}）`);
        document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
        if (ctx && ctx.refreshView) ctx.refreshView();
        setTimeout(() => {
          UI.confirm({ title: '流程已提交', text: `${req.title} 已进入审批流程，是否前往流程中心查看？`, okText: '前往流程中心', cancelText: '留在本页', onOk() { navigate('/workflow'); } });
        }, 120);
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}
export function openHrTypePicker(ctx) {
  UI.modal({
    title: '发起人事流程', size: 'lg',
    body: `<div class="hr-type-grid">${HR_TYPE_ORDER.map(t => `<div class="hr-type-item" data-hr-type="${UI.esc(t)}"><span class="hr-type-ico">${icon(HR_TYPE_ICON[t] || 'file-text', 18)}</span><span>${t}</span><em>${HR_FLOW_MAP[t]}</em></div>`).join('')}</div>`,
    foot: `<button class="btn" data-close>取消</button>`,
    onMount(el, close) {
      el.querySelectorAll('[data-hr-type]').forEach(item => item.addEventListener('click', () => {
        close();
        setTimeout(() => openHrRequestForm(ctx, item.dataset.hrType), 100);
      }));
    }
  });
}
const HR_TYPE_ICON = {
  '转正申请': 'badge-check', '调岗申请': 'users-round', '离职申请': 'log-out', '合同续签': 'file-pen-line',
  '请假申请': 'calendar', '加班申请': 'clock', '出差申请': 'car', '补卡申请': 'timer', '培训申请': 'graduation-cap', '薪酬调整申请': 'banknote'
};
export { HR_TYPE_ORDER, HR_TYPE_ICON, employeeOptions, trainingOptions };

export function openHrApproval(ctx, req) {
  const inst = req.instanceId ? Biz.instance(req.instanceId) : null;
  if (!inst) { UI.toast('该申请尚未关联流程实例', 'warn'); return; }
  const tasks = pendingTasksOf(inst.id);
  const done = tasks.filter(t => t.status === 'done');
  UI.modal({
    title: '流程审批 · ' + (req.title || inst.title), size: 'lg',
    body: `<div class="detail-grid">
        <div class="detail-cell"><span>流程编号</span><b>${UI.esc(inst.code)}</b></div>
        <div class="detail-cell"><span>当前节点</span><b>${UI.esc(inst.currentNodeName || '--')}</b></div>
        <div class="detail-cell"><span>发起人</span><b>${UI.esc(inst.initiator)}</b></div>
        <div class="detail-cell"><span>状态</span><b>${inst.status === 'approved' ? '已办结' : inst.status === 'rejected' ? '已驳回' : '审批中'}</b></div>
      </div>
      <div class="detail-block"><div class="detail-block-title">待处理任务（${tasks.length}）</div>
        ${tasks.length ? tasks.map(t => `<div class="detail-row"><span>${UI.esc(t.nodeName)}</span><b>${UI.esc(t.assignee)} · ${t.mode === 'all' ? '会签' : '或签'}</b></div>`).join('') : '<div class="text-3 f12">当前节点已无待办任务</div>'}
      </div>
      <div class="detail-block"><div class="detail-block-title">审批意见</div><textarea class="textarea" id="hrOpinion" rows="2" placeholder="请输入审批意见（默认：同意）">同意</textarea></div>`,
    foot: `<button class="btn" data-close>取消</button>${inst.status === 'running' ? `<button class="btn btn-danger" data-reject>驳回</button><button class="btn btn-primary" data-approve>同意</button>` : '<button class="btn" data-close>关闭</button>'}`,
    onMount(el, close) {
      const done2 = (msg, added) => { UI.toast(msg); close(); Biz.notify({ type: '审批', title: msg, detail: req.title || inst.title, link: '/boards/hr' }); if (ctx && ctx.refreshView) ctx.refreshView(); };
      el.querySelector('[data-approve]')?.addEventListener('click', () => {
        const opinion = el.querySelector('#hrOpinion').value.trim() || '同意';
        try { approveRequest(inst.id, opinion); done2('审批已通过', false); } catch (e) { UI.toast(e.message, 'error'); }
      });
      el.querySelector('[data-reject]')?.addEventListener('click', () => {
        const opinion = el.querySelector('#hrOpinion').value.trim() || '驳回';
        try { rejectRequest(inst.id, opinion); done2('流程已驳回', true); } catch (e) { UI.toast(e.message, 'error'); }
      });
    }
  });
}

export function openTrainingForm(ctx) {
  openForm({
    title: '新建培训', size: 'lg', submitText: '创建', ctx,
    fields: [
      { key: 'title', label: '培训名称', required: true },
      { key: 'trainer', label: '讲师', type: 'user', required: true },
      { key: 'date', label: '培训日期', type: 'date', required: true },
      { key: 'hours', label: '课时（小时）', type: 'number', defaultValue: 4 },
      { key: 'type', label: '培训类型', type: 'select', options: ['内部培训', '外部培训', '在线课程'] },
      { key: 'fee', label: '培训费用（元）', type: 'money' },
      { key: 'dept', label: '面向部门', type: 'dept' }
    ],
    onSubmit(data) {
      try { createTraining(data); UI.toast('培训已创建并开放报名'); document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); }); if (ctx && ctx.refreshView) ctx.refreshView(); } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}
export function openTalentForm(ctx) {
  openForm({
    title: '新增人才', size: 'lg', submitText: '加入人才库', ctx,
    fields: [
      { key: 'name', label: '姓名', required: true },
      { key: 'post', label: '意向岗位', required: true },
      { key: 'exp', label: '工作经验', placeholder: '如 3-4 年' },
      { key: 'city', label: '所在城市' },
      { key: 'source', label: '来源渠道', type: 'select', options: ['内推', '猎聘', 'BOSS直聘', '官网', '招聘会'] },
      { key: 'phone', label: '联系电话' },
      { key: 'email', label: '邮箱' },
      { key: 'match', label: '匹配度（%）', type: 'number', defaultValue: 82 }
    ],
    onSubmit(data) {
      try { addTalent(data); UI.toast('人才已加入人才库'); document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); }); if (ctx && ctx.refreshView) ctx.refreshView(); } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}
export function openHeadcountForm(ctx, row) {
  const onDuty = Biz.all('employees').filter(e => e.dept === row.dept && e.status !== '离职').length;
  openForm({
    title: '调整编制 · ' + row.dept, size: 'sm', submitText: '保存编制', ctx,
    fields: [
      { key: 'approved', label: `编制人数（当前在岗 ${onDuty} 人）`, type: 'number', required: true, defaultValue: row.approved }
    ],
    onSubmit(data) {
      try {
        updateHeadcount(row.dept, data.approved);
        UI.toast(`「${row.dept}」编制已调整为 ${data.approved} 人`);
        document.querySelectorAll('.modal-mask').forEach((m, i, arr) => { if (i === arr.length - 1) m.remove(); });
        if (ctx && ctx.refreshView) ctx.refreshView();
      } catch (e) { UI.toast(e.message, 'error'); }
    }
  });
}

export default { register };
