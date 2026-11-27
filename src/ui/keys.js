// Keypad layout shared by the on-screen pad, the physical-key handler and the switch scanner.
export const KEYS = [
  { id: '1', letters: '. , ? !' }, { id: '2', letters: 'abc' }, { id: '3', letters: 'def' },
  { id: '4', letters: 'ghi' }, { id: '5', letters: 'jkl' }, { id: '6', letters: 'mno' },
  { id: '7', letters: 'pqrs' }, { id: '8', letters: 'tuv' }, { id: '9', letters: 'wxyz' },
  { id: '*', letters: 'next' }, { id: '0', letters: 'space' }, { id: '#', letters: 'delete' },
];

// Physical keys that map onto the pad. Space and Backspace are convenience aliases.
export const PHYSICAL = { ' ': '0', Backspace: '#', Tab: '*', Enter: '0' };
