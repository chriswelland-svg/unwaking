# Genre Research — what we take, what we avoid

UNWAKING is a first-person, open-world, "alien-fantasy" RPG. Our two named touchstones are
**The Elder Scrolls III: Morrowind** (Bethesda, 2002) and **The Lantern of the Laughless Saint**
(NerveLabs, Steam Early Access Aug 2026). This document surveys them and their wider family,
and turns each into concrete design decisions. We borrow *mechanics and feelings*, never names,
characters, lore or art.

---

## 1. Primary touchstones

### Morrowind (2002)
| What it does | Why it works | Our take |
|---|---|---|
| Truly alien world (giant mushrooms, ash storms, silt striders, bug-shell armour) | Nothing looks like generic medieval Europe, so every hill is a discovery | The whole island is the corpse of a god: rib-arches, salt of dried blood, fungus grown from flesh |
| Skills rise by *use*; 10 major/minor skill-ups = level up, then pick 3 attributes | Your character becomes what you do | Same core loop (`src/game/Stats.ts`), with attribute multipliers based on which skills you raised |
| Topic-based dialogue with hyperlinked keywords; disposition and persuasion | Talking is exploration; knowledge is a resource | Same model (`src/game/Dialogue.ts`): topics unlock when someone mentions them |
| No quest markers — journal gives directions in prose | Forces you to read the world, ask people, use landmarks | Journal-only directions. Optional compass hints can be toggled later |
| Spellmaking and alchemy are open systems you can break | Players feel clever; power fantasy earned through systems | Spellmaker (`SpellmakingScreen`) and 4-effect ingredient alchemy |
| Factions with ranks, rivalries and mutually exclusive outcomes | Long-term identity and replay | Three great factions whose goals collide at the endgame |
| Fast travel diegetic (silt striders, boats, guild guides) | Travel is world-building | Moth-riders: Hollowkin who fly you between roosts |
| **Weakness:** dice-roll misses on a visible hit | Feels broken to modern players | Hits that connect always land; skill scales damage, stamina cost and stagger instead |

### The Lantern of the Laughless Saint (2026, Early Access)
Summary of public info (Steam page, Notebookcheck, review aggregators):
- Madmen drawn by a shared dream wake on a remote island crowned by a silent Tower; no memory of the trip.
- Exploration-first, no guided objectives; rumours, burned journal pages, many-solution quests (mercy, violence, compromise, deceit).
- Real-time first-person combat, multiple weapon types, spellcrafting and alchemy as highlight systems, fishing.
- Skills improve by use plus training; perks; **no level scaling**.
- Full-game co-op with **party-wide consequences**.
- Signature meta-system: an empty Amphitheater whose seats fill with phantoms based on how you treated people — kindness brings friends, cruelty brings darker things — and the final performance scales with it.
- Praised: weirdness, writing, music, co-op, spellcrafting. Criticised: bugs, combat depth, enemy variety (reskins), sparse areas, **cleared areas never respawn** (economy loop goes stale), ending lacks build-up.

**Our take:**
- Keep: amnesiac arrival on an isolated island; "high weirdness" tone; multi-solution quests; spellcrafting; no level scaling.
- Our own version of the consequence-meta: the **Dream Ledger** — every significant deed writes a *verse* into the Sleeper's dream. In the finale the dream turns those verses into allies or horrors. It's tracked from day one (`ledger` actions in quest/dialogue data), so all content we write feeds it.
- Fix their weaknesses: wilderness spawns **respawn** after a few in-game days; enemies have distinct silhouettes, telegraphs and behaviours rather than reskins; the main quest drip-feeds the finale (the Pulse gets stronger each act).
- Co-op is a **roadmap** item. The engine keeps game state in one serialisable `WorldState` object and routes all changes through `Script` actions, which is the shape we need for later network sync.

---

## 2. The wider family

| Game | Lesson we take | Where it lands |
|---|---|---|
| **TES II: Daggerfall** (1996) | Scale through procedural generation; dungeons as mazes | Procedural dungeon generator (`InteriorBuilder.buildDungeon`) for side dungeons |
| **TES IV/V Oblivion/Skyrim** | Readability, radiant AI schedules, physical books | NPC daily schedules (day/night positions), readable books |
| **Gothic 1 & 2** (Piranha Bytes) | Small dense handmade world; factions you *join* change your options; creatures out-level you until you grow | Hand-placed settlements, no level scaling, faction gating |
| **Arx Fatalis / Ultima Underworld** | Immersive-sim interaction; magic as a learned language | Future: rune-drawn spells. Now: interactive containers, readable notes, keys |
| **King's Field / Shadow Tower** (FromSoftware, 90s) | First-person dread, slow deliberate melee, oppressive atmosphere | Stamina-gated swings, charge attacks, heavy fog in the Heartwound |
| **Dark Souls / Elden Ring** | Enemy telegraphs; world as a puzzle; shortcuts | Enemy wind-up tells, readable attack arcs; loop-back paths around the island |
| **Dread Delusion** (2023) | Proof that a small team can capture Morrowind's surreal mood with low-poly art and vertex colour | Low-poly, vertex-coloured, fog-heavy art style with a pixelated render scale |
| **Outward** (2019) | Survival pressure makes travel meaningful; "you are not the chosen one" | Lucidity (sanity) pressure at night and in dreamrot; resting matters |
| **Kenshi** | A harsh world that ignores you; factions with real territory | Wardens and Choir patrol their own regions; crime and bounty |
| **Disco Elysium** | Psychological state as gameplay; skills with voices | Low Lucidity distorts the HUD and creates false enemies; planned "dream whispers" |
| **Planescape: Torment** | Amnesia done right; death and identity as themes; talk your way through | Main hook: the player does not dream — the Sleeper can't see you |
| **Fallout: New Vegas** | Faction endgame with 3+ incompatible outcomes plus an independent path | Endgame: Wake / Preserve / Harvest / Replace |
| **Kingdom Come: Deliverance** | Grounded skill growth, reputation, crime and consequence | Bounty system, guards, disposition shifts on crime |
| **Tainted Grail: Fall of Avalon** | Modern Morrowind-like structure with a dark mythic tone | Proof the market still wants this; hand-crafted quest chains |
| **Valheim / Enshrouded** | Drop-in co-op in a systemic world | Roadmap: co-op, shared-consequence parties (as in Lantern) |

---

## 3. Design pillars (derived)

1. **The world is the main character.** Every region is a part of a dead god's body and looks it.
2. **You become what you do.** Use-based skills, no class lock-in, no level scaling.
3. **Talk is exploration.** Topic dialogue, rumours, prose directions, readable books.
4. **Systems you can break.** Spellmaking, alchemy, enchanting later, levitation, stacking effects.
5. **Every deed is remembered.** The Dream Ledger turns your choices into the finale.
6. **Dread without frustration.** Fog, lucidity and telegraphed enemies; no dice-roll misses, no invisible walls.

## Sources
- Steam store page: https://store.steampowered.com/app/3849000/
- Notebookcheck early-access news: https://www.notebookcheck.net/The-Lantern-of-the-Laughless-Saint-hits-Steam-Early-Access.1371430.0.html
- Review aggregation: https://vaporlens.app/app/3849000/the_lantern_of_the_laughless_saint.md
- Time Extension listing: https://www.timeextension.com/games/pc/lantern-of-the-laughless-saint
- Genre lists: https://www.g2a.com/news/features/games-like-morrowind , https://kotaku.com/2024-hidden-gem-indie-game-underappreciated-steam-1851725751/14
