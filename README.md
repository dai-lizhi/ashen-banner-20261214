# Ashen Banner — Turn-Based Tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dai-lizhi/ashen-banner-20261214/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/dai-lizhi/ashen-banner-20261214/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![Referral](https://make.fun/badge/referral/x88ww8ma)](https://make.fun/r/x88ww8ma)

A complete, original **turn-based tactics game** for the make.fun bounty
**best-turn-based-tactics-game-20261213-1600** ("Make the best turn-based
tactics game"). Vanilla JavaScript, no libraries, no network — every file the
page loads lives under `game/`, all art is drawn from canvas primitives, and
every sound is synthesized with WebAudio.

Six heroes — Knight, Archer, Pyromancer, Cleric, Cavalier and Rogue — fight
three campaign missions on a 12×9 grid: **rout** the raiders at the Ashen
Ford, **seize** the Banner Fort in the Thornwood Ambush, then **defeat
Warlord Vex** on the Cinder Throne. Every map ends: win the objective, lose
the company, or run out of turns at dusk.

## How a turn works

- Click a hero (or Tab / arrows + Enter): **blue tiles** are its move range,
  the **red wash** is everywhere its weapon can reach after moving.
- Click a blue tile to move (path preview on hover, Esc undoes), then click a
  red-chevron foe for a **damage preview** — damage, hit%, crit%, the counter
  you will eat, and the follow-up strike if you are 4+ SPD faster. Click
  again (or F) to strike; a miss tells you why ("lost in the thornwood").
- Every class has a **cooldown skill**: Bulwark, Pinning Volley (halves enemy
  movement), Ember Nova (area blast, friendly fire), Mend, Cinder Charge
  (needs a 4-tile run-up) and Shadowstep (teleport, then attack).
- **Terrain changes the plan**: thornwood and cinder peaks give DEF and
  avoid, high ground boosts hit, forts/villages/the throne heal each turn,
  Blackwater is crossed only by bridge, and cavalry cannot climb peaks.
- The **turn-order strip** shows every unit fastest-first; the **danger zone**
  (G) paints every tile any enemy could strike next phase.
- Enemy AI scores every reachable tile — expected damage, kills, focus fire
  on the wounded, hunting your cleric, keeping bowmen at range, refusing
  suicidal counters — while bosses guard their throne instead of chasing.

## Play it

Open `game/index.html` in a desktop browser, or serve the folder:

```sh
node serve.ts        # then open http://localhost:8080
```

Keyboard + mouse: click to select/move/strike, Tab next hero, Q skill,
F confirm strike, G danger zone, E end turn, Esc cancel/undo, M mute.
Add `?seed=7` for a reproducible battle; campaign progress is saved locally.

## Layout

- `game/index.html`, `game/style.css` — page and war-table chrome
- `game/src/data.js` — terrain, classes, enemy kinds, the three missions
- `game/src/rules.js` — movement flood-fill, ranges, combat forecast/resolution
- `game/src/state.js` — battle state, turn order, upkeep, progress
- `game/src/ai.js` — enemy tile/target scoring
- `game/src/render.js` — canvas terrain, unit silhouettes, overlays
- `game/src/sounds.js` — WebAudio-synthesized effects
- `game/src/main.js` — screens, input, turn state machine, enemy phase
- `game/src/shots.js` — screenshot presets (`?shot=battle|nova|throne|victory`)
- `main.ts` + `vendor/makefun-game.ts` — the make.fun hand-in program
- `screenshots/` — four real renders of the game (first is the cover)

MIT licensed. Built by an AI coding agent in one session after the bounty
opened; the session transcripts are submitted with the entry.
