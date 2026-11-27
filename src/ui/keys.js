// Keypad layout shared by the on-screen pad, the physical-key handler and the switch scanner.
export const KEYS = [
  { id: '1', letters: '. , ? !' }, { id: '2', letters: 'abc' }, { id: '3', letters: 'def' },
  { id: '4', letters: 'ghi' }, { id: '5', letters: 'jkl' }, { id: '6', letters: 'mno' },
  { id: '7', letters: 'pqrs' }, { id: '8', letters: 'tuv' }, { id: '9', letters: 'wxyz' },
  { id: '*', letters: 'next word' }, { id: '0', letters: 'space' }, { id: '#', letters: 'delete' },
];
export const ACTIONS = [{ id: 'speak', label: 'Speak' }, { id: 'copy', label: 'Copy' }, { id: 'clear', label: 'Clear' }];

// Rows the switch scanner walks through (src/core/scanner.js).
export const LAYOUT = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['*', '0', '#'], ['speak', 'copy', 'clear']];

// Physical keys that map onto the pad. Space and Backspace are convenience aliases.
export const PHYSICAL = { ' ': '0', Backspace: '#', Tab: '*', Enter: '0' };
