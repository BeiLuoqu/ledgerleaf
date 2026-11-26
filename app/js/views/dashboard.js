// 首页：本月收入、支出、可用余额、储蓄率，类别环形图，近六个月趋势，即将到期账单与预算提醒
import { getState } from '../store.js';
import {
  monthSummary, recentMonths, rankCategories, budgetRows, budgetTotals, budgetAlerts, upcomingBills, categoryById,
} from '../calc.js';
import { donutChart, groupedBarChart, legend, chartWidth } from '../charts.js';
import {
  money, moneyRound, moneyCompact, signedMoney, percent, todayISO, monthKeyOf, shiftMonth, monthLabel, monthShort,
  shortDate, daysInMonth, parseISO,
} from '../format.js';
import { esc, on, categoryChip, progressBar } from '../dom.js';
import { markBillPaid } from '../actions.js';

function delta(now, before, goodWhenUp) {
  if (!before) return '<span class="delta">First month tracked</span>';
  const diff = now - before;
  const good = goodWhenUp ? diff >= 0 : diff <= 0;
  return `<span class="delta ${good ? 'good' : 'bad'}">${signedMoney(diff)} vs last month</span>`;
}

function kpis(s, prev, totals, daysLeft) {
  const perDay = daysLeft > 0 ? Math.max(totals.remaining, 0) / daysLeft : 0;
  return `<section class="kpis" aria-label="This month at a glance">
    <article class="kpi"><h3>Income</h3><p class="kpi-value">${moneyRound(s.income)}</p>${delta(s.income, prev.income, true)}</article>
    <article class="kpi"><h3>Spending</h3><p class="kpi-value">${moneyRound(s.spending)}</p>${delta(s.spending, prev.spending, false)}</article>
    <article class="kpi kpi-accent"><h3>Left to spend</h3><p class="kpi-value">${moneyRound(totals.remaining)}</p>
      <span class="delta">${totals.remaining >= 0 ? `${money(perDay)} a day for ${daysLeft} day${daysLeft === 1 ? '' : 's'}` : 'Over the monthly budget'}</span></article>
    <article class="kpi"><h3>Savings rate</h3><p class="kpi-value">${percent(s.savingsRate)}</p>
      <span class="delta ${s.net >= 0 ? 'good' : 'bad'}">${signedMoney(s.net)} kept this month</span></article>
  </section>`;
}

function categoryCard(state, s, key) {
  const ranked = rankCategories(state, s);
  const top = ranked.slice(0, 6);
  const rest = ranked.slice(6).reduce((sum, r) => sum + r.amount, 0);
  const slices = top.map((r) => ({ label: r.category.name, value: r.amount, color: r.category.color, display: money(r.amount) }));
  if (rest > 0) slices.push({ label: 'Everything else', value: rest, color: '#C9BBA8', display: money(rest) });
  return `<section class="card">
    <header class="card-head"><h2>Where the money went</h2><a href="#/reports" class="link">Reports</a></header>
    <div class="donut-wrap">
      ${donutChart(slices, { size: 176, thickness: 26, title: `Spending by category, ${monthLabel(key)}`, centerTop: moneyRound(s.spending), centerBottom: `spent in ${monthShort(key)}` })}
      ${legend(slices.map((sl) => ({ label: sl.label, color: sl.color, value: percent(sl.value / s.spending) })))}
    </div>
  </section>`;
}

function trendCard(state, key) {
  const groups = recentMonths(state, key, 6).map((k) => {
    const m = monthSummary(state, k);
    return { label: monthShort(k), income: m.income, spending: m.spending, net: m.net };
  });
  const series = [
    { key: 'income', label: 'Income', color: 'var(--leaf)', format: money },
    { key: 'spending', label: 'Spending', color: 'var(--clay)', format: money },
  ];
  return `<section class="card">
    <header class="card-head"><h2>Six-month trend</h2>${legend(series.map((s) => ({ label: s.label, color: s.color })))}</header>
    ${groupedBarChart(groups, series, { width: chartWidth(640), height: 210, title: 'Income and spending by month', formatAxis: moneyCompact, formatNet: (v) => `${v >= 0 ? '+' : '−'}${moneyCompact(Math.abs(v))}` })}
    <p class="chart-note">Figures under each month show what was left after spending.</p>
  </section>`;
}

