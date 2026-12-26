# Content Guide — building missions, story, NPCs and places

Everything you author is **plain data** in `src/data/`. You never touch engine code to add a quest,
a character, a dungeon or an item. The engine reads the data and runs it through one small scripting
language of **Conditions** and **Actions** (`src/data/types.ts`, executed by `src/game/Script.ts`).

```
src/data/
  types.ts        ← the schema (read this first; every field is commented)
  quests.ts       ← quests: stages + hooks
  dialogue.ts     ← greetings + topics (+ STARTING_TOPICS)
  npcs.ts         ← people: looks, gear, services, where they stand
  creatures.ts    ← monsters + factions
  items.ts        ← weapons, armour, potions, ingredients, keys, books(items)
  books.ts        ← the text of readable books
  magic.ts        ← magic effects and spells
  character.ts    ← attributes, skills, origins, callings, omens
  world.ts        ← regions, settlements, buildings, interiors, dungeons, containers,
                    placed items, trigger areas, travel points, fixed spawns, roads, signposts
```

---

## 1. How a quest works

A quest is a list of **stages** (numbers that only go up) plus **hooks** (world events that move it on).

```ts
{
  id: 'sq_example',
  name: 'The Drowned Bell',
  category: 'side',                       // main | side | faction | misc
  stages: [
    { stage: 10, journal: 'Wenna asked me to find the bell that rings under the strand.' },
    { stage: 20, journal: 'I found the bell. I should bring it to Wenna.' },
    { stage: 100, journal: 'Wenna hung the bell in the Fang Light.', finish: true,
      actions: [{ type: 'giveGold', amount: 50 }, { type: 'ledger', text: 'You rang a bell for the drowned.', weight: 1 }] },
  ],
  hooks: [
    { on: 'pickup', target: 'misc_drowned_bell', conditions: [{ type: 'stage', quest: 'sq_example', op: '=', value: 10 }],
      actions: [{ type: 'stage', quest: 'sq_example', stage: 20 }], once: true },
  ],
}
```

- `{type:'stage'}` moves a quest **forward only** (unless `force: true`). Entering a stage writes its
  `journal` text (with an in-game date), shows a notification and runs that stage's `actions` once.
- `finish: true` marks the quest complete; `fail: true` marks it failed.
- **Branching endings** = different stage numbers (e.g. 100 / 110 / 120), each with `finish: true`.
- **Counters** (kill 3 crawlers): use a var — `addVar` in a `kill` hook and a second hook that checks
  `{type:'var', op:'>=', value:3}` (see `sq_nets_drowned`).

