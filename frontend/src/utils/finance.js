// All the money maths for Spendly lives here, so pages only have to display results.
import {
  DEFAULT_CATEGORIES,
  INCOME_CATEGORIES,
  PAYMENT_MODES,
  TIERS,
  tierOf,
  isInvestCategory,
  allExpenseCategories,
  formatINR,
  compactINR
} from './format';

/* ---------------- Dates ---------------- */
export const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const pad = (n) => String(n).padStart(2, '0');
export const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const ymOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}`;
export const parseDay = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (d, n) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const today = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};
// Local calendar day of an entry, as 'YYYY-MM-DD'
export const entryDay = (e) => iso(new Date(e.date));
// What we send to the server for a picked day: local noon, so time zones never shift the date
export const toApiDate = (ymd) => {
  const d = parseDay(ymd);
  d.setHours(12, 0, 0, 0);
  return d.toISOString();
};
export const fyStart = (d) => new Date(d.getMonth() >= 3 ? d.getFullYear() : d.getFullYear() - 1, 3, 1);
export const fyLabel = (d) => {
  const s = fyStart(d).getFullYear();
  return `FY ${String(s).slice(2)}–${String(s + 1).slice(2)}`;
};
export const dayLabel = (s) => {
  const d = parseDay(s);
  const t = today();
  const diff = Math.round((t - d) / 864e5);
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Yesterday';
  return `${DOW[d.getDay()]}, ${d.getDate()} ${MON[d.getMonth()]}${d.getFullYear() !== t.getFullYear() ? ' ' + d.getFullYear() : ''}`;
};
export const ordinal = (n) => {
  const s = ['th', 'st', 'nd', 'rd'];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
};

/* ---------------- Periods: Day / Week / Month / Financial year ---------------- */
export function range(period, anchor) {
  const a = new Date(anchor);
  if (period === 'day') return [a, a];
  if (period === 'week') {
    const s = addDays(a, -((a.getDay() + 6) % 7)); // weeks start Monday
    return [s, addDays(s, 6)];
  }
  if (period === 'month') return [new Date(a.getFullYear(), a.getMonth(), 1), new Date(a.getFullYear(), a.getMonth() + 1, 0)];
  const s = fyStart(a);
  return [s, new Date(s.getFullYear() + 1, 2, 31)];
}
export function shift(period, anchor, dir) {
  const a = new Date(anchor);
  if (period === 'day') return addDays(a, dir);
  if (period === 'week') return addDays(a, 7 * dir);
  if (period === 'month') return new Date(a.getFullYear(), a.getMonth() + dir, 1);
  return new Date(a.getFullYear() + dir, a.getMonth(), 1);
}
export function periodLabel(period, anchor) {
  const [s, e] = range(period, anchor);
  if (period === 'day') return dayLabel(iso(s));
  if (period === 'week') return `${s.getDate()} ${MON[s.getMonth()]} – ${e.getDate()} ${MON[e.getMonth()]}`;
  if (period === 'month') return `${MON[s.getMonth()]} ${s.getFullYear()}`;
  return fyLabel(s);
}

/* ---------------- Totals ---------------- */
export const within = (entries, s, e) => {
  const a = iso(s);
  const b = iso(e);
  return entries.filter((x) => {
    const d = entryDay(x);
    return d >= a && d <= b;
  });
};
export const isIncome = (e) => e.type === 'income';
// Spending = money that's gone. Savings/investments are counted separately.
export const spendOf = (list) =>
  list.reduce((a, e) => (!isIncome(e) && !isInvestCategory(e.category) ? a + e.amount : a), 0);

export function summarize(list, profile) {
  const o = { inc: 0, exp: 0, P: 0, S: 0, T: 0, inv: 0, n: list.length, byCat: {} };
  list.forEach((e) => {
    if (isIncome(e)) {
      o.inc += e.amount;
      return;
    }
    o.exp += e.amount;
    o.byCat[e.category] = (o.byCat[e.category] || 0) + e.amount;
    if (isInvestCategory(e.category)) o.inv += e.amount;
    else o[tierOf(e.category, profile)] += e.amount;
  });
  o.spend = o.exp - o.inv;
  return o;
}

/* ---------------- Monthly income (the salary fix) ----------------
   Each month gets its own salary:
   1. If you logged a "Salary" income entry that month, that's the salary.
   2. Otherwise the salary from Settings that applied in that month (changes only count from the month you made them).
   3. Months before you started using Spendly, and future months, count as 0.
*/
function startMonth(profile) {
  const hist = profile?.salaryHistory || [];
  const created = profile?.createdAt ? ymOf(new Date(profile.createdAt)) : ymOf(new Date());
  return hist.length && hist[0].from < created ? hist[0].from : created;
}

export function salaryForMonth(profile, entries, year, month) {
  const ym = `${year}-${pad(month + 1)}`;
  if (ym > ymOf(new Date())) return 0;
  const s = new Date(year, month, 1);
  const e = new Date(year, month + 1, 0);
  const logged = within(entries, s, e)
    .filter((x) => isIncome(x) && x.category === 'Salary')
    .reduce((a, x) => a + x.amount, 0);
  if (logged > 0) return logged;
  if (ym < startMonth(profile)) return 0;
  const hist = [...(profile?.salaryHistory || [])].sort((a, b) => a.from.localeCompare(b.from));
  const applies = hist.filter((h) => h.from <= ym).pop();
  if (applies) return applies.amount;
  return hist.length ? hist[0].amount : profile?.salary || 0;
}

export function monthIncome(profile, entries, year, month) {
  const s = new Date(year, month, 1);
  const e = new Date(year, month + 1, 0);
  const other = within(entries, s, e)
    .filter((x) => isIncome(x) && x.category !== 'Salary')
    .reduce((a, x) => a + x.amount, 0);
  return salaryForMonth(profile, entries, year, month) + other;
}

// Income for any period. Month and FY include the monthly salary; day and week only count logged income.
export function incomeFor(period, ps, pe, profile, entries) {
  if (period === 'month' || period === 'fy') {
    let total = 0;
    for (let d = new Date(ps.getFullYear(), ps.getMonth(), 1); d <= pe; d = new Date(d.getFullYear(), d.getMonth() + 1, 1)) {
      total += monthIncome(profile, entries, d.getFullYear(), d.getMonth());
    }
    return total;
  }
  return within(entries, ps, pe).filter(isIncome).reduce((a, x) => a + x.amount, 0);
}

// Everything the Home page needs for the current month only, so totals reset every month.
export function currentMonthSummary(entries) {
  const t = today();
  const list = within(entries, new Date(t.getFullYear(), t.getMonth(), 1), new Date(t.getFullYear(), t.getMonth() + 1, 0));
  const totalsByCategory = {};
  const dayTotals = {};
  let totalSpent = 0;
  list.forEach((e) => {
    if (isIncome(e)) return;
    totalsByCategory[e.category] = (totalsByCategory[e.category] || 0) + e.amount;
    totalSpent += e.amount;
    const day = new Date(e.date).getDate();
    dayTotals[day] = (dayTotals[day] || 0) + e.amount;
  });
  return { totalSpent, totalsByCategory, dayTotals, expenseCount: list.filter((e) => !isIncome(e)).length };
}

/* ---------------- Averages ---------------- */
export function monthlyAvg(entries, profile, n = 3) {
  const t = today();
  let inc = 0;
  let spend = 0;
  let ess = 0;
  let m = 0;
  for (let i = 1; i <= n; i++) {
    const s = new Date(t.getFullYear(), t.getMonth() - i, 1);
    const e = new Date(t.getFullYear(), t.getMonth() - i + 1, 0);
    const list = within(entries, s, e);
    if (!list.length) continue;
    const o = summarize(list, profile);
    inc += monthIncome(profile, entries, s.getFullYear(), s.getMonth());
    spend += o.spend;
    ess += o.P;
    m++;
  }
  if (!m) {
    const o = summarize(within(entries, new Date(t.getFullYear(), t.getMonth(), 1), t), profile);
    return { inc: monthIncome(profile, entries, t.getFullYear(), t.getMonth()), spend: o.spend, ess: o.P };
  }
  return { inc: inc / m, spend: spend / m, ess: ess / m };
}

/* ---------------- Insights ---------------- */
// tone: 'warn' | 'good' | 'neutral' (matches the existing insight-banner styles)
export function buildInsights(entries, profile) {
  const t = today();
  const out = [];
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);
  const mS = new Date(t.getFullYear(), t.getMonth(), 1);
  const dim = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  const dom = t.getDate();
  const lmS = new Date(t.getFullYear(), t.getMonth() - 1, 1);
  const lmE = new Date(t.getFullYear(), t.getMonth(), 0);
  const lmSame = new Date(t.getFullYear(), t.getMonth() - 1, Math.min(dom, lmE.getDate()));
  const cur = summarize(within(entries, mS, t), profile);
  const prevSame = summarize(within(entries, lmS, lmSame), profile);
  const prevList = within(entries, lmS, lmE);
  const prevFull = summarize(prevList, profile);

  // 1. Pace vs last month
  if (prevSame.spend > 0 && cur.spend > 0) {
    const d = pct(cur.spend - prevSame.spend, prevSame.spend);
    if (d > 8) out.push({ tone: 'warn', title: `Spending ${d}% faster than last month`, body: `${formatINR(cur.spend)} so far vs ${formatINR(prevSame.spend)} by day ${dom} last month.` });
    else if (d < -8) out.push({ tone: 'good', title: `Spending ${-d}% slower than last month`, body: `${formatINR(cur.spend)} so far vs ${formatINR(prevSame.spend)} at the same point last month.` });
    else out.push({ tone: 'neutral', title: 'On the same pace as last month', body: `${formatINR(cur.spend)} so far vs ${formatINR(prevSame.spend)} at the same point.` });
  }

  // 2. Month-end projection
  if (dom >= 5 && cur.spend > 0) {
    const proj = (cur.spend / dom) * dim;
    out.push({
      tone: prevFull.spend && proj > prevFull.spend * 1.05 ? 'warn' : 'neutral',
      title: `Heading for ${compactINR(proj)} this month`,
      body: `At ${formatINR(cur.spend / dom)} a day.${prevFull.spend ? ` Last month closed at ${compactINR(prevFull.spend)}.` : ''}`
    });
  }

  // 3. Avoid-tier leaks over 30 days, shown as what they could grow to in a SIP
  const hasAvoid = allExpenseCategories(profile).some((c) => tierOf(c, profile) === 'T');
  const l30 = within(entries, addDays(t, -29), t);
  const avoid = l30
    .filter((x) => !isIncome(x) && !isInvestCategory(x.category) && tierOf(x.category, profile) === 'T')
    .reduce((a, x) => a + x.amount, 0);
  if (avoid > 0) {
    const fv = avoid * ((Math.pow(1.01, 120) - 1) / 0.01) * 1.01;
    out.push({ tone: 'warn', title: `${formatINR(avoid)} went to Avoid items in 30 days`, body: `That's ${compactINR(avoid * 12)} a year. Invested monthly instead, it could grow to about ${compactINR(fv)} in 10 years (illustrative, at 12% a year).` });
  } else if (hasAvoid && l30.length) {
    out.push({ tone: 'good', title: 'No Avoid spending in 30 days', body: 'Nothing went to the categories you marked as Avoid. Keep it going.' });
  }

  // 4. Last month's savings rate
  const prevInc = monthIncome(profile, entries, lmS.getFullYear(), lmS.getMonth());
  if (prevInc > 0 && prevList.length) {
    const saved = prevInc - prevFull.spend;
    const r = pct(saved, prevInc);
    out.push({
      tone: r >= 20 ? 'good' : r >= 10 ? 'neutral' : 'warn',
      title: `You kept ${r}% of last month's income`,
      body: r >= 20
        ? `Above the 20% target.${prevFull.inv ? ` ${compactINR(prevFull.inv)} of it went into Savings.` : ''}`
        : `Below the 20% target. Saving ${compactINR(prevInc * 0.2 - saved)} more would get you there.`
    });
  }

  // 5. Biggest jump in a category vs the same days last month
  const movers = Object.keys({ ...cur.byCat, ...prevSame.byCat })
    .filter((k) => !isInvestCategory(k))
    .map((k) => [k, (cur.byCat[k] || 0) - (prevSame.byCat[k] || 0)])
    .sort((a, b) => b[1] - a[1]);
  if (movers.length && movers[0][1] > 500) {
    out.push({ tone: 'warn', title: `${movers[0][0]} is up ${compactINR(movers[0][1])}`, body: "Compared with the same days last month. It's the biggest jump of any category." });
  }

  // 6. Weekends vs weekdays (last 60 days, leaving out fixed bills)
  const fixed = ['Accommodation', 'Electricity', 'Insurance'];
  const l60 = within(entries, addDays(t, -59), t).filter((x) => !isIncome(x) && !isInvestCategory(x.category) && !fixed.includes(x.category));
  if (l60.length > 20) {
    let we = 0;
    let wd = 0;
    let nwe = 0;
    let nwd = 0;
    for (let i = 0; i < 60; i++) (addDays(t, -i).getDay() % 6 === 0 ? nwe++ : nwd++);
    const byDow = Array(7).fill(0);
    const dowCount = Array(7).fill(0);
    for (let i = 0; i < 60; i++) dowCount[addDays(t, -i).getDay()]++;
    l60.forEach((x) => {
      const g = new Date(x.date).getDay();
      byDow[g] += x.amount / (dowCount[g] || 1); // average per that weekday
      if (g % 6 === 0) we += x.amount;
      else wd += x.amount;
    });
    const a = we / nwe;
    const b = wd / nwd || 1;
    const top = byDow.indexOf(Math.max(...byDow));
    if (a > b * 1.3) out.push({ tone: 'warn', title: `Weekends cost ${(a / b).toFixed(1)}× a weekday`, body: `${formatINR(a)} a day on weekends vs ${formatINR(b)} on weekdays. ${DOW[top]} is your priciest day.` });
    else out.push({ tone: 'neutral', title: `${DOW[top]} is your priciest day`, body: `Day-to-day spends (excluding rent and bills) peak on ${DOW[top]}s over the last 60 days.` });
  }

  // 7. Eating out vs groceries
  const food = cur.byCat.Food || 0;
  const gro = cur.byCat.Grocery || 0;
  if (food > gro && food > 2000) {
    out.push({ tone: 'warn', title: 'Eating out beats groceries this month', body: `${formatINR(food)} on Food vs ${formatINR(gro)} on Grocery. Two home-cooked dinners a week usually saves a few thousand.` });
  }

  // 8. Spends that look like monthly bills but aren't marked as repeating yet
  const rec = new Set((profile?.recurring || []).map((r) => `${r.category}|${r.amount}`));
  const seen = {};
  const count = {};
  within(entries, addDays(t, -95), t).forEach((x) => {
    if (isIncome(x) || x.recurId) return;
    const k = `${x.category}|${x.amount}`;
    (seen[k] = seen[k] || new Set()).add(entryDay(x).slice(0, 7));
    count[k] = (count[k] || 0) + 1;
  });
  // A bill shows up once a month with the same amount, in at least 2 different months
  const subs = Object.entries(seen)
    .filter(([k, v]) => v.size >= 2 && count[k] === v.size && !rec.has(k) && !isInvestCategory(k.split('|')[0]))
    .map(([k]) => k)
    .sort((a, b) => Number(b.split('|')[1]) - Number(a.split('|')[1])) // biggest bills first
    .slice(0, 3);
  if (subs.length) {
    out.push({
      tone: 'neutral',
      title: 'These look like monthly bills',
      body: subs.map((k) => { const [c, a] = k.split('|'); return `${c} ${formatINR(+a)}`; }).join(', ') + '. Mark them as repeating so they show up as due each month.'
    });
  }

  // 9. No-spend days
  const spentDays = new Set(within(entries, mS, t).filter((x) => !isIncome(x)).map(entryDay));
  const nsd = dom - spentDays.size;
  if (dom >= 7) {
    out.push({
      tone: nsd >= 4 ? 'good' : 'neutral',
      title: `${nsd} no-spend day${nsd === 1 ? '' : 's'} this month`,
      body: nsd >= 4 ? 'Nice. Each one is a small win against impulse spending.' : 'Try for one no-spend day a week. They add up fast.'
    });
  }
  return out.slice(0, 8);
}

