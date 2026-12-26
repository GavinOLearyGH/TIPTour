# TIPTour — The Tour Career

**V0.1A — Engine Preservation** · The Irish Par · TIPGames — Play the Game

Entertainment first. Learning through play. Better golf as an outcome.

TIPTour is a new, independent career-management game experiment. Its foundation is the existing, verified TIPWars strategy simulation, not a replacement or rename of TIPWars. This milestone is intentionally headless: no new tour gameplay, player-facing preview, new save writes, live competition, or shared ecosystem activation.

## Verification

- Original TIPWars app: [V0.26.3, pinned source](https://github.com/GavinOLearyGH/TIPWars/tree/bf6f552d6d4ed3c7dcf5ac8093a2eac9f178741a)
- TIPTour extracted engine: **0.1.0**, original default simulation rules **0.25.0**, all 13 original rule versions retained.
- TIPCore **0.7.0**, Golf Symbol Library **1.0.0** pinned and manifest-verified; use is presentation-only in a later UI.
- Local acceptance: original 134/134 tests; extracted 119/119 (114 original regressions + 5 new gates); exact independent-source replay of 312 campaigns / 34,605 transitions / 11,232 championship holes.

Read the [Engine Preservation report](docs/v0.1a-engine-preservation.md) for scope, pins, reproduction, detailed coverage and remaining release gates.

## Develop

Node.js 20+; no dependency installation needed.

```sh
npm test
npm run test:upstream-regressions
npm run test:parity

# Additional verification with independent pinned source checkouts:
git clone https://github.com/GavinOLearyGH/TIPWars.git .reference/TIPWars
git -C .reference/TIPWars checkout --detach bf6f552d6d4ed3c7dcf5ac8093a2eac9f178741a
git clone https://github.com/GavinOLearyGH/TIPCore.git .reference/TIPCore
git -C .reference/TIPCore checkout --detach 569e313b644cc4486080ccee0699d2e4a7da4121
npm run test:source-parity
node scripts/verify-tipcore.mjs
```

The [public engine boundary](src/engine.mjs) is the only entry point for later career simulation. Keep the original rules unchanged and implement the Tour-owned orchestration separately. The phase is not a playable preview.

## Roadmap

- V0.1A — Engine Preservation (this phase)
- V0.1B — The Tour Career: eight fictional events, persistent golfer, results and season standings
- V0.1C — Career Engagement: decisions, tournament rhythm, financial balance and replay
- V0.1D — Player Experience: mobile-first, Competition candidate theme, persistence, accessibility, ecosystem readiness

GitHub Pages is the independent preview target for TIPTour after a playable implementation and approval. No Pages deployment or registry/Clubhouse activation in this phase.
