# Engine Architecture

TypeScript + Three.js (WebGL), bundled by Vite. No other runtime dependencies; all models and sounds are
procedural, so there are zero asset files.

```
src/
  main.ts                 boot: build world → main menu → loop
  engine/
    math.ts               seeded RNG, simplex noise, helpers
    Input.ts              keyboard/mouse/controller, pointer lock, per-frame edges, bindings, device in use
    storage.ts            browser storage that survives being blocked or full
    Gamepad.ts            one controller: dead zones, triggers, button names, rumble
    Audio.ts              WebAudio synthesised SFX + regional ambience beds
  world/
    Terrain.ts            heightfield (regions, crater, island mask, settlements, roads), mesh, map render
    Ground.ts             terrain material, sea with shoreline foam, GPU grass that wraps around the camera
    Mesh.ts               modelling kit: parts with colour, surface type, metric UVs and creased normals
    Bodies.ts             people, creatures, weapons, shields, first-person arms
    Models.ts             props, buildings, rooms, furniture, containers (re-exports Mesh and Bodies)
    Collision.ts          2.5D circles/oriented boxes/platforms with a spatial hash; line-of-sight
    Sky.ts                sky dome shader, sun/moons/stars, day–night lighting
    Weather.ts            what the weather is, and the rain, splashes, spores and embers that draw it
    World.ts              Cells: the exterior island + lazily built interiors + procedural dungeons;
                          interactables (doors, containers, items, harvestables, beds, signposts); spawns
  render/
    env.ts                uniforms and GLSL shared by everything lit: sun, sky colour, fog, time
    textures.ts           the one generated noise texture all surfaces sample
    materials.ts          one patched standard material; a per-vertex surface id picks wood, thatch, brick, skin…
    pipeline.ts           HDR scene → contact shading → bloom → ink-and-parchment print pass
  game/
    ctx.ts                global `G` handle (live binding to the Game)
    State.ts              WorldState — the entire save file as one JSON object
    Game.ts               main loop, cell transitions, interaction, crime, rest, travel, services, deaths, Pulse
    Combatant.ts          shared vitals, active effects, damage/armour/resistance
    Player.ts             first-person controller, inventory/equipment, skill training, lucidity
    Actor.ts / Actors.ts  NPC & creature AI state machine, schedules, respawn, corpses
    Combat.ts             melee resolution, arrows, spell projectiles, particles
    Magic.ts              casting, cost and power, powers, spellmaking, alchemy
    Stats.ts              character creation, use-based skill growth, level-ups
    Script.ts             Conditions & Actions interpreter (the content language)
    Quests.ts             stages, journal, event hooks
    Dialogue.ts           greetings, topics, topic learning, disposition, persuasion, prices
    SaveSystem.ts         localStorage slots + save migration
    ViewModel.ts          first-person arms/weapon/shield, drawn in a separate depth pass
  ui/
    UI.ts                 HUD, compass, messages, screen stack (open screen = paused), fades
    DialogueUI.ts         conversation window
    PadNav.ts             menus on a controller: moves a selection over whatever is clickable
    Screens.ts            all other screens (creation, pack, journal, map, spells, barter, …)
    style.css             the look
  data/                   ALL content (see CONTENT_GUIDE.md)
```

## Key decisions

- **One state object.** `WorldState` holds everything that changes: time, vars, quests, journal,
  Dream Ledger, NPC states, container contents, kills, corpses, summoned creatures, dropped items, harvested plants,
  custom spells/potions, bounty, the player. Saving is `JSON.stringify`. The same shape is the
  foundation for co-op later: the host owns the state, and clients send intents.
- **Cells**, as in Morrowind. The exterior is one cell (about 1 km², 256² heightfield). Interiors and
  dungeons are separate cells, built on first entry and cached. Only the active cell is in the scene.
- **Content as data, behaviour as script.** Quests, dialogue and hooks use `Condition`/`Action`
  unions. New mechanics = new union member + a `case` in `Script.ts`.
- **No level scaling.** Creature stats are fixed per type; regions set the danger.
- **Respawn.** Region creatures respawn 72 game-hours after death (corpses persist 48h). Tagged
  spawns are unique and never respawn. Harvested plants regrow after 72h.
- **Time.** 1 real second = 30 game seconds. A day is 48 real minutes. 06:00 is the Pulse.
- **Ink and parchment.** The game should look like a plate in an old illustrated book. Light settles into
  a few flat washes (`washLight` in `materials.ts`). The print pass in `pipeline.ts` then draws outlines
  from depth, hatches the shadows and lays the picture on paper. Pen width follows screen height, so the
  drawing looks the same at any resolution. `style.css` uses the same paper, ink and rubric red.
- **Fog is sky.** Distant land fades to the sky colour behind it, using the same function as the dome.
- **Weather is worked out, not stored.** It is a function of the save's creation time, the region and the hour, in
  four-hour spells, so saves need nothing new and sleeping through a storm works. Fog lifts the pen: outlines fade
  with distance (`uMist`), leaving bare paper. The trailer and the menu backdrop always have clear weather.
- **One input layer.** Game code asks `Input` for actions; whether a key, a mouse button or a controller answered does
  not matter. `input.engaged` (mouse captured, or controller in use) decides whether the player has control.
- **Hands** draw into the nearest 4% of the depth range, so they never clip and world depth stays intact.
- **Fill light** lives in `Sky.fill`, outside `Sky.group`, because interiors hide the dome.

## Performance notes

Counting the shadow pass, a frame is about 120 to 1,000 draw calls and 0.9 to 2 million triangles outdoors at
high quality (Brinewick is the heaviest view), and under 200 calls indoors. Settings → Graphics quality scales
samples, contact shading, shadow size, grass and pixel density. Automatic starts at high and steps down when
play stays under about 34 frames per second. These counts have not been timed on a real GPU yet. Actors more than 170 m away are hidden and not simulated unless they are chasing you.
To scale up: split instanced props into chunks, add LOD for mushroom trees, and move terrain and prop
generation to a worker.

## Extending

| Want | Where |
|---|---|
| New region / biome | `data/world.ts › REGIONS` (+ a `regionHeight` style in `Terrain.ts` if needed) |
| New prop | `PropKind` in types + a case in `Models.propGeometry` |
| New creature body | `CreatureModel` + a case in `Bodies.creatureRig` |
| New surface look | `SURF` id + a branch in `SURFACE_GLSL` (`render/materials.ts`) |
| New building style | `BuildingStyle` + a case in `Models.buildingModel` |
| New enemy move or body resistance | `data/bodies.ts`, or `attacks` / `resist` on one creature |
| New perk | an entry in `data/perks.ts` + a `player.has('id')` check where it applies |
| New magic effect | `EffectId` + `EFFECTS` entry + handling in `Combatant`/`Player`/`Actor` hooks |
| New screen | function in `ui/Screens.ts`, open it with `ui.push(...)`; controllers can use it as long as things are `.btn`, `.row` or form fields |
| New weather or climate | `ODDS` and the messages in `world/Weather.ts` |
| Real art | replace builders in `Models.ts` and `Bodies.ts` with GLTF loads; gameplay code is unaffected |
| Desktop build | wrap `dist/` with Electron or Tauri; saves move from localStorage to files |
