/**
 * UNWAKING — ACT III quests (the finale). Merged into QUESTS by packs.ts.
 *
 *   mq10_long_breath     The Long Breath      EXTENDS Act II's quest (stage 10 lives there): 20 / 30 / 100 + hooks
 *   mq11_three_debts     Three Debts          10 / 50 (all three paid) / 100 (went down with allies) / 110 (alone)
 *   fq_choir_vigil       The Vigil of Bells   Cantor-Mother Ysolde: hold the chapel steps at dawn   10/20/30/100
 *   fq_wardens_seam      Heartseam            Iselde Varr or Lt. Corrin Ashe: the Saltfire Charge   10/20/30/100
 *   fq_hollowkin_dream   The Dreamers' Road   Seer Ashka Nul: dream once, at the Heart Gate         10/20/100
 *   mq12_heart_gate      The Heart Gate       10 open / 20 descended / 30 the Dream is down / 100
 *   mq13_the_choice      The Unwaking         10 the heart lies bare / 100 wake / 110 sing / 120 harvest / 130 replace
 *
 * Hook order matters: the engine checks and runs hooks one at a time, in array order (quests in pack order, Act II's
 * mq10 before every new Act III quest), so a hook that advances a stage is listed AFTER any hook on the same event
 * that tests the stage it is about to change.
 *
 * Vars introduced in Act III (global numeric, default 0):
 *   pulse_strength        +1 at mq10 stage 20 and every later dawn until the heart is decided (the engine scales the
 *                         dawn shake with it); reset by the ending (Wake 3, others 0). At 5 the Gate gives way anyway.
 *   ashe_command          1 once Lt. Corrin Ashe commands the Wardens (mq_mercy = 1: Iselde disabled, lt_ashe enabled)
 *   ashe_met              1 after Lt. Ashe's first-meeting greeting                              (dialogue)
 *   fq_vigil_kills        vigil sleepwalkers laid down on the chapel steps
 *   ally_choir            1 = Choir debt paid: 2 choir_singer allies in the heart
 *   ally_wardens          1 = Warden debt paid: 2 warden_pikeman allies in the heart
 *   ally_hollowkin        1 = Hollowkin debt paid: 2 hollowkin_dreamer allies in the heart
 *   heart_came_choir / heart_came_wardens / heart_came_hollowkin   1 once those allies have joined the player in dng_heart
 *   sleeper_named         1 once the Sleeper has told the player its name (Oruvhaleth) on the Dreamers' Road
 *   ending                1 Wake · 2 Sing (Preserve) · 3 Harvest · 4 Replace (hidden: Dream Ledger sum >= 3)
 * Earlier vars read: heartgate_state, valve_salt/weald/ribs, mq_mercy, mq_allegiance, the Dream Ledger sum.
 */
import type { Action, CompareOp, Condition, DialogueChoice, QuestDef } from '../types';

// ── ids ──
const MQ9 = 'mq09_grey_mercy';
const MQ10 = 'mq10_long_breath';
const MQ11 = 'mq11_three_debts';
const MQ12 = 'mq12_heart_gate';
const MQ13 = 'mq13_the_choice';
const VIGIL = 'fq_choir_vigil';
const SEAM = 'fq_wardens_seam';
const DREAM = 'fq_hollowkin_dream';
const DROWN = 'sq_drowned_crew';

const BONE = 'misc_tuning_bone';
const CHARGE = 'saltfire_charge';
const DRAUGHT = 'dreamers_draught';
const GATE = 'door_b_heart_gate';
const CORE = 'dng_heart_core';
const HEART_CELL = 'dng_heart';
const BOSS = 'sleepers_dream';

const HEART = 'heartgate_state';
const PS = 'pulse_strength';
const MERCY = 'mq_mercy';
const ASHE = 'ashe_command';
const KILLS = 'fq_vigil_kills';
const NAMED = 'sleeper_named';
const END = 'ending';
const A_CHOIR = 'ally_choir';
const A_WARD = 'ally_wardens';
const A_HOLLOW = 'ally_hollowkin';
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
const area = (id: string): Condition => ({ type: 'area', area: id });
const dead = (target: string): Condition => ({ type: 'dead', target });
const has = (item: string): Condition => ({ type: 'item', item, op: '>=', value: 1 });
const inCell = (cell: string): Condition => ({ type: 'cell', cell });
const chance = (percent: number): Condition => ({ type: 'random', chance: percent });
const ledgerSum = (op: CompareOp, value: number): Condition => ({ type: 'ledger', op, value });
const lucidity = (op: CompareOp, value: number): Condition => ({ type: 'lucidity', op, value });
const go = (quest: string, stage: number): Action => ({ type: 'stage', quest, stage });
const setVar = (name: string, value: number): Action => ({ type: 'setVar', name, value });
const addVar = (name: string, amount: number): Action => ({ type: 'addVar', name, amount });
const msg = (text: string): Action => ({ type: 'message', text });
const ledger = (text: string, weight: number): Action => ({ type: 'ledger', text, weight });
const disp = (npc: string, amount: number): Action => ({ type: 'disposition', npc, amount });
const lucid = (amount: number): Action => ({ type: 'lucidity', amount });

const ANY_ALLY = any(vr(A_CHOIR, '=', 1), vr(A_WARD, '=', 1), vr(A_HOLLOW, '=', 1));
const ALL_PAID = all(done(VIGIL), done(SEAM), done(DREAM));
const twoOf = (v: number): Condition => any(
  all(vr(SALT, '=', v), vr(WEALD, '=', v)), all(vr(SALT, '=', v), vr(RIBS, '=', v)), all(vr(WEALD, '=', v), vr(RIBS, '=', v)),
);
const MOSTLY_LOOSE = twoOf(1);
const BRIGHT = ledgerSum('>=', 3);
const DARK = ledgerSum('<=', -3);

/** Lieutenant Corrin Ashe takes the Ribhold garrison (mq_mercy = 1: the Choir read Strake's ledger aloud). */
const ASHE_TAKES_COMMAND: Action[] = [
  { type: 'disable', target: 'iselde' },
  { type: 'enable', target: 'lt_ashe' },
  setVar(ASHE, 1),
  msg('A Warden moth-courier passes low overhead toward the coast, trailing a black ribbon: the Ribhold garrison has changed hands.'),
];

// ───────────────────────────── The Dreamers' Road: the vision at the Gate ─────────────────────────────
const WAKE_UP: DialogueChoice = { text: 'Wake up.' };

const THE_VISION: Action = {
  type: 'prompt', title: 'The Dreamers\' Road',
  text: `The bone touches the Gate, and for the first time in your life, you dream.

It is not like anything. It is like falling asleep standing up and finding the floor was a long way down all along. The Heartwound is gone. There is no island. There is only a great slow dark, warm as the inside of a fist, and in the middle of it something vast and tired turns its attention toward you, the way a sleeper turns toward a draught.

It sees you. Nothing on Vhal has ever seen you. Its regard is like weather.

WHAT ARE YOU, it says, without a mouth. YOU WERE NOT IN THE DREAM. I DID NOT MAKE YOU. And then, slowly, as if it has not done this in a very long time: I WAS ORUVHALETH. I FELL. I AM STILL FALLING. THEY SHORTENED ME TO VHAL. THEY SHORTEN EVERYTHING.`,
  choices: [
    {
      text: 'What do you want?',
      response: `TO FINISH, it says. FALLING. OR TO STOP. I HAVE FORGOTTEN WHICH ONE IS THE KIND ONE.

Its attention settles on you like a hand on a sleeping animal. THEY ARE ALL COMING DOWN TO ME NOW. THE SINGERS. THE COUNTERS. MY DREAMS, WHO THINK THEY ARE PEOPLE. YOU ARE THE ONLY ONE I CANNOT DREAM INTO WANTING WHAT I WANT. SO WHEN YOU COME, YOU WILL HAVE TO DECIDE FOR BOTH OF US.`,
      choices: [WAKE_UP],
    },
    {
      text: 'What are we, to you?',
      response: `YOU ARE WHAT I DREAM SO THAT I DO NOT HAVE TO LOOK AT THE SKY.

A pause like a tide going out. SOME OF YOU ARE VERY GOOD DREAMS. THERE IS AN OLD WOMAN ON THE STRAND WHO PULLS THINGS OUT OF THE SEA. I AM PROUD OF HER. I DID NOT KNOW SHE WOULD PULL OUT YOU.`,
      choices: [WAKE_UP],
    },
    WAKE_UP,
  ],
};

// ───────────────────────────── The heart: four endings and their epilogues ─────────────────────────────
interface Slide { when?: Condition[]; text: string }

/** Turn an ordered list of variants into mutually exclusive conditions (first match wins, like dialogue). */
const exclusive = (slides: Slide[]): Condition[][] => slides.map((s, i) => [
  ...(s.when ?? []),
  ...slides.slice(0, i).filter((p) => p.when && p.when.length).map((p) => not(all(...(p.when as Condition[])))),
]);

