// UI glue only. Every rule lives in src/core/ (pure, property-tested; specified in .kiro/specs/):
//   t9-decoder + input-state + bigram-ranker  -> what the keys mean and which words appear
//   scanner + press-filter                     -> one-switch scanning and the tremor filter
//   metrics                                    -> the effort numbers
import { KEYS, ACTIONS, LAYOUT, PHYSICAL } from './keys.js';
import { displayWords } from './format.js';
import { loadModel } from '../data/load-model.js';
import { BENCH_SENTENCES } from '../data/bench-sentences.js';
import * as input from '../core/input-state.js';
import * as scan from '../core/scanner.js';
import { createPressFilter, acceptPress } from '../core/press-filter.js';
import { benchmark } from '../core/metrics.js';

const $ = (id) => document.getElementById(id);
const { index, model, wordCount } = loadModel();
const SHOWN = 6;

const saved = JSON.parse(localStorage.getItem('nine-lives') ?? '{}');
const settings = { theme: 'lcd', scanMs: 1200, gapMs: 0, scanning: false, phrases: [], ...saved };
const persist = () => localStorage.setItem('nine-lives', JSON.stringify(settings));

let state = input.createInputState();
let scanner = scan.createScanner();
let filter = createPressFilter(settings.gapMs);
let timer = null;
let changed = new Set();
const effort = { presses: 0, ignored: 0 };

const sentenceText = () => displayWords(state.words).join(' ');
const say = (text) => { $('announce').textContent = text; };

function press(key) {
  const now = performance.now();
  const verdict = acceptPress(filter, key, now);
  filter = verdict.filter;
  if (!verdict.accepted) { effort.ignored += 1; flashKey(key, 'ignored'); return render(); }
  flashKey(key, 'pressed');
  if (key === 'speak') return speak();
  if (key === 'copy') return copy();
  effort.presses += 1;
  const before = state.words;
  if (/^[2-9]$/.test(key)) state = input.pushDigit(state, key, index);
  else if (key === '*') state = input.nextCandidate(state, index, model);
  else if (key === '0') state = input.commitWord(state, index, model);
  else if (key === '#') state = input.backspace(state);
  else if (key === '1') state = input.cyclePunctuation(input.commitWord(state, index, model));
  else if (key === 'clear') { state = input.createInputState(); effort.presses = 0; effort.ignored = 0; }
  // Words that context rewrote: show them inverted until the next press and tell screen readers.
  changed = new Set();
  const notes = [];
  state.words.forEach((w, i) => {
    if (before[i] && before[i].digits === w.digits && before[i].word !== w.word) { changed.add(i); notes.push(`${before[i].word} changed to ${w.word}`); }
  });
  if (notes.length) say(notes.join(', '));
  render();
}

function render() {
  const cands = input.currentCandidates(state, index, model);
  const shown = displayWords(state.words);
  const el = $('sentence');
  el.replaceChildren();
  shown.forEach((text, i) => {
    const span = document.createElement('span');
    span.textContent = text;
    if (changed.has(i)) span.className = 'changed';
    el.append(span, ' ');
  });
  if (state.digits) {
    const cur = document.createElement('span');
    cur.className = 'current';
    cur.textContent = cands[state.selected] ?? state.digits;
    el.append(cur);
  }
  const caret = document.createElement('span');
  caret.className = 'caret';
  el.append(caret);

  const from = Math.floor(state.selected / SHOWN) * SHOWN;
  $('candidates').replaceChildren(...cands.slice(from, from + SHOWN).map((w, i) => {
    const li = document.createElement('li');
    li.textContent = w;
    if (from + i === state.selected) li.setAttribute('aria-current', 'true');
    return li;
  }));

  let status = `${wordCount.toLocaleString('en-US')} words ready. One press per letter.`;
  if (state.digits && !cands.length) status = `No word for ${state.digits}. Press # to delete.`;
  else if (state.digits && cands.length > 1) status = `${state.selected + 1} of ${cands.length}. * for the next word, 0 to accept.`;
  else if (changed.size) status = 'Context corrected an earlier word.';
  $('status').textContent = status;

  const chars = sentenceText().length + (state.words.length ? 1 : 0);
  $('st-presses').textContent = effort.presses;
  $('st-chars').textContent = chars;
  $('st-kspc').textContent = chars ? (effort.presses / chars).toFixed(2) : '\u2013';
  $('st-ignored').textContent = effort.ignored;

  const lit = new Set(scan.highlighted(scanner, LAYOUT));
  document.querySelectorAll('.key').forEach((b) => b.classList.toggle('scan', lit.has(b.dataset.key)));
}

function flashKey(key, cls) {
  const b = document.querySelector(`.key[data-key="${CSS.escape(key)}"]`);
  if (!b) return;
  b.classList.add(cls);
  setTimeout(() => b.classList.remove(cls), 160);
}

function speak() {
  const text = sentenceText();
  if (!text || !('speechSynthesis' in window)) return say('Nothing to speak');
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}

async function copy() {
  const text = sentenceText();
  if (!text) return say('Nothing to copy');
  try { await navigator.clipboard.writeText(text); say('Copied'); $('status').textContent = 'Copied to the clipboard.'; }
  catch { $('status').textContent = 'Copy is blocked in this browser.'; }
}

