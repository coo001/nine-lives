// Hand-written by the maintainer (not by Kiro): checks the effort accounting used for the README table.
import { describe, it, expect } from 'vitest';
import fc from 'fast-check';
import { buildIndex } from '../../src/core/t9-decoder.js';
import { multitapPresses, producedChars, simulate, tokens } from '../../src/core/metrics.js';

const words = [['good', 50], ['home', 40], ['at', 30], ['a', 20], ['cab', 5]];
const index = buildIndex(words);
const model = { unigrams: new Map(words), bigrams: new Map([['at home', 25]]), total: 145 };

describe('metrics', () => {
  it('counts multi-tap presses: "cab" = 3 + 1 + 2, plus one space', () => {
    expect(multitapPresses('cab')).toBe(7);
  });
  it('counts produced characters as letters plus one space per word', () => {
    expect(producedChars('at home')).toBe(8);
  });
  it('classic T9 needs one "next" for home (good is more frequent); context needs none after "at"', () => {
    expect(simulate('at home', index, null)).toMatchObject({ presses: 9, nexts: 1, wrong: 0 }); // 2+1 + 4+1+1
    expect(simulate('at home', index, model)).toMatchObject({ presses: 8, nexts: 0, wrong: 0 }); // 2+1 + 4+1
  });
  it('reports unknown words instead of throwing', () => {
    expect(simulate('at zzz', index, model).unknown).toEqual(['zzz']);
  });
  it('Property M1: a simulated sentence of dictionary words always ends up exactly as intended', () => {
    fc.assert(fc.property(fc.array(fc.constantFrom(...words.map(([w]) => w)), { minLength: 1, maxLength: 8 }), (ws) => {
      const s = ws.join(' ');
      const r = simulate(s, index, model);
      // every word costs at least its letters + the space
      return r.unknown.length === 0 && r.presses >= producedChars(s) && tokens(s).length === r.words;
    }));
  });
});
