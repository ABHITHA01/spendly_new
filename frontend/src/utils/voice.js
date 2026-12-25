// Voice entry helpers: the browser's speech recognition + a small Tamil/Tanglish → English word map,
// so "auto ku 50 rupees" or "நேத்து சாப்பாடு 200" can be understood even without Gemini.

const SpeechRecognition =
  typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null;

export const speechSupported = () => !!SpeechRecognition;

// lang: 'en-IN' (English / Tanglish) or 'ta-IN' (Tamil)
export function startListening({ lang = 'en-IN', onPartial, onFinal, onError, onEnd }) {
  if (!SpeechRecognition) {
    onError?.('Voice input works in Chrome or Edge.');
    return null;
  }
  const rec = new SpeechRecognition();
  rec.lang = lang;
  rec.interimResults = true;
  rec.continuous = false;
  rec.maxAlternatives = 1;
  let finalText = '';

  rec.onresult = (e) => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += t;
      else interim += t;
    }
    onPartial?.((finalText + ' ' + interim).trim());
  };
  rec.onerror = (e) => {
    const msg =
      e.error === 'not-allowed' || e.error === 'service-not-allowed'
        ? 'Allow microphone access to use voice.'
        : e.error === 'no-speech'
          ? "Didn't hear anything. Tap the mic and speak."
          : e.error === 'network'
            ? 'Voice needs an internet connection.'
            : e.error === 'aborted'
              ? ''
              : 'Voice input stopped. Try again.';
    if (msg) onError?.(msg);
  };
  rec.onend = () => {
    if (finalText.trim()) onFinal?.(finalText.trim());
    onEnd?.();
  };
  rec.start();
  return rec;
}

/* ---------- Tamil / Tanglish → words the quick-entry parser already knows ---------- */

const TAMIL_DIGITS = { '௦': '0', '௧': '1', '௨': '2', '௩': '3', '௪': '4', '௫': '5', '௬': '6', '௭': '7', '௮': '8', '௯': '9' };

// Small numbers said as words (English, Tanglish, Tamil)
const SMALL = {
  one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90,
  oru: 1, onnu: 1, rendu: 2, irandu: 2, moonu: 3, munu: 3, naalu: 4, nalu: 4, anju: 5, ainthu: 5,
  aaru: 6, ezhu: 7, elu: 7, ettu: 8, onbathu: 9, pathu: 10, irupathu: 20, muppathu: 30, naarpathu: 40,
  aimbathu: 50, ambathu: 50, arubathu: 60, ezhubathu: 70, embathu: 80, thonnooru: 90,
  'ஒரு': 1, 'ஒன்று': 1, 'இரண்டு': 2, 'ரெண்டு': 2, 'மூணு': 3, 'மூன்று': 3, 'நாலு': 4, 'நான்கு': 4,
  'அஞ்சு': 5, 'ஐந்து': 5, 'ஆறு': 6, 'ஏழு': 7, 'எட்டு': 8, 'ஒன்பது': 9, 'பத்து': 10, 'ஐம்பது': 50
};
// Said after a number: "rendu aayiram" = 2000
const MULT = {
  hundred: 100, nooru: 100, 'நூறு': 100, thousand: 1000, aayiram: 1000, ayiram: 1000, 'ஆயிரம்': 1000,
  lakh: 100000, latcham: 100000, 'லட்சம்': 100000
};
// One word that is already a full number
const WHOLE = {
  nooru: 100, irunooru: 200, munnooru: 300, naanooru: 400, ainooru: 500, annooru: 500, arunooru: 600,
  ezhunooru: 700, ennooru: 800, aayiram: 1000, ayiram: 1000,
  'நூறு': 100, 'இருநூறு': 200, 'முந்நூறு': 300, 'நானூறு': 400, 'ஐநூறு': 500, 'அறுநூறு': 600,
  'எழுநூறு': 700, 'எண்ணூறு': 800, 'ஆயிரம்': 1000
};

