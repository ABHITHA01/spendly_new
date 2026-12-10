# Spendly 💰🧠

A fintech-style expense tracker: log spending by category, watch your monthly salary drain with a liquid progress bar, get a daily safe-spend allowance, and see a "guilt-free" ratio on your passion spending. Every account is private, every month starts fresh, and the app tells you where your money is going and what to do with what's left.

## Tech stack 👩‍💻

- **Frontend:** React (plain CSS, no framework) + Chart.js + canvas-confetti
- **Backend:** Node.js + Express + Mongoose, JWT login (bcrypt-hashed passwords)
- **Database:** MongoDB
- **AI:** Google Gemini for reading receipts

## Pages 🗂️

Each page has its own place in the sidebar and its own address, so refresh and Back keep you where you were.

| Page | What's on it |
|---|---|
| **Login** (`#/login`) | Sign in or create an account |
| 🏠 **Home** (`#/home`) | Salary/balance banner, daily burn rate, due-this-month repeats, quick log, receipt scan, category tiles, recent activity |
| 📊 **Charts** (`#/charts`) | Any month vs the month before, daily spending, last 6 months income vs spending, spending by category, calendar heatmap (only days with entries glow) |
| 💡 **Insights** (`#/insights`) | Smart insights and month-over-month changes |
| 🎯 **Plan & Invest** (`#/plan`) | Savings goal, what-if slider, budget, 80C, emergency fund, investment ideas |
| 🗂️ **Overall View** (`#/overview`) | Period tiles and switcher, tier split, search/filter, every entry, CSV |
| 🏷️ **Categories** (`#/categories`) | Add categories and set each one's tier |
| ⚙️ **Settings** (`#/settings`) | Profile, theme, monthly repeats, sign out |

## Features 🖥️

**Logging**
- Sign up / sign in. Each person only sees their own data.
- 10 category tiles (Food, Accommodation, Electricity, Clothes, Grocery, Transport, Health, Insurance, Heartspent, Savings) + your own categories
- **Type-to-log box:** `450 swiggy dinner`, `+92000 salary`, `1.2k petrol cash yesterday` → amount, category, date and payment mode are worked out for you, with Undo
- Add/edit popup with date (Today / Yesterday / any day), payment mode (UPI, Card, Cash, Net banking), note, **Save & add another**
- **Income entries** (salary, bonus, freelance, refunds…) alongside expenses
- **Edit any entry**, delete with Undo
- **Monthly repeats:** tick "Repeats every month" for rent, SIPs, bills or salary; they show up under **Due this month** with one-tap Add / Skip
- Quick-log preset buttons and 📷 receipt scanning (Gemini picks one of *your* categories)

**Monthly salary that actually works**
- Totals reset every month: the banner, burn rate and tiles only count the current month
- Each month has its own salary. Changing it in Settings applies from that month on, so past months stay correct. Logging a "Salary" income entry for a month overrides it for that month.

**Overview**
- Today / This week / This month / Financial-year-so-far tiles, each compared with the previous period
- Day / Week / Month / Year (FY, April–March) switcher with income, spent, saved & invested, savings rate, average per day, top category, Avoid spend
- Spending split into three tiers: **Essentials**, **Lifestyle**, **Avoid**
- Daily spending chart, income-vs-spending by month, top categories
- Search and filter (income/expense, tier), CSV export with type, tier and payment mode

**Insights**
- This month vs last month, category by category
- Last 6 months: income vs spending
- Smart insights: spending pace vs last month, month-end projection, Avoid spending and what it could grow to if invested, last month's savings rate, the category that jumped most, weekends vs weekdays, eating out vs groceries, spends that look like monthly bills, no-spend days
- **Plan & invest:** editable 50/30/20 budget + Avoid cap, Section 80C meter (old tax regime), emergency-fund meter, monthly surplus, and investment/insurance suggestions (PPF, SIP, ELSS, NPS, gold, FD/RD, health and term cover) sized to your surplus, one tap to start as a monthly repeat

**Settings**
- Name, salary, dark/light mode
- Move any category between Essentials / Lifestyle / Avoid, remove your own categories
- Manage monthly repeats, sign out

Amounts use Indian formatting (₹12.5k, ₹3.4 L, ₹1.2 Cr).

## Folder structure

