# Ninth Tide — Lantern Duel

[![make.fun](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/eriseta/makefun-ninth-tide/rank.svg)](https://make.fun/c/best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/eriseta/makefun-ninth-tide/reward.svg)](https://make.fun/c/best-card-game-20261218-0000)

An original card duel built for the
[make.fun best card game bounty](https://make.fun/c/best-card-game-20261218-0000).

You are the Lantern Keeper. Across three lantern lanes — the Forge, the
Harbor and the Grove — you duel the Tidekeeper with a 32-card deck of
four suits: **▲ Ember**, **≈ Tide**, **❧ Leaf** and **★ Star**. Every
hand is a decision: bait the lane the Tidekeeper is watching, stack a
pair, chase a run of three, or hold your Star for the kill.

## How a duel works

- Both keepers start at **20 life**. A duel lasts at most **8 rounds**.
- Each round you gain energy (3 + round, capped at 8) and draw back
  to five cards. Play any cards you can afford into the three lanes
  (max 3 per lane per side), paying each card's cost orb.
- The Tidekeeper **commits face-down first**, hunting combos of its
  own, and declares its **intent** — the lane of its strongest
  commitment. You counter the card backs and the intent, then
  **End Turn** flips its cards and the lanes resolve.
- **Lane power** is the sum of card values, bent by bonuses:
  - ▲ Ember beats ❧ Leaf beats ≈ Tide beats ▲ Ember: **+2** for the
    majority suit that beats the opposing majority.
  - A **pair** of one suit: **+2**. A **run** of three values: **+3**.
  - The lane's home suit: **+1 per card**. ★ Star blends with any
    other suit for **+1** and has no weakness.
- The stronger lane deals its margin as life damage (max 6).
- Abilities ride on fixed values, readable at a glance: **1 Surge**
  (draw), **3 Shield** (lane damage −2), **5 Pierce** (+2 when losing
  the lane), **7 Mend** (heal 2), **8 Echo** (+2 beside an ally).
- Drop the Tidekeeper to 0 life, or hold more life after round 8.

## Controls

- **Mouse:** click a card, then click a lane. Click **End Turn** when
  your lanterns are lit.
- **Keyboard:** ←/→ or 1–9 pick a card, ↑/↓ pick a lane, **Enter**
  plays, **Space** ends the turn, **H** help, **M** mute.
- A polite live-region status line announces every play, resolution
  and life change, and the canvas carries an `aria-label` with the
  full controls.

## Run it

Open `game/index.html` in a desktop browser, or serve the folder with
any static file server. The game is fully offline: no network
requests, no libraries, no image or audio files — the table and cards
are canvas drawing, the chimes are WebAudio. Add `?seed=7` for a
repeatable shuffle, or `?shot=title|table|win|loss` for the staged
states the screenshots were rendered from.

`main.ts` (Node 22) hands the entry in: it copies `game/` and
`screenshots/` to the output directory and writes `dossier.json` with
the vendored `vendor/makefun-game.ts` library.

## Source layout

- `game/src/config.js` — suits, lanes, card names, abilities, tuning
- `game/src/deck.js` — deck building, seeded shuffle, drawing
- `game/src/rules.js` — lane scoring, combos, resolution, winner
- `game/src/ai.js` — the Tidekeeper's intent and greedy turn planner
- `game/src/render.js` — canvas table, cards, title and end screens
- `game/src/audio.js` — synthesized WebAudio chimes
- `game/src/main.js` — state, turn flow, input, staged screenshots

## License

MIT — see [LICENSE](LICENSE).
