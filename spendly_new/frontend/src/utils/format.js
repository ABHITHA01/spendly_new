export function formatINR(amount) {
  const n = Number(amount) || 0;
  return `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

// Short form for big numbers, Indian style: ₹12.5k, ₹3.4 L, ₹1.2 Cr
export function compactINR(amount) {
  const n = Number(amount) || 0;
  const a = Math.abs(n);
  const sign = n < 0 ? '-' : '';
  const trim = (x, d) => x.toFixed(d).replace(/\.?0+$/, '');
  if (a >= 1e7) return `${sign}₹${trim(a / 1e7, 2)} Cr`;
  if (a >= 1e5) return `${sign}₹${trim(a / 1e5, 2)} L`;
  if (a >= 1e4) return `${sign}₹${trim(a / 1e3, 1)}k`;
  return `${sign}${formatINR(a)}`;
}

// tier: P = Primary (Essentials), S = Secondary (Lifestyle), T = Tertiary (Avoid)
// kw: words the quick-entry box recognises for this category
export const DEFAULT_CATEGORIES = [
  { key: 'Food', emoji: '🍽️', color: '#f97316', tier: 'S',
    kw: ['food', 'swiggy', 'zomato', 'eatsure', 'restaurant', 'dinner', 'lunch', 'breakfast', 'biryani', 'pizza', 'burger',
      'coffee', 'tea', 'chai', 'cafe', 'starbucks', 'snacks', 'juice', 'canteen', 'mess'] },
  { key: 'Accommodation', emoji: '🏠', color: '#3b82f6', tier: 'P',
    kw: ['rent', 'pg', 'hostel', 'hotel', 'airbnb', 'oyo', 'stay', 'maintenance', 'society', 'home loan'] },
  { key: 'Electricity', emoji: '⚡', color: '#f59e0b', tier: 'P',
    kw: ['electricity', 'eb', 'tneb', 'tangedco', 'bescom', 'power bill', 'current bill', 'power'] },
  { key: 'Clothes', emoji: '👕', color: '#06b6d4', tier: 'S',
    kw: ['clothes', 'shirt', 'dress', 'saree', 'kurta', 'jeans', 'tshirt', 'myntra', 'ajio', 'shoes', 'footwear'] },
  { key: 'Grocery', emoji: '🛒', color: '#84cc16', tier: 'P',
    kw: ['grocery', 'groceries', 'bigbasket', 'blinkit', 'zepto', 'dmart', 'instamart', 'supermarket', 'kirana',
      'vegetables', 'veggies', 'fruits', 'sabzi', 'milk', 'curd', 'eggs'] },
  { key: 'Transport', emoji: '🚌', color: '#ef4444', tier: 'P',
    kw: ['petrol', 'diesel', 'fuel', 'cng', 'uber', 'ola', 'rapido', 'auto', 'cab', 'taxi', 'metro', 'bus', 'train',
      'irctc', 'parking', 'toll', 'fastag', 'flight'] },
  { key: 'Health', emoji: '❤️‍🩹', color: '#f43f5e', tier: 'P',
    kw: ['doctor', 'hospital', 'clinic', 'medicine', 'medicines', 'pharmacy', 'apollo', 'medplus', 'tablets', 'dentist',
      'lab', 'scan', 'blood test', 'gym'] },
  { key: 'Insurance', emoji: '🛡️', color: '#0ea5e9', tier: 'P',
    kw: ['insurance', 'premium', 'lic', 'mediclaim', 'policy', 'term plan', 'health insurance', 'term insurance'] },
  { key: 'Heartspent', emoji: '💜', color: '#a855f7', tier: 'S',
    kw: ['movie', 'movies', 'pvr', 'inox', 'netflix', 'spotify', 'prime', 'hotstar', 'concert', 'gift', 'hobby',
      'book', 'books', 'game', 'games', 'trip', 'travel', 'shopping', 'amazon', 'flipkart'] },
  { key: 'Savings', emoji: '💰', color: '#22c55e', tier: 'P', invest: true,
    kw: ['savings', 'save', 'saved', 'invest', 'sip', 'mutual fund', 'mf', 'ppf', 'elss', 'nps', 'fd', 'rd',
      'stocks', 'shares', 'gold', 'sgb', 'emergency fund', 'zerodha', 'groww'] }
];

export const INCOME_CATEGORIES = [
  { key: 'Salary', emoji: '💼', kw: ['salary', 'payroll', 'stipend'] },
  { key: 'Bonus', emoji: '🎉', kw: ['bonus', 'incentive'] },
  { key: 'Freelance', emoji: '🧑‍💻', kw: ['freelance', 'client', 'project payment', 'consulting'] },
  { key: 'Business', emoji: '🏪', kw: ['business', 'sales'] },
  { key: 'Rental income', emoji: '🏘️', kw: ['rent received', 'tenant'] },
  { key: 'Interest', emoji: '🏦', kw: ['interest received', 'fd interest', 'savings interest', 'interest'] },
  { key: 'Dividends', emoji: '📈', kw: ['dividend', 'dividends'] },
  { key: 'Refunds & cashback', emoji: '↩️', kw: ['refund', 'cashback', 'reimbursement'] },
  { key: 'Gifts received', emoji: '🎁', kw: ['gift received', 'shagun'] },
  { key: 'Other income', emoji: '➕', kw: ['received', 'income'] }
];

export const PAYMENT_MODES = ['UPI', 'Card', 'Cash', 'Net banking'];

export const TIERS = {
  P: { name: 'Primary', short: 'Essentials', desc: "Needs you can't skip", color: 'var(--success)' },
  S: { name: 'Secondary', short: 'Lifestyle', desc: 'Nice to have, trim when needed', color: 'var(--warn)' },
  T: { name: 'Tertiary', short: 'Avoid', desc: 'Leaks to cut down', color: 'var(--danger)' }
};

export function categoryColor(name) {
  const found = DEFAULT_CATEGORIES.find((c) => c.key === name);
  return found ? found.color : '#64748b';
}

export function categoryEmoji(name) {
  const found =
    DEFAULT_CATEGORIES.find((c) => c.key === name) || INCOME_CATEGORIES.find((c) => c.key === name);
  return found ? found.emoji : '🏷️';
}

// Which tier a category is in, honouring the person's own changes from Settings.
export function tierOf(name, profile) {
  const overrides = profile?.tierOverrides || {};
  if (overrides[name]) return overrides[name];
  const found = DEFAULT_CATEGORIES.find((c) => c.key === name);
  return found ? found.tier : 'S';
}

export const isInvestCategory = (name) => name === 'Savings';

export function allExpenseCategories(profile) {
  return [...DEFAULT_CATEGORIES.map((c) => c.key), ...((profile?.customCategories) || [])];
}

export function daysInMonth(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
}

export function daysLeftInMonth(date = new Date()) {
  return daysInMonth(date) - date.getDate() + 1;
}
