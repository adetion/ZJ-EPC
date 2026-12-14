/* ============================================================
   中建数智平台 · 系统管理 · 系统设置（真实生效版）
   主题色即时应用 / 全站水印 / 数据备份导出导入恢复 / 安全与通知持久化
   ============================================================ */
import { icon } from '../core/icons.js';
import * as UI from '../core/ui.js';
import { Biz } from '../core/biz.js';
import { store, applyTheme } from '../core/store.js';
import { PLATFORM } from '../core/db.js';
import { applyWatermark, normalizeWatermarkText, todayStr } from '../modules/hr.js';

const pad = (n) => String(n).padStart(2, '0');
const nowStr = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };

const THEME_COLORS = [
  { name: '中建蓝', color: '#1f6fd6' },
  { name: '深海蓝', color: '#0b3b73' },
  { name: '科技青', color: '#23b7e5' },
  { name: '建筑绿', color: '#22b573' },
  { name: '工程橙', color: '#f2a93b' },
  { name: '数智紫', color: '#7a6ff0' },
  { name: '中国红', color: '#d9454f' }
];
const LOGIN_BGS = [
  { key: 'deep', name: '深蓝科技', css: 'linear-gradient(135deg, #082f5e 0%, #1f6fd6 58%, #3f8cf2 100%)' },
  { key: 'city', name: '城市天际', css: 'linear-gradient(135deg, #0d4287 0%, #2f7fe0 55%, #23b7e5 100%)' },
  { key: 'grid', name: '数智网格', css: 'linear-gradient(135deg, #0b3b73 0%, #17539f 100%)' }
];
const NAV_ITEMS = [
  { key: 'basic', name: '基本信息', icon: 'badge-info', group: '平台配置' },
  { key: 'brand', name: '品牌主题', icon: 'wand-sparkles', group: '平台配置' },
  { key: 'security', name: '安全设置', icon: 'shield-check', group: '平台配置' },
  { key: 'watermark', name: '水印设置', icon: 'stamp', group: '平台配置' },
  { key: 'notification', name: '通知设置', icon: 'bell', group: '运行管理' },
  { key: 'backup', name: '数据备份', icon: 'database', group: '运行管理' },
  { key: 'about', name: '关于平台', icon: 'info', group: '运行管理' }
];

const state = { themeColor: store.state.settings.themeColor || '#1f6fd6', loginBg: store.state.settings.loginBg || 'deep', activeNav: 'basic' };

/* ---------------- 小工具 ---------------- */
function s(key, fallback) {
  const v = store.state.settings[key];
  return v === undefined || v === null || v === '' ? fallback : v;
}
function inputHTML(key, value, placeholder = '', type = 'text') {
  return `<input class="input" type="${type}" data-set="${key}" value="${UI.esc(value)}" placeholder="${UI.esc(placeholder)}">`;
}
function selectHTML(key, options, value) {
  return `<select class="select" data-set="${key}">${options.map(o => {
    const v = typeof o === 'string' ? o : o.value;
    const l = typeof o === 'string' ? o : o.label;
    return `<option value="${UI.esc(v)}" ${String(v) === String(value) ? 'selected' : ''}>${UI.esc(l)}</option>`;
  }).join('')}</select>`;
}
function switchRow(key, on, label, desc) {
  return `<div class="set-switch-row"><div class="set-switch-text"><div class="set-switch-label">${label}</div>${desc ? `<div class="set-switch-desc">${desc}</div>` : ''}</div>
    <span class="switch ${on ? 'on' : ''}" data-switch data-setting="${key}"></span></div>`;
}
function fieldItem(label, control, required = false) {
  return `<div class="form-item"><label class="form-label">${required ? '<span class="required">*</span>' : ''}${label}</label>${control}</div>`;
}
function fullField(label, control) {
  return `<div class="form-item form-col-2"><label class="form-label">${label}</label>${control}</div>`;
}

/* ---------------- 基本信息 ---------------- */
function basicSection() {
  return `<section class="card set-section" id="set-basic">
    <div class="card-head"><div class="card-title">基本信息</div><div class="card-extra"><span class="adm-muted">平台对外展示的名称、口号与版权信息</span></div></div>
    <div class="card-body">
      <div class="form-grid">
        ${fieldItem('平台名称', inputHTML('platformName', s('platformName', '中建数智平台')), true)}
        ${fieldItem('平台简称', inputHTML('platformShort', s('platformShort', '中建数智')))}
        ${fieldItem('集团名称', inputHTML('groupName', s('groupName', PLATFORM.company)))}
        ${fieldItem('平台口号', inputHTML('slogan', s('slogan', PLATFORM.slogan)))}
        ${fullField('版权信息', inputHTML('copyright', s('copyright', PLATFORM.copyright)))}
        ${fieldItem('备案号', inputHTML('recordNo', s('recordNo', '沪ICP备2026006688号-1')))}
        ${fieldItem('官网地址', inputHTML('website', s('website', 'https://demo.com')))}
        ${fieldItem('客服电话', inputHTML('servicePhone', s('servicePhone', '400-6688-966')))}
        ${fieldItem('运维单位', inputHTML('operatedBy', s('operatedBy', PLATFORM.operatedBy)))}
      </div>
      <div class="set-tip-inline">${icon('info', 13)}基本配置保存后写入 store.settings 与业务中台 Biz.db.settings，刷新后保留。</div>
    </div>
    <div class="card-foot"><button class="btn" data-reset-basic>恢复默认</button><div class="spacer"></div><button class="btn btn-primary" data-save>${icon('save', 13)} 保存配置</button></div>
  </section>`;
}

