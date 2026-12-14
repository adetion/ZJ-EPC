/* 审批页面模式同步：uni-app H5 本地预览通过 storage 切换 lead/pm 时，将 store 主题对齐到当前路由所属端。
   注意：utils/mode.js 的 APP_CONFIG 是"当前端配置对象"而非两端映射，不能按 mode 取值；
   这里只切换 store.mode，共享组件（AppHeader/TabBar/KpiCard 等）均以 store.mode 判定明暗主题。 */
import { store } from '../../store/index.js';

function normalize(mode) {
  return mode === 'lead' || mode === 'pm' ? mode : '';
}

export function syncPageMode() {
  let stored = '';
  try { stored = uni.getStorageSync('zj.mobile.mode'); } catch (e) { /* ignore */ }
  const mode = normalize(stored);
  if (mode) store.mode = mode;
  return store.mode;
}

/* 路由固定端模式：本地预览（storage 可能滞后）或 SPA 内切换时，强制 store 与路由所属端一致 */
export function applyMode(mode) {
  const m = normalize(mode);
  if (m) store.mode = m;
  return store.mode;
}
