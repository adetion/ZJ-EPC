/* ============================================================
   中建数智平台 · 图表引擎（基于 Apache ECharts 5）
   ============================================================ */
const PALETTE = ['#2f7fe0', '#23b7e5', '#21b3a3', '#f2a93b', '#7a6ff0', '#ef6fa2', '#5b8ff9', '#61d4b3', '#f6bd16', '#7262fd'];

const BASE = {
  color: PALETTE,
  textStyle: {
    fontFamily: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", sans-serif',
    color: '#55637a'
  },
  animationDuration: 700,
  animationEasing: 'cubicOut',
  tooltip: {
    trigger: 'axis',
    backgroundColor: 'rgba(255,255,255,.98)',
    borderColor: '#e6edf5',
    borderWidth: 1,
    padding: [8, 12],
    textStyle: { color: '#33415c', fontSize: 12 },
    extraCssText: 'box-shadow:0 6px 22px rgba(15,40,80,.14);border-radius:5px;',
    axisPointer: { type: 'line', lineStyle: { color: '#cfdff2', type: 'dashed' } }
  },
  grid: { left: 12, right: 18, top: 34, bottom: 8, containLabel: true },
  legend: { show: false },
  xAxis: {
    type: 'category',
    axisLine: { lineStyle: { color: '#e8edf3' } },
    axisTick: { show: false },
    axisLabel: { color: '#8a99ad', fontSize: 11, margin: 10 }
  },
  yAxis: {
    type: 'value',
    splitLine: { lineStyle: { color: '#f0f3f8', type: 'dashed' } },
    axisLabel: { color: '#8a99ad', fontSize: 11 },
    axisLine: { show: false },
    axisTick: { show: false }
  }
};

const insts = new Map();
let uid = 0;

function merge(base, extra) {
  if (!extra) return base;
  const out = Array.isArray(base) ? [...base] : { ...base };
  for (const k of Object.keys(extra)) {
    const bv = out[k], ov = extra[k];
    if (ov && typeof ov === 'object' && !Array.isArray(ov) && bv && typeof bv === 'object' && !Array.isArray(bv)) {
      out[k] = merge(bv, ov);
    } else {
      out[k] = ov;
    }
  }
  return out;
}

function resolve(el) {
  if (!el) return null;
  if (typeof el === 'string') {
    if (el.startsWith('#')) return document.querySelector(el);
    const found = [...document.querySelectorAll(`[data-echart="${el}"]`)];
    return found[found.length - 1] || null;
  }
  return el;
}

export function render(el, option) {
  const node = resolve(el);
  if (!node || !window.echarts) return null;
  let chart = insts.get(node);
  if (!chart) {
    chart = window.echarts.init(node, null, { renderer: 'canvas' });
    insts.set(node, chart);
    if (window.ResizeObserver) {
      const ro = new ResizeObserver(() => chart && chart.resize());
      ro.observe(node);
      chart.__ro = ro;
    }
  }
  const opt = merge(merge({}, BASE), option);
  chart.setOption(opt, true);
  return chart;
}

export function dispose(el) {
  const node = resolve(el);
  if (!node) return;
  const chart = insts.get(node);
  if (chart) { chart.__ro && chart.__ro.disconnect(); chart.dispose(); insts.delete(node); }
}

export function disposeAll(root) {
  insts.forEach((chart, node) => {
    const stale = !root || !root.contains(node);
    if (stale) { chart.__ro && chart.__ro.disconnect(); chart.dispose(); insts.delete(node); }
  });
}

export function resizeAll() { insts.forEach(c => c.resize()); }
window.addEventListener('resize', () => resizeAll());

/* ---------------- 常用图表构造 ---------------- */
export function line({ categories = [], series = [], smooth = true, area = false, yName = '', showLegend = false, grid } = {}) {
  return {
    grid: grid || { left: 12, right: 18, top: showLegend ? 44 : 26, bottom: 8, containLabel: true },
    legend: { show: showLegend, top: 0, right: 4, itemWidth: 12, itemHeight: 8, textStyle: { color: '#8a99ad', fontSize: 11 } },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', boundaryGap: false, data: categories },
    yAxis: { type: 'value', name: yName, nameTextStyle: { color: '#a5b2c4', fontSize: 11, padding: [0, 0, 4, -18] } },
    series: series.map((s, i) => ({
      name: s.name || `系列${i + 1}`,
      type: 'line',
      smooth,
      symbol: 'circle',
      symbolSize: 5,
      showSymbol: categories.length <= 16,
      lineStyle: { width: 2.2 },
      areaStyle: area || s.area ? {
        opacity: .14,
        color: new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
          { offset: 0, color: s.color || PALETTE[i % PALETTE.length] },
          { offset: 1, color: 'rgba(255,255,255,0)' }
        ])
      } : undefined,
      color: s.color,
      data: s.data
    }))
  };
}