/* ---------------- 品牌主题 ---------------- */
function brandSection() {
  return `<section class="card set-section" id="set-brand">
    <div class="card-head"><div class="card-title">品牌主题</div><div class="card-extra"><span class="adm-muted">主题色即时应用于全平台，保存后持久生效</span></div></div>
    <div class="card-body">
      <div class="set-sub-title">主题色</div>
      <div class="set-swatch-grid">${THEME_COLORS.map(t => `<div class="set-swatch ${state.themeColor === t.color ? 'active' : ''}" data-theme-color="${t.color}" data-theme-name="${t.name}"><span class="sw-color" style="background:${t.color}"></span>${t.name}</div>`).join('')}</div>
      <div class="set-theme-preview">
        <div class="tp-side"><div class="tp-brand">${icon('landmark', 12)} 中建数智平台</div><div class="tp-menu active"></div><div class="tp-menu"></div><div class="tp-menu"></div><div class="tp-menu"></div></div>
        <div class="tp-main">
          <div class="tp-topbar"><span class="tp-dot"></span><span class="tp-line" style="width:64px"></span><span class="tp-line" style="width:34px"></span></div>
          <div class="tp-cards"><div class="tp-card"><div class="tp-bar"></div><div class="tp-line"></div><div class="tp-line" style="width:60%"></div></div>
            <div class="tp-card"><div class="tp-bar"></div><div class="tp-line"></div><div class="tp-line" style="width:70%"></div></div>
            <div class="tp-card"><div class="tp-bar"></div><div class="tp-line"></div><div class="tp-line" style="width:50%"></div></div></div>
          <div class="tp-actions"><span class="tp-btn">主要按钮</span><span class="tp-tag">标签</span><span class="tp-tab">页签</span><span class="tp-tab active">当前页签</span></div>
        </div>
      </div>
      <div class="form-grid mt16">
        ${fieldItem('品牌标识', `<div class="set-upload"><div class="set-upload-ico">${icon('landmark', 26)}</div><div class="set-upload-main"><div class="set-upload-title">中建数智平台标识</div><div class="set-upload-desc">建议尺寸 480×120，支持 PNG / SVG，大小不超过 2 MB</div></div><button class="btn btn-sm" data-upload-logo>${icon('upload', 13)} 上传 Logo</button></div>`)}
        ${fieldItem('登录页背景', `<div class="set-bg-grid">${LOGIN_BGS.map(bg => `<div class="set-bg-option ${state.loginBg === bg.key ? 'active' : ''}" data-login-bg="${bg.key}"><div class="set-bg-thumb" style="background:${bg.css}"><span class="set-bg-brand">中建数智平台</span></div><span>${bg.name}</span></div>`).join('')}</div>`)}
      </div>
      <div class="set-tip-inline">${icon('info', 13)}点击色板即时切换全平台主色（按钮 / 页签 / 链接 / 图表），同时持久化到本地配置。</div>
    </div>
    <div class="card-foot"><button class="btn" data-reset-theme>恢复默认主题</button><div class="spacer"></div><button class="btn btn-primary" data-save>${icon('save', 13)} 保存配置</button></div>
  </section>`;
}

