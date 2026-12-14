/* 运行模式：领导决策驾驶舱（jsc）/ 项目管理中心（xm） */
const host = (typeof location !== 'undefined' && location.hostname) ? location.hostname : '';
function queryMode() {
  try {
    const h = (typeof location !== 'undefined' && location.hash) ? location.hash : '';
    const s = (typeof location !== 'undefined' && location.search) ? location.search : '';
    const m1 = h.match(/[?&]mode=(lead|pm)/) || s.match(/[?&]mode=(lead|pm)/);
    if (m1) return m1[1];
  } catch (e) {}
  return '';
}
export const IS_LOCAL = /^(localhost|127\.0\.0\.1|0\.0\.0\.0)$/.test(host) || host === '';
export const APP_MODE = host.indexOf('jsc') >= 0 ? 'lead' : (host.indexOf('xm') >= 0 ? 'pm' : (queryMode() || uni.getStorageSync('zj.mobile.mode') || 'lead'));
export const APP_CONFIG = {
  lead: {
    mode: 'lead', name: '领导决策驾驶舱', en: 'DECISION COCKPIT', brand: '中建数智平台', host: 'jsc.zj.demo.wop.cc',
    user: { name: '陈一凡', title: '集团领导 · 演示账号', dept: '集团数字化管理部', role: '决策层', avatar: '陈' },
    theme: 'dark'
  },
  pm: {
    mode: 'pm', name: '项目管理中心', en: 'PROJECT MANAGEMENT', brand: '中建数智平台', host: 'xm.zj.demo.wop.cc',
    user: { name: '陈一凡', title: '项目经理 · 演示账号', dept: '项目管理部', role: '项目经理', avatar: '陈' },
    theme: 'light'
  }
}[APP_MODE] || { mode: 'lead' };

export function setMode(mode) {
  if (mode !== 'lead' && mode !== 'pm') return;
  uni.setStorageSync('zj.mobile.mode', mode);
  uni.reLaunch({ url: '/pages/launch/index?mode=' + mode });
}
