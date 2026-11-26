// 格式化工具：金额统一以“分”为单位的整数存储，日期统一为本地 YYYY-MM-DD 字符串，月份键为 YYYY-MM

export const CURRENCIES = [
  { code: 'USD', label: 'US dollar ($)' },
  { code: 'EUR', label: 'Euro (€)' },
  { code: 'GBP', label: 'Pound sterling (£)' },
  { code: 'CAD', label: 'Canadian dollar (CA$)' },
  { code: 'AUD', label: 'Australian dollar (A$)' },
  { code: 'NZD', label: 'New Zealand dollar (NZ$)' },
  { code: 'CHF', label: 'Swiss franc (CHF)' },
  { code: 'INR', label: 'Indian rupee (₹)' },
  { code: 'CNY', label: 'Chinese yuan (CN¥)' },
];

let exact;
let whole;
let compact;

// 切换货币时重建格式化器
export function setCurrency(code) {
  exact = new Intl.NumberFormat('en-US', { style: 'currency', currency: code });
  whole = new Intl.NumberFormat('en-US', { style: 'currency', currency: code, maximumFractionDigits: 0, minimumFractionDigits: 0 });
  compact = new Intl.NumberFormat('en-US', { style: 'currency', currency: code, notation: 'compact', maximumFractionDigits: 1 });
}
setCurrency('USD');

export function money(cents) {
  return exact.format(cents / 100);
}

export function moneyRound(cents) {
  return whole.format(Math.round(cents / 100));
}

export function moneyCompact(cents) {
  return compact.format(cents / 100);
}

// 带正负号的金额，负号使用真正的减号字符
export function signedMoney(cents) {
  if (cents === 0) return money(0);
  return (cents > 0 ? '+' : '−') + money(Math.abs(cents));
}

// 解析用户输入的金额文本，返回分；格式不合法返回 null
export function parseMoney(text) {
  const clean = String(text).trim().replace(/,/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(Number(clean) * 100);
}

export function centsToInput(cents) {
  return (cents / 100).toFixed(2);
}

export function percent(ratio, digits = 0) {
  return `${(ratio * 100).toFixed(digits)}%`;
}

const pad = (n) => String(n).padStart(2, '0');

export function isoDate(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function parseISO(iso) {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function todayISO() {
  return isoDate(new Date());
}

export function isValidISO(iso) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return false;
  return isoDate(parseISO(iso)) === iso;
}

export function monthKeyOf(iso) {
  return iso.slice(0, 7);
}

export function shiftMonth(key, delta) {
  const [y, m] = key.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
}

export function daysInMonth(key) {
  const [y, m] = key.split('-').map(Number);
  return new Date(y, m, 0).getDate();
}

export function monthLabel(key) {
  return parseISO(`${key}-01`).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
}

export function monthShort(key) {
  return parseISO(`${key}-01`).toLocaleDateString('en-US', { month: 'short' });
}

export function monthShortYear(key) {
  return parseISO(`${key}-01`).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
}

export function shortDate(iso) {
  return parseISO(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function longDate(iso) {
  return parseISO(iso).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
}

export function daysBetween(fromIso, toIso) {
  return Math.round((parseISO(toIso) - parseISO(fromIso)) / 86400000);
}

export function ordinal(n) {
  const rem = n % 100;
  if (rem >= 11 && rem <= 13) return `${n}th`;
  return n + ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] ?? 'th');
}
