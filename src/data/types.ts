/**
 * UNWAKING — data schema.
 *
 * Everything that is "content" (items, creatures, NPCs, dialogue, quests, world layout) is plain data
 * typed by this file. The engine never hard-codes content; it reads these records. To add a quest,
 * NPC or item you only edit files in src/data/. See docs/CONTENT_GUIDE.md.
 */

// ───────────────────────────── Character ─────────────────────────────
export type AttributeId =
  | 'strength' | 'agility' | 'endurance' | 'intellect'
  | 'willpower' | 'personality' | 'speed' | 'luck';

export type SkillId =
  | 'blade' | 'blunt' | 'spear' | 'marksman' | 'block'
  | 'heavyArmor' | 'lightArmor' | 'unarmored'
  | 'athletics' | 'acrobatics'
  | 'destruction' | 'restoration' | 'alteration' | 'dreamweaving'
  | 'alchemy' | 'speechcraft' | 'mercantile' | 'sneak';

export type Specialization = 'combat' | 'magic' | 'stealth';

export interface SkillDef {
  id: SkillId;
  name: string;
  governs: AttributeId;          // attribute that benefits at level-up
  specialization: Specialization;
  description: string;
}

export interface OriginDef {
  id: string;
  name: string;
  description: string;
  attributes: Partial<Record<AttributeId, number>>; // modifiers to the 40 baseline
  skills: Partial<Record<SkillId, number>>;         // bonus starting skill points
  abilities?: string[];                             // spell ids granted (abilities are constant)
  appearance: { skin: number[]; hair: number[] };   // palette choices for the model
}

export interface CallingDef {
  id: string;
  name: string;
  description: string;
  specialization: Specialization;
  favored: [AttributeId, AttributeId];
  major: SkillId[];   // 5
  minor: SkillId[];   // 5
  startingItems: string[];
  startingSpells?: string[];
}

export interface OmenDef {
  id: string;
  name: string;
  description: string;
  spells?: string[];             // abilities/powers granted
  magickaMultiplier?: number;    // added to base 1.5
  lucidityResist?: number;       // 0..1 reduction of lucidity drain
}

// ───────────────────────────── Magic ─────────────────────────────
export type EffectId =
  | 'fireDamage' | 'frostDamage' | 'shockDamage' | 'poison' | 'damageStamina' | 'drainLucidity'
  | 'restoreHealth' | 'restoreMagicka' | 'restoreStamina' | 'restoreLucidity'
  | 'fortifyAttribute' | 'fortifySkill' | 'fortifyHealth' | 'shield'
  | 'resistFire' | 'resistFrost' | 'resistShock' | 'resistPoison'
  | 'feather' | 'jump' | 'swiftSwim' | 'waterWalking' | 'levitate' | 'speed'
  | 'light' | 'nightEye' | 'detectLife'
  | 'calm' | 'frenzy' | 'dreamwalk' | 'mark' | 'recall' | 'burden';

export type MagicSchool = 'destruction' | 'restoration' | 'alteration' | 'dreamweaving';
export type SpellRange = 'self' | 'touch' | 'target';

export interface EffectDef {
  id: EffectId;
  name: string;
  school: MagicSchool;
  baseCost: number;
  harmful: boolean;
  hasMagnitude: boolean;
  hasDuration: boolean;
  ranges: SpellRange[];
  color: number;
  needsAttribute?: boolean;
  needsSkill?: boolean;
  description: string;
}

export interface EffectInstance {
  effect: EffectId;
  magnitude: number;      // points (or points/sec for damage over time)
  duration: number;       // seconds; 0 = instant
  range: SpellRange;
  area?: number;          // metres
  attribute?: AttributeId;
  skill?: SkillId;
}

export interface SpellDef {
  id: string;
  name: string;
  kind: 'spell' | 'ability' | 'power'; // ability = constant effect; power = once per day
  effects: EffectInstance[];
  cost?: number;          // computed from effects if omitted
  description?: string;
}

// ───────────────────────────── Items ─────────────────────────────
export type ItemType =
  | 'weapon' | 'armor' | 'clothing' | 'potion' | 'ingredient' | 'food'
  | 'book' | 'misc' | 'key' | 'ammo' | 'tool' | 'gold';

