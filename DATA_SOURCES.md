# Data sources

Nine Lives ships no third-party word list. The word and word-pair counts in `src/data/model.js` are counted by
`scripts/build-data.mjs` from twelve books that are in the public domain in the United States (all published before 1929).
The texts come from [Project Gutenberg](https://www.gutenberg.org/). The script removes the Project Gutenberg header and
licence text before counting, the books themselves are not stored in this repository, and only the counts are published.

| Gutenberg id | Title | Author | First published |
|---|---|---|---|
| 1342 | Pride and Prejudice | Jane Austen | 1813 |
| 11 | Alice's Adventures in Wonderland | Lewis Carroll | 1865 |
| 1661 | The Adventures of Sherlock Holmes | Arthur Conan Doyle | 1892 |
| 345 | Dracula | Bram Stoker | 1897 |
| 84 | Frankenstein | Mary Shelley | 1818 |
| 55 | The Wonderful Wizard of Oz | L. Frank Baum | 1900 |
| 16 | Peter Pan | J. M. Barrie | 1911 |
| 45 | Anne of Green Gables | L. M. Montgomery | 1908 |
| 514 | Little Women | Louisa May Alcott | 1868 |
| 64317 | The Great Gatsby | F. Scott Fitzgerald | 1925 |
| 76 | Adventures of Huckleberry Finn | Mark Twain | 1884 |
| 2852 | The Hound of the Baskervilles | Arthur Conan Doyle | 1902 |

Result of the current build: 1,096,861 word tokens read, 12,029 words kept (seen at least 3 times, top 12,000, plus the
modern list below), 52,293 word pairs kept (seen at least 3 times).

## What is not a corpus statistic

- `scripts/modern-words.txt` is a short list we wrote ourselves of everyday words. The 29 of them that the books lack
  ("email", "wifi", "okay", "pizza" and so on) each get a fixed count of 40. That number is a guess, not a measurement,
  and those words have no word-pair counts. Words on the list that the books do contain keep their real counts.
- `src/data/bench-sentences.js` holds twenty sentences we wrote for measuring. They are not from any corpus.

## Known limits

The books are from 1813 to 1925, so the model knows "shall" better than "wifi". Proper names from the books are in the
list. English only.

## Rebuild

```
node scripts/build-data.mjs     # downloads the books into data-src/ (git-ignored) on first run, then counts
node scripts/benchmark.mjs      # prints the measurement table used in the README
```
