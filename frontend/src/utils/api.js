// In development, package.json "proxy" forwards /api to the backend on :5000.
// For a separate deployment, set REACT_APP_BACKEND_URL (e.g. https://spendly-api.onrender.com).
const API_ROOT = (process.env.REACT_APP_BACKEND_URL || '').replace(/\/$/, '');
const TOKEN_KEY = 'spendly.token';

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
    try {
      const body = await res.json();
      if (body.detail) detail = body.detail;
    } catch {}
    throw new Error(detail);
  }
  return res.json();
}

const json = (method, data) => ({ method, body: JSON.stringify(data) });

export const api = {
  auth: {
    login: (email, password) => request('/api/auth/login', json('POST', { email, password })),
    register: (email, password) => request('/api/auth/register', json('POST', { email, password })),
    me: () => request('/api/auth/me')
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
  analyzeReceipt: (file, categories) => {
    const form = new FormData();
    form.append('image', file);
    form.append('categories', JSON.stringify(categories || []));
    return request('/api/analyze-expense', { method: 'POST', body: form });
  }
};
