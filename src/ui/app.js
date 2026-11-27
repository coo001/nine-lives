// UI shell. Decoding comes from src/core/ (specified in .kiro/specs/t9-decoder, implemented by Kiro).
// This file only wires keys to state and renders; sentence state will move to src/core/input-state.js
// once spec tasks 2.x-3.x are done.
import { KEYS, PHYSICAL } from './keys.js';
import { buildIndex, decodeCandidates } from '../core/t9-decoder.js';
import { SEED_WORDS } from '../data/seed-words.js';

const index = buildIndex(SEED_WORDS);
let state = { digits: '', selected: 0, words: [] };

const $ = (id) => document.getElementById(id);
const candidatesFor = (digits) => (digits ? decodeCandidates(digits, index) : []);

function press(key) {
  const { digits, selected, words } = state;
  const cands = candidatesFor(digits);
  if (/^[2-9]$/.test(key)) state = { ...state, digits: digits + key, selected: 0 };
  else if (key === '*' && cands.length) state = { ...state, selected: (selected + 1) % cands.length };
  else if (key === '0' && digits) state = { digits: '', selected: 0, words: [...words, cands[selected] ?? digits] };
  else if (key === '#') state = digits ? { ...state, digits: digits.slice(0, -1), selected: 0 } : { ...state, words: words.slice(0, -1) };
  else if (key === '1' && !digits && words.length) state = { ...state, words: [...words.slice(0, -1), words.at(-1) + '.'] };
  render();
}

function render() {
  const cands = candidatesFor(state.digits);
  const current = state.digits ? (cands[state.selected] ?? state.digits) : '';
  $('sentence').textContent = [...state.words, current].join(' ') + (state.digits ? '' : '_');
  $('candidates').replaceChildren(...cands.slice(0, 6).map((w, i) => {
    const li = document.createElement('li');
    li.textContent = w;
    if (i === state.selected) li.setAttribute('aria-current', 'true');
    return li;
  }));
  $('status').textContent = state.digits && !cands.length ? `No word for ${state.digits}` : `${index.size} key sequences loaded`;
}

function buildKeypad() {
  $('keypad').replaceChildren(...KEYS.map(({ id, letters }) => {
    const b = document.createElement('button');
    b.className = 'key';
    b.type = 'button';
    b.dataset.key = id;
    b.setAttribute('aria-label', `${id} ${letters}`);
    b.innerHTML = `<span class="digit">${id}</span><span class="letters">${letters}</span>`;
    b.addEventListener('click', () => press(id));
    return b;
  }));
}

document.addEventListener('keydown', (e) => {
  const key = PHYSICAL[e.key] ?? (/^[0-9*#]$/.test(e.key) ? e.key : null);
  if (!key || e.metaKey || e.ctrlKey) return;
  if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return; // let focused key click
  e.preventDefault();
  press(key);
});

buildKeypad();
render();
