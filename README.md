# UNWAKING (working title)

A first-person, open-world, alien-fantasy RPG in the tradition of Morrowind and *The Lantern of the
Laughless Saint*. The island of Vhal is the corpse of a fallen god; its heart still beats once a day.
You are a convict ("Tithe") washed ashore, and the only person on the island who does not dream.

**[Play it in your browser](https://chriswelland-svg.github.io/unwaking/)** (desktop, with a keyboard and mouse or a controller)

**[Watch the trailer](https://github.com/chriswelland-svg/unwaking/releases/download/v0.3.0/unwaking-trailer.mp4)** (100 seconds, 25 MB MP4)

The world is drawn in ink and parchment, like an illustrated old book. Everything is generated in code: there are
no image or model files in the game. The linked trailer still shows the older look; the in-game one is current.

## Run it

```powershell
npm install
npm run dev
```
Open http://localhost:5173. Click the game to capture the mouse.

```powershell
npm run build
```
This produces a static build in `dist/` that you can host anywhere or wrap with Electron/Tauri.

Every push to `main` publishes the web version to GitHub Pages (`.github/workflows/pages.yml`). Saves live in each player's
own browser, so they do not move between browsers or computers.

## What's in v1 (Act I)

- **World:** a procedurally shaped, hand-placed island of about 1 km² with 5 regions (Brinewick Strand, Redsalt Pans,
  Mycelweald, Ribspine, Heartwound), 7 locations, roads and signposts, a lighthouse, a shipwreck,
  a city inside a giant ribcage, day/night, and the daily **Pulse**.
- **Weather:** rain, fog, spore drift in the Mycelweald and dreamrot haze in the Heartwound, each region with its own
  climate. Fog and rain hide you from enemies as well as them from you, and haze wears lucidity down faster.
- **Interiors:** 14 rooms (homes, tavern, inn, chapel, forge, spell shop, tents, offices) and a
  procedurally generated dungeon (the Ossuary of the First Rib) with a boss.
- **Character:** 4 peoples, 6 callings, 6 omens, 8 attributes, 18 use-based skills, Morrowind-style levelling.
- **Combat:** decided by build, gear and preparation. Attack against evasion, slashing, piercing and crushing damage,
  creature weaknesses you learn, weapon coatings, wards, shields, 44 perks, bows, sneak attacks, and enemies that
  lunge, circle and call their kin.
- **Magic:** 29 effects, 37 spells, powers and abilities, a **spellmaker**, and 4-effect ingredient
  **alchemy**.
- **Society:** 27 NPCs (20 named characters plus guards and miners) with schedules, topic dialogue with hyperlinks (45 topics, 330 lines,
  65 greetings), disposition and persuasion, barter, training, spell vendors, moth-rider travel,
  healing, factions, theft, assault and murder, bounty and guards (pay, jail or resist).
- **Lucidity:** a sanity meter. Dreamrot and night erode it. Low lucidity warps the screen and
  spawns phantoms; at zero you suffer a dream-death.
- **Dream Ledger:** every meaningful deed writes a verse that the finale will use.
- **Quests:** the full Act I main quest (4 quests, multiple endings) and 4 side quests with branching
  resolutions. There are no quest markers: you navigate by the journal, conversation, roads and signposts.
- **Save/load:** 5 slots plus quicksave (F5/F9) and autosave on every door.

## Act II (v0.2)

- **The Listening:** use the Tuning Bone (click it in your pack) at the Heart Gate. Afterwards it hums toward
  the nearest unfinished valve, so it works as an in-world compass, never a map marker.
- **Three valve dungeons**, each with its own procedural theme and boss: the **Saltvein** (crimson salt
  caverns, the Red Valve-Keeper), the **Rootdeep** (fungal caves, the Spore Mother), and the **Marrow
  Vault** (a Choir crypt behind a locked door, the Hollow Cantor). At each pulsing heart-valve you choose to
  **loosen** or **tighten** it, and the three factions keep score.
- **What the Sea Kept:** Captain Hesse, whose Warden cutter *Diligence* opened the Grey Mercy's seacocks on Iselde Varr's orders, hides in **Gullrock Grotto** behind the drowned crew. The auditor's ledger he kept can expose Iselde to the Choir, be burned for her pay, or become Pell's blackmail.
- **Writing:** 37 greetings, 23 topics with 193 lines, 7 quests and 2 books, layered over Act I. NPCs remember which valves you loosened and what you did with the ledger.
- **New:** 7 creatures (including 3 bosses), 12 items (enchanted valve relics, keys, two books), new building
  styles (salt spires, a hollow giant stalk, sea caves), and prompt windows for choices at objects.
- **Content packs:** `src/data/actN/` folders are discovered automatically, so Act III drops in the same way.

## Act III (v0.3) — the finale

- **The Long Breath:** the Pulse grows stronger every dawn and sleepwalkers walk into the towns. If you exposed Iselde,
  Lieutenant Corrin Ashe takes command of the Wardens. Ashka comes to Ribhold, so all three powers gather there.
- **Three debts**, each earning that faction's fighters for the finale:
  - **The Vigil of Bells:** hold the chapel steps at dawn.
  - **Heartseam:** carry the Wardens' Saltfire charge to the Heart Gate and blow it open.
  - **The Dreamers' Road:** drink the Hollowkin draught and hear the Sleeper's true name.
- **The Heart of the Sleeper:** a flesh-walled dungeon behind the Gate. Your **Dream Ledger stands up as echoes**:
  one ally for each kindness, one enemy for each cruelty. Your faction allies fight beside you, and every valve you
  loosened adds a horror. **The Sleeper's Dream** guards the heart.
- **Four endings:** Wake, Preserve, Harvest, and the hidden **Replace** (only offered if your ledger is kind enough).
  Each has a 5-slide epilogue shaped by your choices, and the credits let you keep exploring a world that remembers how it ended.
- **Writing:** 67 greetings (31 of them post-game), 193 topic lines, 7 quests and 2 books.

## Trailer

Main menu → **Watch the trailer** plays a 130-second in-engine cinematic with a generated soundtrack. To render it to a file
while the dev server runs, open the console and run `await game.recordTrailer()`. It saves `trailer/unwaking-trailer.mp4`.

## Controls

WASD move · Mouse look · Shift sprint · Caps Lock walk/run · Space jump · C sneak · Q autorun
LMB attack (hold to charge) · RMB block · F draw/sheathe · R cast · E interact
1–6 quick keys · Tab/I pack · J journal · M map · K character · P spells · T rest · Esc menu

**Controller** (plug it in and press a button; prompts follow whatever you touched last, shown here with Xbox names):
left stick move · right stick look · click left stick sprint · Y jump · B sneak · A interact
RT attack (hold to charge) · LT block · X draw/sheathe · RB cast · D-pad quick slots 1–4, LB + ↑/→ for 5 and 6
View pack, then LB/RB for journal, map, character and spells · Menu pause, rest and save
Every menu works on the controller, names included. Look speed and vibration are in Settings.

## Docs

- `docs/RESEARCH.md`: the genre survey and what we take from each game
- `docs/DESIGN.md`: game design and world bible (lore, factions, cast, full main-quest arc)
- `docs/ARCHITECTURE.md`: engine structure
- `docs/CONTENT_GUIDE.md`: **how to build missions, story, NPCs and places**, plus the Act II blueprint

## Debugging

`window.game` is exposed in the browser console, for example:
`game.quests.setStage('mq03_dreamless', 10)`, `game.player.addItem('gold', 500)`,
`game.teleport('exterior', [0, -330], 0)` (Ribhold),
`game.world.weather.force = 'rain'` (or `'fog'`, `'spores'`, `'haze'`, `'clear'`; `null` lets it change again).
