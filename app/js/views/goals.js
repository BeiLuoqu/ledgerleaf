// 储蓄目标页：每个目标的进度、每月定投、预计完成月份与是否赶得上目标日期，可新增、编辑、存入本月定投
import { getState } from '../store.js';
import { goalProjection, averageFullMonths } from '../calc.js';
import { money, moneyRound, percent, todayISO, monthLabel, parseMoney, centsToInput, isValidISO, longDate } from '../format.js';
import { esc, on } from '../dom.js';
import { openForm } from '../dialog.js';
import { saveGoal, deleteGoal, contributeToGoal } from '../actions.js';

function ring(pct, color) {
  const r = 34;
  const c = 2 * Math.PI * r;
  return `<svg class="ring" viewBox="0 0 84 84" aria-hidden="true">
    <circle cx="42" cy="42" r="${r}" fill="none" stroke="var(--line)" stroke-width="9"/>
    <circle cx="42" cy="42" r="${r}" fill="none" stroke="${color}" stroke-width="9" stroke-linecap="round"
      stroke-dasharray="${(pct * c).toFixed(2)} ${c.toFixed(2)}" transform="rotate(-90 42 42)"/>
    <text x="42" y="47" text-anchor="middle">${percent(pct)}</text>
  </svg>`;
}

function goalCard(goal, today) {
  const p = goalProjection(goal, today);
  let pace = '';
  if (p.remaining === 0) pace = '<span class="status status-ok">Goal reached</span>';
  else if (p.onTrack === true) pace = '<span class="status status-ok">On track for the target date</span>';
  else if (p.onTrack === false) pace = `<span class="status status-near">Needs ${money(p.needed)}/mo to hit the date</span>`;
  const finish = p.remaining === 0 ? 'Done' : p.finishKey ? `${monthLabel(p.finishKey)} (${p.months} month${p.months === 1 ? '' : 's'})` : 'Set a monthly amount to project';
  return `<article class="card goal">
    <header class="goal-head">${ring(p.pct, goal.color)}<div><h2>${esc(goal.name)}</h2>
      <p class="goal-amount"><b>${money(goal.saved)}</b> of ${money(goal.target)}</p>${pace}</div></header>
    <dl class="facts">
      <div><dt>Still to save</dt><dd>${money(p.remaining)}</dd></div>
      <div><dt>Monthly contribution</dt><dd>${money(goal.monthly)}</dd></div>
      <div><dt>Projected finish</dt><dd>${finish}</dd></div>
      <div><dt>Target date</dt><dd>${goal.targetDate ? longDate(goal.targetDate) : 'Flexible'}</dd></div>
    </dl>
    <div class="goal-actions">
      <button type="button" class="btn small" data-contribute="${goal.id}" ${p.remaining === 0 || goal.monthly === 0 ? 'disabled' : ''}>Add ${money(Math.min(goal.monthly, p.remaining))}</button>
      <button type="button" class="btn small ghost" data-edit="${goal.id}">Edit</button>
      <button type="button" class="btn small ghost danger" data-delete="${goal.id}" aria-label="Delete ${esc(goal.name)}">Delete</button>
    </div>
  </article>`;
}

function validateGoal(data) {
  const errors = {};
  const name = data.name.trim();
  const target = parseMoney(data.target);
  const saved = parseMoney(data.saved);
  const monthly = parseMoney(data.monthly);
  if (name.length < 2 || name.length > 40) errors.name = 'Use a name of 2 to 40 characters.';
  if (target === null || target === 0) errors.target = 'Enter the total you want to reach.';
  if (saved === null) errors.saved = 'Enter what is saved so far (0 is fine).';
  else if (target !== null && saved > target) errors.saved = 'Saved so far cannot be more than the target.';
  if (monthly === null) errors.monthly = 'Enter a monthly amount (0 pauses the goal).';
  if (data.targetDate && (!isValidISO(data.targetDate) || data.targetDate <= todayISO())) errors.targetDate = 'Pick a date in the future, or leave it empty.';
  return { errors, clean: { name, target, saved, monthly, targetDate: data.targetDate } };
}

function openGoalForm(goal) {
  openForm({
    title: goal ? 'Edit savings goal' : 'New savings goal',
    submitLabel: goal ? 'Save changes' : 'Create goal',
    values: goal
      ? { ...goal, target: centsToInput(goal.target), saved: centsToInput(goal.saved), monthly: centsToInput(goal.monthly) }
      : { saved: '0.00', targetDate: '' },
    fields: [
      { name: 'name', label: 'Goal name', type: 'text', required: true, wide: true, attrs: ' maxlength="40" autocomplete="off"' },
      { name: 'target', label: 'Target amount', type: 'money', required: true },
      { name: 'saved', label: 'Saved so far', type: 'money', required: true },
      { name: 'monthly', label: 'Monthly contribution', type: 'money', required: true },
      { name: 'targetDate', label: 'Target date (optional)', type: 'date' },
    ],
    validate: validateGoal,
    onSubmit: (clean) => saveGoal(clean, goal?.id),
  });
}

export function render(root) {
  const state = getState();
  const today = todayISO();
  const saved = state.goals.reduce((s, g) => s + g.saved, 0);
  const target = state.goals.reduce((s, g) => s + g.target, 0);
  const monthly = state.goals.reduce((s, g) => s + g.monthly, 0);
  const avg = averageFullMonths(state, today, 3);
  const surplus = avg.income - avg.spending;

  root.innerHTML = `
    <header class="page-head">
      <div><p class="eyebrow">Money with a purpose</p><h1>Savings goals</h1></div>
      <button type="button" class="btn primary" data-add>+ New goal</button>
    </header>
    <section class="kpis">
      <article class="kpi"><h3>Saved so far</h3><p class="kpi-value">${moneyRound(saved)}</p><span class="delta">${target ? percent(saved / target) : '0%'} of all targets</span></article>
      <article class="kpi"><h3>Still to save</h3><p class="kpi-value">${moneyRound(target - saved)}</p><span class="delta">across ${state.goals.length} goals</span></article>
      <article class="kpi kpi-accent"><h3>Monthly contributions</h3><p class="kpi-value">${moneyRound(monthly)}</p><span class="delta">planned each month</span></article>
      <article class="kpi"><h3>Average monthly surplus</h3><p class="kpi-value">${moneyRound(surplus)}</p>
        <span class="delta ${surplus >= monthly ? 'good' : 'bad'}">${surplus >= monthly ? `Covers contributions with ${money(surplus - monthly)} spare` : `${money(monthly - surplus)} short of contributions`}</span></article>
    </section>
    ${state.goals.length ? `<div class="goal-grid">${state.goals.map((g) => goalCard(g, today)).join('')}</div>`
      : '<section class="card"><p class="empty-note">No goals yet. Start with an emergency fund of one month of essential costs.</p></section>'}
  `;

  on(root, 'click', '[data-add]', () => openGoalForm());
  on(root, 'click', '[data-edit]', (_e, btn) => openGoalForm(state.goals.find((g) => g.id === btn.dataset.edit)));
  on(root, 'click', '[data-contribute]', (_e, btn) => contributeToGoal(btn.dataset.contribute));
  on(root, 'click', '[data-delete]', (_e, btn) => {
    const goal = state.goals.find((g) => g.id === btn.dataset.delete);
    if (confirm(`Delete the goal "${goal.name}"? The ${money(goal.saved)} you saved is not touched; only the tracking is removed.`)) deleteGoal(goal.id);
  });
}
