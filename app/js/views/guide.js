// 指南页：家庭理财实用建议，结合本家庭的真实数字（必要开支、订阅、贷款），并提供按月保存的复盘清单
import { getState } from '../store.js';
import { averageFullMonths, billsTotals } from '../calc.js';
import { money, moneyRound, todayISO, monthKeyOf, monthLabel } from '../format.js';
import { esc, on } from '../dom.js';
import { toggleReviewStep } from '../actions.js';

const ESSENTIAL = ['housing', 'kids', 'groceries', 'debt', 'utilities', 'transport', 'insurance', 'health'];

const REVIEW_STEPS = [
  { id: 'import', text: 'Enter or check every transaction for the month, including cash and card payments made by both partners.' },
  { id: 'categorise', text: 'Re-file anything sitting in the wrong category so the envelopes tell the truth.' },
  { id: 'envelopes', text: 'Look at each envelope that ran over and name the cause: one-off, seasonal or a habit.' },
  { id: 'bills', text: 'Confirm every bill was paid once, at the expected amount; query any price rise the same week.' },
  { id: 'subs', text: 'Cancel one subscription nobody used in the last 30 days.' },
  { id: 'goals', text: 'Move this month’s goal contributions and log them on the Goals page.' },
  { id: 'limits', text: 'Adjust next month’s limits for known events: birthdays, school trips, car service, holidays.' },
  { id: 'talk', text: 'Spend ten minutes with your partner agreeing one money win and one change for next month.' },
];

const SECTIONS = [
  { id: 'build', title: 'Build a budget in one sitting' },
  { id: 'emergency', title: 'Size your emergency fund' },
  { id: 'recurring', title: 'Cut recurring costs' },
  { id: 'debt', title: 'Choose a debt payoff order' },
  { id: 'review', title: 'Monthly review checklist' },
];

