/**
 * Tremor filter for debouncing repeated key presses.
 * Pure functions; tracks last accepted press time per key to reject tremor spikes.
 *
 * A press of the same key that arrives less than minGapMs after the last accepted press
 * of that key is rejected (tremor double-hit). A different key is always accepted.
 *
 * @module press-filter
 */

/**
 * Create a new press filter with configurable debounce threshold.
 * @param {number} minGapMs - Minimum milliseconds between accepted presses of same key (0 = no filtering)
 * @returns {Object} Filter with { minGapMs, lastAccepted: Map<keyId, timeMs> }
 */
export function createPressFilter(minGapMs) {
  return {
    minGapMs,
    lastAccepted: new Map()
  };
}

/**
 * Check if a key press should be accepted.
 * @param {Object} filter - Current press filter state
 * @param {string} key - Key identifier (e.g., '2', '4663', 'speak')
 * @param {number} timeMs - Press time in milliseconds (from performance.now() or Date.now())
 * @returns {Object} { filter: newFilter, accepted: boolean }
 */
export function acceptPress(filter, key, timeMs) {
  const { minGapMs, lastAccepted } = filter;

  // No filtering when minGapMs is 0
  if (minGapMs === 0) {
    // Even with 0 filtering, update the lastAccepted map for consistency
    const newLastAccepted = new Map(lastAccepted);
    newLastAccepted.set(key, timeMs);
    return {
      filter: {
        minGapMs,
        lastAccepted: newLastAccepted
      },
      accepted: true
    };
  }

  // Check if this is the same key pressed too soon
  const lastTime = lastAccepted.get(key);
  if (lastTime !== undefined && timeMs - lastTime < minGapMs) {
    // Reject this press (tremor spike)
    return {
      filter,
      accepted: false
    };
  }

  // Accept this press and update lastAccepted
  const newLastAccepted = new Map(lastAccepted);
  newLastAccepted.set(key, timeMs);
  return {
    filter: {
      minGapMs,
      lastAccepted: newLastAccepted
    },
    accepted: true
  };
}