function billsCard(state, today) {
  const items = upcomingBills(state, today, 14);
  const total = items.reduce((s, it) => s + it.bill.amount, 0);
  const rows = items
    .map((it) => {
      const when = it.overdue ? `<span class="tag tag-over">${-it.days} day${it.days === -1 ? '' : 's'} late</span>`
        : it.days === 0 ? '<span class="tag tag-near">Due today</span>'
        : `<span class="tag">in ${it.days} day${it.days === 1 ? '' : 's'}</span>`;
      return `<li class="row-item">
        <div class="date-badge"><b>${parseISO(it.due).getDate()}</b><span>${monthShort(it.monthKey)}</span></div>
        <div class="grow"><strong>${esc(it.bill.name)}</strong><small>${shortDate(it.due)} · ${when}</small></div>
        <span class="amount">${money(it.bill.amount)}</span>
        <button type="button" class="btn small" data-pay="${it.bill.id}" data-month="${it.monthKey}" aria-label="Mark ${esc(it.bill.name)} as paid">Mark paid</button>
      </li>`;
    })
    .join('');
  return `<section class="card">
    <header class="card-head"><h2>Upcoming bills</h2><a href="#/bills" class="link">All bills</a></header>
    <p class="muted small">Next 14 days: <strong>${money(total)}</strong> across ${items.length} payment${items.length === 1 ? '' : 's'}</p>
    ${items.length ? `<ul class="row-list">${rows}</ul>` : '<p class="empty-note">Nothing due in the next two weeks.</p>'}
  </section>`;
}

function alertsCard(rows, elapsed) {
  const alerts = budgetAlerts(rows);
  const list = alerts
    .map((r) => `<li class="alert-item">
      <div class="alert-line">${categoryChip(r.category)}
        <span class="${r.status === 'over' ? 'text-over' : 'text-near'}">${r.status === 'over' ? `${money(-r.remaining)} over` : `${money(r.remaining)} left`}</span></div>
      ${progressBar(r.ratio, r.status, elapsed)}
      <small class="muted">${money(r.spent)} of ${money(r.limit)} · ${percent(r.ratio)} used with ${percent(1 - elapsed)} of the month to go</small>
    </li>`)
    .join('');
  return `<section class="card">
    <header class="card-head"><h2>Budget alerts</h2><a href="#/budgets" class="link">Envelopes</a></header>
    ${alerts.length ? `<ul class="alert-list">${list}</ul>` : '<p class="empty-note">Every envelope is on pace this month. Nicely done.</p>'}
  </section>`;
}

function recentCard(state) {
  const recent = state.transactions.slice(-6).reverse();
  return `<section class="card">
    <header class="card-head"><h2>Latest activity</h2><a href="#/transactions" class="link">All transactions</a></header>
    <ul class="row-list compact">${recent
      .map((t) => {
        const cat = categoryById(state, t.category);
        return `<li class="row-item"><i class="dot big" style="background:${cat.color}"></i>
          <div class="grow"><strong>${esc(t.desc)}</strong><small>${shortDate(t.date)} · ${esc(cat.name)}</small></div>
          <span class="amount ${t.type === 'income' ? 'pos' : ''}">${t.type === 'income' ? '+' : ''}${money(t.amount)}</span></li>`;
      })
      .join('')}</ul>
  </section>`;
}

export function render(root) {
  const state = getState();
  const today = todayISO();
  const key = monthKeyOf(today);
  const s = monthSummary(state, key);
  const prev = monthSummary(state, shiftMonth(key, -1));
  const rows = budgetRows(state, key, today);
  const totals = budgetTotals(rows);
  const day = parseISO(today).getDate();
  const total = daysInMonth(key);
  const elapsed = day / total;

  root.innerHTML = `
    <header class="page-head">
      <div>
        <p class="eyebrow">${esc(state.household)} · ${monthLabel(key)}</p>
        <h1>Good to see you. Here is your month.</h1>
      </div>
      <div class="month-meter" aria-label="Day ${day} of ${total}">
        <span>Day ${day} of ${total}</span>
        <div class="bar bar-ok"><b style="width:${(elapsed * 100).toFixed(1)}%"></b></div>
        <span>${moneyRound(totals.spent)} of ${moneyRound(totals.limit)} budget used</span>
      </div>
    </header>
    ${kpis(s, prev, totals, total - day + 1)}
    <div class="grid-2 wide-left">${trendCard(state, key)}${categoryCard(state, s, key)}</div>
    <div class="grid-3">${billsCard(state, today)}${alertsCard(rows, elapsed)}${recentCard(state)}</div>
  `;

  on(root, 'click', '[data-pay]', (_e, btn) => markBillPaid(btn.dataset.pay, btn.dataset.month));
}
