// 派生数据计算：月度汇总、预算信封、账单到期、储蓄目标预测。只读 state，不做任何修改
import { monthKeyOf, shiftMonth, daysInMonth, daysBetween, parseISO, isoDate } from './format.js';

export function categoryById(state, id) {
  return state.categories.find((c) => c.id === id);
}

export function expenseCategories(state) {
  return state.categories.filter((c) => c.kind === 'expense');
}

export function monthTransactions(state, key) {
  return state.transactions.filter((t) => monthKeyOf(t.date) === key);
}

export function summarize(transactions) {
  let income = 0;
  let spending = 0;
  const byCategory = {};
  for (const t of transactions) {
    if (t.type === 'income') income += t.amount;
    else {
      spending += t.amount;
      byCategory[t.category] = (byCategory[t.category] ?? 0) + t.amount;
    }
  }
  const net = income - spending;
  return { income, spending, net, savingsRate: income > 0 ? net / income : 0, byCategory, count: transactions.length };
}

export function monthSummary(state, key) {
  return summarize(monthTransactions(state, key));
}

// 有流水的所有月份，升序
export function trackedMonths(state) {
  return [...new Set(state.transactions.map((t) => monthKeyOf(t.date)))].sort();
}

// 截至 endKey 的最近 n 个月，不早于第一笔流水所在月
export function recentMonths(state, endKey, n) {
  const first = trackedMonths(state)[0] ?? endKey;
  const keys = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const key = shiftMonth(endKey, -i);
    if (key >= first) keys.push(key);
  }
  return keys;
}

export function rankCategories(state, summary) {
  return Object.entries(summary.byCategory)
    .map(([id, amount]) => ({ category: categoryById(state, id), amount, share: summary.spending ? amount / summary.spending : 0 }))
    .sort((a, b) => b.amount - a.amount);
}

// 当月已过去的比例，用于预算进度条上的“节奏线”
export function monthElapsed(key, todayIso) {
  const current = monthKeyOf(todayIso);
  if (key < current) return 1;
  if (key > current) return 0;
  return parseISO(todayIso).getDate() / daysInMonth(key);
}

export function budgetRows(state, key, todayIso) {
  const summary = monthSummary(state, key);
  const elapsed = monthElapsed(key, todayIso);
  return expenseCategories(state)
    .map((category) => {
      const limit = state.budgets[category.id] ?? 0;
      const spent = summary.byCategory[category.id] ?? 0;
      const ratio = limit > 0 ? spent / limit : spent > 0 ? Infinity : 0;
      let status = 'ok';
      if (spent > limit) status = 'over';
      // 恰好用满（如已付清的房贷）视为按计划，不报警
      else if (spent < limit && (ratio >= 0.9 || (ratio > elapsed + 0.15 && ratio >= 0.6))) status = 'near';
      return { category, limit, spent, remaining: limit - spent, ratio, status };
    })
    .filter((row) => row.limit > 0 || row.spent > 0);
}

export function budgetTotals(rows) {
  const limit = rows.reduce((s, r) => s + r.limit, 0);
  const spent = rows.reduce((s, r) => s + r.spent, 0);
  return { limit, spent, remaining: limit - spent, ratio: limit ? spent / limit : 0 };
}

export function budgetAlerts(rows) {
  return rows.filter((r) => r.status !== 'ok').sort((a, b) => b.ratio - a.ratio);
}

export function billDueDate(bill, key) {
  const [y, m] = key.split('-').map(Number);
  return isoDate(new Date(y, m - 1, Math.min(bill.day, daysInMonth(key))));
}

// 账单下一次未付的到期：本月未付则为本月（可能已逾期），否则为下月
export function nextBillDue(bill, todayIso) {
  const key = monthKeyOf(todayIso);
  const monthKey = bill.paid[key] ? shiftMonth(key, 1) : key;
  const due = billDueDate(bill, monthKey);
  const days = daysBetween(todayIso, due);
  return { bill, monthKey, due, days, overdue: days < 0 };
}

export function upcomingBills(state, todayIso, horizonDays) {
  return state.bills
    .map((bill) => nextBillDue(bill, todayIso))
    .filter((item) => item.days <= horizonDays)
    .sort((a, b) => a.due.localeCompare(b.due));
}

export function billsTotals(state, key) {
  let total = 0;
  let paid = 0;
  let subscriptions = 0;
  for (const bill of state.bills) {
    total += bill.amount;
    if (bill.paid[key]) paid += bill.amount;
    if (bill.kind === 'subscription') subscriptions += bill.amount;
  }
  return { total, paid, due: total - paid, subscriptionsYear: subscriptions * 12 };
}

// 储蓄目标预测：按每月定投推算完成月份，并与目标日期对比
export function goalProjection(goal, todayIso) {
  const remaining = Math.max(goal.target - goal.saved, 0);
  const pct = goal.target ? Math.min(goal.saved / goal.target, 1) : 0;
  const months = remaining === 0 ? 0 : goal.monthly > 0 ? Math.ceil(remaining / goal.monthly) : null;
  const finishKey = months === null ? null : shiftMonth(monthKeyOf(todayIso), months);
  let needed = null;
  let onTrack = null;
  if (goal.targetDate && remaining > 0) {
    const monthsToTarget = Math.max(
      (Number(goal.targetDate.slice(0, 4)) - Number(todayIso.slice(0, 4))) * 12 + Number(goal.targetDate.slice(5, 7)) - Number(todayIso.slice(5, 7)),
      1,
    );
    needed = Math.ceil(remaining / monthsToTarget);
    onTrack = goal.monthly >= needed;
  }
  return { remaining, pct, months, finishKey, needed, onTrack };
}

// 最近若干个完整月的平均值，用于指南里的应急金测算
export function averageFullMonths(state, todayIso, count) {
  const current = monthKeyOf(todayIso);
  const keys = trackedMonths(state).filter((k) => k < current).slice(-count);
  const sums = keys.map((k) => monthSummary(state, k));
  const avg = (fn) => (sums.length ? Math.round(sums.reduce((s, x) => s + fn(x), 0) / sums.length) : 0);
  return { months: keys.length, income: avg((s) => s.income), spending: avg((s) => s.spending), byCategory: (id) => avg((s) => s.byCategory[id] ?? 0) };
}
