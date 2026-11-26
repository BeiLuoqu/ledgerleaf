// 账单与订阅页：按到期日列出固定支出，标记已付 / 撤销，增删改账单，显示月度与年度合计
import { getState } from '../store.js';
import { billsTotals, billDueDate, categoryById, expenseCategories } from '../calc.js';
import { money, moneyRound, shortDate, todayISO, monthKeyOf, monthLabel, ordinal, daysBetween, parseMoney, centsToInput } from '../format.js';
import { esc, on, options, categoryChip } from '../dom.js';
import { openForm } from '../dialog.js';
import { markBillPaid, unmarkBillPaid, saveBill, deleteBill } from '../actions.js';

function statusCell(bill, key, today) {
  const txId = bill.paid[key];
  if (txId) {
    const tx = getState().transactions.find((t) => t.id === txId);
    return `<span class="status status-ok">Paid ${shortDate(tx.date)}</span>`;
  }
  const days = daysBetween(today, billDueDate(bill, key));
  if (days < 0) return `<span class="status status-over">Overdue ${-days} day${days === -1 ? '' : 's'}</span>`;
  if (days === 0) return '<span class="status status-near">Due today</span>';
  return `<span class="status">Due in ${days} day${days === 1 ? '' : 's'}</span>`;
}

function validateBill(data) {
  const errors = {};
  const name = data.name.trim();
  const amount = parseMoney(data.amount);
  const day = Number(data.day);
  if (name.length < 2) errors.name = 'Give the bill a name of at least 2 characters.';
  else if (name.length > 50) errors.name = 'Keep the name under 50 characters.';
  if (amount === null || amount === 0) errors.amount = 'Enter the usual monthly amount, like 64.99.';
  if (!Number.isInteger(day) || day < 1 || day > 28) errors.day = 'Pick a day from 1 to 28 so it exists in every month.';
  return { errors, clean: { name, amount, day, category: data.category, kind: data.kind } };
}

function openBillForm(state, bill) {
  openForm({
    title: bill ? 'Edit recurring payment' : 'Add a recurring payment',
    submitLabel: bill ? 'Save changes' : 'Add payment',
    values: bill ? { ...bill, amount: centsToInput(bill.amount) } : { day: 1, kind: 'bill', category: 'utilities' },
    fields: [
      { name: 'name', label: 'Name', type: 'text', required: true, wide: true, attrs: ' maxlength="50" autocomplete="off"' },
      { name: 'amount', label: 'Monthly amount', type: 'money', required: true },
      { name: 'day', label: 'Due day of month', type: 'number', required: true, attrs: ' min="1" max="28" step="1"' },
      { name: 'category', label: 'Category', type: 'select', options: expenseCategories(state).map((c) => ({ value: c.id, label: c.name })) },
      { name: 'kind', label: 'Type', type: 'select', options: [{ value: 'bill', label: 'Bill (essential)' }, { value: 'subscription', label: 'Subscription (optional)' }] },
    ],
    validate: validateBill,
    onSubmit: (clean) => saveBill(clean, bill?.id),
  });
}

export function render(root) {
  const state = getState();
  const today = todayISO();
  const key = monthKeyOf(today);
  const totals = billsTotals(state, key);
  const bills = [...state.bills].sort((a, b) => a.day - b.day);
  const subs = bills.filter((b) => b.kind === 'subscription');

  root.innerHTML = `
    <header class="page-head">
      <div><p class="eyebrow">Recurring payments · ${monthLabel(key)}</p><h1>Bills &amp; subscriptions</h1></div>
      <button type="button" class="btn primary" data-add>+ Add recurring payment</button>
    </header>
    <section class="kpis">
      <article class="kpi"><h3>Monthly total</h3><p class="kpi-value">${moneyRound(totals.total)}</p><span class="delta">${bills.length} recurring payments</span></article>
      <article class="kpi"><h3>Paid this month</h3><p class="kpi-value">${moneyRound(totals.paid)}</p><span class="delta good">${bills.filter((b) => b.paid[key]).length} paid</span></article>
      <article class="kpi kpi-accent"><h3>Still to pay</h3><p class="kpi-value">${moneyRound(totals.due)}</p><span class="delta">${bills.filter((b) => !b.paid[key]).length} left in ${monthLabel(key).split(' ')[0]}</span></article>
      <article class="kpi"><h3>Subscriptions a year</h3><p class="kpi-value">${moneyRound(totals.subscriptionsYear)}</p><span class="delta">${subs.length} optional services</span></article>
    </section>
    <section class="card flush">
      <table class="table bills-table">
        <thead><tr><th scope="col">Payment</th><th scope="col">Category</th><th scope="col">Due</th><th scope="col">${monthLabel(key).split(' ')[0]} status</th><th scope="col" class="num">Amount</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
        <tbody>${bills
          .map((bill) => `<tr>
            <td data-label="Payment"><strong>${esc(bill.name)}</strong> ${bill.kind === 'subscription' ? '<span class="tag">subscription</span>' : ''}</td>
            <td data-label="Category">${categoryChip(categoryById(state, bill.category))}</td>
            <td data-label="Due">The ${ordinal(bill.day)}</td>
            <td data-label="Status">${statusCell(bill, key, today)}</td>
            <td class="num" data-label="Amount">${money(bill.amount)}</td>
            <td class="actions">
              ${bill.paid[key]
                ? `<button type="button" class="btn small ghost" data-unpay="${bill.id}">Undo paid</button>`
                : `<button type="button" class="btn small" data-pay="${bill.id}">Mark paid</button>`}
              <button type="button" class="btn small ghost" data-edit="${bill.id}">Edit</button>
              <button type="button" class="btn small ghost danger" data-delete="${bill.id}" aria-label="Delete ${esc(bill.name)}">Delete</button>
            </td></tr>`)
          .join('')}</tbody>
        <tfoot><tr><th scope="row" colspan="4">Every month</th><td class="num"><b>${money(totals.total)}</b></td><td></td></tr></tfoot>
      </table>
    </section>
    <section class="card tip">
      <h2>Subscription check</h2>
      <p>Your ${subs.length} subscriptions cost <strong>${money(totals.subscriptionsYear)}</strong> a year. Cancel one you have not used in 30 days and that money goes straight to your goals. ${subs.length ? `Biggest: ${esc(subs.reduce((a, b) => (b.amount > a.amount ? b : a)).name)}.` : ''} <a href="#/guide" class="link">Read the guide on cutting recurring costs</a>.</p>
    </section>
  `;

  on(root, 'click', '[data-add]', () => openBillForm(state));
  on(root, 'click', '[data-edit]', (_e, btn) => openBillForm(state, state.bills.find((b) => b.id === btn.dataset.edit)));
  on(root, 'click', '[data-pay]', (_e, btn) => markBillPaid(btn.dataset.pay, key));
  on(root, 'click', '[data-unpay]', (_e, btn) => unmarkBillPaid(btn.dataset.unpay, key));
  on(root, 'click', '[data-delete]', (_e, btn) => {
    const bill = state.bills.find((b) => b.id === btn.dataset.delete);
    if (confirm(`Stop tracking "${bill.name}"? Past payments stay in your transactions.`)) deleteBill(bill.id);
  });
}