/* ---------------- 安全设置 ---------------- */
function securitySection() {
  const complexity = String(s('passwordComplexity', '必须包含数字,必须包含特殊字符')).split(',');
  return `<section class="card set-section" id="set-security">
    <div class="card-head"><div class="card-title">安全设置</div><div class="card-extra">${UI.tag(s('securityLevel', '三级等保'), 'green', true)}</div></div>
    <div class="card-body">
      <div class="set-sub-title">密码策略</div>
      <div class="form-grid">
        ${fieldItem('密码最小长度', selectHTML('passwordMinLength', ['8 位', '10 位', '12 位'], s('passwordMinLength', '8 位')))}
        ${fieldItem('密码有效期', selectHTML('passwordExpire', ['90 天', '180 天', '365 天', '永久有效'], s('passwordExpire', '180 天')))}
        ${fullField('密码复杂度', `<div class="set-check-row">${['必须包含数字', '必须包含大小写字母', '必须包含特殊字符'].map(l => `<label class="checkbox"><input type="checkbox" data-set-check="passwordComplexity" value="${l}" ${complexity.includes(l) ? 'checked' : ''}><span>${l}</span></label>`).join('')}</div>`)}
      </div>
      <div class="set-sub-title">登录与会话</div>
      <div class="form-grid">
        ${fieldItem('登录失败锁定', selectHTML('loginFailLimit', ['3 次', '5 次', '10 次'], s('loginFailLimit', '5 次')))}
        ${fieldItem('账号锁定时长', selectHTML('lockDuration', ['15 分钟', '30 分钟', '60 分钟'], s('lockDuration', '30 分钟')))}
        ${fieldItem('会话超时时间', selectHTML('sessionTimeout', ['30 分钟', '1 小时', '2 小时', '8 小时'], s('sessionTimeout', '2 小时')))}
        ${fieldItem('允许登录时段', selectHTML('loginTimeRange', ['全天（00:00-24:00）', '工作时间（07:00-22:00）', '自定义'], s('loginTimeRange', '全天（00:00-24:00）')))}
      </div>
      <div class="set-switch-list mt12">
        ${switchRow('twoFactor', s('twoFactor', true), '双因子认证（2FA）', '管理员与敏感岗位登录时需二次验证（短信 / 企业微信）')}
        ${switchRow('sso', s('sso', true), '单点登录（SSO）', '对接集团统一身份认证平台，一处登录全平台通行')}
        ${switchRow('forcePwdChange', s('forcePwdChange', true), '首次登录强制修改密码', '新账号或重置密码后需在首次登录时修改初始密码')}
        ${switchRow('loginCaptcha', s('loginCaptcha', true), '登录验证码', '连续登录失败 3 次后强制开启图形验证码')}
      </div>
      <div class="notice-bar warn mt16">${icon('alert-triangle', 14)}安全策略调整将影响全平台账号，请谨慎操作；建议在非工作时段调整会话与登录策略。</div>
    </div>
    <div class="card-foot"><span class="adm-muted">最近一次安全检查：${todayStr()} · 未发现高危风险</span><div class="spacer"></div><button class="btn btn-primary" data-save>${icon('save', 13)} 保存配置</button></div>
  </section>`;
}

/* ---------------- 水印设置 ---------------- */
function watermarkSection() {
  const enabled = !!s('watermark', true);
  const text = normalizeWatermarkText(s('watermarkText', '中建数智平台 · 内部资料'));
  const opacity = Number(String(s('watermarkOpacity', 8)).replace('%', '')) || 8;
  const angle = Number(String(s('watermarkAngle', 18)).replace('°', '')) || 18;
  return `<section class="card set-section" id="set-watermark">
    <div class="card-head"><div class="card-title">水印设置</div><div class="card-extra"><span class="adm-muted">全站生效，可随时关闭</span></div></div>
    <div class="card-body">
      <div class="set-switch-list">${switchRow('watermark', enabled, '启用全站屏幕水印', '在全部页面叠加当前登录人 / 平台标识水印，防止敏感信息外泄')}</div>
      <div class="form-grid mt12">
        ${fieldItem('水印文案', inputHTML('watermarkText', text))}
        ${fieldItem('水印类型', selectHTML('watermarkType', ['文字水印', '用户名 + 工号', '系统标识'], s('watermarkType', '用户名 + 工号')))}
        ${fieldItem('透明度', `<div class="set-range-row"><input type="range" class="range" min="3" max="30" step="1" data-set="watermarkOpacity" data-live-wm value="${opacity}"><span class="set-range-val" id="wmOpacityVal">${opacity}%</span></div>`)}
        ${fieldItem('倾斜角度', selectHTML('watermarkAngle', ['0°', '15°', '18°', '30°', '45°'], `${angle}°`))}
      </div>
      <div class="set-sub-title">效果预览</div>
      <div class="set-wm-preview" id="wmPreview">${wmPreviewHTML(text, opacity / 100, angle, enabled)}</div>
      <div class="set-tip-inline">${icon('info', 13)}水印已真实应用于浏览器全站页面（右下角/全局平铺），关闭开关后立即移除；水印内容将包含当前登录账号信息。</div>
    </div>
    <div class="card-foot"><button class="btn" data-wm-refresh>${icon('refresh-cw', 13)} 刷新预览</button><div class="spacer"></div><button class="btn btn-primary" data-save>${icon('save', 13)} 保存配置</button></div>
  </section>`;
}
function wmPreviewHTML(text, opacity, angle, enabled) {
  const items = Array.from({ length: 16 }, () => `<span class="set-wm-item" style="opacity:${opacity}">${UI.esc(text)}</span>`).join('');
  return `<div class="set-wm-layer" style="transform:rotate(-${angle}deg);${enabled ? '' : 'opacity:.12'}">${items}</div>
    <div class="set-wm-content"><div class="set-wm-title">中建数智平台 · 合同审批单</div>
      <div class="set-wm-row"><span>合同编号：</span><b>HT-2026-1117-0086</b></div>
      <div class="set-wm-row"><span>合同名称：</span><b>中建八局数字供应链平台实施服务合同</b></div>
      <div class="set-wm-row"><span>合同金额：</span><b>5,180,000.00 元</b></div>
      <div class="set-wm-row"><span>当前审批人：</span><b>${UI.esc(Biz.currentUser().name)}（${UI.esc(Biz.currentUser().dept)}）</b></div>
      ${enabled ? '' : '<div class="set-wm-off">水印已关闭，敏感信息存在截屏外泄风险</div>'}
    </div>`;
}

