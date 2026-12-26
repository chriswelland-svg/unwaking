/**
 * UNWAKING — ACT II dialogue: greetings and topics.
 *
 * Merge rules (engine):
 *   • GREETINGS2 are checked BEFORE every Act I greeting, so each greeting here is gated by an Act II condition
 *     (quest stage, questDone mq04, an Act II var or item) or filtered to an Act II NPC (captain_hesse).
 *   • TOPICS2 entries whose id already exists in Act I have their lines PREPENDED to the Act I lines; those lines
 *     are gated the same way. New ids become new topics.
 *   • First match wins everywhere, so each list runs specific → generic.
 *
 * Extended Act I topics: rumors, advice, background, grey_mercy, the_sinking, tuning_bone, heart_gate, unwaking,
 * iselde_varr, cantor_mother, salt_wardens, hollowkin, the_pulse, heartwound.
 * New topics: valves, saltvein, rootdeep, marrow_vault, gullrock, drowned_crew, strake, hesse, the_diligence.
 *
 * Vars read/written here are documented at the head of act2/quests.ts. `random` chances are percentages.
 */
import type { Action, CompareOp, Condition, DialogueFilter, DialogueLine, TopicDef } from '../types';

// ── ids ──
const MQ4 = 'mq04_three_voices';
const MQ5 = 'mq05_the_listening';
const MQ8 = 'mq08_valve_ribs';
const MQ9 = 'mq09_grey_mercy';
const DROWN = 'sq_drowned_crew';
const HESSE = 'captain_hesse';
const LEDGER = 'misc_auditor_ledger';
const KEY_VAULT = 'key_marrow_vault';
const FATE = 'mq09_hesse_fate';
const MET = 'mq09_hesse_met';
const TIDIED = 'mq09_hesse_tidied';
const MERCY = 'mq_mercy';
const SALT = 'valve_salt';
const WEALD = 'valve_weald';
const RIBS = 'valve_ribs';
const HEART = 'heartgate_state';

// ── helpers ──
const st = (quest: string, op: CompareOp, value: number): Condition => ({ type: 'stage', quest, op, value });
const vr = (name: string, op: CompareOp, value: number): Condition => ({ type: 'var', name, op, value });
const done = (quest: string): Condition => ({ type: 'questDone', quest });
const notDone = (quest: string): Condition => ({ type: 'not', cond: done(quest) });
const any = (...conds: Condition[]): Condition => ({ type: 'any', conds });
const all = (...conds: Condition[]): Condition => ({ type: 'all', conds });
const has = (item: string, n = 1): Condition => ({ type: 'item', item, op: '>=', value: n });
const lacks = (item: string): Condition => ({ type: 'item', item, op: '<', value: 1 });
const member = (faction: string): Condition => ({ type: 'faction', faction, op: '>=', value: 0 });
const outsider = (faction: string): Condition => ({ type: 'faction', faction, op: '<', value: 0 });
const disp = (op: CompareOp, value: number): Condition => ({ type: 'disposition', op, value });
const chance = (percent: number): Condition => ({ type: 'random', chance: percent });
const dead = (target: string): Condition => ({ type: 'dead', target });
const alleg = (n: number): Condition => vr('mq_allegiance', '=', n);
const go = (quest: string, stage: number): Action => ({ type: 'stage', quest, stage });
const setVar = (name: string, value: number): Action => ({ type: 'setVar', name, value });
const msg = (text: string): Action => ({ type: 'message', text });
const N = (npc: string | string[]): DialogueFilter => ({ npc });
const GUARD: DialogueFilter = { guard: true };
const MINER: DialogueFilter = { calling: 'Miner' };
const LEADERS = ['ashka', 'iselde', 'ysolde'];

// ── valve state ──
const LISTENING: Condition[] = [st(MQ5, '>=', 20), st(MQ5, '<', 100)];
const FINISHED = st(MQ5, '>=', 100);
const twoOf = (v: number): Condition => any(
  all(vr(SALT, '=', v), vr(WEALD, '=', v)), all(vr(SALT, '=', v), vr(RIBS, '=', v)), all(vr(WEALD, '=', v), vr(RIBS, '=', v)),
);
const MOSTLY_LOOSE = twoOf(1);
const MOSTLY_TIGHT = twoOf(2);
const ANY_LOOSE = any(vr(SALT, '=', 1), vr(WEALD, '=', 1), vr(RIBS, '=', 1));
const ANY_TIGHT = any(vr(SALT, '=', 2), vr(WEALD, '=', 2), vr(RIBS, '=', 2));
const ANY_TUNED = any(vr(SALT, '>', 0), vr(WEALD, '>', 0), vr(RIBS, '>', 0));

// ───────────────────────────── shared lines ─────────────────────────────

/** Before Act II, Captain Hesse will not talk about the sinking. */
const HESSE_CAGEY: DialogueLine = {
  filter: N(HESSE), conditions: [notDone(MQ4)],
  text: `No. Not that. Not to you, not yet, not sober. Go away and come back when the island's louder. Everyone will be talking then.`,
};

// Rumours that start "What the Sea Kept" (all mention Gullrock).
const MAREN_GULLROCK = `There's smoke coming out of the sea caves at Gullrock, west along the coast past the Fang Light. Nobody lives at Gullrock; my grandmother tried it for a week and came home with gulls in her hair. Sefton took his boat round on Fourth-day and swears he saw a man at the cave mouth with a lamp and a sword, and the drowned crew of the Grey Mercy standing on the sand below him, quiet as a congregation, all facing in.`;
const PELL_GULLROCK = `Free sample, since you're a regular. One of my runners puts in at Gullrock, west past the Fang Light, on nights when the Wardens are feeling diligent. Last month he found the caves already let. A man in a good coat gone bad, a Warden cutlass, and the shakes. My runner knew him from the old night runs off the Fingers. Funny thing about that man: he's supposed to be drowned.`;
const WENNA_GULLROCK = `There's a light in the sea caves at Gullrock, west of here, low on the water. I see it from the lamp-room most nights. Nobody's lived at Gullrock since before my time. And at dawn there are figures on the sand below it, standing in a row facing the caves, like people outside a house where someone owes them money. I'd say it was the drowned crew of the Grey Mercy, if I believed in that sort of thing. I keep a lighthouse. I believe in that sort of thing.`;
const HESK_GULLROCK = `Fella came in a month back, hood up, sea-captain's coat gone green at the cuffs. Paid in Warden silver for six bottles and a sack of salt bread, asked me had I seen the drowned crew walking, and went out west along the strand. West. There's nothing west of the Fang Light but Gullrock, and nothing at Gullrock but sea caves and gulls. I'd have forgotten him, except nobody pays me in silver. Nobody.`;

// ── Strake's ledger: the three buyers (used in both 'strake' and 'grey_mercy') ──
const ISELDE_LEDGER: DialogueLine = {
  filter: N('iselde'), conditions: [has(LEDGER), st(MQ9, '=', 40)],
  text: `Put it on the table. Gently; it's been through enough, and so have I. ...Strake's hand. I'd know it anywhere. He wrote me eleven letters before he sailed, each politer than the last. Here is what happens now, {player}. You give me that ledger, and I give you three hundred in silver, which is exactly what it cost me the first time, and we go on being useful to each other. Or you walk out of here with it, and you sleep somewhere tonight, and every night after. Everyone sleeps somewhere.`,
  choices: [
    {
      text: 'Hand her the ledger.', conditions: [member('wardens')],
      actions: [{ type: 'promote', faction: 'wardens' }, go(MQ9, 110)],
      response: `Thank you. ...There. Listen to it burn; that's the sound of an account closing. Three hundred, as promised: the going rate. I should know. And a better rank in front of your name, since you have shown you understand what the job actually is. As for Corvan: no, don't tell me where he is. I'll find him. I always find what I've written off.`,
    },
    {
      text: 'Hand her the ledger.', conditions: [outsider('wardens')],
      actions: [go(MQ9, 110)],
      response: `Thank you. ...There. Listen to it burn; that's the sound of an account closing. Three hundred, as promised: the going rate. I should know. As for Corvan: no, don't tell me where he is. I'll find him. I always find what I've written off.`,
    },
    {
      text: `No. It's going somewhere you can't burn it.`, actions: [{ type: 'disposition', amount: -25 }],
      response: `Then carry it carefully. Paper burns. So do inns. So do the people asleep in them. Good day, {player}.`,
    },
    { text: `I'll think about it.`, response: `Think quickly. I have already finished thinking about you.` },
  ],
};

const YSOLDE_LEDGER: DialogueLine = {
  filter: N('ysolde'), conditions: [has(LEDGER), st(MQ9, '=', 40)],
  text: `What is that you carry, child? It is heavy in a way books are not. ...Show me. ...Oh. Oh, Iselde. Every cask written down as lost to the Pulse, and the Choir took its tithe only of the casks that were not. We have been singing over her thefts for years and calling it gratitude. And the Grey Mercy: two hundred and forty-four souls, to drown one clerk who could count. Give it to me. I will read it aloud at dusk, every line, so the island hears it, and then it goes to Aurel on the pilgrim boat under the Choir's seal, where she cannot reach it.`,
  choices: [
    {
      text: 'Give her the ledger.', conditions: [member('choir')],
      actions: [{ type: 'promote', faction: 'choir' }, go(MQ9, 100)],
      response: `Thank you, {rank}. Yes: a higher word for you; you have carried something heavier than any hymn. It will cost us. The Wardens hold the gate and count the salt, and from tonight they will count us very carefully. Let them. Some things are worth being counted for.`,
    },
    {
      text: 'Give her the ledger.', conditions: [outsider('choir')],
      actions: [go(MQ9, 100)],
      response: `Thank you, child. It will cost us. The Wardens hold the gate and count the salt, and from tonight they will count us very carefully. Let them. Some things are worth being counted for. Come at dusk. I would like you to hear their names.`,
    },
    { text: 'Not yet.', response: `Not yet. Then carry it carefully. Iselde Varr has very good hearing for the sound of her own name.` },
  ],
};

