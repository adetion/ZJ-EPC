/* ============================================================
   中建数智平台 · 共享业务数据（组织 / 人员 / 客户 / 项目 / 合同 / 供应商 / 流程模板）
   说明：演示数据，用于各业务门户之间保持口径一致
   ============================================================ */

export const PLATFORM = {
  name: '中建数智平台',
  enName: 'CSCEC Digital Intelligence Platform',
  slogan: '全程数字化运营平台',
  description: '面向中国建筑集团的一体化数字运营中枢，覆盖市场、销售、采购、合同、项目、客服、人事、财务、行政全业务过程。',
  company: '中国建筑集团有限公司',
  operatedBy: '中建数智科技有限公司',
  version: 'V9.6.2',
  copyright: '© 2026 中建数智科技有限公司 · 中建数智平台'
};

export const USERS = [
  { id: 'u001', name: '陈一凡', loginId: 'admin', dept: '数字化管理部', post: '业务经理', role: '系统管理员', avatar: '陈一凡', phone: '138****6688', email: 'chenyifan@demo.com', status: '在职' },
  { id: 'u002', name: '林俊豪', loginId: 'wangqh', dept: '市场营销部', post: '客户经理', role: '部门主管', avatar: '林俊豪', phone: '139****2231', email: 'linjunhao@demo.com', status: '在职' },
  { id: 'u003', name: '苏婉清', loginId: 'chenxl', dept: '采购管理部', post: '采购专员', role: '普通用户', avatar: '苏婉清', phone: '137****5567', email: 'suwanqing@demo.com', status: '在职' },
  { id: 'u004', name: '周婉婷', loginId: 'lilq', dept: '人力资源部', post: '人事专员', role: '普通用户', avatar: '周婉婷', phone: '136****8890', email: 'zhouwanting@demo.com', status: '在职' },
  { id: 'u005', name: '高远志', loginId: 'zhujw', dept: '财务资金部', post: '财务专员', role: '普通用户', avatar: '高远志', phone: '135****3344', email: 'gaoyuanzhi@demo.com', status: '在职' },
  { id: 'u006', name: '郑晓峰', loginId: 'zhaoh', dept: '行政服务部', post: '行政专员', role: '普通用户', avatar: '郑晓峰', phone: '133****7711', email: 'zhengxiaofeng@demo.com', status: '在职' },
  { id: 'u007', name: '许博文', loginId: 'zhangcc', dept: '项目管理部', post: '项目经理', role: '部门主管', avatar: '许博文', phone: '138****9021', email: 'xubowen@demo.com', status: '在职' },
  { id: 'u008', name: '何雅静', loginId: 'wangxl', dept: '采购管理部', post: '采购主管', role: '部门主管', avatar: '何雅静', phone: '137****4412', email: 'heyajing@demo.com', status: '在职' },
  { id: 'u009', name: '罗子昂', loginId: 'fangyl', dept: '客户服务部', post: '客服专员', role: '普通用户', avatar: '罗子昂', phone: '136****6633', email: 'luoziang@demo.com', status: '在职' },
  { id: 'u010', name: '唐若琳', loginId: 'dongc', dept: '人力资源部', post: '招聘主管', role: '部门主管', avatar: '唐若琳', phone: '135****8822', email: 'tangruolin@demo.com', status: '在职' },
  { id: 'u011', name: '邓雨欣', loginId: 'wangxc', dept: '市场营销部', post: '市场专员', role: '普通用户', avatar: '邓雨欣', phone: '133****5566', email: 'dengyuxin@demo.com', status: '在职' },
  { id: 'u012', name: '冯建华', loginId: 'baowh', dept: '销售管理部', post: '销售经理', role: '部门主管', avatar: '冯建华', phone: '139****1177', email: 'fengjianhua@demo.com', status: '在职' },
  { id: 'u013', name: '蒋一鸣', loginId: 'sunyh', dept: '市场营销部', post: '市场专员', role: '普通用户', avatar: '蒋一鸣', phone: '138****2233', email: 'jiangyiming@demo.com', status: '在职' },
  { id: 'u014', name: '韩思远', loginId: 'yek', dept: '数据智能中心', post: '产品经理', role: '普通用户', avatar: '韩思远', phone: '137****9988', email: 'hansiyuan@demo.com', status: '在职' },
  { id: 'u015', name: '曹振宇', loginId: 'zhuxw', dept: '客户服务部', post: '服务经理', role: '普通用户', avatar: '曹振宇', phone: '136****4477', email: 'caozhenyu@demo.com', status: '在职' },
  { id: 'u016', name: '彭浩宇', loginId: 'zhanghy', dept: '客户服务部', post: '客服专员', role: '普通用户', avatar: '彭浩宇', phone: '135****1199', email: 'penghaoyu@demo.com', status: '在职' }
];