/* ---------------- 通知设置 ---------------- */
function notificationSection() {
  return `<section class="card set-section" id="set-notification">
    <div class="card-head"><div class="card-title">通知设置</div><div class="card-extra"><span class="adm-muted">平台消息、待办提醒与告警推送渠道</span></div></div>
    <div class="card-body">
      <div class="set-switch-list">
        ${switchRow('notifyTodo', s('notifyTodo', true), '流程待办提醒', '有新待办或流程催办时推送到消息中心与移动端')}
        ${switchRow('notifyApproval', s('notifyApproval', true), '审批结果通知', '流程审批通过 / 驳回后通知发起人与相关人')}
        ${switchRow('notifyNotice', s('notifyNotice', true), '系统公告', '集团公告、版本升级与运维通知')}
        ${switchRow('notifySms', s('notifySms', true), '短信提醒', '加急待办与风险预警通过短信网关发送')}
        ${switchRow('notifyEmail', s('notifyEmail', false), '邮件提醒', '审批结果与报表订阅通过邮件发送')}
        ${switchRow('notifyInApp', s('notifyInApp', true), '站内消息', '平台顶栏消息中心统一接收全部通知')}
      </div>
      <div class="form-grid mt16">
        ${fieldItem('提醒频率', selectHTML('notifyFrequency', ['实时推送', '每 30 分钟汇总', '每小时汇总', '每日汇总'], s('notifyFrequency', '实时推送')))}
        ${fieldItem('免打扰时段', selectHTML('notifyQuiet', ['22:00 - 08:00', '23:00 - 07:00', '不开启'], s('notifyQuiet', '22:00 - 08:00')))}
      </div>
      <div class="set-tip-inline">${icon('info', 13)}免打扰时段内仅站内消息照常接收，短信与移动端推送将延迟至次日 08:00 发送。</div>
    </div>
    <div class="card-foot"><button class="btn" data-test-notify>${icon('send', 13)} 发送测试通知</button><div class="spacer"></div><button class="btn btn-primary" data-save>${icon('save', 13)} 保存配置</button></div>
  </section>`;
}

/* ---------------- 数据备份 ---------------- */
function backupRecords() {
  const list = store.state.settings.backups || [];
  return list.slice(0, 8).map(b => `<tr>
    <td class="mono text-2">${UI.esc(b.time)}</td>
    <td>${UI.tag(b.type, b.type === '手动备份' ? 'blue' : 'cyan')}</td>
    <td class="mono">${UI.esc(b.size)}</td>
    <td>${UI.tag('成功', 'green', true)}</td>
    <td><div class="row-op"><span class="op-link" data-backup-download="${UI.esc(b.id)}">再次导出</span><i class="op-sep"></i><span class="op-link" data-backup-restore="${UI.esc(b.id)}">恢复</span></div></td>
  </tr>`).join('') || `<tr><td colspan="5">${UI.empty('暂无备份记录', '点击「立即备份」导出业务数据快照', 'database')}</td></tr>`;
}
function backupSection() {
  const dbSize = (() => { try { return (new Blob([Biz.exportData()]).size / 1024).toFixed(1); } catch (e) { return '--'; } })();
  return `<section class="card set-section" id="set-backup">
    <div class="card-head"><div class="card-title">数据备份</div><div class="card-extra"><span class="adm-muted">业务数据快照导出 / 导入 / 恢复</span></div></div>
    <div class="card-body">
      <div class="set-switch-list">${switchRow('autoBackup', s('autoBackup', true), '自动备份', '每日凌晨 02:00 自动导出业务数据快照并加密存储')}</div>
      <div class="form-grid mt12">
        ${fieldItem('备份频率', selectHTML('backupFrequency', ['每日一次', '每 12 小时', '每周一次'], s('backupFrequency', '每日一次')))}
        ${fieldItem('保留份数', selectHTML('backupKeep', ['保留 7 份', '保留 15 份', '保留 30 份'], s('backupKeep', '保留 15 份')))}
        ${fieldItem('存储位置', selectHTML('backupLocation', ['集团私有云对象存储', '本地磁盘（/data/backup）', '异地灾备中心'], s('backupLocation', '集团私有云对象存储')))}
        ${fieldItem('加密方式', selectHTML('backupEncrypt', ['国密 SM4', 'AES-256', '不加密'], s('backupEncrypt', '国密 SM4')))}
      </div>
      <div class="set-sub-title">数据概览</div>
      <div class="backup-stat-grid">
        <div class="backup-stat"><b>${Biz.all('customers').length}</b><span>客户</span></div>
        <div class="backup-stat"><b>${Biz.all('contracts').length}</b><span>合同</span></div>
        <div class="backup-stat"><b>${Biz.all('employees').length}</b><span>员工</span></div>
        <div class="backup-stat"><b>${Biz.all('audit').length}</b><span>审计日志</span></div>
        <div class="backup-stat"><b>${dbSize} KB</b><span>当前数据量</span></div>
      </div>
      <div class="set-sub-title">备份记录 <span class="adm-muted">最近 ${(store.state.settings.backups || []).length} 次</span></div>
      <div class="table-wrap"><table class="data-table lite-table backup-table">
        <thead><tr><th style="width:190px">备份时间</th><th style="width:120px">备份类型</th><th style="width:120px">文件大小</th><th style="width:100px">状态</th><th>操作</th></tr></thead>
        <tbody id="backupBody">${backupRecords()}</tbody></table></div>
      <input type="file" id="importFile" accept="application/json,.json" style="display:none">
      <div class="set-tip-inline warn">${icon('alert-triangle', 13)}恢复 / 导入将覆盖当前业务数据并重新加载页面；重置演示数据将清空全部本地数据，请先导出备份。</div>
    </div>
    <div class="card-foot"><button class="btn btn-primary" data-backup-now>${icon('database', 13)} 立即备份</button>
      <button class="btn" data-backup-import>${icon('upload', 13)} 导入备份</button>
      <button class="btn" data-backup-restore-default>${icon('refresh-cw', 13)} 恢复默认数据</button>
      <div class="spacer"></div><span class="adm-muted">上次备份：${(store.state.settings.backups || [])[0] ? store.state.settings.backups[0].time : '暂无'}</span></div>
  </section>`;
}

