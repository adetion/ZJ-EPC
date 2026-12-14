<script>
import { store } from './store/index.js';
export default {
  data() { return { store }; },
  onLaunch() { console.log('[中建数智移动端] mode=' + store.mode); },
  onShow() {},
  onHide() {}
};
</script>

<style>
/* ========== 基础 ========== */
page { font-family: -apple-system, BlinkMacSystemFont, "PingFang SC", "Helvetica Neue", "Microsoft YaHei", sans-serif; -webkit-font-smoothing: antialiased; }
view, text, input, textarea, scroll-view { box-sizing: border-box; }
.app-page { min-height: 100vh; padding-bottom: calc(132rpx + env(safe-area-inset-bottom)); position: relative; }
.app-page.lead { background: radial-gradient(120% 60% at 50% -10%, #123a6b 0%, #071426 55%, #050e1c 100%); color: #e8f1ff; }
.app-page.pm { background: #f3f6fb; color: #1d2b45; }
.page-pad { padding: 0 28rpx; }
.safe-bottom { height: calc(20rpx + env(safe-area-inset-bottom)); }
.muted { color: #8a99ad; }
.lead .muted { color: #7f93b2; }
.f12 { font-size: 22rpx; } .f13 { font-size: 24rpx; } .f14 { font-size: 26rpx; } .f16 { font-size: 30rpx; } .f18 { font-size: 34rpx; }
.fw6 { font-weight: 600; } .fw7 { font-weight: 700; }
.mono { font-family: "DIN Alternate", "Roboto Mono", "SF Pro Display", monospace; font-variant-numeric: tabular-nums; }
.row { display: flex; align-items: center; }
.between { justify-content: space-between; }
.center { justify-content: center; align-items: center; }
.gap8 { gap: 8rpx; } .gap12 { gap: 12rpx; } .gap16 { gap: 16rpx; } .gap20 { gap: 20rpx; }
.grow { flex: 1; min-width: 0; }
.mt8 { margin-top: 8rpx; } .mt12 { margin-top: 12rpx; } .mt16 { margin-top: 16rpx; } .mt20 { margin-top: 20rpx; } .mt24 { margin-top: 24rpx; } .mt32 { margin-top: 32rpx; }
.mb8 { margin-bottom: 8rpx; } .mb12 { margin-bottom: 12rpx; } .mb16 { margin-bottom: 16rpx; }
.ellipsis { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
.ellipsis2 { overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; }

/* ========== 卡片 ========== */
.card { background: #ffffff; border-radius: 24rpx; padding: 28rpx; box-shadow: 0 6rpx 24rpx rgba(24, 60, 120, 0.06); border: 1rpx solid rgba(230, 238, 250, 0.9); }
.lead .card { background: linear-gradient(160deg, rgba(19, 42, 74, 0.96), rgba(11, 26, 48, 0.96)); border: 1rpx solid rgba(90, 150, 230, 0.16); box-shadow: 0 10rpx 30rpx rgba(0, 8, 24, 0.4); }
.card + .card { margin-top: 24rpx; }
.card-title { display: flex; align-items: center; justify-content: space-between; margin-bottom: 22rpx; }
.card-title .t { font-size: 30rpx; font-weight: 700; letter-spacing: .5rpx; }
.card-title .more { font-size: 22rpx; color: #8a99ad; display: flex; align-items: center; gap: 2rpx; }
.lead .card-title .more { color: #7f93b2; }

/* ========== 按钮 ========== */
.btn { height: 68rpx; border-radius: 16rpx; display: inline-flex; align-items: center; justify-content: center; gap: 8rpx; padding: 0 24rpx; font-size: 26rpx; font-weight: 600; border: 1rpx solid #dfe8f3; background: #fff; color: #33415c; }
.btn.primary { background: linear-gradient(120deg, #2f7fe0, #1f66c9); color: #fff; border: none; box-shadow: 0 6rpx 18rpx rgba(47, 127, 224, .32); }
.btn.ghost { background: transparent; }
.lead .btn { background: rgba(255,255,255,.06); border-color: rgba(120,170,240,.25); color: #cfe2ff; }
.lead .btn.primary { background: linear-gradient(120deg, #3d8df0, #2f6fe0); color: #fff; }
.btn.sm { height: 52rpx; font-size: 22rpx; padding: 0 18rpx; border-radius: 12rpx; }
.btn.warn { background: #fff2e8; color: #e08b2a; border-color: #ffd9b8; }
.btn.danger { background: #ffeef0; color: #e4555f; border-color: #ffd3d7; }
.btn.block { width: 100%; }

/* ========== 标签 ========== */
.tag { display: inline-flex; align-items: center; gap: 4rpx; height: 38rpx; padding: 0 12rpx; border-radius: 8rpx; font-size: 20rpx; font-weight: 500; }
.tag.blue { background: rgba(47,127,224,.1); color: #2f7fe0; }
.tag.green { background: rgba(34,181,115,.12); color: #169c63; }
.tag.orange { background: rgba(242,169,59,.14); color: #cf881d; }
.tag.red { background: rgba(228,85,95,.12); color: #d9414d; }
.tag.purple { background: rgba(122,111,240,.12); color: #6a5de0; }
.tag.gray { background: rgba(138,153,173,.12); color: #7c8ba1; }
.lead .tag.blue { background: rgba(79,163,255,.14); color: #7db8ff; }
.lead .tag.green { background: rgba(58,208,142,.14); color: #4ddc9f; }
.lead .tag.orange { background: rgba(245,194,106,.14); color: #f5c86b; }
.lead .tag.red { background: rgba(255,120,130,.14); color: #ff8b94; }
.lead .tag.gray { background: rgba(160,185,220,.12); color: #9fb4d4; }

/* ========== 进度条 ========== */
.progress { height: 12rpx; border-radius: 8rpx; background: #eef3f9; overflow: hidden; }
.lead .progress { background: rgba(120,170,240,.14); }
.progress > i { display: block; height: 100%; border-radius: 8rpx; transition: width .3s; }
.progress.lg { height: 18rpx; }

/* ========== 列表 ========== */
.list-row { display: flex; align-items: center; padding: 22rpx 0; border-bottom: 1rpx solid #f1f5fa; }
.lead .list-row { border-bottom-color: rgba(120,170,240,.1); }
.list-row:last-child { border-bottom: none; }
.avatar { width: 64rpx; height: 64rpx; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: #fff; font-size: 24rpx; font-weight: 600; flex: none; }
.avatar.lg { width: 96rpx; height: 96rpx; font-size: 34rpx; }
.avatar.sm { width: 48rpx; height: 48rpx; font-size: 20rpx; }

/* ========== 顶部 ========== */
.navbar { padding: calc(20rpx + env(safe-area-inset-top)) 28rpx 20rpx; display: flex; align-items: center; gap: 16rpx; position: relative; z-index: 5; }
.navbar .back { width: 64rpx; height: 64rpx; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: rgba(255,255,255,.08); }
.pm .navbar .back { background: #fff; box-shadow: 0 4rpx 14rpx rgba(30,70,130,.1); }
.navbar .title { font-size: 34rpx; font-weight: 700; }
.navbar .sub { font-size: 20rpx; color: #8a99ad; margin-top: 2rpx; }
.lead .navbar .sub { color: #7f93b2; }
.navbar .actions { margin-left: auto; display: flex; gap: 12rpx; align-items: center; }
.icon-btn { width: 64rpx; height: 64rpx; border-radius: 50%; background: rgba(255,255,255,.08); display: flex; align-items: center; justify-content: center; position: relative; }
.pm .icon-btn { background: #fff; box-shadow: 0 4rpx 14rpx rgba(30,70,130,.1); }
.badge-dot { position: absolute; top: 8rpx; right: 8rpx; min-width: 22rpx; height: 22rpx; padding: 0 5rpx; border-radius: 11rpx; background: #e4555f; color: #fff; font-size: 16rpx; display: flex; align-items: center; justify-content: center; }

/* ========== TabBar ========== */
.tabbar { position: fixed; left: 0; right: 0; bottom: 0; z-index: 90; padding: 10rpx 12rpx calc(10rpx + env(safe-area-inset-bottom)); display: flex; background: rgba(255,255,255,.96); backdrop-filter: blur(20px); border-top: 1rpx solid #e9f0fa; }
.lead .tabbar { background: rgba(7, 18, 34, .94); border-top-color: rgba(90,150,230,.16); }
.tabbar .tab { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4rpx; padding: 8rpx 0; color: #8a99ad; font-size: 19rpx; position: relative; }
.lead .tabbar .tab { color: #6f86a8; }
.tabbar .tab.active { color: #2f7fe0; }
.lead .tabbar .tab.active { color: #5ea8ff; }
.tabbar .tab.active::before { content: ''; position: absolute; top: -10rpx; width: 36rpx; height: 5rpx; border-radius: 3rpx; background: #2f7fe0; }
.lead .tabbar .tab.active::before { background: #5ea8ff; }
.tabbar .tab .ico { width: 40rpx; height: 40rpx; }
.tabbar .tab .dot { position: absolute; top: 4rpx; right: calc(50% - 34rpx); min-width: 20rpx; height: 20rpx; border-radius: 10rpx; background: #e4555f; color: #fff; font-size: 15rpx; display: flex; align-items: center; justify-content: center; padding: 0 4rpx; }

/* ========== 分段 / 筛选 ========== */
.seg { display: flex; background: #eef3f9; border-radius: 14rpx; padding: 5rpx; }
.lead .seg { background: rgba(120,170,240,.12); }
.seg .item { flex: 1; height: 60rpx; border-radius: 11rpx; display: flex; align-items: center; justify-content: center; font-size: 24rpx; color: #6f7f95; }
.lead .seg .item { color: #8fa6c6; }
.seg .item.active { background: #fff; color: #1f66c9; font-weight: 600; box-shadow: 0 3rpx 10rpx rgba(30,70,130,.08); }
.lead .seg .item.active { background: #1b3a63; color: #eaf2ff; box-shadow: none; }
.chips { display: flex; gap: 12rpx; overflow-x: auto; white-space: nowrap; padding-bottom: 4rpx; }
.chips .chip { flex: none; height: 56rpx; padding: 0 20rpx; border-radius: 28rpx; background: #fff; border: 1rpx solid #e4ecf6; color: #5c6b81; font-size: 23rpx; display: flex; align-items: center; }
.lead .chips .chip { background: rgba(255,255,255,.05); border-color: rgba(120,170,240,.2); color: #a9bdd9; }
.chips .chip.active { background: #2f7fe0; border-color: #2f7fe0; color: #fff; }
.lead .chips .chip.active { background: #2f6fe0; border-color: #2f6fe0; color: #fff; }

/* ========== 面板 / 弹层 ========== */
.mask { position: fixed; inset: 0; background: rgba(4, 12, 24, .55); z-index: 200; }
.sheet { position: fixed; left: 0; right: 0; bottom: 0; z-index: 201; background: #fff; border-radius: 32rpx 32rpx 0 0; padding: 16rpx 28rpx calc(28rpx + env(safe-area-inset-bottom)); max-height: 82vh; overflow-y: auto; }
.lead .sheet { background: #0d1f37; color: #eaf2ff; border-top: 1rpx solid rgba(90,150,230,.2); }
.sheet-handle { width: 72rpx; height: 8rpx; border-radius: 4rpx; background: #dbe4f0; margin: 0 auto 20rpx; }
.lead .sheet-handle { background: #2a4569; }
.sheet-title { font-size: 32rpx; font-weight: 700; margin-bottom: 6rpx; }

/* ========== 空状态 ========== */
.empty { padding: 70rpx 0; display: flex; flex-direction: column; align-items: center; gap: 12rpx; color: #9aa9bd; font-size: 24rpx; }
.lead .empty { color: #6f86a8; }

/* ========== 图表容器 ========== */
.chart-wrap { width: 100%; }
.chart-img { width: 100%; display: block; }
.chart-legend { display: flex; flex-wrap: wrap; gap: 20rpx; margin-top: 10rpx; }
.chart-legend .lg { display: flex; align-items: center; gap: 8rpx; font-size: 20rpx; color: #8a99ad; }
.lead .chart-legend .lg { color: #8fa6c6; }
.chart-legend .lg i { width: 16rpx; height: 16rpx; border-radius: 4rpx; display: inline-block; }

/* ========== 金额 ========== */
.money { font-family: "DIN Alternate", "SF Pro Display", monospace; font-weight: 700; font-variant-numeric: tabular-nums; }
.unit { font-size: 20rpx; font-weight: 400; color: #8a99ad; margin-left: 4rpx; }
.lead .unit { color: #7f93b2; }
.up { color: #e4555f; } .down { color: #22b573; }
</style>
