# UNWAKING — Game Design Document (v0.1)

> *"An island is only a god that has not finished dying."* — Choir proverb

Working title: **UNWAKING**. Genre: first-person open-world RPG. Platform: desktop browser (WebGL, Three.js);
can later be packaged with Electron or Tauri for Steam.

---

## 1. The pitch

Long ago a titan fell out of the sky into the Grey Sea. Its body became the island of **Vhal**.
Its ribs are the northern mountains, its dried blood is the crimson salt of the east, and a fungal forest
grew from its flesh in the west. Deep beneath the central crater, its heart still beats **once a day**.
That beat, the **Pulse**, is the island's dawn. Each Pulse leaks dreams into the world: *dreamrot*, which
twists animals and men.

The mainland **Concordat of Aurel** ships convicts, called **Tithes**, to mine the red *dreamsalt*, a drug and
magical reagent worth more than gold. Your prison ship, the *Grey Mercy*, broke apart off the south coast
during a Pulse. You are the only survivor.

You are also the only person on Vhal who **does not dream**. The Sleeper cannot see you. Everyone who learns
this wants to use you: to wake the god, to keep it sleeping, or to cut out its heart.

## 2. Pillars
See `RESEARCH.md §3`. In short: the world is the main character; you become what you do; talking is
exploring; systems you can break; every deed is remembered; dread without frustration.

---

## 3. World bible

### 3.1 Regions (exterior, about 1 km²)
| Region | Body part | Look | Settlement | Threats |
|---|---|---|---|---|
| **Brinewick Strand** (south) | the Sleeper's fingers, half-sunk | grey-green dune grass, kelp beaches, wrecks, the **Fang Light** (a lighthouse built inside a titan tooth) | **Brinewick**, a fishing hamlet | salt crawlers, brine leeches |
| **Redsalt Pans** (east) | blood, dried | flat crimson-white salt crust, crystal spires, mining rigs | **The Saltworks** (Warden mining camp) | salt crawlers, bandits, dust wraiths |
| **The Mycelweald** (west) | flesh | violet and teal moss, giant mushroom caps, glowing spores | **Sporewell** (Hollowkin camp) | spore shamblers, weald stalkers |
| **The Ribspine** (north) | ribcage | bone-white rib-arches 60 m tall, grey scree, wind | **Ribhold**, the city in the ribs | bone ticks, carrion kites |
| **The Heartwound** (centre) | the heart | blood-dark crater, permanent dreamrot fog | **The Heart Gate** (sealed) | sleepwalkers, marrow wraiths |

### 3.2 Factions
- **The Choir of the Long Breath**, based in Ribhold. Priest-singers who believe the Sleeper's dream holds the
  world together. They sing every dusk to keep it calm. *Goal:* keep it asleep forever (**Preserve**).
  Values: duty and sacrifice. They tolerate the salt trade because they tithe it.
- **The Salt Wardens**, the Concordat garrison, based in Ribhold and the Saltworks. Law, chains, ledgers.
  *Goal:* harvest the heart, the richest dreamsalt seam in existence (**Harvest**).
- **The Hollowkin**, based in Sporewell. Islanders born on Vhal, who never fully wake. They believe they are
  the Sleeper's dreams given flesh, and that when it wakes they will be free. *Goal:* wake it (**Wake**).
- **The Quiet Hands**, based in Brinewick. Smugglers who move dreamsalt past the Wardens. *Goal:* profit. A
  minor faction with a thieves'-guild role.
- **The Fourth Way.** The player, being Unwaking, can take the Sleeper's place as the island's dreamer
  (**Replace**). This is the hidden ending.

### 3.3 The Dream Ledger
Every significant deed (mercy, cruelty, betrayal, sacrifice) is written as a **verse** in the Ledger
(`ledger` action, weight from −3 to +3). You can read it in the Journal. In the finale the Sleeper's dream stages your
life back at you. Each positive verse is an ally who stands with you; each negative verse is a horror. The
sum also unlocks ending variations.