/* ---------------- 关于平台 ---------------- */
function aboutSection() {
  const version = PLATFORM.version;
  const rows = ['customers', 'contracts', 'projects', 'employees', 'suppliers', 'audit'];
  return `<section class="card set-section" id="set-about">
    <div class="card-head"><div class="card-title">关于平台</div><div class="card-extra"><span class="more-link" data-check-update>${icon('refresh-cw', 12)} 检查更新</span></div></div>
    <div class="card-body">
      <div class="about-hero">
        <div class="about-logo">${icon('landmark', 30)}</div>
        <div><div class="about-name">中建数智平台</div><div class="about-sub">CSCEC Digital Intelligence Platform · 全程数字化运营平台</div>
          <div class="about-desc">面向中国建筑集团的一体化数字运营中枢，覆盖市场、销售、采购、合同、项目、客服、人事、财务、行政全业务过程。</div></div>
        <div class="about-ver"><span>当前版本</span><b>${version}</b><span>更新于 2026-11-15</span></div>
      </div>
      <div class="set-sub-title">许可信息</div>
      <div class="about-info-grid">
        <div class="about-info-row"><span>授权类型</span><b>企业版（集团统采）</b></div>
        <div class="about-info-row"><span>授权用户数</span><b>1,000 个账号</b></div>
        <div class="about-info-row"><span>授权到期</span><b>2027-12-31</b></div>
        <div class="about-info-row"><span>授权码</span><b class="mono">CSCEC-DIP-9F6E-2A7C-88B1</b></div>
        <div class="about-info-row"><span>运维单位</span><b>${UI.esc(PLATFORM.operatedBy)}</b></div>
        <div class="about-info-row"><span>服务等级</span><b>7×24 小时 · 2 小时响应</b></div>
      </div>
      <div class="set-sub-title">业务中台运行状态</div>
      <div class="about-data-grid">${rows.map(r => `<div class="about-data-cell"><b>${Biz.all(r).length}</b><span>${{ customers: '客户', contracts: '合同', projects: '项目', employees: '员工', suppliers: '供应商', audit: '审计日志' }[r]}</span></div>`).join('')}
        <div class="about-data-cell"><b>${(Biz.db.workflow.instances || []).length}</b><span>流程实例</span></div>
        <div class="about-data-cell"><b>${(Biz.db.workflow.tasks || []).filter(t => t.status === 'pending').length}</b><span>待办任务</span></div>
      </div>
      <div class="set-sub-title">更新日志</div>
      <div class="timeline about-timeline">
        <div class="timeline-item active"><span class="timeline-dot"></span><div class="timeline-title">V9.6.2 · 2026-11-15</div>
          <div class="timeline-content">业务中台深度升级：全部业务数据接入 Biz 中台，新增集成中心连接器健康巡检、审计中心风险处置、人事招聘录用全流程。</div></div>
        <div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">V9.6.1 · 2026-10-20</div>
          <div class="timeline-content">门户引擎支持自定义组件拖拽排序；数据报表新增经营分析看板模板。</div></div>
        <div class="timeline-item done"><span class="timeline-dot"></span><div class="timeline-title">V9.6.0 · 2026-09-28</div>
          <div class="timeline-content">发布低代码建模引擎；支持多组织分级分权；接入集团统一身份认证（SSO）。</div></div>
      </div>
    </div>
    <div class="card-foot"><button class="btn" data-help-center>帮助中心</button><button class="btn" data-contact-service>联系运维</button><div class="spacer"></div><button class="btn btn-primary" data-check-update>${icon('refresh-cw', 13)} 检查更新</button></div>
  </section>`;
}

