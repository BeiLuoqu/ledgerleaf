// 应用入口：加载数据、绘制导航、按哈希路由切换页面；数据变化时重绘当前页
import { loadState, subscribe } from './store.js';
import { isRouteHash, routeForHash } from './router.js';
import { renderNav, markActive } from './nav.js';

const main = document.getElementById('main');
let current = null;

function draw() {
  const view = document.createElement('div');
  view.className = 'view';
  current.module.render(view);
  main.replaceChildren(view);
}

async function showRoute() {
  // 页内锚点（如跳转链接 #main）不切换页面；但首次打开时必须落到某个页面
  if (!isRouteHash(location.hash) && current) return;
  const route = isRouteHash(location.hash) ? routeForHash(location.hash) : null;
  if (!route) {
    location.replace('#/');
    return;
  }
  const module = await route.load();
  const changed = current?.route !== route;
  current = { route, module };
  draw();
  markActive(route.path);
  document.title = `${route.label} · Ledgerleaf`;
  if (changed) window.scrollTo(0, 0);
}

renderNav(document.getElementById('topbar'), document.getElementById('tabbar'));
subscribe(() => current && draw());
await loadState();
window.addEventListener('hashchange', showRoute);
showRoute();