### 3.4 Lucidity (sanity)
- 0–100. Drains at night (slowly), in dreamrot zones (fast) and when struck by dream creatures.
- Restored by sleeping in a bed, by *Waking Draught* potions and by Choir blessings.
- **Below 50:** vignette, colour drift, whispers. **Below 25:** false enemies (phantoms that vanish when hit) and HUD text glitches.
  **At 0:** you pass out and wake at the last bed you used, minus some gold. A "dream-death", not a game over.
- As the Unwaking you start with high resistance, and the main quest gradually erodes it (a narrative lever).

### 3.5 The Pulse
Dawn (06:00) is the Pulse: the screen thumps, the ground shakes, and dreamrot creatures spawn more often for an
hour. Main-quest acts make the Pulse stronger.

---

## 4. Characters (v1 cast)

**Brinewick:** Old Maren (fisher widow who pulled you from the surf; main quest giver) · Tobin Gull
(fisherman, crawler problem) · Wenna Lisk (keeper of the Fang Light) · Hesk (keeper of the Gutted Gull tavern,
merchant) · Pell Sorrowby (Quiet Hands smuggler) · Brother Callo (Choir wayshrine healer) · Warden Dace
(lone Warden posted here) · Moth-Rider Iru (travel).

**Ribhold:** Warden-Captain Iselde Varr (Wardens leader) · Cantor-Mother Ysolde (Choir head) · Merrick Tallow
(smith) · Vesna Quill (spell merchant, spellmaker) · Orrin the Bone-Reader (street prophet) ·
Moth-Rider Sabe · Warden guards.

**Saltworks:** Foreman Gruss (trader) · Tithe-miners.

**Sporewell:** Seer Ashka Nul (Hollowkin seer) · Thessaly Moth (alchemist) · Kiv (hunter, sells bows) ·
Moth-Rider Tull.

---

## 5. Main quest outline

| Act | Quest | Summary | Status |
|---|---|---|---|
| I | **MQ01 Washed Ashore** | Recover in Maren's hut. Learn you're a Tithe; go register in Ribhold. | v1 |
| I | **MQ02 The Tithe's Mark** | Iselde Varr wants to know why the *Grey Mercy* sank, and sends you to Sporewell to question the Hollowkin. | v1 |
| I | **MQ03 Dreamless** | Ashka Nul discovers you don't dream and sends you to the Ossuary of the First Rib for the **Tuning Bone**. | v1 |
| I | **MQ04 Three Voices** | Bring the Tuning Bone back. Each faction leader asks for it. Your first major allegiance choice. | v1 (end of v1 content) |
| II | **MQ05 The Listening** | Use the Tuning Bone at the Heart Gate. It hums toward three valves, and afterwards points to the nearest unfinished one. | v2 |
| II | **MQ06–08 The Valves** | The Saltvein (east), the Rootdeep (west) and the Marrow Vault (sealed by the Choir). Beat each guardian, then **loosen** or **tighten** the valve. The factions keep score. | v2 |
| II | **MQ09 What the Sea Kept** | Captain Hesse of the Warden cutter *Diligence* scuttled the Grey Mercy on Iselde's orders to drown a Concordat audit; he now hides at Gullrock Grotto. The auditor's ledger can go to the Choir, back to Iselde, or to Pell. | v2 |
| II | **SQ The Drowned Crew** | Give the drowned sailors on the strand their rest. | v2 |
| III | **MQ10 The Long Breath** | The Pulse grows stronger each dawn and sleepwalkers come into the towns. If Iselde was exposed, Lieutenant Ashe takes Ribhold. | v3 |
| III | **MQ11 Three Debts** | The Choir's dawn vigil, the Wardens' Saltfire charge, the Hollowkin's dream-walk to the Gate. Each paid debt brings that faction's fighters into the heart. | v3 |
| III | **MQ12 The Heart Gate** | The Gate opens. Inside the heart, the Dream Ledger stands up as echoes of mercy (allies) and cruelty (enemies). The Sleeper's Dream guards the heart. | v3 |
| III | **MQ13 The Unwaking** | Wake / Preserve / Harvest, or Replace if your ledger is kind enough. Each ending has an epilogue shaped by your choices. | v3 |

