// Holdout set: sixty everyday sentences written on 2026-11-28, after the revise margin (2.0) was fixed, and never used to tune anything.
// Written by hand for this project (not from any corpus), before the first run of scripts/holdout-experiment.mjs.
// Rule set in advance: a sentence may be replaced only if a word is missing from the dictionary; every replacement is listed in docs/holdout.md.
export const HOLDOUT_SENTENCES = [
  'can you call me back', 'i need a glass of water', 'please shut the gate', 'turn the light off', 'the soup is too hot',
  'i want to sit by the window', 'my back hurts today', 'thank you for coming', 'what time is it', 'is the shop open',
  'we can talk after lunch', 'put it on the table', 'i will be back in an hour', 'he left his keys in the car', 'she is in the kitchen',
  'tell him i said hello', 'it is cold in here', 'can i have some tea', 'the bus was late again', 'i lost my phone',
  'let us go for a walk', 'my mother is coming over', 'the dog wants to go out', 'i feel much better now', 'where did you put my book',
  'the doctor called this morning', 'i am tired of waiting', 'read me the letter', 'we ran out of milk', 'the rain has stopped',
  'can you help me stand up', 'i like this song', 'that was a good film', 'close the window please', 'he lives next door',
  'i have a question', 'my hands are cold', 'she will call you later', 'do not forget the bread', 'the room is too dark',
  'i want to go to bed', 'is anyone at the door', 'give me a minute', 'we had fish for dinner', 'the garden looks lovely',
  'my sister has a new job', 'please speak more slowly', 'i cannot find my glasses', 'the train leaves at noon', 'we should leave early',
  'how was your day', 'it is time to eat', 'the baby is asleep', 'i will wait for you', 'he is not well today',
  'turn the music down', 'they sent me a card', 'it was a long night', 'bring me a pen and paper', 'see you on monday',
];
