/**
 * UNWAKING — ACT III dialogue: greetings and topics.
 *
 * Merge rules (engine):
 *   • GREETINGS3 are checked BEFORE every Act II and Act I greeting, so each one is gated on Act III state
 *     (mq10_long_breath >= 20, an Act III quest stage, the var `ending`) or filtered to an Act III NPC (lt_ashe).
 *   • TOPICS3 entries whose id already exists have their lines PREPENDED; those lines are gated the same way.
 *   • First match wins everywhere, so each list runs specific → generic. After the finale (var ending > 0) the
 *     post-game lines come first; "LIVE" lines are Act III lines that stop once the heart is decided.
 *
 * Extended topics: rumors, advice, background, iselde_varr, cantor_mother, ashka_nul, heart_gate, the_pulse,
 * the_sleeper, unwaking, salt_wardens, hollowkin, the_choir, tuning_bone, heartwound, strake.
 * New topics: the_debts ("the debts"), the_heart ("the heart"), long_breath ("the Long Breath"), sleepwalkers,
 * true_name ("Oruvhaleth"), saltfire_charge ("Saltfire Charge"), corrin_ashe ("Corrin Ashe").
 *
 * Vars are documented at the head of act3/quests.ts. `random` chances are percentages.
 */
import type { CompareOp, Condition, DialogueFilter, DialogueLine, TopicDef, Action } from '../types';

// ── ids ──
const MQ9 = 'mq09_grey_mercy';
const MQ10 = 'mq10_long_breath';
const MQ12 = 'mq12_heart_gate';
const VIGIL = 'fq_choir_vigil';
const SEAM = 'fq_wardens_seam';
const DREAM = 'fq_hollowkin_dream';
const DROWN = 'sq_drowned_crew';
const LEDGER = 'misc_auditor_ledger';
const CHARGE = 'saltfire_charge';
const DRAUGHT = 'dreamers_draught';
const MERCY = 'mq_mercy';
const ASHE = 'ashe_command';
const ASHE_MET = 'ashe_met';
const NAMED = 'sleeper_named';
const END = 'ending';
const HEART = 'heartgate_state';
const SALT = 'valve_salt';
const WEALD = 'valve_weald';
const RIBS = 'valve_ribs';

// ── helpers ──
const st = (quest: string, op: CompareOp, value: number): Condition => ({ type: 'stage', quest, op, value });
const vr = (name: string, op: CompareOp, value: number): Condition => ({ type: 'var', name, op, value });
const done = (quest: string): Condition => ({ type: 'questDone', quest });
const not = (cond: Condition): Condition => ({ type: 'not', cond });
const any = (...conds: Condition[]): Condition => ({ type: 'any', conds });
const all = (...conds: Condition[]): Condition => ({ type: 'all', conds });
const has = (item: string): Condition => ({ type: 'item', item, op: '>=', value: 1 });
const lacks = (item: string): Condition => ({ type: 'item', item, op: '<', value: 1 });
const chance = (percent: number): Condition => ({ type: 'random', chance: percent });
const go = (quest: string, stage: number): Action => ({ type: 'stage', quest, stage });
const setVar = (name: string, value: number): Action => ({ type: 'setVar', name, value });
const N = (npc: string | string[]): DialogueFilter => ({ npc });
const GUARD: DialogueFilter = { guard: true };
const MINER: DialogueFilter = { calling: 'Miner' };

// ── state ──
const ACT3 = st(MQ10, '>=', 20);
/** Act III, before the heart is decided. */
const LIVE: Condition[] = [ACT3, vr(END, '=', 0)];
/** The debts can still be paid (the Sleeper's Dream still stands). */
const OFFER: Condition[] = [...LIVE, st(MQ12, '<', 30)];
const ENDED = (n: number): Condition => vr(END, '=', n);
const AFTER = vr(END, '>', 0);
const ASHE_IN = vr(ASHE, '=', 1);
const GATE_SHUT = vr(HEART, '<', 2);
const GATE_OPEN = vr(HEART, '>=', 2);
const NO_BOUNTY: Condition = { type: 'bounty', op: '=', value: 0 };
/** Strake's ledger in hand at mq09 stage 40: let Act II's ledger greetings for Iselde and Pell speak first. */
const NOT_HOLDING_LEDGER = not(all(has(LEDGER), st(MQ9, '=', 40)));
const twoOf = (v: number): Condition => any(
  all(vr(SALT, '=', v), vr(WEALD, '=', v)), all(vr(SALT, '=', v), vr(RIBS, '=', v)), all(vr(WEALD, '=', v), vr(RIBS, '=', v)),
);
const MOSTLY_LOOSE = twoOf(1);
const SEAM_ACTIVE = [st(SEAM, '>=', 10), st(SEAM, '<', 30)];

// ───────────────────────────── shared lines ─────────────────────────────
const YSOLDE_PAID: DialogueLine = {
  filter: N('ysolde'), conditions: [st(VIGIL, '=', 30)], actions: [go(VIGIL, 100)],
  text: `Child, come in, come in. You held the steps until the sun was up, and the hymn did not break; I heard every note of it from the altar, and not one of them shook. Bend your head. There: a vigil bell. It rings when no one touches it, which is how you will know we are thinking of you. When the Gate opens, two of my singers will go down into the heart behind you, holding the long note. That is the Choir's debt, paid in full. Breathe with me. There.`,
};
const ISELDE_PAID: DialogueLine = {
  filter: N('iselde'), conditions: [st(SEAM, '=', 30)], actions: [go(SEAM, 100)],
  text: `I heard it from here. So, I expect, did Aurel. The Gate is open, my sappers are weeping into their picks, and the Concordat owes you a captain's wage, which it will pay in three years, in salt. I am quicker. Take this: a Salt-Captain's seal. Wear it, and men in red will do what you say, at least until they think about it. When you go down, two of my pikemen go with you. That is the Wardens' debt, closed. Initial here.`,
};
const ASHE_PAID: DialogueLine = {
  filter: N('lt_ashe'), conditions: [st(SEAM, '=', 30)], actions: [go(SEAM, 100)],
  text: `Heard it from the hall. Every window on the north side came in, my sergeant fell off his chair, and I'll be honest, I laughed. The Gate's open. Here: a Salt-Captain's seal ring. It was Varr's; she left it on the cell shelf, polished. I'd rather it was on somebody who does something useful with their hands. Two of my pikemen go down with you when you're ready. That's the debt. We're square.`,
};
const ASHKA_PAID: DialogueLine = {
  filter: N('ashka'), conditions: [st(DREAM, '=', 20)], actions: [go(DREAM, 100)],
  text: `Stop. Stand there, in the light. ...Oh, Unwaking. You trail something now. For the first time in your life a dream is hanging off you like a wet cloak, and it is only one word long. No, do not say it to me. It is yours; it was given, not traded. Here: a dreamer's eye, for seeing what the dream would rather you did not. When the Gate opens, my dreamers will walk into the heart beside you. The Hollowkin's debt is paid. Sit, and tell me what it was like, to be seen.`,
};
const GRUSS_CHARGE: DialogueLine = {
  filter: N('gruss'), conditions: [st(SEAM, '=', 10)], actions: [go(SEAM, 20)],
  text: `You. The Hall sent a moth: "Give the Tithe the charge." So here's the charge. Pattern Four: one cask red dreamsalt, lamp oil, nails. The nails are for morale. Don't drop it. Don't sit on it. Don't let the Choir bless it; things they bless go off. The stencil says retire to a safe distance. There isn't one. I've looked. Go on, then. Carry it like a baby that bites.`,
};

