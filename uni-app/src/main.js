import { createSSRApp } from 'vue';
import App from './App.vue';
import { store } from './store/index.js';

export function createApp() {
  const app = createSSRApp(App);
  if (typeof window !== 'undefined') window.__ZJ_MOBILE__ = { store };
  return { app };
}
