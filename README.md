# Nine Lives

T9 predictive text, resurrected as an accessibility keyboard. Write whole sentences with nine big keys.

Built for Kiroween 2026 (Resurrection category). Work in progress.

- Static web app: no backend, no API keys, works offline.
- Core logic in `src/core/` (pure functions, property-tested with fast-check).
- `.kiro/` holds the steering docs and specs that Kiro wrote and follows. `docs/kiro-prompts/` keeps the exact prompts we gave Kiro.

## Run

```
npm install
npm test
npm run serve   # then open http://localhost:4173
```