### Hook events
| `on` | `target` | fires when |
|---|---|---|
| `kill` | creature id (any of that kind), spawn **tag**, or npc id | something dies |
| `pickup` | item id | the player gains the item (looting, buying, quest reward) |
| `enterCell` | cell id (`exterior`, `int_*`, `dng_*`) | the player enters a cell |
| `enterArea` | trigger id from `world.ts › TRIGGERS` | the player walks into the radius |
| `activate` | container id | the player opens a container |
| `read` | book id | the player opens a book |
| `rest` | — | after any rest/sleep |
| `pulse` | — | every dawn (06:00, the Sleeper's heartbeat) |
| `use` | item id | the player clicks an item in the pack (the only effect of misc items such as relics) |
| `stage` | quest id | right after that quest's stage changes (e.g. "when all three valves are done…") |

`activate` also fires for **doors** (`door_<buildingId>`, e.g. `door_b_heart_gate`) and for
**heart-valves** (containers with `model: 'valve'`, which never open a loot window).

Hooks with `once: true` are consumed only when their conditions pass.

---

## 2. How dialogue works (Morrowind-style topics)

- **Greetings** (`GREETINGS`): when you talk to someone, the **first** line whose `filter` and
  `conditions` match is spoken. Order them **specific → generic** and always end with a fallback.
- **Topics** (`TOPICS`): the right-hand list shows topics the player *knows* that have at least one
  line matching this speaker. Choosing one speaks its first matching line.
- **Learning topics:** whenever a topic's `name` appears inside any spoken text, the player learns it
  and the word becomes a clickable link. So write names that occur naturally in sentences
  ("Ribhold", "the Pulse", "dreamsalt"). You can also add one with `{type:'topic', topic:'id'}`.
- **Filters:** `npc` (id or ids), `faction`, `origin`, `calling`, `cell`, `guard`.
- **Choices:** a line may offer `choices`; each has `conditions` (hidden if they fail), `actions`,
  a `response`, and optional nested `choices`.
- **Substitutions:** `{player} {npc} {origin} {calling} {rank}`.
- Services (barter, training, spells, spellmaking, travel, healing) are **buttons** driven by the
  NPC's `services` field — no dialogue needed. Persuasion and guard arrests are built in.

```ts
// a quest-giving line on Wenna's 'glowcaps' topic
{ filter: { npc: 'wenna' }, conditions: [{ type: 'stage', quest: 'sq_fang_light', op: '=', value: 0 }],
  text: 'The lamp is starving. Glowcaps from the Mycelweald burn cleanest. Four would do.',
  choices: [
    { text: 'I\'ll bring them.', actions: [{ type: 'stage', quest: 'sq_fang_light', stage: 10 }], response: 'Bless you. Mind the shamblers.' },
    { text: 'Not now.' },
  ] },
```

---

## 3. Conditions & actions reference

**Conditions** — `stage`, `questDone`, `var`, `item`, `gold`, `disposition` (current speaker),
`skill`, `attribute`, `level`, `faction` (player rank, −1 = not a member), `dead` (npc id or spawn tag),
`origin`, `calling`, `hour` (from/to), `lucidity`, `bounty`, `ledger` (sum of verse weights), `cell`,
`random` (percent), `topicKnown`, `hasSpell`, `area` (player inside a `TRIGGERS` radius), and the
combinators `not`, `any`, `all`.
Comparison ops: `= != < <= > >=`.

**Actions** — `stage`, `setVar`, `addVar`, `giveItem`, `takeItem`, `giveGold`, `takeGold`, `topic`,
`disposition` (speaker or `npc`), `joinFaction`, `promote`, `attack` (speaker turns hostile),
`calm`, `spawn` (creature near the player or `at`, optional `tag`), `teleport`, `message`,
`goodbye` (ends conversation after this line), `addSpell`, `ledger` (Dream Ledger verse, weight −3…+3),
`lucidity`, `heal`, `skill` (raise a skill), `bounty`, `clearBounty`, `unlock` (door id),
`enable`/`disable` (npc), `moveNpc`, `openBook`, `sound`, plus:

- `direction` names the compass direction and rough distance of the nearest target whose conditions
  pass, e.g. "The bone hums. The nearest valve lies {dir}, {dist}." This is the game's diegetic
  replacement for quest markers (the Tuning Bone uses it).
- `spawn` with `ally: true` creates creatures that follow the player and attack their enemies (faction fighters, echoes). Friendly fire is ignored.
- `ledgerEchoes` turns the Dream Ledger into a fight: one allied echo per kind verse and one hostile echo per cruel verse, quoting a few verses.
- `credits` shows the end screen with play stats. The player can keep exploring afterwards.
- `prompt` opens a choice window from anywhere: an object, an area or a hook. Choices work exactly like
  dialogue choices. Use it for moral decisions at objects (the valves) and for found notes.

```ts
// a valve decision, from act2/quests.ts
{ on: 'activate', target: 'dng_saltvein_valve', conditions: [{ type: 'stage', quest: 'mq06_valve_salt', op: '>=', value: 30 }],
  actions: [{ type: 'prompt', title: 'The Salt Valve', text: 'It beats against your palm…', choices: [
    { text: 'Loosen it.', actions: [{ type: 'setVar', name: 'valve_salt', value: 1 }, { type: 'stage', quest: 'mq06_valve_salt', stage: 100 }] },
    { text: 'Tighten it.', actions: [{ type: 'setVar', name: 'valve_salt', value: 2 }, { type: 'stage', quest: 'mq06_valve_salt', stage: 110 }] },
    { text: 'Leave it.' },
  ] }] }
```

> **Need a new mechanic?** Add a variant to `Condition`/`Action` in `types.ts` and one `case` in
> `Script.ts`. TypeScript will then flag every place that needs updating. Content stays pure data.

---

## 4. Adding people, monsters, things and places

**NPC** (`npcs.ts`): `id`, `name`, `origin`, `calling`, `level`, `disposition`, `appearance`
(colours, hat, build, beard), `equipment`, `location` (`cell` + `pos`), optional `nightLocation`
(schedules switch at 21:00/06:00), `wander`, `services` + their data, `faction`/`rank`,
`essential` (cannot die), `guard`. Then give them a greeting and topics in `dialogue.ts`.

**Creature** (`creatures.ts`): stats, `model` (crawler, leech, tick, kite, shambler, stalker, hound,
wraith, golem, moth, humanoid), colours, `windup` (telegraph time), `ranged` spell, `loot`, `resist`,
`dream` (hits drain lucidity), `flees`. Place it with a region spawn table (`world.ts › REGIONS`) or a
fixed `SPAWN_POINTS` entry. Give it a `tag` to make it unique and quest-trackable (tags never respawn).
`TAG_LOOT` adds guaranteed loot (keys, letters) to tagged spawns.

**Item** (`items.ts`): `type` + the matching block (`weapon`, `armor`, `shield`, `clothing`, `ammo`,
`effects` for potions/food/enchantments, `ingredientEffects` ×4, `book`, `skillBook`, `tool`).
Mark plot items `questItem: true` so they can't be sold or dropped.

**Book** (`books.ts`): `id`, `title`, `author`, `pages[]`. Link it from an item with `book: '<id>'`.

**Building with an interior** (`world.ts`):
1. Add a `BuildingDef` (`style`, `pos`, `size`, `interior: 'int_my_place'`). The door is placed on
   its front face, facing the settlement centre unless you give `yaw`.
2. Add an `InteriorDef` with the same id: `style`, `size`, `height`, `lights`, `furniture`
   (a `container` id on furniture makes it lootable), `exit` (where the player appears), `bed: true`
   if it has beds. Beds are usable when the var `rent_<interiorId>` is 1 (or the cell is in `FREE_BEDS`).
3. Put containers in `CONTAINERS` (`owner` makes taking from them theft; `locked` + `key`).

**Procedural dungeon:** an `InteriorDef` with a `dungeon` block (seed, room count, `theme`
`crypt` | `salt` | `cave` | `heart`, creature table, loot table, `boss` with a tag, `bossLoot`, and optional
`valve` or `heartCore`: the container id of a heart-valve, or of the Sleeper's heart, placed in the boss room). Each theme has its own palette,
props and wall roughness. Change the seed to get a new layout. Examples: `dng_ossuary`,
`dng_saltvein`, `dng_rootdeep`, `dng_marrowvault`.

**Building styles:** `hut`, `tavern`, `stone`, `fort`, `tent`, `tower`, `shrine`, `roost`, `bone`,
`crystal` (salt spires), `stump` (hollow giant mushroom), `cave` (rock mound with a mouth).

**Trigger area:** add to `TRIGGERS`, then hook `on: 'enterArea'` in a quest.

**Travel:** add a `TRAVEL_POINTS` entry and list it in a moth-rider's `travel` array.

---

## 5. Recipe: a new side quest in 5 steps

1. **Item / target** — add any new item to `items.ts` (e.g. `misc_drowned_bell`, `questItem: true`)
   and put it somewhere: a `CONTAINERS` entry, `PLACED_ITEMS`, or `TAG_LOOT` on a tagged spawn.
2. **Quest** — add the `QuestDef` to `quests.ts` (stages 10 / 20 / 100 + a `pickup` hook).
3. **Giver** — add a topic in `dialogue.ts` with an accept choice (`stage → 10`), a "have you got
   it?" line gated by `{type:'item', ...}` that `takeItem`s and moves to 100, and a fallback line.
4. **Discovery** — mention the topic name in some other NPC's rumours so players hear about it.
5. **Ledger** — on the finishing stage, add a `ledger` verse. The finale will use every verse.

Run `npm run typecheck`. Wrong ids in TypeScript unions are caught; free-form ids (item, npc, quest)
are not, so test in game. The browser console exposes `window.game` for quick checks, e.g.
`game.quests.setStage('sq_example', 10)` or `game.player.addItem('misc_drowned_bell')`.

---

## 6. Conventions

| Thing | Prefix | Example |
|---|---|---|
| Main quest | `mqNN_` | `mq05_the_listening` |
| Side quest | `sq_` | `sq_fang_light` |
| Faction quest | `fq_<faction>_` | `fq_choir_01_hymn` |
| Interior | `int_` | `int_gutted_gull` |
| Dungeon | `dng_` | `dng_ossuary` |
| Quest var | `<questid>_...` | `sq_nets_drowned_kills` |
| Spawn tag | snake_case unique | `ossuary_warden` |

Stage numbers: 10-step increments, so you can insert stages later. 100+ = endings.
Ledger weights: +1/−1 for everyday kindness or cruelty, ±2 for big choices, ±3 for lives saved or taken.

---

## 7. Acts are content packs

Each act lives in its own folder and is merged into the main tables, so acts never fight over files:

```
src/data/act2/
  content.ts   ITEMS2, CREATURES2, NPCS2      → pushed into items.ts / creatures.ts / npcs.ts
  world2.ts    SETTLEMENTS2, BUILDINGS2, INTERIORS2, CONTAINERS2, TRIGGERS2, SPAWN_POINTS2,
               ROADS2, SIGNPOSTS2, PLACED_ITEMS2, VALVES  → pushed into world.ts
  dialogue.ts  GREETINGS2, TOPICS2            → merged by game/Dialogue.ts
  quests.ts    QUESTS2                        → merged by game/Quests.ts
  books.ts     BOOKS2                         → merged by ui/UI.ts
```

Merge rules: later-act **greetings are checked first**, so gate them on that act's state. A later-act
topic with an existing id has its **lines put in front** of the old ones, so gate those too. New
ids simply add topics. A later-act **quest with an existing id merges**: its stages are added by number
and its hooks are added, which is how Act III extends `mq10_long_breath`. Copy this layout for `src/data/act4/`.

## 8. Act II (built) and Act III blueprint

**Act II (built):** `mq05_the_listening` (take the Tuning Bone to the Heart Gate; it hums toward
three valves), `mq06_valve_salt` (the Saltvein), `mq07_valve_weald` (the Rootdeep), `mq08_valve_ribs`
(the Marrow Vault, locked by the Choir), `mq09_grey_mercy` (Captain Hesse at Gullrock Grotto and
the auditor's ledger), `sq_drowned_crew`, and `mq10_long_breath` as the hand-off into Act III.
State left for Act III: `valve_salt`, `valve_weald`, `valve_ribs` (1 loosened / 2 tightened),
`heartgate_state` (1 = the gate breathes), `mq_mercy` (1 exposed to the Choir / 2 buried for Iselde /
3 sold to Pell), `mq_allegiance`, and the Dream Ledger.

**Act III (built):** the Pulse strengthens each dawn (`pulse_strength`); Ribhold changes hands if Iselde was exposed (Lieutenant Ashe); three faction debts (`fq_choir_vigil`, `fq_wardens_seam`, `fq_hollowkin_dream`) each earn allies (`ally_choir`, `ally_wardens`, `ally_hollowkin`); the Heart Gate opens (`heartgate_state` 2) by a debt, the Warden charge, or a strong enough Pulse; `dng_heart` stages the Dream Ledger as echoes; the Sleeper's Dream guards the heart; `mq13_the_choice` sets var `ending` (1 Wake, 2 Preserve, 3 Harvest, 4 Replace) and plays an epilogue and the credits.

**Original Act III blueprint (for reference):**

| Quest id | Beat | New content needed |
|---|---|---|
| `mq10_long_breath` | The Pulse strengthens each dawn; factions go to war in Ribhold; outcome of `mq_mercy` decides who leads the Wardens | `pulse` hooks, `moveNpc`/`disable`, sleepwalker `spawn`s in towns, a new Warden leader NPC if Iselde falls |
| `mq11_three_debts` | Each faction calls in its debt based on how you set the valves (loosened valves weaken the Choir's hymn, tightened ones starve the Hollowkin) | 3 faction quests (`fq_*`), branch on `valve_*` |
| `mq12_heart_gate` | The Gate opens; descend into the heart | `dng_heart` (new theme `heart`), the Dream Ledger staged as allies/horrors (`spawn` by ledger sum) |
| `mq13_the_choice` | Wake / Preserve / Harvest / Replace (Replace needs Unwaking + a high ledger) | `prompt` finale + epilogue slides per faction |