export function bar({ categories = [], series = [], horizontal = false, stacked = false, yName = '', showLegend = false, barWidth = 14, grid } = {}) {
  const catAxis = {
    type: 'category', data: categories,
    axisLabel: { color: '#8a99ad', fontSize: 11, interval: 0, rotate: categories.some(c => String(c).length > 5) ? 0 : 0, overflow: 'truncate', width: 78 },
    axisLine: { lineStyle: { color: '#e8edf3' } }, axisTick: { show: false }
  };
  const valAxis = {
    type: 'value',
    splitLine: { lineStyle: { color: '#f0f3f8', type: 'dashed' } },
    axisLabel: { color: '#8a99ad', fontSize: 11 }, axisLine: { show: false }, axisTick: { show: false },
    name: yName, nameTextStyle: { color: '#a5b2c4', fontSize: 11 }
  };
  return {
    grid: grid || { left: 12, right: 18, top: showLegend ? 44 : 26, bottom: 8, containLabel: true },
    legend: { show: showLegend, top: 0, right: 4, itemWidth: 12, itemHeight: 8, textStyle: { color: '#8a99ad', fontSize: 11 } },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow', shadowStyle: { color: 'rgba(31,111,214,.05)' } } },
    xAxis: horizontal ? valAxis : catAxis,
    yAxis: horizontal ? catAxis : valAxis,
    series: series.map((s, i) => ({
      name: s.name || `系列${i + 1}`,
      type: 'bar',
      stack: stacked ? 'total' : undefined,
      barWidth: s.barWidth || barWidth,
      itemStyle: {
        borderRadius: horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0],
        color: s.color || (series.length === 1
          ? new window.echarts.graphic.LinearGradient(0, 0, 0, 1, [
            { offset: 0, color: '#4f97ec' }, { offset: 1, color: '#2f7fe0' }])
          : undefined)
      },
      data: s.data
    }))
  };
}

export function donut({ data = [], centerText = '', centerSub = '', radius = ['58%', '78%'], showLegend = true, legendRight = false } = {}) {
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c} ({d}%)' },
    legend: showLegend ? {
      show: true, orient: legendRight ? 'vertical' : 'horizontal',
      right: legendRight ? 6 : undefined, top: legendRight ? 'center' : undefined, bottom: legendRight ? undefined : 0,
      left: legendRight ? undefined : 'center',
      itemWidth: 8, itemHeight: 8, icon: 'circle', textStyle: { color: '#8a99ad', fontSize: 11 }, itemGap: 12
    } : { show: false },
    series: [{
      type: 'pie',
      radius,
      center: ['50%', legendRight ? '50%' : '44%'],
      avoidLabelOverlap: true,
      itemStyle: { borderColor: '#fff', borderWidth: 2 },
      label: { show: false },
      data
    }],
    graphic: centerText ? [
      { type: 'text', left: 'center', top: legendRight ? '38%' : '33%', style: { text: centerText, fontSize: 22, fontWeight: 700, fill: '#1d2b45', fontFamily: 'DIN Alternate, Arial' } },
      { type: 'text', left: 'center', top: legendRight ? '48%' : '45%', style: { text: centerSub, fontSize: 11, fill: '#8a99ad' } }
    ] : []
  };
}

export function gauge({ value = 75, name = '', color = '#2f7fe0', max = 100, unit = '%', splitNumber = 5 } = {}) {
  return {
    series: [{
      type: 'gauge',
      startAngle: 210, endAngle: -30,
      min: 0, max, splitNumber,
      radius: '92%',
      center: ['50%', '56%'],
      progress: { show: true, width: 9, roundCap: true, itemStyle: { color } },
      axisLine: { lineStyle: { width: 9, color: [[1, '#edf2f9']] } },
      axisTick: { show: false },
      splitLine: { length: 5, distance: 4, lineStyle: { width: 1, color: '#e4ebf4' } },
      axisLabel: { show: false },
      pointer: { show: false },
      anchor: { show: false },
      title: { show: true, offsetCenter: [0, '34%'], fontSize: 11, color: '#8a99ad' },
      detail: {
        valueAnimation: true, offsetCenter: [0, '4%'], fontSize: 24, fontWeight: 700, color: '#1d2b45',
        formatter: (v) => `${v}${unit}`, fontFamily: 'DIN Alternate, Arial'
      },
      data: [{ value, name }]
    }]
  };
}

