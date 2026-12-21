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
- **Shift** — turbo boost (drains the turbo reserve; rings, stars,
  thermals, near misses and drafting refill it)
- **Space** — brake (recharges turbo faster)
- **P / Esc** — pause · **M** — mute
- **Enter / click** — take off, retry, next level

## The game

- Pseudo-3D canyon with an S-curve centreline, five parallax mountain/mesa
  layers with sunlit rims, banded rock strata, god rays fanning from a low
  sun in the canyon notch, a twinkling starfield, a river with a sun-
  reflection path, foam edges and sparkle glints, scattered rocks and scrub
  on the floor, puffy layered clouds, lens flare, three bird flocks and
  striped hot-air balloons with gore seams and burner flames. The plane
  casts a floor shadow; open rings carry rotating tick marks; HUD panels
  are double-ruled with segmented percentage bars, and title/delivery
  screens sit on framed title cards. Four named sectors (Sunset Narrows → Ember Abyss)
  narrow and quicken each level, with a sector intro banner; dynamic
  crosswind gusts push the plane sideways and show on the wind gauge.
- Eight rings per level, scored by centring and speed (dead-centre rings
  count as perfect); consecutive centred rings build a combo multiplier up
  to x3. Golden stars arc between rings and magnetise in; amber thermal
  updraft columns lift you and refill turbo; skimming a wall at speed pays
  a near-miss bonus; tucking into the rival's slipstream drafts you faster
  and charges turbo. A rival courier races you to the Ember Outpost runway
  past the last ring — beat her home for +400, land with hull to spare for
  a hull bonus, and earn an S/A/B/C wing rank (live pace grade and a
  persistent best score track you on the HUD).
- Full instrument HUD: altitude, speed, heading, wind gauge, compass
  ribbon, hull/turbo/throttle bars, combo, star and thermal counts, pace
  grade, best score, rival position and a course-progress ribbon with ring
  ticks and the runway flag. Rock spires stud the rim; spark bursts mark
  every pickup.
- Engine, wind, ring/star chimes, thermal/near-miss whoosh and crash are all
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
