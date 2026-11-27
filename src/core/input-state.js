/**
 * Input state management for T9 sentence composition.
 * Pure functions; never mutate the input state; always return a new object.
 *
 * @module input-state
 */

import { decodeCandidates, encodeWord } from './t9-decoder.js';
import { viterbiRerank, pairScore, pathScore } from './bigram-ranker.js';

/**
 * Input state shape:
 * {
 *   digits: string,                    // digits being typed for current word
 *   selected: number,                  // index of selected candidate (0-based)
 *   picked: boolean,                   // true if user pressed next-candidate for current word
 *   words: Array<{
 *     digits: string,                  // T9 encoding of this word
 *     word: string,                    // the committed word
 *     locked: boolean,                 // true if user explicitly selected it (picked = true at commit)
 *     punct: string                    // trailing punctuation: '', '.', ',', '?', '!'
 *   }>
 * }
 */

/**
 * Default revise margin (natural log units).
 * With this margin, the Viterbi path is adopted only if improvement >= 2.0 nats (~87% probability improvement).
 * Set to Infinity to disable rewriting (conservative mode); 0 for aggressive mode.
 * Measured against 60 experiment sentences: margin 2.0 is the smallest that damages no sentence,
 * while still achieving 47/60 correct with no "next" press needed.
 */
export const DEFAULT_REVISE_MARGIN = 2.0;

/**
 * Create an empty input state
 * @returns {Object} Empty state
 */
export function createInputState() {
  return {
    digits: '',
    selected: 0,
    picked: false,
    words: []
  };
}

/**
 * Get current candidates for the digit buffer, sorted by context
 * @param {Object} state - Current input state
 * @param {Map} index - T9 dictionary (digit sequence → candidates)
 * @param {Object} model - Bigram model for context re-ranking (optional)
 * @returns {string[]} List of candidate words ordered by context, or empty array if digits is empty
 */
export function currentCandidates(state, index, model) {
  if (!state.digits || state.digits.length === 0) {
    return [];
  }
  
  let candidates = decodeCandidates(state.digits, index) || [];
  
  // If no model, return in index order (unchanged)
  if (!model) {
    return candidates;
  }
  
  // Get the last committed word (previousWord)
  const previousWord = state.words.length > 0 ? state.words[state.words.length - 1].word : null;
  
  // Stable sort by descending pairScore
  return candidates.slice().sort((a, b) => {
    const scoreA = pairScore(previousWord, a, model);
    const scoreB = pairScore(previousWord, b, model);
    // Descending order: higher score first
    if (scoreA !== scoreB) {
      return scoreB - scoreA;
    }
    // Tie-breaker: stable (preserve order from candidates)
    return candidates.indexOf(a) - candidates.indexOf(b);
  });
}

/**
 * Add a digit to the input buffer
 * @param {Object} state - Current input state
 * @param {string} digit - Single digit character ('2'-'9')
 * @param {Map} index - T9 dictionary
 * @returns {Object} New state with digit added (or same state if invalid digit)
 */
export function pushDigit(state, digit, index) {
  // Only accept single T9 digits 2-9; ignore control keys, 0, 1, and multi-character strings
  if (typeof digit !== 'string' || digit.length !== 1 || !/^[2-9]$/.test(digit)) {
    return state;
  }

  return {
    digits: state.digits + digit,
    selected: 0,
    picked: false,
    words: state.words
  };
}

/**
 * Rotate to the next candidate word
 * @param {Object} state - Current input state
 * @param {Map} index - T9 dictionary
 * @param {Object} model - Bigram model for context re-ranking (optional)
 * @returns {Object} New state with next candidate selected (or same if no candidates)
 */
export function nextCandidate(state, index, model) {
  const candidates = currentCandidates(state, index, model);
  if (candidates.length === 0) {
    return state;
  }

  return {
    digits: state.digits,
    selected: (state.selected + 1) % candidates.length,
    picked: true,
    words: state.words
  };
}

/**
 * Commit the currently selected word to the sentence
 * @param {Object} state - Current input state
 * @param {Map} index - T9 dictionary
 * @param {Object} model - Bigram model for re-ranking: { unigrams, bigrams, total }
 * @param {Object} options - Options: { reviseMargin } (default: DEFAULT_REVISE_MARGIN)
 * @returns {Object} New state with word committed and potentially re-ranked
 */