export type WeaponClass = 'blade' | 'blunt' | 'spear' | 'bow';
export type EquipSlot =
  | 'weapon' | 'shield' | 'head' | 'chest' | 'legs' | 'hands' | 'feet' | 'ring' | 'amulet' | 'ammo';

export type WeaponModel = 'dagger' | 'sword' | 'longsword' | 'axe' | 'mace' | 'club' | 'spear' | 'staff' | 'bow';

export interface ItemDef {
  id: string;
  name: string;
  type: ItemType;
  weight: number;
  value: number;
  icon: string;           // single emoji/glyph used in UI lists
  description?: string;
  color?: number;         // model tint
  questItem?: boolean;    // cannot be dropped/sold
  weapon?: {
    class: WeaponClass;
    model: WeaponModel;
    damage: [number, number];
    speed: number;        // swings per second at full stamina (~0.8–1.6)
    reach: number;        // metres
    twoHanded?: boolean;
    type?: PhysicalType;  // default: blades slash, daggers and spears pierce, blunt crushes
  };
  armor?: { slot: EquipSlot; rating: number; weightClass: 'light' | 'heavy' };
  shield?: { rating: number; weightClass: 'light' | 'heavy' };
  clothing?: { slot: EquipSlot };
  ammo?: { damage: [number, number] };
  effects?: EffectInstance[];          // potion/food on use, or constant enchant on equip
  ingredientEffects?: [EffectId, EffectId, EffectId, EffectId];
  ingredientAttribute?: AttributeId;   // for fortifyAttribute ingredient effects
  book?: string;                       // book id (readable)
  skillBook?: SkillId;                 // reading raises this skill once
  tool?: 'mortar' | 'lockpick' | 'repair';
}

// ───────────────────────────── Actors ─────────────────────────────
export type Aggression = 'passive' | 'neutral' | 'hostile';

export type CreatureModel =
  | 'crawler' | 'leech' | 'shambler' | 'stalker' | 'tick' | 'kite'
  | 'wraith' | 'humanoid' | 'golem' | 'hound' | 'moth';

export interface LootEntry { item: string; chance: number; min?: number; max?: number }

/** What a weapon or a body does to flesh and shell. */
export type PhysicalType = 'slash' | 'crush' | 'pierce';
export type ResistKey = 'fire' | 'frost' | 'shock' | 'poison' | 'physical' | PhysicalType;

/** One melee move. `windup` and `damage` multiply the creature's own numbers; distances are in metres. */
export interface AttackDef {
  id: string;
  windup: number;
  damage: number;
  weight: number;         // relative chance of being picked
  reach?: number;         // added to the creature's attackRange
  min?: number;           // only used beyond this distance
  lunge?: number;         // how far the strike carries the attacker
  arc?: number;           // minimum facing dot to connect (default 0.4; lower = wider)
  aoe?: boolean;          // hits everyone around the attacker
  recover?: number;       // seconds of recovery (default 0.45)
  follow?: number;        // chance of a quick second strike
}

export interface CreatureDef {
  id: string;
  name: string;
  level: number;
  health: number;
  magicka?: number;
  damage: [number, number];
  attackRange: number;    // metres
  windup: number;         // seconds of telegraph before a strike
  cooldown: number;       // seconds between attacks
  moveSpeed: number;      // m/s
  aggression: Aggression;
  detectRange: number;    // metres
  model: CreatureModel;
  color: number;
  color2?: number;
  scale?: number;
  ranged?: { spell: string; range: number; cooldown: number };
  loot?: LootEntry[];
  gold?: [number, number];
  resist?: Partial<Record<ResistKey, number>>; // 1 = immune, negative = weak; adds to the body's own (bodies.ts)
  dream?: boolean;        // dream creature: hits also drain lucidity
  attacks?: AttackDef[];  // overrides the default moves for this model
  poise?: number;         // punishment taken before staggering (default from level and size)
  flees?: number;         // flees below this health fraction
  description?: string;
  onDeath?: Action[];
}

export type Service = 'barter' | 'training' | 'spells' | 'spellmaking' | 'travel' | 'healing' | 'repair';

