// 设置页：家庭名称与货币、导出 / 导入 JSON 备份、恢复演示数据
import { getState, replaceState, resetToDemo, importProblem } from '../store.js';
import { trackedMonths } from '../calc.js';
import { CURRENCIES, todayISO, monthLabel } from '../format.js';
import { esc, on, options } from '../dom.js';
import { setSettings } from '../actions.js';

// 导入结果提示跨重绘保留一次
let notice = null;

function exportData(state) {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `ledgerleaf-backup-${todayISO()}.json`;
  document.body.append(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// 导入成功时替换数据并返回 null；失败时返回错误说明
async function importFile(file) {
  let data;
  try {
    data = JSON.parse(await file.text());
  } catch {
    return `"${file.name}" is not valid JSON.`;
  }
  const problem = importProblem(data);
  if (problem) return problem;
  notice = `Imported ${data.transactions.length} transactions, ${data.bills.length} bills and ${data.goals.length} goals from "${file.name}".`;
  replaceState(data);
  return null;
}

export function render(root) {
  const state = getState();
  const months = trackedMonths(state);
  const shown = notice;
  notice = null;

  root.innerHTML = `
    <header class="page-head"><div><p class="eyebrow">Your data stays in this browser</p><h1>Settings</h1></div></header>
    ${shown ? `<p class="notice notice-ok" role="status">${esc(shown)}</p>` : ''}
    <div class="grid-2">
      <section class="card">
        <header class="card-head"><h2>Household</h2></header>
        <form class="stack" data-prefs novalidate>
          <div class="field"><label for="s-name">Household name</label>
            <input id="s-name" name="household" maxlength="40" value="${esc(state.household)}" aria-describedby="s-name-err">
            <small id="s-name-err" class="field-error"></small></div>
          <div class="field"><label for="s-cur">Currency</label>
            <select id="s-cur" name="currency">${options(CURRENCIES.map((c) => ({ value: c.code, label: c.label })), state.currency)}</select>
            <small class="hint">Changes how amounts are shown. Figures are not converted.</small></div>
          <div><button type="submit" class="btn primary">Save household settings</button></div>
        </form>
      </section>
      <section class="card">
        <header class="card-head"><h2>What is stored</h2></header>
        <dl class="facts">
          <div><dt>Transactions</dt><dd>${state.transactions.length}</dd></div>
          <div><dt>Months tracked</dt><dd>${months.length ? `${monthLabel(months[0])} to ${monthLabel(months.at(-1))}` : 'None yet'}</dd></div>
          <div><dt>Recurring payments</dt><dd>${state.bills.length}</dd></div>
          <div><dt>Savings goals</dt><dd>${state.goals.length}</dd></div>
        </dl>
        <p class="muted small">Ledgerleaf keeps everything in this browser's local storage. Nothing is sent anywhere. Export a backup before clearing your browser data or switching devices.</p>
      </section>
      <section class="card">
        <header class="card-head"><h2>Backup and restore</h2></header>
        <p>Download everything as a JSON file, or load a file you exported earlier. Importing replaces the data in this browser.</p>
        <div class="button-row">
          <button type="button" class="btn" data-export>Export data (.json)</button>
          <label class="btn file-btn">Import from file<input type="file" accept="application/json,.json" data-import class="sr-only"></label>
        </div>
      </section>
      <section class="card danger-zone">
        <header class="card-head"><h2>Start over</h2></header>
        <p>Replace everything with the Alder household demo: three full months of transactions plus this month so far, 14 recurring payments and four savings goals.</p>
        <button type="button" class="btn danger" data-reset>Reset to demo data</button>
      </section>
    </div>
  `;

  on(root, 'submit', '[data-prefs]', (e) => {
    e.preventDefault();
    const form = e.target;
    const household = form.elements.household.value.trim();
    const error = household.length < 2 ? 'Use at least 2 characters.' : '';
    form.querySelector('#s-name-err').textContent = error;
    form.elements.household.setAttribute('aria-invalid', error ? 'true' : 'false');
    if (error) return;
    notice = 'Household settings saved.';
    setSettings({ household, currency: form.elements.currency.value });
  });
  on(root, 'click', '[data-export]', () => exportData(state));
  on(root, 'change', '[data-import]', async (_e, input) => {
    const failure = await importFile(input.files[0]);
    if (failure) {
      input.value = '';
      root.querySelector('.notice')?.remove();
      root.querySelector('.page-head').insertAdjacentHTML('afterend', `<p class="notice notice-bad" role="alert">${esc(failure)}</p>`);
    }
  });
  on(root, 'click', '[data-reset]', () => {
    if (confirm('Replace all data in this browser with the demo household? Export a backup first if you want to keep your own.')) {
      notice = 'Demo data restored.';
      resetToDemo();
    }
  });
}
