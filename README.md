# TIPTour — The Tour Career

**V0.1B — The Tour Career** · The Irish Par · TIPGames — Play the Game

Entertainment first. Learning through play. Better golf as an outcome.

TIPTour is an independent career-management game experiment. Its foundation is the verified TIPWars strategy simulation, not a replacement or rename of TIPWars. The first playable preview offers eight fictional tournaments, three preparation days per event, eleven fictional rivals, virtual winnings, season points and a persistent golfer. Continue into a new season after the final event.

Preview: https://gavinolearygh.github.io/TIPTour/ (deployment gated on regression and browser verification).

## Architecture and verification

- Original TIPWars V0.26.3: [pinned source](https://github.com/GavinOLearyGH/TIPWars/tree/bf6f552d6d4ed3c7dcf5ac8093a2eac9f178741a).
- Extracted engine 0.1.0, original default simulation rules 0.25.0 and all 13 original rule versions unchanged.
- TIPCore 0.7.0, Golf Symbol Library 1.0.0, Design System 1.1.0: pinned presentation-only files.
- V0.1A acceptance: original 134 tests; extracted 119 tests; exact replay of 312 campaigns / 34,605 transitions / 11,232 championship holes.
- V0.1B: Tour orchestration, UI and isolated save `tiptour.career.v1`; no legacy save access, no shared registry or Activity Status/Daily Touch activation.

Read [Engine Preservation](docs/v0.1a-engine-preservation.md) and [Tour Career](docs/v0.1b-tour-career.md) for exact pins, decisions and test evidence.

## Develop

Node.js 20+; no runtime dependencies.

```sh
npm test
npm run build
# Serve dist/ with a static HTTP server; browser testing uses a temporary server.
npm install --no-save --no-package-lock --ignore-scripts playwright@1.55.0
npx playwright install --with-deps chromium webkit
npm run test:browser
BROWSER=webkit npm run test:browser

# Additional verification with independent pinned source checkouts:
git clone https://github.com/GavinOLearyGH/TIPWars.git .reference/TIPWars
git -C .reference/TIPWars checkout --detach bf6f552d6d4ed3c7dcf5ac8093a2eac9f178741a
git clone https://github.com/GavinOLearyGH/TIPCore.git .reference/TIPCore
git -C .reference/TIPCore checkout --detach 569e313b644cc4486080ccee0699d2e4a7da4121
npm run test:source-parity
node scripts/verify-tipcore.mjs
```

The [public engine boundary](src/engine.mjs) exposes the unchanged engine. Career scheduling, rules and presentation are Tour-owned modules. The independent Pages workflow publishes only explicitly allowlisted preview files after passing source parity, regression and browser checks.

## Roadmap

- V0.1A — Engine Preservation (verified)
- V0.1B — The Tour Career (first playtest)
- V0.1C — Career Engagement: decisions, tournament rhythm, financial balance and replay
- V0.1D — Player Experience: mobile-first, Competition candidate theme, persistence, accessibility, ecosystem readiness