export interface Appearance {
  skin: number;
  hair: number;
  outfit: number;
  outfit2?: number;
  hat?: 'none' | 'hood' | 'cap' | 'helm' | 'wide';
  height?: number;        // 0.9–1.1
  build?: 'slim' | 'broad';
  beard?: boolean;
}

export interface NpcPlacement { cell: string; pos: [number, number]; yaw?: number }

export interface NpcDef {
  id: string;
  name: string;
  origin: string;
  calling: string;           // display class, e.g. "Fisher", "Smith", "Guard"
  level: number;
  faction?: string;
  rank?: number;
  disposition: number;       // base 0..100
  aggression?: Aggression;   // default passive
  essential?: boolean;       // cannot die (knocked down instead)
  guard?: boolean;           // enforces law
  health?: number;
  damage?: [number, number];
  appearance: Appearance;
  equipment?: string[];      // item ids worn/wielded
  inventory?: { item: string; count: number }[];
  location: NpcPlacement;
  nightLocation?: NpcPlacement; // where they are 21:00–06:00
  wander?: number;           // metres of idle wander
  services?: Service[];
  barter?: { gold: number; sells: string[]; buys?: ItemType[] };
  training?: SkillId[];
  spellsForSale?: string[];
  travel?: { to: string; price: number }[]; // TravelPoint ids
  onDeath?: Action[];
  disabled?: boolean;        // starts not present; enable via action
}

export interface FactionDef {
  id: string;
  name: string;
  description: string;
  ranks: string[];
  enemies?: string[];
  allies?: string[];
  color: number;
}

// ───────────────────────────── Script: conditions & actions ─────────────────────────────
export type CompareOp = '=' | '!=' | '<' | '<=' | '>' | '>=';

export type Condition =
  | { type: 'stage'; quest: string; op: CompareOp; value: number }
  | { type: 'questDone'; quest: string }
  | { type: 'var'; name: string; op: CompareOp; value: number }
  | { type: 'item'; item: string; op: CompareOp; value: number }
  | { type: 'gold'; op: CompareOp; value: number }
  | { type: 'disposition'; op: CompareOp; value: number }
  | { type: 'skill'; skill: SkillId; op: CompareOp; value: number }
  | { type: 'attribute'; attribute: AttributeId; op: CompareOp; value: number }
  | { type: 'level'; op: CompareOp; value: number }
  | { type: 'faction'; faction: string; op: CompareOp; value: number } // rank; -1 = not a member
  | { type: 'dead'; target: string }                                  // npc id or unique creature tag
  | { type: 'origin'; origin: string }
  | { type: 'calling'; calling: string }
  | { type: 'hour'; from: number; to: number }
  | { type: 'lucidity'; op: CompareOp; value: number }
  | { type: 'bounty'; op: CompareOp; value: number }
  | { type: 'ledger'; op: CompareOp; value: number }
  | { type: 'cell'; cell: string }
  | { type: 'random'; chance: number }                                 // percent, 0–100
  | { type: 'topicKnown'; topic: string }
  | { type: 'area'; area: string }                                    // player is inside a TRIGGERS area
  | { type: 'hasSpell'; spell: string }
  | { type: 'not'; cond: Condition }
  | { type: 'any'; conds: Condition[] }
  | { type: 'all'; conds: Condition[] };