export const DEPARTMENTS = [
  { id: 'd001', name: '中国建筑集团有限公司', parent: null, leader: '集团领导', code: 'CSCEC' },
  { id: 'd002', name: '数字化管理部', parent: 'd001', leader: '陈一凡', code: 'CSCEC-DG' },
  { id: 'd003', name: '市场营销部', parent: 'd001', leader: '林俊豪', code: 'CSCEC-MK' },
  { id: 'd004', name: '销售管理部', parent: 'd003', leader: '冯建华', code: 'CSCEC-SL' },
  { id: 'd005', name: '采购管理部', parent: 'd001', leader: '何雅静', code: 'CSCEC-PU' },
  { id: 'd006', name: '合同管理部', parent: 'd001', leader: '邵俊杰', code: 'CSCEC-CT' },
  { id: 'd007', name: '项目管理部', parent: 'd001', leader: '许博文', code: 'CSCEC-PM' },
  { id: 'd008', name: '客户服务部', parent: 'd001', leader: '曹振宇', code: 'CSCEC-CS' },
  { id: 'd009', name: '人力资源部', parent: 'd001', leader: '周婉婷', code: 'CSCEC-HR' },
  { id: 'd010', name: '财务资金部', parent: 'd001', leader: '高远志', code: 'CSCEC-FN' },
  { id: 'd011', name: '行政服务部', parent: 'd001', leader: '郑晓峰', code: 'CSCEC-AD' },
  { id: 'd012', name: '数据智能中心', parent: 'd001', leader: '韩思远', code: 'CSCEC-DI' },
  { id: 'd013', name: '华东区域公司', parent: 'd001', leader: '许博文', code: 'CSCEC-EC' },
  { id: 'd014', name: '华南区域公司', parent: 'd001', leader: '曹振宇', code: 'CSCEC-SC' },
  { id: 'd015', name: '北方区域公司', parent: 'd001', leader: '林俊豪', code: 'CSCEC-NC' },
  { id: 'd016', name: '西南区域公司', parent: 'd001', leader: '周婉婷', code: 'CSCEC-SW' }
];