### Side quests in v1
- **SQ Nets of the Drowned** (Tobin): kill 3 salt crawlers on the strand.
- **SQ Light for the Fang** (Wenna): gather 4 glowcaps from the Mycelweald for the lighthouse lamp.
- **SQ Smuggler's Debt** (Pell): recover a stolen satchel of dreamsalt from bandits in the Saltpans. Give it back to
  Pell, turn it in to the Wardens, or keep it. Each choice writes a Ledger verse.
- **SQ The Lost Hymn** (Cantor-Mother): recover the Hymn of the First Sleep from the Ossuary. This also unlocks Choir membership.

---

## 6. Systems

### 6.1 Character
- **Attributes (8):** Strength, Agility, Endurance, Intellect, Willpower, Personality, Speed, Luck.
- **Skills (18):** Blade, Blunt, Spear, Marksman, Block, Heavy Armor, Light Armor, Unarmored, Athletics,
  Acrobatics, Destruction, Restoration, Alteration, Dreamweaving, Alchemy, Speechcraft, Mercantile, Sneak.
- **Creation:** name → Origin (four peoples) → Calling (class: 5 major + 5 minor skills) → Omen (birth sign).
  It is framed as Old Maren asking what you remember.
- **Growth:** using a skill gives XP. A skill-up in a major or minor skill counts toward a level (10 needed).
  At level-up, pick 3 attributes; each rises by 3, 4 or 5 depending on how much you practised its skills, so no
  level is wasted. Luck rises by 2.
- **Perks (`data/perks.ts`):** one point per level, starting with one. Each perk needs its skill at 25, 50 or 75.
  Perks are what make two characters with the same skills play differently.
- **Derived stats:** Health = (End + Str)/2 + (3 + End/10) per level. Magicka = Int × 1.5 (+ omen). Stamina = Str + Wil + Agi + End.
  Lucidity = 100.

### 6.2 Combat
Fights are simple to play. The build, the gear and the preparation decide them.
- **Attack against evasion.** Attack = weapon skill + Agility/5 + Luck/10, less when tired. Evasion comes from
  Agility, Luck, Speed, armour type, armour skill and how much you carry. A blow that connects always does
  something: glance chance = 35 − 0.8 × (attack − evasion), kept within 3–70%, and a glancing blow does 40%.
  Critical hits (Luck, skill, perks) do double.
- **Damage types.** Blades slash, daggers, spears and arrows pierce, blunt weapons crush. Every body has its own
  resistances (`data/bodies.ts`): shells turn blades and crack under a mace; golems shrug off arrows. Enchanted or
  coated weapons ignore half of any resistance.
- **Coatings.** Using a poison, bought or brewed, coats the weapon in hand for 8 hits.
- **Knowing your enemy.** After three kills of a kind, its weaknesses show under its health bar.
- **Melee:** hold to charge, release to swing. Damage = weapon × (0.55 + 0.6 × charge) × (0.6 + skill/100) × Strength.
- **Guard:** a shield catches some blows by itself (Block). Holding right mouse always blocks, for stamina. Only a
  shield stops arrows and spells.
- **Armour:** heavy armour protects best but costs 12 evasion and 25% more magicka. No armour favours evasion and magic.
- **Balance:** heavy and blunt blows wear down an enemy's balance until it staggers.
- **Enemies** pick from their body's moves: lunges, slams, quick follow-ups. They keep coming while they wind up, so
  stepping back alone is no defence. At most three press you at once and the rest circle. Kin nearby join in.
  Archers and casters give ground. The timid run once.
- **Being seen** takes time, less up close and more if you sneak. Hunters who lose sight of you for six seconds give up.
- Phantoms (low lucidity) do no real damage but drain lucidity.

### 6.3 Magic, spellmaking and alchemy
- Effects: Fire/Frost/Shock/Poison Damage, Drain Lucidity, Restore Health/Magicka/Stamina/Lucidity,
  Fortify Attribute, Feather, Jump, Swift Swim, Water Walking, Levitate, Light, Night-Eye, Calm, Frenzy,
  Detect Life, Mark/Recall, Dreamwalk (pass as a phantom).