export type Action =
  | { type: 'stage'; quest: string; stage: number; force?: boolean }
  | { type: 'setVar'; name: string; value: number }
  | { type: 'addVar'; name: string; amount: number }
  | { type: 'giveItem'; item: string; count?: number }
  | { type: 'takeItem'; item: string; count?: number }
  | { type: 'giveGold'; amount: number }
  | { type: 'takeGold'; amount: number }
  | { type: 'topic'; topic: string }
  | { type: 'disposition'; amount: number; npc?: string }
  | { type: 'joinFaction'; faction: string }
  | { type: 'promote'; faction: string }
  | { type: 'attack'; npc?: string }                 // speaker (or npc) turns hostile
  | { type: 'calm'; npc?: string }
  | { type: 'spawn'; creature: string; count?: number; at?: [number, number]; cell?: string; tag?: string; ally?: boolean } // ally: fights for the player
  | { type: 'teleport'; cell: string; pos: [number, number]; yaw?: number }
  | { type: 'message'; text: string }
  | { type: 'goodbye' }
  | { type: 'addSpell'; spell: string }
  | { type: 'ledger'; text: string; weight: number }
  | { type: 'lucidity'; amount: number }
  | { type: 'heal' }
  | { type: 'skill'; skill: SkillId; amount: number }
  | { type: 'bounty'; amount: number }
  | { type: 'clearBounty' }
  | { type: 'unlock'; door: string }
  | { type: 'enable'; target: string }
  | { type: 'disable'; target: string }
  | { type: 'moveNpc'; npc: string; cell: string; pos: [number, number] }
  | { type: 'openBook'; book: string }
  | { type: 'sound'; sound: string }
  /** Tell the player which way the nearest valid target lies. text placeholders: {dir} {dist} {name} */
  | { type: 'direction'; targets: { pos: [number, number]; name?: string; conditions?: Condition[] }[]; text: string; none?: string }
  /** Open a choice window from anything (objects, hooks, books). Choices work exactly like dialogue choices. */
  | { type: 'prompt'; title: string; text: string; choices: DialogueChoice[] }
  /** The Dream Ledger made flesh: one allied echo per kind verse, one hostile echo per cruel verse (newest first, up to max each), spawned around the player. */
  | { type: 'ledgerEchoes'; ally: string; horror: string; max?: number; none?: string }
  /** Show the end-of-game screen (the player may keep exploring afterwards). */
  | { type: 'credits'; title: string; text: string };

// ───────────────────────────── Dialogue ─────────────────────────────
export interface DialogueFilter {
  npc?: string | string[];
  faction?: string;
  origin?: string;
  calling?: string;
  cell?: string;
  guard?: boolean;
}

export interface DialogueChoice {
  text: string;
  conditions?: Condition[];
  actions?: Action[];
  response?: string;          // what the NPC says after the choice
  choices?: DialogueChoice[]; // nested follow-up choices
}

export interface DialogueLine {
  filter?: DialogueFilter;
  conditions?: Condition[];
  text: string;               // {player}, {npc}, {origin}, {calling}, {rank} are substituted
  actions?: Action[];
  choices?: DialogueChoice[];
}

export interface TopicDef {
  id: string;
  name: string;               // shown in the topic list; also auto-learned when spoken in any text
  lines: DialogueLine[];      // first matching line wins → order specific → generic
}

// ───────────────────────────── Quests ─────────────────────────────
export interface QuestStageDef {
  stage: number;
  journal: string;
  finish?: boolean;
  fail?: boolean;
  actions?: Action[];         // run once when this stage is entered
}

export type HookEvent =
  | 'kill'        // target = creature id, npc id or spawn tag
  | 'pickup'      // target = item id (fires when player gains the item)
  | 'enterCell'   // target = cell id
  | 'enterArea'   // target = trigger area id
  | 'activate'    // target = container/door/object id
  | 'read'        // target = book id
  | 'rest'        // target unused
  | 'pulse'       // the daily heartbeat at 06:00
  | 'use'         // target = item id: the player uses (clicks) an item in the pack
  | 'stage';      // target = quest id: fires after that quest's stage changes

export interface QuestHook {
  on: HookEvent;
  target?: string;
  conditions?: Condition[];
  actions: Action[];
  once?: boolean;
}

export interface QuestDef {
  id: string;
  name: string;
  category: 'main' | 'side' | 'faction' | 'misc';
  stages: QuestStageDef[];
  hooks?: QuestHook[];
}

// ───────────────────────────── World ─────────────────────────────
export type PropKind =
  | 'mushroomTree' | 'mushroomSmall' | 'deadTree' | 'shrub' | 'rock' | 'boulder'
  | 'saltCrystal' | 'bone' | 'ribArch' | 'vertebra' | 'grass' | 'kelp' | 'reed'
  | 'glowcap' | 'saltbloom' | 'bloodmoss' | 'pale-reed' | 'wreck' | 'pine';

