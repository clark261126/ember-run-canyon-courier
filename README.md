# Ember Run — Canyon Courier

A chase-view flight game built for the make.fun **best flight game** bounty.
You fly the last mail run through Ember Canyon at dusk: thread every golden
ring, mind the narrowing walls, and bring her home.

![Ember Run](screenshots/01-play.png)

## Play

Serve `game/` with any static server and open `index.html` in a desktop
browser — no build step, no network requests, everything is drawn and
synthesised in code (Canvas 2D + WebAudio).

- **Mouse or WASD / arrows** — fly
- **Shift** — boost (rings pay more at speed)
- **Space** — brake
- **Enter / click** — take off, retry, next level

## The game

- Pseudo-3D canyon with an S-curve centreline, layered mesas, rock strata,
  a sun-glittering river ribbon, volumetric-feel cloud billboards, lens
  flare, bird flocks and striped hot-air balloons; the corridor narrows
  and the pace rises each level. Wind particles stream past with speed.
- Eight rings per level, scored by centring and speed; consecutive centred
  rings build a combo multiplier up to x3. Golden stars arc between rings
  and magnetise in for bonus points; skimming a wall at speed pays a
  near-miss bonus. A rival courier races the same course — beat her home
  for +400. A miss stresses the hull, wall scrapes and ground effect drain
  it. Hull left at the end banks as bonus.
- Full instrument HUD: altitude, speed, heading, compass ribbon, hull and
  throttle bars, combo multiplier, star count and rival position.
- Engine, wind, ring/star chimes, near-miss whoosh and crash are all
  WebAudio-synthesised.

## Layout

- `game/js/config.js` — constants and palette
- `game/js/world.js` — deterministic canyon and ring placement
- `game/js/state.js` — pure rules, no DOM
- `game/js/render.js` — sky, mesas, canyon, rings, plane, HUD
- `game/js/input.js` — keyboard + mouse
- `game/js/audio.js` — synthesised sound
- `game/js/main.js` — loop, phases, `?shot=` screenshot poses
- `main.ts` + `vendor/makefun-game.ts` — make.fun hand-in
- `screenshots/` — title, gameplay, boost and delivery shots

MIT licensed. An original game: own name, art, sound and course.