export function commitWord(state, index, model, options = {}) {
  const candidates = currentCandidates(state, index, model);

  // No-op if digits is empty or no candidates
  if (state.digits.length === 0 || candidates.length === 0) {
    return state;
  }

  const selectedWord = candidates[state.selected];
  const isLocked = state.picked;

  // Append the new word
  const newWord = {
    digits: state.digits,
    word: selectedWord,
    locked: isLocked,
    punct: ''
  };

  const newWords = [...state.words, newWord];

  // If we have 2+ words, consider re-ranking the sentence
  if (newWords.length >= 2 && model) {
    const reviseMargin = options.reviseMargin !== undefined ? options.reviseMargin : DEFAULT_REVISE_MARGIN;

    // Build lattice for Viterbi
    const lattice = buildLattice(newWords, index);
    const rankedWords = viterbiRerank(lattice, model);

    // Compute scores to decide whether to adopt Viterbi ranking
    const keepScore = pathScore(newWords.map(w => w.word), model);
    const viterbiScore = pathScore(rankedWords, model);

    // Only adopt Viterbi if the improvement meets or exceeds the margin
    if (viterbiScore - keepScore >= reviseMargin) {
      // Replace unlocked words with Viterbi selections; keep locked words
      for (let i = 0; i < newWords.length; i++) {
        if (!newWords[i].locked) {
          newWords[i] = {
            ...newWords[i],
            word: rankedWords[i]
          };
        }
      }
    }
    // Otherwise keep all words exactly as committed (do not rewrite)
  }

  return {
    digits: '',
    selected: 0,
    picked: false,
    words: newWords
  };
}

/**
 * Build a lattice (candidate list per position) for Viterbi re-ranking
 * @param {Array} words - Array of committed word objects
 * @param {Map} index - T9 dictionary
 * @returns {string[][]} Lattice of candidates per position
 */
function buildLattice(words, index) {
  return words.map((w, idx) => {
    if (w.locked) {
      // Locked word: single candidate
      return [w.word];
    }
    // If this is the last position, it is the newly committed word: fix it
    if (idx === words.length - 1) {
      return [w.word];
    }
    // Unlocked word (not the last): get top 8 candidates from its digit encoding
    const candidates = decodeCandidates(w.digits, index) || [];
    return candidates.slice(0, 8);
  });
}

/**
 * Cycle punctuation on the last word
 * @param {Object} state - Current input state
 * @returns {Object} New state with punctuation cycled (or same if invalid context)
 */
export function cyclePunctuation(state) {
  // No-op if digits non-empty or words empty
  if (state.digits.length > 0 || state.words.length === 0) {
    return state;
  }

  const cycleOrder = ['', '.', ',', '?', '!'];
  const lastWord = state.words[state.words.length - 1];
  const currentPunct = lastWord.punct || '';
  const currentIndex = cycleOrder.indexOf(currentPunct);
  const nextIndex = (currentIndex + 1) % cycleOrder.length;

  const newWords = [...state.words];
  newWords[newWords.length - 1] = {
    ...lastWord,
    punct: cycleOrder[nextIndex]
  };

  return {
    digits: state.digits,
    selected: state.selected,
    picked: state.picked,
    words: newWords
  };
}

/**
 * Delete the last character (digit or word)
 * @param {Object} state - Current input state
 * @returns {Object} New state with backspace applied (or same if nothing to delete)
 */
export function backspace(state) {
  // If digits non-empty: remove last digit, reset selected and picked
  if (state.digits.length > 0) {
    return {
      digits: state.digits.slice(0, -1),
      selected: 0,
      picked: false,
      words: state.words
    };
  }

  // If words non-empty: check last word's punctuation
  if (state.words.length > 0) {
    const lastWord = state.words[state.words.length - 1];

    // If last word has punctuation, clear it
    if (lastWord.punct.length > 0) {
      const newWords = [...state.words];
      newWords[newWords.length - 1] = {
        ...lastWord,
        punct: ''
      };

      return {
        digits: state.digits,
        selected: state.selected,
        picked: state.picked,
        words: newWords
      };
    }

    // No punctuation: remove the last word
    return {
      digits: state.digits,
      selected: state.selected,
      picked: state.picked,
      words: state.words.slice(0, -1)
    };
  }

  // Nothing to delete: no-op
  return state;
}

/**
 * Render the full sentence as text
 * @param {Object} state - Current input state
 * @returns {string} Sentence with words joined by spaces and punctuation
 */
export function getSentence(state) {
  if (state.words.length === 0) {
    return '';
  }

  return state.words
    .map(w => w.word + w.punct)
    .join(' ');
}
