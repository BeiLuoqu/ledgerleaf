// 导航：桌面端顶部栏列出全部页面；手机端底部标签栏放四个常用页面，其余收进“More”面板
import { ROUTES } from './router.js';

const ICONS = {
  home: 'M4 11l8-7 8 7v9a1 1 0 0 1-1 1h-5v-6h-4v6H5a1 1 0 0 1-1-1z',
  list: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01',
  envelope: 'M3 7l9 6 9-6M4 5h16a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1z',
  calendar: 'M4 6h16v14H4zM4 10h16M8 3v5M16 3v5',
  target: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM12 12h.01',
  chart: 'M4 20V10M10 20V4M16 20v-7M21 20H3',
  book: 'M4 5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0-2 2zM4 5v16M8 7h7',
  gear: 'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
};

const TAB_PATHS = ['/', '/transactions', '/budgets', '/bills'];

export function icon(name) {
  return `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
}

const LOGO = `<svg class="logo" viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9"/><path d="M8 24c0-9.5 6.5-15 16-15-1 9.5-6.5 15.5-16 15z"/><path class="vein" d="M9 23c4-4 7-7 11-10"/></svg>`;

export function renderNav(topbar, tabbar) {
  topbar.innerHTML = `<div class="topbar-inner">
    <a class="brand" href="#/">${LOGO}<span>Ledgerleaf</span></a>
    <nav class="toplinks" aria-label="Main sections">
      ${ROUTES.map((r) => `<a href="#${r.path}" data-path="${r.path}">${r.label}</a>`).join('')}
    </nav>
  </div>`;

  const extra = ROUTES.filter((r) => !TAB_PATHS.includes(r.path));
  tabbar.innerHTML = `${ROUTES.filter((r) => TAB_PATHS.includes(r.path))
    .map((r) => `<a href="#${r.path}" data-path="${r.path}">${icon(r.icon)}<span>${r.short}</span></a>`)
    .join('')}
    <button type="button" class="more-toggle" aria-expanded="false" aria-controls="more-panel">${icon('more')}<span>More</span></button>
    <div class="more-panel" id="more-panel" hidden>
      ${extra.map((r) => `<a href="#${r.path}" data-path="${r.path}">${icon(r.icon)}<span>${r.label}</span></a>`).join('')}
    </div>`;

  const toggle = tabbar.querySelector('.more-toggle');
  const panel = tabbar.querySelector('.more-panel');
  toggle.addEventListener('click', () => {
    const open = panel.hidden;
    panel.hidden = !open;
    toggle.setAttribute('aria-expanded', String(open));
  });
  panel.addEventListener('click', () => {
    panel.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
  });
}

export function markActive(path) {
  for (const link of document.querySelectorAll('[data-path]')) {
    if (link.dataset.path === path) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  const inMore = !TAB_PATHS.includes(path);
  document.querySelector('.more-toggle').classList.toggle('active', inMore);
}
