import { daysBetween, date, addDays } from './format';
export function taskDuration(t) {
  if (t.type === 'milestone') return 0;
  return Math.max(1, daysBetween(t.start, t.end) + 1);
}
export function criticalPath(tasks) {
  const map = new Map(tasks.map(t => [t.id, t]));
  const preds = (t) => (t.deps || []).map(d => map.get(typeof d === 'string' ? d : d.id)).filter(Boolean);
  const memo = new Map();
  const calc = (id, stack = new Set()) => {
    if (memo.has(id)) return memo.get(id);
    if (stack.has(id)) return 0;
    stack.add(id);
    const t = map.get(id); if (!t) return 0;
    let best = 0; preds(t).forEach(p => { best = Math.max(best, calc(p.id, stack)); });
    const v = taskDuration(t) + best; memo.set(id, v); return v;
  };
  tasks.forEach(t => calc(t.id));
  const max = Math.max(...tasks.map(t => memo.get(t.id) || 0), 0);
  const out = new Set();
  const mark = (t) => { if (!t) return; out.add(t.id); const remain = (memo.get(t.id) || taskDuration(t)) - taskDuration(t); const p = preds(t).find(x => (memo.get(x.id) || 0) === remain); if (p) mark(p); };
  tasks.filter(t => (memo.get(t.id) || 0) === max).forEach(mark);
  return out;
}
export function ganttRange(items) {
  const all = [];
  items.forEach(i => { [i.start, i.end, i.date, i.baselineStart, i.baselineEnd].forEach(v => { if (v) { const d = new Date(String(v).slice(0, 10) + 'T00:00:00'); if (!isNaN(d)) all.push(d); } }); });
  if (!all.length) { const t = new Date(); return { start: addDays(t, -7), end: addDays(t, 30) }; }
  const min = new Date(Math.min(...all.map(d => d.getTime()))); const max = new Date(Math.max(...all.map(d => d.getTime())));
  return { start: addDays(new Date(min.getTime()), -2), end: addDays(new Date(max.getTime()), 5) };
}