/**
 * An epilogue is a chain of slides. Each slide group lists its variants, specific first, generic last; exactly one
 * "Continue." choice is visible per step, so the player walks a single path that depends on what they did.
 */
function epilogue(groups: Slide[][], end: DialogueChoice): DialogueChoice[] {
  let next: DialogueChoice[] = [end];
  for (let g = groups.length - 1; g >= 0; g--) {
    const conds = exclusive(groups[g]);
    const after = next;
    next = groups[g].map((s, i): DialogueChoice => ({ text: 'Continue.', conditions: conds[i].length ? conds[i] : undefined, response: s.text, choices: after }));
  }
  return next;
}

const credits = (title: string, text: string): Action => ({ type: 'credits', title, text });

// ── ENDING 1: WAKE ──
const WAKE_NAMED = `You lay both palms flat on the heart. It is hot, and wet, and enormous, and it does not know you are there. So you tell it. You say the name it gave you on the Dreamers' Road, the name no mouth on Vhal has made in a thousand years: Oruvhaleth.

The heart stops.

For the length of one held breath nothing on the island beats: not the heart, not the tide, not the moths' wings over Sporewell. Then it beats again, and it is not the Pulse any more. It is quicker, and lighter, and frightened, and alive. A mile above you, through flesh and salt and bone, something opens its eyes and remembers what it is called.`;

const WAKE_UNNAMED = `You do not know its name. Nobody does. So you do what people do to wake a stranger: you put your hands on it and shove, and shout, and beat on the heart with your fists until your knuckles split, and you go on shouting.

It cannot see you. It cannot hear you. But it feels the blows, the way a sleeper feels a draught, and it flinches, and the flinch goes up through a mile of salt and bone, and the whole island flinches with it.

The heart stops. Then it starts again, too fast, like a man woken by a hand over his mouth. A mile above you, something opens its eyes in the dark and does not know where it is.`;

const WAKE_EPILOGUE = epilogue([
  [
    {
      when: [MOSTLY_LOOSE],
      text: `It wakes easily, because you left its doors open. The dream runs out of it through every valve you loosened, the way a bath runs out when the plug is pulled, and when the dream is gone there is only the god, blinking.

The dreamrot burns off the Heartwound by noon. The sleepwalkers in the lanes of Brinewick lie down where they stand, and are only the dead, and are buried. The drowned crew walk into the sea at dawn and do not come back. By evening the Pulse is gone, and in its place is something slower and stranger: the whole island, very gently, breathing on its own.`,
    },
    {
      text: `It wakes hard, because you woke it through three shut doors: a god that remembers its body and cannot feel it. It thrashes once. The Ribspine cracks along its length, and one of the great arches over Ribhold comes down across the Warden drill-yard, which is empty, because everyone is in the chapel.

Then it is still. The dreamrot drains out of the Heartwound like pus from a lanced wound, and the sleepwalkers lie down in the lanes and are only the dead. The Pulse is gone. In its place is a slow, uneven shudder that comes at no hour in particular: a body learning, painfully, how to move again.`,
    },
  ],
  [
    {
      when: [vr(A_HOLLOW, '=', 1)],
      text: `The Hollowkin who came down into the heart with you are the first to wake. You watch it happen: their eyes, always a little open, a little elsewhere, focus all at once on the walls, on each other, on their own hands. One of them starts to laugh. One starts to cry. Neither can say why.

In Ribhold, Ashka Nul is sitting in the street when it reaches her. She wakes for the first time in her life, and for an hour she cannot stop weeping, because she cannot remember a single thing the moths ever told her. Then she laughs, because she cannot remember. Ysolde comes out of the chapel and sits beside her. Two old women on a step, and it is morning.`,
    },
    {
      when: [vr(A_CHOIR, '=', 1)],
      text: `The Choir singers who came down with you are still holding the long note when it wakes, because nobody told them to stop. The note breaks in their mouths. They look at you, and you look at them, and nobody has anything to say. They climb back up to Ribhold without you.

Ysolde does not curse you. She sings the dusk song that night, alone, on the chapel steps, to an island that is no longer asleep, and the song has nowhere to go. In the morning she stops. Ashka Nul is sitting on the step below her, awake for the first time in her life, weeping because she cannot remember what the moths used to say.`,
    },
    {
      text: `It takes the Hollowkin a day to wake. Their eyes, always a little open, a little elsewhere, focus all at once on the tents, the caps, each other. Some laugh. Most weep. A few, the oldest, the most dreamed, are simply not there in the morning: an empty cloak on a cot, a cup still warm.

Ashka Nul is not one of those. She walks home to Sporewell, sits down outside her tent with the sun on her face, and says she cannot remember a single thing the moths ever told her, and that she has never been so happy, and would someone please sit with her for a while. In Ribhold the Choir sings the dusk song once more, to nothing, and stops.`,
    },
  ],
  [
    {
      when: [vr(MERCY, '=', 1)],
      text: `Lieutenant Corrin Ashe reads the Concordat's orders for the heart one last time, folds them into a very small square, and eats them in front of her sergeants. "There is no seam," she writes to Aurel. "There is a god, and it is awake, and it is looking at the sky. Recommend we stop digging in it." The Treasury sends a ship to argue. The ship arrives on a morning when the island shrugs, and goes home.

Iselde Varr is never found. Somewhere on the mainland, a very tidy woman keeps a very small ledger, and one column in it never adds up.`,
    },
    {
      when: [vr(MERCY, '=', 3)],
      text: `Iselde Varr's seam is gone, and with it the last of her credit. Pell Sorrowby's letters keep arriving on the first of every month, polite as ever, quoting figures she can no longer pay. In the spring she takes the Diligence out past the Fingers with her lamps doused, and does not come back.

"Bad for business, a god waking up," Pell tells anyone in the Gutted Gull who will listen. "Good for boats." He sells passage off the island at a price that would shame a Warden, and the night boats are full every night.`,
    },
    {
      text: `Iselde Varr writes the waking up as a geological event. The Concordat's sappers wait at the rim of the Heartwound for a season with their picks, for a dead god's heart, and the living god under them turns over, gently, and buries the camp to the tent-poles. Nobody is hurt. Everybody is reassigned.

She stays. Of course she stays. Somebody has to count what is left, and she has never once trusted anybody else to do it.`,
    },
  ],
  [
    {
      when: [BRIGHT],
      text: `And you? Old Maren finds you on the strand a week later, sitting on the hatch-cover the sea gave you, watching the tide come in at a slightly new angle. She sits down beside you without asking. "Island's awake," she says. "Can it see you now?" You don't know. Neither of you mentions it again.

That is the thing about a god waking: its dreams wake too, and bring their memories with them. Everyone you were kind to remembers it. Somebody has left herring on your step every morning since. Nobody will admit to it.`,
    },
    {
      when: [DARK],
      text: `And you? The dream is gone, and it took your echoes with it, the kind and the cruel alike. But the island remembers, the way a body remembers a wound. Dogs cross the lane when you come. Doors shut. In the Gutted Gull, Hesk serves you without a word and wipes the cup twice after.

It cannot see you. It never could. But it is awake now, and it can feel where you walk, and every morning the ground under your boots is a little colder than the ground anywhere else on Vhal.`,
    },
    {
      text: `And you? You go back to Brinewick, because nowhere else on Vhal ever pulled you out of the sea. Old Maren gives you tea and doesn't ask. The island breathes under the floorboards: in, and out, and in.

It still cannot see you. You were never in its dream, so you are not in its waking either. You are the one thing on the island that is exactly what it was. You find, to your surprise, that you do not mind.`,
    },
  ],
], {
  text: 'Open your eyes.',
  actions: [credits('The Long Morning', `The Sleeper woke, and every dream on Vhal woke with it. Some of them were people. Some of them were not. All of them were free.

It is getting up now. Very slowly; a god's slowly. Your grandchildren's grandchildren may see it stand.`)],
});

const WAKE_ACTS: Action[] = [
  setVar(END, 1), setVar(PS, 3),
  ledger('In the heart of the island you woke a god, and every dream on Vhal woke with it.', 0),
  disp('ashka', 25), disp('ysolde', -30), disp('iselde', -20), disp('lt_ashe', -10),
  msg('Far above you, every moth on Vhal takes flight at once.'),
  go(MQ13, 100),
];

// ── ENDING 2: SING IT BACK TO SLEEP ──
const SING_NAMED = `You press the Tuning Bone to the heart, and you hum.

You have heard the dusk song every night since the sea gave you back. You do not dream, so you cannot sing it the way the Choir does, from inside. You sing it from outside, like someone at a cradle, which is perhaps how it was always meant to be sung. And at the bottom of the long note you put its name: Oruvhaleth. Not to wake it. To tuck it in.

The god hears its name in its sleep and turns toward the sound the way a child does, and settles. The heart slows. Each beat comes later than the last, and softer, until its light is the red of a banked fire, and its sleep goes down past dreaming into the deep dark where nothing is wanted and nothing is afraid.`;