```
spendly_new/
├── frontend/
│   ├── src/
│   │   ├── components/   Splash, AuthScreen, Onboarding, Sidebar, SummaryBanner, BurnRateCard,
│   │   │                 DueThisMonth, SavingsGoal, QuickLog, QuickEntry, ReceiptScanner,
│   │   │                 CategoryGrid, ExpenseModal, SpendingChart, HeatmapCalendar, WhatIfSlider,
│   │   │                 SmartInsights, RecentActivity, MonthBarChart, MonthComparisonInsights,
│   │   │                 TrendChart, MoneyPlan
│   │   ├── pages/        Home, Charts, Insights, Plan, Overview, Categories, Settings
│   │   ├── utils/        api.js, format.js, finance.js (all the money maths), useAppData.js
│   │   ├── App.js
│   │   └── index.css     theme variables + all styles
│   └── package.json
├── backend/
│   ├── server.js
│   ├── database.js
│   ├── middleware/       auth.js (JWT check)
│   ├── models/           User.js, Profile.js, Expense.js, categories.js
│   ├── routes/           auth.js, profile.js, expenses.js, analyze.js
│   └── package.json
└── README.md
```

## Run it locally

You need Node.js 18+ and MongoDB (local, or a free MongoDB Atlas cluster).

**Backend**
```bash
cd backend
npm install
cp .env.example .env     # then fill in MONGO_URI, JWT_SECRET and GEMINI_API_KEY
npm run dev
```
Runs on `http://localhost:5000`.

**Frontend** (separate terminal)
```bash
cd frontend
npm install
npm start
```
Runs on `http://localhost:3000`. In development, `/api` requests are forwarded to the backend by the `proxy` setting in `frontend/package.json`.

### Environment variables (`backend/.env`)

| Name | What it's for |
|---|---|
| `MONGO_URI` | MongoDB connection string |
| `JWT_SECRET` | Long random string used to sign logins |
| `GEMINI_API_KEY` | Receipt scanning (optional; everything else works without it) |
| `GEMINI_MODEL` | Optional override of the Gemini model |
| `PORT` | Defaults to 5000 |

### Upgrading from the old single-user version

The first account you create takes over everything saved before logins existed (expenses, name, salary, custom categories), so nothing is lost.

## Deploying

Build the frontend (`cd frontend && npm run build`) and start the backend; `server.js` serves `frontend/build` and the API from one place. If you host the frontend separately, set `REACT_APP_BACKEND_URL` to the backend's URL before building.

## Voice entry 🎤
Tap the mic next to the quick-entry box and say an entry in English, Tamil or Tanglish:
"auto ku 50 rupees", "nethu saapadu 200", "நேத்து சாப்பாடு 200", "salary vanthuchu 45000".
Tap **EN / தமிழ்** to switch the listening language. Simple sentences are understood in the browser;
harder ones go to Gemini (`POST /api/parse-voice`, uses the same `GEMINI_API_KEY`). You check the chips, then Save.
Works in Chrome and Edge (desktop and Android) over HTTPS.

**Smart categories:** voice files each entry where it fits by meaning, including your own categories
("lights 800" → *Christmas Accessories* if you have it). If nothing fits, it suggests a general new
category ("kolam powder 40" → ✨ *Pooja Items*), shown as a chip and created only when you tap Save.

## Multiple accounts on one device (with a 4-digit PIN)
Click your name at the bottom of the sidebar → **Add account**. Up to 5 accounts can be saved on one device.
- Every account has its own email + password (bcrypt-hashed) and its own **4-digit PIN** (also bcrypt-hashed).
- Switching to an account always asks for its PIN. The PIN is checked by the server (`POST /api/auth/switch`).
- Accounts you're not using are kept only as a "switch key" that cannot open any data without the PIN.
- 5 wrong PINs lock switching to that account for 15 minutes; signing in with the password unlocks it.
- **Lock Spendly** (sidebar menu) shows a "Who's using Spendly?" screen, so you can hand the device to someone else.
- Forgot the PIN? Use the password. Change the PIN in Settings (needs the password).

## Where data is stored
Everything lives in MongoDB Atlas: `users` (email, password hash, PIN hash), `expenses` (every expense,
income and Savings entry, tagged with its owner), `profiles` (salary history, budget, categories,
repeating entries and the **savings goal**).
