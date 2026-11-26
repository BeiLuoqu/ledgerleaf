// 哈希路由表：每个页面按需 import()，首屏只加载外壳
export const ROUTES = [
  { path: '/', label: 'Dashboard', short: 'Home', icon: 'home', load: () => import('./views/dashboard.js') },
  { path: '/transactions', label: 'Transactions', short: 'Activity', icon: 'list', load: () => import('./views/transactions.js') },
  { path: '/budgets', label: 'Budgets', short: 'Budgets', icon: 'envelope', load: () => import('./views/budgets.js') },
  { path: '/bills', label: 'Bills', short: 'Bills', icon: 'calendar', load: () => import('./views/bills.js') },
  { path: '/goals', label: 'Goals', short: 'Goals', icon: 'target', load: () => import('./views/goals.js') },
  { path: '/reports', label: 'Reports', short: 'Reports', icon: 'chart', load: () => import('./views/reports.js') },
  { path: '/guide', label: 'Guide', short: 'Guide', icon: 'book', load: () => import('./views/guide.js') },
  { path: '/settings', label: 'Settings', short: 'Settings', icon: 'gear', load: () => import('./views/settings.js') },
];

// 只有以 #/ 开头的哈希才是路由；未知路由统一改写为首页
export function isRouteHash(hash) {
  return hash === '' || hash.startsWith('#/');
}

export function routeForHash(hash) {
  const path = hash.replace(/^#/, '') || '/';
  return ROUTES.find((r) => r.path === path);
}

export function navigate(path) {
  location.hash = `#${path}`;
}