export function render(root) {
  const state = getState();
  const today = todayISO();
  const key = monthKeyOf(today);
  const avg = averageFullMonths(state, today, 3);
  const essential = ESSENTIAL.reduce((s, id) => s + avg.byCategory(id), 0);
  const bills = billsTotals(state, key);
  const subs = state.bills.filter((b) => b.kind === 'subscription');
  const debts = state.bills.filter((b) => b.category === 'debt');
  const emergency = state.goals.find((g) => /emergency/i.test(g.name));
  const done = new Set(state.reviews[key] ?? []);

  root.innerHTML = `
    <header class="page-head">
      <div><p class="eyebrow">Plain advice, worked with your numbers</p><h1>Household money guide</h1></div>
    </header>
    <div class="guide">
      <nav class="card guide-toc" aria-label="Guide contents">
        <h2>Contents</h2>
        <ol>${SECTIONS.map((s) => `<li><button type="button" class="link-btn" data-jump="${s.id}">${s.title}</button></li>`).join('')}</ol>
        <p class="muted small">Figures in this guide come from your last ${avg.months} complete month${avg.months === 1 ? '' : 's'} of transactions.</p>
      </nav>
      <div class="guide-body">
        <article class="card prose" id="g-build">
          <h2>1. Build a budget in one sitting</h2>
          <p>A budget is a plan for money you already have, not a wish list. Give yourself an hour, both partners present, and work through these steps in order.</p>
          <ol>
            <li><strong>Start from take-home pay.</strong> Use what actually lands in the account after tax and pension. Your household averages <strong>${money(avg.income)}</strong> a month.</li>
            <li><strong>List fixed costs first.</strong> Mortgage or rent, childcare, loans, insurance and utilities. Your recurring payments come to <strong>${money(bills.total)}</strong> a month.</li>
            <li><strong>Pay your goals next, not last.</strong> Decide the savings figure before the fun money, and move it on payday. Aim for 15 to 20 percent of take-home pay once an emergency fund exists.</li>
            <li><strong>Give flexible spending an envelope each.</strong> Groceries, dining out, transport, shopping, gifts. Base each limit on the average of your last three months, then trim the one you most want to change by 10 percent.</li>
            <li><strong>Leave a buffer.</strong> Keep 2 to 3 percent of income unassigned for the forgotten costs: school trips, prescriptions, a parking fine.</li>
            <li><strong>Every dollar gets a job.</strong> Income minus fixed costs, goals, envelopes and buffer should come to zero. If it is negative, cut an envelope now rather than hoping.</li>
          </ol>
        </article>

        <article class="card prose" id="g-emergency">
          <h2>2. Size your emergency fund</h2>
          <p>An emergency fund covers essential costs if income stops or a large bill lands. Size it on what you <em>must</em> pay, not on everything you spend.</p>
          <div class="callout">
            <div><span>Essential costs a month</span><b>${moneyRound(essential)}</b></div>
            <div><span>3 months (two steady incomes)</span><b>${moneyRound(essential * 3)}</b></div>
            <div><span>6 months (one income, or self-employed)</span><b>${moneyRound(essential * 6)}</b></div>
          </div>
          <p>Essentials here are housing, childcare, groceries, loan payments, utilities, transport, insurance and health. ${emergency ? `Your <strong>${esc(emergency.name)}</strong> goal holds ${money(emergency.saved)}, which covers about <strong>${(emergency.saved / essential).toFixed(1)} months</strong> of essentials.` : 'Create an emergency fund goal on the Goals page to track progress.'}</p>
          <ul>
            <li>Reach one month of essentials first, before extra debt payments or investing beyond an employer match.</li>
            <li>Keep it in an instant-access savings account in a different bank from your everyday account, so it is not spent by accident.</li>
            <li>Choose a higher target if one partner works on commission, the household has one car you depend on, or you rent an older home.</li>
            <li>After using it, pause other goals and refill it first.</li>
          </ul>
        </article>

        <article class="card prose" id="g-recurring">
          <h2>3. Cut recurring costs</h2>
          <p>A cut to a monthly bill pays you back every month without further willpower, which is why it beats most one-off savings.</p>
          <ul>
            <li><strong>Subscriptions:</strong> yours cost ${money(bills.subscriptionsYear)} a year across ${subs.length} services (${subs.map((s) => esc(s.name)).join(', ') || 'none recorded'}). Rotate streaming: keep one at a time and switch each season.</li>
            <li><strong>Phone and internet:</strong> call the provider's retention line once a year with a competitor's price in hand. Ask for the new-customer rate or a plan with less data you do not use.</li>
            <li><strong>Insurance:</strong> get three quotes a month before each renewal. Raising the deductible to an amount your emergency fund can cover often lowers the premium by 10 to 20 percent.</li>
            <li><strong>Energy:</strong> compare your tariff yearly, lower the water heater to 120&deg;F (49&deg;C) and draft-proof doors before winter.</li>
            <li><strong>Memberships:</strong> divide the yearly cost by the visits you actually made. If a gym visit costs more than a class pass, switch.</li>
            <li>Put every saving you win straight into a goal the same day, or it disappears into general spending.</li>
          </ul>
        </article>

        <article class="card prose" id="g-debt">
          <h2>4. Choose a debt payoff order</h2>
          <p>Always pay the minimum on every debt. Then send every extra dollar to one debt at a time:</p>
          <ol>
            <li><strong>Grab any employer pension match first.</strong> It is an instant 50 to 100 percent return that no debt payoff can beat.</li>
            <li><strong>Avalanche (cheapest overall):</strong> list debts by interest rate and attack the highest first, usually credit cards and store cards at 20 percent or more.</li>
            <li><strong>Snowball (best for motivation):</strong> clear the smallest balance first for a quick win, then roll its payment into the next. It costs a little more in interest but many households stick with it longer.</li>
            <li><strong>Leave low-rate, fixed debt for last.</strong> A mortgage or student loan under about 5 percent can be paid on schedule while you build savings.</li>
          </ol>
          <p>Your loan payments total <strong>${money(debts.reduce((s, d) => s + d.amount, 0))}</strong> a month (${debts.map((d) => `${esc(d.name)} ${money(d.amount)}`).join(', ') || 'none recorded'}). When one is paid off, keep paying the same amount, just into the next debt or a goal.</p>
        </article>

        <article class="card prose" id="g-review">
          <h2>5. Monthly review checklist: ${monthLabel(key)}</h2>
          <p>Do this in the first week of each month. Ticks are saved for this month and reset next month. <strong>${done.size} of ${REVIEW_STEPS.length}</strong> done.</p>
          <ul class="checklist">${REVIEW_STEPS.map((s) => `<li><label><input type="checkbox" data-step="${s.id}"${done.has(s.id) ? ' checked' : ''}> <span>${esc(s.text)}</span></label></li>`).join('')}</ul>
        </article>
      </div>
    </div>
  `;

  on(root, 'click', '[data-jump]', (_e, btn) => root.querySelector(`#g-${btn.dataset.jump}`).scrollIntoView({ behavior: 'smooth', block: 'start' }));
  on(root, 'change', '[data-step]', (_e, box) => toggleReviewStep(key, box.dataset.step));
}
