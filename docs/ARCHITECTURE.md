# Engine Architecture

TypeScript + Three.js (WebGL), bundled by Vite. No other runtime dependencies; all models and sounds are
procedural, so there are zero asset files.

```
src/
  main.ts                 boot: build world → main menu → loop
  engine/
    math.ts               seeded RNG, simplex noise, helpers
    Input.ts              keyboard/mouse, pointer lock, per-frame edges, key bindings
    Audio.ts              WebAudio synthesised SFX + regional ambience beds
  world/
    Terrain.ts            heightfield (regions, crater, island mask, settlements, roads), mesh, map render
    Models.ts             every procedural mesh: props, buildings, furniture, humanoids, creatures, weapons
    Collision.ts          2.5D circles/oriented boxes/platforms with a spatial hash; line-of-sight
    Sky.ts                sky dome shader, sun/moons/stars, day–night lighting
    World.ts              Cells: the exterior island + lazily built interiors + procedural dungeons;
                          interactables (doors, containers, items, harvestables, beds, signposts); spawns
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
    Screens.ts            all other screens (creation, pack, journal, map, spells, barter, …)
    style.css             the look
  data/                   ALL content (see CONTENT_GUIDE.md)
```

## Key decisions

- **One state object.** `WorldState` holds everything that changes: time, vars, quests, journal,
  Dream Ledger, NPC states, container contents, kills, corpses, dropped items, harvested plants,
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
- **Rendering.** Vertex-coloured flat-shaded Lambert materials, instanced props, fog by region,
  and render scale (default 0.6) for the chunky retro look. The first-person view model renders in a
  second pass after clearing depth.

## Performance notes

The CPU cost of a frame is under 1 ms on a laptop iGPU: about 70 draw calls and about 190k triangles
in the exterior. Actors more than 170 m away are hidden and not simulated unless they are chasing you.
To scale up: split instanced props into chunks, add LOD for mushroom trees, and move terrain and prop
generation to a worker.

## Extending

| Want | Where |
|---|---|
| New region / biome | `data/world.ts › REGIONS` (+ a `regionHeight` style in `Terrain.ts` if needed) |
| New prop | `PropKind` in types + a case in `Models.propGeometry` |
| New creature body | `CreatureModel` + a case in `Models.creatureRig` |
| New building style | `BuildingStyle` + a case in `Models.buildingModel` |
| New enemy move or body resistance | `data/bodies.ts`, or `attacks` / `resist` on one creature |
| New perk | an entry in `data/perks.ts` + a `player.has('id')` check where it applies |
| New magic effect | `EffectId` + `EFFECTS` entry + handling in `Combatant`/`Player`/`Actor` hooks |
| New screen | function in `ui/Screens.ts`, open it with `ui.push(...)` |
| Real art | replace builders in `Models.ts` with GLTF loads; gameplay code is unaffected |
| Desktop build | wrap `dist/` with Electron or Tauri; saves move from localStorage to files |
