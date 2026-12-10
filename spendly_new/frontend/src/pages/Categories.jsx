import React, { useState } from 'react';
import { DEFAULT_CATEGORIES, TIERS, tierOf, allExpenseCategories, categoryEmoji } from '../utils/format';

// Your categories and which tier each one counts as.
export default function Categories({ profile, saveProfile, addCategory, removeCategory }) {
  const [catMsg, setCatMsg] = useState('');
  const [newName, setNewName] = useState('');
  const [error, setError] = useState('');

  const changeTier = async (name, tier) => {
    const overrides = { ...(profile?.tierOverrides || {}), [name]: tier };
    await saveProfile({ tierOverrides: overrides });
    setCatMsg(`${name} moved to ${TIERS[tier].name} (${TIERS[tier].short}).`);
    setTimeout(() => setCatMsg(''), 2500);
  };

  const add = async (e) => {
    e.preventDefault();
    if (!newName.trim()) {
      setError('Give the category a name.');
      return;
    }
    try {
      await addCategory(newName.trim());
      setNewName('');
      setError('');
    } catch (err) {
      setError(err.message || 'Could not add category.');
    }
  };

  return (
    <div>
      <p className="page-title">Categories</p>
      <p className="page-subtitle">Add your own categories and decide which tier each one counts as.</p>

      <div className="section-stack">
        <form className="card" onSubmit={add} style={{ display: 'flex', gap: 8, alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div className="field" style={{ flex: 1, minWidth: 180 }}>
            <label htmlFor="cat-new">New category</label>
            <input id="cat-new" type="text" placeholder="e.g. Impulse buys" value={newName} onChange={(e) => setNewName(e.target.value)} />
          </div>
          <button type="submit" className="btn btn-primary">Add category</button>
          {error && <p className="modal-error" style={{ width: '100%' }}>{error}</p>}
        </form>

        <div className="card">
          <p className="section-title">Categories &amp; tiers</p>
          <p style={{ fontSize: 10.5, color: 'var(--card-muted)', margin: '0 0 8px' }}>
            Every expense rolls up into Primary (Essentials), Secondary (Lifestyle) or Tertiary (Avoid). Savings always counts as
            saving &amp; investing. Mark leaks like impulse buys as Avoid.
          </p>
          {allExpenseCategories(profile)
            .filter((c) => c !== 'Savings')
            .map((c) => {
              const isCustom = !DEFAULT_CATEGORIES.some((d) => d.key === c);
              return (
                <div className="activity-row" key={c}>
                  <span>{categoryEmoji(c)}</span>
                  <span className="activity-cat">{c}</span>
                  <span className="activity-note">{isCustom ? 'Your category' : ''}</span>
                  <select
                    className="sp-select"
                    value={tierOf(c, profile)}
                    onChange={(e) => changeTier(c, e.target.value)}
                    aria-label={`Tier for ${c}`}
                  >
                    {['P', 'S', 'T'].map((k) => (
                      <option key={k} value={k}>
                        {TIERS[k].short}
                      </option>
                    ))}
                  </select>
                  {isCustom && (
                    <button type="button" className="btn-danger" onClick={() => removeCategory(c)} aria-label={`Remove ${c}`}>
                      ✕
                    </button>
                  )}
                </div>
              );
            })}
          {catMsg && <p style={{ fontSize: 10, color: 'var(--success)', margin: '6px 0 0' }}>{catMsg}</p>}
        </div>

      </div>
    </div>
  );
}
