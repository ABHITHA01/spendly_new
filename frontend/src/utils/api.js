// In development, package.json "proxy" forwards /api to the backend on :5000.
// For a separate deployment, set REACT_APP_BACKEND_URL (e.g. https://spendly-api.onrender.com).
const API_ROOT = (process.env.REACT_APP_BACKEND_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'spendly.token';
// Accounts saved on this device: [{ email, name, switchKey, hasPin }].
// Only the account in use has a real session token; the others keep a switch key that needs their PIN.
const ACCOUNTS_KEY = 'spendly.accounts';
export const MAX_ACCOUNTS = 5;

export const auth = {
  getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch {}
  },
  getAccounts() {
    try {
      const list = JSON.parse(localStorage.getItem(ACCOUNTS_KEY) || '[]');
      // (older versions stored full tokens here; those are dropped)
      return Array.isArray(list)
        ? list.filter((a) => a && a.email).map(({ email, name, switchKey, hasPin }) => ({ email, name, switchKey, hasPin }))
        : [];
    } catch {
      return [];
    }
  },
  setAccounts(list) {
    try {
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(list));
    } catch {}
  }
};

// Called when the server says the session is no longer valid.
let onUnauthorized = () => {};
export function setUnauthorizedHandler(fn) {
  onUnauthorized = fn;
}

async function request(path, options = {}) {
  const token = auth.getToken();
  const isForm = options.body instanceof FormData;
  const headers = {
    ...(isForm ? {} : { 'Content-Type': 'application/json' }),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {})
  };

  let res;
  try {
    res = await fetch(`${API_ROOT}${path}`, { ...options, headers });
  } catch (err) {
    throw new Error('Could not reach the server. Is the backend running?');
  }
  if (res.status === 401 && token && !path.startsWith('/api/auth/')) {
    auth.setToken(null);
    onUnauthorized();
  }
  if (!res.ok) {
    let detail = `Request failed (${res.status})`;
    let body = {};
    try {
      body = await res.json();
      if (body.detail) detail = body.detail;
    } catch {}
    const error = new Error(detail);
    error.status = res.status;
    error.needsPassword = !!body.needsPassword;
    throw error;
  }
  return res.json();
}

const json = (method, data) => ({ method, body: JSON.stringify(data) });

export const api = {
  auth: {
    login: (email, password) => request('/api/auth/login', json('POST', { email, password })),
    register: (email, password) => request('/api/auth/register', json('POST', { email, password })),
    me: () => request('/api/auth/me'),
    setPin: (pin, password) => request('/api/auth/pin', json('POST', { pin, password })),
    switchTo: (switchKey, pin) => request('/api/auth/switch', json('POST', { switchKey, pin }))
  },
  profile: {
    get: () => request('/api/profile'),
    update: (data) => request('/api/profile', json('PUT', data)),
    addCategory: (name) => request('/api/profile/categories', json('POST', { name })),
    removeCategory: (name) =>
      request(`/api/profile/categories/${encodeURIComponent(name)}`, { method: 'DELETE' })
  },
  expenses: {
    list: () => request('/api/expenses'),
    summary: (month) => request(`/api/expenses/summary${month ? `?month=${month}` : ''}`),
    create: (data) => request('/api/expenses', json('POST', data)),
    update: (id, data) => request(`/api/expenses/${id}`, json('PUT', data)),
    remove: (id) => request(`/api/expenses/${id}`, { method: 'DELETE' })
  },
  parseVoice: (text, categories, today) =>
    request('/api/parse-voice', json('POST', { text, categories, today })),
  analyzeReceipt: (file, categories) => {
    const form = new FormData();
    form.append('image', file);
    form.append('categories', JSON.stringify(categories || []));
    return request('/api/analyze-expense', { method: 'POST', body: form });
  }
};