const SING_UNNAMED = `You press the Tuning Bone to the heart, and you hum.

You have heard the dusk song every night since the sea gave you back. You do not dream, so you cannot sing it the way the Choir does, from inside. You sing it from outside, like someone at a cradle, which is perhaps how it was always meant to be sung.

It does not know the song is for it. But it hears the long note in the dark, and the long note says what it has always said, stay, stay, stay, and the god does as it is told, as it always has. The heart slows. Each beat comes later than the last, and softer, until its light is the red of a banked fire. It sleeps. Not as deeply as it might. But it sleeps.`;

const SING_EPILOGUE = epilogue([
  [
    {
      when: [MOSTLY_LOOSE],
      text: `Above you, the island settles, but not all the way. The valves you loosened are still open, and the dream still runs through them, slow and red and patient. The sleep is real, but it is shallow: the sleep of something that will wake if the song ever stops.

So the song does not stop. The Choir sings it in shifts, dusk to dawn and dawn to dusk, and every year there are fewer voices and the note is a little harder to hold. The Pulse is a whisper now. The whisper never quite goes away.`,
    },
    {
      text: `Above you, the island settles like a house when the wind drops. The valves you tightened hold the sleep in like hands cupped round a candle. The Pulse softens to a whisper only Vesna Quill can measure. The dreamrot thins out of the Heartwound until pilgrims walk to the rim without a Waking Draught. The sleepwalkers in the lanes lie down, one by one, wherever they happen to be, and the Choir buries them singing.

The dusk song comes down the Ribspine like snow, the way it did when Ysolde was small.`,
    },
  ],
  [
    {
      when: [vr(A_CHOIR, '=', 1)],
      text: `The two singers who came down with you do not come back up. They ask you to leave them in the heart, with a lamp and the long note, the way Cantor Aubrin asked to be sealed into the Marrow Vault. You do. When you climb out of the Gate they are still singing, and they will be singing when you are dead.

Cantor-Mother Ysolde hears them through the floor of the chapel, faint as breath, and for the first time in sixty years she misses the dusk song. She sleeps right through it. When she wakes she is ashamed for a moment, and then she isn't.`,
    },
    {
      when: [vr(A_HOLLOW, '=', 1)],
      text: `The Hollowkin dreamers who came down with you stand in the heart and listen to you sing it to sleep, and do not lift a hand to stop you. When you climb out, they walk home to Sporewell without a word.

Ashka Nul does not curse you. She sits outside her tent and says, very quietly, that a dream which is never allowed to end is not a dream but a cage; that she will be in it a long time; and that she forgives you, which is worse. In Ribhold, Ysolde sleeps through the dusk song for the first time in sixty years.`,
    },
    {
      text: `Cantor-Mother Ysolde rings every bell in the chapel when the Pulse fails to come. Then she sits down on the steps and sleeps through the dusk song, for the first time in sixty years, with her mouth open and her hands in her lap.

In the street below, Ashka Nul hears the island go quiet and knows what it means. The Hollowkin will dream now for as long as there is an island to dream on. She tells them so, gently. Some weep. Most go back to sleep. It is very easy, on Vhal, to go back to sleep.`,
    },
  ],
  [
    {
      when: [vr(MERCY, '=', 1)],
      text: `Lieutenant Corrin Ashe reads the Concordat's orders for the heart, then writes across them in red: SEAM CLOSED BY ACT OF GOD. The Treasury does not accept acts of god. It accepts her resignation instead, then refuses it, because there is nobody else on Vhal who can make quota without hanging anyone.

The Tithes keep digging. They are paid in silver now. Ashe sees to it personally, and counts it twice.`,
    },
    {
      when: [vr(MERCY, '=', 3)],
      text: `Iselde Varr's sappers wait at the rim for a breath wide enough to admit a pick, and it never comes. Without the seam she cannot pay Pell Sorrowby, and without Pell's silence she cannot stay. She leaves Vhal on the pilgrim boat, of all things, in a borrowed grey robe.

Pell keeps Strake's ledger. "No buyer left," he says, "but it's a lovely piece of work." He uses it to level a table in the Gutted Gull.`,
    },
    {
      text: `Iselde Varr's sappers sit at the rim of the Heartwound for a season, waiting for the Gate to breathe wide enough to admit a pick. It never does again. In the end she writes the heart off as lost to the Pulse, which, she remarks to nobody, is the first entirely honest use of the phrase on her watch.

The Saltworks digs on. The salt is poorer now, and the dreams in it gentler. The Concordat grumbles. The Concordat always grumbles.`,
    },
  ],
  [
    {
      when: [BRIGHT],
      text: `And you? You climb out of the Gate into a dusk so quiet you can hear the tide from the Heartwound. The Choir gives you a robe, which you never wear, and a place at the long table, which you take. Children in Ribhold sing a song about the one who sang a god to sleep without ever having dreamed. It is a terrible song. You love it.

Everyone you were kind to sleeps a little better, these days. Nobody knows why. You do.`,
    },
    {
      when: [DARK],
      text: `And you? The god sleeps, and its dream goes on, and you are not in it; you never were. But the people you hurt are in it, and they dream about you. You can tell by the way they look at you in the mornings, as if they have just seen you somewhere worse.

The Choir sings for everyone at dusk. Ysolde told you so, once. You listen for your name in it every night. You never hear it.`,
    },
    {
      text: `And you? You go back to Brinewick, round the Heartwound, never through. Old Maren gives you the good chair. At dusk the long note comes down the coast from Ribhold, faint as breath, and the whole village goes quiet to listen, and so do you.

You do not dream. You never will. But you sleep well on Vhal, now. Everyone does.`,
    },
  ],
], {
  text: 'Sleep.',
  actions: [credits('The Lullaby Without End', `The Sleeper sleeps. It will sleep for as long as someone holds the long note, and on Vhal someone always will.

The island stays an island. The dream stays a dream. Nobody is freed, and nobody falls, and every dusk the song comes down the Ribspine like snow.`)],
});

const SING_ACTS: Action[] = [
  setVar(END, 2), setVar(PS, 0),
  ledger('In the heart of the island you sang a god to sleep, and the island stayed an island.', 0),
  disp('ysolde', 25), disp('ashka', -30), disp('iselde', -20), disp('lt_ashe', -5),
  msg('Far above you, in the Chapel of the Long Breath, every candle gutters at once, and then burns straight.'),
  go(MQ13, 110),
];

// ── ENDING 3: HARVEST ──
const HARVEST_NAMED = `You find the place where the heart is grown into the island: a collar of red crystal as thick as a ship's keel. The Concordat's orders call it the Heartseam. You set your blade to it.

The heart does not see you. It never will. But as the crystal parts it speaks once, in the voice from the Dreamers' Road, and what it says is its own name, Oruvhaleth, slowly, the way the dying say their names, to be sure that someone has heard.

Then the cords give, and the heart comes away from the island with a sound like a keel leaving the sand, and is still. The Choir has a proverb: an island is only a god that has not finished dying. This one has finished.`;

const HARVEST_UNNAMED = `You find the place where the heart is grown into the island: a collar of red crystal as thick as a ship's keel. The Concordat's orders call it the Heartseam. You set your blade to it.

It takes a long time. The crystal is harder than steel and older than the sea, and the heart beats against your hands the whole while: not frightened, not angry, only puzzled, the way a sleeper's hand twitches at a fly it cannot see.

Then the cords give, and the heart comes away from the island with a sound like a keel leaving the sand, and is still. Somewhere far above you, a thousand years late, a god finishes falling.`;

