import React, { useEffect, useRef, useState } from 'react';
import { formatINR, categoryEmoji, DEFAULT_CATEGORIES } from '../utils/format';
import { parseQuick, dayLabel, toApiDate, iso, today } from '../utils/finance';
import { speechSupported, startListening, normalizeSpoken } from '../utils/voice';
import { api } from '../utils/api';

const LANGS = [
  { code: 'en-IN', label: 'EN', title: 'English / Tanglish' },
  { code: 'ta-IN', label: 'தமிழ்', title: 'Tamil' }
];
const LANG_KEY = 'spendly.voiceLang';

const capitalise = (s) => String(s || '').replace(/\b\w/g, (ch) => ch.toUpperCase());

// Type a line like "450 swiggy dinner", "+92000 salary" or "1.2k petrol cash yesterday" and press Enter.
// Or tap the mic and say it: "auto ku 50 rupees", "நேத்து சாப்பாடு 200", "salary vanthuchu 45000".
export default function QuickEntry({ profile, onSave, onNeedsCategory, onAddCategory }) {
  const [text, setText] = useState('');
  const [saving, setSaving] = useState(false);
  const [listening, setListening] = useState(false);
  const [thinking, setThinking] = useState(false);
  const [voiceMsg, setVoiceMsg] = useState('');
  // What Gemini understood for a spoken sentence; used while the box still shows that sentence
  const [override, setOverride] = useState(null);
  const [lang, setLang] = useState(() => {
    try {
      return localStorage.getItem(LANG_KEY) || 'en-IN';
    } catch {
      return 'en-IN';
    }
  });
  const recRef = useRef(null);
  const canSpeak = speechSupported();

  useEffect(() => () => recRef.current?.abort(), []);

  // Plain typing first; if that finds no category, try again after mapping Tamil/Tanglish words
  const understandLocally = (t) => {
    const plain = parseQuick(t, profile);
    if (plain && !plain.err && plain.category) return plain;
    const mapped = parseQuick(normalizeSpoken(t), profile);
    if (mapped && !mapped.err && (mapped.category || !plain || plain.err)) return mapped;
    return plain;
  };

  const parsed = override && override.text === text ? override.parsed : understandLocally(text);

  const understandSpoken = async (spoken) => {
    setText(spoken);
    setOverride(null);
    const local = understandLocally(spoken);
    const isPlainEnglish = /^[\x20-\x7E]*$/.test(spoken);
    if (local && !local.err && local.category && isPlainEnglish) return; // understood on the phone itself

    setThinking(true);
    try {
      const categories = [
        ...DEFAULT_CATEGORIES.map((c) => c.key),
        ...((profile?.customCategories) || [])
      ];
      const r = await api.parseVoice(spoken, categories, iso(today()));
      setOverride({ text: spoken, parsed: { ...r, note: capitalise(r.note) } });
    } catch (err) {
      // Gemini not reachable: keep what we understood locally, or say what went wrong
      if (!local || local.err) setVoiceMsg(err.message || "Couldn't understand that. Try again.");
    } finally {
      setThinking(false);
    }
  };

  const toggleMic = () => {
    if (listening) {
      recRef.current?.stop();
      return;
    }
    setVoiceMsg('');
    setOverride(null);
    setText('');
    setListening(true);
    recRef.current = startListening({
      lang,
      onPartial: (t) => setText(t),
      onFinal: understandSpoken,
      onError: (msg) => setVoiceMsg(msg),
      onEnd: () => setListening(false)
    });
    if (!recRef.current) setListening(false);
  };

  const switchLang = () => {
    const next = lang === 'en-IN' ? 'ta-IN' : 'en-IN';
    setLang(next);
    try {
      localStorage.setItem(LANG_KEY, next);
    } catch {}
  };

  const save = async () => {
    if (!parsed || parsed.err || saving || thinking) return;
    // Voice suggested a category you don't have yet: create it now, then file the entry in it
    let category = parsed.category;
    if (!category && parsed.newCategory && onAddCategory) {
      setSaving(true);
      try {
        await onAddCategory(parsed.newCategory);
        category = parsed.newCategory;
      } catch (err) {
        setVoiceMsg(err.message || 'Could not create that category.');
        setSaving(false);
        return;
      }
    }
    if (!category) {
      onNeedsCategory(parsed);
      setText('');
      setOverride(null);
      return;
    }
    setSaving(true);
    try {
      await onSave({
        type: parsed.type,
        category,
        amount: parsed.amount,
        note: parsed.note,
        mode: parsed.mode,
        date: toApiDate(parsed.date)
      });
      setText('');
      setOverride(null);
    } finally {
      setSaving(false);
    }
  };

  const currentLang = LANGS.find((l) => l.code === lang) || LANGS[0];

  return (
    <div className="sp-quick">
      <div className="sp-quick-row">
        <input
          className="sp-quick-input"
          placeholder={
            listening ? 'Listening… say "auto ku 50" or "450 swiggy dinner"' : 'Type an entry, e.g. 450 swiggy dinner  or  +92000 salary'
          }
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setVoiceMsg('');
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              save();
            }
          }}
          aria-label="Quick entry"
          autoComplete="off"
        />
        {canSpeak && (
          <>
            <button
              type="button"
              className="sp-lang-btn"
              onClick={switchLang}
              disabled={listening}
              title={`Voice language: ${currentLang.title} (tap to switch)`}
              aria-label={`Voice language ${currentLang.title}. Tap to switch.`}
            >
              {currentLang.label}
            </button>
            <button
              type="button"
              className={`sp-mic-btn ${listening ? 'listening' : ''}`}
              onClick={toggleMic}
              title={listening ? 'Stop listening' : 'Say an entry'}
              aria-label={listening ? 'Stop listening' : 'Add an entry by voice'}
              aria-pressed={listening}
            >
              🎤
            </button>
          </>
        )}
        <button type="button" className="quick-log-btn" onClick={save} disabled={saving || thinking}>
          {saving ? 'Saving…' : 'Save'}
        </button>
      </div>
      <div className="sp-chip-row sp-preview" aria-live="polite">
        {thinking && <span className="sp-muted">Understanding what you said…</span>}
        {!thinking && voiceMsg && <span style={{ color: 'var(--danger)' }}>{voiceMsg}</span>}
        {!thinking && !voiceMsg && !parsed && (
          <span className="sp-muted">
            {listening ? (
              <>Speak now: amount + what it was for. English, Tamil or Tanglish all work.</>
            ) : (
              <>
                Amount + a word or two. Add <b>+</b> for income, <b>yesterday</b> or <b>cash</b> if needed. Press Enter to save
                {canSpeak ? <>, or tap 🎤 and say it.</> : '.'}
              </>
            )}
          </span>
        )}
        {!thinking && !voiceMsg && parsed?.err && !listening && <span style={{ color: 'var(--danger)' }}>{parsed.err}</span>}
        {!thinking && !voiceMsg && parsed && !parsed.err && (
          <>
            <span className="sp-chip">{parsed.type === 'income' ? 'Income' : 'Expense'}</span>
            <span className="sp-chip">{formatINR(parsed.amount)}</span>
            {parsed.category ? (
              <span className="sp-chip">{`${categoryEmoji(parsed.category)} ${parsed.category}`}</span>
            ) : parsed.newCategory ? (
              <span className="sp-chip sp-chip-new" title="This category will be created when you save">
                ✨ New category: {parsed.newCategory}
              </span>
            ) : (
              <span className="sp-chip">Category: you'll pick one</span>
            )}
            <span className="sp-chip">{dayLabel(parsed.date)}</span>
            <span className="sp-chip">{parsed.mode}</span>
            {parsed.note && <span className="sp-muted">“{parsed.note}”</span>}
          </>
        )}
      </div>
    </div>
  );
}