/* ---------------- Investment & protection suggestions ---------------- */
// In Spendly, investments are logged under "Savings" and covers under "Insurance";
// the note tells us which kind (e.g. "PPF", "Nifty index SIP", "Health insurance").
export const RECS = [
  { id: 'emergency', category: 'Savings', note: 'Emergency fund', re: /emergency|liquid/i, title: 'Emergency fund', why: 'Park 6 months of essential expenses in a liquid fund or sweep-in FD before taking risk elsewhere.', share: 0.25, tag: 'Safety first' },
  { id: 'healthins', category: 'Insurance', note: 'Health insurance', re: /health|mediclaim|medical|star health/i, title: 'Health insurance', why: 'A family floater keeps one hospital stay from wiping out savings. Premiums qualify for 80D under the old tax regime.', ins: true, tag: 'Protection' },
  { id: 'terminsurance', category: 'Insurance', note: 'Term life insurance', re: /term|life|lic/i, title: 'Term life insurance', why: 'If anyone depends on your income, a pure term plan of 10–15× annual income is the cheapest way to protect them.', ins: true, tag: 'Protection' },
  { id: 'ppf', category: 'Savings', note: 'PPF', re: /\bppf\b|provident/i, title: 'PPF', why: 'Government-backed, tax-free interest, 15-year lock-in. Counts toward 80C (old regime). Minimum ₹500 a year.', share: 0.2, tag: 'Safe, long term' },
  { id: 'mf', category: 'Savings', note: 'Mutual fund SIP', re: /\bsip\b|mutual|index|\bmf\b/i, title: 'Mutual fund SIP', why: 'A monthly SIP in a broad index fund builds equity wealth steadily and averages out market ups and downs.', share: 0.35, tag: 'Growth' },
  { id: 'elss', category: 'Savings', note: 'ELSS tax saver', re: /elss|tax saver/i, title: 'ELSS tax saver', why: 'Equity fund with a 3-year lock-in that also counts toward the ₹1.5 lakh 80C limit under the old regime.', share: 0.15, tag: 'Growth + tax' },
  { id: 'nps', category: 'Savings', note: 'NPS', re: /\bnps\b|pension/i, title: 'NPS', why: 'Retirement account locked till 60. Old regime allows an extra ₹50,000 deduction under 80CCD(1B).', share: 0.1, tag: 'Retirement' },
  { id: 'stocks', category: 'Savings', note: 'Stocks', re: /stock|share|zerodha|groww|equity/i, title: 'Direct stocks', why: "Only with money you won't need for 5+ years, and keep it a small slice next to your funds.", share: 0.1, tag: 'Higher risk' },
  { id: 'gold', category: 'Savings', note: 'Gold ETF', re: /gold|sgb/i, title: 'Gold ETF or fund', why: 'A 5–10% gold allocation cushions the portfolio when equity markets fall.', share: 0.05, tag: 'Hedge' },
  { id: 'fd', category: 'Savings', note: 'Recurring deposit', re: /\bfd\b|\brd\b|deposit/i, title: 'FD / RD', why: 'For goals 1–3 years away (a trip, a gadget, a deposit), an RD keeps the money separate and steady.', share: 0.1, tag: 'Short goals' }
];

