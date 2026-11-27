/**
 * Tests for t9-decoder.js
 * Unit tests for encoding/decoding + property-based tests for correctness properties
 */

import { beforeAll, describe, it, expect } from 'vitest';
import fc from 'fast-check';
import {
  DIGIT_TO_LETTERS,
  LETTER_TO_DIGIT,
  encodeWord,
  buildIndex,
  decodeCandidates,
  decodeCandidatesWithFrequency
} from '../../src/core/t9-decoder.js';

describe('t9-decoder', () => {
  describe('DIGIT_TO_LETTERS and LETTER_TO_DIGIT', () => {
    it('should have consistent bidirectional mapping', () => {
      for (const [digit, letters] of Object.entries(DIGIT_TO_LETTERS)) {
        for (const letter of letters) {
          expect(LETTER_TO_DIGIT[letter]).toBe(digit);
          expect(LETTER_TO_DIGIT[letter.toUpperCase()]).toBe(digit);
        }
      }
    });

    it('should map all lowercase letters a-z to digits', () => {
      const alphabet = 'abcdefghijklmnopqrstuvwxyz'.split('');
      for (const letter of alphabet) {
        expect(LETTER_TO_DIGIT[letter]).toBeDefined();
        expect(DIGIT_TO_LETTERS[LETTER_TO_DIGIT[letter]]).toContain(letter);
      }
    });

    it('should map all uppercase letters A-Z to digits', () => {
      const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
      for (const letter of alphabet) {
        expect(LETTER_TO_DIGIT[letter]).toBeDefined();
      }
    });
  });

  describe('encodeWord()', () => {
    it('should encode "hello" to "43556"', () => {
      expect(encodeWord('hello')).toBe('43556');
    });

    it('should encode "world" to "96753"', () => {
      expect(encodeWord('world')).toBe('96753');
    });

    it('should encode "good" to "4663"', () => {
      expect(encodeWord('good')).toBe('4663');
    });

    it('should be case-insensitive', () => {
      expect(encodeWord('HELLO')).toBe(encodeWord('hello'));
      expect(encodeWord('Hello')).toBe(encodeWord('hello'));
      expect(encodeWord('HeLLo')).toBe(encodeWord('hello'));
    });

    it('should skip spaces', () => {
      expect(encodeWord('a b c')).toBe('222');
    });

    it('should skip punctuation not in T9 set', () => {
      expect(encodeWord('hello-world')).toBe('43556' + '96753');
    });

    it('should skip digits', () => {
      expect(encodeWord('a1b2c')).toBe('222');
    });

    it('should return empty string for empty input', () => {
      expect(encodeWord('')).toBe('');
    });

    it('should return empty string for input with no T9 chars', () => {
      expect(encodeWord('123-456')).toBe('');
    });

    it('should handle non-string input gracefully', () => {
      expect(encodeWord(null)).toBe('');
      expect(encodeWord(undefined)).toBe('');
      expect(encodeWord(123)).toBe('');
    });

    // Property 1: encodeWord is deterministic
    it('Property 1: encodeWord is deterministic', () => {
      fc.assert(
        fc.property(fc.string(), word => {
          const encoded1 = encodeWord(word);
          const encoded2 = encodeWord(word);
          expect(encoded1).toBe(encoded2);
        }),
        { numRuns: 100 }
      );
    });
  });

  describe('buildIndex()', () => {
    it('should create an index from word list with counts', () => {
      const words = [
        ['a', 100],
        ['b', 50],
        ['c', 50],
        ['hello', 200],
        ['world', 150]
      ];
      const index = buildIndex(words);

      expect(index.get('2')).toEqual(['a', 'b', 'c']);
      expect(index.get('43556')).toEqual(['hello']);
      expect(index.get('96753')).toEqual(['world']);
    });

    it('should sort candidates by frequency descending', () => {
      const words = [
        ['good', 50],
        ['home', 100],
        ['gone', 75],
        ['hood', 100]
      ];
      const index = buildIndex(words);

      const candidates = index.get('4663');
      // Both 'home' and 'hood' have count 100, so they're sorted alphabetically
      expect(candidates).toEqual(['home', 'hood', 'gone', 'good']);
    });

    it('should break ties alphabetically', () => {
      const words = [
        ['bat', 50],
        ['cat', 50],
        ['act', 50]
      ];
      const index = buildIndex(words);

      const candidates = index.get('228');
      expect(candidates).toEqual(['act', 'bat', 'cat']);
    });

    it('should skip words with no T9 encoding', () => {
      const words = [
        ['hello', 100],
        ['123', 50],
        ['---', 25],
        ['world', 150]
      ];
      const index = buildIndex(words);

      expect(index.get('43556')).toContain('hello');
      expect(index.get('96753')).toContain('world');
      // '123' and '---' should not create entries
      expect(index.get('123')).toBeUndefined();
      expect(index.get('---')).toBeUndefined();
    });

    it('should return a Map', () => {
      const index = buildIndex([['test', 10]]);
      expect(index instanceof Map).toBe(true);
    });
  });

  describe('decodeCandidates()', () => {
    let testDict;

    beforeAll(() => {
      testDict = buildIndex([
        ['a', 100],
        ['good', 100],
        ['home', 150],
        ['gone', 50],
        ['hood', 100],
        ['hello', 200],
        ['world', 150]
      ]);
    });

    it('should return candidates for valid digit sequence', () => {
      const candidates = decodeCandidates('4663', testDict);
      expect(candidates).toContain('good');
      expect(candidates).toContain('home');
      expect(candidates).toContain('gone');
      expect(candidates).toContain('hood');
    });

    it('should return empty array for non-existent digit sequence', () => {
      expect(decodeCandidates('99999', testDict)).toEqual([]);
    });

    it('should filter out invalid digits', () => {
      // "4@6#63" with invalid chars '@' and '#' filtered → "4663"
      const candidates = decodeCandidates('4@6#63', testDict);
      expect(candidates.length).toBeGreaterThan(0);
      expect(candidates[0]).toBeDefined();
    });

    it('should throw if dictionary is null', () => {
      expect(() => decodeCandidates('43556', null)).toThrow(
        'Dictionary is null or undefined'
      );
    });

    it('should throw if dictionary is undefined', () => {
      expect(() => decodeCandidates('43556', undefined)).toThrow(
        'Dictionary is null or undefined'
      );
    });

    it('should throw if dictionary is not a Map', () => {
      expect(() => decodeCandidates('43556', {})).toThrow(
        'Dictionary is null or undefined'
      );
    });

    // Property 2: If word W encodes to digits D, then W appears in decodeCandidates(D)
    it('Property 2: All encoded words appear in decodeCandidates', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.tuple(fc.string().filter(s => s.length > 0), fc.integer(1, 1000))
          ),
          wordList => {
            const dict = buildIndex(wordList);
            for (const [word] of wordList) {
              const encoded = encodeWord(word);
              if (encoded.length > 0) {
                const candidates = decodeCandidates(encoded, dict);
                expect(candidates).toContain(word);
              }
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    // Property 3: If word W does NOT encode to digits D, then W does not appear
    it('Property 3: Non-matching words do not appear in results', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.tuple(
              fc.stringMatching(/^[a-z]{1,8}$/),
              fc.integer({ min: 1, max: 100 })
            )
          ),
          fc.stringMatching(/^[a-z]{1,8}$/),
          (wordList, testWord) => {
            const dict = buildIndex(wordList);
            const encoded = encodeWord(testWord);
            if (encoded.length > 0) {
              const candidates = decodeCandidates(encoded, dict);
              for (const candidate of candidates) {
                expect(encodeWord(candidate)).toBe(encoded);
              }
            }
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('decodeCandidatesWithFrequency()', () => {
    it('should return candidates sorted by frequency', () => {
      const dict = buildIndex([
        ['good', 50],
        ['home', 100],
        ['gone', 75],
        ['hood', 100]
      ]);

      const candidates = decodeCandidatesWithFrequency('4663', dict);
      expect(candidates).toEqual(['home', 'hood', 'gone', 'good']);
    });

    it('should break ties alphabetically', () => {
      const dict = buildIndex([
        ['bat', 50],
        ['cat', 50],
        ['act', 50]
      ]);

      const candidates = decodeCandidatesWithFrequency('228', dict);
      expect(candidates).toEqual(['act', 'bat', 'cat']);
    });

    it('should return empty array for non-existent sequence', () => {
      const dict = buildIndex([['test', 10]]);
      expect(decodeCandidatesWithFrequency('9999', dict)).toEqual([]);
    });

    // Property 4: If freq(A) > freq(B), then A appears before B
    it('Property 4: Higher frequency words appear first', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.tuple(
              fc.stringMatching(/^[a-z]{1,8}$/),
              fc.integer({ min: 1, max: 1000 })
            ),
            { minLength: 2 }
          ),
          wordList => {
            const dict = buildIndex(wordList);
            for (const [digits, candidates] of dict.entries()) {
              if (candidates.length > 1) {
                for (let i = 0; i < candidates.length - 1; i++) {
                  const word1 = candidates[i];
                  const word2 = candidates[i + 1];
                  const freq1 = wordList.find(w => w[0] === word1)?.[1] || 0;
                  const freq2 = wordList.find(w => w[0] === word2)?.[1] || 0;
                  
                  // word1 should have >= frequency of word2
                  if (freq1 !== freq2) {
                    expect(freq1).toBeGreaterThan(freq2);
                  } else {
                    // If equal, should be alphabetically sorted
                    expect(word1.localeCompare(word2)).toBeLessThanOrEqual(0);
                  }
                }
              }
            }
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('Integration: encodeWord + decodeCandidates', () => {
    it('should encode and decode "hello" correctly', () => {
      const dict = buildIndex([['hello', 100]]);
      const encoded = encodeWord('hello');
      expect(encoded).toBe('43556');
      const decoded = decodeCandidates(encoded, dict);
      expect(decoded).toContain('hello');
    });

    it('should handle multiple words with same digit sequence', () => {
      const dict = buildIndex([
        ['good', 100],
        ['home', 150],
        ['hood', 100]
      ]);
      const encoded = encodeWord('good');
      const candidates = decodeCandidates(encoded, dict);
      expect(candidates.length).toBeGreaterThan(1);
      expect(candidates).toContain('good');
      expect(candidates).toContain('home');
    });

    it('should preserve order across encode/decode cycle', () => {
      const words = [
        ['apple', 1000],
        ['apply', 500],
        ['ample', 200]
      ];
      const dict = buildIndex(words);
      const encoded = encodeWord('apple');
      const candidates = decodeCandidates(encoded, dict);
      // 'apple' is highest frequency, should be first
      expect(candidates[0]).toBe('apple');
    });
  });
});
