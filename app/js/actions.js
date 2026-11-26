// 业务动作：所有对数据的增删改都在这里，保证账单、流水与目标之间的联动一致
import { update, newId } from './store.js';
import { billDueDate } from './calc.js';

export function saveTransaction(values, id) {
  update((state) => {
    const kind = state.categories.find((c) => c.id === values.category).kind;
    const fields = { date: values.date, desc: values.desc, amount: values.amount, category: values.category, type: kind };
    if (id) Object.assign(state.transactions.find((t) => t.id === id), fields);
    else state.transactions.push({ id: newId('tx'), ...fields });
    state.transactions.sort((a, b) => a.date.localeCompare(b.date));
  });
}

// 删除流水时，若它是某张账单的付款记录，同时撤销该账单的“已付”状态
export function deleteTransaction(id) {
  update((state) => {
    const tx = state.transactions.find((t) => t.id === id);
    state.transactions = state.transactions.filter((t) => t.id !== id);
    if (tx.billId) {
      const bill = state.bills.find((b) => b.id === tx.billId);
      if (bill) for (const [key, txId] of Object.entries(bill.paid)) if (txId === id) delete bill.paid[key];
    }
  });
}

// 标记账单已付：按到期日记一笔支出流水，并记录对应关系
export function markBillPaid(billId, monthKey) {
  update((state) => {
    const bill = state.bills.find((b) => b.id === billId);
    const id = newId('tx');
    state.transactions.push({ id, date: billDueDate(bill, monthKey), desc: bill.name, amount: bill.amount, category: bill.category, type: 'expense', billId });
    state.transactions.sort((a, b) => a.date.localeCompare(b.date));
    bill.paid[monthKey] = id;
  });
}

export function unmarkBillPaid(billId, monthKey) {
  update((state) => {
    const bill = state.bills.find((b) => b.id === billId);
    const txId = bill.paid[monthKey];
    state.transactions = state.transactions.filter((t) => t.id !== txId);
    delete bill.paid[monthKey];
  });
}

export function saveBill(values, id) {
  update((state) => {
    if (id) Object.assign(state.bills.find((b) => b.id === id), values);
    else state.bills.push({ id: newId('bill'), ...values, paid: {} });
  });
}

// 删除账单只删除定义，历史付款流水保留（那是真实发生过的支出）
export function deleteBill(id) {
  update((state) => {
    state.bills = state.bills.filter((b) => b.id !== id);
    for (const t of state.transactions) if (t.billId === id) delete t.billId;
  });
}

export function saveGoal(values, id) {
  update((state) => {
    if (id) Object.assign(state.goals.find((g) => g.id === id), values);
    else state.goals.push({ id: newId('goal'), color: pickGoalColor(state.goals.length), ...values });
  });
}

const GOAL_COLORS = ['#2F6A4F', '#D97757', '#3D6E8C', '#6D4A68', '#C98A14', '#A3497A'];
function pickGoalColor(index) {
  return GOAL_COLORS[index % GOAL_COLORS.length];
}

export function deleteGoal(id) {
  update((state) => {
    state.goals = state.goals.filter((g) => g.id !== id);
  });
}

export function contributeToGoal(id) {
  update((state) => {
    const goal = state.goals.find((g) => g.id === id);
    goal.saved = Math.min(goal.saved + goal.monthly, goal.target);
  });
}

export function setBudgetLimits(limits) {
  update((state) => {
    Object.assign(state.budgets, limits);
  });
}

export function setSettings(values) {
  update((state) => {
    Object.assign(state, values);
  });
}

export function toggleReviewStep(monthKey, stepId) {
  update((state) => {
    const done = new Set(state.reviews[monthKey] ?? []);
    if (done.has(stepId)) done.delete(stepId);
    else done.add(stepId);
    state.reviews[monthKey] = [...done];
  });
}