export const CUSTOMERS = [
  { id: 'c001', name: '中建三局集团有限公司', short: '中建三局', industry: '建筑工程', level: 'A', status: '紧跟', contact: '林俊豪', phone: '021-8865962', email: 'wqh@demo.com', address: '湖北省武汉市武珞路456号中建大厦', scale: '10000人以上', nature: '国有企业', source: '主动来电', revenue: '860000', regCapital: '600000', subsidiaries: 16, lastContact: '2026-11-14', uncontactedDays: 3, records: 23, opportunities: 1, manager: '林俊豪', success: true },
  { id: 'c002', name: '中建八局第一建设有限公司', short: '中建八局一公司', industry: '建筑工程', level: 'A', status: '紧跟', contact: '冯建华', phone: '0531-8896123', email: 'bwh@demo.com', address: '山东省济南市历下区经十路9999号', scale: '5000-10000人', nature: '国有企业', source: '外部活动', revenue: '520000', regCapital: '380000', subsidiaries: 9, lastContact: '2026-11-13', uncontactedDays: 4, records: 20, opportunities: 2, manager: '冯建华', success: true },
  { id: 'c003', name: '中建科工集团有限公司', short: '中建科工', industry: '钢结构工程', level: 'A', status: '紧跟', contact: '林俊豪', phone: '0755-86731234', email: 'wqh@demo.com', address: '广东省深圳市南山区粤海街道中建科工大厦', scale: '5000-10000人', nature: '国有企业', source: '客户转介绍', revenue: '760000', regCapital: '450000', subsidiaries: 12, lastContact: '2026-11-16', uncontactedDays: 1, records: 22, opportunities: 4, manager: '林俊豪', success: true },
  { id: 'c004', name: '中国建筑第五工程局有限公司', short: '中建五局', industry: '建筑工程', level: 'B', status: '紧跟', contact: '许博文', phone: '0731-8567123', email: 'zcc@demo.com', address: '湖南省长沙市雨花区中意一路158号', scale: '10000人以上', nature: '国有企业', source: '百度搜索', revenue: '980000', regCapital: '520000', subsidiaries: 14, lastContact: '2026-11-14', uncontactedDays: 3, records: 22, opportunities: 2, manager: '许博文', success: true },
  { id: 'c005', name: '中建安装集团有限公司', short: '中建安装', industry: '安装工程', level: 'A', status: '谈判', contact: '许博文', phone: '025-8475123', email: 'zcc@demo.com', address: '江苏省南京市建邺区江东中路188号', scale: '5000-10000人', nature: '国有企业', source: 'RPA抓取', revenue: '480000', regCapital: '260000', subsidiaries: 8, lastContact: '2026-11-10', uncontactedDays: 7, records: 18, opportunities: 3, manager: '许博文', success: true },
  { id: 'c006', name: '中建装饰集团有限公司', short: '中建装饰', industry: '装饰装修', level: 'B', status: '目标', contact: '蒋一鸣', phone: '010-68931234', email: 'syh@demo.com', address: '北京市海淀区三里河路15号', scale: '1000-5000人', nature: '国有企业', source: '主动来电', revenue: '320000', regCapital: '180000', subsidiaries: 6, lastContact: '2026-11-08', uncontactedDays: 9, records: 12, opportunities: 1, manager: '蒋一鸣', success: false },
  { id: 'c007', name: '中建西部建设股份有限公司', short: '中建西部建设', industry: '建筑材料', level: 'B', status: '需求', contact: '曹振宇', phone: '028-8512123', email: 'zxw@demo.com', address: '四川省成都市武侯区天府大道1480号', scale: '5000-10000人', nature: '国有企业', source: '外部活动', revenue: '400000', regCapital: '210000', subsidiaries: 7, lastContact: '2026-11-12', uncontactedDays: 5, records: 15, opportunities: 2, manager: '曹振宇', success: false },
  { id: 'c008', name: '中建交通建设集团有限公司', short: '中建交通', industry: '交通工程', level: 'A', status: '紧跟', contact: '冯建华', phone: '010-89361234', email: 'bwh@demo.com', address: '北京市丰台区南四环西路188号', scale: '5000-10000人', nature: '国有企业', source: '客户转介绍', revenue: '560000', regCapital: '300000', subsidiaries: 10, lastContact: '2026-11-15', uncontactedDays: 2, records: 19, opportunities: 2, manager: '冯建华', success: true },
  { id: 'c009', name: '中建地产（苏州）有限公司', short: '中建地产', industry: '房地产', level: 'B', status: '需求', contact: '邓雨欣', phone: '0512-66781234', email: 'wxc@demo.com', address: '江苏省苏州市工业园区星湖街218号', scale: '1000-5000人', nature: '国有企业', source: '百度搜索', revenue: '260000', regCapital: '150000', subsidiaries: 4, lastContact: '2026-11-09', uncontactedDays: 8, records: 9, opportunities: 1, manager: '邓雨欣', success: false },
  { id: 'c010', name: '中建国际投资（中国）有限公司', short: '中建国际', industry: '投资运营', level: 'A', status: '紧跟', contact: '林俊豪', phone: '0755-88231234', email: 'wqh@demo.com', address: '广东省深圳市福田区福华三路168号', scale: '1000-5000人', nature: '国有企业', source: '外部活动', revenue: '680000', regCapital: '420000', subsidiaries: 11, lastContact: '2026-11-15', uncontactedDays: 2, records: 21, opportunities: 3, manager: '林俊豪', success: true },
  { id: 'c011', name: '中建一局集团建设发展有限公司', short: '中建一局发展', industry: '建筑工程', level: 'B', status: '目标', contact: '郑晓峰', phone: '010-64381234', email: 'zh@demo.com', address: '北京市朝阳区望京北路1号', scale: '1000-5000人', nature: '国有企业', source: 'RPA抓取', revenue: '350000', regCapital: '190000', subsidiaries: 5, lastContact: '2026-11-05', uncontactedDays: 12, records: 8, opportunities: 0, manager: '郑晓峰', success: false },
  { id: 'c012', name: '中建四局第六建设有限公司', short: '中建四局六公司', industry: '建筑工程', level: 'C', status: '需求', contact: '蒋一鸣', phone: '020-38921234', email: 'syh@demo.com', address: '广东省广州市天河区珠江新城华夏路28号', scale: '1000-5000人', nature: '国有企业', source: '主动来电', revenue: '210000', regCapital: '120000', subsidiaries: 3, lastContact: '2026-11-06', uncontactedDays: 11, records: 6, opportunities: 1, manager: '蒋一鸣', success: false }
];