export function buildRecs(entries, profile) {
  const t = today();
  const since = iso(addDays(t, -180));
  const sinceIns = iso(addDays(t, -365));
  const avg = monthlyAvg(entries, profile);
  const surplus = Math.max(0, avg.inc - avg.spend);
  const emerTotal = entries
    .filter((x) => !isIncome(x) && x.category === 'Savings' && /emergency|liquid/i.test(x.note || ''))
    .reduce((a, x) => a + x.amount, 0);
  const recurringNotes = (profile?.recurring || []).map((r) => `${r.category}|${r.note}`);
  return RECS.map((r) => {
    const from = r.ins ? sinceIns : since;
    const has =
      entries.some((x) => !isIncome(x) && x.category === r.category && entryDay(x) >= from && r.re.test(x.note || '')) ||
      recurringNotes.some((k) => k.startsWith(`${r.category}|`) && r.re.test(k.split('|')[1]));
    const missing = !has || (r.id === 'emergency' && emerTotal < avg.ess * 6);
    let amt = r.share ? Math.max(500, Math.round((surplus * r.share) / 500) * 500) : 0;
    if (r.id === 'ppf') amt = Math.min(amt, 12500);
    return { ...r, missing, amt };
  });
}

// Section 80C (old tax regime) items logged this financial year
export function section80C(entries) {
  const from = iso(fyStart(today()));
  return entries
    .filter((x) => !isIncome(x) && entryDay(x) >= from)
    .filter((x) =>
      (x.category === 'Savings' && /ppf|elss|tax saver|epf|vpf|sukanya|ssy|provident/i.test(x.note || '')) ||
      (x.category === 'Insurance' && /term|life|lic/i.test(x.note || '')) ||
      /school fee|college fee|tuition fee/i.test(x.note || ''))
    .reduce((a, x) => a + x.amount, 0);
}

