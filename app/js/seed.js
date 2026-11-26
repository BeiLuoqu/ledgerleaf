// 演示数据：Alder 一家四口，从三个月前的月初一直到今天的完整流水，账单、预算与储蓄目标彼此一致
import { isoDate, daysInMonth, shiftMonth, monthKeyOf } from './format.js';

export const CATEGORIES = [
  { id: 'salary', name: 'Salary', kind: 'income', color: '#2F6A4F' },
  { id: 'side', name: 'Side income', kind: 'income', color: '#5E9474' },
  { id: 'other-in', name: 'Other income', kind: 'income', color: '#93B79F' },
  { id: 'housing', name: 'Housing', kind: 'expense', color: '#B8522F' },
  { id: 'kids', name: 'Childcare & kids', kind: 'expense', color: '#6D4A68' },
  { id: 'groceries', name: 'Groceries', kind: 'expense', color: '#3F7A57' },
  { id: 'debt', name: 'Loan payments', kind: 'expense', color: '#8C5A3C' },
  { id: 'utilities', name: 'Utilities', kind: 'expense', color: '#C98A14' },
  { id: 'dining', name: 'Dining out', kind: 'expense', color: '#D97757' },
  { id: 'transport', name: 'Transport', kind: 'expense', color: '#3D6E8C' },
  { id: 'insurance', name: 'Insurance', kind: 'expense', color: '#4F8A84' },
  { id: 'shopping', name: 'Shopping', kind: 'expense', color: '#B9974F' },
  { id: 'health', name: 'Health & fitness', kind: 'expense', color: '#A3497A' },
  { id: 'home', name: 'Home & garden', kind: 'expense', color: '#7E8F3A' },
  { id: 'gifts', name: 'Gifts & giving', kind: 'expense', color: '#C46A8A' },
  { id: 'personal', name: 'Personal care', kind: 'expense', color: '#8E7B70' },
  { id: 'subscriptions', name: 'Subscriptions', kind: 'expense', color: '#6F68A8' },
];

// 每个支出类别的月度信封额度（分）
const BUDGETS = {
  housing: 218000, kids: 112000, groceries: 95000, debt: 59500, utilities: 42000, dining: 20000,
  transport: 26000, insurance: 17000, shopping: 20000, health: 12000, home: 10000, gifts: 6000,
  personal: 6000, subscriptions: 3500,
};

const BILLS = [
  { id: 'bill-mortgage', name: 'Mortgage (Cedar Bank)', kind: 'bill', category: 'housing', amount: 218000, day: 1 },
  { id: 'bill-club', name: 'After-school club', kind: 'bill', category: 'kids', amount: 92000, day: 2 },
  { id: 'bill-gym', name: 'Riverside gym, family plan', kind: 'subscription', category: 'health', amount: 4200, day: 3 },
  { id: 'bill-stream', name: 'Flicker+ streaming', kind: 'subscription', category: 'subscriptions', amount: 1549, day: 5 },
  { id: 'bill-phone', name: 'Two-line phone plan', kind: 'bill', category: 'utilities', amount: 8800, day: 9 },
  { id: 'bill-internet', name: 'Fibre internet', kind: 'bill', category: 'utilities', amount: 6499, day: 12 },
  { id: 'bill-carins', name: 'Car insurance', kind: 'bill', category: 'insurance', amount: 12640, day: 14 },
  { id: 'bill-student', name: 'Student loan (Maya)', kind: 'bill', category: 'debt', amount: 31000, day: 16 },
  { id: 'bill-power', name: 'Electricity', kind: 'bill', category: 'utilities', amount: 11800, day: 18 },
  { id: 'bill-music', name: 'Tunebox family music', kind: 'subscription', category: 'subscriptions', amount: 1199, day: 20 },
  { id: 'bill-water', name: 'Water & sewer', kind: 'bill', category: 'utilities', amount: 4720, day: 22 },
  { id: 'bill-carloan', name: 'Car loan', kind: 'bill', category: 'debt', amount: 28500, day: 24 },
  { id: 'bill-cloud', name: 'Photo cloud storage', kind: 'subscription', category: 'subscriptions', amount: 299, day: 26 },
  { id: 'bill-homeins', name: 'Home insurance', kind: 'bill', category: 'insurance', amount: 4175, day: 28 },
];

const GOALS = [
  { id: 'goal-emergency', name: 'Emergency fund', target: 1800000, saved: 945000, monthly: 60000, targetDate: '2028-03-31', color: '#2F6A4F' },
  { id: 'goal-trip', name: 'Summer coast trip', target: 420000, saved: 185000, monthly: 30000, targetDate: '2027-07-01', color: '#D97757' },
  { id: 'goal-car', name: 'Next family car', target: 1200000, saved: 310000, monthly: 25000, targetDate: '', color: '#3D6E8C' },
  { id: 'goal-school', name: "Kids' education", target: 3000000, saved: 680000, monthly: 15000, targetDate: '', color: '#6D4A68' },
];