export const PROJECTS = [
  { id: 'p001', code: 'proj1008202612180034', name: '中建三局总部智慧工地平台', customer: '中建三局集团有限公司', amount: 1475000, progress: 5, received: 150000, receivedRate: 10.2, stage: '项目立项', status: '进行中', manager: '许博文', start: '2026-01-12', end: '2026-12-30', type: '智慧工地', risk: false },
  { id: 'p002', code: 'proj1008202612180035', name: '中建交通项目指挥调度系统', customer: '中建交通建设集团有限公司', amount: 8240000, progress: 27.3, received: 2250000, receivedRate: 10.2, stage: '需求实现', status: '进行中', manager: '许博文', start: '2025-10-08', end: '2027-03-31', type: '项目指挥', risk: true },
  { id: 'p003', code: 'proj1008202612180038', name: '中建国际BIM协同管理平台', customer: '中建国际投资（中国）有限公司', amount: 724000, progress: 78, received: 565000, receivedRate: 10.2, stage: '上线推广', status: '进行中', manager: '林俊豪', start: '2025-06-20', end: '2026-12-20', type: 'BIM协同', risk: false },
  { id: 'p004', code: 'proj1008202612180039', name: '中建八局数字供应链平台', customer: '中建八局第一建设有限公司', amount: 12650000, progress: 30, received: 3850000, receivedRate: 30.4, stage: '需求调研', status: '进行中', manager: '冯建华', start: '2026-03-01', end: '2027-06-30', type: '供应链', risk: true },
  { id: 'p005', code: 'proj1008202612180041', name: '中建五局人力资源数字化项目', customer: '中国建筑第五工程局有限公司', amount: 2940000, progress: 92, received: 2650000, receivedRate: 90.1, stage: '项目验收', status: '进行中', manager: '周婉婷', start: '2025-05-18', end: '2026-11-30', type: '人力资源', risk: false },
  { id: 'p006', code: 'proj1008202612180042', name: '中建科工装配式建筑协同平台', customer: '中建科工集团有限公司', amount: 4680000, progress: 56, received: 2100000, receivedRate: 44.9, stage: '需求实现', status: '进行中', manager: '林俊豪', start: '2025-12-01', end: '2027-01-15', type: '装配式建筑', risk: false },
  { id: 'p007', code: 'proj1008202612180043', name: '中建安装智慧运维平台', customer: '中建安装集团有限公司', amount: 3520000, progress: 12, received: 520000, receivedRate: 14.8, stage: '项目立项', status: '进行中', manager: '许博文', start: '2026-09-01', end: '2027-09-30', type: '智慧运维', risk: true },
  { id: 'p008', code: 'proj1008202612180044', name: '中建装饰BIM协同管理平台', customer: '中建装饰集团有限公司', amount: 1820000, progress: 100, received: 1820000, receivedRate: 100, stage: '项目结项', status: '已完成', manager: '冯建华', start: '2025-02-10', end: '2026-06-30', type: 'BIM协同', risk: false }
];

