import { useCallback, useEffect, useMemo, useState } from 'react';
import { api, auth, setUnauthorizedHandler } from '../utils/api';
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

  const signOut = useCallback(() => {
    auth.setToken(null);
    setToken(null);
    setProfile(null);
    setEntries([]);
    setEmail('');
    setLoading(false);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(signOut);
  }, [signOut]);

  const refresh = useCallback(async () => {
    if (!auth.getToken()) return;
    try {
      const [p, list, me] = await Promise.all([api.profile.get(), api.expenses.list(), api.auth.me()]);
      setProfile(p);
      setEntries(list.map((e) => ({ type: 'expense', mode: 'UPI', ...e })));
      setEmail(me.email);
      setError('');
    } catch (err) {
      setError(err.message || 'Could not load your data.');
    } finally {
      setLoading(false);
    }
  }, []);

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

  const login = useCallback(async (mail, password, isNew) => {
    const res = isNew ? await api.auth.register(mail, password) : await api.auth.login(mail, password);
    auth.setToken(res.token);
    setEmail(res.email);
    setToken(res.token);
  }, []);

  const saveProfile = useCallback(async (data) => {
    const updated = await api.profile.update(data);
    setProfile(updated);
    return updated;
  }, []);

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
