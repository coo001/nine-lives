# T9 Decoder — Requirements

## User Stories

### Story 1: Decode Digit Sequences to Word Candidates
**As a** user typing on a 9-key pad  
**I want to** press digit sequences and see matching English words  
**So that** I can compose sentences without pressing each letter individually

**EARS Acceptance Criteria:**
- WHEN the user presses key `5` (letters JKL)  
  THEN the system SHALL return all dictionary words that can be spelled with digit `5` only (e.g., "l", "k", "j")
  
- WHEN the user presses sequence `2 6 7 8 9` (AMNOTUV)  
  THEN the system SHALL return all dictionary words matching that digit pattern in order (e.g., "mount", "mourn")
  
- WHEN the user presses an invalid digit (e.g., `1`)  
  THEN the system SHALL return an empty candidate list

- WHEN the dictionary is not loaded  
  THEN the system SHALL raise an error with message "Dictionary not loaded"

---

### Story 2: Rank Candidates by Word Frequency
**As a** user entering text  
**I want to** see the most common matching words first  
**So that** I can select the intended word with fewer key presses

**EARS Acceptance Criteria:**
- WHEN candidates are returned for a digit sequence  
  THEN the system SHALL order them by descending frequency (most common first)
  
- WHEN two words have the same frequency  
  THEN the system SHALL maintain alphabetical order (or stable insertion order)
  
- WHEN no frequency data exists for a word  
  THEN the system SHALL treat it as frequency 0 (least common)

---

### Story 3: Re-Rank Sentence with Bigram Context
**As a** user finishing a sentence (pressing space)  
**I want to** see earlier ambiguous words corrected based on context  
**So that** the full sentence makes sense even if individual words were typed incorrectly

**EARS Acceptance Criteria:**
- WHEN the user presses space after a multi-word sentence  
  THEN the system SHALL apply a Viterbi algorithm to re-rank all word candidates using bigram probabilities
  
- WHEN re-ranking is applied  
  THEN the system SHALL return a new candidate list for each word (the full sentence so far)
  
- WHEN a bigram does not exist in the model  
  THEN the system SHALL fall back to unigram (word frequency) order
  
- WHEN re-ranking is applied  
  THEN the system SHALL NOT change the digit sequence of any word (only re-order candidates)

---

### Story 4: Handle Backspace
**As a** user correcting input  
**I want to** delete the last digit with a dedicated key  
**So that** I can undo a mis-press without retyping the whole word

**EARS Acceptance Criteria:**
- WHEN the user presses backspace (key `#`)  
  THEN the system SHALL remove the last digit from the current word being typed
  
- WHEN the current word is empty and the user presses backspace  
  THEN the system SHALL delete the most recent committed word (the one before the last space)
  
- WHEN the user presses backspace at the start of the sentence  
  THEN the system SHALL do nothing and return an empty input state

- WHEN the user presses backspace after a space (ready to type a new word)  
  THEN the system SHALL undo the most recent space and re-enter the previous word's digit sequence

---

### Story 5: Handle Space (Commit Word) and Context Re-Ranking
**As a** user finishing a word  
**I want to** commit the currently selected candidate and move to the next word  
**So that** I can build sentences progressively

**EARS Acceptance Criteria:**
- WHEN the user presses space (key `0`)  
  THEN the system SHALL:
  1. Commit the first candidate (highest-ranked) for the current digit sequence to the sentence
  2. Clear the current digit buffer
  3. Return an empty candidate list (ready for the next word)
  
- WHEN the user presses space and the current digit sequence has no candidates  
  THEN the system SHALL raise an error "No valid word for digit sequence"
  
- WHEN the user presses space and the sentence so far is > 2 words  
  THEN the system SHALL apply bigram re-ranking and return updated candidates for all words
  
- WHEN a user has explicitly selected a non-first candidate with the "next" key before pressing space  
  THEN that word SHALL be locked (never re-ranked) and the locked flag is set
  
- WHEN a user has committed a word by pressing space without explicitly selecting a candidate  
  THEN that word SHALL be unlocked and may be revised by bigram re-ranking

---

### Story 5a: Revise Only on Clear Evidence
**As a** user with limited control (e.g., one switch)  
**I want to** avoid silent corrections to words I already committed  
**So that** each extra keystroke I make is worth more than the risk of breaking what was correct

**EARS Acceptance Criteria:**
- WHEN re-ranking would change one or more earlier committed (unlocked) words  
  THEN the system SHALL compare the score of the sentence keeping every earlier word exactly as it was with the score of the Viterbi path
  
- THEN the system SHALL adopt the Viterbi path only if `pathScore(viterbiPath) - pathScore(keepScore) >= reviseMargin`
  
- THEN the system SHALL use a configurable `reviseMargin` (default: 2.0 natural log units, chosen by measurement; see design.md)
  
- THEN with `reviseMargin = Infinity`, earlier words are never rewritten (conservative mode)
  
- THEN with `reviseMargin = 0`, re-ranking behaves as before (aggressive mode)
  
- WHEN the new word is what was highlighted, locked words never change, and digits never change  
  THEN those constraints remain in effect regardless of the margin

---

### Story 6: Advance to Next Candidate
**As a** user who typed a digit sequence with multiple candidates  
**I want to** cycle through candidates with a dedicated key  
**So that** I can select a less-common word without committing

**EARS Acceptance Criteria:**
- WHEN the user presses the "next" key (key `*`)  
  THEN the system SHALL rotate the candidate list and return the next candidate as the selection
  
- WHEN the user presses "next" and the last candidate is selected  
  THEN the system SHALL wrap around to the first candidate
  
- WHEN there is only one candidate  
  THEN pressing "next" SHALL do nothing (or no-op silently)

---

## Data Input/Output
- **Input**: Digit sequences as strings (e.g., `"24352"`)
- **Output**: Object with:
  - `candidates: [string, ...]` — ordered list of matching words
  - `selectedIndex: number` — currently selected candidate (0-based)
  - `sentence: [string, ...]` — committed words so far
  - `currentDigits: string` — digits being typed for the current word

- **Dictionary Format**: JSON object mapping digit sequences to words
  ```json
  {
    "2": ["a", "b", "c"],
    "24": ["ai", "ah"],
    "242": ["aha", "aka"],
    ...
  }
  ```

- **Bigram Format**: JSON object mapping (word1, word2) pairs to log-probability
  ```json
  {
    "the:quick": -2.3,
    "quick:brown": -1.8,
    ...
  }
  ```

