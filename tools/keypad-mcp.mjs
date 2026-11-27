#!/usr/bin/env node
// A tiny MCP server (stdio, no dependencies) that lets the coding agent ASK the real code instead of
// working keypad arithmetic out in its head. It exists because hand-derived expected values in tests were
// wrong in five review rounds (docs/kiro-prompts 003, 005, 006, 010, 011).
// Tools: encode_word, candidates, commit_sequence. Configured for Kiro in .kiro/settings/mcp.json.
import { createInterface } from 'node:readline';
import { encodeWord, buildIndex, decodeCandidates } from '../src/core/t9-decoder.js';
import { createInputState, pushDigit, nextCandidate, commitWord, cyclePunctuation, backspace, currentCandidates, getSentence } from '../src/core/input-state.js';

const toModel = (words = [], bigrams = []) => ({
  unigrams: new Map(words), bigrams: new Map(bigrams),
  total: words.reduce((sum, [, count]) => sum + count, 0),
});
const wordsSchema = { type: 'array', description: 'Dictionary as [word, count] pairs', items: { type: 'array' } };
const TOOLS = [
  { name: 'encode_word', description: 'Digit sequence of a word on the T9 keypad (2 abc, 3 def, 4 ghi, 5 jkl, 6 mno, 7 pqrs, 8 tuv, 9 wxyz).',
    inputSchema: { type: 'object', properties: { word: { type: 'string' } }, required: ['word'] },
    run: ({ word }) => ({ word, digits: encodeWord(word) }) },
  { name: 'candidates', description: 'Candidate words for a digit sequence in a given dictionary, in the order buildIndex returns them.',
    inputSchema: { type: 'object', properties: { digits: { type: 'string' }, words: wordsSchema }, required: ['digits', 'words'] },
    run: ({ digits, words }) => ({ digits, candidates: decodeCandidates(digits, buildIndex(words)) }) },
  { name: 'commit_sequence', description: 'Replay key presses (2-9, * next, 0 space, 1 punctuation, # delete) through input-state with a dictionary and optional bigrams; returns the state after every press.',
    inputSchema: { type: 'object', properties: { keys: { type: 'string' }, words: wordsSchema,
      bigrams: { type: 'array', description: '[["w1 w2", count], ...]', items: { type: 'array' } }, reviseMargin: { type: 'number' } }, required: ['keys', 'words'] },
    run: ({ keys, words, bigrams, reviseMargin }) => {
      const index = buildIndex(words), model = bigrams ? toModel(words, bigrams) : null;
      const options = reviseMargin === undefined ? {} : { reviseMargin };
      let s = createInputState();
      const steps = [...keys].map((k) => {
        if (/[2-9]/.test(k)) s = pushDigit(s, k, index);
        else if (k === '*') s = nextCandidate(s, index, model);
        else if (k === '0') s = commitWord(s, index, model, options);
        else if (k === '1') s = cyclePunctuation(commitWord(s, index, model, options));
        else if (k === '#') s = backspace(s);
        return { key: k, digits: s.digits, selected: s.selected, highlighted: currentCandidates(s, index, model)[s.selected] ?? null,
          sentence: getSentence(s), locked: s.words.map((w) => w.locked) };
      });
      return { steps };
    } },
];

const send = (msg) => process.stdout.write(JSON.stringify({ jsonrpc: '2.0', ...msg }) + '\n');
createInterface({ input: process.stdin }).on('line', (line) => {
  let req;
  try { req = JSON.parse(line); } catch { return; }
  const { id, method, params } = req;
  if (id === undefined) return; // notification
  try {
    if (method === 'initialize') send({ id, result: { protocolVersion: params?.protocolVersion ?? '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'nine-lives-keypad', version: '0.1.0' } } });
    else if (method === 'ping') send({ id, result: {} });
    else if (method === 'tools/list') send({ id, result: { tools: TOOLS.map(({ run, ...t }) => t) } });
    else if (method === 'tools/call') {
      const tool = TOOLS.find((t) => t.name === params?.name);
      if (!tool) return send({ id, error: { code: -32602, message: `unknown tool ${params?.name}` } });
      send({ id, result: { content: [{ type: 'text', text: JSON.stringify(tool.run(params.arguments ?? {})) }] } });
    } else send({ id, error: { code: -32601, message: `method not found: ${method}` } });
  } catch (err) { send({ id, result: { isError: true, content: [{ type: 'text', text: String(err?.message ?? err) }] } }); }
});
