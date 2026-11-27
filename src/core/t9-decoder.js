/**
 * T9 Decoder — Pure functions for digit-to-word encoding/decoding
 *
 * T9 uses one keypress per letter (never multi-tap). Each digit maps to 2-4 letters:
 * 2:abc, 3:def, 4:ghi, 5:jkl, 6:mno, 7:pqrs, 8:tuv, 9:wxyz
 *
 * Example: "hello" = 4(h) 3(e) 5(l) 5(l) 6(o) = "43556"
 *
 * @module t9-decoder
 */

/**
 * Map from digit (2-9) to letters on T9 keypad
 * @type {Object<string, string>}
 */
export const DIGIT_TO_LETTERS = {
  '2': 'abc',
  '3': 'def',
  '4': 'ghi',
  '5': 'jkl',
  '6': 'mno',
  '7': 'pqrs',
  '8': 'tuv',
  '9': 'wxyz'
};

/**
 * Map from control key to function (not used in T9 encoding, for reference)
 * @type {Object<string, string>}
 */
export const CONTROL_KEYS = {
  '0': 'space',
  '1': 'punctuation',
  '*': 'next',
  '#': 'backspace'
};

/**
 * Map from letter to digit on T9 keypad (reverse lookup)
 * @type {Object<string, string>}
 */
export const LETTER_TO_DIGIT = (() => {
  const map = {};
  Object.entries(DIGIT_TO_LETTERS).forEach(([digit, letters]) => {
    for (const letter of letters) {
      map[letter] = digit;
      // Add uppercase variant
      map[letter.toUpperCase()] = digit;
    }
  });
  return map;
})();

/**
 * Encode a word to its T9 digit sequence
 * Skips characters not in a-z (spaces, punctuation, digits, etc.)
 *
 * @param {string} word - Input word (any case)
 * @returns {string} Digit sequence (e.g., "43556" for "hello")
 */
export function encodeWord(word) {
  if (typeof word !== 'string') {
    return '';
  }

  return word
    .toLowerCase()
    .split('')
    .filter(char => char in LETTER_TO_DIGIT)
    .map(char => LETTER_TO_DIGIT[char])
    .join('');
}

/**
 * Build a T9 dictionary index from a list of [word, count] pairs
 * Maps digit sequences to word lists, sorted by count (descending) then alphabetically
 *
 * @param {Array<[string, number]>} words - Array of [word, frequency] pairs
 * @returns {Map<string, string[]>} Dictionary mapping digit sequences to sorted word arrays
 */
export function buildIndex(words) {
  const index = new Map();

  for (const [word, count] of words) {
    const digits = encodeWord(word);
    
    // Skip words with no valid T9 encoding (empty after filtering)
    if (digits.length === 0) {
      continue;
    }

    if (!index.has(digits)) {
      index.set(digits, []);
    }

    index.get(digits).push({ word, count });
  }

  // Sort each candidate list by count (desc) then alphabetically
  for (const candidates of index.values()) {
    candidates.sort((a, b) => {
      // Higher count comes first (descending)
      if (b.count !== a.count) {
        return b.count - a.count;
      }
      // Tie-break alphabetically
      return a.word.localeCompare(b.word);
    });
  }

  // Convert to Map<digits, string[]> (just words, not counts)
  const result = new Map();
  for (const [digits, candidates] of index.entries()) {
    result.set(digits, candidates.map(c => c.word));
  }

  return result;
}

/**
 * Decode a digit sequence to candidate words (unranked)
 * Returns all words in the dictionary that match the digit sequence
 * Invalid digits (not 2-9) are filtered out before lookup
 *
 * @param {string} digits - T9 digit sequence (e.g., "43556")
 * @param {Map<string, string[]>} dictionary - Pre-built index from buildIndex()
 * @returns {string[]} Candidate words (order may be arbitrary if dictionary not ranked)
 * @throws {Error} If dictionary is null or undefined
 */
export function decodeCandidates(digits, dictionary) {
  if (!dictionary || !(dictionary instanceof Map)) {
    throw new Error('Dictionary is null or undefined');
  }

  // Filter to keep only valid letter keys (2-9)
  const validDigits = digits
    .split('')
    .filter(d => Object.prototype.hasOwnProperty.call(DIGIT_TO_LETTERS, d))
    .join('');

  return dictionary.get(validDigits) || [];
}

/**
 * Decode a digit sequence to candidates sorted by frequency
 * Words with higher frequency appear first; ties broken alphabetically
 *
 * @param {string} digits - T9 digit sequence
 * @param {Map<string, string[]>} dictionary - Pre-built index from buildIndex()
 * @returns {string[]} Candidate words, sorted by frequency (desc) then alphabetically
 */
export function decodeCandidatesWithFrequency(digits, dictionary) {
  // Since buildIndex already sorts by frequency + alphabetically,
  // decodeCandidates returns the correctly ordered list
  return decodeCandidates(digits, dictionary);
}