// ───────────────────────────── GREETINGS ─────────────────────────────
export const GREETINGS3: DialogueLine[] = [
  // ════════ After the heart is decided ════════
  // Old Maren
  { filter: N('maren'), conditions: [ENDED(1)], text: `Come in, love, and mind the floor; it's been tilting a hair to the north since the morning the god woke, and my kettle walks. Sit. Tell me nothing. I woke Coll every dawn for thirty years. I know the look of someone who's woken something up.` },
  { filter: N('maren'), conditions: [ENDED(2)], text: `There you are. The Pulse came soft as a cat this morning and I slept straight through it, first time in my life. I dreamed of Coll. He said to tell you thank you, which is rich, coming from him. Sit. Eat.` },
  { filter: N('maren'), conditions: [ENDED(3)], text: `Come in. Quiet, isn't it? No Pulse. The gulls don't know when to get up, and neither do I. ...You've got salt on you, love, and it isn't the sea's. I won't ask. Sit by the fire. It's the only thing on the island I still trust to stay warm.` },
  { filter: N('maren'), conditions: [ENDED(4)], text: `Hello, love. I dreamed of you again. You were lying in the dark, smiling, and I was sitting beside you with a basket of herring telling you about Sefton's boots. And here you are at my door as well. Is that allowed? Never mind. Come in. Both of you.` },
  // Cantor-Mother Ysolde
  { filter: N('ysolde'), conditions: [ENDED(1)], text: `Child. Sit. I am not angry. I sang the dusk song last night to an island that was awake, and it listened politely, the way you listen to a lullaby you have outgrown, and then it went back to looking at the sky. I am going to learn a new song. I am very old to be learning songs.` },
  { filter: N('ysolde'), conditions: [ENDED(2)], text: `Breathe with me. In... and out. Do you hear it? Nothing. No Pulse, only a whisper, and somewhere under the floor of the world, the long note, still held. I slept through the dusk song last night, child. Sixty years, and I slept.` },
  { filter: N('ysolde'), conditions: [ENDED(3)], text: `Come in. It is a chapel; anyone may come in who can be quiet, and it is very quiet now. We do not sing at dusk any more. There is nothing to sing to. I come and sit here anyway, at the hour. Habit is the last prayer.` },
  { filter: N('ysolde'), conditions: [ENDED(4)], text: `Child. Or, no: you are lying in the heart, and you are also standing in my chapel, and I do not know what to call you any more. The dusk song is not needed now. I sing it anyway, for you. You do not have to listen. I think you do.` },
  // Seer Ashka Nul
  { filter: N('ashka'), conditions: [ENDED(1)], text: `Unwaking! Sit, sit. I cannot remember a single thing the moths ever told me. Isn't it wonderful? I am an old woman with an empty head and the sun on it. Tell me what it was like, all those years, never dreaming. I would like to know what I am going to be.` },
  { filter: N('ashka'), conditions: [ENDED(2)], text: `You sang it to sleep. I felt the dream close over us like water over a stone. Sit, if you like. I do not hate you. Dreams cannot hate the lullaby; we only go on dreaming. That is the cruelty of it. And the comfort.` },
  { filter: N('ashka'), conditions: [ENDED(3)], text: `Is it always this quiet, for you? All your life? I keep putting my hands over my ears to make the silence stop, and it does not stop, because it has already stopped. Sit with me, Unwaking. Tell me how you bear it.` },
  { filter: N('ashka'), conditions: [ENDED(4)], text: `There you are. And there you also are. The dream has your voice now. It is kinder than the old one, and clumsier, and it keeps dreaming about herring. I do not trust it yet. I am trying. That is more than I ever gave the old one.` },
  // Warden-Captain Iselde Varr (still in command unless mq_mercy = 1)
  { filter: N('iselde'), conditions: [ENDED(1)], text: `The god is awake, my seam is gone, and the Concordat has written to ask whether the island might be persuaded to lie still while we finish digging. I have replied that I will ask it. I am, as you see, asking you. ...No. I thought not.` },
  { filter: N('iselde'), conditions: [ENDED(2)], text: `The Gate sleeps, the seam is shut, and the Treasury would like to know why. I have written "lost to the Pulse." A very useful phrase. I have always said so.` },
  { filter: N('iselde'), conditions: [ENDED(3), vr(MERCY, '=', 3)], text: `Warden-General, and solvent, and the little hand at the bottom of Pell Sorrowby's letters can draw whatever it likes. I bought his silence with one cask. One. The heart was very generous. Sit, {player}. You may have the other chair. I bought it back.` },
  { filter: N('iselde'), conditions: [ENDED(3)], text: `Warden-General. Yes, you may say it; I have had it engraved. Sit down, {player}. You did in a week what I could not do in nineteen years, and I have written it down, in ink, with your name beside it. I do not say thank you. I say: that figure balances.` },
  { filter: N('iselde'), conditions: [ENDED(4)], text: `Somebody is lying asleep in the heart, and my sappers will not go near it, and I have stopped ordering them to. I dreamed last night. Of a beach. I do not dream, {player}. I have not dreamed in years. I don't know whether to thank you or arrest you, so for now I shall do neither.` },
  // Lieutenant Corrin Ashe (mq_mercy = 1)
  { filter: N('lt_ashe'), conditions: [ENDED(1)], text: `God's awake. The ground shrugs twice a day, the Treasury wants a report, and I've written it in five words: "It is looking at the sky." Sit down, {player}. You're the only one in this hall who doesn't salute me. I find I like that.` },
  { filter: N('lt_ashe'), conditions: [ENDED(2)], text: `Seam's shut. I wrote "closed by act of god" across the orders and sent them back. The Treasury doesn't recognise acts of god. I don't recognise the Treasury. We'll see who blinks first. Sit.` },
  { filter: N('lt_ashe'), conditions: [ENDED(3)], text: `Every Tithe on Vhal got a writ back stamped PAID, in my hand, yours included. They'll hang me for it in Aurel, or promote me; with the Treasury it's the same ceremony. Go home, {player}, if you've got one. If you haven't, there's a bunk here.` },
  { filter: N('lt_ashe'), conditions: [ENDED(4)], text: `I've two pikemen on the Gate, day and night, keeping the sappers off you. You're lying down there asleep. You're also standing in my hall, dripping on my floor. I've stopped trying to make that add up. Sit. Both of you.` },
  // Orrin the Bone-Reader
  { filter: N('orrin'), conditions: [ENDED(1)], text: `It's awake! Awake! The bones stand up on their own now when I throw them. One of them walked off this morning. I think it's going home. Everything's going home.` },
  { filter: N('orrin'), conditions: [ENDED(2)], text: `Shh. Shh. It's sleeping. Properly. The bones won't tell me anything; they're asleep too. I counted the ribs of Ribhold this morning: six. And tomorrow? Six. Isn't that terrible? Isn't that wonderful?` },
  { filter: N('orrin'), conditions: [ENDED(3)], text: `Look. I throw the bones, and they lie there. They don't point. They don't hum. They're just bones now. I'm not angry. I'm only a man with a bag of bones, and it's very heavy, and I never noticed before.` },
  { filter: N('orrin'), conditions: [ENDED(4)], text: `I knew it! I said there'd be one who does not dream! I never said they'd learn! Hello, dreamer. You've got my arm aching again. It's a good ache. It's the ache of being dreamed by someone who was hit by a hatch-cover.` },
  // Pell Sorrowby
  { filter: N('pell'), conditions: [ENDED(1)], text: `Partner. Business is booming: everyone who wanted to leave is leaving, and everyone who stayed wants to buy their furniture. The island's getting up, friend. Slowly. I've started selling it shoes. Metaphorically.` },
  { filter: N('pell'), conditions: [ENDED(2)], text: `Quiet, now. Always quiet. The Pulse is a whisper, the Wardens are poorer, and the night boats go out empty. Nobody wants to leave an island that's sleeping this well. Terrible for business. I sleep like a baby.` },
  { filter: N('pell'), conditions: [ENDED(3)], text: `You'll forgive me if I don't get up. I own the chair. I own the floor. As of Fourth-day I own most of Brinewick, and none of it beats any more. Funny. I always thought rich would sound different.` },
  { filter: N('pell'), conditions: [ENDED(4)], text: `Shut the door. Quietly. I dreamed you asked me to burn something. I won't say what. I did it, too. I've never done what a dream told me in my life. I'm furious. I feel wonderful.` },
  // Guards
  { filter: GUARD, conditions: [ENDED(1), NO_BOUNTY], text: `Salt and order. Mind your feet; the drill-yard's tilted. The ground moves on its own now, not just at dawn. They say it's getting up. I'm on duty till it does.` },
  { filter: GUARD, conditions: [ENDED(3), NO_BOUNTY], text: `Salt and order, and double pay in heart-salt. Best year of my life. Can't sleep, mind. Nothing thumps at dawn. Move along.` },
  { filter: GUARD, conditions: [any(ENDED(2), ENDED(4)), NO_BOUNTY], text: `Salt and order. Quiet watch. Nobody sleepwalks any more. I almost miss the company.` },

  // ════════ Debts paid: the leaders and the foreman ════════
  YSOLDE_PAID,
  ISELDE_PAID,
  ASHE_PAID,
  ASHKA_PAID,
  GRUSS_CHARGE,

  // ════════ Lieutenant Corrin Ashe: first meeting (mq_mercy = 1) ════════
  {
    filter: N('lt_ashe'), conditions: [vr(ASHE_MET, '=', 0)], actions: [setVar(ASHE_MET, 1)],
    text: `You'll be {player}. The one who carried a drowned clerk's arithmetic up to the Choir. Sit, if you can find a chair that isn't holding up paperwork. I'm Lieutenant Corrin Ashe, and as of this week I command the Ribhold garrison. The Choir read Strake's ledger at dusk; half my pikemen came out on Tithe-ships themselves, and they'd heard it from their mothers by midnight. Somebody had to put the Captain in irons. I volunteered. I'd been volunteering in my head for six years. Then the Pulse split the cell wall, and she walked out through the hole, tidy as you like, and nobody's seen her since. So. That's my week. Ask me about the debts when you're ready. The Wardens have one, and I'm the one who has to call it in.`,
  },

  // ════════ Debts in progress ════════
  { filter: N('ysolde'), conditions: [st(VIGIL, '=', 20)], text: `Why are you in here? The dream is on my steps, child. Go out and lay them down before they reach the singers.` },
  { filter: N('ysolde'), conditions: [st(VIGIL, '=', 10), vr(END, '=', 0)], text: `At dawn, child. Stand on the chapel steps at dawn while we sing, and keep the dream off us. Wait out there if you must. The steps are cold, but they are honest.` },
  { filter: N('iselde'), conditions: [...SEAM_ACTIVE, vr(END, '=', 0)], text: `The Saltfire Charge, {player}: Foreman Gruss at the Saltworks has it, and the Heart Gate wants it. I do not recall asking you to visit.` },
  { filter: N('lt_ashe'), conditions: [...SEAM_ACTIVE, vr(END, '=', 0)], text: `Charge is at the Saltworks with Gruss. Gate's in the Heartwound. You're in neither. I'm not complaining. I'm counting.` },
  { filter: N('ashka'), conditions: [st(DREAM, '=', 10), vr(END, '=', 0)], text: `You are still awake, Unwaking. I can tell; you drip nothing on my rugs. Go down to the Gate, drink, and let the fog thin you until the world breathes. And take off any bell the Choir has hung on you. Bells are for waking.` },

  // ════════ The Gate stands open ════════
  { filter: N('ysolde'), conditions: [...LIVE, GATE_OPEN, st(MQ12, '<', 30)], text: `The Gate is open. I felt it in my teeth. If you have paid us, my singers are ready, robes washed, throats wrapped against the fog; if you have not, I will sing for you anyway. Go down when you must, child. Not before.` },
  { filter: N('iselde'), conditions: [...LIVE, GATE_OPEN, st(MQ12, '<', 30), NOT_HOLDING_LEDGER], text: `The Gate is open, the heart is beyond it, and the only thing standing between the Concordat and four hundred tons of dreamsalt is you, dawdling. Go down, {player}.` },
  { filter: N('lt_ashe'), conditions: [...LIVE, GATE_OPEN, st(MQ12, '<', 30)], text: `Gate's open. My lot are sharpening things they don't understand. Go down when you're ready, and not before. I've buried enough people who were in a hurry.` },
  { filter: N('ashka'), conditions: [...LIVE, GATE_OPEN, st(MQ12, '<', 30)], text: `Do you hear it? No. But I do. The heart is calling every dream on Vhal home, and all of us are pretending we cannot hear it. Go down, Unwaking. Someone has to who will come back up.` },

  // ════════ The Long Breath: Ribhold musters ════════
  {
    filter: N('ysolde'), conditions: [...LIVE],
    text: `Child. Come in out of the fog. Can you feel it under the floor? Every dawn it breathes deeper, and every dawn my singers fall down at the first note, and get up, and sing anyway. All of Vhal has come to Ribhold to watch the end; even Ashka is camped in the street, sending me moths. Sit with me. Then ask me about the debts. I am ashamed to have one. I have one.`,
  },
  {
    filter: N('iselde'), conditions: [...LIVE, NOT_HOLDING_LEDGER, vr(MERCY, '=', 2)],
    text: `Come in, {player}, and shut the door; it lets the Pulse in. You will have noticed that I am in excellent health. The auditor is drowned, the ledger is ash, and the Concordat has sent me sealed orders that begin, "Captain, you were right." I have had them framed. Ask me about the debts. Mine is the only one with a return on it.`,
  },
  {
    filter: N('iselde'), conditions: [...LIVE, NOT_HOLDING_LEDGER, vr(MERCY, '=', 3)],
    text: `Stand. I have sold the chairs. ...That is a joke. Mostly. Pell Sorrowby's letters have doubled since the Gate began to breathe; it seems the end of the world raises the price of silence. I pay him out of the Warden stores, cask by cask, and write them down as lost to the Pulse, which is very nearly funny. Ask me about the debts. Quickly. Everything costs more by the hour.`,
  },
  {
    filter: N('iselde'), conditions: [...LIVE, NOT_HOLDING_LEDGER],
    text: `The Gate breathes, the Pulse throws my sappers off their feet, and the Choir and the Hollowkin are camped in my city as if it were a fair. Be brief, {player}. Ask me about the debts, and be useful.`,
  },
  { filter: N('lt_ashe'), text: `{player}. I've got forty pikemen, eleven of whom can stand up straight after the Pulse, and a Gate that breathes. What do you need?` },
  {
    filter: N('ashka'), conditions: [...LIVE],
    text: `Unwaking. Look at me: Seer of the Hollowkin, sitting in the street in Ribhold like a beggar at the Choir's door. The dream told me to come. It told everyone. Ysolde sends me soup; I send her moths. Ask me about the debts. Ours is the only one you can pay with your eyes shut.`,
  },
  {
    filter: N('maren'), conditions: [...LIVE, not(st(DROWN, '=', 20))],
    text: `In, in, and bolt it behind you. The sleepwalkers came up the lanes again at dawn, six of them, in their nightclothes, trying doors. One was Sefton's brother, nine years drowned. He tried mine very politely, then Hesk's, and then he walked into the sea. Sit. Eat something. You look like someone who's been asked for things.`,
  },
  { filter: N('orrin'), conditions: [...LIVE], text: `There you are. There you are. The bones fell in a ring this morning, all of them, pointing in. They've never done that. They aren't pointing at you. They're pointing at where you'll be.` },
  {
    filter: N('pell'), conditions: [...LIVE, NOT_HOLDING_LEDGER, vr(MERCY, '=', 3)],
    text: `Partner! Shut the door. Business has never been better: the Warden-Captain is paying double for silence, and everyone else on Vhal is paying triple for a seat on a boat. I'm in the leaving business now. Very profitable. Nobody ever comes back to complain.`,
  },
  {
    filter: N('pell'), conditions: [...LIVE, NOT_HOLDING_LEDGER],
    text: `Evening, friend. Quiet, now. I'm selling seats on the night boats to anyone who'd rather not be standing on an island when its god gets up. You'd be surprised how many. You'd be surprised who.`,
  },
  { filter: N('gruss'), conditions: [...LIVE], text: `Foreman's busy. Half my Tithes walk into the crust at night in their sleep and dig with their bare hands till dawn. Best quota in the camp's history. I hate it.` },
  { filter: N('wenna'), conditions: [...LIVE, chance(50)], text: `Come up, and mind the steps; they're wet with fog to the top now. She gutters every dawn, the lamp, a breath before the Pulse, and every dawn I see them from up here: sleepwalkers on the strand, walking into the sea in a line, like people going home.` },
  { filter: N('callo'), conditions: [...LIVE, chance(50)], text: `Peace on your breath, friend, if you can find any. I've been singing in the lanes all night. The sleepwalkers stop when they hear it, and tilt their heads, and walk on. I keep singing. It's the only thing I know how to do that they notice.` },
  { filter: N('dace'), conditions: [...LIVE, ASHE_IN, chance(50)], text: `Morning. Lieutenant Corrin Ashe has made me a sergeant. By moth. I didn't ask to be. There's no form for sleepwalkers, and now I'm the one who's supposed to write it.` },
  { filter: N('dace'), conditions: [...LIVE, chance(50)], text: `Morning. There's no form for sleepwalkers. I've checked. I've started logging them as "visitors". Four visitors this dawn. One of them was the cook off the Grey Mercy.` },
  { filter: N('hesk'), conditions: [...LIVE, chance(50)], text: `Welcome to the Gutted Gull, where half my customers are asleep at the bar and paying anyway. Fellow came in at dawn in his nightshirt, eyes shut, ordered an ale, drank it, paid, and walked into the sea. Best customer I've had all year.` },
  { filter: N('vesna'), conditions: [...LIVE, chance(50)], text: `Don't touch anything; my instruments are shaking themselves off the shelves. I've stopped winding my clocks. They keep time with the Pulse now, whether I like it or not, and I don't.` },
  { filter: GUARD, conditions: [...LIVE, NO_BOUNTY, ASHE_IN], text: `Salt and order. Lieutenant's orders: keep moving, don't sleep on duty, and if you see the Captain, you didn't.` },
  { filter: GUARD, conditions: [...LIVE, NO_BOUNTY], text: `Salt and order. Keep off the drill-yard. The Choir's singing on the chapel steps, the Hollowkin are camped in the street, and the sappers are sharpening things. Nobody's sleeping. Nobody dares.` },
  { filter: MINER, conditions: [...LIVE], text: `Don't stop me. Joss walked into the Heartwound in his sleep again. Came back at dawn with a pick none of us own and dug half a rig's quota before he woke. Gruss gave him a bonus. Joss wants to know what for.` },
];

