export function money(n, digits = 1) {
  const v = Number(n || 0);
  if (Math.abs(v) >= 100000000) return (v / 100000000).toFixed(2) + '亿';
  if (Math.abs(v) >= 10000) return (v / 10000).toFixed(digits) + '万';
  return v.toLocaleString('zh-CN');
}
export function num(n, digits = 0) { return Number(n || 0).toLocaleString('zh-CN', { maximumFractionDigits: digits }); }
export function pct(n) { return Math.round(Number(n || 0) * 100) / 100; }
export function date(v) { return v ? String(v).slice(0, 10) : '--'; }
export function md(v) { const s = date(v); return s === '--' ? '--' : s.slice(5); }
export function daysBetween(a, b) {
  const s = new Date(String(a).slice(0, 10) + 'T00:00:00'); const e = new Date(String(b).slice(0, 10) + 'T00:00:00');
  if (isNaN(s) || isNaN(e)) return 0; return Math.round((e - s) / 86400000);
}
export function addDays(v, n) {
  const d = v instanceof Date ? new Date(v.getTime()) : new Date(String(v).slice(0, 10) + 'T00:00:00');
  if (isNaN(d)) return v;
  d.setDate(d.getDate() + n);
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}
export function today() { return new Date().toISOString().slice(0, 10); }
export function timeAgo(v) {
  const t = new Date(String(v).replace(' ', 'T')).getTime(); if (isNaN(t)) return '--';
  const diff = Date.now() - t; const m = Math.floor(diff / 60000);
  if (m < 1) return '刚刚'; if (m < 60) return m + '分钟前'; const h = Math.floor(m / 60);
  if (h < 24) return h + '小时前'; const d = Math.floor(h / 24); if (d < 30) return d + '天前';
  return date(v);
}
export function progressColor(v) { return v >= 90 ? '#22b573' : v >= 60 ? '#2f7fe0' : v >= 30 ? '#f2a93b' : '#e4555f'; }
export function healthColor(h) { return h === '健康' ? '#22b573' : h === '关注' ? '#f2a93b' : '#e4555f'; }
export function statusColor(s) {
  const map = { '已完成': '#22b573', '进行中': '#2f7fe0', '未开始': '#8a99ad', '已延期': '#e4555f', '已暂停': '#9aa9bd', '已结项': '#22b573', '验收交付': '#7a6ff0', '风险': '#e4555f', '关注': '#f2a93b', '健康': '#22b573', '待审批': '#f2a93b', '审批中': '#f2a93b', '已通过': '#22b573', '已驳回': '#e4555f', 'pending': '#f2a93b', 'approved': '#22b573', 'rejected': '#e4555f' };
  return map[s] || '#2f7fe0';
}
export function avatarColor(name) {
  const colors = ['#2f7fe0', '#22b573', '#7a6ff0', '#f2a93b', '#21b3a3', '#e4555f'];
  let c = 0; for (const ch of String(name || '')) c += ch.charCodeAt(0);
  return colors[c % colors.length];
}
export const pretty = (s) => String(s || '').replace(/_/g, ' ');