/* ---------------- 页面 ---------------- */
function navHTML() {
  let lastGroup = '';
  return NAV_ITEMS.map(it => {
    let prefix = '';
    if (it.group !== lastGroup) { prefix = `<div class="set-nav-group">${it.group}</div>`; lastGroup = it.group; }
    return prefix + `<div class="set-nav-item ${state.activeNav === it.key ? 'active' : ''}" data-nav="${it.key}">${icon(it.icon, 16)}<span>${it.name}</span></div>`;
  }).join('') + `<div class="set-nav-tip">${icon('info', 13)}配置保存后写入 store.settings 与 Biz.db.settings，刷新后保留；主题色与水印支持即时预览。</div>
    <div class="set-nav-version"><b>中建数智平台</b><span>版本 ${PLATFORM.version} · 三级等保</span></div>`;
}
function renderPage() {
  state.themeColor = store.state.settings.themeColor || '#1f6fd6';
  state.loginBg = store.state.settings.loginBg || 'deep';
  return `<div class="page set-page">
    <div class="page-head">
      <div><div class="page-title">系统设置</div><div class="page-desc">基础信息、品牌主题、安全策略、水印、通知与数据备份统一配置，全部持久化保存</div></div>
      <div class="spacer"></div>
      <div class="page-head-actions">
        <button class="btn btn-danger" data-reset-demo>${icon('refresh-cw', 14)} 重置演示数据</button>
        <button class="btn btn-primary" data-save>${icon('save', 14)} 保存配置</button>
      </div>
    </div>
    <div class="set-layout">
      <aside class="card set-nav" id="setNav"><div class="card-body">${navHTML()}</div></aside>
      <div class="set-sections">${basicSection()}${brandSection()}${securitySection()}${watermarkSection()}${notificationSection()}${backupSection()}${aboutSection()}</div>
    </div>
  </div>`;
}

/* ---------------- 保存 / 应用 ---------------- */
function collectSettings() {
  const patch = {};
  document.querySelectorAll('[data-set]').forEach(el => {
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (el.dataset.set === 'watermarkOpacity') v = Number(el.value);
    patch[el.dataset.set] = v;
  });
  document.querySelectorAll('.switch[data-setting]').forEach(el => { patch[el.dataset.setting] = el.classList.contains('on'); });
  patch.passwordComplexity = [...document.querySelectorAll('[data-set-check="passwordComplexity"]')].filter(x => x.checked).map(x => x.value).join(',');
  patch.themeColor = state.themeColor;
  patch.loginBg = state.loginBg;
  return patch;
}
function saveSettings(ctx) {
  const patch = collectSettings();
  store.updateSettings(patch);
  Biz.db.settings = { ...(Biz.db.settings || {}), ...patch };
  Biz.persist();
  applyTheme(store.state.settings);
  applyWatermark(store.state.settings);
  Biz.audit('系统设置', '更新平台配置：' + Object.keys(patch).slice(0, 8).join('、') + (Object.keys(patch).length > 8 ? ' 等' : ''));
  ctx.toast('平台配置已保存并即时生效');
}
function refreshWatermarkPreview() {
  const box = document.querySelector('#wmPreview');
  if (!box) return;
  const text = normalizeWatermarkText((document.querySelector('[data-set="watermarkText"]') || {}).value || '中建数智平台 · 内部资料');
  const opacityEl = document.querySelector('[data-set="watermarkOpacity"]');
  const angleEl = document.querySelector('[data-set="watermarkAngle"]');
  const enabledEl = document.querySelector('.switch[data-setting="watermark"]');
  const opacity = Number(opacityEl ? opacityEl.value : 8) / 100;
  const angle = Number(String(angleEl ? angleEl.value : '18').replace('°', '')) || 18;
  const enabled = enabledEl ? enabledEl.classList.contains('on') : true;
  box.innerHTML = wmPreviewHTML(text, opacity, angle, enabled);
  const val = document.querySelector('#wmOpacityVal');
  if (val && opacityEl) val.textContent = opacityEl.value + '%';
  applyWatermark({ ...store.state.settings, watermark: enabled, watermarkText: text, watermarkOpacity: opacity * 100, watermarkAngle: angle + '°' });
}