// ───────────────────────────── TOPICS ─────────────────────────────
export const TOPICS3: TopicDef[] = [
  // ════════════════ New: the three debts ════════════════
  {
    id: 'the_debts', name: 'the debts',
    lines: [
      { conditions: [AFTER], text: `Whatever anybody was owed, it's paid now, one way or another. The heart saw to that.` },
      // Cantor-Mother Ysolde: the Vigil of Bells
      {
        filter: N('ysolde'), conditions: [done(VIGIL), done(SEAM)],
        text: `My singers will go down with you, and so, I hear, will Wardens with pikes, through a door you opened with nails. I am trying to see the shape of what you are doing, child. I think it is the shape of someone who pays every debt they are handed. That is either very honest or very frightening.`,
      },
      {
        filter: N('ysolde'), conditions: [done(VIGIL)],
        text: `My singers are ready, child: robes washed, throats wrapped against the fog. When the Gate opens they will walk down into the heart behind you, holding the long note, and they will not stop until you tell them. That is what the vigil bought. Spend it gently.`,
      },
      YSOLDE_PAID,
      { filter: N('ysolde'), conditions: [st(VIGIL, '=', 20)], text: `The dream is on my steps, child. Go out and finish what came up them.` },
      {
        filter: N('ysolde'), conditions: [st(VIGIL, '=', 10)],
        text: `At dawn. Stand on the chapel steps while we sing the waking hymn, and keep the sleepwalkers off my singers. They come to the singing like moths to a lamp, and they cannot see you coming. (Wait on the chapel steps in Ribhold until dawn.)`,
      },
      {
        filter: N('ysolde'), conditions: [...OFFER, st(VIGIL, '=', 0), MOSTLY_LOOSE], actions: [go(MQ10, 30)],
        text: `Everyone has come to Ribhold to collect, child, and I am ashamed to say the Choir is in the queue. When the Gate opens (and it will open; the Wardens have powder, the Hollowkin have patience, and the Sleeper has its own ideas) someone must go down into the heart singing, or it will wake with no one beside it to sing it back. My singers will go. But you loosened the valves, and the hymn has been weak since; three of my altos fainted at dusk last night. I must know it will hold. At dawn we sing the waking hymn on the chapel steps, and the dream will come up the steps to test it. Stand between us and it. That is the Choir's debt.`,
        choices: [
          {
            text: 'I will keep your vigil.', actions: [go(VIGIL, 10)],
            response: `Thank you. Come to the steps before dawn and wait there with us. You will know them when they come: they walk with their eyes shut, and they are not ours to save any more. Lay them down gently.`,
          },
          { text: 'Not yet.', response: `Then I will pray you come. I pray for a great many things. Lately very few of them come.` },
        ],
      },
      {
        filter: N('ysolde'), conditions: [...OFFER, st(VIGIL, '=', 0)], actions: [go(MQ10, 30)],
        text: `Everyone has come to Ribhold to collect, child, and I am ashamed to say the Choir is in the queue. When the Gate opens (and it will open; the Wardens have powder, the Hollowkin have patience, and the Sleeper has its own ideas) someone must go down into the heart singing, or it will wake with no one beside it to sing it back. My singers will go. You tightened the valves, and the hymn has been sweet since, and my singers believe it will hold. Believing is not knowing. At dawn we sing the waking hymn on the chapel steps, and the dream will come up the steps to test it. Stand between us and it. That is the Choir's debt.`,
        choices: [
          {
            text: 'I will keep your vigil.', actions: [go(VIGIL, 10)],
            response: `Thank you. Come to the steps before dawn and wait there with us. You will know them when they come: they walk with their eyes shut, and they are not ours to save any more. Lay them down gently.`,
          },
          { text: 'Not yet.', response: `Then I will pray you come. I pray for a great many things. Lately very few of them come.` },
        ],
      },
      // Warden-Captain Iselde Varr: Heartseam
      {
        filter: N('iselde'), conditions: [done(SEAM), done(DREAM)],
        text: `You also paid the Hollowkin, I hear, in some currency I cannot audit. I do not object. I note. My pikemen go down with you when you go; try to bring some of them back. They are on the books.`,
      },
      { filter: N('iselde'), conditions: [done(SEAM)], text: `The debt is closed, {player}. My pikemen go down with you when you go. Try to bring some of them back. They are on the books.` },
      ISELDE_PAID,
      { filter: N('iselde'), conditions: [...SEAM_ACTIVE], text: `Saltworks. Gruss. The charge. Then the Gate, the seam, and a safe distance, which does not exist. I have explained this once, and I charge for repetition.` },
      {
        filter: N('iselde'), conditions: [...OFFER, st(SEAM, '=', 0), vr(MERCY, '=', 2)], actions: [go(MQ10, 30)],
        text: `My debt is simple, which is why I like it. The morning the Gate began to breathe, I opened a sealed packet that has sat in my strongbox for eleven years marked "only if". It is now "if". Operation Heartseam: blast the Gate with a Saltfire Charge, and harvest the heart. There is a charge in the powder store at the Saltworks; Foreman Gruss has it. Fetch it, carry it to the Heart Gate, and set it against the seam. You do not dream, so the dream cannot talk you out of walking it in. Everyone else it would.`,
        choices: [
          {
            text: 'I will carry your charge.', actions: [go(SEAM, 10)],
            response: `Good. Here are the orders; read them on the road. They are short, and very tidy. Gruss will give you the charge. Don't stand near anyone you like when it goes off.`,
          },
          { text: 'No.', response: `Then someone else will carry it, the dream will see them coming, and they will die about halfway down the pilgrim path. I will write their name beside yours.` },
        ],
      },
      {
        filter: N('iselde'), conditions: [...OFFER, st(SEAM, '=', 0), vr(MERCY, '=', 3)], actions: [go(MQ10, 30)],
        text: `I will be brief, because brevity is cheaper. The Treasury's sealed orders say: blast the Gate, harvest the heart. If I deliver the heart, I can pay Pell Sorrowby until the end of time and still buy a house in Aurel with a view of somewhere else. There is a Saltfire Charge at the Saltworks; Gruss has it. Carry it to the Heart Gate and set it against the seam. Do this, {player}, and I will forget which of us put a smuggler's hand on my collar. I am very good at forgetting. It is in my file.`,
        choices: [
          {
            text: 'I will carry your charge.', actions: [go(SEAM, 10)],
            response: `Thank you. I mean that, which is expensive of me. The orders; read them on the road. Gruss has the charge. Go quickly.`,
          },
          { text: 'No.', response: `No. Of course. Everyone on this island has learned to say no to me lately. It must be catching.` },
        ],
      },
      {
        filter: N('iselde'), conditions: [...OFFER, st(SEAM, '=', 0)], actions: [go(MQ10, 30)],
        text: `The Wardens' debt. The Treasury's sealed orders were opened the morning the Gate began to breathe: Operation Heartseam. Blast the Gate, harvest the heart. There is a Saltfire Charge in the powder store at the Saltworks, and Foreman Gruss has the key. Carry it to the Heart Gate and set it against the seam. The dream cannot see you coming, which makes you the only person on Vhal who can walk a cask of nails up to a god without being talked out of it.`,
        choices: [
          {
            text: 'I will carry your charge.', actions: [go(SEAM, 10)],
            response: `Good. The orders; read them on the road. Gruss will give you the charge. Don't stand near anyone you like when it goes off.`,
          },
          { text: 'No.', response: `Then someone else will carry it, the dream will see them coming, and they will die about halfway down the pilgrim path. I will write their name beside yours.` },
        ],
      },
      // Lieutenant Corrin Ashe: Heartseam
      { filter: N('lt_ashe'), conditions: [done(SEAM)], text: `We're square. Two of my pikemen go down with you. Bring them back if you can. I signed for them.` },
      ASHE_PAID,
      { filter: N('lt_ashe'), conditions: [...SEAM_ACTIVE], text: `Gruss, Saltworks, charge. Gate, seam, run. I'd come with you, but somebody has to stand here looking like they know what they're doing.` },
      {
        filter: N('lt_ashe'), conditions: [...OFFER, st(SEAM, '=', 0)], actions: [go(MQ10, 30)],
        text: `Here it is, and I won't dress it. Varr left a sealed packet in the strongbox: Treasury orders, "Operation Heartseam". Blast the Gate with a Saltfire Charge, harvest the heart, Tithe losses not to exceed forty in the hundred. I read that line three times. I don't like it. But the Gate's going to open whether we blow it or not, and when it does I want my people at the front with pikes, not at the back with ledgers. Fetch the charge from Gruss at the Saltworks. Set it against the seam. Do that, and the Wardens go down with you.`,
        choices: [
          {
            text: 'I will carry the charge.', actions: [go(SEAM, 10)],
            response: `Thank you. Here, the orders. Read them, so you know what we're being asked, and so somebody besides me is ashamed of it. Gruss has the charge. Don't let him talk you into two.`,
          },
          { text: 'Not this.', response: `Fair. I'd say no to me too. The offer stands till the Gate opens.` },
        ],
      },
      // Seer Ashka Nul: the Dreamers' Road
      {
        filter: N('ashka'), conditions: [done(DREAM), done(VIGIL)],
        text: `You kept the Choir's vigil and walked my road. You will go down with lullaby-singers on one side and dreamers on the other. Good. Let the heart hear both before it decides. Or before you do.`,
      },
      { filter: N('ashka'), conditions: [done(DREAM)], text: `You have paid us. My dreamers will walk down beside you when the Gate opens, eyes open, as if going home. Perhaps they are.` },
      ASHKA_PAID,
      {
        filter: N('ashka'), conditions: [st(DREAM, '=', 10), lacks(DRAUGHT)], actions: [{ type: 'giveItem', item: DRAUGHT }],
        text: `You drank it too soon, or gave it away, or the dream took it back. Here is another. Drink it at the Gate, Unwaking, not before. And take off anything the Choir has hung around your neck.`,
      },
      {
        filter: N('ashka'), conditions: [st(DREAM, '=', 10)],
        text: `Go to the Gate. Drink. Wait in the fog until the edges of the world begin to breathe with it, and then put the bone to the Gate and listen. For one breath it will see you. Do not look away.`,
      },
      {
        filter: N('ashka'), conditions: [...OFFER, st(DREAM, '=', 0)], actions: [go(MQ10, 30)],
        text: `Everyone has come to Ribhold to collect, and the Hollowkin are no better than the rest, only stranger. The Choir wants you to fight. The Wardens want you to carry. I want you to dream. Once. The Sleeper has looked at every soul on Vhal every night for a thousand years, and it has never once seen you. I want it to. Go down to the Heart Gate with this draught in you, let the fog wear you thin, and listen with the bone. For one breath you will be in the dream, and it will see you, and it will speak. Things say their names to the first face they see. Come back and tell me what it called itself.`,
        choices: [
          {
            text: 'I will walk your road.', actions: [go(DREAM, 10)],
            response: `Here: a Dreamer's Draught. It will not make you sleep. It will make you forget that you are awake. Drink it at the Gate, not before. And Unwaking: take off anything that rings.`,
          },
          { text: 'Not yet.', response: `No? Then stay awake, little stone. It is the only thing you have ever been good at.` },
        ],
      },
      // Everyone else
      GRUSS_CHARGE,
      { filter: N('gruss'), conditions: [...LIVE], text: `The Choir, the Hall and the moth-folk, all shouting in Ribhold about who's owed what. Nobody's asked what the Tithes are owed. Nobody ever does.` },
      {
        filter: N('orrin'), conditions: [...LIVE],
        text: `Three debts. One door. The bones say pay all three, or none, or one; the bones always say everything, that's how they're never wrong. But listen. The heart doesn't take coin. It takes what you did. You've been paying it all along.`,
      },
      { filter: N('pell'), conditions: [...LIVE], text: `Everybody's calling in debts this week, friend. I've never been so popular. When an island's ending, you collect early or you don't collect at all.` },
      { filter: N('maren'), conditions: [...LIVE], text: `They're asking you for things, aren't they? The big ones in Ribhold. I can see it on you. Pay what you think is fair, love, and not a herring more. And come back after and tell me. I'm owed that. You're my catch.` },
      { filter: N('callo'), conditions: [...LIVE], text: `The Cantor-Mother has asked you for a vigil, I hear. I'll pray you keep it. I'll pray louder if you don't.` },
      { filter: N('vesna'), conditions: [...LIVE], text: `The factions want things of you? Of course they do. I'd want something too, if I could think what. A measurement. Let me measure you after. If there's an after.` },
      { filter: GUARD, conditions: [...LIVE, ASHE_IN], text: `The Lieutenant's calling in the Wardens' debt, they say. Whatever it is, it's got the powder-men nervous.` },
      { filter: GUARD, conditions: [...LIVE], text: `The Captain's got a debt to call in, the Choir's got one, the moth-folk have one. I've got one too: forty in salt, to Bertil. Nobody's calling that in. Don't remind him.` },
      { conditions: [...LIVE], text: `The debts? Everybody on Vhal owes somebody. This week they're all calling it in at once.` },
    ],
  },

  // ════════════════ New: the heart ════════════════
  {
    id: 'the_heart', name: 'the heart',
    lines: [
      { conditions: [ENDED(1)], text: `The heart's awake. You can feel it if you lie on the ground: quick and light, like a bird's. Nobody lies on the ground any more. It's thought rude.` },
      { conditions: [ENDED(2)], text: `Sleeping. Properly, for once. You can hardly feel it beat. My grandmother would have wept to hear it so quiet.` },
      { conditions: [ENDED(3)], text: `Gone. Cut out and carried off to Aurel in casks. The Heartwound's just a hole now. Pilgrims still go and stand at the edge of it. I don't know what they're looking at.` },
      { conditions: [ENDED(4)], text: `Someone's asleep in it. That's what they say: someone lying down there in the heart, dreaming the island, and the dreams have gone kinder. I don't ask. I sleep better.` },
      {
        filter: N('ysolde'), conditions: [...LIVE],
        text: `Under the Gate, under the fog, a heart the size of a chapel, the first singers wrote, hung on cords of red crystal. If it can be sung to sleep from anywhere, child, it is from inside, close enough to touch. That is why my singers must go down. That is why I must know the hymn will hold.`,
      },
      { filter: N('iselde'), conditions: [...LIVE], text: `Four hundred tons, by the surveyors' best guess, of the richest dreamsalt there is or ever will be. The Choir calls it a heart. The orders forbid me to. I find, for once, that I agree with the orders.` },
      { filter: N('lt_ashe'), text: `The orders call it a seam. I've cut salt since I was six; I know what a seam looks like. A seam doesn't beat. I'll do my job. I just want it written down somewhere that I knew.` },
      { filter: N('ashka'), conditions: [...LIVE], text: `A heart is a door that has learned to want things. This one has been wanting for a thousand years. Go down and see what it wants, Unwaking. You are the only one of us who can look at it without wanting the same.` },
      { filter: N('orrin'), conditions: [...LIVE], text: `Four doors in the heart. Three of them have faces on: a singer's, a counter's, a dreamer's. The fourth door hasn't got a face. It's lying down. Ask me which one's yours. No. Don't ask.` },
      { filter: N('vesna'), conditions: [...LIVE], text: `Beats per day, for a thousand years: one. Beats per day this week: one, and a half, and something I don't have a word for. Hearts that speed up are frightened, or waking. I'd like to know which. I'd like not to be here when I find out.` },
      { filter: N('gruss'), conditions: [...LIVE], text: `Four hundred tons, the Hall says. I've dug salt all my life and never met a cask of it I didn't cough for. Four hundred tons of anything that beats, I'd leave be.` },
      { filter: N('maren'), conditions: [...LIVE], text: `My Coll used to say the heart under the island was why the fish came in at dawn: they liked the knocking. I don't know what the fish will do when it stops. I don't know what I'll do.` },
      { filter: N('callo'), conditions: [...LIVE], text: `We sing to the heart every dusk, and none of us has ever seen it. It's like singing to someone through a wall. You hope they're listening. You never know.` },
      { filter: N('pell'), conditions: [...LIVE], text: `The richest seam in the world, sitting under a fog bank with a door on it. You'd think I'd be interested. I am interested. I'm also very interested in boats.` },
      { conditions: [...LIVE], text: `The heart's under the Heartwound, behind the Gate. Every dawn it beats harder. I've started counting between the beats. I wish I hadn't.` },
      { text: `The Sleeper's heart, under the Heartwound, behind the Heart Gate. It beats once a day, at dawn; that's the Pulse. Nobody's ever seen it. Nobody who came back.` },
    ],
  },

  // ════════════════ New: the Long Breath ════════════════
  {
    id: 'long_breath', name: 'the Long Breath',
    lines: [
      { conditions: [ENDED(2)], text: `The Long Breath goes on, longer than ever. The Choir sings it at dusk and the island sleeps right through. Thanks to you, they say.` },
      { conditions: [AFTER], text: `The Long Breath is over. The Choir named their whole faith after a breath, and the breath is done. They're still choosing a new name. It's taking them a while.` },
      {
        filter: N('ysolde'), conditions: [...LIVE],
        text: `All my life the Sleeper has breathed once a day, and we called the whole of its sleep the Long Breath, and sang to keep it long. Now it has breathed in, child, and not breathed out. Every dawn the breath goes deeper. When it lets go, we will learn what it has been holding.`,
      },
      { filter: N('iselde'), conditions: [...LIVE], text: `The Choir's term for this week. My term is "the deadline".` },
      { filter: N('lt_ashe'), text: `Every dawn it breathes deeper, and every dawn my pikemen fall over. I've stopped logging it. Ink's dear.` },
      { filter: N('ashka'), conditions: [...LIVE], text: `The Choir named their faith after a breath, and now the breath is ending, and they are surprised. Breaths end, Unwaking. That is what makes them breaths.` },
      { filter: N('orrin'), conditions: [...LIVE], text: `In. ...In. ...In. It hasn't breathed out in days. Neither have I. Look at me. Am I blue? I'm going blue.` },
      { filter: N('vesna'), conditions: [...LIVE], text: `Each dawn the in-breath lengthens by about a quarter. Extend the curve and you get a breath with no end. Curves don't end that way. Something else does the ending.` },
      { filter: N('maren'), conditions: [...LIVE], text: `The Long Breath, the Choir calls it. In Brinewick we call it the bad week. The sea pulls out further every dawn, as if it's breathing in too, and comes back in with things on it.` },
      { filter: N('callo'), conditions: [...LIVE], text: `The Choir's whole faith is in that name: that if we sing, the breath stays long. This week it's longer than it has ever been, and we're singing harder than we ever have, and I'm no longer sure which of us is following which.` },
      { conditions: [...LIVE], text: `The Long Breath? It's what the Choir calls this. The god breathes in at dawn and holds it, and every morning it holds it longer. Every morning, so do we.` },
      { filter: N('ysolde'), text: `Our name, and our prayer. The Sleeper breathes once a day, and we call the whole of its sleep the Long Breath. We sing at dusk so that the breath stays long and the sleep stays deep. Breathe with me, child. Slower.` },
      { text: `The Long Breath? The Choir's word for the Sleeper's sleep. One breath a day, and the island lives in between.` },
    ],
  },

  // ════════════════ New: sleepwalkers ════════════════
  {
    id: 'sleepwalkers', name: 'sleepwalkers',
    lines: [
      { conditions: [ENDED(1)], text: `They lay down when the god woke, all of them, wherever they stood. Only the dead, after all. The Choir buried them. It took a week.` },
      { conditions: [ENDED(2)], text: `Fewer every dawn. The ones that are left lie down in the lanes when the long note comes, and the Choir carries them home.` },
      { conditions: [ENDED(3)], text: `They dropped where they stood the day the heart went. Just people, then. Dead ones. Some of them had been walking for forty years.` },
      { conditions: [ENDED(4)], text: `They woke up! Stood in the lanes blinking and asked for their mothers, and some of their mothers came. I cried. I'm not ashamed.` },
      { filter: N('maren'), conditions: [...LIVE], text: `They come up the lanes at dawn in their nightclothes, eyes shut, trying doors. Mostly they're folk who fell asleep in the Heartwound years ago. Sometimes they're folk who fell asleep in their own beds last night. That's the bit that frightens me.` },
      { filter: N('callo'), conditions: [...LIVE], text: `I sing over them in the lanes. They stop and listen, all of them, heads tilted, the way the drowned did. Then they walk on, toward Ribhold mostly. Toward the singing. As if they want to be sung to sleep properly.` },
      { filter: N('wenna'), conditions: [...LIVE], text: `From the lamp-room I see them at dawn, walking down the strand into the sea in a line, calm as you like. They walk back out at the next dawn. Some of them. I count. The count keeps changing.` },
      { filter: N('tobin'), conditions: [...LIVE], text: `My nets come up full of shoes. Sleepwalkers' shoes. They walk in, the shoes come off, the sea keeps the shoes. I've got forty-one. None of them match. I've stopped complaining. It's frightening, not complaining.` },
      { filter: N('hesk'), conditions: [...LIVE], text: `Half my regulars come in asleep now. They pay in their sleep, too, and tip better than they ever did awake. Bad for my conscience. Good for the roof.` },
      { filter: N('dace'), conditions: [...LIVE], text: `There's no form for sleepwalkers. I wrote to Ribhold for one. Ribhold wrote back asking what a form for sleepwalkers would be for. I said, "Logging." They said, "Logging what?" I didn't have an answer.` },
      { filter: N('gruss'), conditions: [...LIVE], text: `My Tithes sleepwalk into the crust and dig with their bare hands till dawn. I've stopped tying them down. Quota's quota.` },
      { filter: N('ysolde'), conditions: [...LIVE], text: `They come to the singing, child, like moths to a lamp. The dream sends them up out of the Heartwound to see whether the hymn will break. It is a test. Everything is a test this week.` },
      { filter: N('ashka'), conditions: [...LIVE], text: `They are dreams that have forgotten how to stop. The Choir calls them lost. They are not lost. They know exactly where they are going. That is what makes them so sad.` },
      { filter: N('iselde'), conditions: [...LIVE], text: `Vagrants, legally. I could hang them, but they would not notice, and it would set a very confusing precedent.` },
      { filter: N('lt_ashe'), text: `Had a man walk into the hall at dawn in his sleep, salute, and stand his watch. Best watch he's ever stood. I hadn't the heart to wake him.` },
      { filter: N('vesna'), conditions: [...LIVE], text: `Dreamrot in people, advanced. I wrote notes on the subject. The notes are now wrong. The notes are now terrifying.` },
      { filter: GUARD, conditions: [...LIVE], text: `We've orders not to harm them unless they harm us. They always harm us. They don't mean it. Somehow that's worse.` },
      { text: `Folk who fell asleep in the Heartwound and never woke. They still walk, eyes shut. Don't try to wake them. You can't, and they don't like it.` },
    ],
  },

  // ════════════════ New: the Sleeper's true name ════════════════
  {
    id: 'true_name', name: 'Oruvhaleth',
    lines: [
      {
        filter: N('ashka'), conditions: [vr(NAMED, '=', 1)],
        text: `Do not say it so loudly. Names are doors, Unwaking, and you are holding the only key to that one. Wake it with that word and it will wake knowing who it is. Sing that word to it and it will sleep past the end of the sky. I do not envy you the holding.`,
      },
      {
        filter: N('ysolde'), conditions: [vr(NAMED, '=', 1)],
        text: `Where did you... no. I know where. The first singers wrote that the Sleeper's name was sung once, as it fell, and never again, so that it would never answer to anyone. Put that word in a lullaby, child, and it would sleep until the sky forgot it. Put it in a shout... Do not put it in a shout.`,
      },
      { filter: N('iselde'), conditions: [vr(NAMED, '=', 1)], text: `Is that a place? Is it taxable? No? Then I have no further questions.` },
      { filter: N('lt_ashe'), conditions: [vr(NAMED, '=', 1)], text: `Sounds like a sneeze in Old Aurelite. ...You've gone pale. Right. I won't ask. Don't say it in the hall again; the candles went out.` },
      { filter: N('orrin'), conditions: [vr(NAMED, '=', 1)], text: `Oru... vhal... eth. Say it slow. Oru is the falling. Eth is the sky still in its mouth. And the middle bit, the vhal, that's us. We're the middle bit. The part that landed.` },
      { filter: N('vesna'), conditions: [vr(NAMED, '=', 1)], text: `Say it again. ...No. Don't. The Pulse skipped when you said it, and every needle in the shop swung toward you and stayed there. Please never say it in here again.` },
      { filter: N('maren'), conditions: [vr(NAMED, '=', 1)], text: `That's a mouthful. ...Say it again? No. Don't. The kettle went cold when you said it.` },
      { conditions: [vr(NAMED, '=', 1)], text: `Bless you.` },
      { text: `Never heard the word. Is it Hollowkin?` },
    ],
  },

  // ════════════════ New: the Saltfire Charge ════════════════
  {
    id: 'saltfire_charge', name: 'Saltfire Charge',
    lines: [
      {
        filter: N('gruss'), conditions: [st(SEAM, '=', 20), lacks(CHARGE)], actions: [{ type: 'giveItem', item: CHARGE }],
        text: `Lost it? You lost a cask of salt and nails? ...Here. I've five more. Don't tell the Hall, and don't lose this one; I'm running out of ways to write "misplaced" that don't say "exploded".`,
      },
      GRUSS_CHARGE,
      { filter: N('gruss'), conditions: [ACT3], text: `Six casks of it in the powder hut, Pattern Four, stencilled and waiting. The Hall had them shipped out eleven years ago "in case". In case of what, I asked. They said I'd know. I know.` },
      { filter: N('iselde'), conditions: [...SEAM_ACTIVE], text: `Against the seam of the Heart Gate, as it breathes out. Then retire to a safe distance. There is no safe distance; that line is in the orders for the auditors.` },
      { filter: N('lt_ashe'), conditions: [...SEAM_ACTIVE], text: `Wedge it in the seam when the Gate breathes out. Light it. Run. Pattern Four's got a short fuse; the Treasury wanted the operation "brisk".` },
      { filter: N('ysolde'), conditions: [ACT3], text: `Powder against a god's door. The Wardens believe everything opens if you hit it hard enough. Most things do. That is what frightens me.` },
      { filter: N('ashka'), conditions: [ACT3], text: `They mean to knock on a god with nails. Well. It has been knocked on with worse. It has never once answered.` },
      { filter: MINER, conditions: [ACT3], text: `The powder hut's got a Warden on it day and night now. Six casks of the red stuff. If one goes off, Joss says, we'll all wake up in Aurel.` },
      { text: `A Saltfire Charge? Warden blasting powder: red salt and nails. Don't be near one. Don't be near anyone carrying one. Are you carrying one?` },
    ],
  },

  // ════════════════ New: Lieutenant Corrin Ashe ════════════════
  {
    id: 'corrin_ashe', name: 'Corrin Ashe',
    lines: [
      { filter: N('lt_ashe'), text: `Lieutenant Corrin Ashe. Acting commander, Ribhold garrison. I'd like either the "acting" or the "commander" taken off. Soon. I'm not fussy which.` },
      { filter: N('gruss'), conditions: [ASHE_IN], text: `Corrin Ashe? She carried water for my rigs when she was six. Dropped a bucket on my foot once and told me it was my foot's fault for being there. Knew then she'd make an officer.` },
      { filter: N('ysolde'), conditions: [ASHE_IN], text: `Corrin Ashe came to the chapel the morning after she took the garrison and asked me to read the names of the drowned again, all of them, while she stood at the back. She did not sing. She did not weep. She stood very straight the whole time, which is a kind of both.` },
      { filter: N('dace'), conditions: [ASHE_IN], text: `Lieutenant Corrin Ashe. She sent me a moth: "Dace, you're a sergeant, don't argue." I didn't argue. I didn't know you could do that by moth.` },
      { filter: N('pell'), conditions: [ASHE_IN], text: `Corrin Ashe? Honest, saltborn, can't be bought. I tried. She gave the coin back with a receipt. Terrible for business. I quite like her.` },
      { filter: N('ashka'), conditions: [ASHE_IN], text: `The new red captain dreams of a pick, Unwaking: every night, one pick, swinging, never striking. I do not think she knows yet what she is digging for.` },
      { filter: N('orrin'), conditions: [ASHE_IN], text: `Ashe. Ash. What's left after a fire. Good name for a captain after a captain.` },
      { filter: GUARD, conditions: [ASHE_IN], text: `The Lieutenant? Hard, but fair. Knows every one of our names. The Captain knew our numbers.` },
      { conditions: [ASHE_IN], text: `The new Warden commander in Ribhold. Saltborn, they say; came up from the rigs. Put the old Captain in irons herself.` },
    ],
  },

  // ════════════════ Extended topics (lines are prepended) ════════════════
  {
    id: 'rumors', name: 'latest rumors',
    lines: [
      { conditions: [ENDED(1)], text: `They say the island's moving. Not at dawn: all the time, slow, like a chest. Sefton swears the Fang Light's a foot further from the sea than it was. Wenna says that's nonsense. Wenna's moved her bed.` },
      { conditions: [ENDED(2)], text: `They say the whole Choir sleeps through the dusk song now. The whole Choir! And nothing bad happens. Hard to know what to do with yourself, when nothing bad happens.` },
      { conditions: [ENDED(3)], text: `They say there's a ship a week from Aurel now, for the heart-salt. They say the Concordat means to rename the island. They haven't decided what to. "Vhal" is apparently too short.` },
      { conditions: [ENDED(4)], text: `They say someone's asleep in the heart, and if you go down and sit with them, you dream about your mother. Hesk went. He won't say what he dreamed. He's been kind to his customers for a week. It's unnerving.` },
      { filter: N('maren'), conditions: [...LIVE], text: `Old Sefton walked into the sea in his sleep last night and walked back out at dawn, still asleep, with a fish in each hand. He's never caught two fish in his life. He's insufferable.` },
      { filter: N('pell'), conditions: [...LIVE], text: `The Wardens are moving powder up the pilgrim path by night. The Choir's moving singers. The Hollowkin are moving themselves. And I'm moving people off the island, quietly, at a price. Everybody's moving something.` },
      { filter: N('hesk'), conditions: [...LIVE, ASHE_IN], text: `A Warden courier came through at dawn, white as a sheet: something about the Captain and a cell wall. Then he fell asleep at my bar mid-sentence. I put a blanket on him. I'm not a monster.` },
      { filter: N('hesk'), conditions: [...LIVE], text: `Miners off the Saltworks were in. Said the Hall's sent for the powder. Said it the way you'd say the Hall's sent for the priest.` },
      { filter: N('wenna'), conditions: [...LIVE], text: `The sea pulls back further every dawn now, as if it's breathing in with the Gate. This morning I could see the Grey Mercy's keel right out past the dock, dry. It was full of shoes.` },
      { filter: N('tobin'), conditions: [...LIVE], text: `Fish won't bite at dawn any more. They lie on the bottom, flat, like they're waiting for something big to pass over.` },
      { filter: N('callo'), conditions: [...LIVE], text: `The Cantor-Mother has the whole Choir singing in shifts, dusk to dawn and dawn to dusk. Brother Tam fell asleep mid-note and finished the note in his sleep. Best he's ever sung.` },
      { filter: N('bertil'), conditions: [...LIVE], text: `The Hollowkin are camped in the street outside my inn. The Seer herself, on a rug, with moths. I offered her a room. She said she prefers to be where the dream can find her. I said the dream can find her in a room. She said not in my rooms. I'm choosing to take that as a compliment. I am a professional.` },
      { filter: N('merrick'), conditions: [...LIVE], text: `The Wardens have me forging pike-heads round the clock. Then the Choir came asking for bell-clappers. Then the Hollowkin came asking for nothing, and sat in my forge for an hour watching the fire. That was the strangest order of the three.` },
      { filter: N('vesna'), conditions: [...LIVE], text: `The Pulse isn't one beat any more, or two. It's a breath that won't end. I've written to the Collegium in Aurel. By the time they answer, I'll be either famous or an island.` },
      { filter: N('sabe'), conditions: [...LIVE], text: `Gristle won't fly over the Heartwound at all now; she won't even face it. She sits on the roost with her back to it, like a cat that's been insulted.` },
      { filter: N('thessaly'), conditions: [...LIVE], text: `Ashka's gone up to Ribhold with half of Sporewell! She took the good rugs. She left me the bones. The bones keep turning to face north. I've put a hat over them.` },
      { filter: N('kiv'), conditions: [...LIVE], text: `Seer's in Ribhold, sitting in the street. Half the camp went with her. The other half sleepwalks there at night and walks back at dawn. Saves on moths.` },
      { filter: N('tull'), conditions: [...LIVE], text: `I flew the Seer up to Ribhold myself! She sang the whole way. Badly. The moth enjoyed it. I didn't. Don't tell her.` },
      { filter: N('iru'), conditions: [...LIVE], text: `Hush won't land in Brinewick at dawn now. Too many sleepwalkers on the strand. She doesn't like being looked at by people with their eyes shut.` },
      { filter: N('gruss'), conditions: [...LIVE], text: `Hall's sent for the powder. Pattern Four. Six casks in the hut and a Warden on the door who flinches every time I sneeze.` },
      { filter: N('orrin'), conditions: [...LIVE], text: `The bones say four things will happen and one of them won't. The gulls say three. The fog says nothing, very loudly. I'm with the fog.` },
      { filter: N('lt_ashe'), conditions: [...LIVE], text: `There's a rumour the Captain's been seen at Gullrock. There's a rumour she's in Aurel. There's a rumour she's in my dreams. Only one of those I can do anything about, and I'm not sleeping.` },
      { filter: N('iselde'), conditions: [...LIVE], text: `I don't trade in rumours. Here is a report: the Choir and the Hollowkin have been seen sharing soup. If that is not the end of the world, I do not know what is.` },
      { filter: N('ysolde'), conditions: [...LIVE], text: `Ashka Nul is camped in the street below my chapel, child. Every morning I send her soup. Every evening she sends me moths. We have not spoken in thirty years. We are speaking a little, now. Through the moths.` },
      { filter: N('ashka'), conditions: [...LIVE], text: `Ysolde sends me soup. Terrible soup; the Choir boils everything until it repents. I eat it. I send her moths. She pretends to be annoyed. Two old women at the end of the world, Unwaking, being polite.` },
      { filter: GUARD, conditions: [...LIVE], text: `Sappers are sleeping in their boots by the pilgrim path. Choir's singing in shifts. Moth-folk are camped by the inn. Whatever happens at the Gate, everybody wants a good seat.` },
      { conditions: [...LIVE], text: `They say the Pulse knocked the chapel bell off its hook in Ribhold, and it kept ringing on the floor.` },
    ],
  },
  {
    id: 'advice', name: 'little advice',
    lines: [
      { filter: N('lt_ashe'), text: `Count what you've got before you spend it. Pikemen, coin, days. Especially days.` },
      { filter: N('maren'), conditions: [...LIVE], text: `Whatever they ask of you, love, ask them back what it costs. Then ask who pays. Then ask again, because the first answer's always wrong.` },
      { filter: N('orrin'), conditions: [...LIVE], text: `When you stand in the heart, don't listen to the heart. Listen to the ones who walked down with you. And if nobody walked down with you, think about why.` },
      { filter: N('ashka'), conditions: [...LIVE], text: `Take off anything that rings.` },
      { conditions: [...LIVE], text: `Sleep with your boots on. That's all anyone's saying this week.` },
    ],
  },
  {
    id: 'background', name: 'background',
    lines: [
      {
        filter: N('lt_ashe'),
        text: `Saltborn. Born in the Saltworks bunkhouse to a Tithe who died digging and a Tithe who didn't. Carried water for the rigs at six, carried a pike at sixteen, made lieutenant at thirty because I can read a ledger and I don't steal from it. The Captain taught me the first part. I taught myself the second.`,
      },
    ],
  },
  {
    id: 'iselde_varr', name: 'Iselde Varr',
    lines: [
      { filter: N('lt_ashe'), text: `She taught me to read a ledger, and I used every bit of it on her. I'd like to tell you I enjoyed it. ...She left the cell tidier than she found it. Folded the blanket. Squared the bucket. I keep thinking about that.` },
      { filter: N('ysolde'), conditions: [ACT3, ASHE_IN], text: `Iselde is gone, child. Walked out through a crack the Pulse made in her cell, they say, as if she had an appointment. I hope she has one. I hope it is with a very good accountant, somewhere far away, who asks her every question twice.` },
      { filter: N('dace'), conditions: [ACT3, ASHE_IN], text: `The Captain's gone. Six years I served under her and never once saw her untidy, and the cell they kept her in was spotless when they found it empty. I don't know why that's the part that bothers me.` },
      { filter: N('pell'), conditions: [...LIVE, vr(MERCY, '=', 3)], text: `The Warden-Captain and I are closer than ever. She pays more every week. I've started sending her little notes of encouragement. She burns them. I can tell by the smoke.` },
      { filter: N('gruss'), conditions: [...LIVE, vr(MERCY, '=', 2)], text: `The Captain's never been in better health. She sends me notes now. Notes. With "please" on them. I'm frightened.` },
      { conditions: [ACT3, ASHE_IN], text: `The old Warden-Captain? Gone. Walked out through a crack in her cell wall the morning of the big Pulse. Nobody's seen her since. Nobody's looking very hard.` },
      { conditions: [...LIVE, vr(MERCY, '=', 2)], text: `The Captain? Never better. Walks about like she's already won something. Maybe she has.` },
    ],
  },
  {
    id: 'cantor_mother', name: 'Cantor-Mother',
    lines: [
      { filter: N('ashka'), conditions: [...LIVE], text: `Ysolde sends me soup every morning. She has not spoken to me in thirty years, and now she sends soup. I think it is the nicest thing anyone has ever said to me.` },
      { filter: N('lt_ashe'), text: `The Cantor-Mother read the names. All of them. That's what started it. I owe her for that, and I don't like owing anyone.` },
    ],
  },
  {
    id: 'ashka_nul', name: 'Ashka Nul',
    lines: [
      { filter: N('ysolde'), conditions: [...LIVE], text: `Ashka is sitting in the street below my window with half of Sporewell, waiting for the end of the world. We were friends once, as girls, before we each decided the other was wrong. I send her soup. She sends me moths. It is the most we have said to each other in thirty years.` },
      { filter: N('thessaly'), conditions: [...LIVE], text: `Gone to Ribhold! She said the dream told her to sit in a street. I said which street. She said she'd know it when she sat in it.` },
      { conditions: [...LIVE], text: `The Hollowkin seer's camped in the street in Ribhold, between the inn and the Warden Hall. Moths all over her. She doesn't seem to mind.` },
    ],
  },
  {
    id: 'heart_gate', name: 'Heart Gate',
    lines: [
      { conditions: [ENDED(4)], text: `There's a guard on the Heart Gate now, day and night. Not to keep anyone out. To keep anyone from waking whoever's asleep down there.` },
      { conditions: [AFTER], text: `The Heart Gate just stands open now. Nobody guards it. There's nothing left down there that anybody can take back.` },
      { filter: N('iselde'), conditions: [...LIVE, GATE_SHUT], text: `Breathing like a bellows. My sappers have measured the seam at its widest: a hand's breadth. Enough for a cask. That is what I find myself thinking about, these days: whether things are wide enough for a cask.` },
      { filter: N('lt_ashe'), conditions: [GATE_SHUT], text: `Seam opens a hand's width at the top of every breath. My sappers measured it with their hands. Two of them still have both.` },
      { filter: N('ysolde'), conditions: [...LIVE, GATE_SHUT], text: `Every dawn it breathes deeper. Soon it will breathe out and not breathe in again, and when that happens, child, someone must already be standing in front of it.` },
      { filter: N('ashka'), conditions: [...LIVE, GATE_SHUT], text: `It breathes in, and holds it, and holds it. A door that holds its breath is a door that is about to say something.` },
      { filter: N('orrin'), conditions: [...LIVE, GATE_SHUT], text: `Knock knock. Who's there? Not yet. Not yet who? ...Not yet.` },
      { conditions: [...LIVE, GATE_OPEN], text: `It's open. The Heart Gate's open. You can see the red from the rim of the Heartwound, like looking down a throat. Nobody goes near it but the mad and the paid.` },
      { conditions: [...LIVE, GATE_SHUT], text: `The Heart Gate's breathing deeper every dawn. They say you can hear it from the pilgrim path now, like someone snoring under a mountain.` },
    ],
  },
  {
    id: 'the_pulse', name: 'the Pulse',
    lines: [
      { conditions: [ENDED(1)], text: `No Pulse any more. The ground just moves, slow, all day, like a chest. Took me a week to stop feeling seasick.` },
      { conditions: [ENDED(2)], text: `Soft as a whisper now. I slept through it this morning. First time in my life.` },
      { conditions: [ENDED(3)], text: `Gone. No more thump at dawn. You'd think we'd be glad. Everyone still wakes at dawn anyway, and lies there, waiting.` },
      { conditions: [ENDED(4)], text: `It's different now. Gentle. Like a knock from someone who knows they're welcome.` },
      { filter: N('vesna'), conditions: [...LIVE], text: `I measured this morning's Pulse at four times last month's, and my instruments now live on the floor. A little more, and I expect the Gate will stop being a gate. I'd like to be wrong. I'm so rarely wrong.` },
      { filter: N('maren'), conditions: [...LIVE], text: `It's not a thump on the table any more, love. It's a kick at the door. This morning it threw my kettle clean across the hut. I've tied the kettle down. I've tied the cat down.` },
      { filter: N('orrin'), conditions: [...LIVE], text: `Thump. Thump-thump. Thump-thump-thump. It's counting up. When it gets to the number it wants, it'll stop counting.` },
      { conditions: [...LIVE], text: `The Pulse threw me out of bed this morning. Yesterday it threw the bed. Tomorrow I'm sleeping on the floor.` },
    ],
  },
  {
    id: 'the_sleeper', name: 'the Sleeper',
    lines: [
      { conditions: [ENDED(1)], text: `Awake. It's awake. Looking at the sky, they say. I don't know what it's thinking. I don't think it's thinking about us.` },
      { conditions: [ENDED(2)], text: `Sleeping sound, deeper than ever. The Choir says it'll sleep till the sky forgets it.` },
      { conditions: [ENDED(3)], text: `Dead. Finally. The Choir always said an island is only a god that hasn't finished dying. Well. It's finished.` },
      { conditions: [ENDED(4)], text: `Gone. Fell off upwards, they say, into the sky. And someone's dreaming in its place. Someone kinder.` },
      { filter: N('orrin'), conditions: [...LIVE], text: `It fell with its eyes shut and its mouth open, and it's still falling, and this week it's started to notice.` },
      { filter: N('ashka'), conditions: [...LIVE], text: `It is turning over. Every dawn a little further. Soon it will lie on its back with its eyes open, looking at the thing it fell out of. I would like to be there. I am frightened to be there.` },
    ],
  },
  {
    id: 'unwaking', name: 'Unwaking',
    lines: [
      { conditions: [ENDED(4)], text: `Unwaking? Not any more, they say. The one who didn't dream is dreaming all of us now. Mind your manners. You might be in it.` },
      { filter: N('ashka'), conditions: [...LIVE], text: `Everyone wants the one who does not dream, this week, and they all want you for the same reason: a god cannot talk you out of anything. It is a lonely thing to be useful for.` },
      { filter: N('ysolde'), conditions: [...LIVE], text: `Nothing holds you up, child; I told you that once. Nothing holds you back, either. I did not tell you that. I should have.` },
      {
        filter: N('orrin'), conditions: [...LIVE],
        text: `The one who does not dream will stand in the heart and choose. That's the old bit; it's in the burned book in the Seer's tent, and I scratched my name in it when I was nine. The new bit, the bit the bones won't stop saying, is this: the one who does not dream will have to learn. Learn what, I asked. They went quiet. Bones never finish a sentence.`,
      },
      { filter: N('iselde'), conditions: [...LIVE], text: `I called it moth-witch poetry. I still do. I have also had your name moved to the top of a list, which is how I take poetry seriously.` },
    ],
  },
  {
    id: 'salt_wardens', name: 'Salt Wardens',
    lines: [
      { filter: N('lt_ashe'), text: `We're the law on Vhal. I'd like that to mean something again. It'll take a while. Ask me after the end of the world.` },
      { filter: GUARD, conditions: [...LIVE, ASHE_IN], text: `New Lieutenant, new orders: no more "lost to the Pulse" in the logs unless it actually was. Half the logs are blank now. Very honest. Very short.` },
    ],
  },
  {
    id: 'hollowkin', name: 'Hollowkin',
    lines: [
      { filter: N('ysolde'), conditions: [...LIVE], text: `They have come up to Ribhold to wait for their god to wake, and they sit in the street with their eyes open, and they are very polite to my singers. I find I do not know how to be angry with polite people at the end of the world.` },
      { filter: N('iselde'), conditions: [...LIVE], text: `Half of Sporewell is camped in my city. They pay no tolls, they pay no rent, and they look at my sappers as if my sappers were weather. I am told this is a mark of respect.` },
    ],
  },
  {
    id: 'the_choir', name: 'the Choir',
    lines: [
      { filter: N('ashka'), conditions: [...LIVE], text: `The Choir sings in shifts now, dusk to dawn to dusk, and their voices are breaking. I sit in the street and listen. A lullaby is a beautiful thing, Unwaking, right up until the moment the child is grown.` },
    ],
  },
  {
    id: 'tuning_bone', name: 'Tuning Bone',
    lines: [
      { filter: N('ashka'), conditions: [st(DREAM, '=', 10)], text: `At the Gate, when your head is thin as paper. Put the bone to the bone, and listen with the part of you that is drowning.` },
      { filter: N('orrin'), conditions: [...LIVE], text: `It's gone quiet, hasn't it? Only the heart left to hum toward. The bone knows where you're going. It's just being polite and not saying.` },
      { filter: N('ysolde'), conditions: [...LIVE], text: `The first singers cut it from the Sleeper's ear so they could hear it stir. It has heard enough now, I think. When you go down, it will go with you. Bones always want to go home.` },
    ],
  },
  {
    id: 'heartwound', name: 'Heartwound',
    lines: [
      { filter: N('callo'), conditions: [...LIVE], text: `The fog comes right up the pilgrim path to the coast road at dawn now. I sang into it yesterday and it sang back: not words, just the note, held. I came home and didn't sleep.` },
      { conditions: [...LIVE], text: `The Heartwound's fog is out past the pilgrim path now. Go round. Further round than you think.` },
    ],
  },
  {
    id: 'strake', name: 'Strake',
    lines: [
      { filter: N('lt_ashe'), text: `Pelham Strake. Never met him. I've read his ledger cover to cover, twice. Every column true. That's the most dangerous thing a man can be on this island, and he was it all the way to the bottom of the sea.` },
    ],
  },
];