const HARVEST_EPILOGUE = epilogue([
  [
    {
      when: [MOSTLY_LOOSE],
      text: `The dream does not stop all at once. It drains out of the island through the valves you loosened, the way warmth drains out of a body: the Weald first, then the Pans, then the Ribspine, last of all the strand. By the third day there is no dreamrot anywhere on Vhal. By the tenth, the moths can no longer fly; they flew on the dream, not the wind. They sit on the roosts at Brinewick and Ribhold and Sporewell with their great wings folded, and in a month they are dust.

The sleepwalkers lie down. The drowned stop walking. The Pulse does not come. Nobody on Vhal knows what to do with dawn.`,
    },
    {
      text: `With the valves shut, the dream has nowhere to go. It stays where it is, in the salt and the flesh and the bone, and goes stale, and then goes out, like a lamp in a sealed room. It takes a season. The Weald greys and slumps. The rib-arches over Ribhold begin, an inch a year, to settle, the way bones do in a grave.

The moths flew on the dream, not the wind, and one by one they come down and do not get up. The Pulse does not come. Nobody on Vhal knows what to do with dawn.`,
    },
  ],
  [
    {
      when: [vr(A_HOLLOW, '=', 1)],
      text: `The Hollowkin dreamers who came down with you were the Sleeper's dreams, wearing skin, and the Sleeper is dead. They do not die. They stop, mid-step, and their eyes clear all at once, and one of them asks you, very politely, where she is. The murmur they have heard all their lives is gone. They will never hear it again.

In Ribhold, Ashka Nul hears the island go silent from her seat in the street, and puts her hands over her ears, and takes them away, and puts them back. Ysolde comes out and sits beside her. The Choir does not sing that dusk. There is nothing left to sing to.`,
    },
    {
      when: [vr(A_CHOIR, '=', 1)],
      text: `The Choir singers who came down with you were holding the long note when the heart came away, and the note had nowhere to go. One of them keeps holding it all the way up through the Gate and out into the fog, and only stops when there is no breath left in her, and then she sits down in the Heartwound and will not get up.

That dusk, for the first time in a thousand years, nobody sings in Ribhold. Cantor-Mother Ysolde sits in the empty chapel with the doors open. Ashka Nul comes in from the street and sits beside her. Neither of them can hear anything at all.`,
    },
    {
      text: `In Ribhold the Choir sings the dusk song once more, out of habit, to a god that is not there, and the song goes up into the rib-arches and does not come down. Ysolde sends the singers home and sits in the chapel all night, alone, with every candle lit.

The Hollowkin wake into a silence they have never heard. The murmur of the dream is gone. Ashka Nul gets up from her place in the street, and sits down, and gets up again, and asks everyone who passes whether it was always this quiet, for them, for you, for everyone. Nobody knows how to answer.`,
    },
  ],
  [
    {
      when: [vr(MERCY, '=', 1)],
      text: `Lieutenant Corrin Ashe watches the carts come up out of the Gate, every one full and dripping, and signs for each in her own square hand. When the last is loaded she sits down on an empty cask and writes to Aurel: the seam is harvested; the debt of every Tithe on Vhal is hereby paid in full; she has signed their writs herself; they may court-martial her at their convenience.

They do not. Four hundred tons of heart-salt buys a great many conveniences. A month later your own writ comes back to you stamped PAID in red, with a note: Go home, if you have one.`,
    },
    {
      when: [vr(MERCY, '=', 3)],
      text: `Iselde Varr is made Warden-General of Vhal by the next ship. She pays Pell Sorrowby off with a single cask of heart-salt, which he accepts with tears in his eyes and resells for the price of Brinewick. Then she buys Brinewick from him.

The Saltworks triples. The Tithe-ships come twice a month. Pell sits in the Gutted Gull, which he now owns, mending nets he does not need, richer than he has ever been, and not happy, and not sure why.`,
    },
    {
      when: [vr(A_WARD, '=', 1)],
      text: `The Warden pikemen who came down with you carry the heart up out of the Gate on a litter of pikes and rope, twelve to a side, singing a mining song with all the verses that aren't allowed. By the Saltworks scales it weighs a little under four hundred tons.

Iselde Varr meets them at the rim. She does not make a speech. She takes out a small book, writes a figure in it, and underlines it twice, and for a moment, only a moment, she looks like someone who has finished something. She is made Warden-General by the next ship. You are paid like a captain, exactly as promised, to the coin.`,
    },
    {
      text: `The sappers go down past you while you are still climbing out, with saws and sledges and carts, and they come back up for a month, every cart full and dripping. By the Saltworks scales the heart weighs a little under four hundred tons. It is the richest seam of dreamsalt there has ever been, or will be.

Iselde Varr is made Warden-General by the next ship. She sends you three hundred in silver, unasked, with a note: the going rate. You are never sure whether it is a payment or a joke. With Iselde it has never been possible to tell.`,
    },
  ],
  [
    {
      when: [BRIGHT],
      text: `And you? You are rich, if you want to be. Most of it you give away: to Maren, who buys a new boat and names it something rude; to Hesk, who finally mends the roof; to Wenna, who will never be short of oil again. The dream is gone, and the echoes with it, but people remember. That turns out to be enough.

The island does not breathe any more. You do. At night you have started to listen to it: your own heart, the only one left on Vhal that anyone can hear.`,
    },
    {
      when: [DARK],
      text: `And you? You are rich. The island is dead, and you killed it, and everyone knows, and the Concordat has put your name on a plaque in the Warden Hall in letters of red salt. People are very polite to you. People are always polite to the rich.

At night you lie awake in the best room of the Hollow Rib Inn and listen for the Pulse. It does not come. It will never come again. You listen for it anyway, every dawn, for the rest of your life.`,
    },
    {
      text: `And you? You take your share of the salt, because everyone else is taking theirs, and you go back down the coast road to Brinewick: round the Heartwound, never through, out of habit. Old Maren lets you in. She does not ask about the heart. She asks if you've eaten.

The island is quiet now. It will be quiet for as long as there is an island. You sit by Maren's fire and listen to the sea, which, it turns out, was never dreaming at all.`,
    },
  ],
], {
  text: 'Listen to the quiet.',
  actions: [credits('What the Heart Weighed', `The Sleeper finished dying. Its heart was weighed, and taxed, and sold by the pound in the markets of Aurel, where for about ten years it gave very rich people very beautiful dreams.

The island is still there. Islands are patient. It is only a rock now, with ribs.`)],
});

const HARVEST_ACTS: Action[] = [
  setVar(END, 3), setVar(PS, 0),
  ledger('In the heart of the island you cut out a god\'s heart, so that it could be sold by the pound.', -2),
  disp('iselde', 30), disp('lt_ashe', 10), disp('ysolde', -40), disp('ashka', -40),
  { type: 'giveItem', item: 'ing_dreamsalt', count: 12 },
  msg('Far above you, at the rim of the Heartwound, the Warden sappers begin to cheer. Then, one by one, they stop.'),
  go(MQ13, 120),
];

// ── ENDING 4: REPLACE (hidden; needs a Dream Ledger sum of 3 or more) ──
const REPLACE_NAMED = `You say its name, Oruvhaleth, and you tell it what you mean to do, and you climb up into the heart.

It is warm inside, and dark, and it smells of salt and of every dream anyone on Vhal has ever had. You lie down in it the way you lay on the hatch-cover the night the sea gave you back: arms out, face up, waiting. You have never dreamed. You have no idea how.

The god knows how. It shows you once, the way you would show a child how to hold a cup. Then, because you know its name and can therefore give it leave, it lets go. You feel it leave: a vast tiredness lifting off the island like fog off the strand, going up, and up, and on, falling at last into the sky it came from.`;

const REPLACE_UNNAMED = `You do not know its name, so you cannot give it leave. You climb up into the heart anyway.

It is warm inside, and dark, and it smells of salt and of every dream anyone on Vhal has ever had. You lie down in it the way you lay on the hatch-cover the night the sea gave you back: arms out, face up, waiting. You have never dreamed. You begin.

It is clumsy at first: a rope, the taste of the sea, a fire in a fisher's hut. The god feels a second dreamer in its heart and does not understand, and pushes, and you push back, and for a long time the two of you dream the island between you, like two people trying to sleep in one narrow bed. Then at last, because it is so tired, it gets up, and goes, and leaves the island to you.`;

