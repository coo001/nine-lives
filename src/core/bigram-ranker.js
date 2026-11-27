/**
 * Viterbi-based sentence re-ranking using bigram model.
 * Pure functions; never mutate inputs; always return new objects.
 *
 * @module bigram-ranker
 */

/**
 * Compute log-probability score for a bigram transition using stupid backoff
 * @param {string | null} prev - Previous word (null for sentence start)
 * @param {string} word - Current word
 * @param {Object} model - Bigram model: { unigrams, bigrams, total }
 * @returns {number} Log-probability score
 */
export function pairScore(prev, word, model) {
  if (!model || !model.unigrams || !model.bigrams || !model.total) {
    // Invalid model: return 0 (neutral score)
    return 0;
  }

  if (prev === null) {
    // Sentence start: use unigram probability
    const unigramCount = model.unigrams.get(word) || 1;
    return Math.log(unigramCount / model.total);
  }

  // Check bigram count
  const bigramKey = `${prev} ${word}`;
  const bigramCount = model.bigrams.get(bigramKey);

  if (bigramCount && bigramCount > 0) {
    // Bigram exists
    const prevCount = model.unigrams.get(prev) || 1;
    return Math.log(bigramCount / prevCount);
  }

  // Stupid backoff: 0.4 * P(word)
  const unigramCount = model.unigrams.get(word) || 1;
  return Math.log(0.4 * unigramCount / model.total);
}

/**
 * Compute total score for a path through the lattice
 * @param {string[]} words - Sequence of selected words
 * @param {Object} model - Bigram model
 * @returns {number} Sum of pairScore along the path
 */
export function pathScore(words, model) {
  if (!words || words.length === 0) {
    return 0;
  }

  let score = pairScore(null, words[0], model);
  for (let i = 1; i < words.length; i++) {
    score += pairScore(words[i - 1], words[i], model);
  }
  return score;
}

/**
 * Viterbi algorithm for finding the highest-scoring path through a lattice
 * @param {string[][]} lattice - Candidates per position (locked positions have 1 candidate)
 * @param {Object} model - Bigram model: { unigrams, bigrams, total }
 * @returns {string[]} One word per position, maximizing sum of pairScore
 */
export function viterbiRerank(lattice, model) {
  if (!lattice || lattice.length === 0) {
    return [];
  }

  const n = lattice.length;

  // DP[i][j] = { score: number, prevIdx: number | null }
  // dpTable[i] is indexed by candidate index in lattice[i]
  const dpTable = [];

  // Initialize first position
  dpTable[0] = lattice[0].map((word, idx) => ({
    score: pairScore(null, word, model),
    prevIdx: null
  }));

  // Fill DP table
  for (let i = 1; i < n; i++) {
    dpTable[i] = [];

    for (let j = 0; j < lattice[i].length; j++) {
      const currentWord = lattice[i][j];
      let bestScore = -Infinity;
      let bestPrevIdx = -1;

      // Try all previous candidates
      for (let k = 0; k < lattice[i - 1].length; k++) {
        const prevWord = lattice[i - 1][k];
        const transitionScore = pairScore(prevWord, currentWord, model);
        const totalScore = dpTable[i - 1][k].score + transitionScore;

        if (totalScore > bestScore) {
          bestScore = totalScore;
          bestPrevIdx = k;
        }
      }

      dpTable[i][j] = {
        score: bestScore,
        prevIdx: bestPrevIdx
      };
    }
  }

  // Find the best final state
  let bestFinalIdx = 0;
  let bestFinalScore = dpTable[n - 1][0].score;

  for (let j = 1; j < dpTable[n - 1].length; j++) {
    if (dpTable[n - 1][j].score > bestFinalScore) {
      bestFinalScore = dpTable[n - 1][j].score;
      bestFinalIdx = j;
    }
  }

  // Backtrack to reconstruct the path
  const path = [];
  let currentIdx = bestFinalIdx;

  for (let i = n - 1; i >= 0; i--) {
    path.unshift(lattice[i][currentIdx]);
    if (i > 0) {
      currentIdx = dpTable[i][currentIdx].prevIdx;
    }
  }

  return path;
}
