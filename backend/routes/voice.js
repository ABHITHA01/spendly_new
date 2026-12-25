const express = require('express');
const { GoogleGenAI } = require('@google/genai');

const router = express.Router();

const DEFAULT_CATEGORIES = [
  'Food', 'Accommodation', 'Electricity', 'Clothes', 'Grocery',
  'Transport', 'Health', 'Insurance', 'Heartspent', 'Savings'
];
const INCOME_CATEGORIES = [
  'Salary', 'Bonus', 'Freelance', 'Business', 'Rental income', 'Interest',
  'Dividends', 'Refunds & cashback', 'Gifts received', 'Other income'
];
const MODES = ['UPI', 'Card', 'Cash', 'Net banking'];

let ai = null;
function getClient() {
  if (!process.env.GEMINI_API_KEY) return null;
  if (!ai) ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  return ai;
}

const cleanList = (list, fallback) =>
  Array.isArray(list) && list.length
    ? list.map((c) => String(c).trim()).filter(Boolean).slice(0, 40)
    : fallback;

const snap = (value, list) =>
  list.find((c) => c.toLowerCase() === String(value || '').trim().toLowerCase()) || null;

// POST /api/parse-voice  { text, today: 'YYYY-MM-DD', categories: [...] }
// Turns a spoken sentence (English, Tamil or Tanglish) into one Spendly entry.
router.post('/', async (req, res) => {
  const text = String(req.body?.text || '').trim().slice(0, 500);
  if (!text) return res.status(400).json({ detail: 'Nothing was heard.' });

  const client = getClient();
  if (!client) {
    return res.status(503).json({ detail: 'Voice understanding is not set up. Add GEMINI_API_KEY to backend/.env.' });
  }

  const categories = cleanList(req.body.categories, DEFAULT_CATEGORIES);
  const today = /^\d{4}-\d{2}-\d{2}$/.test(req.body.today || '')
    ? req.body.today
    : new Date().toISOString().slice(0, 10);

  const prompt = `
You are Spendly's voice entry reader. A user in India spoke ONE money entry.
The sentence may be in English, Tamil script, or Tanglish (Tamil written in English letters),
for example: "auto ku 50 rupees", "நேத்து சாப்பாடு 200", "salary vanthuchu 45000", "spent 1.2k on petrol by cash".

Today is ${today}.

Return ONLY valid JSON, no markdown:
{
  "type": "expense" or "income",
  "amount": number or null,
  "category": string or null,
  "newCategory": string or null,
  "note": short English note (2-4 words) or "",
  "mode": one of ${MODES.join(', ')},
  "date": "YYYY-MM-DD"
}

Rules:
- Tamil number words count: nooru = 100, aayiram / ஆயிரம் = 1000, "rendu aayiram" = 2000, "lakh" = 100000, "1.2k" = 1200.
- Expense categories the user already has: ${categories.join(', ')}
  Match by MEANING, not just by the word: e.g. if the user has "Christmas Accessories",
  then "lights", "star", "xmas tree" go there; if they have "Pet Care", "dog food" goes there.
  Prefer the user's own specific categories over the general ones when the item clearly fits them.
  Hints for the general ones: saapadu/tiffin/hotel meal = Food, maligai/kaaikari/paal = Grocery, auto/bus/petrol = Transport,
  vaadagai = Accommodation, current/EB bill = Electricity, maathirai/marunthu/doctor = Health,
  padam/movie/gift/shopping = Heartspent, SIP/semippu = Savings, thuni/dress = Clothes.
- If an EXPENSE truly fits none of the categories above, set "category": null and "newCategory" to
  a short, GENERAL category name (1-3 words, Title Case) that similar future items would also fit,
  not the item itself. e.g. "kolam powder" -> "Pooja Items", "dog food" -> "Pet Care",
  "printer ink" -> "Stationery". Otherwise "newCategory": null.
- Income categories (pick exactly one): ${INCOME_CATEGORIES.join(', ')}. Sambalam = Salary.
  Words like vanthuchu / kidaichuchu / received / got credited mean income.
- mode: gpay/phonepe/paytm/upi = UPI, card = Card, cash/kaasu/rokkam = Cash. Default UPI.
- date: nethu/நேத்து/yesterday = the day before today; "mudhal naal"/"day before yesterday" = two days before. Default today.
- If no amount was said, amount = null.
`;

  try {
    const response = await client.models.generateContent({
      model: process.env.GEMINI_MODEL || 'gemini-3.6-flash',
      contents: [{ role: 'user', parts: [{ text: prompt + '\nSentence: ' + text }] }]
    });

    const raw = String(response.text || '')
      .trim()
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    const r = JSON.parse(raw);

    const amount = Number(r.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return res.status(422).json({ detail: "Couldn't catch an amount. Try again, e.g. \"auto ku 50\"." });
    }
    const type = r.type === 'income' ? 'income' : 'expense';
    let category = type === 'income'
      ? snap(r.category, INCOME_CATEGORIES) || 'Other income'
      : snap(r.category, categories);
    const date = /^\d{4}-\d{2}-\d{2}$/.test(r.date || '') && r.date <= today ? r.date : today;

    // A new category is only suggested here; the app creates it when the user taps Save
    let newCategory = null;
    if (type === 'expense' && !category && r.newCategory) {
      const name = String(r.newCategory)
        .replace(/[^\p{L}\p{N} &'-]/gu, '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/\b\w/g, (ch) => ch.toUpperCase());
      const clash = snap(name, [...categories, ...INCOME_CATEGORIES]);
      if (clash && !INCOME_CATEGORIES.includes(clash)) category = clash;
      else if (!clash && name.length >= 2 && name.length <= 30) newCategory = name;
    }

    return res.json({
      type,
      amount: Math.round(amount * 100) / 100,
      category,
      newCategory,
      note: String(r.note || '').slice(0, 60),
      mode: snap(r.mode, MODES) || 'UPI',
      date
    });
  } catch (error) {
    console.error('Voice parse error:', error);
    return res.status(500).json({ detail: 'Could not understand that entry.' });
  }
});

module.exports = router;
