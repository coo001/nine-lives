/**
 * Tests for input-state.js
 * Unit and property-based tests for state management functions
 */

import { describe, it, expect, beforeAll } from 'vitest';
import fc from 'fast-check';
import {
  createInputState,
  currentCandidates,
  pushDigit,
  nextCandidate,
  commitWord,
  cyclePunctuation,
  backspace,
  getSentence,
  DEFAULT_REVISE_MARGIN
} from '../../src/core/input-state.js';
import { buildIndex, encodeWord, decodeCandidates } from '../../src/core/t9-decoder.js';
import { viterbiRerank, pathScore } from '../../src/core/bigram-ranker.js';

describe('input-state', () => {
  let testDict;
  let testModel;

  beforeAll(() => {
    testDict = buildIndex([
      ['a', 100],
      ['b', 50],
      ['c', 50],
      ['at', 200],
      ['good', 50],
      ['home', 100],
      ['gone', 75],
      ['hood', 100],
      ['hello', 200],
      ['help', 150],
      ['held', 50],
      ['world', 150],
      ['word', 100],
      ['work', 75],
      ['wore', 50]
    ]);

    // Simple model for testing re-ranking
    testModel = {
      unigrams: new Map([
        ['at', 200],
        ['good', 50],
        ['home', 100],
        ['gone', 75],
        ['hood', 100],
        ['hello', 200],
        ['help', 150],
        ['held', 50],
        ['world', 150],
        ['word', 100],
        ['work', 75],
        ['wore', 50]
      ]),
      bigrams: new Map([
        ['at home', 50],  // bigram context
        ['at good', 10]
      ]),
      total: 1200
    };
  });

  describe('createInputState()', () => {
    it('should create an empty input state', () => {
      const state = createInputState();
      expect(state.digits).toBe('');
      expect(state.selected).toBe(0);
      expect(state.picked).toBe(false);
      expect(state.words).toEqual([]);
    });

    it('should return a new object each time', () => {
      const state1 = createInputState();
      const state2 = createInputState();
      expect(state1).not.toBe(state2);
    });
  });

  describe('currentCandidates()', () => {
    it('should return empty array when digits is empty', () => {
      const state = createInputState();
      const candidates = currentCandidates(state, testDict);
      expect(candidates).toEqual([]);
    });

    it('should return candidates for valid digit sequence', () => {
      const state = { digits: '4663', selected: 0, picked: false, words: [] };
      const candidates = currentCandidates(state, testDict);
      expect(candidates.length).toBeGreaterThan(0);
      expect(candidates).toContain('good');
      expect(candidates).toContain('home');
    });

    it('should return empty array for non-existent sequence', () => {
      const state = { digits: '99999', selected: 0, picked: false, words: [] };
      const candidates = currentCandidates(state, testDict);
      expect(candidates).toEqual([]);
    });
  });

  describe('pushDigit()', () => {
    it('should add a valid digit to the buffer', () => {
      let state = createInputState();
      state = pushDigit(state, '4', testDict);
      expect(state.digits).toBe('4');
      expect(state.selected).toBe(0);
      expect(state.picked).toBe(false);
    });

    it('should accumulate multiple digits', () => {
      let state = createInputState();
      state = pushDigit(state, '4', testDict);
      state = pushDigit(state, '6', testDict);
      state = pushDigit(state, '6', testDict);
      state = pushDigit(state, '3', testDict);
      expect(state.digits).toBe('4663');
    });

    it('should reset selected to 0 when pushing a digit', () => {
      let state = createInputState();
      state = pushDigit(state, '4', testDict);
      state = pushDigit(state, '6', testDict);
      state = pushDigit(state, '6', testDict);
      state = pushDigit(state, '3', testDict);
      // 4663 has multiple candidates: good, home, gone, hood
      const candidates = currentCandidates(state, testDict);
      expect(candidates.length).toBeGreaterThan(1);
      state = nextCandidate(state, testDict, testModel);
      expect(state.selected).toBeGreaterThan(0);
      state = pushDigit(state, '5', testDict);
      expect(state.selected).toBe(0);
      expect(state.picked).toBe(false);
    });

    it('should ignore invalid digits (0, 1)', () => {
      let state = createInputState();
      const original = state;
      state = pushDigit(state, '0', testDict);
      expect(state.digits).toBe('');
      expect(state).toBe(original); // Returns same state object
    });

    it('should ignore control characters (*, #)', () => {
      let state = createInputState();
      const original = state;
      state = pushDigit(state, '*', testDict);
      expect(state).toBe(original);
    });

    it('should not mutate input state', () => {
      const state = createInputState();
      const result = pushDigit(state, '4', testDict);
      expect(state.digits).toBe('');
      expect(result.digits).toBe('4');
      expect(state !== result).toBe(true);
    });

    it('should reject multi-character strings', () => {
      let state = createInputState();
      const original = state;
      state = pushDigit(state, '23', testDict);
      expect(state).toBe(original);
    });

    it('should validate digit range /^[2-9]$/', () => {
      let state = createInputState();
      let result = pushDigit(state, '1', testDict);
      expect(result).toBe(state);
      result = pushDigit(state, '0', testDict);
      expect(result).toBe(state);
      result = pushDigit(state, '2', testDict);
      expect(result.digits).toBe('2');
      result = pushDigit(state, '9', testDict);
      expect(result.digits).toBe('9');
    });
  });

  describe('nextCandidate()', () => {
    it('should cycle to the next candidate', () => {
      let state = { digits: '4663', selected: 0, picked: false, words: [] };
      const candidates = currentCandidates(state, testDict);
      state = nextCandidate(state, testDict, testModel);
      expect(state.selected).toBe(1);
      expect(state.picked).toBe(true);
    });

    it('should wrap around to the first candidate', () => {
      let state = { digits: '4663', selected: 0, picked: false, words: [] };
      const candidates = currentCandidates(state, testDict);
      const maxIdx = candidates.length - 1;
      state = { ...state, selected: maxIdx };
      state = nextCandidate(state, testDict, testModel);
      expect(state.selected).toBe(0);
      expect(state.picked).toBe(true);
    });

    it('should return same state when no candidates', () => {
      const state = { digits: '99999', selected: 0, picked: false, words: [] };
      const result = nextCandidate(state, testDict, testModel);
      expect(result).toBe(state);
    });

    it('should not mutate input state', () => {
      const state = { digits: '4663', selected: 0, picked: false, words: [] };
      const result = nextCandidate(state, testDict, testModel);
      expect(state.selected).toBe(0);
      expect(state.picked).toBe(false);
      expect(result.selected).toBe(1);
      expect(result.picked).toBe(true);
      expect(state !== result).toBe(true);
    });
  });

  describe('commitWord()', () => {
    it('should commit the selected candidate', () => {
      let state = { digits: '43556', selected: 0, picked: false, words: [] };
      state = commitWord(state, testDict, testModel);
      expect(state.words.length).toBe(1);
      expect(state.words[0].word).toBe('hello');
    });

    it('should mark as locked when picked = true', () => {
      let state = { digits: '4663', selected: 0, picked: false, words: [] };
      // 4663 has multiple candidates: good, home, gone, hood
      const candidates = currentCandidates(state, testDict);
      expect(candidates.length).toBeGreaterThan(1);
      state = nextCandidate(state, testDict, testModel); // picked = true, selected = 1
      state = commitWord(state, testDict, testModel);
      expect(state.words[0].locked).toBe(true);
    });

    it('should mark as unlocked when picked = false', () => {
      let state = { digits: '43556', selected: 0, picked: false, words: [] };
      state = commitWord(state, testDict, testModel);
      expect(state.words[0].locked).toBe(false);
    });

    it('should clear the digit buffer after commit', () => {
      let state = { digits: '43556', selected: 0, picked: false, words: [] };
      state = commitWord(state, testDict, testModel);
      expect(state.digits).toBe('');
      expect(state.picked).toBe(false);
    });

    it('should store the encoded digits in the word', () => {
      let state = { digits: '43556', selected: 0, picked: false, words: [] };
      state = commitWord(state, testDict, testModel);
      expect(state.words[0].digits).toBe('43556');
    });

    it('should start with empty punctuation', () => {
      let state = { digits: '43556', selected: 0, picked: false, words: [] };
      state = commitWord(state, testDict, testModel);
      expect(state.words[0].punct).toBe('');
    });

    it('should be a no-op when digits is empty', () => {
      const state = { digits: '', selected: 0, picked: false, words: [] };
      const result = commitWord(state, testDict, testModel);
      expect(result).toBe(state);
    });

    it('should be a no-op when no candidates', () => {
      const state = { digits: '99999', selected: 0, picked: false, words: [] };
      const result = commitWord(state, testDict, testModel);
      expect(result).toBe(state);
    });

    it('should not mutate input state', () => {
      const state = { digits: '43556', selected: 0, picked: false, words: [] };
      const result = commitWord(state, testDict, testModel);
      expect(state.digits).toBe('43556');
      expect(result.digits).toBe('');
      expect(state !== result).toBe(true);
    });

    it('should re-rank when committing second word (Property 8: first candidate)', () => {
      // Property 8: When selected === 0 and sentence was empty, commitWord appends candidates[0]
      let state = { digits: '4663', selected: 0, picked: false, words: [] };
      state = commitWord(state, testDict, testModel);
      expect(state.words[0].word).toBe('home'); // highest frequency for '4663'
    });

    it('should increase words length by 1', () => {
      let state = { digits: '43556', selected: 0, picked: false, words: [] };
      state = commitWord(state, testDict, testModel);
      expect(state.words.length).toBe(1);
      state = { digits: '96753', selected: 0, picked: false, words: state.words };
      state = commitWord(state, testDict, testModel);
      expect(state.words.length).toBe(2); // Property 9
    });
  });

  describe('cyclePunctuation()', () => {
    it('should cycle from empty to period', () => {
      let state = { digits: '', selected: 0, picked: false, words: [{ digits: '43556', word: 'hello', locked: false, punct: '' }] };
      state = cyclePunctuation(state);
      expect(state.words[0].punct).toBe('.');
    });

    it('should cycle through all punctuation marks', () => {
      let state = { digits: '', selected: 0, picked: false, words: [{ digits: '43556', word: 'hello', locked: false, punct: '' }] };
      state = cyclePunctuation(state);
      expect(state.words[0].punct).toBe('.');
      state = cyclePunctuation(state);
      expect(state.words[0].punct).toBe(',');
      state = cyclePunctuation(state);
      expect(state.words[0].punct).toBe('?');
      state = cyclePunctuation(state);
      expect(state.words[0].punct).toBe('!');
      state = cyclePunctuation(state);
      expect(state.words[0].punct).toBe('');
    });

    it('should be a no-op when digits non-empty', () => {
      const state = { digits: '4', selected: 0, picked: false, words: [{ digits: '43556', word: 'hello', locked: false, punct: '' }] };
      const result = cyclePunctuation(state);
      expect(result).toBe(state);
    });

    it('should be a no-op when words empty', () => {
      const state = { digits: '', selected: 0, picked: false, words: [] };
      const result = cyclePunctuation(state);
      expect(result).toBe(state);
    });

    it('should not mutate input state', () => {
      const state = { digits: '', selected: 0, picked: false, words: [{ digits: '43556', word: 'hello', locked: false, punct: '' }] };
      const result = cyclePunctuation(state);
      expect(state.words[0].punct).toBe('');
      expect(result.words[0].punct).toBe('.');
      expect(state !== result).toBe(true);
    });
  });

  describe('backspace()', () => {
    it('should remove the last digit', () => {
      let state = { digits: '4663', selected: 0, picked: false, words: [] };
      state = backspace(state);
      expect(state.digits).toBe('466');
    });

    it('should reset selected to 0 when removing digit', () => {
      let state = { digits: '4663', selected: 2, picked: true, words: [] };
      state = backspace(state);
      expect(state.selected).toBe(0);
      expect(state.picked).toBe(false);
    });

    it('should clear punctuation before removing word', () => {
      let state = { digits: '', selected: 0, picked: false, words: [{ digits: '43556', word: 'hello', locked: false, punct: '.' }] };
      state = backspace(state);
      expect(state.words[0].punct).toBe('');
      expect(state.words.length).toBe(1);
    });

    it('should remove the last word when digits empty and no punct', () => {
      let state = { digits: '', selected: 0, picked: false, words: [
        { digits: '43556', word: 'hello', locked: false, punct: '' },
        { digits: '96753', word: 'world', locked: false, punct: '' }
      ]};
      state = backspace(state);
      expect(state.words.length).toBe(1);
    });

    it('should be a no-op on empty state', () => {
      const state = createInputState();
      const result = backspace(state);
      expect(result).toBe(state);
    });

    it('should not mutate input state', () => {
      const state = { digits: '4663', selected: 0, picked: false, words: [] };
      const result = backspace(state);
      expect(state.digits).toBe('4663');
      expect(result.digits).toBe('466');
      expect(state !== result).toBe(true);
    });

    // Property 5: backspace(pushDigit(S, d)) === S with selected=0
    it('Property 5: backspace is inverse of pushDigit (within word)', () => {
      fc.assert(
        fc.property(
          fc.stringOf(fc.constantFrom('2', '3', '4', '5', '6', '7', '8', '9'), { maxLength: 5 }),
          digits => {
            let state = { digits, selected: 0, picked: false, words: [] };
            const originalDigits = state.digits;

            // Push a digit
            const digit = '4';
            const afterPush = pushDigit(state, digit, testDict);
            expect(afterPush.digits).toBe(originalDigits + digit);
            expect(afterPush.selected).toBe(0);
            expect(afterPush.picked).toBe(false);

            // Backspace
            const afterBackspace = backspace(afterPush);
            expect(afterBackspace.digits).toBe(originalDigits);
            expect(afterBackspace.selected).toBe(0);
            expect(afterBackspace.picked).toBe(false);
          }
        ),
        { numRuns: 50 }
      );
    });
  });

  describe('getSentence()', () => {
    it('should return empty string for empty state', () => {
      const state = createInputState();
      expect(getSentence(state)).toBe('');
    });

    it('should return single word', () => {
      const state = {
        digits: '',
        selected: 0,
        picked: false,
        words: [{ digits: '43556', word: 'hello', locked: false, punct: '' }]
      };
      expect(getSentence(state)).toBe('hello');
    });

    it('should join multiple words with spaces', () => {
      const state = {
        digits: '',
        selected: 0,
        picked: false,
        words: [
          { digits: '43556', word: 'hello', locked: false, punct: '' },
          { digits: '96753', word: 'world', locked: false, punct: '' }
        ]
      };
      expect(getSentence(state)).toBe('hello world');
    });

    it('should include punctuation after words', () => {
      const state = {
        digits: '',
        selected: 0,
        picked: false,
        words: [
          { digits: '43556', word: 'hello', locked: false, punct: '.' },
          { digits: '96753', word: 'world', locked: false, punct: '!' }
        ]
      };
      expect(getSentence(state)).toBe('hello. world!');
    });

    it('should not include current digits', () => {
      const state = {
        digits: '466',
        selected: 0,
        picked: false,
        words: [{ digits: '43556', word: 'hello', locked: false, punct: '' }]
      };
      expect(getSentence(state)).toBe('hello');
    });
  });

  describe('Integration: Full typing flow', () => {
    it('should handle typing and committing a word', () => {
      let state = createInputState();
      state = pushDigit(state, '4', testDict);
      state = pushDigit(state, '3', testDict);
      state = pushDigit(state, '5', testDict);
      state = pushDigit(state, '5', testDict);
      state = pushDigit(state, '6', testDict);
      expect(state.digits).toBe('43556');

      state = commitWord(state, testDict, testModel);
      expect(state.words.length).toBe(1);
      expect(state.words[0].word).toBe('hello');
      expect(state.digits).toBe('');
      expect(state.picked).toBe(false);
    });

    it('should handle backspace within a word', () => {
      let state = createInputState();
      state = pushDigit(state, '4', testDict);
      state = pushDigit(state, '6', testDict);
      state = pushDigit(state, '6', testDict);
      state = pushDigit(state, '3', testDict);
      expect(state.digits).toBe('4663');

      state = backspace(state);
      expect(state.digits).toBe('466');
    });

    it('should handle cycling candidates', () => {
      let state = { digits: '4663', selected: 0, picked: false, words: [] };
      let candidates = currentCandidates(state, testDict);
      const firstWord = candidates[0];

      state = nextCandidate(state, testDict, testModel);
      state = nextCandidate(state, testDict, testModel);
      const thirdWord = candidates[2];
      expect(state.selected).toBe(2);
      expect(state.picked).toBe(true);

      state = commitWord(state, testDict, testModel);
      expect(state.words[0].word).toBe(thirdWord);
      expect(state.words[0].locked).toBe(true);
    });

    it('should handle multi-word sentence with re-ranking', () => {
      let state = createInputState();
      
      // Type "at" (2 -> 'a')
      state = pushDigit(state, '2', testDict);
      state = commitWord(state, testDict, testModel);
      expect(state.words[0].word).toBe('a');

      // Type "good" encoded as 4663
      state = pushDigit(state, '4', testDict);
      state = pushDigit(state, '6', testDict);
      state = pushDigit(state, '6', testDict);
      state = pushDigit(state, '3', testDict);
      state = commitWord(state, testDict, testModel);
      
      // After commit, should have 2 words
      expect(state.words.length).toBe(2);
    });

    it('should handle punctuation cycling', () => {
      let state = createInputState();
      state = pushDigit(state, '4', testDict);
      state = pushDigit(state, '3', testDict);
      state = pushDigit(state, '5', testDict);
      state = pushDigit(state, '5', testDict);
      state = pushDigit(state, '6', testDict);
      state = commitWord(state, testDict, testModel);

      state = cyclePunctuation(state);
      expect(getSentence(state)).toBe('hello.');

      state = cyclePunctuation(state);
      expect(getSentence(state)).toBe('hello,');
    });

    it('should handle backspace on committed words', () => {
      let state = createInputState();
      state = pushDigit(state, '4', testDict);
      state = pushDigit(state, '3', testDict);
      state = pushDigit(state, '5', testDict);
      state = pushDigit(state, '5', testDict);
      state = pushDigit(state, '6', testDict);
      state = commitWord(state, testDict, testModel);
      expect(state.words.length).toBe(1);

      state = backspace(state);
      expect(state.words.length).toBe(0);
    });
  });

  describe('Property Tests', () => {
    // Property 9: commitWord increases words.length by exactly 1 or is a no-op
    it('Property 9: commitWord increases sentence or is no-op', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.tuple(
              fc.stringMatching(/^[a-z]{1,8}$/),
              fc.integer({ min: 1, max: 100 })
            ),
            { minLength: 1 }
          ),
          wordList => {
            const dict = buildIndex(wordList);
            let state = createInputState();

            // Try to commit in an empty state (should be no-op)
            const emptyCommit = commitWord(state, dict, testModel);
            expect(emptyCommit).toBe(state);

            // Push valid digits and commit
            const digits = '2'; // Try to get 'a'
            state = pushDigit(state, digits, dict);
            if (currentCandidates(state, dict, testModel).length > 0) {
              const beforeLen = state.words.length;
              state = commitWord(state, dict, testModel);
              expect(state.words.length).toBe(beforeLen + 1);
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    // Property 11: locked words never change except via backspace
    it('Property 11: locked words persist through key presses', () => {
      fc.assert(
        fc.property(
          fc.array(fc.constantFrom('2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 1, maxLength: 6 }),
          fc.array(fc.constantFrom('2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 1, maxLength: 6 }),
          (firstDigits, subsequentDigits) => {
            let state = createInputState();

            // Build initial state with a locked word
            for (const d of firstDigits) {
              state = pushDigit(state, d, testDict);
            }
            const candidates = currentCandidates(state, testDict, testModel);
            if (candidates.length <= 1) {
              // Skip if no alternative to lock
              return;
            }

            // Select non-first candidate and commit (locked)
            state = nextCandidate(state, testDict, testModel);
            state = commitWord(state, testDict, testModel);
            expect(state.words.length).toBe(1);
            expect(state.words[0].locked).toBe(true);

            const lockedWord = state.words[0].word;
            const lockedDigits = state.words[0].digits;

            // Apply random key presses without committing
            for (const d of subsequentDigits) {
              state = pushDigit(state, d, testDict);
              state = nextCandidate(state, testDict, testModel);
            }

            // The locked word should never change, and words list should maintain it
            expect(state.words.length).toBe(1);
            expect(state.words[0].word).toBe(lockedWord);
            expect(state.words[0].digits).toBe(lockedDigits);
            expect(state.words[0].locked).toBe(true);
          }
        ),
        { numRuns: 50 }
      );
    });

    // Property 12: encodeWord(w.word) === w.digits for every committed word
    it('Property 12: committed words encode to their stored digits', () => {
      fc.assert(
        fc.property(
          fc.array(
            fc.tuple(
              fc.stringMatching(/^[a-z]{1,8}$/),
              fc.integer({ min: 1, max: 100 })
            ),
            { minLength: 1, maxLength: 20 }
          ),
          wordList => {
            const dict = buildIndex(wordList);
            let state = createInputState();

            // Randomly press digits and commit words
            for (const [word, freq] of wordList.slice(0, 5)) {
              const encoded = encodeWord(word);
              if (encoded) {
                // Push each digit of the encoded word
                for (const digit of encoded) {
                  state = pushDigit(state, digit, dict);
                }
                state = commitWord(state, dict, testModel);
              }
            }

            // Verify that every committed word encodes to its stored digits
            for (const w of state.words) {
              const reencoded = encodeWord(w.word);
              expect(reencoded).toBe(w.digits);
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    // Property 14: currentCandidates is a permutation of decodeCandidates
    it('Property 14: currentCandidates is a permutation of decodeCandidates', () => {
      fc.assert(
        fc.property(
          fc.stringOf(fc.constantFrom('2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 1, maxLength: 5 }),
          digits => {
            const baseCandidates = decodeCandidates(digits, testDict) || [];
            const contextCandidates = currentCandidates({ digits, selected: 0, picked: false, words: [] }, testDict, testModel);

            // Same length
            expect(contextCandidates.length).toBe(baseCandidates.length);

            // Same elements (permutation check)
            const baseSet = new Set(baseCandidates);
            const contextSet = new Set(contextCandidates);
            expect(contextSet.size).toBe(baseSet.size);
            for (const word of contextSet) {
              expect(baseSet.has(word)).toBe(true);
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    // Property 15: a word committed after nextCandidate is locked; without is not
    it('Property 15: picked flag determines locked status', () => {
      fc.assert(
        fc.property(
          fc.stringOf(fc.constantFrom('2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 1, maxLength: 5 }),
          digits => {
            // Case 1: commit without nextCandidate (picked = false)
            let state = { digits, selected: 0, picked: false, words: [] };
            const candidates1 = currentCandidates(state, testDict, testModel);
            if (candidates1.length === 0) return; // Skip if no candidates

            state = commitWord(state, testDict, testModel);
            if (state.words.length > 0) {
              expect(state.words[0].locked).toBe(false);
            }

            // Case 2: commit after nextCandidate (picked = true)
            state = { digits, selected: 0, picked: false, words: [] };
            const candidates2 = currentCandidates(state, testDict, testModel);
            if (candidates2.length === 0) return; // Skip if no candidates
            
            state = nextCandidate(state, testDict, testModel);
            expect(state.picked).toBe(true);
            state = commitWord(state, testDict, testModel);
            if (state.words.length > 0) {
              expect(state.words[0].locked).toBe(true);
            }
          }
        ),
        { numRuns: 50 }
      );
    });

    // Property 16 (new): With reviseMargin = Infinity, no committed word ever changes after it is committed
    it('Property 16: reviseMargin = Infinity prevents all rewrites', () => {
      fc.assert(
        fc.property(
          fc.array(fc.constantFrom('2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 1, maxLength: 5 }),
          fc.array(fc.constantFrom('2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 0, maxLength: 5 }),
          fc.array(fc.constantFrom('2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 0, maxLength: 5 }),
          (firstDigits, secondDigits, thirdDigits) => {
            let state = createInputState();

            // Commit first word
            for (const d of firstDigits) {
              state = pushDigit(state, d, testDict);
            }
            state = commitWord(state, testDict, testModel, { reviseMargin: Infinity });
            if (state.words.length === 0) return; // Skip if commit failed
            
            const firstWord = state.words[0].word;
            const firstDigitsStored = state.words[0].digits;

            // Commit second word (if we have digits)
            if (secondDigits.length > 0) {
              for (const d of secondDigits) {
                state = pushDigit(state, d, testDict);
              }
              state = commitWord(state, testDict, testModel, { reviseMargin: Infinity });
              
              // After second commit, first word must NOT change
              expect(state.words[0].word).toBe(firstWord);
              expect(state.words[0].digits).toBe(firstDigitsStored);
            }

            // Commit third word (if we have digits)
            if (thirdDigits.length > 0) {
              for (const d of thirdDigits) {
                state = pushDigit(state, d, testDict);
              }
              state = commitWord(state, testDict, testModel, { reviseMargin: Infinity });
              
              // After third commit, first and second words must NOT change
              expect(state.words[0].word).toBe(firstWord);
              expect(state.words[0].digits).toBe(firstDigitsStored);
            }
          }
        ),
        { numRuns: 40 }
      );
    });

    // Property 17 (new): If commitWord changed an earlier word, evidence met threshold
    it('Property 17: evidence-based rewriting respects margin', () => {
      fc.assert(
        fc.property(
          fc.array(fc.constantFrom('2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 1, maxLength: 5 }),
          fc.array(fc.constantFrom('2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 1, maxLength: 5 }),
          fc.array(fc.constantFrom('2', '3', '4', '5', '6', '7', '8', '9'), { minLength: 1, maxLength: 5 }),
          fc.integer({ min: 0, max: 5 }),
          (firstDigits, secondDigits, thirdDigits, marginInt) => {
            const reviseMargin = marginInt * 0.5; // margin between 0 and 2.5
            let state = createInputState();

            // Commit first word
            for (const d of firstDigits) {
              state = pushDigit(state, d, testDict);
            }
            state = commitWord(state, testDict, testModel, { reviseMargin });
            if (state.words.length === 0) return;
            
            const firstWordAfterCommit1 = state.words[0].word;

            // Commit second word
            for (const d of secondDigits) {
              state = pushDigit(state, d, testDict);
            }
            state = commitWord(state, testDict, testModel, { reviseMargin });
            if (state.words.length < 2) return;

            // Store words before third commit
            const wordsBefore = state.words.map(w => w.word);

            // Commit third word (this may trigger re-ranking and rewrite earlier words)
            for (const d of thirdDigits) {
              state = pushDigit(state, d, testDict);
            }
            state = commitWord(state, testDict, testModel, { reviseMargin });

            // Check: if the first word changed, the score difference must have met the margin
            if (state.words.length > 0 && state.words[0].word !== firstWordAfterCommit1) {
              // A rewrite happened; verify the evidence met the threshold
              const keepScore = pathScore(wordsBefore.concat(state.words[state.words.length - 1].word), testModel);
              const viterbiScore = pathScore(state.words.map(w => w.word), testModel);
              
              // The improvement should be >= margin (with small tolerance for floating point)
              expect(viterbiScore - keepScore).toBeGreaterThanOrEqual(reviseMargin - 1e-9);
            }
          }
        ),
        { numRuns: 30 }
      );
    });

    // Hand-checked unit test 1: Below-margin scenario (word stays)
    it('Hand-checked: score improvement below margin preserves word', () => {
      // Tiny model: words "a", "b", "good"
      // After committing "a" then "good", Viterbi might suggest "b" instead of "good"
      // but the improvement is below 1.0 (default margin)
      
      const tinyModel = {
        unigrams: new Map([
          ['a', 100],
          ['b', 90],
          ['good', 80]
        ]),
        bigrams: new Map([
          ['a good', 25],  // stronger "a:good" transition
          ['a b', 30]       // only slightly better for "b"
        ]),
        total: 270
      };

      const tinyDict = buildIndex([
        ['a', 100],
        ['b', 90],
        ['good', 80]
      ]);

      let state = createInputState();
      state = pushDigit(state, '2', tinyDict);
      state = commitWord(state, tinyDict, tinyModel);
      
      // keepScore = log(100/270) + log(25/100) ≈ -1.0 + (-1.4) = -2.4
      // viterbiScore (choosing b) = log(100/270) + log(30/100) ≈ -1.0 + (-1.2) = -2.2
      // improvement = -2.2 - (-2.4) = 0.2 < 1.0, so should NOT rewrite
      state = pushDigit(state, '4', tinyDict);
      state = pushDigit(state, '6', tinyDict);
      state = pushDigit(state, '6', tinyDict);
      state = pushDigit(state, '3', tinyDict);
      state = commitWord(state, tinyDict, tinyModel, { reviseMargin: 1.0 });

      // "a" should stay as "a" (not rewritten)
      expect(state.words[0].word).toBe('a');
      expect(state.words[1].word).toBe('good');
    });

    // Hand-checked unit test 2: above the margin an EARLIER word is rewritten.
    // Written by hand by the maintainer: Kiro got this test wrong in prompts 010 and 011 (it treated "book" as a word on keys 2-8).
    it('Hand-checked: score improvement above margin rewrites the first word', () => {
      // Keys: in = 4-6, go = 4-6 (same keys); home = 4-6-6-3, good = 4-6-6-3 (same keys).
      // Counts: the 1000, in 100, go 60, home 90, good 80 -> total 1330. Bigram "go home" 50.
      // Commit 46: sentence start, in (100) beats go (60) -> "in".
      // Commit 4663 after "in": no bigram, back-off 0.4 * count / total -> home (90) beats good (80) -> "home".
      //   keepScore    = ln(100/1330) + ln(0.4 * 90/1330) = -2.588 + -3.609 = -6.197
      //   "go home"    = ln(60/1330)  + ln(50/60)         = -3.099 + -0.182 = -3.281
      //   gain         = 2.916  -> above 2.0 (rewrite), below 3.0 (keep)
      const words = [['the', 1000], ['in', 100], ['go', 60], ['home', 90], ['good', 80]];
      const dict = buildIndex(words);
      const model = { unigrams: new Map(words), bigrams: new Map([['go home', 50]]), total: 1330 };
      const type = (margin) => {
        let s = createInputState();
        for (const d of '46') s = pushDigit(s, d, dict);
        s = commitWord(s, dict, model, { reviseMargin: margin });
        expect(s.words[0].word).toBe('in');
        for (const d of '4663') s = pushDigit(s, d, dict);
        return commitWord(s, dict, model, { reviseMargin: margin });
      };
      expect(type(2.0).words.map((w) => w.word)).toEqual(['go', 'home']);
      expect(type(3.0).words.map((w) => w.word)).toEqual(['in', 'home']);
    });
  });
});