const PELL_LEDGER: DialogueLine = {
  filter: N('pell'), conditions: [has(LEDGER), st(MQ9, '=', 40)],
  text: `Don't hand it to me. Just open it. ...Well. Well, well. Three years of her "lost" casks, and here's the cutter that carried them, and here's the buyer, and here are her initials, tidy as a nun's. She's been running salt past the Fingers on a Warden cutter while she hangs my runners for a pocketful. That isn't a ledger, friend. It's a leash. Whoever holds it walks the Warden-Captain. A hundred and fifty, and a seat at my table. The Choir would only read it aloud. I'll read it to her, a page at a time, for as long as she pays.`,
  choices: [
    {
      text: `It's yours. (Join the Quiet Hands.)`, conditions: [outsider('quiet_hands')],
      actions: [{ type: 'joinFaction', faction: 'quiet_hands' }, go(MQ9, 120)],
      response: `Lovely. A hundred and fifty, and you're a Lookout now, which means you look out, mostly for people in red. The Captain will get a letter on the first of every month. Very polite. I'll draw a little hand at the bottom. She'll know.`,
    },
    {
      text: `It's yours.`, conditions: [member('quiet_hands')],
      actions: [{ type: 'promote', faction: 'quiet_hands' }, go(MQ9, 120)],
      response: `Lovely. A hundred and fifty, and a step up the table; you've earned it, {rank}. The Captain will get a letter on the first of every month. Very polite. I'll draw a little hand at the bottom. She'll know.`,
    },
    { text: `No. Some things shouldn't be for sale.`, response: `Everything's for sale. Some things just haven't met their buyer. I'll be here, mending nets.` },
  ],
};

// ───────────────────────────── GREETINGS ─────────────────────────────
export const GREETINGS2: DialogueLine[] = [
  // ── Captain Corvan Hesse (an Act II NPC: every greeting he has lives here) ──
  {
    filter: N(HESSE), conditions: [notDone(MQ4)],
    text: `Out. Out of my cave. I've nothing worth stealing and nothing worth hearing, and if you leave that door open the things on the sand will follow you in.`,
  },
  {
    filter: N(HESSE), conditions: [vr(MERCY, '=', 1)],
    text: `The Choir has it? Then she'll hang, or I will, or the Concordat will hang us side by side to save on rope. Fair. That's fair. Sit, if you like. I've run out of things to be frightened of. It's very restful.`,
  },
  {
    filter: N(HESSE), conditions: [vr(MERCY, '=', 3)],
    text: `Pell Sorrowby. You gave it to a Brinewick net-mender. Of course you did. I'd have done the same, if I'd had the stomach, which is a strange word for it.`,
  },
  {
    filter: N(HESSE), conditions: [vr(FATE, '=', 1)],
    text: `I'm going. I'm going. Give me until the tide turns; they don't watch the water when it's going out. And thank you. No. Don't take the thank-you. I haven't the right to give it.`,
  },
  {
    filter: N(HESSE), conditions: [vr(FATE, '=', 2)],
    text: `You've got the key. Take what's in the chest and go. Leave me the cave and the bottle, and I'll leave you the rest of the island.`,
  },
  {
    filter: N(HESSE), conditions: [vr(MET, '=', 0)], actions: [setVar(MET, 1)],
    text: `Stop. Stop there, by the door, where the light can see you. Hands. Both of them. ...You came along the strand? Past them? Past my crew? They let you by. They never let anyone by. Who are you? No. Wait. I know your face. A hatch-cover, and rigging round your neck, and the sea in your mouth. You were dead. I looked straight at you and you were dead, and I rowed away.`,
    choices: [
      {
        text: 'Then tell me why you rowed away.',
        response: `Because I was paid to. Sit. Not there; that's where the cutlass lives. ...Ask me about the Grey Mercy, and I'll tell you all of it, in order, the way I tell it to that wall every night. Someone ought to hear it once. You've the best right of anyone. You're the only one left to have it.`,
      },
      {
        text: `Put the cutlass down. I'm not here to kill you.`,
        response: `Everyone's here to kill me. The sea is. The Warden-Captain is. Thirty men on the sand are, very patiently. ...There. It's down. It's near, but it's down. Ask me about the Grey Mercy, if that's what you came for.`,
      },
      {
        text: `"Iselde Varr sends her regards."`,
        actions: [msg(`Hesse goes the colour of old sailcloth. "Then she can have mine," he says, and the cutlass comes up.`), { type: 'attack' }],
      },
    ],
  },
  {
    filter: N(HESSE), conditions: [st(MQ9, '>=', 30)],
    text: `Still here. Still sorry. Still not drunk enough for either. Ask what you like. Telling it is the only useful thing left in me.`,
  },
  {
    filter: N(HESSE),
    text: `You again. The one the sea gave back. Ask, then. Ask me about the Grey Mercy. I've been waiting a year for somebody to ask.`,
  },

  // ── Holding Strake's ledger outranks everything else these two have to say ──
  {
    filter: N('iselde'), conditions: [has(LEDGER), st(MQ9, '=', 40)],
    text: `Close the door. No: with you on this side of it. ...You have been to Gullrock, and you have come back carrying something that does not belong to you, and you have walked it into my hall. That is either very brave or very stupid, and in my experience the two are filed together. Ask me about Strake. Let us be civil while we can.`,
  },
  {
    filter: N('pell'), conditions: [has(LEDGER), st(MQ9, '=', 40)],
    text: `Shut the door. Properly; the latch sticks. ...You're carrying something heavier than it looks. You stand like a man with a brick in his coat and a wedding to get to. Is that what I think it is? Ask me about Strake. Quietly.`,
  },

  // ── The Listening begins: the voice the player chose in Three Voices sends them to the Heart Gate ──
  {
    filter: N('ashka'), conditions: [done(MQ4), st(MQ5, '<=', 10), alleg(1)], actions: [go(MQ5, 10)],
    text: `Kin. Do you feel it at dawn? The heart beats harder every morning, and the bone in your coat beats back a little late, like a child trying to keep step. It wants the Heart Gate. Go down into the Heartwound, stand before the Gate, and use the Tuning Bone there. Listen. The Gate will tell you where the valves are hidden. It has waited a thousand years for an ear.`,
  },
  {
    filter: N('iselde'), conditions: [done(MQ4), st(MQ5, '<=', 10), alleg(2)], actions: [go(MQ5, 10)],
    text: `There you are. My sappers have been sitting on their picks for a week, waiting on a Tithe with a bone. Orders, {rank}: go into the Heartwound, stand at the Heart Gate, and do whatever it is you do with that relic. Use it there. Then tell me where the valves are. In writing, if you can manage it.`,
  },
  {
    filter: N('ysolde'), conditions: [done(MQ4), st(MQ5, '<=', 10), alleg(3)], actions: [go(MQ5, 10)],
    text: `Child. You have been hearing it at night, haven't you? The heart, and the bone answering. The first singers wrote that the bone would lead its ear to the Heart Gate, and the Gate would tell the ear where the valves lie. Go down to it. Hold the Tuning Bone to the Gate, use it, and listen. Then come home and tell me, so that we can sing them shut.`,
  },
  {
    filter: N('orrin'), conditions: [done(MQ4), st(MQ5, '<=', 10), alleg(4)], actions: [go(MQ5, 10)],
    text: `Nobody's. You're nobody's. The bones like that; they're nobody's too. Listen, listen: take the bone in your coat down into the Heartwound and hold it to the Heart Gate. Use it there. Don't knock. The Gate knocks back.`,
  },

  // ── What the Sea Kept: after the ledger changes hands ──
  {
    filter: N('iselde'), conditions: [vr(MERCY, '=', 1), chance(50)],
    text: `The Cantor-Mother sang my name at dusk. Lovely voice, for her age. The Treasury will take a season to answer her letter, {player}. A season is a long time on Vhal. Things get lost. Ships, for instance.`,
  },
  {
    filter: N('iselde'), conditions: [vr(MERCY, '=', 2), chance(50)],
    text: `My accountant. You have the look of someone who has been paid for something and is waiting to feel better about it. You won't. That passes too.`,
  },
  {
    filter: N('iselde'), conditions: [vr(MERCY, '=', 3), chance(50)],
    text: `Someone in Brinewick has started writing me letters. Polite ones, asking after my health and quoting figures. I don't suppose you know anything about the handwriting. No. You wouldn't.`,
  },
  {
    filter: N('iselde'), conditions: [st(MQ9, '>=', 30), st(MQ9, '<', 100), chance(50)],
    text: `You smell of sea caves. Nobody goes to sea caves. I would find that interesting, if I were the sort of woman who found things interesting. I am the sort who finds things.`,
  },
  {
    filter: N('pell'), conditions: [vr(MERCY, '=', 3), chance(50)],
    text: `Evening, partner. The Warden-Captain sends her regards. Not to you; to me. Monthly. In silver. Isn't it lovely, when people learn to share?`,
  },
  {
    filter: N('ysolde'), conditions: [vr(MERCY, '=', 1), chance(50)],
    text: `I read it aloud, child, every cask and every initial, at dusk before the song. Then the names from the manifest, as many as we had. The chapel has never been so quiet. The letter went to Aurel on the pilgrim boat this morning, under our seal. Breathe with me. I have not breathed properly since.`,
  },

  // ── The valves: the three leaders notice what you have done ──
  {
    filter: N('ashka'), conditions: [FINISHED, MOSTLY_LOOSE],
    text: `It breathes. Do you hear it? No. But I do, and the moths do, and every Hollowkin child in Sporewell woke this morning laughing at something none of them could name. Come in, Unwaking. Come in.`,
  },
  {
    filter: N('ashka'), conditions: [FINISHED],
    text: `The Gate breathes, but shallow, like a sleeper with a hand over its mouth. You did that. I hope you did it for something better than fear.`,
  },
  {
    filter: N('ashka'), conditions: [...LISTENING, ANY_TIGHT],
    text: `You closed one. I felt it in the night, like a door shutting somewhere in a house where I was asleep. I will not pretend it did not hurt. Sit anyway.`,
  },
  {
    filter: N('iselde'), conditions: [FINISHED, MOSTLY_LOOSE],
    text: `The Gate is breathing, and every breath brings up salt dust so red it stains the fog. My sappers have stopped asking whether. They have started asking when. Well done, {player}. Write that down; I don't say it twice.`,
  },
  {
    filter: N('iselde'), conditions: [FINISHED],
    text: `You were handed the richest seam in the known world, and you tied it shut with a bow. I have struck worse losses from a ledger. Not many. Not recently.`,
  },
  {
    filter: N('iselde'), conditions: [...LISTENING, ANY_TIGHT],
    text: `One of my surveyors tells me a valve has been shut. Shut. As if the Concordat had money to throw down a hole. Report on the valves, briefly, and then don't do it again.`,
  },
  {
    filter: N('ysolde'), conditions: [FINISHED, MOSTLY_TIGHT],
    text: `Listen to the dusk song tonight, child. It is sweet again, the way it was when I was a girl. The Gate breathes, but it breathes like a sleeper, not like a thing about to rise. You did that.`,
  },
  {
    filter: N('ysolde'), conditions: [FINISHED],
    text: `The Gate is breathing like something that means to get up. We sing in shifts now, all through the night. My voice is very tired, child. Sit with me a moment, and do not tell me which valves. I already know.`,
  },
  {
    filter: N('ysolde'), conditions: [...LISTENING, ANY_LOOSE],
    text: `You opened one. The dusk song came out wrong last night; three of my singers wept and did not know why. I know why. Come. Tell me about the valves, and I will try to forgive it.`,
  },

  // ── Others ──
  {
    filter: N('maren'), conditions: [st(DROWN, '=', 20)],
    text: `You've been on the strand at dawn. I can see it on you: sand to the knees, and that look people get after they've done something kind that didn't feel kind. Come in. Tell me about the drowned crew.`,
  },
  {
    filter: N('wenna'), conditions: [st(MQ9, '>=', 30), st(MQ9, '<', 100)],
    text: `Come up, come up. The light at Gullrock went out three nights running and then came back, weaker. Like hers did, the night the Grey Mercy went down. You found who was in that little boat, didn't you? Don't tell me his name. If I know it, I'll say it to the lamp every night.`,
  },
  {
    filter: N('dace'), conditions: [vr(MERCY, '=', 1), chance(50)],
    text: `A letter went out on the pilgrim boat with the Choir's seal on it, addressed to the Treasury. I didn't open it, and I didn't log it, and I'm not going to ask you anything. I want that understood. Morning.`,
  },
  {
    filter: N('orrin'), conditions: [...LISTENING],
    text: `You've been listening to the valves. I can tell. Your left ear is sunburnt from it. No, the other left. No, the other one.`,
  },
  {
    filter: N('orrin'), conditions: [FINISHED],
    text: `It breathes. In. ...Out. When it breathes in, I get a little shorter. Don't measure me. I don't want to know.`,
  },
  {
    filter: MINER, conditions: [vr(SALT, '=', 1), chance(50)],
    text: `Don't stop me. The crust's gone soft since the spires bled; the salt comes up wet and warm and the overseer wants double. "Dig while it's giving," he says. Like it's a cow.`,
  },
  {
    filter: MINER, conditions: [vr(SALT, '=', 2), chance(50)],
    text: `Don't stop me. Salt's gone hard as glass since the spires stopped humming. Three swings to crack a cask's worth. Gruss says it's the weather. There isn't any weather.`,
  },
  {
    filter: N('thessaly'), conditions: [vr(WEALD, '=', 1), chance(50)],
    text: `Oh! It's you! Everything in my tent has grown! The left shelf has grown a third shelf! I don't know what you did out at the Rootdeep, but the glowcaps are the size of my head and they hum. Isn't it wonderful? Don't breathe in.`,
  },
];