// Tamil / Tanglish word → English keyword
const WORDS = {
  // food
  saapadu: 'food', sapadu: 'food', saappadu: 'food', saapaadu: 'food', tiffin: 'food', tiffen: 'food',
  biriyani: 'biryani', 'சாப்பாடு': 'food', 'டிபன்': 'food', 'டீ': 'tea', 'காபி': 'coffee', 'பிரியாணி': 'biryani',
  'ஹோட்டல்': 'restaurant', 'ஸ்விக்கி': 'swiggy', 'சொமாட்டோ': 'zomato',
  // grocery
  maligai: 'grocery', malligai: 'grocery', kaaikari: 'vegetables', kaikari: 'vegetables', paal: 'milk',
  muttai: 'eggs', pazham: 'fruits', 'மளிகை': 'grocery', 'காய்கறி': 'vegetables', 'பால்': 'milk',
  'முட்டை': 'eggs', 'பழம்': 'fruits',
  // transport
  'ஆட்டோ': 'auto', 'பஸ்': 'bus', 'பெட்ரோல்': 'petrol', 'டீசல்': 'diesel', 'ட்ரெயின்': 'train', 'ரயில்': 'train',
  'மெட்ரோ': 'metro', 'ஊபர்': 'uber', 'ஓலா': 'ola', 'கேப்': 'cab',
  // rent / bills
  vaadagai: 'rent', vadagai: 'rent', vaadakai: 'rent', 'வாடகை': 'rent', karent: 'power', 'கரண்ட்': 'power',
  // clothes
  thuni: 'clothes', sattai: 'shirt', pudavai: 'saree', cheruppu: 'footwear', 'துணி': 'clothes',
  'சட்டை': 'shirt', 'புடவை': 'saree', 'செருப்பு': 'footwear', 'டிரஸ்': 'dress',
  // health
  maathirai: 'tablets', mathirai: 'tablets', marunthu: 'medicine', maruthu: 'medicine', aaspathiri: 'hospital',
  'மாத்திரை': 'tablets', 'மருந்து': 'medicine', 'ஆஸ்பத்திரி': 'hospital', 'மருத்துவமனை': 'hospital',
  'டாக்டர்': 'doctor',
  // fun
  padam: 'movie', cinema: 'movie', 'படம்': 'movie', 'சினிமா': 'movie', 'கிஃப்ட்': 'gift',
  // savings / income
  semippu: 'savings', 'சேமிப்பு': 'savings', sambalam: 'salary', 'சம்பளம்': 'salary', 'சாலரி': 'salary',
  vanthuchu: 'received', vandhuchu: 'received', vanthathu: 'received', kidaichuchu: 'received',
  kedaichuchu: 'received', 'வந்தது': 'received', 'வந்துச்சு': 'received', 'கிடைச்சுது': 'received',
  // when / how
  nethu: 'yesterday', nethiku: 'yesterday', naethu: 'yesterday', netru: 'yesterday',
  'நேற்று': 'yesterday', 'நேத்து': 'yesterday', 'நேத்திக்கு': 'yesterday',
  kaasu: 'cash', rokkam: 'cash', 'கேஷ்': 'cash', 'ரொக்கம்': 'cash', 'காசு': 'cash',
  gpay: 'upi', phonepe: 'upi', paytm: 'upi', 'ஜிபே': 'upi', 'கார்டு': 'card'
};

// Words that carry no meaning for the entry
const FILLER = new Set([
  'ku', 'kku', 'kum', 'ukku', 'rupees', 'rupee', 'rupaai', 'rupai', 'rooba', 'ruba', 'rs', 'bucks',
  'kuduthen', 'kuduthaen', 'koduthen', 'selavu', 'selavaachu', 'aachu', 'achu', 'panninen', 'pannen',
  'vaanginen', 'vanginen', 'potten', 'spent', 'spend', 'paid', 'pay', 'for', 'on', 'i', 'the', 'a', 'an',
  'of', 'to', 'my', 'by', 'via', 'using', 'with', 'today', 'innaiku', 'indru',
  'ரூபாய்', 'ரூ', 'க்கு', 'கொடுத்தேன்', 'செலவு', 'ஆச்சு', 'வாங்கினேன்', 'பண்ணேன்', 'இன்னைக்கு', 'இன்று'
]);

const mapWord = (w) => {
  if (WORDS[w]) return WORDS[w];
  // "autoku", "saapadukku", "ஆட்டோவுக்கு" → the word without the "ku" ending
  const stem = w.replace(/(ukku|kku|ku|uku)$/, '').replace(/(வுக்கு|க்கு|உக்கு|ுக்கு)$/, '');
  if (stem !== w && stem.length > 1) return WORDS[stem] || stem;
  return w;
};

// "rendu aayiram anju nooru" → 2500, "5 ஆயிரம்" → 5000, "two hundred fifty" → 250.
// Typed amounts like "1.2k" are not plain numbers, so they pass through untouched.
function wordsToNumbers(tokens) {
  const out = [];
  let total = null;
  let current = null;
  const flush = () => {
    if (total !== null || current !== null) out.push(String((total || 0) + (current || 0)));
    total = null;
    current = null;
  };
  tokens.forEach((t) => {
    const n = /^\d+(\.\d+)?$/.test(t) ? parseFloat(t) : SMALL[t];
    if (n !== undefined) {
      // two plain numbers in a row ("2 tea 40" is fine, but "40 50") stay separate
      if (current !== null && /^\d/.test(t) && current % 100 !== 0) flush();
      current = (current || 0) + n;
    } else if (MULT[t] === 100) {
      current = (current === null ? 1 : current) * 100;
    } else if (MULT[t]) {
      total = (total || 0) + (current === null ? 1 : current) * MULT[t];
      current = null;
    } else if (WHOLE[t]) {
      current = (current || 0) + WHOLE[t];
    } else {
      flush();
      out.push(t);
    }
  });
  flush();
  return out;
}

export function normalizeSpoken(text) {
  let s = String(text || '');
  if (!s.trim()) return '';
  s = s.replace(/[௦-௯]/g, (d) => TAMIL_DIGITS[d]);
  const typedPlus = /^\s*\+/.test(s);
  // keep "1.2k", "₹450", "+92000" intact; split everything else into words
  const tokens = s
    .toLowerCase()
    .replace(/₹\s*/g, ' ')
    .replace(/(\d),(\d)/g, '$1$2')
    .replace(/[^\p{L}\p{M}\d.+\s]/gu, ' ')
    .split(/\s+/)
    .filter(Boolean)
    .map((w) => w.replace(/^\+/, ''))
    .filter(Boolean)
    .map(mapWord)
    .filter((w) => !FILLER.has(w));

  const joined = wordsToNumbers(tokens).join(' ').replace(/\s+/g, ' ').trim();
  return (typedPlus ? '+' : '') + joined;
}