export function radar({ indicators = [], series = [], showLegend = true } = {}) {
  return {
    tooltip: { trigger: 'item' },
    legend: { show: showLegend, bottom: 0, itemWidth: 10, itemHeight: 8, icon: 'roundRect', textStyle: { color: '#8a99ad', fontSize: 11 } },
    radar: {
      center: ['50%', '47%'],
      radius: '64%',
      indicator: indicators,
      splitNumber: 4,
      axisName: { color: '#7d8ca3', fontSize: 11 },
      splitLine: { lineStyle: { color: '#e3ebf5' } },
      splitArea: { areaStyle: { color: ['rgba(247,250,254,.6)', 'rgba(255,255,255,.6)'] } },
      axisLine: { lineStyle: { color: '#e3ebf5' } }
    },
    series: [{
      type: 'radar',
      symbol: 'circle',
      symbolSize: 4,
      data: series.map((s, i) => ({
        name: s.name,
        value: s.data,
        lineStyle: { width: 2, color: s.color || PALETTE[i] },
        itemStyle: { color: s.color || PALETTE[i] },
        areaStyle: { opacity: i === 0 ? .18 : .1, color: s.color || PALETTE[i] }
      }))
    }]
  };
}

export function funnel({ data = [], labelPos = 'inside' } = {}) {
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c}' },
    legend: { show: true, bottom: 0, itemWidth: 9, itemHeight: 9, icon: 'circle', textStyle: { color: '#8a99ad', fontSize: 11 } },
    series: [{
      type: 'funnel',
      left: '8%', right: '8%', top: 10, bottom: 32,
      minSize: '30%',
      sort: 'descending',
      gap: 2,
      label: { show: true, position: labelPos, color: '#fff', fontSize: 11, formatter: '{b}\n{c}' },
      labelLine: { show: false },
      itemStyle: { borderColor: '#fff', borderWidth: 1 },
      data
    }]
  };
}

export function pie({ data = [], radius = '62%', showLegend = true, rose = false } = {}) {
  return {
    tooltip: { trigger: 'item', formatter: '{b}：{c} ({d}%)' },
    legend: showLegend ? { show: true, bottom: 0, itemWidth: 8, itemHeight: 8, icon: 'circle', textStyle: { color: '#8a99ad', fontSize: 11 } } : { show: false },
    series: [{
      type: 'pie',
      radius: rose ? ['18%', radius] : radius,
      roseType: rose ? 'radius' : undefined,
      center: ['50%', '44%'],
      itemStyle: { borderColor: '#fff', borderWidth: 2 },
      label: { show: false },
      data
    }]
  };
}

export function stackedArea({ categories = [], series = [], showLegend = true } = {}) {
  return {
    grid: { left: 12, right: 18, top: 40, bottom: 8, containLabel: true },
    legend: { show: showLegend, top: 0, right: 4, itemWidth: 12, itemHeight: 8, textStyle: { color: '#8a99ad', fontSize: 11 } },
    tooltip: { trigger: 'axis' },
    xAxis: { type: 'category', boundaryGap: false, data: categories },
    yAxis: { type: 'value' },
    series: series.map((s, i) => ({
      name: s.name, type: 'line', stack: 'total', smooth: true, showSymbol: false,
      lineStyle: { width: 1.6 },
      areaStyle: { opacity: .35 },
      data: s.data
    }))
  };
}

export function horizontalRank({ data = [], color = '#2f7fe0', max } = {}) {
  const sorted = [...data].sort((a, b) => a.value - b.value);
  return {
    grid: { left: 8, right: 40, top: 8, bottom: 6, containLabel: true },
    tooltip: { trigger: 'axis', axisPointer: { type: 'shadow' } },
    xAxis: { type: 'value', splitLine: { show: false }, axisLabel: { show: false }, axisLine: { show: false } },
    yAxis: {
      type: 'category', data: sorted.map(d => d.name),
      axisLine: { show: false }, axisTick: { show: false },
      axisLabel: { color: '#55637a', fontSize: 11.5 }
    },
    series: [{
      type: 'bar', barWidth: 11,
      itemStyle: { borderRadius: [0, 6, 6, 0], color: new window.echarts.graphic.LinearGradient(0, 0, 1, 0, [{ offset: 0, color: '#7fb5f0' }, { offset: 1, color }]) },
      label: { show: true, position: 'right', color: '#55637a', fontSize: 11, formatter: '{c}' },
      data: sorted.map(d => d.value)
    }]
  };
}

export function scatters({ data = [], xName = '', yName = '' } = {}) {
  return {
    grid: { left: 12, right: 20, top: 30, bottom: 8, containLabel: true },
    tooltip: { trigger: 'item', formatter: (p) => `${p.data[2] || ''}<br/>${xName}: ${p.data[0]}<br/>${yName}: ${p.data[1]}` },
    xAxis: { type: 'value', name: xName, nameTextStyle: { color: '#a5b2c4', fontSize: 11 }, splitLine: { lineStyle: { color: '#f0f3f8', type: 'dashed' } } },
    yAxis: { type: 'value', name: yName, nameTextStyle: { color: '#a5b2c4', fontSize: 11 }, splitLine: { lineStyle: { color: '#f0f3f8', type: 'dashed' } } },
    series: [{ type: 'scatter', symbolSize: 12, itemStyle: { color: 'rgba(47,127,224,.65)' }, data }]
  };
}

export const colors = PALETTE;
export { BASE as baseOption };
export const ECharts = () => window.echarts;
