/**
 * UNWAKING — quests (Act I main quest + v1 side quests).
 *
 * Stage numbers are monotonic: a 'stage' action only ever moves a quest forward.
 * Rewards, item hand-ins and Ledger verses live in stage `actions`, so they run exactly once
 * when the stage is entered, whichever dialogue line or hook caused it.
 *
 * Vars introduced here (global numeric, default 0):
 *   mq01_saw_wreck         1 once the player has walked onto the Grey Mercy wreck site
 *   mq_found_log           1 once the player picked up the Grey Mercy logbook (Act II hook)
 *   mq_read_log            1 once the logbook has been read (Act II hook)
 *   mq_read_ledger         1 once the Warden Salt Ledger has been read (Act II hook)
 *   mq_log_fate            1 = logbook handed to Iselde, 2 = player claimed it was lost (set in dialogue)
 *   mq02_named             1 = player falsely named Ashka Nul to Iselde (set in dialogue)
 *   mq_allegiance          1 Hollowkin / 2 Wardens / 3 Choir / 4 refused all (set by MQ04 stages)
 *   sq_nets_drowned_kills  salt crawlers killed while Tobin's quest is active
 */
import type { Action, CompareOp, Condition, QuestDef } from './types';

const MQ1 = 'mq01_washed_ashore';
const MQ2 = 'mq02_tithes_mark';
const MQ3 = 'mq03_dreamless';
const MQ4 = 'mq04_three_voices';
const NETS = 'sq_nets_drowned';
const FANG = 'sq_fang_light';
const DEBT = 'sq_smugglers_debt';
const HYMN = 'sq_lost_hymn';

const st = (quest: string, op: CompareOp, value: number): Condition => ({ type: 'stage', quest, op, value });
const vr = (name: string, op: CompareOp, value: number): Condition => ({ type: 'var', name, op, value });
const go = (quest: string, stage: number): Action => ({ type: 'stage', quest, stage });
const ledger = (text: string, weight: number): Action => ({ type: 'ledger', text, weight });
const msg = (text: string): Action => ({ type: 'message', text });

