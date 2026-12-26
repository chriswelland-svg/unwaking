/**
 * UNWAKING — ACT II quests. Appended to QUESTS by the engine.
 *
 *   mq05_the_listening   The Listening        Tuning Bone at the Heart Gate → three valves → the Gate breathes
 *   mq06_valve_salt      The Saltvein         valve of blood (east, crimson spires north of the Saltworks)
 *   mq07_valve_weald     The Rootdeep         valve of flesh (far west of the Mycelweald)
 *   mq08_valve_ribs      The Marrow Vault     valve of bone (Choir-sealed, east of Ribhold; key_marrow_vault)
 *   mq09_grey_mercy      What the Sea Kept    Captain Hesse, Strake's ledger, three buyers
 *   mq10_long_breath     The Long Breath      ACT III STUB (single stage, no finish)
 *   sq_drowned_crew      The Drowned Crew     Old Maren: lay three drowned sailors to rest
 *
 * Hook order matters: the engine checks and runs hooks one at a time, in array order, so a hook that advances a
 * stage is listed AFTER any hook (on the same event) that tests the stage it is about to change.
 *
 * Vars introduced in Act II (global numeric, default 0):
 *   heartgate_state          1 once all three valves are tuned (the Heart Gate breathes; its built-in
 *                            "will not open" message stops and the activate hooks below take over)
 *   valve_salt               1 loosened / 2 tightened  (Saltvein)
 *   valve_weald              1 loosened / 2 tightened  (Rootdeep)
 *   valve_ribs               1 loosened / 2 tightened  (Marrow Vault)
 *   mq05_reward_ashka        1 once Ashka has rewarded a mostly-loosened outcome   (dialogue)
 *   mq05_reward_iselde       1 once Iselde has rewarded a mostly-loosened outcome  (dialogue)
 *   mq05_reward_ysolde       1 once Ysolde has rewarded a mostly-tightened outcome (dialogue)
 *   mq08_key_given           1 once Ysolde has handed over key_marrow_vault        (dialogue)
 *   mq09_hesse_met           1 after Captain Hesse's first-meeting greeting        (dialogue)
 *   mq09_hesse_fate          1 told to flee · 2 threatened for the key · 3 killed
 *   mq09_hesse_tidied        1 if Iselde had Hesse removed after she got the ledger
 *   mq_mercy                 1 ledger to Ysolde (Iselde exposed) · 2 to Iselde (burned) · 3 to Pell (blackmail)
 *   sq_drowned_crew_kills    drowned sailors laid to rest while Maren's quest is active
 * Act I vars read here: mq_allegiance, mq_read_log.
 */
import type { Action, CompareOp, Condition, DialogueChoice, QuestDef, QuestHook } from '../types';

const MQ4 = 'mq04_three_voices';
const MQ5 = 'mq05_the_listening';
const MQ6 = 'mq06_valve_salt';
const MQ7 = 'mq07_valve_weald';
const MQ8 = 'mq08_valve_ribs';
const MQ9 = 'mq09_grey_mercy';
const MQ10 = 'mq10_long_breath';
const DROWN = 'sq_drowned_crew';

const BONE = 'misc_tuning_bone';
const LEDGER = 'misc_auditor_ledger';
const HESSE = 'captain_hesse';
const FATE = 'mq09_hesse_fate';
const TIDIED = 'mq09_hesse_tidied';
const KILLS = 'sq_drowned_crew_kills';
const SALT = 'valve_salt';
const WEALD = 'valve_weald';
const RIBS = 'valve_ribs';
const HEART = 'heartgate_state';

// ── helpers ──
const st = (quest: string, op: CompareOp, value: number): Condition => ({ type: 'stage', quest, op, value });
const vr = (name: string, op: CompareOp, value: number): Condition => ({ type: 'var', name, op, value });
const done = (quest: string): Condition => ({ type: 'questDone', quest });
const not = (cond: Condition): Condition => ({ type: 'not', cond });
const any = (...conds: Condition[]): Condition => ({ type: 'any', conds });
const all = (...conds: Condition[]): Condition => ({ type: 'all', conds });
const area = (id: string): Condition => ({ type: 'area', area: id });
const dead = (target: string): Condition => ({ type: 'dead', target });
const lacks = (item: string): Condition => ({ type: 'item', item, op: '<', value: 1 });
const go = (quest: string, stage: number): Action => ({ type: 'stage', quest, stage });
const setVar = (name: string, value: number): Action => ({ type: 'setVar', name, value });
const msg = (text: string): Action => ({ type: 'message', text });
const ledger = (text: string, weight: number): Action => ({ type: 'ledger', text, weight });
const disp = (npc: string, amount: number): Action => ({ type: 'disposition', npc, amount });
const lucid = (amount: number): Action => ({ type: 'lucidity', amount });