// ───────────────────────────── TOPICS ─────────────────────────────
export const TOPICS2: TopicDef[] = [
  // ════════════════ Extended Act I topics (lines are prepended) ════════════════
  {
    id: 'rumors', name: 'latest rumors',
    lines: [
      { filter: N('maren'), conditions: [done(MQ4), st(MQ9, '<', 10)], actions: [go(MQ9, 10)], text: MAREN_GULLROCK },
      { filter: N('pell'), conditions: [done(MQ4), st(MQ9, '<', 10)], actions: [go(MQ9, 10)], text: PELL_GULLROCK },
      { filter: N('wenna'), conditions: [done(MQ4), st(MQ9, '<', 10)], actions: [go(MQ9, 10)], text: WENNA_GULLROCK },
      { filter: N('hesk'), conditions: [done(MQ4), st(MQ9, '<', 10)], actions: [go(MQ9, 10)], text: HESK_GULLROCK },
      {
        filter: N('maren'), conditions: [done(MQ4), st(DROWN, '=', 0)],
        text: `The drowned crew come up the strand at dawn now, wet to the eyebrows, right past my door. One of them knocked last week. Just knocked, and stood there dripping. Ask me about the drowned crew when you've a strong stomach and a free morning.`,
      },
      {
        filter: N('pell'), conditions: [done(MQ4), chance(60)],
        text: `Gruss has put a double watch on the crimson spires north of the Saltworks. "Not to be dug," he says. Something up there called the Saltvein. In my experience, the things that are not to be dug are the only things worth digging.`,
      },
      {
        filter: N('wenna'), conditions: [done(MQ4), chance(60)],
        text: `She gutters every dawn now, a breath before the Pulse. The lamp, I mean. Like she knows it's coming and flinches. I've started flinching with her. We're a pair.`,
      },
      {
        filter: N('hesk'), conditions: [done(MQ4), chance(60)],
        text: `Miners from the Saltworks were in, drinking like the ale owed them money. They say the crimson spires north of the rigs have started bleeding. Actual blood, warm. I said I've had customers like that.`,
      },
      {
        filter: N('bertil'), conditions: [done(MQ4), chance(60)],
        text: `The Choir sealed the Marrow Vault, east of the city, before my grandmother was born. Last week a Choir brother found the wax on its door melted. From the inside. I said nothing. I am a professional.`,
      },
      {
        filter: N('thessaly'), conditions: [done(MQ4), chance(60)],
        text: `Kiv says the Rootdeep is breathing out! The great hollow stalk, far west, past the edge of everything. The spores coming off it are pink. Pink! I collected some. They're in a jar, singing. I think it's them singing. Something is.`,
      },
      { filter: N('kiv'), conditions: [done(MQ4), chance(60)], text: `Stalkers won't go near the Rootdeep now. Something in that stalk is mothering things. Too many things.` },
      {
        filter: N('gruss'), conditions: [done(MQ4), chance(60)],
        text: `Rig two hit a vein last week that bled. Not red salt. Blood, warm as a bath. I had it filled in and roped off the crimson spires. Nobody goes north of the rigs. That's an order, and the order is mine.`,
      },
      {
        filter: N('tobin'), conditions: [done(MQ4), chance(60)],
        text: `My nets came up with a sailor's boot in them yesterday. Just the boot. Grey Mercy issue; I know the stitching. I threw it back. It came up again in the next haul. I've kept it now. Seemed rude not to.`,
      },
      {
        filter: N('callo'), conditions: [done(MQ4), chance(60)],
        text: `The Cantor-Mother has been singing the Marrow Vault hymns again, the ones we stopped singing when her teacher went down into it. She says it's nothing. She sings them with her eyes shut.`,
      },
      {
        filter: N('orrin'), conditions: [done(MQ4)],
        text: `A ship sank that hadn't sunk yet. A captain drowned who never drowned. A clerk counted to two hundred and forty-four and ran out of numbers. The sea keeps a ledger too. It never writes anything off.`,
      },
      {
        filter: N('vesna'), conditions: [ANY_TUNED],
        text: `Since somebody started meddling with the valves, the Pulse has a second beat in it. A small one, just after the first. Like an echo. Except echoes don't get louder.`,
      },
      { filter: N(HESSE), text: `I hear the sea. That's my rumours. It says the same thing every night, and I'm not repeating it.` },
      {
        filter: GUARD, conditions: [done(MQ4), chance(50)],
        text: `We've two men posted on the Marrow Vault road now, guarding a door nobody wants opened from a thing nobody's seen. Hazard pay's in salt. Everything's in salt.`,
      },
      {
        filter: GUARD, conditions: [done(MQ4), chance(50)],
        text: `The Diligence came in without her captain last Greyfall. Lost overboard, they said. In a flat calm. Nobody asked twice. Nobody in red ever asks twice.`,
      },
      {
        filter: MINER, conditions: [done(MQ4), chance(60)],
        text: `The crimson spires north of the rigs hum at night now. Joss says it's the salt growing. Joss also sleepwalks into the Heartwound, so. Foreman calls the thing up there the Saltvein. He says it like a swear.`,
      },
      { conditions: [vr(SALT, '=', 1), chance(30)], text: `They say the Redsalt Pans went soft overnight. The rigs are pulling up salt so wet it bleeds through the casks.` },
      { conditions: [vr(WEALD, '=', 1), chance(30)], text: `They say the Mycelweald grew a span overnight. Caps where there weren't caps, paths gone. A moth-rider landed on a mushroom that wasn't there at breakfast.` },
      { conditions: [vr(RIBS, '=', 1), chance(30)], text: `They say the rib-arches over Ribhold creaked all night, like a man stretching after a long sleep.` },
      { conditions: [vr(HEART, '>=', 1), chance(40)], text: `They say the Heart Gate breathes now. In at dawn, out at dusk. I've not been to look. I've no wish to see a door breathe.` },
    ],
  },
  {
    id: 'advice', name: 'little advice',
    lines: [
      { filter: N(HESSE), text: `Never take money from anyone who keeps a ledger. They don't pay you. They write you down.` },
      {
        filter: N('orrin'), conditions: [done(MQ4)],
        text: `When the bone hums, walk toward it. When it stops, you're standing in the wrong place, or the right one. The bone can't tell the difference either.`,
      },
      {
        filter: N('maren'), conditions: [st(DROWN, '>=', 10), st(DROWN, '<', 100)],
        text: `With the drowned, strike clean and don't look at their faces. They've been looked at enough. By fish, mostly.`,
      },
    ],
  },
  {
    id: 'background', name: 'background',
    lines: [
      {
        filter: N(HESSE), conditions: [done(MQ4)],
        text: `Corvan Hesse, of Aurel. Went to sea at nine, made master at thirty, took a Warden commission at thirty-four because the Concordat pays its captains in silver and its Tithes in salt, and I preferred silver. Eleven years on the same cutter. I was good at it. That's the worst thing I can tell you about myself, and I've told you the rest.`,
      },
    ],
  },
  {
    id: 'grey_mercy', name: 'Grey Mercy',
    lines: [
      HESSE_CAGEY,
      {
        filter: N(HESSE), conditions: [st(MQ9, '<', 30)], actions: [go(MQ9, 30)],
        text: `In order, then. She was a prison hulk out of Aurel: two hundred and twelve Tithes in chains, thirty crew under Ewart Saye, a decent man who wrote everything down, and three Treasury passengers, one of them a clerk named Strake who could count. I commanded the Warden cutter Diligence. My orders, under Iselde Varr's seal, were to bring her into deep water off the Fingers and hold her there for the dawn Pulse. My lieutenant took six men aboard to "inspect for contraband". They opened her seacocks and cut her wheel-ropes and came back at midnight with their sleeves wet. At the Pulse the sea came up into her and the dream came up into the sea, and she went down in the time it takes to say so. Ask me about the sinking. There's more, and it's worse.`,
      },
      {
        filter: N(HESSE),
        text: `I've told it. I'll tell it again if you want; it doesn't get shorter. Two hundred and forty-four. Two hundred and forty-four, and you.`,
      },
      ISELDE_LEDGER,
      {
        filter: N('iselde'), conditions: [st(MQ9, '>=', 30), st(MQ9, '<', 100)],
        text: `You've been listening to drowned men. Drowned men will say anything; they have nothing left to lose. The Grey Mercy was lost to the Pulse, {player}. I have it in writing. Mine.`,
      },
      YSOLDE_LEDGER,
      PELL_LEDGER,
      {
        filter: N('wenna'), conditions: [st(MQ9, '>=', 30)],
        text: `So there was a man in that little boat, rowing east. I've thought for a year it was someone escaping. It was someone leaving. That's different. That's a lot different.`,
      },
      {
        filter: N('dace'), conditions: [st(MQ9, '>=', 30)],
        text: `The moth with the "lost to the Pulse" order reached me at dawn. The same dawn. Ribhold's a day's flight. Someone wrote that order the night before, {player}, while the Grey Mercy was still afloat. I've known that for a year. I've been very carefully not knowing it.`,
      },
    ],
  },
  {
    id: 'the_sinking', name: 'the sinking',
    lines: [
      HESSE_CAGEY,
      {
        filter: N(HESSE), conditions: [st(MQ9, '<', 30)],
        text: `Ask me about the Grey Mercy first. From the start. If I don't say it in order I won't say it at all.`,
      },
      {
        filter: N(HESSE),
        text: `I went back before the Pulse, alone, in the jolly-boat. Told myself it was to make sure of the ledger. Strake was in the water, holding it up in its oilskin like a man holding a child out of a fire. I took it. He asked for my hand. I said there wasn't room. There was room for six. And there was you, on your hatch-cover, rigging round your neck, face in the water. I thought you were dead. I think now I wanted you to be. Then the Pulse came, and her lamps went out one, two, three, and I rowed east, hard, and never looked back. Except every night since.`,
      },
    ],
  },
  {
    id: 'tuning_bone', name: 'Tuning Bone',
    lines: [
      {
        filter: N('ashka'), conditions: [...LISTENING],
        text: `Use it wherever you stand, kin or not. It hums toward the nearest valve you have not yet touched: a compass that points at doors. Follow it.`,
      },
      {
        filter: N('iselde'), conditions: [...LISTENING],
        text: `Use it in the field. It points at whichever valve you haven't dealt with yet; I had a scout follow you for a day and he says you turn like a dowser. Keep turning.`,
      },
      {
        filter: N('ysolde'), conditions: [...LISTENING],
        text: `Use it wherever you stand, child. It will hum toward the nearest valve still as the first singers left it. When it falls silent, all three are done. And so, perhaps, are we.`,
      },
      {
        filter: N(LEADERS), conditions: [done(MQ4), st(MQ5, '<', 20)],
        text: `The Heart Gate. Take the bone down into the Heartwound, stand before the Gate, and use it there. Whatever it has to tell, it will tell you there first.`,
      },
      {
        filter: N('orrin'), conditions: [done(MQ4)],
        text: `It points. Can't you hear it pointing? Use it and it tells you which way. It always knows the nearest door you haven't shut. Or opened. It isn't fussy.`,
      },
    ],
  },
  {
    id: 'heart_gate', name: 'Heart Gate',
    lines: [
      {
        filter: N('ashka'), conditions: [vr(HEART, '>=', 1)],
        text: `It breathes. A door that breathes is a mouth, Unwaking, and a mouth is only a door that has learned to want things.`,
      },
      {
        filter: N('iselde'), conditions: [vr(HEART, '>=', 1)],
        text: `Breathing or not, it's a door, and doors open. My sappers are camped at the rim, waiting for it to breathe out wide enough to admit a pick.`,
      },
      {
        filter: N('ysolde'), conditions: [vr(HEART, '>=', 1)],
        text: `It breathes like a sleeper. Let it sleep. Every breath it takes without waking is a verse we have won.`,
      },
      {
        filter: N('orrin'), conditions: [vr(HEART, '>=', 1)],
        text: `In. Out. In. Out. In. ...Out. That last one was longer. Did you notice? Nobody notices.`,
      },
      {
        filter: N('vesna'), conditions: [vr(HEART, '>=', 1)],
        text: `I timed it. Six hours in, six hours out, and the pause between shrinking by a heartbeat a day. At that rate... no. I'll do the sum again. I must have carried something wrong.`,
      },
      {
        filter: N('orrin'), conditions: [done(MQ4), st(MQ5, '<', 20)],
        text: `Go to it. Put the bone to it. It's been waiting a thousand years to be listened to, and nobody ever had the ears. Ears. Plural. Bring both.`,
      },
      { conditions: [vr(HEART, '>=', 1)], text: `My cousin walked to the rim to see the Heart Gate breathing. He came back with his hair parted on the other side, and he won't say what he saw.` },
    ],
  },
  {
    id: 'unwaking', name: 'Unwaking',
    lines: [
      {
        filter: N(HESSE), conditions: [done(MQ4)],
        text: `The Sleeper can't see you? Then neither could the sea, that night. Maybe that's why it let you go. It never knew it had you.`,
      },
    ],
  },
  {
    id: 'iselde_varr', name: 'Iselde Varr',
    lines: [
      HESSE_CAGEY,
      {
        filter: N(HESSE),
        text: `Iselde Varr paid me three hundred in Concordat silver, which is what she reckons a shipful of people weighs. She paid me on the quay at Ribhold in a purse with her initials stitched on it, because she's tidy. She doesn't pay twice. She pays once, and then she tidies. That's why I'm a drowned man in a cave.`,
      },
      {
        filter: N('pell'), conditions: [vr(MERCY, '=', 3)],
        text: `Iselde Varr and I have an arrangement now. She pays, and I don't read aloud. It's the most honest relationship either of us has ever had.`,
      },
      {
        filter: N('dace'), conditions: [vr(MERCY, '=', 1)],
        text: `The Captain's been at her desk since the Choir read that ledger at dusk. Doesn't sleep. Doesn't eat. Writes. I asked what. She said, "Contingencies."`,
      },
      {
        filter: N('ysolde'), conditions: [vr(MERCY, '=', 1)],
        text: `Iselde knelt in my chapel every dusk for six years and held the long note with the rest of us. I keep wondering what she was thinking of, all that time. Casks, I suppose. Casks, and the sea.`,
      },
    ],
  },
  {
    id: 'cantor_mother', name: 'Cantor-Mother',
    lines: [
      {
        filter: N('iselde'), conditions: [vr(MERCY, '=', 1)],
        text: `The Cantor-Mother has taken up arithmetic in her old age. She sings it now, at dusk, to anyone who will listen. I have asked the Treasury to send her a medal. And a very small boat.`,
      },
    ],
  },
  {
    id: 'salt_wardens', name: 'Salt Wardens',
    lines: [
      {
        filter: N(HESSE), conditions: [done(MQ4)],
        text: `I wore the red for eleven years. "It's red so the blood doesn't show," they tell recruits. They never tell you whose.`,
      },
    ],
  },
  {
    id: 'hollowkin', name: 'Hollowkin',
    lines: [
      {
        filter: N('ysolde'), conditions: [vr(HEART, '>=', 1), MOSTLY_LOOSE],
        text: `The Hollowkin have left their tents. They stand at the rim of the Heartwound in their hundreds, eyes open, waiting for the moment the dream stops. I do not know what becomes of a dream when its dreamer wakes, child. Neither, I think, do they.`,
      },
    ],
  },
  {
    id: 'the_pulse', name: 'the Pulse',
    lines: [
      {
        filter: N('vesna'), conditions: [ANY_TUNED],
        text: `I've measured it every dawn since the valves started moving. Each one you've touched has changed the beat; it shows up in my figures like a thumbprint. I'd like to know what you're doing. I'd also like not to know. That's most of science.`,
      },
      {
        filter: N('orrin'), conditions: [vr(HEART, '>=', 1)],
        text: `Thump. Thump-thump. It has started doubling. I said it would. Nobody listens to me. You do, but you don't count. You're not anybody.`,
      },
      {
        conditions: [vr(HEART, '>=', 1)],
        text: `The Pulse isn't one beat any more. It's a breath. In at dawn, and the whole island leans toward the Heartwound. Out at dusk, and it leans back.`,
      },
    ],
  },
  {
    id: 'heartwound', name: 'Heartwound',
    lines: [
      {
        filter: N('callo'), conditions: [vr(HEART, '>=', 1)],
        text: `The fog in the Heartwound breathes now. It rolls up the pilgrim path at dawn and draws back at dusk. I sang at the rim yesterday, and the fog leaned in to listen. I didn't finish the hymn.`,
      },
      { conditions: [vr(HEART, '>=', 1)], text: `The Heartwound's fog comes and goes with the breathing now. Don't be in it when it comes.` },
    ],
  },

  // ════════════════ The valves (new) ════════════════
  {
    id: 'valves', name: 'valves',
    lines: [
      // Seer Ashka Nul: loosen them
      {
        filter: N('ashka'), conditions: [FINISHED, MOSTLY_LOOSE, member('hollowkin'), vr('mq05_reward_ashka', '=', 0)],
        actions: [{ type: 'promote', faction: 'hollowkin' }, { type: 'giveItem', item: 'moth_charm' }, setVar('mq05_reward_ashka', 1)],
        text: `You did it. Not all of it, perhaps, but enough: the dream runs down to the heart the way rain runs to the sea. Kin, we have waited three hundred years for someone with clean ears and steady hands. Take this charm; the moths gave their wings for it willingly, which they have never done for anyone. And stand higher among us, higher than is comfortable. Get used to it.`,
      },
      {
        filter: N('ashka'), conditions: [FINISHED, MOSTLY_LOOSE],
        text: `The valves are loose and the Gate is breathing. Every child in Sporewell woke this morning laughing. That is the dream remembering it is a dream. Soon it will remember that dreams can end.`,
      },
      {
        filter: N('ashka'), conditions: [FINISHED],
        text: `You shut more than you opened. I have seen what you are, Unwaking: a hole in the dream exactly the shape of a person. I had hoped the hole would let the light in.`,
      },
      {
        filter: N('ashka'), conditions: [...LISTENING, alleg(1)],
        text: `Loosen them, kin. Each valve is a knot the first singers tied in the Sleeper's dreaming: salt in the blood at the Saltvein, rot in the flesh at the Rootdeep, marrow in the bone at the Marrow Vault. Untie them. Something guards each one, dream-born, made to stop dreamers. It was not made for you. Use the bone, and it will hum you toward the nearest.`,
      },
      {
        filter: N('ashka'), conditions: [...LISTENING],
        text: `You are not kin, and you have said so. I will tell you what I would tell kin, all the same: loosen them. Three knots tied by frightened singers: the Saltvein in the east, the Rootdeep in the west, the Marrow Vault beyond Ribhold. Open them and the Sleeper dreams freely, and its dreams, all of us, go free with it. Or shut them and be the Choir's lullaby. The Gate will not care which. I will.`,
      },
      {
        filter: N('ashka'), conditions: [st(MQ5, '>=', 10)],
        text: `The valves will not show themselves to you until you have listened at the Heart Gate. Go, Unwaking. Use the bone there.`,
      },
      // Warden-Captain Iselde Varr: loosen them (the salt seam)
      {
        filter: N('iselde'), conditions: [FINISHED, MOSTLY_LOOSE, member('wardens'), vr('mq05_reward_iselde', '=', 0)],
        actions: [{ type: 'promote', faction: 'wardens' }, { type: 'giveGold', amount: 150 }, setVar('mq05_reward_iselde', 1)],
        text: `The Gate is breathing and my surveyors have stopped writing "if" in their reports. You have earned a better word in front of your name, {player}, and a hundred and fifty in silver to go with it. Don't let it go to your head. Heads are where we keep the things we haven't been paid for yet.`,
      },
      {
        filter: N('iselde'), conditions: [FINISHED, MOSTLY_LOOSE],
        text: `Open enough. My sappers are camped at the rim, waiting for the Gate to breathe out wide enough to admit a pick. That is good work, {player}. I have written it down.`,
      },
      {
        filter: N('iselde'), conditions: [FINISHED],
        text: `You tied the richest seam in the known world shut. I have a column for that kind of thing. It is not a long column. You are at the top of it.`,
      },
      {
        filter: N('iselde'), conditions: [...LISTENING, alleg(2)],
        text: `Loosen them, {rank}. A closed valve is a closed seam, and the Concordat does not pay me to admire closed seams. The Saltvein is among the crimson spires north of the Saltworks: our side of the island, our salt. The Rootdeep is out west where the Hollowkin won't go, and the Marrow Vault is a Choir tomb east of this city, the key to which the Cantor-Mother will refuse you with a great deal of feeling. Whatever guards them, kill it. Then open them, and report.`,
      },
      {
        filter: N('iselde'), conditions: [...LISTENING],
        text: `You are not mine to order, which I regret, so I will put it as advice. Loosen the valves. The Saltvein, the Rootdeep, the Marrow Vault: every one you open brings the heart's salt seam a breath nearer a pick. Every one you close is coin thrown down a hole. The Choir will tell you otherwise. The Choir tithes our salt and sings about how little it wants it.`,
      },
      {
        filter: N('iselde'), conditions: [st(MQ5, '>=', 10)],
        text: `The Heart Gate first. I don't know what you will hear there. I know I want a report on it.`,
      },
      // Cantor-Mother Ysolde: tighten them
      {
        filter: N('ysolde'), conditions: [FINISHED, MOSTLY_TIGHT, member('choir'), vr('mq05_reward_ysolde', '=', 0)],
        actions: [{ type: 'promote', faction: 'choir' }, { type: 'giveItem', item: 'potion_waking', count: 2 }, setVar('mq05_reward_ysolde', 1)],
        text: `The dusk song is sweet again, child, sweet as it was when it came down the Ribspine like snow and I was small. You did that. You have earned a higher place among us, and these, for the nights; even the Unwaking have nights. Breathe with me. In. Out. There. That is how we keep a world.`,
      },
      {
        filter: N('ysolde'), conditions: [FINISHED, MOSTLY_TIGHT],
        text: `Listen to it breathe. Slow, and shallow, and deep asleep. Every breath it takes without waking is a verse we have won. Thank you, child.`,
      },
      {
        filter: N('ysolde'), conditions: [FINISHED],
        text: `You opened them. Two at least; I can count by the way my singers weep. I am not angry with you. I am too tired to be angry. Sit with me, and do not say anything.`,
      },
      {
        filter: N('ysolde'), conditions: [...LISTENING, alleg(3)],
        text: `Tighten them, child. Every turn toward shut is a lullaby sung in iron. The Saltvein lies under the crimson spires north of the Saltworks; the Rootdeep in the hollow stalk at the western edge of the Weald; and the Marrow Vault is ours, sealed by the Choir east of this city. I hold its key. Something guards each valve, born of the dream to keep dreamers away. You do not dream. Go gently, and close them hard.`,
      },
      {
        filter: N('ysolde'), conditions: [...LISTENING],
        text: `I cannot command you, child; you chose another voice, or none. So I will beg instead, which is the oldest thing the Choir knows how to do. Tighten the valves: the Saltvein, the Rootdeep, the Marrow Vault. Open them and the Sleeper remembers its body, and a god that remembers its body may wish to stand up. We are standing on it.`,
      },
      {
        filter: N('ysolde'), conditions: [st(MQ5, '>=', 10)],
        text: `Go first to the Heart Gate, and listen. The bone will tell you the rest. I would rather it told you than I did. It is less likely to weep.`,
      },
      // Before Act II ('valves' can be learned from Ashka's Act I Heart Gate line)
      {
        filter: N('ashka'),
        text: `Three knots, tied in the Sleeper's dreaming by frightened singers, to hold the Heart Gate shut. When the time comes, you will hear them. Not before.`,
      },
      {
        filter: N('iselde'),
        text: `Choir terminology for whatever holds the Heart Gate shut. I don't care what they call it. I care what it costs to open.`,
      },
      {
        filter: N('ysolde'),
        text: `The first singers closed three valves upon the heart and sang over the seams. My teacher, Cantor Aubrin, wrote a treatise on them. There is a copy at the Hollow Rib Inn, I believe. Bertil uses it to level a table.`,
      },
      // Others
      {
        filter: N('orrin'), conditions: [st(MQ5, '>=', 10)],
        text: `Three valves. Salt, rot, marrow. Blood, flesh, bone. Open them and it remembers it has a body. Close them and it forgets it ever had one. Either way something forgets something. Usually it's us.`,
      },
      {
        filter: N('orrin'),
        text: `Valves. Three of them. I counted. Then I counted again and got four, and the fourth one was you. I've stopped counting.`,
      },
      {
        filter: N('callo'),
        text: `The first singers closed three valves on the Heart Gate and sang over the seams. We still sing over them every dusk, though most of us couldn't tell you where they are. The Cantor-Mother could. She won't.`,
      },
      { text: `Valves? Like a ship's pump? ...Oh, the Choir's valves, on the Heart Gate. Three of them, they say. Ask a singer. Or better, don't.` },
    ],
  },
  {
    id: 'saltvein', name: 'Saltvein',
    lines: [
      { filter: N('ashka'), conditions: [vr(SALT, '=', 1)], text: `The Saltvein runs. I tasted it in this morning's rain: salt, where there was never salt. The Sleeper's blood is moving again. Good.` },
      { filter: N('ashka'), conditions: [vr(SALT, '=', 2)], text: `You shut the Saltvein. The blood under the Pans stands still now, and blood that stands still clots. Remember I said so.` },
      {
        filter: N('iselde'), conditions: [vr(SALT, '=', 1)],
        text: `The Saltvein's open, and the rigs are pulling up salt so rich it stains the casks through. Gruss made a year's quota in a week. I am almost moved.`,
      },
      {
        filter: N('iselde'), conditions: [vr(SALT, '=', 2)],
        text: `The Saltvein is shut and the Pans have gone hard as glass. A third of the rigs stand idle. I have written your name beside that figure. In red.`,
      },
      {
        filter: N('ysolde'), conditions: [vr(SALT, '=', 2)],
        text: `The Saltvein is quiet. The miners say the spires have stopped humming at night. I have not had such good news since I was young enough to sleep through the dusk song.`,
      },
      {
        filter: N('ysolde'), conditions: [vr(SALT, '=', 1)],
        text: `You opened the Saltvein. The salt runs wetter now, the miners say, and their dreams run redder. Every cask the Wardens ship is a little more of the Sleeper's wanting, sold by the pound. I will sing for the miners tonight.`,
      },
      {
        filter: N('iselde'), conditions: [st(MQ5, '>=', 20)],
        text: `Among the crimson spires north of the Saltworks. Thirty years ago a crew broke into a spire and found a door. Eleven came out. The twelfth stayed in, and I'm told he grew. Gruss has orders to keep his Tithes clear. I am giving you different orders.`,
      },
      {
        filter: N('ashka'), conditions: [st(MQ5, '>=', 20)],
        text: `The Saltvein is the Sleeper's blood, held back in the east under the crimson spires. Something keeps it: a red thing, made of what it guards. Do not let it bleed on you.`,
      },
      {
        filter: N('ysolde'), conditions: [st(MQ5, '>=', 20)],
        text: `The first valve, in the east, under the crimson spires north of the Pans. Cantor Aubrin wrote that it dams the Sleeper's wanting: hunger, heat, appetite. The Wardens have dug at its edges for a hundred years and called it a mine.`,
      },
      {
        filter: N('gruss'), conditions: [vr(SALT, '=', 1)],
        text: `Since the spires bled, every rig is pulling up wet red salt by the cask. Best yield in camp history. The Tithes sleepwalk into the crust at night and dig with their hands. Quota's quota.`,
      },
      {
        filter: N('gruss'), conditions: [vr(SALT, '=', 2)],
        text: `Since the spires went quiet the crust's as hard as a debt. Rigs are breaking teeth. Quota's down a third. Don't tell me why. I don't want a why. I want salt.`,
      },
      {
        filter: N('gruss'),
        text: `North of the rigs, among the crimson spires. There's a mound of red crystal up there like a clot the size of a house, and a door in it, wet as a wound. I keep my Tithes clear. The last one who went in, we buried what came out. It was mostly salt.`,
      },
      { filter: N('orrin'), text: `The red one bleeds upward. Everything else on Vhal bleeds down. Remember that when your boots fill.` },
      { text: `The Saltvein? Up among the crimson spires north of the Saltworks, if it's anywhere. The miners won't go. Miners go everywhere.` },
    ],
  },
  {
    id: 'rootdeep', name: 'Rootdeep',
    lines: [
      {
        filter: N('ashka'), conditions: [vr(WEALD, '=', 1)],
        text: `The Rootdeep breathes out. Sporewell woke under a fall of spore-light so thick the children drew pictures in it. The Weald remembers it is flesh. I wept a little. Do not tell Kiv.`,
      },
      {
        filter: N('ashka'), conditions: [vr(WEALD, '=', 2)],
        text: `You knotted the Rootdeep shut. The caps are closing their gills all through the Weald, one by one, like eyes. We go quieter, Unwaking. All of us. Can you hear how quiet we go?`,
      },
      {
        filter: N('iselde'), conditions: [vr(WEALD, '=', 1)],
        text: `The Rootdeep is open, I gather, and the Weald advanced half a mile up the Sporewell road overnight. Fungus is not my department. Its consequences, unfortunately, are.`,
      },
      {
        filter: N('iselde'), conditions: [vr(WEALD, '=', 2)],
        text: `The Rootdeep is shut. I'm told the Mycelweald is "quieter". I neither know nor care what a forest sounds like. I care that you closed a door I asked you to open.`,
      },
      {
        filter: N('ysolde'), conditions: [vr(WEALD, '=', 2)],
        text: `The Rootdeep is knotted shut. Brother Callo writes from Brinewick that the spore-drift has thinned on the strand road, and there are fewer sleepwalkers. That is your work, child. That is lives.`,
      },
      {
        filter: N('ysolde'), conditions: [vr(WEALD, '=', 1)],
        text: `The Rootdeep is open and the Weald is growing into the roads. Ashka will call it a miracle. Ashka once called a fever a miracle, and held my hand through it, and I lived. ...I do not know why I told you that.`,
      },
      {
        filter: N('ashka'), conditions: [st(MQ5, '>=', 20)],
        text: `The Rootdeep is the hollow stalk at the western edge of the Weald, where the Sleeper's flesh first put up a shoot. We do not go there. It is where the Weald keeps its mother. She will not know you. That is your advantage.`,
      },
      {
        filter: N('iselde'), conditions: [st(MQ5, '>=', 20)],
        text: `Far west, past Sporewell, at the edge of the Mycelweald: a hollow stalk the size of a tower. The Hollowkin won't go near it, which is the first sensible thing I have known them do.`,
      },
      {
        filter: N('ysolde'), conditions: [st(MQ5, '>=', 20)],
        text: `The second valve, in the far west of the Weald, inside the hollow stalk. Cantor Aubrin wrote that it dams the Sleeper's growing. Where it leaks, things become more of what they already are. That is not always an improvement.`,
      },
      { filter: N('kiv'), conditions: [vr(WEALD, '=', 2)], text: `The Rootdeep's shut. Weald's gone quiet. Game's thin. I eat less. I don't thank you.` },
      { filter: N('kiv'), text: `Hollow stalk. Far west, past the last caps. Stalkers won't hunt near it. Something inside mothers things. Too many things.` },
      {
        filter: N('thessaly'), conditions: [vr(WEALD, '=', 1)],
        text: `Since the Rootdeep opened, everything I plant comes up twice the size, humming. My mortar grew a mushroom. The mushroom grew a mortar. I'm thrilled and frightened in exactly equal measure, which is how alchemy is supposed to feel.`,
      },
      {
        filter: N('thessaly'),
        text: `The Rootdeep! The great hollow stalk at the edge of the Weald, west of here, west of everything. The spores that come off it are the loveliest colour, and if you breathe them you see your grandmother. I haven't got a grandmother. I saw her anyway.`,
      },
      {
        filter: N('tull'),
        text: `Flew near the Rootdeep once. Once. The moth went sideways and wouldn't fly straight till we were back over Sporewell. Moths know things. Like I keep saying. Nobody listens.`,
      },
      { filter: N('orrin'), text: `There's a mother in the stalk who has had ten thousand children and named none of them. She'll want to name you. Don't answer to it.` },
      { text: `The Rootdeep? The hollow stalk out at the far western edge of the Mycelweald. The Hollowkin say don't. When the Hollowkin say don't, don't.` },
    ],
  },
  {
    id: 'marrow_vault', name: 'Marrow Vault',
    lines: [
      // Cantor-Mother Ysolde: reactions, then the key
      {
        filter: N('ysolde'), conditions: [vr(RIBS, '=', 2)],
        text: `You sealed it. Then Aubrin can stop singing at last. Last night the bones in the chapel crypt hummed one long chord until dawn. I have waited sixty years to hear that chord again.`,
      },
      {
        filter: N('ysolde'), conditions: [vr(RIBS, '=', 1)],
        text: `You opened the Marrow Vault. Child, that was the one we feared most. A god that remembers its bones may remember how to stand. Whoever gave you that key opened the door as surely as you did. I am trying very hard not to know who that was.`,
      },
      {
        filter: N('ysolde'), conditions: [has(KEY_VAULT), vr('mq08_key_given', '=', 0)],
        text: `That is the chapel's key at your belt. I count them now; Iselde taught me to count. I will not ask how you came by it. Go down, then, and if you have any love in you for an old woman, close it.`,
      },
      {
        filter: N('ysolde'), conditions: [has(KEY_VAULT)],
        text: `You carry the key. Go down, child. Past the marrow knights, past the singing. Be quick, and be kind, and close it.`,
      },
      {
        filter: N('ysolde'), conditions: [st(MQ8, '>=', 10), vr(RIBS, '=', 0), member('choir')],
        actions: [{ type: 'giveItem', item: KEY_VAULT }, setVar('mq08_key_given', 1)],
        text: `You are of the Choir. Then it is yours to carry, as it was my teacher's, sixty years ago. The Marrow Vault lies east of the city, in the flank of the Ribspine. Cantor Aubrin went down to sing the third valve shut, and asked us to seal the door behind him so the song would never stop. We still hear him, some nights. Something answers to his voice down there now. Close the valve, child. And if you find him, tell him we kept singing.`,
      },
      {
        filter: N('ysolde'), conditions: [st(MQ8, '>=', 10), vr(RIBS, '=', 0), disp('>=', 60)],
        actions: [{ type: 'giveItem', item: KEY_VAULT }, setVar('mq08_key_given', 1)],
        text: `You are not of the Choir. But you have sat in my chapel and breathed with me, and I find I trust you more than I trust half my own. Take the key. The Marrow Vault lies east of the city, in the flank of the Ribspine. My teacher is down there, or what sings with his voice. I am asking you as a tired old woman asks: close it.`,
      },
      {
        filter: N('ysolde'), conditions: [st(MQ8, '>=', 10), vr(RIBS, '=', 0)],
        text: `No. That key was cut so that one door would stay shut forever, and I promised my teacher it would. You are not of the Choir, and I do not know you well enough to break a promise for you. Perhaps one day I shall.`,
      },
      {
        filter: N('ysolde'), conditions: [done(MQ4)],
        text: `The Marrow Vault is a Choir grave, east of the city. My teacher, Cantor Aubrin, is in it. Do not ask me more today.`,
      },
      // Orrin knows where the spare is
      {
        filter: N('orrin'), conditions: [st(MQ8, '>=', 10), lacks(KEY_VAULT), vr(RIBS, '=', 0)],
        text: `Keys. The Cantor-Mother says she keeps three. There are four. One sleeps in the chest by the altar in the chapel, under a spare robe and some candles and two little bottles of waking. The bones told me. The bones are terrible gossips.`,
      },
      {
        filter: N('orrin'),
        text: `A cantor went into the bone, and the bone sang back, and now there are two songs and one singer and no throat. Bring earplugs. You won't need them. Bring them anyway.`,
      },
      // The other leaders
      {
        filter: N('ashka'), conditions: [vr(RIBS, '=', 1)],
        text: `The Marrow Vault is open: the Choir's great secret, a god that remembers its bones. Now it remembers. I wonder what it will do with its hands.`,
      },
      {
        filter: N('ashka'), conditions: [vr(RIBS, '=', 2)],
        text: `You sealed the Marrow Vault. Ysolde will light candles for you. I will light one too, for whatever you have made it forget.`,
      },
      {
        filter: N('ashka'), conditions: [st(MQ5, '>=', 20)],
        text: `The Choir sealed the Marrow Vault over the Sleeper's bone, and sealed one of their own in with it, singing. They called it devotion. I would call it a door with a man behind it.`,
      },
      { filter: N('iselde'), conditions: [vr(RIBS, '=', 1)], text: `The Marrow Vault is open. The Cantor-Mother is beside herself, which is the most entertaining place she has ever been.` },
      { filter: N('iselde'), conditions: [vr(RIBS, '=', 2)], text: `The Marrow Vault is shut, which pleases the Cantor-Mother, which displeases me on principle.` },
      {
        filter: N('iselde'), conditions: [st(MQ5, '>=', 20)],
        text: `A Choir tomb east of the city, in the flank of the Ribspine. Sealed, locked, and guarded by superstition. The Cantor-Mother holds the key. If she refuses you, I suggest you stop asking her.`,
      },
      // Everyone else
      {
        filter: N('callo'),
        text: `The Marrow Vault? Sealed by the Choir before I was born. The Cantor-Mother's teacher went down into it singing and asked to be shut in. She doesn't talk about it. She sings about it, sometimes, very low.`,
      },
      {
        filter: N('sabe'),
        text: `East of Ribhold, in the flank of the spine. I flew over it once and Gristle dropped thirty feet, like someone had cut her strings. Whatever's under that door is very, very loud on the dream.`,
      },
      { text: `The Marrow Vault? A Choir grave in the Ribspine, east of Ribhold. Sealed. They sealed it for a reason, and the reason is still in there.` },
    ],
  },

  // ════════════════ What the Sea Kept (new) ════════════════
  {
    id: 'gullrock', name: 'Gullrock',
    lines: [
      {
        filter: N(HESSE),
        text: `Gullrock. Sea caves, gulls, and one drowned captain. Nobody comes here; that's its whole charm. I put in here in the jolly-boat the night I left the Diligence. They logged me lost overboard. I expect the Warden-Captain enjoyed writing it. She does enjoy a closed account.`,
      },
      {
        filter: N('maren'),
        text: `West along the strand, past the Fang Light, where the cliffs come down to the water. The caves go back further than they ought. Take a lamp. And if the drowned crew are standing on the sand, walk round them. They don't like being walked through.`,
      },
      {
        filter: N('wenna'),
        text: `From the lamp-room I can see it: west, low on the water, where the cliff is full of holes like a bad tooth. There's a light in the biggest cave most nights. And at dawn, the drowned crew on the sand, facing in.`,
      },
      {
        filter: N('pell'),
        text: `Gullrock's a smugglers' cave, or was, until someone moved in who isn't a smuggler. West past the Fang Light. My runners go round it now. Bad for business, a drowned man.`,
      },
      { filter: N('hesk'), text: `West past the Fang Light. Sea caves. Nothing there. Nothing except a man in a sea-captain's coat with my bottles in his arms.` },
      { filter: N('dace'), text: `Gullrock? West past the Fang Light. Outside my post. Well outside. I'd like to keep it well outside, if it's all the same to you.` },
      { filter: N('tobin'), text: `Don't fish off Gullrock. Fish there come up looking at you.` },
      { filter: N('orrin'), text: `A captain counts the drowned every night and gets a different number. He isn't wrong. They keep standing up.` },
      { text: `Gullrock? Sea caves west along the coast past the Fang Light. Gulls and nothing. Gulls and nothing and, lately, a light.` },
    ],
  },
  {
    id: 'drowned_crew', name: 'drowned crew',
    lines: [
      // Old Maren's request
      {
        filter: N('maren'), conditions: [st(DROWN, '=', 20)], actions: [go(DROWN, 100)],
        text: `Three. Three's a good number; my Coll always said three of anything was a catch. I'll say their names at the tideline tonight, the ones I know. Here: two Waking Draughts, and forty coin I was saving for rope. Don't argue. Rope will keep.`,
      },
      {
        filter: N('maren'), conditions: [st(DROWN, '=', 10)],
        text: `They stand on the sand under Gullrock, west past the Fang Light, facing the caves. And one walks the wreck east of the dock most mornings, looking for something in the timbers. Lay three of them down, love. Gently, if there's a gentle way. There usually isn't.`,
      },
      {
        filter: N('maren'), conditions: [st(DROWN, '>=', 100)],
        text: `Fewer of them on the strand at dawn now. The ones that are left stand further off, as if they're being polite. I leave a lamp in the window for them. I don't know why. Habit. Coll.`,
      },
      {
        filter: N('maren'), conditions: [done(MQ4), st(DROWN, '=', 0)],
        text: `The drowned crew of the Grey Mercy. The Pulse gave them back, the way it gives everything back on this island: wrong. They come up the strand at dawn, wet to the eyebrows, and knock on doors that aren't theirs. One knocked on mine, and stood there after, dripping, waiting to be let in. I sat with my back to the door till the Pulse was done. Somebody has to lay them down, love, and I'm too old and too soft. Would you? Three would be a mercy. They're thickest on the sand outside the caves at Gullrock, west past the Fang Light.`,
        choices: [
          {
            text: `I'll lay three of them to rest.`, actions: [go(DROWN, 10)],
            response: `Thank you. They were sailors, mind, not monsters. Somebody's sons. Strike clean.`,
          },
          { text: 'Not now.', response: `No. Not now. That's what I said to the door.` },
        ],
      },
      { filter: N('maren'), text: `Every crew's a drowned crew on this coast, sooner or later. Mind the tideline at dawn.` },
      // Captain Hesse knew them
      {
        filter: N(HESSE), conditions: [dead('grotto_drowned_1'), dead('grotto_drowned_2')],
        text: `You put down the two at my door. I watched from the cave mouth. One of them was Tam Orrey, the bosun's boy; he used to whistle in the rigging until Saye told him to stop. ...The sea will send others. It always does. But thank you.`,
      },
      {
        filter: N(HESSE),
        text: `Saye's crew. Thirty of them; I knew most by face and some by name. The Pulse gave them back. They walk the strand at dawn and stand on the sand outside my cave, looking at the door. They don't come in. They're waiting for me to come out. One morning I will.`,
      },
      // Everyone else
      {
        filter: N('wenna'),
        text: `They stand in a row at dawn on the sand below Gullrock. I counted them through the glass: twenty-two, then nineteen, then twenty-six. The count changes. The row doesn't.`,
      },
      {
        filter: N('tobin'),
        text: `Found one in my nets. Not a fish. A sailor, Grey Mercy issue, grey all the way through. It sat up in the bottom of the boat and looked at the shore like it was trying to remember which house was its own. I rowed it in. What else was I going to do? It walked off up the strand. I sold the boat.`,
      },
      {
        filter: N('callo'),
        text: `I've sung over the drowned crew twice on the strand at dawn. They stop and listen, all of them, heads tilted. Then they walk on. I don't know if that's a mercy or a cruelty. I keep singing.`,
      },
      {
        filter: N('dace'),
        text: `I'm supposed to log them. "Disturbance, strand, dawn, persons unknown." They're not unknown. I've got the manifest. That one's the cook.`,
      },
      { filter: N('orrin'), text: `Thirty went down sailors and came up sailors. The sea is very conservative. It hates to change anything it's kept.` },
      { text: `The drowned crew? The Grey Mercy's sailors. They walk the strand at dawn. Don't walk with them.` },
    ],
  },
  {
    id: 'strake', name: 'Strake',
    lines: [
      // Captain Hesse: the ledger, and what happens to him
      HESSE_CAGEY,
      {
        filter: N(HESSE), conditions: [vr(MERCY, '>=', 1)],
        text: `Strake. I see him every night, holding that ledger up out of the water. Wherever it's gone now, it's out of the water. That's something. It isn't enough. It's something.`,
      },
      {
        filter: N(HESSE), conditions: [any(vr(FATE, '>=', 1), st(MQ9, '>=', 40))],
        text: `You've got it now, or the key to it. Do better with it than I did. That's a low mark. Clear it anyway.`,
      },
      {
        filter: N(HESSE), conditions: [st(MQ9, '>=', 30)],
        text: `Pelham Strake. The Treasury sent Assessor Olm, who had the title and a good coat, and his clerk Strake, who had the arithmetic. Strake had three years of Aurel's receiving books in his head, and a ledger in oilskin matching every cask Iselde wrote off as lost to the Pulse to the cask that turned up somewhere else. Some of those casks I carried myself. That ledger is in my sea chest, there by the wall, and the key's on me. So. You've heard it all. What happens to me now?`,
        choices: [
          {
            text: `Give me the key. Then take your boat and get off this island.`,
            actions: [
              { type: 'giveItem', item: 'key_hesse_chest' }, setVar(FATE, 1),
              { type: 'ledger', text: 'You let a guilty man row away into the dark, so that the truth could walk out in daylight.', weight: 1 },
            ],
            response: `Off the island. Where? ...No. Anywhere. Anywhere the water belongs to someone else. Here: the key. I'll go when the tide turns and they're not looking. They're always looking. I'll go anyway.`,
          },
          {
            text: `Give me the key, or I tell Iselde Varr which cave you sleep in.`,
            actions: [{ type: 'giveItem', item: 'key_hesse_chest' }, setVar(FATE, 2), { type: 'disposition', amount: -30 }],
            response: `Yes. Yes, all right. Here. You'd have made a good Warden, you know. That isn't a compliment. Take it and get out.`,
          },
          {
            text: `Two hundred and forty-four drowned. You can be two hundred and forty-five.`,
            actions: [msg(`Hesse looks at you for a long moment, and something in his face is almost relief. Then the cutlass comes up.`), { type: 'attack' }],
          },
          { text: `I need to think.`, response: `Think, then. I've had a year of it. It didn't help.` },
        ],
      },
      {
        filter: N(HESSE),
        text: `In order. Ask me about the Grey Mercy first. If I don't say it in order I won't say it at all.`,
      },
      // The three buyers
      ISELDE_LEDGER,
      {
        filter: N('iselde'), conditions: [vr(MERCY, '=', 2)],
        text: `Who? ...No. I don't know the name. I used to. It went up the chimney with everything else.`,
      },
      {
        filter: N('iselde'), conditions: [st(MQ9, '>=', 30)],
        text: `Pelham Strake was a Treasury clerk who drowned with the Grey Mercy. A tragedy, logged and closed. If you've been talking to drowned men about him, I recommend a Choir healer. They do a very good tea.`,
      },
      YSOLDE_LEDGER,
      {
        filter: N('ysolde'), conditions: [vr(MERCY, '=', 1)],
        text: `Pelham Strake. I said his name at dusk with the others. He was the only one of them who died for a column of figures. I think he would have liked to be counted. So I counted him.`,
      },
      PELL_LEDGER,
      {
        filter: N('pell'), conditions: [vr(MERCY, '=', 3)],
        text: `Strake? Lovely penmanship. Very persuasive. The Warden-Captain finds it so every month, round about the first.`,
      },
      {
        filter: N('pell'),
        text: `Strake. A Treasury clerk, I heard, who came out on the Grey Mercy to count the Wardens' casks. Funny how the people who count things on this island keep turning up drowned. I count very little. I'm in excellent health.`,
      },
      {
        filter: N('dace'),
        text: `Strake? Not on any list I've seen. The manifest says "Assessor Olm and two clerks". Clerks don't get names on manifests. They get them on gravestones, if they're lucky, and there aren't any graves.`,
      },
      { filter: N('orrin'), text: `Strake. A man who could count. The most dangerous thing to be on this island. The bones can't count at all, and look how safe they are.` },
      { text: `Strake? Never heard the name. Should I have?` },
    ],
  },
  {
    id: 'hesse', name: 'Hesse',
    lines: [
      { filter: N(HESSE), text: `Corvan Hesse. Master of the Warden cutter Diligence, once. Master of a cave and a bottle now, and the bottle's winning on points.` },
      { filter: N('iselde'), conditions: [vr(TIDIED, '=', 1)], text: `Corvan Hesse is a closed account. I closed it myself. Ask me about something that's still open.` },
      {
        filter: N('iselde'), conditions: [st(MQ9, '>=', 30)],
        text: `Captain Hesse of the Diligence was lost overboard in a squall last Greyfall. A good sailor. Sailors drown; it's practically in the contract. If you have met him since, you have met a ghost, and I'd see a Choir healer.`,
      },
      { filter: N('iselde'), text: `The late master of the Diligence. Lost overboard. Why do you ask?` },
      {
        filter: N('dace'),
        text: `Captain Hesse of the Diligence? Logged lost overboard a month after the Grey Mercy, in a flat calm. I've seen the cutter off the Fingers since, black as tar, with a new master who doesn't wave.`,
      },
      {
        filter: N('pell'),
        text: `Hesse. He ran casks out past the Fingers on the nights I was trying to run mine. Professional courtesy: we never sank each other. Dead now, I'm told. I'm told a great many things, and I keep the receipts.`,
      },
      {
        filter: N('wenna'), conditions: [st(MQ9, '>=', 30)],
        text: `Hesse. So that was the little boat. I've looked for it on the water every night for a year. I don't know what I'll do with the nights now.`,
      },
      { text: `Hesse? The Warden captain who went over the side last year? The sea's full of captains.` },
    ],
  },
  {
    id: 'the_diligence', name: 'the Diligence',
    lines: [
      HESSE_CAGEY,
      {
        filter: N(HESSE),
        text: `My cutter. Fast, low, and black when her lamps were out, which was most nights. Three years of running Iselde's "lost" casks out past the Fingers to a mainland trader with no flag and no name. I thought I was a smuggler. Turns out I was a column.`,
      },
      {
        filter: N('dace'),
        text: `Warden cutter out of Ribhold. She came in the morning after the Grey Mercy went down with her lamps still sooted from being doused, and her master went over the side a month later. I log what I'm told. I'm told very little.`,
      },
      {
        filter: N('pell'),
        text: `The Diligence. Every time I had a run going past the Fingers, there she'd be, lamps out, going the other way with a hold sitting low in the water. I used to think the Wardens were hunting me. They were competing with me.`,
      },
      {
        filter: N('iselde'), conditions: [st(MQ9, '>=', 30)],
        text: `The Diligence is a Warden cutter in good standing, under a new master. Her old master was lost overboard. Ask me about her again and I will begin to wonder why you are asking.`,
      },
      { filter: N('iselde'), text: `A Warden cutter. Fast, reliable, discreet. I value all three.` },
      { text: `The Diligence? A Warden cutter. Black hull. You see her off the Fingers at night, if you see her at all.` },
    ],
  },
];