export const QUESTS: QuestDef[] = [
  // ───────────────────────────── MAIN QUEST, ACT I ─────────────────────────────
  {
    id: MQ1, name: 'Washed Ashore', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'I woke in a fisher\'s hut that smells of smoke and herring. An old woman, Old Maren, says she pulled me out of the surf after the prison ship Grey Mercy broke apart off the coast. Nobody else came ashore. I should speak with her.',
      },
      {
        stage: 20,
        journal: 'Maren has told me what I am: a Tithe, a convict shipped across the Grey Sea to dig the island\'s red salt. Tithes must register with the Salt Wardens in Ribhold, the city inside the great ribcage far to the north. I can follow the coast road east and then the old road north around the Heartwound (around, never through), or pay Moth-Rider Iru at the roost on the east edge of Brinewick to fly me there. Maren gave me my water-stained Tithe Writ and ten coins. She mentioned Warden Dace, posted here in Brinewick, and the wreck of the Grey Mercy on the beach east of the dock.',
        actions: [{ type: 'giveItem', item: 'misc_tithe_writ' }, { type: 'giveGold', amount: 10 }],
      },
      {
        stage: 30,
        journal: 'I found the wreck of the Grey Mercy on the beach east of the dock. Her timbers lie open on the sand like ribs, too small to be the Sleeper\'s. It is a strange thing to stand over the place where I should have died. I should still go north to Ribhold and register.',
      },
      {
        stage: 100, finish: true,
        journal: 'I presented myself to Warden-Captain Iselde Varr in the Warden Hall at Ribhold, and I am registered: a number in a Warden ledger. Twenty years\' labour, Vhal. The sea gave me back, and the Concordat has counted me again.',
      },
    ],
    hooks: [
      {
        on: 'enterArea', target: 'area_wreck', once: true,
        actions: [
          { type: 'setVar', name: 'mq01_saw_wreck', value: 1 },
          msg('The Grey Mercy lies gutted on the sand, her ribs open to the gulls. Somewhere in there is the place where you should have died.'),
        ],
      },
      { on: 'enterArea', target: 'area_wreck', conditions: [st(MQ1, '=', 20)], actions: [go(MQ1, 30)] },
      {
        on: 'pickup', target: 'book_grey_mercy_log', once: true,
        actions: [
          { type: 'setVar', name: 'mq_found_log', value: 1 },
          { type: 'topic', topic: 'grey_mercy' },
          msg('A ship\'s logbook, swollen with seawater. Several pages have been torn out. Not by the sea.'),
        ],
      },
      {
        on: 'pulse', once: true, conditions: [st(MQ1, '<', 100)],
        actions: [msg('The ground thumps once beneath you, like a fist brought down on a table. Dawn. The Pulse.')],
      },
    ],
  },

  {
    id: MQ2, name: 'The Tithe\'s Mark', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'Iselde Varr is not satisfied that the Grey Mercy was simply lost to the Pulse. Hollowkin were seen on the strand the night she sank, and "ships do not simply fall apart." She has ordered me west to Sporewell, the Hollowkin camp in the Mycelweald, to question Seer Ashka Nul about the sinking. Her words: "Bring me a name."',
      },
      {
        stage: 20,
        journal: 'Seer Ashka Nul swears the Hollowkin did not sink the Grey Mercy. They only watched from the strand, because the moths were screaming. Then she looked at me for a long time and said something stranger: that I do not dream. That the Sleeper cannot see me. She called me Unwaking. I should report to Iselde Varr in Ribhold.',
      },
      {
        stage: 50,
        journal: 'I made my report to Iselde Varr. She laughed at the word Unwaking and called it moth-witch poetry, but she did not laugh for long, and she got her answer from me one way or another. She has offered me a place among the Salt Wardens.',
      },
      {
        stage: 100, finish: true,
        journal: 'As far as Warden-Captain Iselde Varr is concerned, the matter of the Grey Mercy is closed. I am not sure it is closed as far as I am.',
      },
    ],
    hooks: [
      {
        on: 'enterArea', target: 'area_sporewell', once: true, conditions: [st(MQ2, '=', 10)],
        actions: [msg('Spore-light drifts between pale tents. Somewhere among them is Seer Ashka Nul.')],
      },
      { on: 'read', target: 'grey_mercy_log', once: true, actions: [{ type: 'setVar', name: 'mq_read_log', value: 1 }] },
      { on: 'read', target: 'wardens_ledger', once: true, actions: [{ type: 'setVar', name: 'mq_read_ledger', value: 1 }] },
    ],
  },

  {
    id: MQ3, name: 'Dreamless', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'Ashka Nul says the Sleeper\'s sight is the dream itself, and I walk through it unseen. She wants the Tuning Bone, cut long ago from the Sleeper\'s own ear, out of the Ossuary of the First Rib: north-east of Sporewell, where the Mycelweald meets the Ribspine, a door in the foot of a giant vertebra. The door is locked; the Ossuary key opens it. Only one who does not dream can hear what the bone hears.',
      },
      {
        stage: 20,
        journal: 'I am inside the Ossuary of the First Rib. The walls are bone, the air is cold, and something deep inside is humming. The Tuning Bone will be in the deepest room.',
      },
      {
        stage: 30,
        journal: 'The Ossuary Warden, a guardian stitched together from rib-bone and old prayers, has fallen. Whatever it guarded is mine to take.',
      },
      {
        stage: 40,
        journal: 'I have the Tuning Bone. When I pressed it to my ear I heard a heartbeat, slow and enormous, under the whole island. The bone is cold until I hold it, and then it is warm as skin, and when I set it down it is somehow in my coat again. I should take it to Ashka Nul. I doubt she will be the only one who wants it.',
        actions: [go(MQ4, 10)],
      },
      {
        stage: 100, finish: true,
        journal: 'The Tuning Bone has chosen its ear, and the ear is mine. The Ossuary is behind me. Whatever I listen for now, I listen for it on purpose.',
      },
    ],
    hooks: [
      {
        on: 'enterArea', target: 'area_ossuary', once: true,
        conditions: [{ type: 'any', conds: [st(MQ3, '=', 10), st(HYMN, '=', 10)] }],
        actions: [msg('A door of green bronze is set into the foot of a vertebra the size of a house. The bone around it is warm to the touch.')],
      },
      { on: 'enterCell', target: 'dng_ossuary', conditions: [st(MQ3, '=', 10)], actions: [go(MQ3, 20)] },
      { on: 'kill', target: 'ossuary_warden', conditions: [st(MQ3, '>=', 10)], actions: [go(MQ3, 30)] },
      { on: 'pickup', target: 'misc_tuning_bone', conditions: [st(MQ3, '>=', 10)], actions: [go(MQ3, 40)] },
      {
        on: 'pickup', target: 'misc_tuning_bone', once: true,
        actions: [
          msg('The forked bone is cold as deep water. You lift it to your ear without meaning to. Under everything, something vast is beating.'),
          { type: 'lucidity', amount: -5 },
        ],
      },
    ],
  },

  {
    id: MQ4, name: 'Three Voices', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'Word of the Tuning Bone has travelled faster than I have. Seer Ashka Nul in Sporewell, Warden-Captain Iselde Varr in Ribhold and Cantor-Mother Ysolde of the Choir each want it. Not the bone itself (it will not leave me, and only the Unwaking can hear it) but my ear, and what I hear with it. I should speak to each of them about the Tuning Bone and decide whose voice I will listen for. Or nobody\'s.',
        actions: [{ type: 'topic', topic: 'tuning_bone' }],
      },
      {
        stage: 20,
        journal: 'I swore to listen for the Hollowkin. Ashka Nul means for me to follow the heartbeat to the valves that seal the Heart Gate, open them, and let the Sleeper wake. She gave me the Amulet of the Lidless and called me kin.',
        actions: [
          { type: 'setVar', name: 'mq_allegiance', value: 1 },
          { type: 'joinFaction', faction: 'hollowkin' },
          { type: 'giveItem', item: 'amulet_lidless' },
          ledger('You lent your silence to the dreamers, so that a sleeping god might one day open its eyes.', 0),
        ],
      },
      {
        stage: 30,
        journal: 'I swore to listen for the Salt Wardens. Iselde Varr means for me to lead her sappers to the heart beneath the Heartwound, the richest dreamsalt seam there will ever be. She gave me her old Warden\'s Blade and two hundred coins, and called me useful. From her, that is practically warmth.',
        actions: [
          { type: 'setVar', name: 'mq_allegiance', value: 2 },
          { type: 'joinFaction', faction: 'wardens' },
          { type: 'giveItem', item: 'warden_blade' },
          { type: 'giveGold', amount: 200 },
          ledger('You sold the sound of a god\'s heartbeat to the people who keep the scales.', 0),
        ],
      },
      {
        stage: 40,
        journal: 'I swore to listen for the Choir of the Long Breath. Cantor-Mother Ysolde means for me to find where the heart beats hardest, so the Choir can sing it back into its long sleep, forever if they must. She gave me her old Choir Staff and taught me the Choir Blessing.',
        actions: [
          { type: 'setVar', name: 'mq_allegiance', value: 3 },
          { type: 'joinFaction', faction: 'choir' },
          { type: 'giveItem', item: 'choir_staff' },
          { type: 'addSpell', spell: 'spell_choir_blessing' },
          ledger('You promised to sing a god a lullaby that never ends.', 0),
        ],
      },
      {
        stage: 50,
        journal: 'I refused all three. Hollowkin, Warden and Choir each wanted my ear, and I have kept it. Whatever the heartbeat leads me to, I will decide alone what to do when I get there.',
        actions: [
          { type: 'setVar', name: 'mq_allegiance', value: 4 },
          ledger('Three voices called your name, and you walked on alone, listening to something none of them could hear.', 0),
        ],
      },
      {
        stage: 100, finish: true,
        journal: 'The choice is made, and the Tuning Bone hums against my ribs. Every dawn now the Pulse comes a little harder, and the heartbeat in the bone comes a little louder, as if something far below has noticed that someone is listening. The island is not finished with me.\n\n(End of Act I. The story continues.)',
        actions: [
          go(MQ3, 100),
          msg('Far beneath your feet, something enormous turns over in its sleep.'),
        ],
      },
    ],
    hooks: [
      {
        on: 'pulse', once: true, conditions: [st(MQ4, '>=', 100)],
        actions: [
          msg('The Pulse comes harder this dawn. In your coat, the Tuning Bone beats once, a heartbeat behind the island.'),
          { type: 'lucidity', amount: -5 },
        ],
      },
    ],
  },

  // ───────────────────────────── SIDE QUESTS ─────────────────────────────
  {
    id: NETS, name: 'Nets of the Drowned', category: 'side',
    stages: [
      {
        stage: 10,
        journal: 'Tobin Gull, a Brinewick fisherman, has lost one net too many to the salt crawlers nesting on the strand west of the dock. I agreed to kill three of them. He says to strike where the shell meets the leg.',
      },
      {
        stage: 20,
        journal: 'Three salt crawlers lie cracked open on the strand. I should tell Tobin Gull his nets are safe, for now.',
      },
      {
        stage: 100, finish: true,
        journal: 'Tobin paid me twenty-five coins and three of his best smoked herring. His nets are whole. He will have to find something new to complain about.',
        actions: [
          { type: 'giveGold', amount: 25 },
          { type: 'giveItem', item: 'smoked_herring', count: 3 },
          ledger('You mended a poor man\'s nets with a spear, and asked for nothing but herring.', 1),
        ],
      },
    ],
    hooks: [
      // Order matters: the "third kill" hook is checked before the counting hook, so this works whether
      // the engine evaluates hooks sequentially or checks all conditions before running actions.
      {
        on: 'kill', target: 'salt_crawler', conditions: [st(NETS, '=', 10), vr('sq_nets_drowned_kills', '>=', 2)],
        actions: [{ type: 'setVar', name: 'sq_nets_drowned_kills', value: 3 }, go(NETS, 20)],
      },
      {
        on: 'kill', target: 'salt_crawler', conditions: [st(NETS, '=', 10), vr('sq_nets_drowned_kills', '<', 2)],
        actions: [{ type: 'addVar', name: 'sq_nets_drowned_kills', amount: 1 }, msg('One less crawler for Tobin\'s nets.')],
      },
    ],
  },

  {
    id: FANG, name: 'Light for the Fang', category: 'side',
    stages: [
      {
        stage: 10,
        journal: 'Wenna Lisk keeps the Fang Light, a lighthouse built inside a titan\'s tooth west along the beach from Brinewick. The lamp burns glowcap oil and she is nearly out, and she cannot leave the lamp to fetch more. I agreed to bring her four glowcaps from the Mycelweald, out west. Thessaly Moth in Sporewell may sell them.',
      },
      {
        stage: 20,
        journal: 'I have four glowcaps. Wenna Lisk will be glad to see them; the Fang Light is west along the beach from Brinewick.',
      },
      {
        stage: 100, finish: true,
        journal: 'Wenna fed my glowcaps to the lamp, and the Fang Light burns green-white over the Grey Sea again. She gave me two Waking Draughts and thirty coins. Somewhere out there, a ship that would have found the rocks will find the dock instead.',
        actions: [
          { type: 'takeItem', item: 'ing_glowcap', count: 4 },
          { type: 'giveItem', item: 'potion_waking', count: 2 },
          { type: 'giveGold', amount: 30 },
          ledger('You fed a starving lamp, and ships you will never see came safely home.', 1),
        ],
      },
    ],
    hooks: [
      {
        on: 'pickup', target: 'ing_glowcap',
        conditions: [st(FANG, '=', 10), { type: 'item', item: 'ing_glowcap', op: '>=', value: 4 }],
        actions: [go(FANG, 20)],
      },
    ],
  },

  {
    id: DEBT, name: 'Smuggler\'s Debt', category: 'side',
    stages: [
      {
        stage: 10,
        journal: 'Pell Sorrowby, a "net-mender" in Brinewick who is very obviously a smuggler of the Quiet Hands, wants me to recover a satchel of dreamsalt stolen from one of his runners. The bandits camp at Cracked Spire, out on the Redsalt Pans to the north-east, north of the Saltworks. The satchel is in their strongbox, and the bandit leader carries the key. Pell wants it back unopened, and will pay a hundred coins.',
      },
      {
        stage: 15,
        journal: 'The leader of the Cracked Spire bandits is dead. The strongbox key should be on the body.',
      },
      {
        stage: 20,
        journal: 'I have the smugglers\' satchel: oilcloth, heavy with red crystals, stitched with a little hand. Pell Sorrowby is waiting for it in Brinewick. The Salt Wardens (Warden Dace, Iselde Varr, or Foreman Gruss at the Saltworks) would pay to see it too. Or I could keep the salt, and tell Pell it was already gone.',
      },
      {
        stage: 100, finish: true,
        journal: 'I returned the satchel to Pell Sorrowby with its seal unbroken. He paid me a hundred coins and seemed honestly surprised that I had kept my word. He says that if I want steady work, I could join the Quiet Hands.',
        actions: [
          { type: 'takeItem', item: 'misc_dreamsalt_satchel' },
          { type: 'giveGold', amount: 100 },
          ledger('You carried a thief\'s salt home unopened, and kept a promise no law would have held you to.', 1),
        ],
      },
      {
        stage: 110, finish: true,
        journal: 'I handed the smuggled dreamsalt to the Salt Wardens for a fifty-coin finder\'s fee. Pell Sorrowby will hear of it. In Brinewick everyone hears everything, quietly.',
        actions: [
          { type: 'takeItem', item: 'misc_dreamsalt_satchel' },
          { type: 'giveGold', amount: 50 },
          { type: 'disposition', amount: -60, npc: 'pell' },
          ledger('You sold a stranger\'s trust to the chain for fifty coins.', -1),
        ],
      },
      {
        stage: 120, finish: true,
        journal: 'I told Pell Sorrowby the bandits had already sold his dreamsalt. He thanked me for looking. Later I split the satchel open and kept five crystals of red salt. They are heavier than they look.',
        actions: [
          { type: 'takeItem', item: 'misc_dreamsalt_satchel' },
          { type: 'giveItem', item: 'ing_dreamsalt', count: 5 },
          ledger('You looked a man in the eye, lied, and pocketed the red salt of his ruin.', -2),
        ],
      },
    ],
    hooks: [
      {
        on: 'enterArea', target: 'area_bandit_camp', once: true,
        conditions: [{ type: 'any', conds: [st(DEBT, '=', 10), st(DEBT, '=', 15)] }],
        actions: [msg('Smoke, red dust and rough laughter. Cracked Spire Camp huddles under a salt spire split down the middle.')],
      },
      { on: 'kill', target: 'bandit_leader', conditions: [st(DEBT, '=', 10)], actions: [go(DEBT, 15)] },
      { on: 'pickup', target: 'misc_dreamsalt_satchel', conditions: [st(DEBT, '<', 20)], actions: [go(DEBT, 20)] },
    ],
  },

  {
    id: HYMN, name: 'The Lost Hymn', category: 'side',
    stages: [
      {
        stage: 10,
        journal: 'Cantor-Mother Ysolde of the Choir has asked me to recover the Hymn of the First Sleep, buried with the first singers in the Ossuary of the First Rib, north-east of Sporewell where the Mycelweald meets the Ribspine. Something guards the dead there.',
      },
      {
        stage: 20,
        journal: 'I found the Hymn of the First Sleep among the bones of the Ossuary of the First Rib. Cantor-Mother Ysolde will want it; she waits in the Chapel of the Long Breath, in Ribhold.',
      },
      {
        stage: 100, finish: true,
        journal: 'I returned the Hymn of the First Sleep to Cantor-Mother Ysolde. She wept a little, and then she sang it, and the whole chapel seemed to breathe out. She has welcomed me into the Choir of the Long Breath as a Listener, taught me the Choir Blessing, and given me fifty coins for the road.',
        actions: [
          { type: 'takeItem', item: 'book_hymn_first_sleep' },
          { type: 'joinFaction', faction: 'choir' },
          { type: 'addSpell', spell: 'spell_choir_blessing' },
          { type: 'giveGold', amount: 50 },
          ledger('You carried a dead choir\'s song up out of the dark, and the living sang it.', 1),
        ],
      },
    ],
    hooks: [
      { on: 'pickup', target: 'book_hymn_first_sleep', conditions: [st(HYMN, '<', 20)], actions: [go(HYMN, 20)] },
      {
        on: 'read', target: 'hymn_first_sleep', once: true,
        actions: [msg('The old words hum in your teeth as you read them. Your thoughts settle like silt.'), { type: 'lucidity', amount: 10 }],
      },
    ],
  },
];

export const QUEST_BY_ID: Record<string, QuestDef> = Object.fromEntries(QUESTS.map((q) => [q.id, q]));
