// Display-only tidy-up: the model is lowercase, people are not.
const I_FORMS = /^i(?=$|')/;
export function displayWords(words) {
  let startOfSentence = true;
  return words.map(({ word, punct = '' }) => {
    let shown = word.replace(I_FORMS, 'I');
    if (startOfSentence) shown = shown.charAt(0).toUpperCase() + shown.slice(1);
    startOfSentence = /[.?!]/.test(punct);
    return shown + punct;
  });
}
