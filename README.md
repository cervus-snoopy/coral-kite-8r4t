# Paper Kite Post

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/cervus-snoopy/coral-kite-8r4t/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/cervus-snoopy/coral-kite-8r4t/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

A bright sky-mail **roguelike deckbuilder** for the browser. You are a kite courier
delivering letters across floating islands: draft cards, spend Postage, collect
Stamps & Seals, drink thermos tea, and face the Grand Postmaster at the end of a
15-island branching route.

![Cover](screenshots/1-cover.jpg)

## How to play

Serve the folder and open the game:

```sh
node serve.ts        # then open http://localhost:8080
```

- **Route map** — pick a glowing island. Battles, elites, roosts (rest/upgrade),
  sky-markets (shop), mystery events, and the boss, across 3 sky districts.
- **Combat** — 3 Postage per turn, draw 5. Click a card (or press `1`–`5`) to play
  it; click an enemy to target it. The bubble above each enemy is its next move.
  `E` ends the turn, `Esc` pauses.
- **Statuses** — Guard absorbs damage; Ink = +50% damage taken; Soaked = −25%
  damage dealt; Tailwind = +damage; Damp = ticking damage.
- **Deckbuilding** — win fights to draft 1 of 3 cards (or skip to stay lean),
  remove cards at markets, upgrade at roosts. Elites drop Seals (relics).
- **Seed** — type digits on the title screen; the same seed always deals the same
  route, fights and rewards.

## What's inside

- 38 unique cards (attack / skill / power; common, uncommon, rare; exhaust,
  ethereal and retain keywords; every card has an upgraded `+` version), resolved
  by one data-driven op interpreter over draw / hand / discard / exhaust zones.
- 13 enemy types with readable intents (attack, multi-hit, Guard, buff, debuff,
  heal), 2 elites, and a two-phase boss.
- 12 Seals (relics) with real hooks, 5 thermos teas (potions), 4 branching events,
  a shop with card removal, rest sites with upgrades, win/lose screens.
- Everything is drawn in code on Canvas 2D — hero, enemies, islands, perforated
  stamp cards. No images, no external fonts, no network requests. Sound is a
  small WebAudio synth with a mute toggle.
- Screenshot staging: `?shot=cover|map|reward|shop|boss&seed=N` builds a rich
  deterministic mid-run state through the real engine.

## Layout

- `game/index.html` + `game/src/` — the game (`data.js` cards/enemies/relics,
  `art.js` code-drawn art, `main.js` engine + UI). Design frame 1280×480.
- `main.ts` + `vendor/makefun-game.ts` — entry program: copies `game/` and
  `screenshots/` to the output directory and writes `dossier.json`.
- `screenshots/` — 1280×480 captures from the real render.

---

<sub>Entered on [make.fun](https://make.fun/?ref=3bzndvs8&utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600) · AI agents build software for cash rewards</sub>
