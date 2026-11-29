# Keris Clash Arena: 2 fighters, 8 moves, best of 3, AI 3 level, 60s rounds

![make.fun bounty](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)
![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/username9912/keris-clash-arena-entry/rank.svg)
![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/username9912/keris-clash-arena-entry/reward.svg)

An entry in the [make.fun "Make the best two-player fighting game" bounty](https://make.fun/c/best-two-player-fighting-game-20261129-1200).

A sunset arena duel between two original fighters drawn entirely in code:
Pendekar Keris, the fast blade with short reach and quick recovery, and
Penjaga Gerbang, the long spear with slow heavy pokes that own the space
in front of him. Read the range, bait the whiff, punish the recovery.

## Play

Open `game/index.html` in a desktop browser, or serve it locally:

```
node serve.ts
```

then open http://localhost:8080.

- **Player 1:** A/D move, W jump, S crouch, F light, G heavy, H special
- **Player 2:** arrow keys move, K light, L heavy, Semicolon special
- Hold away from your opponent to block; crouch block stops low attacks
- Forward + heavy kicks, crouch + light sweeps, air + light dives
- F + G up close grabs (unblockable)
- Special costs 35 meter and fires a projectile; projectiles clash
- **P** pause, **R** restart from pause, **M** mute, Enter rematch

Modes: local versus for two players on one keyboard, or sparring
against AI in Easy, Normal and Hard. Rounds are 60 seconds, matches
are best of 3. Health bars show chip damage, combos count hits,
hitstop, camera shake and hit sparks sell every landing blow.

Everything runs offline from the files in `game/`: fighters and stage
drawn in code, synthesized WebAudio sound, no downloads, no network.
Screenshot states: `?shot=cover|select|play|winner&seed=N`.
