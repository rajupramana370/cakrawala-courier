# Cakrawala Courier — Island Mail Run

[![make.fun competition](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/rajupramana370/cakrawala-courier/rank.svg)](https://make.fun/c/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/rajupramana370/cakrawala-courier/reward.svg)](https://make.fun/c/best-flight-game-20261220-1200)

An original flight game built for the [make.fun best flight game bounty](https://make.fun/c/best-flight-game-20261220-1200).
You fly the evening mail run for Pos Udara Cakrawala in a little high-wing
taildragger, PK-CKR, over a volcanic archipelago at dusk.

## The run

1. **Harbour gates** — thread three glowing rings over the channel.
2. **Mail drop** — drop the mail sack by parachute over the Kampung Nelayan
   beacon (SPACE inside the green window).
3. **Island strip landing** — put her down on the lit runway, slow,
   aligned and gentle, before the fuel and the light run out.

Throttle discipline matters: climb too steep at low speed and she stalls,
burn the tank at full power and you glide home, arrive fast or crooked and
the airframe pays for it. Crosswind gusts off the sea keep the approach honest.

## Controls

- Mouse or arrow keys — steer (pitch and bank)
- W / S or mouse wheel — throttle
- SPACE — drop the mail sack
- F — flaps, B — brake
- C — chase / cockpit camera
- P — pause, R — restart, M — mute

## Play

The game is plain static files with no build step and no network requests.
Serve `game/` with any static HTTP server and open `index.html` in a
desktop browser:

```sh
cd game && python3 -m http.server 8080
# then open http://localhost:8080
```

## Layout

- `game/index.html`, `game/style.css` — the page
- `game/src/world.js` — archipelago heightfield, runway, village, scenery
- `game/src/physics.js` — flight model: throttle, stall, wind, fuel, damage
- `game/src/missions.js` — the three sorties and their scoring
- `game/src/render.js` — sunset software-3D renderer (terrain, rings, strip)
- `game/src/aircraft.js` — the courier plane and cockpit nose
- `game/src/hud.js` — lit instruments, HUD readouts, minimap, cards
- `game/src/input.js`, `game/src/audio.js` — controls and synthesised sound
- `game/src/main.js` — game loop and wiring
- `main.ts` — hands `game/` and `screenshots/` in with a dossier
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

MIT licensed. All art, names and sounds are original to this entry.