/** All three valves tuned, one way or the other. */
const ALL_TUNED = all(vr(SALT, '>', 0), vr(WEALD, '>', 0), vr(RIBS, '>', 0));
/** At least two of the three valves set to `v` (1 loosened, 2 tightened). */
const twoOf = (v: number): Condition => any(
  all(vr(SALT, '=', v), vr(WEALD, '=', v)), all(vr(SALT, '=', v), vr(RIBS, '=', v)), all(vr(WEALD, '=', v), vr(RIBS, '=', v)),
);
const MOSTLY_LOOSE = twoOf(1);
const MOSTLY_TIGHT = twoOf(2);

// ── Tuning Bone directions (valve positions copied from act2/world2.ts › VALVES) ──
const TO_VALVES: Action = {
  type: 'direction',
  targets: [
    { pos: [340, 160], name: 'the Saltvein', conditions: [vr(SALT, '=', 0)] },
    { pos: [-380, -60], name: 'the Rootdeep', conditions: [vr(WEALD, '=', 0)] },
    { pos: [150, -340], name: 'the Marrow Vault', conditions: [vr(RIBS, '=', 0)] },
  ],
  text: 'You press the Tuning Bone to your ear. Under the slow thunder of the heart, a thinner hum tugs at you from the {dir}: {name}, {dist}.',
  none: 'You press the Tuning Bone to your ear. The three valves are quiet now, each in its own way. Only the heart is left, and the heart is breathing.',
};

const TO_HEART: Action = {
  type: 'direction',
  targets: [{ pos: [0, 0], name: 'the Heart Gate' }],
  text: 'You press the Tuning Bone to your ear. The heartbeat is everywhere, but it is loudest to the {dir}, {dist}: {name}. Go there, and listen.',
};

const HEARD_THREE =
  'You press the Tuning Bone to the Heart Gate. The heartbeat floods your skull, slow as tides, and under it three thinner hums answer from three far places: east, west, north-east. Three valves. Three doors in a god.';

// ── The Heart Gate, once it breathes (heartgate_state = 1) ──
const leaveGate: DialogueChoice = {
  text: 'Leave it.',
  response: 'You step back. Behind you the Gate breathes out, and the fog of the Heartwound leans after you a little way, and then lets you go.',
};

const GATE_WIDE: Action = {
  type: 'prompt', title: 'The Heart Gate',
  text: 'The Heart Gate is breathing. Its seams part a hand\'s breadth with every breath, slow as tides, and warm air rolls over you smelling of salt and rot and old bone. Through the gap: red dark, and a sound like a city asleep. Each breath is a little deeper than the last.',
  choices: [
    {
      text: 'Press your ear to the seam.',
      response: 'The heartbeat is enormous here, and quicker than you have ever heard it. Something behind the Gate is turning over, the way a sleeper turns just before the eyes open. It does not know you are here. It cannot. You are the one thing on Vhal it cannot see.',
    },
    {
      text: 'Try to force the seam wider.', actions: [lucid(-5)],
      response: 'You get your fingers into the seam as it opens, and pull. The bone is warm and gives like flesh, and for a moment the dream pours over your hands like hot water. Then the Gate breathes in, and the seam closes, gently, the way a hand closes over a coin. Not yet. Not for you. Not yet.',
    },
    leaveGate,
  ],
};

const GATE_SHALLOW: Action = {
  type: 'prompt', title: 'The Heart Gate',
  text: 'The Heart Gate is breathing, but shallowly, like a sleeper under a heavy blanket. Its seams part a finger\'s width and close again. The air that seeps out is cool and smells of candle wax and old stone. Far off, very faintly, someone is singing the long note.',
  choices: [
    {
      text: 'Press your ear to the seam.',
      response: 'The heartbeat is slow here, slower than you have ever heard it, deep in its long sleep. Under it the three valves hum, each shut fast, each a lullaby sung in iron. Whatever lies behind the Gate is dreaming of nothing at all.',
    },
    {
      text: 'Try to force the seam wider.', actions: [lucid(-5)],
      response: 'You work your fingers into the seam and pull. The bone does not give. It is cold, and patient, and it breathes in without you. Not yet. Perhaps not ever. Not yet.',
    },
    leaveGate,
  ],
};

// ── Valve quests share one shape; this builds their activate hooks and prompt ──
interface ValveSpec {
  quest: string;
  varName: string;
  boss: string;        // creature id == boss spawn tag
  valve: string;       // container id (model 'valve')
  title: string;
  prompt: string;
  loosened: string;    // prompt response
  tightened: string;   // prompt response
  loosenVerse: string;
  tightenVerse: string;
  guarded: string;     // activate while the guardian lives
  open: string;        // activate after loosening
  shut: string;        // activate after tightening
}

const NOT_YET = 'It clenches and unclenches like something breathing in its sleep. Whatever it wants of you, you do not yet know how to give it.';

