# 2.5D premium pass: shared contract for every work package

The film is a 12-minute, data-driven Remotion composition (`src/LifeStory.tsx`) in the flat, outlined cartoon
style of a "What If You Were Born as..." YouTube format. It is being upgraded to **premium 2.5D parallax** with a
**fast, retention-first pace** (a new visual every ~1.5-2 s). The final renders at **2560x1440**, but everything is
drawn in a **1920x1080 world** (the SVG viewBox scales it). There is no GPU: Chrome rasterizes SVG on 4 CPU cores.

## Hard rules (everyone)
1. **Do not edit any existing file.** A full render of the current film is running and re-bundles `src/index.ts`
   and everything it imports per chunk. Create only the new files assigned to you (or fill your own stub).
   Existing modules are read-only. Import them freely, and copy code into your own file if you need a variant.
2. **Art style:** warm-black outline `OUT = '#130b01'` (import from `../Character` or `./Character`); main
   shapes use stroke 5, distant or small details 2-3; flat fills with **one** cel-shadow tone and an optional
   highlight; sparse texture strokes. No photographic textures, no gradients on characters. Sky, haze, light and glow may
   use gradients. Deterministic randomness only: `random('seed')` from remotion, never `Math.random()`.
3. **Animation is a pure function of the frame `f`** (30 fps). Motion must be smooth: no per-frame random
   jitter. Loops should breathe (2-6 s periods).
4. **Performance budget per frame:** at most ~400 SVG elements per scene; no `feTurbulence`; at most one blurred
   plane per scene (use `Layer.blur` sparingly); avoid huge path strings that change every frame.
5. **Text:** none except diegetic signs, and every glyph must sit inside the platform-safe box `x 96..1824,
   y 80..918` (and never in `x > 1700 && y < 160`) at rest; see `src/data/safe_area.json`.
6. **Previews only through the dev entry**, niced, a few stills at a time:
   `cd /home/user/Araf-/render && nice -n 15 npx remotion still src/dev/index.ts <Comp> <out.png> --frame=N --props='{...}' --browser-executable=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell --log=error`
   Never run `npx remotion render` of the film. Write outputs and contact sheets to
   `/tmp/claude-0/-home-user-Araf-/ad1f7444-4693-5eca-8572-68af180806bf/scratchpad/agents/<your-package>/`.
   Look at your own stills (Read the PNG) and iterate until it looks premium.
7. TypeScript must pass: `cd /home/user/Araf-/render && npx tsc --noEmit -p .`

## Depth planes (`src/kit/Parallax.tsx`)
`Layer = {d, node, name?, blur?, blend?, opacity?}`. One camera `{cx, cy, z, roll}` on the subject plane drives
all of them: a plane at depth `d` moves and zooms `d` times as much as the subject plane.
- `d 0.05-0.3`: sky, clouds, moon/sun, far skyline. Cover `x -200..2120, y -150..1230`.
- `d 0.35-0.85`: mid buildings, back walls, windows, shelves. Cover `x -300..2220, y -200..1280`.
- `d = 1`: the subject plane. **Characters and story props are added by the composition, not by you.**
  Characters are busts: med size has the head centre at y=470 and the frame bottom cuts the torso. The floor or ground line
  behind them usually sits around y 760-900.
- `d 1.1-1.8`: foreground (palm trunks and fronds at the frame edges, railings, plants, lamp posts, table edges,
  window frames, hanging lights, bokeh). It can be sparse, but it must overscan `x -600..2520, y -400..1480` wherever
  it exists, because it moves the most. Foreground must never cover a face at the slots `LL 330, L 600, C 960,
  R 1320, RR 1590` around y 300-640; keep it to the edges and the bottom.
- Haze or atmosphere between planes: semi-transparent gradient rects at intermediate depths (cheap depth cue).

Camera range to support: `z` 1.0-1.6, `cx` 400-1520, `cy` 380-640, `roll` within ±3 deg. Typical shots truck
sideways 40-200 px and dolly 3-10 %. Close-ups use z~1.5 on a character slot.

## Scene registries (`src/kit/layers/*.tsx`, merged in `index.ts`)
Each module exports `<NAME>_SCENES: Record<string, (a: {parts: string[]; f: number}) => Layer[]>`, keyed by the
first part of the background string (`city`, `street`, `room`, `sea`, `bridge`, `mangroves`, `black`, `penthouse`).
`parts` is the whole background string split on `:`, e.g. `room:office:night:vice` -> `['room','office','night','vice']`.
Preview with composition `LayerPreview` and props `{"bg": "...", "chars": ["lucia:smirk:down@R/med"], "aperture": 0}`
at frames 0, 45 and 89 (camera trucks right and dollies in). Magenta shows any area you failed to cover.

Backgrounds used by the film, by screen time:
`bridge 65s, city:vice:night 48s, black 46s, city:vice:sunset 44s, room:office:day:vice 42s, room:motel:night:vice 35s,
street:vice:night 34s, mangroves 33s, room:apartment:day:vice 28s, penthouse 28s, room:station:day:vice 27s,
street:vice:day 24s, room:office:night:vice 24s, room:houseboat:night:vice 22s, room:cell:day:vice 22s,
room:party:night:vice 21s, sea:night 18s, room:bank:night:vice 17s, city:vice:day 14s, room:hospital:night:vice 13s,
sea:sunset 12s, sea:day 10s, room:apartment:day:liberty 10s, room:store:night:vice 10s, room:apartment:sunset:liberty 9s,
room:coffee:day:vice 9s, room:apartment:night:vice 9s, street:vice:sunset 8s, city:vice:dusk 8s, room:houseboat:day:vice 7s,
city:liberty:grey 6s, room:cell:night:vice 4s, room:station:night:vice 4s, room:bar:night:vice 4s, sea:dusk 4s,
room:bank:day:vice 4s, room:coffee:night:vice 4s, city:liberty:day 3s, street:liberty:night 3s` (`poster` is handled
separately).
Setting: GTA VI's Leonida (Vice City = neon Miami pastel and Art Deco; palms, beaches, Little Cuba) and Liberty
City (grey brick, fire escapes, water towers).
The existing single-plane versions are in `src/kit/Scene.tsx` (`Sky`, `Skyline`, `Palm`, `Street`, `Interior`,
`Sea`, `Bridge`, `Mangroves`) and show the current look. The new versions must be clearly **richer and deeper**:
more planes, more detail, ambient life (drifting clouds, window lights, distant traffic, swaying fronds, water
shimmer, neon flicker, steam, dust in light beams), stronger time-of-day lighting and atmospheric perspective.