/* ---------------- 备份动作 ---------------- */
function downloadFile(content, filename, type = 'application/json') {
  const blob = new Blob([content], { type });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = filename; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 3000);
}
function buildBackup() {
  return JSON.stringify({
    meta: { version: Biz.db.meta.version, createdAt: new Date().toISOString(), platform: '中建数智平台' },
    biz: JSON.parse(Biz.exportData()),
    settings: store.state.settings,
    user: store.state.user
  }, null, 2);
}
function recordBackup(size) {
  const list = store.state.settings.backups || [];
  list.unshift({ id: 'bk' + Date.now(), time: nowStr(), type: '手动备份', size: size + ' KB' });
  store.state.settings.backups = list.slice(0, 12);
  store.save();
}
function renderBackupRows() {
  const el = document.querySelector('#backupBody');
  if (el) el.innerHTML = backupRecords();
}
function doBackup(ctx) {
  const json = buildBackup();
  const size = (new Blob([json]).size / 1024).toFixed(1);
  downloadFile(json, '中建数智平台_数据备份_' + todayStr() + '.json');
  recordBackup(size);
  renderBackupRows();
  Biz.audit('系统设置', `导出业务数据备份（${size} KB）`);
  ctx.toast(`备份已导出（${size} KB），记录已保存`);
}
function doImport(ctx, file) {
  const reader = new FileReader();
  reader.onload = () => {
    try {
      const data = JSON.parse(reader.result);
      const bizDb = data.biz || data;
      if (!bizDb.meta || !bizDb.meta.version) throw new Error('备份文件格式不正确：缺少业务中台数据');
      ctx.confirm({
        title: '导入数据备份', danger: true,
        text: `确认导入备份「${data.meta && data.meta.createdAt ? String(data.meta.createdAt).slice(0, 19).replace('T', ' ') : file.name}」吗？导入后将覆盖当前全部业务数据并重新加载。`,
        okText: '确认导入',
        onOk() {
          try {
            Biz.importData(JSON.stringify(bizDb));
            if (data.settings) { store.state.settings = { ...store.state.settings, ...data.settings }; store.save(); }
            Biz.audit('系统设置', '导入业务数据备份并恢复');
            UI.toast('备份导入成功，正在重新加载…');
            setTimeout(() => location.reload(), 700);
          } catch (e) { UI.toast('导入失败：' + e.message, 'error'); }
        }
      });
    } catch (e) { UI.toast('导入失败：' + e.message, 'error'); }
  };
  reader.readAsText(file);
}