const valveHooks = (v: ValveSpec): QuestHook[] => {
  const guardianDown = any(st(v.quest, '>=', 30), dead(v.boss));
  return [
    { on: 'activate', target: v.valve, conditions: [not(guardianDown)], actions: [msg(v.guarded)] },
    { on: 'activate', target: v.valve, conditions: [guardianDown, not(done(MQ4))], actions: [msg(NOT_YET)] },
    {
      on: 'activate', target: v.valve, conditions: [guardianDown, done(MQ4), vr(v.varName, '=', 0)],
      actions: [{
        type: 'prompt', title: v.title, text: v.prompt,
        choices: [
          {
            text: 'Loosen it. Let the dream run. (The Hollowkin and the Wardens want this.)',
            actions: [
              setVar(v.varName, 1),
              disp('ashka', 10), disp('iselde', 10), disp('ysolde', -15),
              ledger(v.loosenVerse, 0), lucid(-10),
              go(v.quest, 100),
            ],
            response: v.loosened,
          },
          {
            text: 'Tighten it. Seal the seam. (The Choir wants this.)',
            actions: [
              setVar(v.varName, 2),
              disp('ysolde', 10), disp('ashka', -15), disp('iselde', -10),
              ledger(v.tightenVerse, 0), lucid(5),
              go(v.quest, 110),
            ],
            response: v.tightened,
          },
          { text: 'Leave it for now.', response: 'You take your hands away. The valve goes on clenching and unclenching, patient as a heart.' },
        ],
      }],
    },
    { on: 'activate', target: v.valve, conditions: [vr(v.varName, '=', 1)], actions: [msg(v.open)] },
    { on: 'activate', target: v.valve, conditions: [vr(v.varName, '=', 2)], actions: [msg(v.shut)] },
  ];
};

/** Approach + entry + guardian hooks shared by the three valve quests. */
const approachHooks = (quest: string, areaId: string, cell: string, boss: string, areaMsg: string, cellMsg: string): QuestHook[] => [
  { on: 'enterArea', target: areaId, once: true, actions: [msg(areaMsg)] },
  { on: 'enterArea', target: areaId, conditions: [st(quest, '>=', 10), st(quest, '<', 15)], actions: [go(quest, 15)] },
  { on: 'enterCell', target: cell, once: true, actions: [msg(cellMsg)] },
  { on: 'enterCell', target: cell, conditions: [st(quest, '>=', 10), st(quest, '<', 20)], actions: [go(quest, 20)] },
  { on: 'kill', target: boss, conditions: [done(MQ4), st(quest, '<', 30)], actions: [go(quest, 30)] },
];

/** When the third valve is tuned (whichever it is), The Listening completes. */
const allTunedHook = (target: string): QuestHook => ({
  on: 'stage', target, conditions: [ALL_TUNED, st(MQ5, '<', 100)], actions: [go(MQ5, 100)],
});