const REPLACE_EPILOGUE = epilogue([
  [
    {
      when: [MOSTLY_LOOSE],
      text: `The island does not notice the change for three days. Then the fishers of Brinewick start saying the Pulse feels different: not a fist on a table, but a hand on a shoulder. The dreamrot thins to a haze, pink at dawn. The sleepwalkers wake up in the lanes, blinking, and ask for their mothers, and some of their mothers are still alive.

The valves you loosened let your dream run out into every part of the island, and it is a strange dream, full of salt and herring-smoke and the inside of an old woman's hut. The Weald grows into shapes that look, from certain angles, a little like you.`,
    },
    {
      text: `The island does not notice the change for three days. Then the Choir realises the dusk song is not needed any more: the dream holds on its own, gently, like something dreamed by someone who remembers being a person. The valves you tightened keep it close and quiet. The dreamrot thins until pilgrims walk to the rim of the Heartwound with nothing but a lamp.

The sleepwalkers wake in the lanes, only confused, and are taken home. The Pulse comes every dawn, soft as a knock from someone who knows they are welcome.`,
    },
  ],
  [
    {
      when: [ANY_ALLY],
      text: `The ones who came down with you, singers or pikemen or dreamers, keep watch beside the heart for a day and a night, though there is nothing left to guard it from. Then they climb out and find their leaders waiting at the rim, and tell them, and none of the three can think of a thing to say.

Ysolde understands first. She does not sing that dusk; she says the dusk is in good hands. Ashka Nul says the dream has never been so kind to her, and that she does not trust it, and that she is trying. The Wardens write, under Cause, a word that is not in any ledger: your name.`,
    },
    {
      text: `Nobody came down with you, so nobody sees it happen. The factions wait at the rim for a week, arguing, sending down scouts who come back up shaking their heads: the Dream is gone, the heart is beating, and there is someone lying in it, asleep, smiling.

The Choir stops singing at dusk, one voice at a time, because the song is not needed. The Hollowkin say the murmur in their heads has changed its voice. The Wardens write you down as missing. It is the first time anyone on Vhal has written you down correctly.`,
    },
  ],
  [
    {
      when: [vr(MERCY, '=', 1)],
      text: `Corrin Ashe posts two pikemen at the Heart Gate, day and night, with orders to keep the sappers out and to let in anyone who wants to sit with you. A great many people want to. Old Maren comes every Fourth-day with herring.

Iselde Varr is never found. But sometimes, dreaming, you can feel a small cold ledger somewhere off the edge of the island, being balanced and rebalanced in the dark. You leave it alone. It is not yours to dream.`,
    },
    {
      when: [vr(MERCY, '=', 3)],
      text: `Pell Sorrowby goes on writing to Iselde Varr on the first of every month, out of habit, though there is nothing left on Vhal she could buy her way out of. The island you are dreaming does not want anyone to pay.

She leaves on the next ship. Pell burns Strake's ledger at last on the beach at Brinewick and watches it go up, and says he dreamed you asked him to. He says he has never been so annoyed in his life. He looks ten years younger.`,
    },
    {
      text: `Iselde Varr sends sappers down into the heart with saws and orders. They come back up without either. There is someone asleep down there, they say, and it would be like robbing a cradle, and they would rather hang. She does not hang them. She sits in the Warden Hall that night with the orders on her desk, and falls asleep, and dreams, for the first time in years, of something other than columns.

In the morning she burns the orders, which is the nearest she will ever come to an apology.`,
    },
  ],
  [
    {
      when: [done(DROWN)],
      text: `Everyone on Vhal dreams of you now, a little, the way you dream of them. Old Maren dreams of a hatch-cover and a rope and a body in the surf, and in her dream, every night, she gets there in time, and the body coughs, and lives.

Sometimes the drowned crew of the Grey Mercy come up the strand in her dream, dry for once, and knock at her door, and when she opens it they only want to say thank you, and then they go home. She tells you about it on Fourth-days, in the heart, over herring. You are asleep. You hear every word.`,
    },
    {
      text: `Everyone on Vhal dreams of you now, a little, the way you dream of them. Old Maren dreams of a hatch-cover and a rope and a body in the surf, and in her dream, every night, she gets there in time, and the body coughs, and lives.

Sometimes, she says, her Coll comes up the strand in the dream with his nets over his shoulder, and sits by the fire, and doesn't say anything, and doesn't need to. She tells you about it on Fourth-days, in the heart, over herring. You are asleep. You hear every word.`,
    },
  ],
], {
  text: 'Dream.',
  actions: [credits('The One Who Does Not Dream', `The Sleeper went on falling, into the sky it came from, free at last. Vhal is dreamed now by someone who remembers being a person: who was pulled out of the sea, and fed, and kept.

You may walk the island for as long as you like. It is yours. Everyone you meet is someone you are dreaming kindly.`)],
});

const REPLACE_ACTS: Action[] = [
  setVar(END, 4), setVar(PS, 0),
  ledger('In the heart of the island you lay down and dreamed, so that a god could stop.', 3),
  disp('maren', 20), disp('ysolde', 10), disp('ashka', 10),
  msg('Far above you, all over Vhal, people who were wide awake sit down, quite suddenly, and close their eyes, and smile.'),
  go(MQ13, 130),
];

const THE_CHOICE: Action = {
  type: 'prompt', title: 'The Heart of the Sleeper',
  text: `The heart lies bare. It is the size of a chapel and the colour of a wound under salt, and it hangs in the dark on cords of red crystal thicker than masts, and it beats. Each beat lights the cavern from inside, and in that light you can see the whole island in it, very small, the way you can see a room in a drop of water: Brinewick, Ribhold, the Weald, the Pans, a tooth with a lamp in it.

Every dream on Vhal comes from here. Every one of them goes back. It does not see you. It never has. You are standing in the one place on the island where that matters most.

The Tuning Bone in your coat has gone silent, the way a dog goes quiet when it has led you home.`,
  choices: [
    { text: 'Wake it. Call it by the name it gave you. (The Hollowkin want this.)', conditions: [vr(NAMED, '=', 1)], actions: WAKE_ACTS, response: WAKE_NAMED, choices: WAKE_EPILOGUE },
    { text: 'Wake it. (The Hollowkin want this.)', conditions: [vr(NAMED, '!=', 1)], actions: WAKE_ACTS, response: WAKE_UNNAMED, choices: WAKE_EPILOGUE },
    { text: 'Sing it back to sleep, and put its name in the lullaby. (The Choir wants this.)', conditions: [vr(NAMED, '=', 1)], actions: SING_ACTS, response: SING_NAMED, choices: SING_EPILOGUE },
    { text: 'Sing it back to sleep, forever. (The Choir wants this.)', conditions: [vr(NAMED, '!=', 1)], actions: SING_ACTS, response: SING_UNNAMED, choices: SING_EPILOGUE },
    { text: 'Cut the heart from its seam. (The Wardens want this.)', conditions: [vr(NAMED, '=', 1)], actions: HARVEST_ACTS, response: HARVEST_NAMED, choices: HARVEST_EPILOGUE },
    { text: 'Cut the heart from its seam. (The Wardens want this.)', conditions: [vr(NAMED, '!=', 1)], actions: HARVEST_ACTS, response: HARVEST_UNNAMED, choices: HARVEST_EPILOGUE },
    { text: 'Say its name, and let it go. Lie down in the heart, and dream the island yourself.', conditions: [BRIGHT, vr(NAMED, '=', 1)], actions: REPLACE_ACTS, response: REPLACE_NAMED, choices: REPLACE_EPILOGUE },
    { text: 'Lie down in the heart, and dream the island yourself.', conditions: [BRIGHT, vr(NAMED, '!=', 1)], actions: REPLACE_ACTS, response: REPLACE_UNNAMED, choices: REPLACE_EPILOGUE },
    {
      text: 'Not yet.',
      response: 'You take your hands away. The heart beats on, patient as weather. It will be here. It has never been anywhere else.',
    },
  ],
};

// ───────────────────────────── The Gate gives way ─────────────────────────────
const OPENED_BY_DREAMERS =
  'At dawn the Heart Gate breathes out, and does not breathe in again. At the rim of the Heartwound the Hollowkin have been standing all night with their eyes open, dreaming at it, and the Gate has listened. Its seam stands open now, a red mouth as tall as a man, breathing warm fog.';
const OPENED_BY_SINGERS =
  'At dawn the Heart Gate breathes out, and does not breathe in again. The Choir held the long note at the rim of the Heartwound all night, and at the last of it the seam gave, gently, like a sleeper\'s mouth falling open. It stands open now, a red mouth as tall as a man, breathing warm fog.';
const OPENED_BY_ITSELF =
  'The Pulse comes like a ram against a door, and this time the door gives. Far off in the Heartwound you hear the Heart Gate crack along its seam, a sound like a ship\'s keel breaking. It does not close again. Whatever is coming has stopped waiting for anyone.';

