import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api, auth, setUnauthorizedHandler, MAX_ACCOUNTS } from '../utils/api';
import { currentMonthSummary, ymOf } from './finance';

export function useAppData() {
  const [token, setToken] = useState(() => auth.getToken());
  const [email, setEmail] = useState('');
  const [profile, setProfile] = useState(null);
  // Every entry: expenses AND income
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(!!auth.getToken());
  const [error, setError] = useState('');
  const [deletedExpense, setDeletedExpense] = useState(null);
  // The last entry added from the quick-entry box, so it can be undone
  const [lastAdded, setLastAdded] = useState(null);

  // Accounts saved on this device. Only the one in use has a session token; the others need their PIN.
  const [accounts, setAccountsState] = useState(() => auth.getAccounts());
  // Does the account in use have a switching PIN yet?
  const [hasPin, setHasPin] = useState(true);
  const emailRef = useRef(email);
  emailRef.current = email;

  const setAccounts = useCallback((updater) => {
    setAccountsState((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      auth.setAccounts(next);
      return next;
    });
  }, []);

  const upsertAccount = useCallback(
    (acc) =>
      setAccounts((prev) => {
        const i = prev.findIndex((a) => a.email === acc.email);
        if (i === -1) return [...prev, acc];
        const next = [...prev];
        next[i] = { ...next[i], ...acc };
        return next;
      }),
    [setAccounts]
  );

  // Open a session: clear what's on screen first so data never mixes between accounts
  const openToken = useCallback((next) => {
    auth.setToken(next);
    setProfile(null);
    setEntries([]);
    setEmail('');
    setHasPin(true);
    setLastAdded(null);
    setDeletedExpense(null);
    setError('');
    setLoading(!!next);
    setToken(next);
  }, []);

  const startSession = useCallback(
    (res) => {
      upsertAccount({ email: res.email, switchKey: res.switchKey, hasPin: !!res.hasPin });
      openToken(res.token);
    },
    [upsertAccount, openToken]
  );

  // Switch to another saved account with its 4-digit PIN (checked on the server)
  const switchAccount = useCallback(
    async (mail, pin) => {
      const acc = auth.getAccounts().find((a) => a.email === mail);
      if (!acc?.switchKey) {
        const err = new Error('This account needs its password again.');
        err.needsPassword = true;
        throw err;
      }
      const res = await api.auth.switchTo(acc.switchKey, pin);
      startSession(res);
    },
    [startSession]
  );

  // Close the account in use. It stays saved on this device (PIN to come back) unless `forget` is set.
  const lockAccount = useCallback(
    ({ forget = false } = {}) => {
      const current = emailRef.current;
      if (forget || !current) setAccounts((prev) => prev.filter((a) => a.email !== current));
      openToken(null);
    },
    [setAccounts, openToken]
  );

  // Sign out = forget this account on this device
  const signOut = useCallback(() => lockAccount({ forget: true }), [lockAccount]);

  const signOutAll = useCallback(() => {
    setAccounts([]);
    openToken(null);
  }, [setAccounts, openToken]);

  const forgetAccount = useCallback(
    (mail) => setAccounts((prev) => prev.filter((a) => a.email !== mail)),
    [setAccounts]
  );

  useEffect(() => {
    setUnauthorizedHandler(() => lockAccount());
  }, [lockAccount]);

  const refresh = useCallback(async () => {
    const forToken = auth.getToken();
    if (!forToken) return;
    try {
      const [p, list, me] = await Promise.all([api.profile.get(), api.expenses.list(), api.auth.me()]);
      if (auth.getToken() !== forToken) return; // switched account while loading
      upsertAccount({ email: me.email, switchKey: me.switchKey, hasPin: !!me.hasPin, name: p?.name || '' });
      setHasPin(!!me.hasPin);
      setProfile(p);
      setEntries(list.map((e) => ({ type: 'expense', mode: 'UPI', ...e })));
      setEmail(me.email);
      setError('');
    } catch (err) {
      if (auth.getToken() !== forToken) return;
      setError(err.message || 'Could not load your data.');
    } finally {
      if (auth.getToken() === forToken) setLoading(false);
    }
  }, [upsertAccount]);

  useEffect(() => {
    if (token) {
      setLoading(true);
      refresh();
    }
  }, [token, refresh]);

  // Hide the Undo prompts after a few seconds
  useEffect(() => {
    if (!deletedExpense) return;
    const timer = setTimeout(() => setDeletedExpense(null), 3000);
    return () => clearTimeout(timer);
  }, [deletedExpense]);
  useEffect(() => {
    if (!lastAdded) return;
    const timer = setTimeout(() => setLastAdded(null), 4500);
    return () => clearTimeout(timer);
  }, [lastAdded]);

  const login = useCallback(
    async (mail, password, isNew) => {
      const list = auth.getAccounts();
      const known = list.some((a) => a.email === mail.toLowerCase());
      if (!known && list.length >= MAX_ACCOUNTS) {
        throw new Error(`You can keep up to ${MAX_ACCOUNTS} accounts on one device. Remove one first.`);
      }
      const res = isNew ? await api.auth.register(mail, password) : await api.auth.login(mail, password);
      startSession(res);
    },
    [startSession]
  );

  // Set (or, with the password, change) the switching PIN of the account in use
  const setPin = useCallback(
    async (pin, password) => {
      await api.auth.setPin(pin, password);
      setHasPin(true);
      setAccounts((prev) => prev.map((a) => (a.email === emailRef.current ? { ...a, hasPin: true } : a)));
    },
    [setAccounts]
  );

  const saveProfile = useCallback(async (data) => {
    const updated = await api.profile.update(data);
    setProfile(updated);
    if (updated?.name) {
      setAccounts((prev) => prev.map((a) => (a.email === emailRef.current ? { ...a, name: updated.name } : a)));
    }
    return updated;
  }, [setAccounts]);

  const addCategory = useCallback(async (name) => {
    const updated = await api.profile.addCategory(name);
    setProfile(updated);
    return updated;
  }, []);

  const removeCategory = useCallback(async (name) => {
    const updated = await api.profile.removeCategory(name);
    setProfile(updated);
    return updated;
  }, []);

  const addExpense = useCallback(
    async (data, { undoable = false } = {}) => {
      const created = await api.expenses.create(data);
      if (undoable) setLastAdded(created);
      await refresh();
      return created;
    },
    [refresh]
  );

  const updateExpense = useCallback(
    async (id, data) => {
      const updated = await api.expenses.update(id, data);
      await refresh();
      return updated;
    },
    [refresh]
  );

  const undoAdd = useCallback(async () => {
    if (!lastAdded) return;
    const id = lastAdded._id;
    setLastAdded(null);
    await api.expenses.remove(id);
    await refresh();
  }, [lastAdded, refresh]);

  const deleteExpense = useCallback(
    async (id) => {
      const deleted = entries.find((e) => e._id === id);
      await api.expenses.remove(id);
      setDeletedExpense(deleted);
      await refresh();
      return deleted;
    },
    [entries, refresh]
  );

  const undoDelete = useCallback(async () => {
    if (!deletedExpense) return;
    const { _id, userId, created_at, updated_at, __v, ...expenseData } = deletedExpense;
    await api.expenses.create(expenseData);
    setDeletedExpense(null);
    await refresh();
  }, [deletedExpense, refresh]);

  /* ----- Monthly repeating entries (rent, SIP, salary, bills) ----- */
  const addRecurring = useCallback(
    async (item) => {
      const id = 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
      const recurring = [...(profile?.recurring || []), { ...item, id, skip: [] }];
      await saveProfile({ recurring });
      return id;
    },
    [profile, saveProfile]
  );

  const removeRecurring = useCallback(
    (id) => saveProfile({ recurring: (profile?.recurring || []).filter((r) => r.id !== id) }),
    [profile, saveProfile]
  );

  const skipRecurring = useCallback(
    (id) => {
      const ym = ymOf(new Date());
      return saveProfile({
        recurring: (profile?.recurring || []).map((r) => (r.id === id ? { ...r, skip: [...(r.skip || []), ym] } : r))
      });
    },
    [profile, saveProfile]
  );

  // Existing screens get expense-only data; totals are for THIS month only (they reset every month).
  const expenses = useMemo(() => entries.filter((e) => e.type !== 'income'), [entries]);
  const summary = useMemo(() => currentMonthSummary(entries), [entries]);

  return {
    token,
    email,
    profile,
    entries,
    expenses,
    summary,
    loading,
    error,
    refresh,
    login,
    signOut,
    signOutAll,
    accounts,
    switchAccount,
    lockAccount,
    forgetAccount,
    hasPin,
    setPin,
    saveProfile,
    addCategory,
    removeCategory,
    addExpense,
    updateExpense,
    deleteExpense,
    deletedExpense,
    undoDelete,
    lastAdded,
    undoAdd,
    addRecurring,
    removeRecurring,
    skipRecurring
  };
}