/* ---------------- 页面模块 ---------------- */
export default {
  render() {
    if (!Biz.can('platform')) {
      return `<div class="page"><div class="empty-state" style="padding:80px 0"><div class="empty-icon">${icon('lock', 30)}</div><div class="empty-title">暂无访问权限</div><div class="empty-desc">当前角色（${UI.esc(Biz.currentUser().role)}）未开通「系统管理」权限</div></div></div>`;
    }
    return renderPage();
  },
  mount(ctx) {
    const root = document.querySelector('.set-page');
    if (!root) return;
    applyTheme(store.state.settings);
    applyWatermark(store.state.settings);

    /* 左侧导航 + 滚动高亮 */
    const nav = root.querySelector('#setNav');
    const content = root.closest('.content');
    const sections = [...root.querySelectorAll('.set-section')];
    let navLockUntil = 0;
    const setActive = (key) => {
      state.activeNav = key;
      nav.querySelectorAll('[data-nav]').forEach(el => el.classList.toggle('active', el.dataset.nav === key));
    };
    nav.querySelectorAll('[data-nav]').forEach(item => item.addEventListener('click', () => {
      const target = document.querySelector('#set-' + item.dataset.nav);
      if (!target) return;
      setActive(item.dataset.nav);
      navLockUntil = Date.now() + 1500;
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }));
    if (content) {
      const onScroll = () => {
        if (!root.isConnected) { content.removeEventListener('scroll', onScroll); return; }
        if (Date.now() < navLockUntil) return;
        const top = content.getBoundingClientRect().top;
        let current = sections[0];
        sections.forEach(sec => { if (sec.getBoundingClientRect().top - top <= 120) current = sec; });
        if (current) setActive(current.id.replace('set-', ''));
      };
      content.addEventListener('scroll', onScroll, { passive: true });
    }

    /* 主题色：即时应用 */
    root.querySelectorAll('[data-theme-color]').forEach(sw => sw.addEventListener('click', () => {
      state.themeColor = sw.dataset.themeColor;
      root.querySelectorAll('[data-theme-color]').forEach(x => x.classList.toggle('active', x === sw));
      store.updateSettings({ themeColor: state.themeColor });
      Biz.db.settings = { ...(Biz.db.settings || {}), themeColor: state.themeColor };
      Biz.persist();
      applyTheme(store.state.settings);
      Biz.audit('系统设置', `切换平台主题色：${sw.dataset.themeName}（${state.themeColor}）`);
      ctx.toast(`主题色已切换为「${sw.dataset.themeName}」并全局生效`);
    }));
    root.querySelectorAll('[data-login-bg]').forEach(bg => bg.addEventListener('click', () => {
      state.loginBg = bg.dataset.loginBg;
      root.querySelectorAll('[data-login-bg]').forEach(x => x.classList.toggle('active', x === bg));
      store.updateSettings({ loginBg: state.loginBg });
      ctx.toast('登录页背景已选择，保存后下次登录生效');
    }));

    /* 开关 / 输入实时联动 */
    root.addEventListener('click', (e) => {
      const sw = e.target.closest('.switch[data-switch]');
      if (!sw) return;
      sw.classList.toggle('on');
      if (sw.dataset.setting === 'watermark') refreshWatermarkPreview();
    });
    root.addEventListener('input', (e) => {
      if (e.target.matches('[data-set="watermarkText"]') || e.target.matches('[data-set="watermarkOpacity"]')) refreshWatermarkPreview();
    });
    root.addEventListener('change', (e) => {
      if (e.target.matches('[data-set="watermarkAngle"]')) refreshWatermarkPreview();
      if (e.target.matches('#importFile') && e.target.files && e.target.files[0]) doImport(ctx, e.target.files[0]);
    });

    /* 按钮委托 */
    root.addEventListener('click', (e) => {
      if (e.target.closest('[data-save]')) { saveSettings(ctx); return; }
      if (e.target.closest('[data-reset-demo]')) {
        ctx.confirm({
          title: '重置演示数据', danger: true,
          text: '将清空本地登录态、业务中台数据与平台配置（Biz.audit / 员工 / 流程 / 集成日志等全部重置），恢复为初始演示状态。该操作不可撤销，建议先导出备份。',
          okText: '确认重置',
          onOk() {
            Biz.reset(); store.reset();
            UI.toast('演示数据已重置，正在重新加载…');
            setTimeout(() => location.reload(), 600);
          }
        });
        return;
      }
      if (e.target.closest('[data-reset-basic]')) {
        const defaults = { platformName: '中建数智平台', platformShort: '中建数智', groupName: PLATFORM.company, slogan: PLATFORM.slogan, copyright: PLATFORM.copyright, recordNo: '沪ICP备2026006688号-1', website: 'https://demo.com', servicePhone: '400-6688-966', operatedBy: PLATFORM.operatedBy };
        Object.keys(defaults).forEach(k => { const el = root.querySelector(`[data-set="${k}"]`); if (el) el.value = defaults[k]; });
        ctx.toast('已恢复基本信息默认值，点击「保存配置」生效', 'warn');
        return;
      }
      if (e.target.closest('[data-reset-theme]')) {
        state.themeColor = '#1f6fd6'; state.loginBg = 'deep';
        root.querySelectorAll('[data-theme-color]').forEach(x => x.classList.toggle('active', x.dataset.themeColor === '#1f6fd6'));
        root.querySelectorAll('[data-login-bg]').forEach(x => x.classList.toggle('active', x.dataset.loginBg === 'deep'));
        store.updateSettings({ themeColor: '#1f6fd6', loginBg: 'deep' });
        applyTheme(store.state.settings);
        ctx.toast('已恢复默认主题色与登录页背景', 'warn');
        return;
      }
      if (e.target.closest('[data-upload-logo]')) { ctx.toast('品牌标识已使用集团标准 Logo，当前版本不支持在线替换文件', 'warn'); return; }
      if (e.target.closest('[data-wm-refresh]')) { refreshWatermarkPreview(); ctx.toast('水印已按当前配置应用到全站'); return; }
      if (e.target.closest('[data-test-notify]')) {
        Biz.notify({ type: '系统', title: '测试通知：平台通知通道正常', detail: `发送时间 ${nowStr()}，通知渠道：站内消息 / 移动端`, link: '/platform/settings' });
        Biz.audit('系统设置', '发送通知测试消息');
        ctx.toast('测试通知已发送至消息中心');
        return;
      }
      if (e.target.closest('[data-backup-now]')) { doBackup(ctx); return; }
      if (e.target.closest('[data-backup-import]')) { root.querySelector('#importFile').click(); return; }
      if (e.target.closest('[data-backup-restore-default]')) {
        ctx.confirm({ title: '恢复默认数据', danger: true, text: '将重置业务中台全部数据（客户/合同/项目/流程/员工/集成日志等）为初始种子状态，平台配置保留。是否继续？', okText: '确认恢复', onOk() { Biz.reset(); Biz.audit('系统设置', '恢复业务中台默认数据'); UI.toast('业务数据已恢复默认，正在重新加载…'); setTimeout(() => location.reload(), 600); } });
        return;
      }
      const bkDownload = e.target.closest('[data-backup-download]');
      if (bkDownload) { doBackup(ctx); return; }
      const bkRestore = e.target.closest('[data-backup-restore]');
      if (bkRestore) {
        ctx.confirm({ title: '恢复备份', danger: true, text: '请选择之前导出的 JSON 备份文件进行恢复，恢复将覆盖当前业务数据。', okText: '选择备份文件', onOk() { root.querySelector('#importFile').click(); } });
        return;
      }
      if (e.target.closest('[data-check-update]')) { ctx.toast('当前已是最新版本 ' + PLATFORM.version); return; }
      if (e.target.closest('[data-help-center]')) { ctx.toast('已打开帮助中心：平台配置使用指南'); return; }
      if (e.target.closest('[data-contact-service]')) { ctx.toast('运维服务：400-6688-966 · 7×24 小时'); return; }
    });
  },
  manualTabs: true
};