- **Casting never fails.** School skill and Willpower lower the cost (50–145% of base), and skill raises harm and
  healing (100% at 30, 170% at 100).
- **Elements:** fire smoulders for 4 s, frost slows, shock drains magicka and staggers, poison ignores armour.
- **Wards:** Resist Fire, Frost, Shock and Poison, as spells and potions.
- **Spellmaker** (at Vesna Quill): combine up to 4 effects, each with magnitude, duration and range. Cost =
  Σ base × (mag + 1) × (dur + 1)/10 × rangeMod.
- **Alchemy:** each ingredient has 4 hidden effects. Your skill reveals more of them (1 at 0, 2 at 15, 3 at 30, 4 at 50).
  Combine 2–4 ingredients; effects they share become the potion. Strength scales with Alchemy and Intellect.

### 6.4 Society
- **Disposition** 0–100 per NPC. It changes with persuasion (Admire, Intimidate, Taunt, Bribe), faction, origin and crimes.
- **Crime:** theft (taking owned items) and assault create a bounty. Wardens confront you: pay, resist or flee.
- **Factions:** join through dialogue. Ranks need quest progress plus skill thresholds.
- **Services:** barter, training (paid skill-ups, at most 5 per level), spells, spellmaking, travel and healing.

### 6.5 The final fights
- **What decides them.** An unprepared character should usually lose to the Sleeper's Dream, a stocked one should usually
  win, and paid debts should make up for thin supplies. Lucidity is as much of a threat as health, so Waking Draughts
  matter as much as healing.
- **The Sleeper's Dream** resists frost and most steel, takes no poison, and burns. Rime Ward blunts its Lash; Saltfire
  Oil is the best answer for any weapon. It has enough balance that shock cannot hold it still.
- **The first chamber.** At most five echoes of cruelty and three hounds. Echoes of cruelty are weaker than echoes of
  mercy, because they come at one person all at once.
- **Allies** follow the player's footsteps, make way in corridors, only chase what they can see, and are kept in saves.
- **No wearing it down.** Living creatures recover when an hour passes without the player, or while the player rests.

### 6.6 World simulation
- Time: 1 real second = 30 game seconds (one game day is 48 real minutes). Rest/Wait with **T**.
- NPC schedules: day position and night position (home).
- Respawn: wilderness creatures come back 3 game days after you kill them. Named enemies never return.
- Weather: clear, rain, fog, ashfall-like *spore drift* in the Weald, dreamrot haze in the Heartwound. It turns every
  four game hours at most, by region. Full fog cuts how far creatures notice you by 40%, rain by 20%. Haze drains
  lucidity 35% faster where dreamrot already does, and is gone once the Sleeper wakes or its heart is cut out.

---

## 7. Controls (v1)
| Key | Action |
|---|---|
| WASD | move · **Shift** sprint · **Caps Lock** walk/run · **Space** jump · **C** sneak |
| Mouse | look · **LMB** attack (hold to charge) · **RMB** block |
| **R** | cast readied spell · **E** interact/talk/loot · **F** draw/sheathe weapon |
| **Tab / I** | inventory · **J** journal · **M** map · **K** character sheet · **P** spellbook |
| **1–6** | quick keys: point at an item or spell in a list and press a number to set one |
| **T** | rest/wait · **F5/F9** quicksave/quickload · **Esc** menu |

Everything also works on a game controller; the layout is under Controls in the menu and in the README.

---

## 8. Roadmap
- **v1 (this build):** full engine backbone, island with 5 regions, 4 settlements, 2 interiors per town, a procedural
  dungeon, ~20 NPCs, 10 creature types, 70+ items, 25+ spells, alchemy, spellmaker, Act I main quest
  and 4 side quests, save/load.
- **v2:** Act II, 3 valve dungeons, enchanting, NPC schedules with pathing, weather system, audio
  pass (music stems), compass hints toggle, gamepad.
- **v3:** Act III and endings, Dream Ledger finale, co-op prototype (host-authoritative WebRTC), mod
  loading (JSON data packs), Electron or Tauri packaging for Steam.