// ───────────────────────────── QUESTS ─────────────────────────────
export const QUESTS3: QuestDef[] = [
  // ─────────── MQ10 (extends Act II; stage 10 is defined there) ───────────
  {
    id: MQ10, name: 'The Long Breath', category: 'main',
    stages: [
      {
        stage: 20,
        journal: 'The Pulse came this dawn like a door kicked in. The ground jumped, every cup on Vhal walked off its shelf, and in the fog that rolled up out of the Heartwound people were walking with their eyes shut: sleepwalkers, coming up out of the dream and into the towns. The Heart Gate breathes deeper every dawn, and every faction on the island knows what that means. They are mustering in Ribhold, all three of them; even Seer Ashka Nul has come up from Sporewell with half her people. Each means to be at the Gate when it opens, and each means to call in what it is owed. I should go to Ribhold and hear the debts.',
        actions: [
          addVar(PS, 1), lucid(-10),
          msg('The Pulse hits like a door kicked in. The ground jumps under you, and somewhere a great many cups break at once.'),
          { type: 'topic', topic: 'the_debts' }, { type: 'topic', topic: 'long_breath' },
          { type: 'topic', topic: 'sleepwalkers' }, { type: 'topic', topic: 'the_heart' },
          { type: 'moveNpc', npc: 'ashka', cell: 'exterior', pos: [-30, -332] },
        ],
      },
      {
        stage: 30,
        journal: 'I have heard the factions out in Ribhold. Each has a last debt for me to pay before the end, and each will send its own people down into the heart with me if I pay it. The Pulse grows harder every dawn. It will not be long now.',
        actions: [go(MQ11, 10)],
      },
      {
        stage: 100, finish: true,
        journal: 'The Heart Gate is open. The Long Breath is over: the god under the island has breathed in for the last time, and whatever comes next comes from the heart.',
      },
    ],
    hooks: [
      // Every dawn after the first hard one, until the heart is decided. (Listed before the stage-20 hook below, so
      // none of these fire on the same dawn as stage 20.)
      { on: 'pulse', conditions: [st(MQ10, '>=', 20), not(done(MQ12))], actions: [addVar(PS, 1), lucid(-3)] },
      {
        on: 'pulse', conditions: [st(MQ10, '>=', 20), not(done(MQ12)), vr(HEART, '<', 2), vr(PS, '=', 2)],
        actions: [msg('The Pulse comes harder than yesterday. Far off in the Heartwound the Heart Gate breathes in, and holds it, and holds it, and only lets go when you have forgotten to listen.')],
      },
      {
        on: 'pulse', conditions: [st(MQ10, '>=', 20), not(done(MQ12)), vr(HEART, '<', 2), vr(PS, '=', 3)],
        actions: [msg('The Pulse knocks you to one knee. For a moment every shadow on the island points the same way: toward the Heartwound.')],
      },
      {
        on: 'pulse', conditions: [st(MQ10, '>=', 20), not(done(MQ12)), vr(HEART, '<', 2), vr(PS, '=', 4)],
        actions: [msg('The Pulse comes like a ram against a door. Far off you hear the Heart Gate crack, and hold. It will not hold another dawn like this.')],
      },
      {
        on: 'pulse', conditions: [st(MQ10, '>=', 20), not(done(MQ12)), vr(HEART, '>=', 2)],
        actions: [msg('The Pulse comes up through the open Gate like a shout up a stairwell. The whole island leans toward the heart, and does not quite lean back.')],
      },
      {
        on: 'pulse', conditions: [st(MQ10, '>=', 20), not(done(MQ12)), inCell('exterior'), chance(40)],
        actions: [{ type: 'spawn', creature: 'sleepwalker', count: 1 }],
      },
      // The first hard dawn of Act III.
      { on: 'pulse', once: true, conditions: [st(MQ10, '=', 10)], actions: [go(MQ10, 20)] },
      {
        on: 'stage', target: MQ10, once: true, conditions: [st(MQ10, '=', 20), inCell('exterior')],
        actions: [
          { type: 'spawn', creature: 'sleepwalker', count: 2 },
          msg('Two figures in nightclothes are walking toward you out of the fog, barefoot, with their eyes shut.'),
        ],
      },
      // What the sea kept decides who commands the Wardens (also if the ledger reaches the Choir later in Act III).
      { on: 'stage', target: MQ10, once: true, conditions: [st(MQ10, '>=', 20), vr(MERCY, '=', 1), vr(ASHE, '=', 0)], actions: ASHE_TAKES_COMMAND },
      { on: 'stage', target: MQ9, once: true, conditions: [st(MQ10, '>=', 20), vr(MERCY, '=', 1), vr(ASHE, '=', 0)], actions: ASHE_TAKES_COMMAND },
      // The Long Breath ends when the Gate opens, however it opens.
      { on: 'stage', target: MQ12, conditions: [st(MQ12, '>=', 10), st(MQ10, '<', 100)], actions: [go(MQ10, 100)] },
    ],
  },

  // ─────────── MQ11 Three Debts ───────────
  {
    id: MQ11, name: 'Three Debts', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'Everyone on Vhal is calling in what they are owed. The Choir, the Salt Wardens and the Hollowkin have each come to Ribhold for the end, and each has one last debt for me to pay. Cantor-Mother Ysolde wants me to keep a vigil on the chapel steps at dawn. The Warden command wants me to fetch a blasting charge from the Saltworks and set it against the Heart Gate. Seer Ashka Nul wants me to dream. Whoever I pay will send their people down into the heart with me. Whoever I do not pay will not. I could pay all three. I could pay none.',
      },
      {
        stage: 50,
        journal: 'All three debts are paid: the Choir\'s, the Wardens\' and the Hollowkin\'s. Singers, pikemen and dreamers will all go down into the heart behind me, and none of them trusts the others an inch. Good. Neither do I.',
      },
      {
        stage: 100, finish: true,
        journal: 'I have gone down into the heart. Whatever I paid, I paid; whatever I still owe, I owe. The heart does not give credit.',
      },
      {
        stage: 110, finish: true,
        journal: 'I have gone down into the heart alone. I paid nobody, and nobody came. That was always the price.',
      },
    ],
    hooks: [
      { on: 'stage', target: VIGIL, conditions: [ALL_PAID, st(MQ11, '>=', 10), st(MQ11, '<', 50)], actions: [go(MQ11, 50)] },
      { on: 'stage', target: SEAM, conditions: [ALL_PAID, st(MQ11, '>=', 10), st(MQ11, '<', 50)], actions: [go(MQ11, 50)] },
      { on: 'stage', target: DREAM, conditions: [ALL_PAID, st(MQ11, '>=', 10), st(MQ11, '<', 50)], actions: [go(MQ11, 50)] },
      { on: 'stage', target: MQ12, conditions: [st(MQ12, '>=', 20), st(MQ11, '>=', 10), st(MQ11, '<', 100), ANY_ALLY], actions: [go(MQ11, 100)] },
      { on: 'stage', target: MQ12, conditions: [st(MQ12, '>=', 20), st(MQ11, '>=', 10), st(MQ11, '<', 100), not(ANY_ALLY)], actions: [go(MQ11, 110)] },
    ],
  },

  // ─────────── The Choir's debt ───────────
  {
    id: VIGIL, name: 'The Vigil of Bells', category: 'faction',
    stages: [
      {
        stage: 10,
        journal: 'Cantor-Mother Ysolde has called in the Choir\'s debt. At dawn the Choir will sing the waking hymn on the steps of the Chapel of the Long Breath in Ribhold, and the dream will come up the steps to test it: sleepwalkers, drawn to the singing like moths to a lamp. If the hymn breaks, the Choir will have no voice left to carry down into the heart. She asks me to stand on the chapel steps at dawn and keep the sleepwalkers off the singers. The dream cannot see me coming. (Wait on the chapel steps in Ribhold until dawn.)',
      },
      {
        stage: 20,
        journal: 'Dawn on the chapel steps, and the singers began, and the sleepwalkers came up out of the fog toward the singing: slow, barefoot, with their eyes shut. I must lay them down before they reach the singers.',
      },
      {
        stage: 30,
        journal: 'The last of the sleepwalkers lies on the chapel steps, and the hymn did not break. I should go in to Cantor-Mother Ysolde.',
        actions: [msg('The last sleepwalker lies down on the chapel steps as if it had been waiting all its life to be allowed to. Behind you, the hymn goes on, unbroken.')],
      },
      {
        stage: 100, finish: true,
        journal: 'Ysolde hung a little bronze vigil bell round my neck, the kind that rings when nobody touches it. When the Heart Gate opens, two of her singers will go down into the heart behind me, holding the long note. The Choir\'s debt is paid.',
        actions: [
          setVar(A_CHOIR, 1),
          { type: 'giveItem', item: 'choir_bell_amulet' },
          disp('ysolde', 10),
          ledger('At dawn on the chapel steps you stood between the singers and the sleepers, and the hymn did not break.', 1),
        ],
      },
    ],
    hooks: [
      // Already counting: if any walkers wandered off, the dream tries the steps again at the next dawn.
      {
        on: 'pulse', conditions: [st(VIGIL, '=', 20), area('area_chapel_steps')],
        actions: [
          { type: 'spawn', creature: 'sleepwalker', count: 2, at: [0, -350], cell: 'exterior', tag: 'vigil_walker' },
          msg('Dawn again, and the dream tries the chapel steps again. Two more sleepwalkers come up out of the fog toward the singing.'),
        ],
      },
      {
        on: 'pulse', once: true, conditions: [st(VIGIL, '=', 10), not(area('area_chapel_steps'))],
        actions: [msg('Dawn. Somewhere in Ribhold the Choir is singing on the chapel steps, and you are not there.')],
      },
      {
        on: 'pulse', conditions: [st(VIGIL, '=', 10), area('area_chapel_steps')],
        actions: [
          msg('Behind you the chapel doors open and the Choir comes out onto the steps, singing. The Pulse rolls up through the stone. Out of the fog in the square, barefoot, with their eyes shut, the sleepwalkers come toward the song.'),
          { type: 'spawn', creature: 'sleepwalker', count: 4, at: [0, -350], cell: 'exterior', tag: 'vigil_walker' },
          go(VIGIL, 20),
        ],
      },
      // Counting (the "fourth" hook is checked before the counting hook).
      { on: 'kill', target: 'vigil_walker', conditions: [st(VIGIL, '=', 20), vr(KILLS, '>=', 3)], actions: [setVar(KILLS, 4), go(VIGIL, 30)] },
      {
        on: 'kill', target: 'vigil_walker', conditions: [st(VIGIL, '=', 20), vr(KILLS, '<', 3)],
        actions: [addVar(KILLS, 1), msg('The sleepwalker folds down onto the steps. Behind you, the hymn does not falter.')],
      },
    ],
  },

  // ─────────── The Wardens' debt ───────────
  {
    id: SEAM, name: 'Heartseam', category: 'faction',
    stages: [
      {
        stage: 10,
        journal: 'The Warden command in Ribhold has called in the Salt Wardens\' debt. The Concordat\'s sealed orders for "Operation Heartseam" were opened the morning the Heart Gate began to breathe: blast the Gate, harvest the heart. The charge is waiting in the powder store at the Saltworks, out on the Redsalt Pans, and Foreman Gruss has it. I am to collect the Saltfire Charge, carry it down to the Heart Gate, and set it against the seam.',
        actions: [{ type: 'giveItem', item: 'book_seam_orders' }],
      },
      {
        stage: 20,
        journal: 'Foreman Gruss handed me the Saltfire Charge: a cask of red dreamsalt packed with lamp oil and nails, stencilled with instructions nobody could follow. I must carry it to the Heart Gate and set it against the seam. (Use the Saltfire Charge from my pack while standing at the Heart Gate.)',
        actions: [{ type: 'giveItem', item: CHARGE }],
      },
      {
        stage: 30,
        journal: 'I set the Saltfire Charge against the Heart Gate. It went off like the end of the world, and something in the heart screamed without a mouth. The Gate is open. I should report to the Warden Hall in Ribhold.',
        actions: [
          { type: 'takeItem', item: CHARGE },
          ledger('At the Heart Gate you packed a god\'s wound with salt and nails, and lit it.', -1),
          setVar(HEART, 2),
          go(MQ12, 10),
        ],
      },
      {
        stage: 100, finish: true,
        journal: 'The Warden command has paid me in the only coin that matters to them: a seal ring, and a promise. When I go down into the heart, Warden pikemen will go with me. The Wardens\' debt is paid.',
        actions: [setVar(A_WARD, 1), { type: 'giveItem', item: 'warden_seal_ring' }],
      },
    ],
    hooks: [
      {
        on: 'use', target: CHARGE, conditions: [not(area('area_heart_gate'))],
        actions: [msg('Stencilled on the lid: PLACE AGAINST GATE SEAM. RETIRE TO A SAFE DISTANCE. You are not standing at any gate.')],
      },
      // If the Gate already stands open, the charge goes into the seam beneath its lip instead (listed first).
      {
        on: 'use', target: CHARGE, conditions: [area('area_heart_gate'), st(SEAM, '=', 20), vr(HEART, '>=', 2)],
        actions: [
          msg('The Gate already stands open, so you wedge the charge into the crystal seam beneath its lip, where the orders say the Heartseam begins, and run. The blast opens the red salt like a split fruit. The fog that pours out of the Gate turns, for a moment, the colour of blood.'),
          go(SEAM, 30),
        ],
      },
      {
        on: 'use', target: CHARGE, conditions: [area('area_heart_gate'), st(SEAM, '=', 20), vr(HEART, '<', 2)],
        actions: [
          msg('You wedge the cask into the seam as the Gate breathes out, light the fuse, and run. There is no safe distance. The Saltfire Charge goes off like the end of the world: a red flash, a roar that you feel in your teeth, and then a scream with no mouth behind it, from somewhere very far below. When the dust clears, the Heart Gate hangs open on its seam like a broken jaw.'),
          { type: 'spawn', creature: 'dreamrot_hound', count: 3 },
          go(SEAM, 30),
        ],
      },
    ],
  },

  // ─────────── The Hollowkin's debt ───────────
  {
    id: DREAM, name: 'The Dreamers\' Road', category: 'faction',
    stages: [
      {
        stage: 10,
        journal: 'Seer Ashka Nul has called in the Hollowkin\'s debt, and it is the strangest of the three. She wants me to dream, once. She gave me a Dreamer\'s Draught, which does not make you sleep, only forget that you are awake. I am to go down to the Heart Gate, let the draught and the fog of the Heartwound wear my mind thin, and when the world begins to breathe with the Gate, listen at it with the Tuning Bone. For one breath, she says, the Sleeper will be able to see me. (My lucidity must be 30 or lower when I use the Tuning Bone at the Heart Gate. Anything that steadies the mind, like a Choir bell, will work against me.)',
        actions: [{ type: 'giveItem', item: DRAUGHT }],
      },
      {
        stage: 20,
        journal: 'I dreamed. For one breath at the Heart Gate the Sleeper saw me, and spoke to me without a mouth, and told me its name: Oruvhaleth. I should go back to Ashka Nul in Ribhold.',
      },
      {
        stage: 100, finish: true,
        journal: 'Ashka Nul did not ask me for the name. She said she could see it on me, the only dream I have ever trailed. When the Gate opens, Hollowkin dreamers will walk down into the heart beside me. The Hollowkin\'s debt is paid.',
        actions: [
          setVar(A_HOLLOW, 1),
          { type: 'giveItem', item: 'dreamers_eye' },
          disp('ashka', 10),
          ledger('For one breath you dreamed, and a god saw you, and told you its name.', 1),
        ],
      },
    ],
    hooks: [
      {
        on: 'use', target: BONE, conditions: [st(DREAM, '=', 10), area('area_heart_gate'), lucidity('>', 40)],
        actions: [msg('You press the bone to the Gate. Only the heartbeat, slow and enormous, and your own head, clear as cold water. Too clear. Ashka said: drink, and wait in the fog until the edges of the world begin to breathe. (Your lucidity must be 30 or lower.)')],
      },
      {
        on: 'use', target: BONE, conditions: [st(DREAM, '=', 10), area('area_heart_gate'), lucidity('<=', 40)],
        actions: [
          THE_VISION,
          setVar(NAMED, 1),
          go(DREAM, 20),
          lucid(25),
          msg('You come back to yourself on your knees at the Heart Gate, with the bone against your cheek. The heart has shoved you out of the dream the way a hand shoves a sleeper off its arm. You still remember the name.'),
        ],
      },
    ],
  },

  // ─────────── MQ12 The Heart Gate ───────────
  {
    id: MQ12, name: 'The Heart Gate', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'The Heart Gate stands open: a red mouth in the floor of the Heartwound, breathing warm fog that smells of salt and old bone. Whoever I have paid will go down into the heart with me; whoever I have not paid will not. When I am ready, I can go through the Gate.',
        actions: [setVar(HEART, 2), { type: 'topic', topic: 'the_heart' }],
      },
      {
        stage: 20,
        journal: 'I went down through the Heart Gate into the heart of the Sleeper. The dream knew me at once, or knew of me: everything I have done on Vhal it has written down, and in the first chamber it stood my life up in front of me, the kind and the cruel. Somewhere below, the heart is beating, and something stands guard over it: the Sleeper\'s Dream, everything it ever dreamed, standing up at once.',
        actions: [
          msg('The first chamber of the heart is full of people, and you know them. The dream has written down everything you ever did on Vhal, and now it stands your life up to meet you.'),
          { type: 'ledgerEchoes', ally: 'echo_mercy', horror: 'echo_cruelty', max: 5, none: 'The first chamber of the heart is empty. The dream has written nothing down about you, kind or cruel. You walked across its island and left no mark it could read.' },
        ],
      },
      {
        stage: 30,
        journal: 'The Sleeper\'s Dream has come apart, and the heart lies bare. I should go to it.',
        actions: [
          msg('The Sleeper\'s Dream comes apart like a wave on rocks: every dream it ever had, falling back into the dark at once. Behind where it stood, the heart is beating.'),
          go(MQ13, 10),
        ],
      },
      {
        stage: 100, finish: true,
        journal: 'It is done. Whatever the heart was, it is something else now, and so, I think, am I.',
      },
    ],
    hooks: [
      // A paid debt opens the Gate at the next dawn.
      { on: 'pulse', conditions: [st(MQ11, '>=', 10), vr(HEART, '<', 2), vr(A_HOLLOW, '=', 1)], actions: [msg(OPENED_BY_DREAMERS), go(MQ12, 10)] },
      { on: 'pulse', conditions: [st(MQ11, '>=', 10), vr(HEART, '<', 2), any(vr(A_CHOIR, '=', 1), vr(A_WARD, '=', 1))], actions: [msg(OPENED_BY_SINGERS), go(MQ12, 10)] },
      // No soft-locks: past a certain strength the Pulse opens the Gate on its own.
      { on: 'pulse', conditions: [vr(PS, '>=', 5), vr(HEART, '<', 2)], actions: [msg(OPENED_BY_ITSELF), go(MQ12, 10)] },

      // The Heart Gate while it still breathes shut (Act II's prompts also run here; these only add quest hints).
      {
        on: 'activate', target: GATE, conditions: [vr(HEART, '<', 2), st(SEAM, '=', 20), has(CHARGE)],
        actions: [msg('With each breath the Gate\'s seam opens a hand\'s breadth. A cask would fit in it. The stencil on the Saltfire Charge says PLACE AGAINST GATE SEAM. (Use the charge from your pack while you stand here.)')],
      },
      {
        on: 'activate', target: GATE, conditions: [vr(HEART, '<', 2), st(DREAM, '=', 10), lucidity('>', 40)],
        actions: [msg('Ashka\'s road begins here, but your head is still too clear for it. Drink, and wait in the fog until the edges of the world begin to breathe with the Gate. (Your lucidity must be 30 or lower.)')],
      },
      {
        on: 'activate', target: GATE, conditions: [vr(HEART, '<', 2), st(DREAM, '=', 10), lucidity('<=', 40)],
        actions: [msg('The edges of the world are breathing with the Gate now. Listen. (Use the Tuning Bone.)')],
      },

      // Into the heart. First entry: the Dream Ledger stands up.
      { on: 'enterCell', target: HEART_CELL, once: true, conditions: [st(MQ12, '<', 20)], actions: [go(MQ12, 20)] },
      // Whoever was paid comes down too (on the first entry, or the first one after the debt is paid).
      {
        on: 'enterCell', target: HEART_CELL, conditions: [vr(A_CHOIR, '=', 1), vr('heart_came_choir', '=', 0), st(MQ12, '>=', 20), st(MQ12, '<', 30)],
        actions: [
          { type: 'spawn', creature: 'choir_singer', count: 2, ally: true }, setVar('heart_came_choir', 1),
          msg('Two Choir singers come down the throat of the Gate behind you, holding the long note between them like a lamp. The vigil bought this.'),
        ],
      },
      {
        on: 'enterCell', target: HEART_CELL, conditions: [vr(A_WARD, '=', 1), vr('heart_came_wardens', '=', 0), st(MQ12, '>=', 20), st(MQ12, '<', 30)],
        actions: [
          { type: 'spawn', creature: 'warden_pikeman', count: 2, ally: true }, setVar('heart_came_wardens', 1),
          msg('Two Warden pikemen clatter down after you, red tabards black with fog, pikes levelled at a god. The charge bought this.'),
        ],
      },
      {
        on: 'enterCell', target: HEART_CELL, conditions: [vr(A_HOLLOW, '=', 1), vr('heart_came_hollowkin', '=', 0), st(MQ12, '>=', 20), st(MQ12, '<', 30)],
        actions: [
          { type: 'spawn', creature: 'hollowkin_dreamer', count: 2, ally: true }, setVar('heart_came_hollowkin', 1),
          msg('Two Hollowkin dreamers walk down into the heart beside you, eyes wide open, as if coming home. The name bought this.'),
        ],
      },
      {
        on: 'enterCell', target: HEART_CELL, once: true, conditions: [not(ANY_ALLY), st(MQ12, '=', 20)],
        actions: [msg('Nobody comes down after you. You paid no debts, and the heart does not give credit.')],
      },
      // Every valve you loosened lets the dream run stronger here.
      {
        on: 'enterCell', target: HEART_CELL, once: true, conditions: [vr(SALT, '=', 1), st(MQ12, '=', 20)],
        actions: [{ type: 'spawn', creature: 'dreamrot_hound', count: 1 }, msg('The blood you loosened at the Saltvein runs down into the heart too, and something red and hungry climbs out of it.')],
      },
      {
        on: 'enterCell', target: HEART_CELL, once: true, conditions: [vr(WEALD, '=', 1), st(MQ12, '=', 20)],
        actions: [{ type: 'spawn', creature: 'dreamrot_hound', count: 1 }, msg('The rot you loosened at the Rootdeep breathes out here as well, and a hound of it shakes itself free of the walls.')],
      },
      {
        on: 'enterCell', target: HEART_CELL, once: true, conditions: [vr(RIBS, '=', 1), st(MQ12, '=', 20)],
        actions: [{ type: 'spawn', creature: 'dreamrot_hound', count: 1 }, msg('The marrow you unlocked in the Marrow Vault remembers how to stand. Something on four legs stands up out of it.')],
      },
      // The guardian falls (fires for the creature id and for its tag; the second is a no-op).
      { on: 'kill', target: BOSS, conditions: [st(MQ12, '<', 30)], actions: [go(MQ12, 30)] },
      { on: 'stage', target: MQ13, conditions: [st(MQ13, '>=', 100), st(MQ12, '<', 100)], actions: [go(MQ12, 100)] },
    ],
  },

  // ─────────── MQ13 The Unwaking ───────────
  {
    id: MQ13, name: 'The Unwaking', category: 'main',
    stages: [
      {
        stage: 10,
        journal: 'The heart of the Sleeper lies bare: a heart the size of a chapel, hung on cords of red crystal, beating. It cannot see me. Everyone on Vhal has told me what to do with it, and none of them is here. (Go to the heart.)',
      },
      {
        stage: 100, finish: true,
        journal: 'I woke the Sleeper. The Pulse is gone, and the dreams with it, and the island breathes on its own now, slowly, like something stretching. Whatever it does when it is fully awake, it will do it without dreaming of us.',
      },
      {
        stage: 110, finish: true,
        journal: 'I sang the Sleeper back to sleep, deeper than the Choir has ever sung it. The Pulse is a whisper. The dream goes on, and the island with it, for as long as someone holds the long note.',
      },
      {
        stage: 120, finish: true,
        journal: 'I cut the heart of the Sleeper from its seam. The Pulse will never come again. The dream is going out of Vhal like warmth out of a body, and the Concordat is weighing what is left.',
      },
      {
        stage: 130, finish: true,
        journal: 'I lay down in the heart of the Sleeper and dreamed the island myself, so that the god could finally stop. I am asleep in the heart. I am also, somehow, writing this.',
      },
    ],
    hooks: [
      {
        on: 'activate', target: CORE, conditions: [st(MQ12, '<', 30), not(dead(BOSS))],
        actions: [msg('You reach for the heart, and the Sleeper\'s Dream stands up between you: everything it ever dreamed, standing up at once. It cannot see you. It does not need to. It knows exactly where the heart is.')],
      },
      { on: 'activate', target: CORE, conditions: [st(MQ12, '<', 30), dead(BOSS)], actions: [go(MQ12, 30)] },
      { on: 'activate', target: CORE, conditions: [st(MQ12, '>=', 30), st(MQ13, '=', 10)], actions: [THE_CHOICE] },
      // After the choice.
      { on: 'activate', target: CORE, conditions: [vr(END, '=', 1)], actions: [msg('The heart beats fast and light, like the heart of someone lying awake. It is not a door any more. It is only a heart.')] },
      { on: 'activate', target: CORE, conditions: [vr(END, '=', 2)], actions: [msg('The heart is banked to a low red glow. Somewhere in the dark, very faintly, someone is holding the long note.')] },
      { on: 'activate', target: CORE, conditions: [vr(END, '=', 3)], actions: [msg('Where the heart hung there is only the stump of its seam, scraped to the bone, and Warden chalk-marks numbering the cut ends of the cords.')] },
      { on: 'activate', target: CORE, conditions: [vr(END, '=', 4)], actions: [msg('You are lying here in the heart, asleep, smiling. You are also standing here, looking down at yourself. Neither of you minds.')] },
      { on: 'pulse', once: true, conditions: [vr(END, '=', 1)], actions: [msg('Dawn, and no Pulse. Instead the whole island stirs under your feet, slowly, like something stretching after a very long sleep.')] },
      { on: 'pulse', once: true, conditions: [vr(END, '=', 2)], actions: [msg('Dawn, and the Pulse is only a whisper under the ground, like someone turning over in a deep and contented sleep.')] },
      { on: 'pulse', once: true, conditions: [vr(END, '=', 3)], actions: [msg('Dawn, and the ground does not beat. It is very quiet. Somewhere a dog starts to howl at the ground, and stops, confused.')] },
      { on: 'pulse', once: true, conditions: [vr(END, '=', 4)], actions: [msg('Dawn, and the Pulse comes soft as a knock from someone who knows they are welcome. Somewhere inside it you can hear yourself breathing.')] },
    ],
  },
];
