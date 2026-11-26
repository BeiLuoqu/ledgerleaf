// 报表页：任选两个月逐类别对比、当月支出前几名、全部月份的净现金流表与图
import { getState } from '../store.js';
import { monthSummary, trackedMonths, rankCategories, expenseCategories } from '../calc.js';
import { groupedBarChart, legend, chartWidth } from '../charts.js';
import { money, signedMoney, percent, monthLabel, monthShort, monthShortYear, moneyCompact, todayISO, monthKeyOf } from '../format.js';
import { esc, on, options, categoryChip } from '../dom.js';

const view = { a: null, b: null };

// 变化列：upIsGood 表示数值上升是好事（收入、结余），支出则相反
function changeCell(a, b, upIsGood) {
  const diff = a - b;
  const pct = b > 0 ? ` (${diff >= 0 ? '+' : '−'}${percent(Math.abs(diff) / b)})` : '';
  const good = upIsGood ? diff > 0 : diff < 0;
  const cls = diff === 0 ? 'muted' : good ? 'pos' : 'neg';
  return `<td class="num ${cls}">${diff === 0 ? 'no change' : signedMoney(diff) + pct}</td>`;
}

function compareTable(state, a, b) {
  const sa = monthSummary(state, a);
  const sb = monthSummary(state, b);
  const rows = expenseCategories(state)
    .filter((c) => sa.byCategory[c.id] || sb.byCategory[c.id])
    .sort((x, y) => (sa.byCategory[y.id] ?? 0) - (sa.byCategory[x.id] ?? 0))
    .map((c) => {
      const va = sa.byCategory[c.id] ?? 0;
      const vb = sb.byCategory[c.id] ?? 0;
      return `<tr><td>${categoryChip(c)}</td><td class="num">${money(va)}</td><td class="num">${money(vb)}</td>${changeCell(va, vb, false)}</tr>`;
    })
    .join('');
  return `<table class="table compare">
    <thead><tr><th scope="col">Category</th><th scope="col" class="num">${monthShortYear(a)}</th><th scope="col" class="num">${monthShortYear(b)}</th><th scope="col" class="num">Change</th></tr></thead>
    <tbody>${rows}</tbody>
    <tfoot>
      <tr><th scope="row">Total spending</th><td class="num">${money(sa.spending)}</td><td class="num">${money(sb.spending)}</td>${changeCell(sa.spending, sb.spending, false)}</tr>
      <tr><th scope="row">Income</th><td class="num">${money(sa.income)}</td><td class="num">${money(sb.income)}</td>${changeCell(sa.income, sb.income, true)}</tr>
      <tr><th scope="row">Net saved</th><td class="num">${signedMoney(sa.net)}</td><td class="num">${signedMoney(sb.net)}</td>${changeCell(sa.net, sb.net, true)}</tr>
    </tfoot>
  </table>`;
}

function topCategories(state, key) {
  const s = monthSummary(state, key);
  const top = rankCategories(state, s).slice(0, 8);
  const max = top[0]?.amount ?? 1;
  return `<ol class="top-list">${top
    .map((r) => `<li><div class="top-line"><span>${esc(r.category.name)}</span><b>${money(r.amount)}</b></div>
      <div class="hbar"><b style="width:${((r.amount / max) * 100).toFixed(1)}%;background:${r.category.color}"></b></div>
      <small class="muted">${percent(r.share)} of spending</small></li>`)
    .join('')}</ol>`;
}

function cashFlow(state, months, current) {
  let cumulative = 0;
  const rows = months.map((k) => {
    const s = monthSummary(state, k);
    cumulative += s.net;
    return { k, s, cumulative };
  });
  const groups = rows.map(({ k, s }) => ({ label: monthShort(k), income: s.income, spending: s.spending, net: s.net }));
  const series = [
    { key: 'income', label: 'Income', color: 'var(--leaf)', format: money },
    { key: 'spending', label: 'Spending', color: 'var(--clay)', format: money },
  ];
  return `<div class="flow">
    <div>${groupedBarChart(groups, series, { width: chartWidth(420), height: 220, title: 'Net cash flow by month', formatAxis: moneyCompact, formatNet: (v) => `${v >= 0 ? '+' : '−'}${moneyCompact(Math.abs(v))}` })}
      ${legend(series.map((s) => ({ label: s.label, color: s.color })))}</div>
    <table class="table">
      <thead><tr><th scope="col">Month</th><th scope="col" class="num">Income</th><th scope="col" class="num">Spending</th><th scope="col" class="num">Net</th><th scope="col" class="num">Saved</th><th scope="col" class="num">Running total</th></tr></thead>
      <tbody>${rows
        .reverse()
        .map(({ k, s, cumulative: c }) => `<tr><td>${monthLabel(k)}${k === current ? ' <span class="tag">to date</span>' : ''}</td><td class="num">${money(s.income)}</td><td class="num">${money(s.spending)}</td>
          <td class="num ${s.net >= 0 ? 'pos' : 'neg'}">${signedMoney(s.net)}</td><td class="num">${percent(s.savingsRate)}</td><td class="num">${signedMoney(c)}</td></tr>`)
        .join('')}</tbody>
    </table>
  </div>`;
}

function draw(root) {
  const state = getState();
  const months = trackedMonths(state);
  const current = monthKeyOf(todayISO());
  // 默认对比最近两个完整月份
  const full = months.filter((k) => k < current);
  if (!view.a || !months.includes(view.a)) view.a = full.at(-1) ?? current;
  if (!view.b || !months.includes(view.b)) view.b = full.at(-2) ?? months[0];
  const monthOptions = months.map((k) => ({ value: k, label: monthLabel(k) + (k === current ? ' (to date)' : '') }));

  root.innerHTML = `
    <header class="page-head">
      <div><p class="eyebrow">See the pattern, then act on it</p><h1>Reports</h1></div>
    </header>
    <section class="card"><header class="card-head"><h2>Net cash flow, month by month</h2></header>${cashFlow(state, months, current)}</section>
    <div class="grid-2 wide-left">
      <section class="card flush-table"><header class="card-head"><h2>Month vs month</h2>
        <form class="compare-picker" aria-label="Months to compare">
          <label><span class="sr-only">First month</span><select name="a">${options(monthOptions, view.a)}</select></label>
          <label>vs <select name="b" aria-label="Second month">${options(monthOptions, view.b)}</select></label>
        </form></header>${compareTable(state, view.a, view.b)}</section>
      <section class="card"><header class="card-head"><h2>Top categories, ${monthLabel(view.a)}</h2></header>${topCategories(state, view.a)}</section>
    </div>
  `;
}

export function render(root) {
  draw(root);
  on(root, 'change', '.compare-picker select', (_e, select) => {
    view[select.name] = select.value;
    draw(root);
  });
}