function makeKey({ id, letters, label }) {
  const b = document.createElement('button');
  b.type = 'button';
  b.dataset.key = id;
  b.className = label ? 'key action' : 'key';
  if (label) b.textContent = label;
  else {
    b.setAttribute('aria-label', `${id}, ${letters}`);
    const digit = Object.assign(document.createElement('span'), { className: 'digit', textContent: id });
    const text = Object.assign(document.createElement('span'), { className: 'letters', textContent: letters });
    b.append(digit, text);
  }
  b.addEventListener('click', () => press(id));
  return b;
}

// --- one-switch scanning: the UI owns the clock, src/core/scanner.js owns the rules ---
function setScanning(on) {
  settings.scanning = on;
  clearInterval(timer);
  scanner = on ? scan.startScan(scanner) : scan.stopScan(scanner);
  if (on) timer = setInterval(() => { scanner = scan.tick(scanner, LAYOUT); render(); }, settings.scanMs);
  $('switch').hidden = !on;
  $('opt-scan').checked = on;
  persist();
  render();
}

function switchPressed() {
  const verdict = acceptPress(filter, 'switch', performance.now());
  filter = verdict.filter;
  if (!verdict.accepted) { effort.ignored += 1; return render(); }
  const result = scan.select(scanner, LAYOUT);
  scanner = result.state;
  clearInterval(timer); // give the next highlight a full interval
  timer = setInterval(() => { scanner = scan.tick(scanner, LAYOUT); render(); }, settings.scanMs);
  if (result.pressed) { filter = createPressFilter(settings.gapMs); press(result.pressed); } else render();
}

document.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
  if (e.target instanceof HTMLSelectElement || e.target instanceof HTMLInputElement) return;
  if (settings.scanning && (e.key === ' ' || e.key === 'Enter')) { e.preventDefault(); return switchPressed(); }
  const key = PHYSICAL[e.key] ?? (/^[0-9*#]$/.test(e.key) ? e.key : null);
  if (!key) return;
  if (e.target instanceof HTMLButtonElement && (e.key === ' ' || e.key === 'Enter')) return; // let the focused button click
  e.preventDefault();
  press(key);
});

// --- settings, measuring, phrases ---
function applySettings() {
  document.documentElement.dataset.theme = settings.theme;
  $('opt-theme').value = settings.theme;
  $('opt-scan-ms').value = String(settings.scanMs);
  $('opt-gap-ms').value = String(settings.gapMs);
  filter = createPressFilter(settings.gapMs);
}
$('opt-theme').addEventListener('change', (e) => { settings.theme = e.target.value; persist(); applySettings(); });
$('opt-gap-ms').addEventListener('change', (e) => { settings.gapMs = Number(e.target.value); persist(); applySettings(); });
$('opt-scan-ms').addEventListener('change', (e) => { settings.scanMs = Number(e.target.value); persist(); setScanning(settings.scanning); });
$('opt-scan').addEventListener('change', (e) => setScanning(e.target.checked));
$('switch').addEventListener('click', switchPressed);

$('run-bench').addEventListener('click', () => {
  const r = benchmark(BENCH_SENTENCES, index, model);
  const table = document.createElement('table');
  table.innerHTML = '<thead><tr><th>Method</th><th>Presses</th><th>Per character</th><th>&ldquo;Next&rdquo;</th></tr></thead>';
  const body = table.createTBody();
  for (const row of r.rows) {
    const tr = body.insertRow();
    [row.name, row.presses, row.kspc.toFixed(2), row.nexts ?? '\u2013'].forEach((v) => { tr.insertCell().textContent = v; });
  }
  const note = document.createElement('p');
  note.textContent = `${r.sentences} sentences, ${r.words} words, ${r.chars} characters, measured just now in this browser by typing them through the same code as the keypad.`
    + (r.unknown.length ? ` Not in the dictionary: ${r.unknown.join(', ')}.` : '');
  $('bench').replaceChildren(table, note);
});

function renderPhrases() {
  $('phrases').replaceChildren(...settings.phrases.map((text, i) => {
    const li = document.createElement('li');
    const sayIt = Object.assign(document.createElement('button'), { type: 'button', className: 'plain', textContent: text });
    sayIt.setAttribute('aria-label', `Speak: ${text}`);
    sayIt.addEventListener('click', () => { window.speechSynthesis?.cancel(); window.speechSynthesis?.speak(new SpeechSynthesisUtterance(text)); });
    const del = Object.assign(document.createElement('button'), { type: 'button', className: 'plain', textContent: 'Remove' });
    del.setAttribute('aria-label', `Remove: ${text}`);
    del.addEventListener('click', () => { settings.phrases.splice(i, 1); persist(); renderPhrases(); });
    li.append(sayIt, del);
    return li;
  }));
}
$('save-phrase').addEventListener('click', () => {
  const text = sentenceText();
  if (!text || settings.phrases.includes(text)) return;
  settings.phrases = [text, ...settings.phrases].slice(0, 8);
  persist();
  renderPhrases();
});

$('keypad').replaceChildren(...KEYS.map(makeKey));
$('actions').replaceChildren(...ACTIONS.map(makeKey));
applySettings();
renderPhrases();
setScanning(settings.scanning);
