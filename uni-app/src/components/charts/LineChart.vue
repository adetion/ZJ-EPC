<template>
  <view class="chart-wrap">
    <image class="chart-img" :src="uri" mode="widthFix" />
    <view v-if="showLabels" class="x-labels">
      <text v-for="(l, i) in shownLabels" :key="i">{{ l }}</text>
    </view>
    <view v-if="legend" class="chart-legend">
      <view v-for="s in series" :key="s.name" class="lg"><i :style="{ background: s.color || '#4FA3FF' }"></i>{{ s.name }}</view>
    </view>
  </view>
</template>
<script>
export default {
  name: 'LineChart',
  props: { labels: { type: Array, default: () => [] }, series: { type: Array, default: () => [] }, legend: Boolean, showLabels: { type: Boolean, default: true } },
  computed: {
    shownLabels() {
      const L = this.labels; if (!L.length) return [];
      if (L.length <= 6) return L;
      const out = []; const step = Math.ceil(L.length / 5);
      for (let i = 0; i < L.length; i += step) out.push(L[i]);
      return out.slice(0, 6);
    },
    uri() {
      const labels = this.labels || []; const W = 340, H = 132, PAD = { l: 8, r: 8, t: 14, b: 8 };
      const all = this.series.flatMap(s => s.data || []).concat([0]);
      const max = Math.max(...all, 1);
      const n = Math.max(labels.length, 2);
      const x = (i) => PAD.l + i * ((W - PAD.l - PAD.r) / (n - 1));
      const y = (v) => PAD.t + (1 - Math.max(0, v) / max) * (H - PAD.t - PAD.b);
      let defs = '', paths = '', dots = '';
      this.series.forEach((s, si) => {
        const color = s.color || ['#4FA3FF', '#F5C86B', '#4DDC9F'][si % 3];
        const pts = (s.data || []).map((v, i) => [x(i), y(v)]);
        const line = pts.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ',' + p[1].toFixed(1)).join(' ');
        if (si === 0) {
          defs += `<linearGradient id="g${si}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity=".28"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`;
          const area = line + ' L' + pts[pts.length - 1][0].toFixed(1) + ',' + (H - PAD.b) + ' L' + pts[0][0].toFixed(1) + ',' + (H - PAD.b) + ' Z';
          paths += `<path d="${area}" fill="url(#g${si})"/>`;
        }
        paths += `<path d="${line}" fill="none" stroke="${color}" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
        dots += pts.map(p => `<circle cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="2.6" fill="#fff" stroke="${color}" stroke-width="2"/>`).join('');
      });
      let grid = '';
      [0.25, 0.5, 0.75].forEach(r => { grid += `<line x1="${PAD.l}" y1="${PAD.t + (H - PAD.t - PAD.b) * r}" x2="${W - PAD.r}" y2="${PAD.t + (H - PAD.t - PAD.b) * r}" stroke="rgba(140,170,210,.18)" stroke-width="1" stroke-dasharray="3 4"/>`; });
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><defs>${defs}</defs>${grid}${paths}${dots}</svg>`;
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
  }
};
</script>
<style scoped>
.x-labels { display: flex; justify-content: space-between; margin-top: 8rpx; font-size: 19rpx; color: #8a99ad; }
.lead .x-labels { color: #8fa6c6; }
</style>