export function emergencyFund(entries) {
  return entries
    .filter((x) => !isIncome(x) && x.category === 'Savings' && /emergency|liquid/i.test(x.note || ''))
    .reduce((a, x) => a + x.amount, 0);
}

/* ---------------- Monthly repeats ---------------- */
// Repeating items whose day has come this month and that haven't been added or skipped yet
export function dueRecurring(profile, entries) {
  const t = today();
  const ym = ymOf(t);
  const lastDay = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
  return (profile?.recurring || []).filter((r) => {
    const day = Math.min(r.day, lastDay);
    if (t.getDate() < day) return false;
    if ((r.skip || []).includes(ym)) return false;
    return !entries.some((x) => x.recurId === r.id && entryDay(x).slice(0, 7) === ym);
  });
}

/* ---------------- Quick entry: "450 swiggy dinner", "+92000 salary", "1.2k petrol cash yesterday" ---------------- */
export function parseQuick(text, profile) {
  const raw = String(text || '').trim();
  if (!raw) return null;
  const low = ' ' + raw.toLowerCase() + ' ';
  const m = low.match(/([+-]?)\s*(?:rs\.?|₹|inr)?\s*(\d[\d,]*(?:\.\d+)?)\s*(k|l|lakh|lac)?\b/);
  if (!m) return { err: 'Start with an amount, like 450 swiggy' };
  let amt = parseFloat(m[2].replace(/,/g, ''));
  if (m[3] === 'k') amt *= 1e3;
  if (m[3] && m[3] !== 'k') amt *= 1e5;
  if (!(amt > 0)) return { err: 'The amount has to be more than 0' };

  let rest = (low.slice(0, m.index) + ' ' + low.slice(m.index + m[0].length)).replace(/\s+/g, ' ');
  let date = today();
  if (/\b(yesterday|yday)\b/.test(rest)) {
    date = addDays(date, -1);
    rest = rest.replace(/\b(yesterday|yday)\b/, '');
  }
  let mode = 'UPI';
  PAYMENT_MODES.forEach((md) => {
    const re = new RegExp('\\b' + md.toLowerCase() + '\\b');
    if (re.test(rest)) {
      mode = md;
      rest = rest.replace(re, '');
    }
  });
  rest = rest.replace(/\s+/g, ' ').trim();

  const expenseList = [
    ...DEFAULT_CATEGORIES,
    ...((profile?.customCategories) || []).map((name) => ({ key: name, kw: [name.toLowerCase()] }))
  ];
  const find = (list) => {
    const words = rest.split(' ').filter(Boolean);
    const padded = ' ' + rest + ' ';
    let best = null;
    let bl = 0;
    // 1) multi-word keywords ("home loan", "rent received") anywhere
    list.forEach((c) => [...c.kw, c.key.toLowerCase()].forEach((k) => {
      if (k.includes(' ') && padded.includes(' ' + k + ' ') && k.length > bl) { best = c; bl = k.length; }
    }));
    if (best) return best;
    // 2) the first word that is a known keyword wins ("swiggy dinner" -> Food)
    for (const wd of words) {
      const hit = list.find((c) => c.kw.includes(wd) || c.key.toLowerCase() === wd);
      if (hit) return hit;
    }
    // 3) loose match on longer keywords inside words
    list.forEach((c) => c.kw.forEach((k) => {
      if (k.length > 3 && rest.includes(k) && k.length > bl) { best = c; bl = k.length; }
    }));
    return best;
  };

  let type = m[1] === '+' ? 'income' : 'expense';
  let c = type === 'income' ? find(INCOME_CATEGORIES) : find(expenseList);
  if (type === 'expense') {
    const ic = find(INCOME_CATEGORIES);
    if (ic && /\b(salary|stipend|bonus|incentive|freelance|dividend|refund|cashback|received|reimbursement)\b/.test(rest)) {
      type = 'income';
      c = ic;
    }
  }
  if (type === 'income' && !c) c = INCOME_CATEGORIES.find((x) => x.key === 'Other income');
  const note = rest ? rest.replace(/\b\w/g, (ch) => ch.toUpperCase()) : '';
  return { type, amount: Math.round(amt * 100) / 100, category: c ? c.key : null, date: iso(date), mode, note };
}

export { TIERS };

// Profile copy whose `salary` is THIS month's income, for the existing cards (banner, burn rate, what-if…)
export function withMonthIncome(profile, entries) {
  const now = new Date();
  return { ...profile, salary: monthIncome(profile, entries, now.getFullYear(), now.getMonth()) };
}