export interface RegionDef {
  id: string;
  name: string;
  center: [number, number];
  baseHeight: number;
  heightAmp: number;
  roughness: number;          // noise frequency multiplier
  colors: [number, number, number]; // low, mid, high ground colours
  fogColor: number;
  fogNear: number;
  fogFar: number;
  props: { kind: PropKind; density: number }[]; // density = count per 10,000 m²
  spawns: { creature: string; weight: number }[];
  spawnCount: number;
  dreamrot?: number;          // lucidity drain per game-minute
  ambience: 'shore' | 'salt' | 'weald' | 'ribs' | 'heart';
}

export interface SettlementDef {
  id: string;
  name: string;
  center: [number, number];
  radius: number;             // flattened area
  height?: number;            // force ground height
}

export type BuildingStyle = 'hut' | 'stone' | 'tent' | 'tower' | 'bone' | 'shrine' | 'tavern' | 'fort' | 'roost' | 'crystal' | 'stump' | 'cave';

export interface BuildingDef {
  id: string;
  style: BuildingStyle;
  pos: [number, number];
  yaw?: number;
  size: [number, number, number];   // width, depth, height
  interior?: string;                // interior cell id; a door is placed on the front (+z local) face
  door?: { locked?: number; key?: string };
  color?: number;
}

export type FurnitureKind =
  | 'bed' | 'table' | 'chair' | 'shelf' | 'barrel' | 'crate' | 'chest' | 'counter'
  | 'hearth' | 'altar' | 'rug' | 'candles' | 'pillar' | 'bookcase' | 'anvil'
  | 'alembic' | 'netpile' | 'bones' | 'sarcophagus' | 'pew' | 'brazier' | 'urn';

export interface FurnitureDef {
  kind: FurnitureKind;
  pos: [number, number];
  yaw?: number;
  container?: string;             // container id if lootable
}

export interface InteriorDef {
  id: string;
  name: string;
  style: 'wood' | 'stone' | 'cave' | 'tent' | 'temple' | 'crypt';
  size: [number, number];         // width (x), depth (z); room centred on 0,0
  height: number;
  ambient: number;                // ambient light colour
  lights: { pos: [number, number]; color: number; intensity?: number }[];
  furniture: FurnitureDef[];
  exit: { pos: [number, number]; yaw: number }; // where the player appears on entry; the exit door sits behind
  dungeon?: DungeonGenDef;        // if present, layout is procedural
  dreamrot?: number;
  bed?: boolean;                  // player may sleep here (owned beds count as rented via vars)
}

export interface DungeonGenDef {
  seed: number;
  rooms: number;
  theme: 'crypt' | 'cave' | 'salt' | 'heart';
  creatures: { creature: string; weight: number }[];
  creatureCount: number;
  loot: { item: string; weight: number }[];
  boss?: { creature: string; tag: string };
  bossLoot?: string[];            // items in the final room chest
  valve?: string;                 // container id of a heart-valve placed in the boss room (activate hook)
  heartCore?: string;             // container id of the Sleeper's heart placed in the boss room (activate hook)
}

export interface ContainerDef {
  id: string;
  name: string;
  cell: string;
  pos: [number, number];
  yaw?: number;
  model: 'chest' | 'barrel' | 'crate' | 'sack' | 'urn' | 'corpse' | 'valve' | 'heart' | 'none';
  items: { item: string; count: number }[];
  gold?: number;
  owner?: string;                 // npc id or faction id → taking is theft
  locked?: number;                // lock level 1..100 (lockpick/Security later; key opens)
  key?: string;
}

export interface ItemPlacement {
  id: string;
  item: string;
  count?: number;
  cell: string;
  pos: [number, number];
  y?: number;                     // height offset above ground
  owner?: string;
}

export interface TriggerArea {
  id: string;
  cell: string;
  pos: [number, number];
  radius: number;
}

export interface TravelPoint {
  id: string;
  name: string;
  cell: string;
  pos: [number, number];
  yaw: number;
}

export interface SpawnPoint {
  id: string;
  creature: string;
  cell: string;
  pos: [number, number];
  tag?: string;                   // unique tag for quests (never respawns)
  count?: number;
  respawn?: boolean;
}

export interface BookDef {
  id: string;
  title: string;
  author?: string;
  pages: string[];                // each page is plain text; blank line = paragraph
}
