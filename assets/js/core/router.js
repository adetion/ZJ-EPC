/* ============================================================
   中建数智平台 · 哈希路由
   ============================================================ */
export function parseHash(hash = location.hash) {
  let raw = String(hash || '').replace(/^#/, '');
  if (!raw) raw = '/workbench';
  const [pathPart, queryPart] = raw.split('?');
  const path = '/' + pathPart.replace(/^\/+/, '');
  const query = {};
  (queryPart || '').split('&').filter(Boolean).forEach(kv => {
    const [k, v = ''] = kv.split('=');
    query[decodeURIComponent(k)] = decodeURIComponent(v);
  });
  return { path: path.replace(/\/+$/, '') || '/workbench', query, raw };
}

export function matchRoute(path, routes) {
  for (const r of routes) {
    if (r.path === path) return { route: r, params: {} };
    if (r.path.includes(':')) {
      const rSeg = r.path.split('/').filter(Boolean);
      const pSeg = path.split('/').filter(Boolean);
      if (rSeg.length !== pSeg.length) continue;
      const params = {};
      let ok = true;
      rSeg.forEach((s, i) => {
        if (s.startsWith(':')) params[s.slice(1)] = decodeURIComponent(pSeg[i]);
        else if (s !== pSeg[i]) ok = false;
      });
      if (ok) return { route: r, params };
    }
  }
  return null;
}

export function navigate(path, query = {}) {
  const qs = Object.entries(query).filter(([, v]) => v !== undefined && v !== null && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(v)}`).join('&');
  const target = '#' + (path.startsWith('/') ? path : '/' + path) + (qs ? '?' + qs : '');
  if (location.hash === target) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = target;
}

export function back() { history.back(); }

export function currentPath() { return parseHash().path; }