export const CONTRACTS = [
  { id: 'ct001', code: 'ZJZH-XS202611180477', name: '中建三局总部智慧工地平台建设合同', customer: '中建三局集团有限公司', amount: 2000000, type: '销售合同', manager: '陈一凡', received: 840000, invoiced: 420000, signDate: '2026-08-20', status: '履约中', project: '中建三局总部智慧工地平台', paymentTerms: '3-4-3 分期', taxRate: '6%' },
  { id: 'ct002', code: 'ZJZH-XS2026120735', name: '中建八局数字供应链平台实施服务合同', customer: '中建八局第一建设有限公司', amount: 490000, type: '销售合同', manager: '邓雨欣', received: 0, invoiced: 0, signDate: '2026-08-18', status: '未激活', project: '中建八局数字供应链平台', paymentTerms: '按里程碑付款', taxRate: '6%' },
  { id: 'ct003', code: 'ZJZH-XS2026030002', name: '中建科工装配式建筑协同平台开发合同', customer: '中建科工集团有限公司', amount: 100000, type: '销售合同', manager: '陈一凡', received: 0, invoiced: 0, signDate: '2026-03-05', status: '未激活', project: '中建科工装配式建筑协同平台', paymentTerms: '一次性付款', taxRate: '6%' },
  { id: 'ct004', code: 'ZJZH-XS2026050828', name: '中建五局人力资源数字化系统采购合同', customer: '中国建筑第五工程局有限公司', amount: 2000000, type: '销售合同', manager: '陈一凡', received: 0, invoiced: 0, signDate: '2026-05-17', status: '未激活', project: '中建五局人力资源数字化项目', paymentTerms: '3-3-4', taxRate: '6%' },
  { id: 'ct005', code: 'ZJZH-CG2026110012', name: '中建集团服务器框架采购合同', customer: '中建科工集团有限公司', amount: 2860000, type: '采购合同', manager: '苏婉清', received: 0, invoiced: 0, signDate: '2026-06-12', status: '履约中', project: '中建集团数字化底座建设', paymentTerms: '货到付款', taxRate: '13%' },
  { id: 'ct006', code: 'ZJZH-XS2026110827', name: '中建安装智慧运维平台建设合同（二次购买）', customer: '中建安装集团有限公司', amount: 2000000, type: '销售合同', manager: '陈一凡', received: 0, invoiced: 0, signDate: '2026-05-17', status: '未激活', project: '中建安装智慧运维平台', paymentTerms: '按进度付款', taxRate: '6%' },
  { id: 'ct007', code: 'ZJZH-XS2026040826', name: '中建装饰BIM协同管理平台服务合同', customer: '中建装饰集团有限公司', amount: 100000, type: '销售合同', manager: '陈一凡', received: 0, invoiced: 0, signDate: '2026-07-01', status: '未激活', project: '中建装饰BIM协同管理平台', paymentTerms: '一次性付款', taxRate: '6%' },
  { id: 'ct008', code: 'ZJZH-XS2026091201', name: '中建西部建设集采平台三期服务合同', customer: '中建西部建设股份有限公司', amount: 580000, type: '销售合同', manager: '冯建华', received: 290000, invoiced: 290000, signDate: '2026-09-12', status: '履约中', project: '中建西部建设集采平台', paymentTerms: '5-5', taxRate: '6%' }
];