export const QUESTS2: QuestDef[] = [
  // ───────────────────────────── MAIN QUEST, ACT II ─────────────────────────────
  {
    id: MQ5, name: 'The Listening', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'Every dawn the Pulse comes harder, and the Tuning Bone beats a heartbeat behind it, as if it were trying to tell me something. Whoever I listen for, the work begins the same way: I must go down into the Heartwound to the Heart Gate, the sealed door of bone over the Sleeper\'s heart, and listen there. (I should use the Tuning Bone when I stand before the Gate.)',
      },
      {
        stage: 20,
        journal: 'At the Heart Gate I pressed the Tuning Bone to the bone of the door. Under the great slow beat of the heart, three thinner hums answered, like three people in three far rooms humming the same note. One came from the east, a little south: the Saltvein, among the crimson spires north of the Saltworks. One came from the far west of the Mycelweald: the Rootdeep. One came from the north-east, east of Ribhold, where the Choir sealed the Marrow Vault. These are the valves that hold the Heart Gate shut. Each can be loosened, to let the dream run, or tightened, to seal it. Wherever I stand, the bone will hum toward the nearest valve I have not yet tuned, if I use it.',
        actions: [
          go(MQ6, 10), go(MQ7, 10), go(MQ8, 10),
          { type: 'topic', topic: 'valves' }, { type: 'topic', topic: 'saltvein' },
          { type: 'topic', topic: 'rootdeep' }, { type: 'topic', topic: 'marrow_vault' },
          lucid(-5),
        ],
      },
      {
        stage: 100, finish: true,
        journal: 'The third valve is tuned, and the Heart Gate has answered. I felt it through the Tuning Bone from wherever I stood: one long, slow breath, in and out, the first the Gate has taken in a thousand years. What the island becomes now depends on what I did at each valve, and on whom I did it for.',
        actions: [
          setVar(HEART, 1),
          msg('Far beneath your feet, the Heart Gate breathes in. And out.'),
          go(MQ10, 10),
        ],
      },
    ],
    hooks: [
      // Start: the first dawn or rest after Three Voices (the allegiance leader can also start it in dialogue).
      {
        on: 'pulse', once: true, conditions: [done(MQ4), st(MQ5, '=', 0)],
        actions: [go(MQ5, 10), msg('The Tuning Bone does not stop after the Pulse. It beats again, and again, tugging toward the Heartwound like a dog on a lead.')],
      },
      {
        on: 'rest', once: true, conditions: [done(MQ4), st(MQ5, '=', 0)],
        actions: [go(MQ5, 10), msg('You wake with the Tuning Bone in your fist and no memory of taking it out. It is warm. It is beating. It wants to go to the Heart Gate.')],
      },

      // Using the Tuning Bone from the pack. Order matters (see file header).
      {
        on: 'use', target: BONE, conditions: [not(done(MQ4))],
        actions: [msg('You press the forked bone to your ear. Under everything, slow and enormous, a heart is beating. It does not tell you anything yet. It is only beating.')],
      },
      { on: 'use', target: BONE, conditions: [done(MQ4), st(MQ5, '=', 0)], actions: [go(MQ5, 10)] },
      { on: 'use', target: BONE, conditions: [st(MQ5, '>=', 20)], actions: [TO_VALVES] },
      { on: 'use', target: BONE, conditions: [st(MQ5, '>=', 10), st(MQ5, '<', 20), not(area('area_heart_gate'))], actions: [TO_HEART] },
      { on: 'use', target: BONE, conditions: [st(MQ5, '=', 10), area('area_heart_gate')], actions: [msg(HEARD_THREE), go(MQ5, 20)] },

      // Touching the Heart Gate itself.
      {
        on: 'activate', target: 'door_b_heart_gate', conditions: [done(MQ4), st(MQ5, '<', 20)],
        actions: [{
          type: 'prompt', title: 'The Heart Gate',
          text: 'A door of bone as tall as a chapel, grown shut over the Sleeper\'s heart, its seams scarred with old Choir wax. It will not open. But the moment your hand touches it, the Tuning Bone in your coat begins to hum, and the hum and the heartbeat behind the door are trying to become the same sound.',
          choices: [
            {
              text: 'Press the Tuning Bone to the Gate and listen.', actions: [go(MQ5, 10), go(MQ5, 20)],
              response: 'You press the forked bone to the bone of the door. The heartbeat floods your skull, slow as tides, and under it, from three far places, three thinner hums answer: one east and a little south, one west, one north-east beyond Ribhold. Three valves, each humming its own refusal. The Gate has been listening to them for a thousand years. Now so are you.',
            },
            { text: 'Leave it.', response: 'You take your hand from the bone. Behind it, something vast goes on beating, not caring whether you listen.' },
          ],
        }],
      },
      {
        on: 'activate', target: 'door_b_heart_gate', conditions: [st(MQ5, '>=', 20), vr(HEART, '=', 0)],
        actions: [msg('Through the Tuning Bone you can hear what holds the Gate: the valves, still humming their refusals. Use the bone, and it will lead you to the nearest one you have not yet tuned.')],
      },
      { on: 'activate', target: 'door_b_heart_gate', conditions: [vr(HEART, '=', 1), MOSTLY_LOOSE], actions: [GATE_WIDE] },
      { on: 'activate', target: 'door_b_heart_gate', conditions: [vr(HEART, '=', 1), MOSTLY_TIGHT], actions: [GATE_SHALLOW] },

      // Completion: whichever valve is tuned last (also covers valves tuned before stage 20).
      allTunedHook(MQ6), allTunedHook(MQ7), allTunedHook(MQ8), allTunedHook(MQ5),
    ],
  },

  {
    id: MQ6, name: 'The Saltvein', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'One of the hums the Tuning Bone heard came from the east: the Saltvein, where the Sleeper\'s blood is dammed, somewhere among the crimson spires north of the Saltworks on the Redsalt Pans. Saltworks crews are forbidden to go there. I should find it, deal with whatever guards it, and decide whether to loosen the valve or tighten it.',
      },
      {
        stage: 15,
        journal: 'Among the crimson spires north of the Saltworks stands a mound of red crystal like a clot the size of a house, with a door in it, wet at the edges like a wound. This is the Saltvein.',
      },
      {
        stage: 20,
        journal: 'I am inside the Saltvein. The walls are red salt veined with something that still flows, and the air is warm and tastes of pennies. The valve will be in the deepest chamber, and so will its keeper.',
      },
      {
        stage: 30,
        journal: 'The Red Valve-Keeper has broken apart into red glass. Behind where it stood, the valve beats in the rock like a heart under a shirt. The Hollowkin and the Wardens want it loosened; the Choir wants it tightened. The choice is mine.',
      },
      {
        stage: 100, finish: true,
        journal: 'I loosened the Saltvein. The Sleeper\'s blood runs free again toward its heart, and the Redsalt Pans will feel it. Ashka Nul and Iselde Varr will be pleased. Cantor-Mother Ysolde will not.',
      },
      {
        stage: 110, finish: true,
        journal: 'I tightened the Saltvein. The red flow under the Pans has stopped. Cantor-Mother Ysolde will be glad of it. Ashka Nul and Iselde Varr will not.',
      },
    ],
    hooks: [
      ...approachHooks(MQ6, 'area_saltvein', 'dng_saltvein', 'valve_keeper_salt',
        'Among the crimson spires a mound of red crystal rises like a clot the size of a house, and in it a door, wet at the edges like a wound. The ground here is warm. It beats.',
        'The air inside is warm and wet and tastes of pennies. The walls are red salt, veined with something that still flows.'),
      ...valveHooks({
        quest: MQ6, varName: SALT, boss: 'valve_keeper_salt', valve: 'dng_saltvein_valve', title: 'The Saltvein',
        prompt: 'The valve is a knot of red crystal the size of a cart, threaded with veins that pulse once, slowly, as you watch. Brine weeps from its seams. Behind it, far below, something enormous presses to get through: a dream of blood, dammed for a thousand years. The Tuning Bone in your coat is humming the same note as the valve. You could turn its crystal collar one way and let it run, or the other way and seal it.',
        loosened: 'The collar turns under your hands like a key in wet clay. The valve sighs open. Red brine floods the channel at your feet and runs downhill toward the heart, warm as a bath and singing. For a moment every crystal in the cavern is lit from inside. Somewhere very far off, something swallows.',
        tightened: 'You lean on the collar until the crystal creaks. The valve clenches like a fist. The weeping stops. The veins go dark one by one, and the cavern is suddenly cold and very quiet, the way a room is quiet after an argument.',
        loosenVerse: 'In the red dark under the Pans, you opened a god\'s vein and let it bleed toward its heart.',
        tightenVerse: 'In the red dark under the Pans, you stopped a god\'s vein with your own two hands.',
        guarded: 'You reach for the valve and the crystal under your palms goes hot with warning. Its keeper still lives somewhere in the red dark. Nothing here will turn while it does.',
        open: 'The Saltvein\'s valve hangs open, breathing red brine toward the heart. There is nothing more to do here.',
        shut: 'The Saltvein\'s valve is clenched shut and cold. It does not beat any more.',
      }),
    ],
  },

  {
    id: MQ7, name: 'The Rootdeep', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'One of the hums came from the far west: the Rootdeep, a hollow stalk of the Sleeper\'s flesh at the very edge of the Mycelweald, beyond Sporewell. The Hollowkin say not to go there. The valve of rot and flesh is inside, and something guards it.',
      },
      {
        stage: 15,
        journal: 'The Rootdeep: a stalk of grey flesh as thick as a tower, hollow, split open at its foot like a mouth. Spores drift out of it in slow, breathing clouds.',
      },
      {
        stage: 20,
        journal: 'I am inside the Rootdeep. The walls are soft and warm and faintly ridged, like the roof of a mouth, and every spore in the air drifts the same way, toward the valve.',
      },
      {
        stage: 30,
        journal: 'The Spore Mother is dead, and her children have gone quiet. The valve beats in the root-floor of the stalk, a ring of grey flesh opening and closing. Loosen it, as the Hollowkin and the Wardens want, or tighten it, as the Choir begs. The choice is mine.',
      },
      {
        stage: 100, finish: true,
        journal: 'I loosened the Rootdeep. The Sleeper\'s flesh breathes out, and the Mycelweald will grow wild with it. Ashka Nul will call it a miracle. Cantor-Mother Ysolde will call it something else.',
      },
      {
        stage: 110, finish: true,
        journal: 'I tightened the Rootdeep, knotting the Sleeper\'s flesh shut like a drawstring. The Weald will go quieter. Cantor-Mother Ysolde will be glad. Ashka Nul will grieve.',
      },
    ],
    hooks: [
      ...approachHooks(MQ7, 'area_rootdeep', 'dng_rootdeep', 'spore_mother',
        'The stalk rises out of the moss like the trunk of a felled god-tree, grey and ridged and hollow, split open at its foot like a mouth. Spores drift out of it in slow, breathing clouds.',
        'The walls are soft and warm and faintly ridged, like the roof of a mouth. Somewhere below, something enormous exhales, and every spore in the air drifts the same way.'),
      ...valveHooks({
        quest: MQ7, varName: WEALD, boss: 'spore_mother', valve: 'dng_rootdeep_valve', title: 'The Rootdeep',
        prompt: 'The valve is a ring of grey, gilled flesh set into the root-floor of the stalk, wide as a well and fringed with pale fungus. It opens a crack and closes, opens and closes, and every time it opens the air fills with spores that smell of rain on something dead. The Tuning Bone hums against your ribs. Haul on the root-cords one way and the ring will gape; haul the other and it will knot shut.',
        loosened: 'You haul on the root-cords and the flesh-ring yawns. A long breath of spore-light pours out of it and up the hollow of the stalk, violet and teal, and the whole Rootdeep groans like a ship easing off rocks. Moss is already creeping over your boots. It feels, absurdly, grateful.',
        tightened: 'You draw the cords tight and knot them. The ring puckers and closes, and the spore-light gutters out. The walls of the stalk shrink a little, the way skin tightens in the cold. Somewhere out in the Weald, a thousand mushrooms close their gills at once.',
        loosenVerse: 'In the hollow stalk you untied the knot in the Sleeper\'s flesh, and the rot breathed out.',
        tightenVerse: 'In the hollow stalk you drew the Sleeper\'s flesh shut like a drawstring.',
        guarded: 'The flesh-ring clenches at your touch and will not give. The Spore Mother still lives somewhere in the stalk, and the Rootdeep obeys its mother.',
        open: 'The Rootdeep\'s valve gapes, breathing spore-light up the hollow of the stalk. There is nothing more to do here.',
        shut: 'The Rootdeep\'s valve is knotted shut. The flesh around it has gone pale and still.',
      }),
    ],
  },

  {
    id: MQ8, name: 'The Marrow Vault', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'One of the hums came from the north-east, east of Ribhold: the Marrow Vault, a door in the Ribspine that the Choir sealed long ago over the valve of bone. The door is locked. Cantor-Mother Ysolde holds the key, and she may not want to give it to me.',
      },
      {
        stage: 15,
        journal: 'The Marrow Vault: a door of bone in the flank of the Ribspine, east of Ribhold, crusted with old Choir wax and carved with hymn-staves. Its lock is the socket of a vertebra. The wax around it has melted, as if something on the other side has been breathing on it.',
      },
      {
        stage: 20,
        journal: 'I am inside the Marrow Vault. Armoured figures stand in the niches, Choir guardians sealed in with what they guarded, and somewhere ahead a voice is singing one word, over and over, without ever taking a breath.',
      },
      {
        stage: 30,
        journal: 'The Hollow Cantor is silent. It was a man once: Cantor Aubrin, Ysolde\'s teacher, who went down to sing the third valve shut and asked to be sealed in behind it so the song would never stop. The valve of bone is before me. The Choir wants it tightened. The Hollowkin and the Wardens want it loosened. The choice is mine.',
      },
      {
        stage: 100, finish: true,
        journal: 'I loosened the Marrow Vault. The ring of vertebrae turned, and the marrow of a god is open to the air. The Choir feared this valve most of all: a god that remembers its bones may remember how to stand.',
      },
      {
        stage: 110, finish: true,
        journal: 'I tightened the Marrow Vault, setting the last bone in the Sleeper\'s cage. The carved hymns hummed one chord as it locked. Cantor-Mother Ysolde\'s teacher can stop singing now.',
      },
    ],
    hooks: [
      ...approachHooks(MQ8, 'area_marrowvault', 'dng_marrowvault', 'hollow_cantor',
        'A door of bone is set into the flank of the Ribspine, crusted with old Choir wax and carved with hymn-staves. The wax around the lock has melted and run, as if something on the other side has been breathing on it.',
        'Cold. Candle-stubs in the niches, long dead. Armoured figures stand in alcoves along the walls, and somewhere ahead a voice is singing one word, over and over, without breathing.'),
      {
        on: 'activate', target: 'door_b_marrowvault', conditions: [lacks('key_marrow_vault'), st(MQ8, '<', 20)],
        actions: [msg('The door is sealed with the Choir\'s sigil, and its lock is the socket of a vertebra. Cantor-Mother Ysolde in Ribhold will have the key, if she can be persuaded to part with it.')],
      },
      ...valveHooks({
        quest: MQ8, varName: RIBS, boss: 'hollow_cantor', valve: 'dng_marrowvault_valve', title: 'The Marrow Vault',
        prompt: 'The valve is a ring of fused vertebrae as tall as a door, set into the floor of the vault, each bone carved with a hymn-stave. Between them, in the dark of the marrow, something moves like a slow tide. Choir wax still crusts half the seams. The Tuning Bone is singing in your coat, and the bones are singing the same note back. You could turn the ring and open the marrow, or turn it back and lock the last door of the Sleeper\'s cage.',
        loosened: 'The ring grinds round a quarter-turn and the vertebrae part like fingers uncurling. Cold air rises from the marrow, smelling of old snow and older bone, and the carved hymns on the stones fall silent one by one, as if the singers had all run out of breath at once.',
        tightened: 'You turn the ring back until the vertebrae lock with a sound like a jaw closing. The carved staves hum, every one, a chord nobody living has heard. For a moment you could almost sing it. Then the vault is silent, and sealed, and very old.',
        loosenVerse: 'In the Choir\'s sealed vault, you unlocked the marrow of a god.',
        tightenVerse: 'In the Choir\'s sealed vault, you set the last bone in the Sleeper\'s cage.',
        guarded: 'The vertebrae will not turn. Somewhere in the vault the Hollow Cantor is still singing, and every bone in the ring is listening to it instead of you.',
        open: 'The ring of vertebrae stands open over the marrow, cold air rising from it. There is nothing more to do here.',
        shut: 'The ring of vertebrae is locked shut. The carved hymns on it are silent, and so is everything else.',
      }),
    ],
  },

  {
    id: MQ9, name: 'What the Sea Kept', category: 'main',
    stages: [
      {
        stage: 5,
        journal: 'I have read what is left of the Grey Mercy\'s log. Captain Ewart Saye wrote that a Warden cutter, the Diligence, came alongside with orders signed by Iselde Varr to wait in deep water for the dawn Pulse, that the cutter\'s men went below, and that before dawn her seacocks were open. Then the page is torn away against a rule. The Grey Mercy did not sink. She was sunk. If anyone else came out of that water alive, Brinewick would have heard of it: Old Maren, Hesk at the Gutted Gull, Wenna Lisk at the Fang Light, or Pell Sorrowby, who hears everything quietly.',
      },
      {
        stage: 10,
        journal: 'Someone is living in the sea caves at Gullrock, west along the coast past the Fang Light: a man in a ship\'s coat, by all accounts, who pays in Warden silver. At dawn the drowned crew of the Grey Mercy stand on the sand outside his cave, facing in, as if they were waiting for him. Whoever he is, I think he knows why the Grey Mercy sank.',
      },
      {
        stage: 20,
        journal: 'Gullrock Grotto: a sea cave with a cot, a table, a sea chest and a lamp, and a grey-bearded man with a cutlass who has been waiting a long time for someone to come through the door. Not me, I think. He looked at me as if I were a ghost.',
      },
      {
        stage: 30,
        journal: 'The man in the grotto is Captain Corvan Hesse, master of the Warden cutter Diligence, and he has confessed. Iselde Varr paid him three hundred in silver to make sure the Grey Mercy never reached Ribhold. His men opened her seacocks and cut her wheel-ropes, and the Pulse did the rest. The target was Pelham Strake, a Treasury clerk carrying a ledger that proved the casks Iselde wrote off as "lost to the Pulse" were sold off the Fingers by night, out of Hesse\'s own hold. Hesse took that ledger out of Strake\'s hands in the water, and kept it. It is in his sea chest, and he keeps the key on him.',
      },
      {
        stage: 40,
        journal: 'I have Pelham Strake\'s ledger: three years of dreamsalt casks written off as lost to the Pulse, each matched to a night sale off the Fingers, each initialled I.V. Two hundred and forty-four people drowned to keep it at the bottom of the sea. Iselde Varr would pay to burn it. Cantor-Mother Ysolde, whose Choir tithes every honest cask, would read it aloud and send it to the Treasury in Aurel. Pell Sorrowby would find a more profitable use for it. Whoever holds it next decides what the sea kept it for.',
      },
      {
        stage: 100, finish: true,
        journal: 'I gave Strake\'s ledger to Cantor-Mother Ysolde. She read it aloud in the Chapel of the Long Breath at dusk, every cask and every initial, and then the names of the drowned, as many as the manifest held. The ledger has gone to the Treasury in Aurel on the pilgrim boat, under the Choir\'s seal. Iselde Varr is still Warden-Captain, for now. She knows who carried it to the chapel. So do I.',
        actions: [
          { type: 'takeItem', item: LEDGER },
          setVar('mq_mercy', 1),
          disp('iselde', -60), disp('ysolde', 15),
          ledger('You carried a drowned man\'s arithmetic up out of the sea and laid it on an altar, where it could be heard.', 2),
        ],
      },
      {
        stage: 110, finish: true,
        journal: 'I gave Strake\'s ledger to Iselde Varr. She dropped it in her hearth without opening it, and counted three hundred in silver onto the table: what it had cost her the first time, she said. The Grey Mercy was lost to the Pulse. That is what the ledger says now, and there is no other ledger.',
        actions: [
          { type: 'takeItem', item: LEDGER },
          { type: 'giveGold', amount: 300 },
          setVar('mq_mercy', 2),
          disp('iselde', 20),
          ledger('You sold two hundred and forty-four drowned back to the woman who drowned them, at the price she paid the first time.', -2),
        ],
      },
      {
        stage: 120, finish: true,
        journal: 'I gave Strake\'s ledger to Pell Sorrowby. He paid me a hundred and fifty and a place at the Quiet Hands\' table. Each month the Warden-Captain will receive a polite letter quoting a figure, and will pay to keep it from being read aloud. The drowned go on standing on the sand.',
        actions: [
          { type: 'takeItem', item: LEDGER },
          { type: 'giveGold', amount: 150 },
          setVar('mq_mercy', 3),
          disp('pell', 20),
          ledger('You turned the drowned into a leash, and handed the leash to a smuggler.', -1),
        ],
      },
    ],
    hooks: [
      // Discovery. (Rumours from Maren, Pell, Wenna and Hesk start it at 10 in dialogue.)
      { on: 'read', target: 'grey_mercy_log', conditions: [done(MQ4), st(MQ9, '<', 5)], actions: [go(MQ9, 5)] },
      { on: 'pulse', once: true, conditions: [done(MQ4), st(MQ9, '=', 0), vr('mq_read_log', '=', 1)], actions: [go(MQ9, 5)] },
      {
        on: 'enterArea', target: 'area_gullrock', once: true, conditions: [done(MQ4)],
        actions: [msg('Gullrock: sea caves in a black cliff, gulls wheeling, and on the sand below the biggest cave a few figures in sodden Grey Mercy slops, standing very still, all facing in.')],
      },
      { on: 'enterArea', target: 'area_gullrock', conditions: [done(MQ4), st(MQ9, '<', 10)], actions: [go(MQ9, 10)] },
      { on: 'enterCell', target: 'int_gullrock', conditions: [done(MQ4), st(MQ9, '<', 20)], actions: [go(MQ9, 20)] },
      // Confession (spoken stages are set in dialogue; the written one counts too).
      { on: 'read', target: 'hesse_confession', conditions: [st(MQ9, '<', 30)], actions: [go(MQ9, 30)] },
      { on: 'pickup', target: LEDGER, conditions: [st(MQ9, '<', 40)], actions: [go(MQ9, 40)] },
      // Hesse's fate.
      {
        on: 'kill', target: HESSE, once: true,
        actions: [setVar(FATE, 3), ledger('You found the man who drowned two hundred and forty-four, and made the count one higher.', -1)],
      },
      { on: 'enterCell', target: 'exterior', once: true, conditions: [vr(FATE, '=', 1)], actions: [{ type: 'disable', target: HESSE }] },
      {
        on: 'enterCell', target: 'int_gullrock', once: true, conditions: [vr(FATE, '=', 1)],
        actions: [msg('The grotto is empty. The lamp is cold, the bottle is gone, and so is the boat that was drawn up under the cliff. Out on the sand, the drowned have turned to face the sea.')],
      },
      {
        on: 'stage', target: MQ9, once: true, conditions: [st(MQ9, '=', 110), any(vr(FATE, '=', 0), vr(FATE, '=', 2))],
        actions: [{ type: 'disable', target: HESSE }, setVar(TIDIED, 1)],
      },
      {
        on: 'enterCell', target: 'int_gullrock', once: true, conditions: [vr(TIDIED, '=', 1)],
        actions: [msg('The grotto is empty. The cot has been stripped, the table wiped, the lamp trimmed and left unlit. On the table a single Concordat silver coin stands balanced on its edge. Someone tidy has been here.')],
      },
    ],
  },

  {
    id: MQ10, name: 'The Long Breath', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'The Heart Gate breathes now. Each dawn it draws in the island\'s air and lets it out again, warm, smelling of salt and rot and old bone, and every faction on Vhal has felt it. The Wardens are drilling in the square at Ribhold. The Choir sings in shifts through the night. The Hollowkin have left Sporewell\'s tents and gone to stand at the rim of the Heartwound with their eyes open. Whatever comes next is coming for the Gate, and for me.\n\n(End of Act II. The story continues in Act III.)',
      },
    ],
  },

  // ───────────────────────────── SIDE QUESTS ─────────────────────────────
  {
    id: DROWN, name: 'The Drowned Crew', category: 'side',
    stages: [
      {
        stage: 10,
        journal: 'Old Maren says the drowned crew of the Grey Mercy walk the strand at dawn, knocking on doors that are not theirs. The Pulse gave them back, but not all the way. She asked me to lay three of them to rest. They stand on the sand outside the sea caves at Gullrock, west past the Fang Light, and one walks the wreck on the beach east of the dock.',
      },
      {
        stage: 20,
        journal: 'Three of the drowned crew lie still on the sand at last. I should tell Old Maren.',
      },
      {
        stage: 100, finish: true,
        journal: 'Maren gave me two Waking Draughts and forty coins she had been saving for rope. Tonight she will stand at the tideline and say the names of the ones she knew.',
        actions: [
          { type: 'giveItem', item: 'potion_waking', count: 2 },
          { type: 'giveGold', amount: 40 },
          ledger('You laid the drowned crew of the Grey Mercy down on the sand they kept walking, and an old widow said their names.', 1),
        ],
      },
    ],
    hooks: [
      // The "third kill" hook is checked before the counting hook (see sq_nets_drowned in Act I).
      {
        on: 'kill', target: 'drowned_sailor', conditions: [st(DROWN, '=', 10), vr(KILLS, '>=', 2)],
        actions: [setVar(KILLS, 3), go(DROWN, 20)],
      },
      {
        on: 'kill', target: 'drowned_sailor', conditions: [st(DROWN, '=', 10), vr(KILLS, '<', 2)],
        actions: [{ type: 'addVar', name: KILLS, amount: 1 }, msg('The drowned sailor folds down onto the sand as if someone had finally let go of its strings.')],
      },
    ],
  },
];
