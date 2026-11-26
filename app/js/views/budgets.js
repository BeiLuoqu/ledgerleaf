// 预算信封页：按月查看每个类别的额度、已花与状态，可进入编辑模式统一修改额度
import { getState } from '../store.js';
import { budgetRows, budgetTotals, monthElapsed, trackedMonths, expenseCategories } from '../calc.js';
import { money, moneyRound, percent, monthLabel, todayISO, monthKeyOf, shiftMonth, parseMoney, centsToInput } from '../format.js';
import { esc, on, categoryChip, progressBar } from '../dom.js';
import { setBudgetLimits } from '../actions.js';

const view = { month: monthKeyOf(todayISO()), editing: false };

function statusText(row) {
  if (row.status === 'over') return `<span class="status status-over">Over by ${money(-row.remaining)}</span>`;
  if (row.limit > 0 && row.remaining === 0) return '<span class="status status-ok">Fully used, as planned</span>';
  if (row.status === 'near') return `<span class="status status-near">${money(row.remaining)} left, running hot</span>`;
  return `<span class="status status-ok">${money(row.remaining)} left</span>`;
}

function rowHtml(row, pace) {
  return `<li class="envelope">
    <div class="envelope-head">${categoryChip(row.category)}${statusText(row)}</div>
    ${progressBar(row.ratio, row.status, pace)}
    <div class="envelope-foot"><span><b>${money(row.spent)}</b> spent of ${money(row.limit)}</span><span>${row.limit ? percent(row.ratio) : 'no limit'}</span></div>
  </li>`;
}

function editHtml(state) {
  return `<form class="card limits-form" novalidate aria-label="Edit monthly limits">
    <p class="muted">Monthly limits apply to every month. Set a limit to 0 to stop tracking a category.</p>
    <div class="limits-grid">${expenseCategories(state)
      .map((c) => `<div class="field"><label for="lim-${c.id}"><i class="dot" style="background:${c.color}"></i> ${esc(c.name)}</label>
        <input id="lim-${c.id}" name="${c.id}" inputmode="decimal" autocomplete="off" value="${centsToInput(state.budgets[c.id] ?? 0)}" aria-describedby="lim-${c.id}-err">
        <small id="lim-${c.id}-err" class="field-error"></small></div>`)
      .join('')}</div>
    <div class="form-actions"><button type="button" class="btn ghost" data-cancel>Cancel</button><button type="submit" class="btn primary">Save limits</button></div>
  </form>`;
}

// 绘制页面内容；页内切换（换月、编辑）只重绘，不重复绑定委托事件
function draw(root) {
  const state = getState();
  const today = todayISO();
  const months = trackedMonths(state);
  const rows = budgetRows(state, view.month, today);
  const totals = budgetTotals(rows);
  const pace = monthElapsed(view.month, today);
  const over = rows.filter((r) => r.status === 'over').length;
  const first = months[0];
  const last = monthKeyOf(today);

  root.innerHTML = `
    <header class="page-head">
      <div><p class="eyebrow">Envelope budgeting</p><h1>Budgets</h1></div>
      <div class="month-switch" role="group" aria-label="Choose month">
        <button type="button" class="btn icon-btn" data-shift="-1" aria-label="Previous month" ${view.month <= first ? 'disabled' : ''}>&#8249;</button>
        <strong>${monthLabel(view.month)}</strong>
        <button type="button" class="btn icon-btn" data-shift="1" aria-label="Next month" ${view.month >= last ? 'disabled' : ''}>&#8250;</button>
      </div>
    </header>
    <section class="kpis">
      <article class="kpi"><h3>Total budget</h3><p class="kpi-value">${moneyRound(totals.limit)}</p><span class="delta">${rows.length} envelopes</span></article>
      <article class="kpi"><h3>Spent</h3><p class="kpi-value">${moneyRound(totals.spent)}</p><span class="delta">${percent(totals.ratio)} of budget</span></article>
      <article class="kpi kpi-accent"><h3>${totals.remaining >= 0 ? 'Remaining' : 'Overspent'}</h3><p class="kpi-value">${moneyRound(Math.abs(totals.remaining))}</p><span class="delta">${percent(pace)} of the month gone</span></article>
      <article class="kpi"><h3>Envelopes over</h3><p class="kpi-value">${over}</p><span class="delta ${over ? 'bad' : 'good'}">${over ? 'Move money or trim spending' : 'All within limits'}</span></article>
    </section>
    ${view.editing ? editHtml(state) : `<section class="card">
      <header class="card-head"><h2>Envelopes for ${monthLabel(view.month)}</h2><button type="button" class="btn small" data-edit>Edit limits</button></header>
      <p class="muted small">The thin line on each bar marks how much of the month has gone. A bar ahead of the line is spending faster than planned.</p>
      <ul class="envelopes">${rows.map((r) => rowHtml(r, pace)).join('')}</ul>
    </section>`}
  `;
}

export function render(root) {
  draw(root);
  on(root, 'click', '[data-shift]', (_e, btn) => {
    view.month = shiftMonth(view.month, Number(btn.dataset.shift));
    draw(root);
  });
  on(root, 'click', '[data-edit]', () => {
    view.editing = true;
    draw(root);
  });
  on(root, 'click', '[data-cancel]', () => {
    view.editing = false;
    draw(root);
  });
  on(root, 'submit', '.limits-form', (e) => {
    e.preventDefault();
    const form = e.target;
    const limits = {};
    let firstBad = null;
    for (const input of form.querySelectorAll('input')) {
      const cents = parseMoney(input.value);
      const message = cents === null ? 'Enter an amount like 250 or 250.00.' : '';
      form.querySelector(`#${input.id}-err`).textContent = message;
      input.setAttribute('aria-invalid', message ? 'true' : 'false');
      if (message && !firstBad) firstBad = input;
      limits[input.name] = cents;
    }
    if (firstBad) {
      firstBad.focus();
      return;
    }
    view.editing = false;
    setBudgetLimits(limits);
  });
}