export const SUPPLIERS = [
  { id: 's001', name: '华为技术有限公司', type: '战略供应商', status: '合格', joinDate: '2021-03-26', category: 'IT设备/云服务', level: 'A', contact: '李经理', phone: '0755-28780808', amount: 12800000, top: true },
  { id: 's002', name: '浪潮电子信息产业股份有限公司', type: '核心供应商', status: '合格', joinDate: '2021-03-25', category: '服务器/存储', level: 'A', contact: '王经理', phone: '0531-85106288', amount: 8600000, top: true },
  { id: 's003', name: '广联达科技股份有限公司', type: '核心供应商', status: '合格', joinDate: '2019-04-29', category: 'BIM软件/建筑信息化', level: 'A', contact: '张经理', phone: '010-56616000', amount: 6400000, top: true },
  { id: 's004', name: '阿里云计算有限公司', type: '战略供应商', status: '合格', joinDate: '2019-04-25', category: '云服务/大数据', level: 'A', contact: '刘经理', phone: '0571-85022088', amount: 9200000, top: true },
  { id: 's005', name: '海康威视数字技术股份有限公司', type: '合格供应商', status: '合格', joinDate: '2019-04-25', category: '智慧工地硬件/安防', level: 'B', contact: '陈经理', phone: '0571-88075998', amount: 4200000, top: false },
  { id: 's006', name: '三一重工股份有限公司', type: '合格供应商', status: '合格', joinDate: '2020-06-18', category: '工程机械/物联网', level: 'B', contact: '杨经理', phone: '0731-84031888', amount: 3600000, top: false },
  { id: 's007', name: '中国电信股份有限公司', type: '战略供应商', status: '合格', joinDate: '2020-01-10', category: '通信/专线', level: 'A', contact: '周经理', phone: '010-58501000', amount: 5100000, top: false },
  { id: 's008', name: '腾讯云计算（北京）有限责任公司', type: '核心供应商', status: '合格', joinDate: '2021-10-12', category: '云服务/协同', level: 'A', contact: '吴经理', phone: '010-62671188', amount: 4900000, top: false }
];

export const FLOW_TEMPLATES = [
  { id: 'f001', name: '客户报备申请', category: '市场审批', icon: 'target', owner: '市场营销部', avgHours: 4.2, instCount: 1284, color: 'blue' },
  { id: 'f002', name: '市场活动预算申请', category: '市场审批', icon: 'chart-pie', owner: '市场营销部', avgHours: 6.5, instCount: 326, color: 'cyan' },
  { id: 'f003', name: '报价审批流程', category: '销售审批', icon: 'file-text', owner: '销售管理部', avgHours: 5.8, instCount: 892, color: 'blue' },
  { id: 'f004', name: '销售合同审批', category: '合同审批', icon: 'file-pen-line', owner: '合同管理部', avgHours: 9.6, instCount: 1568, color: 'green' },
  { id: 'f005', name: '合同用印申请', category: '合同审批', icon: 'stamp', owner: '合同管理部', avgHours: 3.1, instCount: 2104, color: 'green' },
  { id: 'f006', name: '合同变更流程', category: '合同审批', icon: 'git-branch', owner: '合同管理部', avgHours: 12.4, instCount: 218, color: 'green' },
  { id: 'f007', name: '项目立项流程', category: '项目审批', icon: 'folder-kanban', owner: '项目管理部', avgHours: 7.8, instCount: 648, color: 'teal' },
  { id: 'f008', name: '项目移交流程', category: '项目审批', icon: 'handshake', owner: '项目管理部', avgHours: 5.2, instCount: 384, color: 'teal' },
  { id: 'f009', name: '采购申请', category: '采购审批', icon: 'shopping-cart', owner: '采购管理部', avgHours: 5.4, instCount: 1892, color: 'orange' },
  { id: 'f010', name: '采购寻源申请', category: '采购审批', icon: 'search', owner: '采购管理部', avgHours: 8.2, instCount: 746, color: 'orange' },
  { id: 'f011', name: '供应商准入申请', category: '采购审批', icon: 'badge-check', owner: '采购管理部', avgHours: 15.6, instCount: 412, color: 'orange' },
  { id: 'f012', name: '客户投诉处理', category: '客服审批', icon: 'headset', owner: '客户服务部', avgHours: 4.8, instCount: 528, color: 'purple' },
  { id: 'f013', name: '招聘需求申请', category: '人事审批', icon: 'user-plus', owner: '人力资源部', avgHours: 6.2, instCount: 582, color: 'blue' },
  { id: 'f014', name: '面试安排流程', category: '人事审批', icon: 'users', owner: '人力资源部', avgHours: 2.8, instCount: 1246, color: 'blue' },
  { id: 'f015', name: '员工在职证明', category: '人事审批', icon: 'id-card', owner: '人力资源部', avgHours: 1.6, instCount: 962, color: 'blue' },
  { id: 'f016', name: '费用报销单', category: '财务审批', icon: 'receipt', owner: '财务资金部', avgHours: 3.8, instCount: 3268, color: 'cyan' },
  { id: 'f017', name: '付款申请', category: '财务审批', icon: 'banknote', owner: '财务资金部', avgHours: 5.2, instCount: 1842, color: 'cyan' },
  { id: 'f018', name: '出差申请', category: '行政审批', icon: 'car', owner: '行政服务部', avgHours: 2.1, instCount: 2340, color: 'gold' },
  { id: 'f019', name: '办公用品领用流程', category: '行政审批', icon: 'package', owner: '行政服务部', avgHours: 1.8, instCount: 1520, color: 'gold' },
  { id: 'f020', name: '印章使用申请单', category: '行政审批', icon: 'stamp', owner: '行政服务部', avgHours: 2.4, instCount: 1186, color: 'gold' },
  { id: 'f021', name: '会议室预定申请', category: '行政审批', icon: 'door-open', owner: '行政服务部', avgHours: 0.6, instCount: 2864, color: 'gold' },
  { id: 'f022', name: '用车申请', category: '行政审批', icon: 'car', owner: '行政服务部', avgHours: 1.2, instCount: 1428, color: 'gold' }
];