// 固定种子的伪随机数，保证每次生成的演示账目相同
function seededRandom(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createDemoState(now) {
  const rand = seededRandom(20261127);
  const between = (lo, hi) => lo + Math.floor(rand() * (hi - lo + 1));
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const today = isoDate(now);
  const currentKey = monthKeyOf(today);
  const transactions = [];
  const bills = BILLS.map((b) => ({ ...b, paid: {} }));
  let serial = 0;

  const add = (date, desc, amount, category, type, billId) => {
    serial += 1;
    const tx = { id: `tx-${serial}`, date, desc, amount, category, type };
    if (billId) tx.billId = billId;
    transactions.push(tx);
    return tx;
  };

  for (let offset = -3; offset <= 0; offset += 1) {
    const key = shiftMonth(currentKey, offset);
    const [y, m] = key.split('-').map(Number);
    const lastDay = key === currentKey ? now.getDate() : daysInMonth(key);
    for (let d = 1; d <= lastDay; d += 1) {
      const date = isoDate(new Date(y, m - 1, d));
      const weekday = new Date(y, m - 1, d).getDay();

      // 收入：Maya 每月 1 日和 15 日发薪，Theo 每月 7 日和 21 日发薪
      if (d === 1 || d === 15) add(date, 'Payroll: Northwind Clinic (Maya)', 214000, 'salary', 'income');
      if (d === 7 || d === 21) add(date, 'Payroll: Harbor Joinery (Theo)', 171050, 'salary', 'income');
      if (d === 25) add(date, pick(['Furniture repair job', 'Weekend cabinet commission', 'Chair restoration job']), between(36, 84) * 500, 'side', 'income');

      // 账单：今天之前到期的视为已付
      for (const bill of bills) {
        if (bill.day === d && date < today) {
          const tx = add(date, bill.name, bill.amount, bill.category, 'expense', bill.id);
          bill.paid[key] = tx.id;
        }
      }

      if (weekday === 6) add(date, 'Greenway Market weekly shop', between(14200, 21800), 'groceries', 'expense');
      if (weekday === 3) add(date, pick(['Corner Grocer top-up', 'Bakery & milk run', 'Farmers market']), between(1600, 4600), 'groceries', 'expense');
      if (weekday === 5) add(date, pick(['Pizzeria Fiamma', 'Lotus Garden takeaway', 'The Copper Kettle', 'Taco night out']), between(3400, 7600), 'dining', 'expense');
      if (weekday === 0 && d <= 7) add(date, 'Sunday brunch, Maple Cafe', between(4200, 5800), 'dining', 'expense');

      if (d === 4 || d === 13 || d === 23) add(date, 'Ridgeline Fuel', between(4600, 6400), 'transport', 'expense');
      if (d === 3) add(date, 'Metro pass (Maya)', 4500, 'transport', 'expense');
      if (d === 19) add(date, 'City parking', between(800, 1600), 'transport', 'expense');

      if (d === 10) add(date, 'Swim lessons, 2 kids', 8500, 'kids', 'expense');
      if (d === 17) add(date, 'School lunch top-up', 4000, 'kids', 'expense');
      if (d === 11) add(date, pick(['Pharmacy: prescriptions', 'Pharmacy & vitamins']), between(1200, 3800), 'health', 'expense');
      if (d === 6 || d === 20) add(date, pick(['Hearth & Co. housewares', 'Kids clothing order', 'Bookshop', 'Shoe repair & laces', 'Department store']), between(1800, 7400), 'shopping', 'expense');
      if (d === 8) add(date, 'Hardware store', between(1500, 6500), 'home', 'expense');
      if (d === 26) add(date, pick(['Garden centre', 'Cleaning supplies']), between(1200, 3200), 'home', 'expense');
      if (d === 16) add(date, pick(['Birthday gift', 'Charity donation', 'Teacher thank-you gift']), between(2500, 5500), 'gifts', 'expense');
      if (d === 12) add(date, 'Haircuts, family', 3800, 'personal', 'expense');
    }
  }

  transactions.sort((a, b) => (a.date === b.date ? a.id.localeCompare(b.id) : a.date.localeCompare(b.date)));

  return {
    version: 1,
    household: 'The Alder household',
    currency: 'USD',
    categories: CATEGORIES.map((c) => ({ ...c })),
    budgets: { ...BUDGETS },
    transactions,
    bills,
    goals: GOALS.map((g) => ({ ...g })),
    reviews: {},
  };
}
