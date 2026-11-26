// 应用状态：读写 localStorage，首次打开时写入演示家庭数据，变更后通知订阅者重绘
// 演示数据生成器只在首次打开或重置时按需加载，不占首屏体积
import { setCurrency, isValidISO } from './format.js';

async function demoState() {
  const { createDemoState } = await import('./seed.js');
  return createDemoState(new Date());
}

const STORAGE_KEY = 'ledgerleaf:v1';
const listeners = new Set();
let state;

function persist() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function notify() {
  setCurrency(state.currency);
  for (const fn of listeners) fn(state);
}

export async function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  state = raw ? JSON.parse(raw) : await demoState();
  if (!raw) persist();
  setCurrency(state.currency);
  return state;
}

export function getState() {
  return state;
}

export function subscribe(fn) {
  listeners.add(fn);
}

// 所有修改都经由这里：先改内存，再持久化，最后重绘
export function update(mutator) {
  mutator(state);
  persist();
  notify();
}

export function replaceState(next) {
  state = next;
  persist();
  notify();
}

export async function resetToDemo() {
  replaceState(await demoState());
}

export function newId(prefix) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// 导入文件的结构校验，返回错误说明；通过时返回 null
export function importProblem(data) {
  if (!data || typeof data !== 'object') return 'The file is not a Ledgerleaf export.';
  if (data.version !== 1) return 'This file was not exported by Ledgerleaf (missing version 1 marker).';
  for (const key of ['categories', 'transactions', 'bills', 'goals']) {
    if (!Array.isArray(data[key])) return `The file has no "${key}" list.`;
  }
  if (typeof data.budgets !== 'object' || typeof data.reviews !== 'object' || typeof data.currency !== 'string') {
    return 'The file is missing budgets, review notes or currency.';
  }
  const ids = new Set(data.categories.map((c) => c.id));
  const bad = data.transactions.find((t) => !isValidISO(String(t.date)) || !Number.isInteger(t.amount) || t.amount <= 0 || !ids.has(t.category));
  if (bad) return `Transaction "${bad.desc ?? bad.id}" has an invalid date, amount or category.`;
  // 账单的“已付”记录必须指向文件中存在的流水
  const txIds = new Set(data.transactions.map((t) => t.id));
  const broken = data.bills.find((b) => typeof b.paid !== 'object' || Object.values(b.paid).some((id) => !txIds.has(id)));
  if (broken) return `Bill "${broken.name}" points to a payment that is not in the file.`;
  return null;
}