export const APPS = [
  { id: 'a01', name: '我的待办', icon: 'clipboard-list', color: 'blue', route: '/workflow', badge: 12 },
  { id: 'a02', name: '我的客户', icon: 'users', color: 'teal', route: '/portal/sales' },
  { id: 'a03', name: '合同中心', icon: 'file-pen-line', color: 'green', route: '/portal/contract' },
  { id: 'a04', name: '项目看板', icon: 'folder-kanban', color: 'cyan', route: '/portal/project' },
  { id: 'a05', name: '采购申请', icon: 'shopping-cart', color: 'orange', route: '/portal/purchase' },
  { id: 'a06', name: '费用报销', icon: 'receipt', color: 'purple', route: '/portal/finance' },
  { id: 'a07', name: '会议预定', icon: 'door-open', color: 'blue', route: '/portal/admin' },
  { id: 'a08', name: '知识文档', icon: 'book-open', color: 'teal', route: '/knowledge' },
  { id: 'a09', name: '数据报表', icon: 'bar-chart-3', color: 'cyan', route: '/reports' },
  { id: 'a10', name: '智能助手', icon: 'sparkles', color: 'purple', action: 'assistant' },
  { id: 'a11', name: '低代码中心', icon: 'puzzle', color: 'orange', route: '/engine' },
  { id: 'a12', name: '系统管理', icon: 'settings', color: 'gray', route: '/platform/settings' }
];

export const ORG_TREE = [
  { id: 'g1', name: '中国建筑集团有限公司', type: 'group', children: [
    { id: 'd002', name: '数字化管理部', type: 'dept', count: 28 },
    { id: 'd003', name: '市场营销部', type: 'dept', count: 46 },
    { id: 'd004', name: '销售管理部', type: 'dept', count: 62 },
    { id: 'd005', name: '采购管理部', type: 'dept', count: 34 },
    { id: 'd006', name: '合同管理部', type: 'dept', count: 22 },
    { id: 'd007', name: '项目管理部', type: 'dept', count: 58 },
    { id: 'd008', name: '客户服务部', type: 'dept', count: 40 },
    { id: 'd009', name: '人力资源部', type: 'dept', count: 26 },
    { id: 'd010', name: '财务资金部', type: 'dept', count: 31 },
    { id: 'd011', name: '行政服务部', type: 'dept', count: 24 },
    { id: 'd012', name: '数据智能中心', type: 'dept', count: 52 },
    { id: 'd013', name: '华东区域公司', type: 'company', count: 186 },
    { id: 'd014', name: '华南区域公司', type: 'company', count: 142 },
    { id: 'd015', name: '北方区域公司', type: 'company', count: 128 },
    { id: 'd016', name: '西南区域公司', type: 'company', count: 96 }
  ] }
];

export const getCustomer = (name) => CUSTOMERS.find(c => c.name === name || c.short === name) || CUSTOMERS[0];
export const getUser = (name) => USERS.find(u => u.name === name || u.displayName === name) || USERS[0];
export const getProject = (name) => PROJECTS.find(p => p.name === name) || PROJECTS[0];
