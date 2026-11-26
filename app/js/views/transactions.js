// 流水页：搜索、按月份 / 类别 / 类型筛选，新增、编辑、删除，并显示筛选结果的合计与累计净额
import { getState } from '../store.js';
import { categoryById, summarize, trackedMonths } from '../calc.js';
import { money, signedMoney, shortDate, monthLabel, todayISO, monthKeyOf, parseMoney, centsToInput, isValidISO } from '../format.js';
import { esc, on, options, categoryOptions, categoryChip } from '../dom.js';
import { openForm } from '../dialog.js';
import { saveTransaction, deleteTransaction } from '../actions.js';

// 筛选条件保存在模块内，数据变更重绘时保持不变
const filters = { q: '', month: monthKeyOf(todayISO()), category: 'all', type: 'all' };

function applyFilters(state) {
  const q = filters.q.trim().toLowerCase();
  return state.transactions.filter((t) => {
    if (filters.month !== 'all' && monthKeyOf(t.date) !== filters.month) return false;
    if (filters.category !== 'all' && t.category !== filters.category) return false;
    if (filters.type !== 'all' && t.type !== filters.type) return false;
    if (q && !`${t.desc} ${categoryById(state, t.category).name}`.toLowerCase().includes(q)) return false;
    return true;
  });
}

function validateTransaction(data) {
  const errors = {};
  const desc = data.desc.trim();
  const amount = parseMoney(data.amount);
  if (!isValidISO(data.date)) errors.date = 'Choose a valid date.';
  else if (data.date > todayISO()) errors.date = 'Record transactions once they happen; future dates belong in Bills.';
  if (desc.length < 2) errors.desc = 'Describe it in at least 2 characters.';
  else if (desc.length > 60) errors.desc = 'Keep it under 60 characters.';
  if (amount === null) errors.amount = 'Enter an amount like 42 or 42.50.';
  else if (amount === 0) errors.amount = 'The amount must be more than zero.';
  else if (amount > 100000000) errors.amount = 'That is over one million; check the figure.';
  if (!data.category) errors.category = 'Pick a category.';
  return { errors, clean: { date: data.date, desc, amount, category: data.category } };
}

function openTransactionForm(state, tx) {
  openForm({
    title: tx ? 'Edit transaction' : 'Add a transaction',
    intro: 'Income or spending is set by the category you pick.',
    submitLabel: tx ? 'Save changes' : 'Add transaction',
    values: tx ? { ...tx, amount: centsToInput(tx.amount) } : { date: todayISO(), category: 'groceries' },
    fields: [
      { name: 'date', label: 'Date', type: 'date', required: true },
      { name: 'amount', label: 'Amount', type: 'money', required: true, hint: 'Always positive; no minus sign needed.' },
      { name: 'desc', label: 'Description', type: 'text', required: true, wide: true, attrs: ' maxlength="60" autocomplete="off"' },
      { name: 'category', label: 'Category', type: 'select', required: true, wide: true, optionsHtml: categoryOptions(state.categories, tx ? tx.category : 'groceries') },
    ],
    validate: validateTransaction,
    onSubmit: (clean) => saveTransaction(clean, tx?.id),
  });
}

// 结果区域：合计条与表格，筛选变化时只重绘这一块，输入框焦点不受影响
function resultsHtml(state) {
  const list = applyFilters(state);
  const totals = summarize(list);

  // 累计净额按时间正序累加，再倒序显示（最新在上）
  let running = 0;
  const withRunning = list.map((t) => {
    running += t.type === 'income' ? t.amount : -t.amount;
    return { t, running };
  });
  const rows = withRunning
    .reverse()
    .map(({ t, running: run }) => {
      const cat = categoryById(state, t.category);
      return `<tr>
        <td class="nowrap" data-label="Date">${shortDate(t.date)}</td>
        <td data-label="Description"><strong>${esc(t.desc)}</strong>${t.billId ? ' <span class="tag">bill</span>' : ''}</td>
        <td data-label="Category">${categoryChip(cat)}</td>
        <td class="num ${t.type === 'income' ? 'pos' : ''}" data-label="Amount">${t.type === 'income' ? '+' : '−'}${money(t.amount)}</td>
        <td class="num muted" data-label="Running net">${signedMoney(run)}</td>
        <td class="actions"><button type="button" class="btn small ghost" data-edit="${t.id}">Edit</button>
          <button type="button" class="btn small ghost danger" data-delete="${t.id}" aria-label="Delete ${esc(t.desc)}">Delete</button></td>
      </tr>`;
    })
    .join('');

  return `<section class="totals-strip" aria-live="polite">
      <div><span>Transactions</span><b>${totals.count}</b></div>
      <div><span>Money in</span><b class="pos">${money(totals.income)}</b></div>
      <div><span>Money out</span><b class="neg">${money(totals.spending)}</b></div>
      <div><span>Net</span><b class="${totals.net >= 0 ? 'pos' : 'neg'}">${signedMoney(totals.net)}</b></div>
    </section>
    <section class="card flush">
      ${list.length ? `<table class="table tx-table">
        <thead><tr><th scope="col">Date</th><th scope="col">Description</th><th scope="col">Category</th><th scope="col" class="num">Amount</th><th scope="col" class="num">Running net</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
        <tbody>${rows}</tbody></table>`
        : '<p class="empty-note pad">No transactions match these filters. Clear the search or pick another month.</p>'}
    </section>`;
}

export function render(root) {
  const state = getState();
  const months = trackedMonths(state).reverse();
  root.innerHTML = `
    <header class="page-head">
      <div><p class="eyebrow">Every dollar in and out</p><h1>Transactions</h1></div>
      <button type="button" class="btn primary" data-add>+ Add transaction</button>
    </header>
    <form class="filters card" role="search" aria-label="Filter transactions">
      <div class="field grow"><label for="q">Search</label><input id="q" name="q" type="search" placeholder="Payee or category" value="${esc(filters.q)}"></div>
      <div class="field"><label for="fm">Month</label><select id="fm" name="month">${options([{ value: 'all', label: 'All months' }, ...months.map((k) => ({ value: k, label: monthLabel(k) }))], filters.month)}</select></div>
      <div class="field"><label for="fc">Category</label><select id="fc" name="category"><option value="all">All categories</option>${categoryOptions(state.categories, filters.category)}</select></div>
      <div class="field"><label for="ft">Type</label><select id="ft" name="type">${options([{ value: 'all', label: 'In and out' }, { value: 'expense', label: 'Spending only' }, { value: 'income', label: 'Income only' }], filters.type)}</select></div>
    </form>
    <div data-results>${resultsHtml(state)}</div>
  `;

  const form = root.querySelector('.filters');
  const results = root.querySelector('[data-results]');
  form.addEventListener('submit', (e) => e.preventDefault());
  form.addEventListener('input', (e) => {
    filters[e.target.name] = e.target.value;
    results.innerHTML = resultsHtml(state);
  });
  on(root, 'click', '[data-add]', () => openTransactionForm(state));
  on(root, 'click', '[data-edit]', (_e, btn) => openTransactionForm(state, state.transactions.find((t) => t.id === btn.dataset.edit)));
  on(root, 'click', '[data-delete]', (_e, btn) => {
    const tx = state.transactions.find((t) => t.id === btn.dataset.delete);
    if (confirm(`Delete "${tx.desc}" (${money(tx.amount)}) on ${shortDate(tx.date)}?`)) deleteTransaction(tx.id);
  });
}
