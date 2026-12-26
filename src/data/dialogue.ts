/**
 * UNWAKING — dialogue: greetings and topics.
 *
 * The engine speaks the FIRST matching line, so every list is ordered specific → generic:
 *   quest-state lines → NPC-specific lines → faction / origin / guard lines → generic fallback.
 * A topic becomes known when its `name` appears (case-insensitive substring) in any dialogue text,
 * so lines deliberately name places, factions and people to spread knowledge as you talk.
 *
 * Bed rental vars follow the pattern rent_<interior cell id> (rent_int_gutted_gull, rent_int_hollow_rib_inn,
 * and the free beds rent_int_maren_hut, rent_int_fang_light).
 */
import type { Action, CompareOp, Condition, DialogueChoice, DialogueFilter, DialogueLine, TopicDef } from './types';

// ── quest ids ──
const MQ1 = 'mq01_washed_ashore';
const MQ2 = 'mq02_tithes_mark';
const MQ3 = 'mq03_dreamless';
const MQ4 = 'mq04_three_voices';
const NETS = 'sq_nets_drowned';
const FANG = 'sq_fang_light';
const DEBT = 'sq_smugglers_debt';
const HYMN = 'sq_lost_hymn';

// ── helpers ──
const st = (quest: string, op: CompareOp, value: number): Condition => ({ type: 'stage', quest, op, value });
const vr = (name: string, op: CompareOp, value: number): Condition => ({ type: 'var', name, op, value });
const has = (item: string, n = 1): Condition => ({ type: 'item', item, op: '>=', value: n });
const lacks = (item: string): Condition => ({ type: 'item', item, op: '<', value: 1 });
const member = (faction: string): Condition => ({ type: 'faction', faction, op: '>=', value: 0 });
const outsider = (faction: string): Condition => ({ type: 'faction', faction, op: '<', value: 0 });
const disp = (op: CompareOp, value: number): Condition => ({ type: 'disposition', op, value });
const gold = (op: CompareOp, value: number): Condition => ({ type: 'gold', op, value });
const chance = (c: number): Condition => ({ type: 'random', chance: c * 100 }); // c is a fraction (0.5 = 50%)
const origin = (o: string): Condition => ({ type: 'origin', origin: o });
const go = (quest: string, stage: number): Action => ({ type: 'stage', quest, stage });
const setVar = (name: string, value: number): Action => ({ type: 'setVar', name, value });
const N = (npc: string | string[]): DialogueFilter => ({ npc });
const GUARD: DialogueFilter = { guard: true };
const MINER: DialogueFilter = { calling: 'Miner' };

// ── shared text & choice builders ──
const REGISTER_ROUTE =
  'Ribhold is far north, inside the great ribcage; you\'ll see the arches from the hills like a fence round the sky. Follow the coast road east, then take the old road north around the Heartwound. Around, mind. Never through. Or, if you can scrape together thirty coin, Moth-Rider Iru keeps a roost on the east edge of Brinewick and will fly you there before your stomach notices. Show your writ to the Warden-Captain, Iselde Varr. Say good morning to Warden Dace on your way out of the village, so he knows you haven\'t run. And the wreck is still on the beach east of the dock, if you want to see what you lived through. I wouldn\'t. But I\'m not you.';

const ASHKA_REVEAL =
  'The sinking. Yes. Iselde Varr would like a Hollowkin to hang for it. She asked you for a name? Here is the truth instead, which is worth less to her and more to you. We were on the strand that night because the moths were screaming. We watched the lamps go out. We did not sink that ship. Now hold still. Closer. ...No. Nothing. Everyone on this island trails a dream behind them like a wet cloak: Iselde, the gulls, the crawlers in the surf. You trail nothing. You do not dream. The Sleeper cannot see you. You are Unwaking. Ask me what that means when you are ready to hear it.';

const WENNA_SAW =
  'I saw her come round the Fingers that night, lamps lit fore and aft. The Fang Light was dark; I\'d run out of glowcaps, and she couldn\'t see the rocks. That\'s mine to carry. But she never hit the rocks. She stopped out in the deep water and waited, like a ship told to wait. When the Pulse came her lamps went out one, two, three, like someone pinching candles. And there was a little boat rowing away from her. Rowing hard, east along the coast. I told Warden Dace. He wrote it down. He looked ill, writing it.';

const wardenOffer = (): DialogueChoice[] => [
  {
    text: 'I will wear the red.', conditions: [outsider('wardens')],
    actions: [{ type: 'joinFaction', faction: 'wardens' }, { type: 'giveItem', item: 'warden_tabard' }, go(MQ2, 100)],
    response: 'Then you are a Tithe-Hand of the Salt Wardens, which is a Tithe with a better coat. Put it on. Stand straighter. Report to me when you have something worth the ink.',
  },
  {
    text: 'I already wear it, Captain.', conditions: [member('wardens')], actions: [go(MQ2, 100)],
    response: 'So you do. Then consider this matter closed, and yourself useful.',
  },
  {
    text: 'Not yet.', conditions: [outsider('wardens')], actions: [go(MQ2, 100)],
    response: 'The offer stands. If you ever want to join the Wardens, ask me. I will pretend not to be pleased.',
  },
];

const refuseAll = (response: string): DialogueChoice => ({
  text: 'I will listen for no one. I walk alone. (Refuse all three)',
  actions: [go(MQ4, 50), go(MQ4, 100)],
  response,
});

const turnIn = (response: string, decline: string): DialogueChoice[] => [
  { text: 'Hand over the satchel.', actions: [go(DEBT, 110)], response },
  { text: 'No. Forget you saw it.', response: decline },
];

const rentBed = (cellVar: string, response: string, broke: string): DialogueChoice[] => [
  { text: 'Rent the bed. (10 gold)', conditions: [gold('>=', 10)], actions: [{ type: 'takeGold', amount: 10 }, setVar(cellVar, 1)], response },
  { text: 'I can\'t afford it.', conditions: [gold('<', 10)], response: broke },
  { text: 'Never mind.', response: 'Suit yourself.' },
];

// ───────────────────────────── GREETINGS ─────────────────────────────
export const GREETINGS: DialogueLine[] = [
  // ── Quest state (most specific first) ──
  {
    filter: N('maren'), conditions: [st(MQ1, '<', 20)],
    text: 'There you are. Breathing, blinking, all the important verbs. I pulled you out of the surf two mornings back, lashed to a hatch-cover with half the Grey Mercy\'s rigging round your neck. Nobody else came ashore, love. Nobody. That grey sackcloth means you\'re a Tithe, and Tithes have to register with the Salt Wardens up in Ribhold, or the Wardens hang them for runaways. Your writ was sewn in your collar; I dried it by the fire. Take it, and ten coins besides. Don\'t argue. I\'ve buried enough people to know what they cost. Ask me how to register and I\'ll tell you the road.',
    actions: [go(MQ1, 20)],
  },
  {
    filter: N('maren'), conditions: [st(MQ4, '>=', 100)],
    text: 'You\'re carrying something that hums. I can hear it from the door, and I\'m half deaf. Sit. Eat. Whatever they\'ve asked of you will keep for the length of a herring.',
  },
  {
    filter: N('maren'), conditions: [st(MQ1, '<', 100)],
    text: 'Still under my roof? Ribhold won\'t walk down the coast to meet you, love. The Wardens want you to register, and the Wardens are patient the way a noose is patient.',
  },
  {
    filter: N('iselde'), conditions: [st(MQ1, '<', 100)],
    text: 'Grey sackcloth, salt in the hair, and the stare of a gutted fish. Another one of the Tithes. If you\'ve come to register, say so. If you\'ve come to gawp, the cells are cooler and the company is quieter.',
  },
  {
    filter: N('iselde'), conditions: [st(MQ4, '=', 10)],
    text: 'Stop there. Ashka Nul\'s moths gossip, and so do my scouts. You walked out of the Ossuary with something in your coat that hums. The Tuning Bone. We should discuss whose ear it belongs to.',
  },
  {
    filter: N('iselde'), conditions: [st(MQ2, '=', 10)],
    text: 'Sporewell is west, in the Mycelweald, past the Heartwound\'s skirts. I asked you for a name. You are not holding one.',
  },
  {
    filter: N('iselde'), conditions: [st(MQ2, '>=', 20), st(MQ2, '<', 50)],
    text: 'Back from the mushrooms, and not even glowing. Report. What did the seer say about the sinking?',
  },
  {
    filter: N('ysolde'), conditions: [st(MQ4, '=', 10)],
    text: 'Hush. Hush, child. Can you hear it? No, not without the bone pressed to you. But I hear it in you, like a second pulse beneath the first. The Tuning Bone has found you. Come. We must talk about what you will listen for.',
  },
  {
    filter: N('ysolde'), conditions: [has('book_hymn_first_sleep'), st(HYMN, '<', 100)],
    text: 'You carry the lost hymn. I can tell by how quietly you walk. Bring it here. Bring it here.',
  },
  {
    filter: N('ashka'), conditions: [st(MQ4, '=', 10)],
    text: 'Ahh. There it is. The Tuning Bone, humming against your ribs like a moth in a jar. Sit. Three voices will ask you for the same thing. Mine is the oldest.',
  },
  {
    filter: N('ashka'), conditions: [st(MQ3, '>=', 10), st(MQ3, '<', 40)],
    text: 'The Ossuary is north-east of here, where the Weald meets the Ribspine: a door in the foot of a great vertebra. It has waited a thousand years. It will not wait politely for one more.',
  },
  {
    filter: N('ashka'), conditions: [st(MQ2, '=', 10)],
    text: 'You smell of Warden ink and seawater. Iselde Varr sent you to ask me about the sinking. Ask, then. I have been waiting for someone who does not drip dreams on my rugs.',
  },
  {
    filter: N('ashka'), conditions: [vr('mq02_named', '=', 1)],
    text: 'You gave Iselde Varr my name. The moths told me before you were halfway down the Ribspine. Sit anyway. I am curious what you will sell next.',
  },
  {
    filter: N('pell'), conditions: [st(DEBT, '=', 110)],
    text: 'Well. The Wardens\' new favourite. I mend nets. You can see yourself out through the hole you made in one.',
  },
  {
    filter: N('pell'), conditions: [st(DEBT, '=', 120)],
    text: 'Ah, my unlucky friend. Bad luck all round, that business with the satchel. Funny how bad luck smells of red salt.',
  },
  {
    filter: N('pell'), conditions: [st(DEBT, '=', 20), has('misc_dreamsalt_satchel')],
    text: 'Shut the door. That\'s oilcloth I\'d know in the dark. You\'ve brought back my stolen satchel. Haven\'t you?',
  },
  {
    filter: N('tobin'), conditions: [st(NETS, '=', 20)],
    text: 'Three shells cracked? Ha! Show me your hands. All the fingers still on? Better than I\'d have managed. Better than I\'ve ever managed.',
  },
  {
    filter: N('tobin'), conditions: [st(NETS, '=', 10)],
    text: 'I can still hear them out there. Clack, clack, clack. West of the dock. Three crawlers, I said, and three I meant.',
  },
  {
    filter: N('wenna'), conditions: [st(FANG, '>=', 10), st(FANG, '<', 100), has('ing_glowcap', 4)],
    text: 'That green light in your pack... glowcaps! Oh, she\'ll drink tonight. The lamp, I mean. I call the lamp she. Don\'t look at me like that.',
  },
  {
    filter: N('wenna'), conditions: [st(FANG, '>=', 100)],
    text: 'Look at her burn! The barge-folk can see the Fang Light all the way past the Fingers again. Come in, come in. Mind the steps; I\'ve not had time to sweep. I\'ve been watching ships.',
  },

  // ── Wanted by the law ──
  {
    filter: GUARD, conditions: [{ type: 'bounty', op: '>', value: 0 }],
    text: 'Stop right there, {player}. There\'s a price on your head and my purse is light. Pay up, or we do this the long way.',
  },

  // ── Low disposition ──
  { filter: GUARD, conditions: [disp('<', 30)], text: 'Move along, Tithe. I\'ve counted you once today. Don\'t make me count you again.' },
  { filter: N('orrin'), conditions: [disp('<', 30)], text: 'No. No no. The bones turned their backs when you came in. I am turning mine. Talk to the back of me.' },
  { conditions: [disp('<', 30)], text: 'You again. Say what you want, and then go and want it somewhere else.' },

  // ── Faction members (leaders first, then rank-and-file) ──
  { filter: N('iselde'), conditions: [member('wardens')], text: '{rank} {player}. The ledger does not balance itself. Report, or return to your post.' },
  { filter: N('ysolde'), conditions: [member('choir')], text: '{rank} {player}. Breathe with me a moment. In... and out. Good. Now, what do you need?' },
  { filter: N('ashka'), conditions: [member('hollowkin')], text: 'Kin. The moths still land on you and find nothing to drink. They have stopped minding. So have I.' },
  { filter: N('pell'), conditions: [member('quiet_hands')], text: 'Evening, {rank}. Quiet, now. Always quiet.' },
  { filter: { faction: 'wardens' }, conditions: [member('wardens')], text: 'Salt and order, {rank}. Keep your tabard clean and your ledger cleaner.' },
  { filter: { faction: 'choir' }, conditions: [member('choir')], text: 'Long breath to you, {rank}. Will you sing with us at dusk?' },
  { filter: { faction: 'hollowkin' }, conditions: [member('hollowkin')], text: 'Moth-friend. No, {rank}, sorry. You look different every time I see you. That\'s a compliment, here.' },
  { filter: N(['iru', 'sabe', 'tull', 'kiv', 'thessaly']), conditions: [origin('hollowkin')], text: 'Kin-face. Your eyes are open very wide. Do you ever close them?' },

  // ── Per-NPC flavour ──
  { filter: N('maren'), text: 'Sit, sit. The kettle\'s been waiting for someone to complain about it. Registered, are you? A number in a Warden book. Well. You\'re still a person in mine, and there\'s still a bed here if you need one.' },
  { filter: N('tobin'), text: 'Tobin Gull. Don\'t laugh at the name. My nets are full of holes, the holes are full of crawlers, and the crawlers are full of my fish.' },
  { filter: N('wenna'), text: 'Mind the steps, the tooth is slick. I\'m Wenna Lisk, keeper of the Fang Light. Speak up; the lamp hisses. She\'s starving. Glowcaps are what she eats, and I\'m down to the dregs.' },
  { filter: N('hesk'), text: 'Welcome to the Gutted Gull. Ale\'s brown, herring\'s grey, and a bed\'s ten coin. Pick a colour.' },
  { filter: N('pell'), conditions: [st(DEBT, '>=', 100)], text: 'Evening, friend. Nets are mended, boats are out, and nobody saw anything. My favourite kind of night.' },
  { filter: N('pell'), text: 'Pell Sorrowby, net-mender. Nets, I mend. Anything else you heard, you heard wrong. Unless it\'s about a stolen satchel. Then shut the door.' },
  { filter: N('callo'), text: 'Peace on your breath, friend. This is a wayshrine of the Choir. If you\'re hurt, I mend. If you\'re frightened, I sing. If you\'re both, I do both, slowly.' },
  { filter: N('dace'), conditions: [st(MQ1, '<', 100)], text: 'Warden Dace, Brinewick post. You\'re the Tithe from the wreck. You\'ll want to register up in Ribhold. Please do. I\'d hate to chase you; I\'m not built for it.' },
  { filter: N('dace'), text: 'Morning. Or afternoon. Brinewick\'s the kind of place where it\'s hard to tell and harder to care. Anything to report? Please say no.' },
  { filter: N('iru'), text: 'Hush is resting, so speak soft. She\'s the big one with the eye-spots. I\'m Iru, one of the moth-riders. I fly people where their feet won\'t take them, for a price their feet would understand.' },
  { filter: N('iselde'), text: 'Warden-Captain Iselde Varr. I am busy, which in Ribhold means I am counting. Be brief and be useful, in either order.' },
  { filter: N('ysolde'), text: 'The Chapel of the Long Breath is open to anyone who can be quiet. I am Ysolde, Cantor-Mother of the Choir. If you have strong legs and a stronger stomach, ask me about the lost hymn.' },
  { filter: N('merrick'), text: 'Welcome to Tallow\'s! If it\'s sharp, I made it. If it\'s blunt, someone else made it, or you\'ve been hitting rocks with it. Have you been hitting rocks with it?' },
  { filter: N('vesna'), text: 'Vesna Quill. Spells bought, spells sold, spells made to measure. Do not touch the shelves. Some of them bite, and none of them are insured.' },
  { filter: N('orrin'), conditions: [st(MQ4, '>=', 10)], text: 'Shh. Shh. The bone in your coat is singing to the bones in my bag, and they are jealous. Don\'t come closer. Do come closer.' },
  { filter: N('orrin'), text: 'Ah. Ah. There you are. The knucklebones said you\'d come by on a day like this, with your shadow on backwards. Look. It is. No, don\'t look.' },
  { filter: N('bertil'), text: 'Welcome, welcome, wipe your boots! The Hollow Rib Inn: clean sheets, hot stew, and no spores past the doormat. A bed is ten coin and worth twelve.' },
  { filter: N('sabe'), text: 'Ribhold roost. Moth\'s fed, saddle\'s dry, and I\'m bored. Most moth-riders are bored; the moths do all the work. Going somewhere, or just looking up?' },
  { filter: N('tull'), text: 'Ho! Mind the dust, it gets everywhere. In your teeth, in your boots, in your dreams. Tull: moth-rider, raconteur, liar. Mostly the first two.' },
  { filter: N('ashka'), conditions: [st(MQ2, '>=', 20)], text: 'Dreamless one. The moths keep landing on you and finding nothing to drink. They are very confused. So am I. Come in.' },
  { filter: N('ashka'), conditions: [origin('hollowkin')], text: 'Kin by face. But your head is as quiet as a stone at the bottom of a well. How strange. Come in. Mind the bones.' },
  { filter: N('ashka'), text: 'I am Ashka Nul. I see the dream the way you see weather. Come in. Mind the bones on the floor; they are listening.' },
  { filter: N('thessaly'), text: 'Oh! A visitor! Don\'t breathe on the left shelf, it\'s fermenting. Thessaly Moth, alchemist. What shall I boil for you?' },
  { filter: N('kiv'), text: 'You walk loud. In the Weald, loud is lunch. What do you want?' },
  { filter: N('gruss'), text: 'Foreman Gruss. If you\'re a Tithe-hand, you\'re late. If you\'re buying, you\'re welcome. If you\'re neither, the Pans are wide and you\'re standing in my light.' },

  // ── Guards & miners (place-specific, then origin-reactive quips, then generic) ──
  { filter: { guard: true, cell: 'int_warden_hall' }, text: 'Warden Hall. State your business with the Captain, or state it to the door on your way out.' },
  { filter: GUARD, conditions: [origin('hollowkin'), chance(0.5)], text: 'Pale one. Keep your dreams to yourself in Ribhold. We\'ve enough of our own.' },
  { filter: GUARD, conditions: [origin('aurelite'), chance(0.5)], text: 'Mainlander, eh? Don\'t get comfortable. Nobody on this rock is comfortable.' },
  { filter: GUARD, conditions: [origin('tidefolk'), chance(0.5)], text: 'Tidefolk. If you\'re thinking of swimming home, it\'s that way. Nobody\'s made it yet.' },
  { filter: MINER, conditions: [origin('saltborn'), chance(0.5)], text: 'Saltborn, are you? Then you were born tasting it. Welcome home. Sorry.' },
  { filter: GUARD, text: 'Salt and order, Tithe. Keep your weapon sheathed and your salt sealed.' },
  { filter: MINER, text: 'Don\'t stop me. The overseer counts the ones who stop. Talk while I dig, if you like.' },

  // ── Fallback ──
  { text: 'Yes? You\'ve the look of someone who washed up. Most of us did, one way or another.' },
];

// ───────────────────────────── TOPICS ─────────────────────────────
export const TOPICS: TopicDef[] = [
  // ════════════════ Starting topics ════════════════
  {
    id: 'rumors', name: 'latest rumors',
    lines: [
      { filter: N('orrin'), text: 'The gulls are flying backwards over Brinewick. No, they aren\'t. Yes, they will. A ship will come in that has already sunk. Someone in red will count the drowned twice and get a different number. The Unwaking walks up out of the sea with salt in its ears. That one\'s already happened. Hello.' },
      { filter: N('hesk'), conditions: [chance(0.5)], text: 'Tobin Gull swears the crawlers are coming up the beach in threes now, like they\'ve learned to count. Can\'t blame them. I learned to count here too. Mostly other people\'s debts.' },
      { filter: N('hesk'), text: 'Word is Pell Sorrowby\'s lost something heavy and red to the bandits out at Cracked Spire. He\'ll tell you he mends nets. He\'ll tell you very quietly.' },
      { filter: N('tobin'), text: 'Kelp came in red last week. Red kelp\'s a Pulse sign: means the old heart\'s beating hard. Or it means someone spilled their dreamsalt. Either way I\'m not eating it.' },
      { filter: N('wenna'), text: 'Ships won\'t come in at night any more, not since the Grey Mercy. The barge-folk say the Fang Light is cursed. It isn\'t. It\'s hungry.' },
      { filter: N('maren'), text: 'Old Sefton swears he saw his drowned brother walking the tideline at dawn, wet to the eyebrows, asking after his boots. I told him the Pulse does that. He said, aye, but the boots were his.' },
      { filter: N('dace'), text: 'Officially, there are no rumours in Brinewick. Unofficially, someone\'s moving dreamsalt off the beach at night, and whenever I say \'Quiet Hands\' everyone gets very interested in their shoes.' },
      { filter: N('callo'), text: 'The Cantor-Mother\'s lost hymn, the old one, the Hymn of the First Sleep, was buried with the first singers in the Ossuary. Some say the Choir\'s dusk song has been a little sour ever since. I say we sing louder.' },
      { filter: N('pell'), text: 'Rumour is a terrible word. I prefer \'information that hasn\'t been paid for yet.\' Here\'s a free sample: the Warden cutter out of Ribhold has been seen off the Fingers more often than any honest cutter needs to be.' },
      { filter: N('iru'), text: 'Hush won\'t fly over the Heartwound any more. She goes around. Moths know things. When a moth goes around, you go around.' },
      { filter: N('iselde'), text: 'I don\'t trade in rumours. I trade in reports. Here\'s one: Hollowkin were seen on the strand the night the Grey Mercy sank.' },
      { filter: N('ysolde'), text: 'They say the Sleeper turned over in the night. They always say that. This time I felt it in my teeth.' },
      { filter: N('merrick'), text: 'The bandits up at Cracked Spire are carrying salt-steel now. Not mine. Somebody\'s selling it to them out of the Saltworks, and somebody\'s pretending not to notice.' },
      { filter: N('vesna'), text: 'The Pulse came three heartbeats early last month. Three. Nobody else measured it, so nobody else is frightened. Lucky them.' },
      { filter: N('bertil'), text: 'A Warden courier came in white as a sheet, drank two spore wines and asked for a third with water. Muttered about a ledger that wouldn\'t balance. I said nothing. I am a professional.' },
      { filter: N('sabe'), text: 'Tull\'s telling people he flew over the Heart Gate and saw it breathing. Tull also says he wrestled a carrion kite and won. Tull says a lot of things.' },
      { filter: N('tull'), text: 'I flew over the Heart Gate last week and saw it breathe. In, out. True story. Mostly true. True in the dream, which is where it counts.' },
      { filter: N('ashka'), text: 'The moths have stopped landing on Warden tabards. Moths love salt. Something on those tabards is worse than salt.' },
      { filter: N('thessaly'), text: 'Somebody\'s been picking all the glowcaps along the Ossuary road. All of them! Even the babies! Monsters.' },
      { filter: N('kiv'), text: 'Stalkers came to the edge of Sporewell two nights ago. They don\'t do that. Something\'s pushing them out of the deep Weald.' },
      { filter: N('gruss'), text: 'Quotas went up again. Ribhold says the Concordat is hungry. The Concordat is always hungry. That\'s what a Concordat is: a mouth with paperwork.' },
      { filter: GUARD, text: 'Bandits out of Cracked Spire hit a salt cart last week. If you see a red sash north of the Saltworks, keep walking, or start running.' },
      { filter: MINER, text: 'Joss went to sleep in the bunkhouse and woke up at the edge of the Heartwound with his boots on the wrong feet. Second time this month. We\'ve started tying him to the bunk.' },
      { conditions: [chance(0.5)], text: 'They say the Pulse has been coming harder these last few mornings. Cups walking off shelves. Dogs howling at the ground.' },
      { text: 'Rumours? The Pulse came, the Pulse went, and we\'re all still here. Mostly.' },
    ],
  },
  {
    id: 'advice', name: 'little advice',
    lines: [
      { filter: N('maren'), text: 'Eat when there\'s food. Sleep under a roof. And if you hear singing out on the strand after dark, it isn\'t the Choir, and it isn\'t for you.' },
      { filter: N('tobin'), text: 'Crawlers go sideways. You go straight. The spear goes where the shell meets the leg. That\'s all fishing is, really: knowing where things come apart.' },
      { filter: N('wenna'), text: 'When the fog comes in off the Grey Sea, walk toward the Fang Light. If the Fang Light is dark, stand still and wait. Most people who drown here were walking.' },
      { filter: N('hesk'), text: 'Never pay a Hollowkin in advance, and never pay a Warden at all if you can help it. Oh, and the stew\'s better on Fourth-day. Don\'t ask why.' },
      { filter: N('pell'), text: 'Walk like you belong. Nobody stops someone who looks bored. And never run. Running is a confession with legs.' },
      { filter: N('callo'), text: 'Your mind wears thin out there, near the Heartwound most of all. Lucidity, we call it: how much of you is still you. Sleep in a real bed. Carry a Waking Draught. And if the trees start speaking, don\'t answer.' },
      { filter: N('dace'), text: 'Don\'t carry dreamsalt without a Warden seal. I don\'t want to arrest you. I\'d have to fill in a form, and the form has eleven parts.' },
      { filter: N('iru'), text: 'If you hire a moth, don\'t scream. They don\'t like screaming. They drop things they don\'t like.' },
      { filter: N('iselde'), text: 'Do what you\'re told, do it quickly, and keep receipts.' },
      { filter: N('ysolde'), text: 'Breathe slower than you think you need to. The Sleeper breathes once a day. Surely we can manage once a moment.' },
      { filter: N('merrick'), text: 'Iron is heavy and honest. Hide is light and lies to you about how safe you are. Pick your liar.' },
      { filter: N('vesna'), text: 'Any fool can buy a spell. Make your own: four effects, measured to the hair. Cheaper in the long run, and you\'ll never be caught casting someone else\'s mistakes.' },
      { filter: N('orrin'), text: 'Do not sleep in the Heartwound. Do not dream in the Ossuary. Do not count the ribs of Ribhold. You will get a different number every time, and it will upset you.' },
      { filter: N('bertil'), text: 'Wipe your boots after the Weald. The spores get into everything. I found a mushroom growing in a guest\'s ear once. He tipped well, but still.' },
      { filter: N('sabe'), text: 'Ribhold is a ribcage. Everything in it is held in. Grudges included. Don\'t start any.' },
      { filter: N('ashka'), text: 'When the bones on my floor turn to face you, leave. No, I am joking. Mostly.' },
      { filter: N('thessaly'), text: 'Lick everything you find! Not a lot. A lick. Then you\'ll know what it does. Probably. Then come and tell me, because I want to know too.' },
      { filter: N('kiv'), text: 'In the Weald, look up. Everything that wants to eat you is on a cap above you.' },
      { filter: N('tull'), text: 'Never ride a moth on a full stomach. Or an empty one. Half-full. Like a moon.' },
      { filter: N('gruss'), text: 'Dust wraiths shrug off fire. Don\'t throw fire at them. I\'ve watched idiots do it. They were idiots briefly.' },
      { filter: GUARD, text: 'Keep your hands where I can see them and your salt where I can count it.' },
      { filter: MINER, text: 'Tie a wet rag round your mouth when you dig. The red dust gets into your dreams.' },
      { text: 'Don\'t go into the Heartwound. That\'s the only advice everyone on Vhal agrees on.' },
    ],
  },
  {
    id: 'background', name: 'background',
    lines: [
      { filter: N('maren'), text: 'Born here, wed here, widowed here. My Coll went out after herring the morning of a hard Pulse, and the sea kept him. Since then I take back whatever it gives up. Mostly driftwood. Once a door. This time, you.' },
      { filter: N('tobin'), text: 'Gull\'s the family name. My da was a Gull, his da was a Gull. We fish, we lose nets, we complain. It\'s tradition. Gull by name, gull by luck.' },
      { filter: N('wenna'), text: 'I\'m Tidefolk, from the archipelago. I crewed salt barges till I came round the Fingers one night and saw the Fang Light burning. The old keeper died that winter. Someone had to feed the lamp. That was nine years and eleven thousand nights ago. I count.' },
      { filter: N('hesk'), text: 'Came here a Tithe, same as you. Twenty years of red dust. When they let me go I had a cough, a bad knee, and enough coin for a tavern nobody wanted. Named it the Gutted Gull. Felt honest.' },
      { filter: N('pell'), text: 'I mend nets. I\'ve mended nets for fourteen years. Some nets catch fish. Some catch other things. I\'m not particular about what\'s in the net, only that it doesn\'t tear.' },
      { filter: N('callo'), text: 'My mother was a Tithe who walked into the Heartwound in her sleep. They never found her. The Choir took me in and taught me to sing so loudly the dream couldn\'t hear itself think.' },
      { filter: N('dace'), text: 'Third son of a ledger-clerk in Aurel. The first son got the desk, the second got the debts, and I got a pike and a one-way berth to Vhal. Two years at the Brinewick post. Nothing has happened. I would like to keep it that way.' },
      { filter: N('iru'), text: 'My mother rode moths, and her father before her. We were born in the dream and never got all the way out. Up there, with Hush, is the nearest I come to awake.' },
      { filter: N('iselde'), text: 'I have served the Concordat for nineteen years, and commanded the Ribhold garrison for six. The salt has never once been late on my watch. That is my background, and it is also my character.' },
      { filter: N('ysolde'), text: 'I was born to Tithes in the Saltworks bunkhouse, and the first sound I remember is the dusk song drifting down from the Ribspine. I followed it north at nine years old and never went back. Sixty years of singing. My voice is thinner. The Sleeper is not.' },
      { filter: N('merrick'), text: 'Saltborn, forge-born. My mother hammered Warden chains. I hammer Warden swords. That\'s progress, in my family.' },
      { filter: N('vesna'), text: 'I was a licensing clerk in Aurel. I stamped permits for spellcraft. Then I read the spells I was stamping, and it turned out I was better at them than the people asking. The Concordat calls that \'unlicensed\'. I call it Vhal.' },
      { filter: N('orrin'), text: 'I read bones. Mostly my own. I broke my arm as a boy and it grew back wrong, and the wrong said: Orrin, there will be one who does not dream. I have waited forty years. My arm aches when you stand there.' },
      { filter: N('bertil'), text: 'Bertil Hask, late of Aurel, an innkeeper\'s son. I came out to run the Warden mess for one year. That was eleven years ago. Mother still writes, asking when I\'m coming home. The answer keeps being \'next ship\'.' },
      { filter: N('sabe'), text: 'I carried messages on foot across the Ribspine till my knees gave out. Then I found a moth with a torn wing and stitched it. Now she carries me, and my knees complain from a great height. Her name\'s Gristle. Don\'t laugh. She\'s sensitive.' },
      { filter: N('ashka'), text: 'I have dreamed since before I was born, and I will dream after I am dead. The Hollowkin call me Seer because I tell them where the dream is going. They do not always like the answer. Neither do I.' },
      { filter: N('thessaly'), text: 'I fell asleep in a glowcap patch when I was six and woke up knowing the names of all the spores. Well, I made the names up. But they answered to them.' },
      { filter: N('kiv'), text: 'Hunter. My kills feed Sporewell. That\'s all you need.' },
      { filter: N('tull'), text: 'Fifty-odd years on the island, forty of them on mothback. I\'ve been bitten, dropped, rained on, spored, and once married. Moths are easier.' },
      { filter: N('gruss'), text: 'Saltborn. Born in the Pans, raised in the Pans, I\'ll die in the Pans. Rose from Tithe-brat to foreman by shouting louder than the dust. The Wardens made me one of theirs because I make quota.' },
      { filter: GUARD, text: 'Signed up in Aurel for the pay. Nobody told me the pay comes in salt. Nobody told me the salt gives you dreams.' },
      { filter: MINER, text: 'Twenty years labour, Vhal. Same as you. I\'ve done six. They say the first two are the worst. They lie.' },
      { text: 'Not much to tell. I live on a dead god. Well, the Sleeper isn\'t dead. That\'s rather the problem. You get used to it.' },
    ],
  },

  // ════════════════ Main quest ════════════════
  {
    id: 'register', name: 'register',
    lines: [
      { filter: N('maren'), conditions: [st(MQ1, '>=', 100)], text: 'Registered and stamped. You\'re official now, love. Officially somebody\'s.' },
      { filter: N('maren'), text: REGISTER_ROUTE, actions: [go(MQ1, 20)] },
      { filter: N('iselde'), conditions: [st(MQ1, '>=', 100)], text: 'You are in the ledger, {player}. Don\'t make me find you in it twice.' },
      {
        filter: N('iselde'), conditions: [has('misc_tithe_writ')],
        text: 'Writ. ...Grey Mercy manifest. \'Twenty years labour, Vhal.\' According to my ledger you drowned. I\'ll amend it; I dislike being wrong on paper. There. Registered. Now, since the sea saw fit to return you, be useful. Hollowkin were seen on the strand the night the Grey Mercy sank, and ships do not simply fall apart. Go west to Sporewell, in the Mycelweald, and question Seer Ashka Nul about the sinking. I don\'t want a story. Bring me a name.',
        actions: [{ type: 'takeItem', item: 'misc_tithe_writ' }, go(MQ1, 100), go(MQ2, 10)],
      },
      {
        filter: N('iselde'),
        text: 'No writ? Then you are whatever I write down. ...{player}. Tithe. Drowned, and inconveniently undrowned. Registered. Now be useful. Hollowkin were seen on the strand the night the Grey Mercy sank, and ships do not simply fall apart. Go west to Sporewell, in the Mycelweald, and question Seer Ashka Nul about the sinking. Bring me a name.',
        actions: [go(MQ1, 100), go(MQ2, 10)],
      },
      { filter: N('dace'), conditions: [st(MQ1, '>=', 100)], text: 'You registered? Good. That\'s one form I don\'t have to fill in. I\'ll treasure the feeling.' },
      { filter: N('dace'), text: 'Ribhold. The Warden Hall, west side of the city; Warden-Captain Iselde Varr. Bring your writ. Coast road east, then the old road north round the Heartwound. Or the moth, if you\'ve the coin and no dignity.' },
      { filter: GUARD, text: 'Warden Hall, west side of the city, under the first arches. The Captain registers Tithes herself. She likes to see their faces. Remembers them, too.' },
      { text: 'Tithes register with the Salt Wardens in Ribhold. Everybody knows that. Except you, apparently.' },
    ],
  },
  {
    id: 'grey_mercy', name: 'Grey Mercy',
    lines: [
      { filter: N('ashka'), conditions: [st(MQ2, '=', 10)], text: ASHKA_REVEAL, actions: [go(MQ2, 20)] },
      {
        filter: N('iselde'), conditions: [vr('mq_found_log', '=', 1), vr('mq_log_fate', '=', 0), has('book_grey_mercy_log')],
        text: '...Where did you get that? That logbook is Concordat property. Water-damaged, unreliable, and Concordat property. Give it to me. Now, please.',
        choices: [
          {
            text: 'Hand her the logbook.',
            actions: [{ type: 'takeItem', item: 'book_grey_mercy_log' }, setVar('mq_log_fate', 1), { type: 'disposition', amount: 10 }],
            response: 'Thank you. Drowned men\'s scribbles upset people. Unnecessarily. I\'ll see it filed somewhere dry.',
          },
          {
            text: 'Say you lost it in the surf.',
            actions: [setVar('mq_log_fate', 2), { type: 'disposition', amount: -10 }],
            response: 'Did you. Did you indeed. The surf is very careless with Concordat property. Be less like the surf, {player}.',
          },
        ],
      },
      { filter: N('iselde'), conditions: [vr('mq_found_log', '=', 1)], text: 'You\'ve been reading on that beach. I can see it on your face. Whatever the sea wrote down, the Pulse has already corrected. Forget it.' },
      { filter: N('iselde'), text: 'A prison transport. Two hundred and twelve Tithes, a crew of thirty, three passengers. Lost to the Pulse off the Fingers. Tragic. Logged. Closed. Mostly closed.' },
      { filter: N('wenna'), text: WENNA_SAW },
      { filter: N('dace'), text: 'I was ordered to log her \'lost to the Pulse, no survivors.\' The order came by moth from Ribhold at dawn. The same dawn. Fast moth. Then you walked up the beach, and I haven\'t decided what to write about that.' },
      { filter: N('maren'), text: 'I watched her lights go under from my own doorstep. Next morning the sea gave me you, and gave the beach east of the dock a wreck. Go and look, if you\'ve the stomach. The sea always leaves something behind. Usually the wrong thing.' },
      { filter: N('pell'), text: 'Prison hulk. Funny thing, though: a Warden cutter came round the Fingers that same night with every lamp doused. Ships that want to be seen keep their lights lit. Ships that don\'t... well. I\'d know.' },
      { filter: N('orrin'), text: 'Two hundred and twelve went down and two hundred and twelve were written. But one came up. The ledger is wrong. Ledgers hate being wrong. Ledgers have long memories and short tempers.' },
      { filter: N('hesk'), text: 'Her crew drank here on her last outbound run. Good tippers. Quiet. One of them asked me if I\'d ever seen a ship sink on a calm sea. Funny thing to ask a publican.' },
      { text: 'The prison ship that broke up off the strand in the Pulse. Everyone drowned. Everyone except, I hear, one.' },
    ],
  },
  {
    id: 'the_sinking', name: 'the sinking',
    lines: [
      { filter: N('ashka'), conditions: [st(MQ2, '=', 10)], text: ASHKA_REVEAL, actions: [go(MQ2, 20)] },
      { filter: N('ashka'), conditions: [st(MQ2, '>=', 20)], text: 'I told you: the Hollowkin did not sink that ship. Look for whoever wanted it sunk. It is always the people who count things who lose count so conveniently.' },
      { filter: N('ashka'), text: 'The moths screamed that night. We went down to the strand to watch. That is all I tell to someone who has not been sent.' },
      { filter: N('iselde'), conditions: [st(MQ2, '=', 10)], text: 'Sporewell, in the Mycelweald, west past the Heartwound. Seer Ashka Nul. Ask her who was on my strand the night the Grey Mercy went down. Bring me a name.' },
      {
        filter: N('iselde'), conditions: [st(MQ2, '>=', 20), st(MQ2, '<', 50)],
        text: 'Well? Moths gossip, and so do my scouts, so I know the seer had a great deal to say to you. \'Doesn\'t dream,\' was it? \'Unwaking\'? Everyone on this island dreams, Tithe. It\'s practically a tax. Spare me the poetry. I asked you for a name.',
        choices: [
          {
            text: 'The truth: the Hollowkin did not sink her.',
            actions: [go(MQ2, 50), { type: 'ledger', text: 'Sent to fetch a scapegoat, you came back carrying the truth instead.', weight: 1 }],
            response: '...Did not. Hm. Then the sea did it, and the Pulse helped, and the matter is closed. Still. You went, you asked, and you came back, which is three things more than most Tithes manage. The Salt Wardens could use someone with legs. Will you join the Wardens?',
            choices: wardenOffer(),
          },
          {
            text: 'Give her a name anyway: \'Ashka Nul.\'',
            actions: [
              go(MQ2, 50), setVar('mq02_named', 1), { type: 'disposition', amount: -30, npc: 'ashka' },
              { type: 'ledger', text: 'Asked for a name, you handed a hangman one you had no right to give.', weight: -2 },
            ],
            response: 'Ashka Nul. Convenient. Too convenient for a court, but convenient enough for a report, and reports are what I eat. Good. You understand how things work here. The Salt Wardens could use someone who understands. Will you join the Wardens?',
            choices: wardenOffer(),
          },
        ],
      },
      {
        filter: N('iselde'), conditions: [st(MQ2, '>=', 50), st(MQ2, '<', 100)],
        text: 'My offer stands, unlike most of my offers. Will you join the Wardens, or go on being a number?',
        choices: wardenOffer(),
      },
      { filter: N('iselde'), conditions: [st(MQ2, '>=', 100)], text: 'The Grey Mercy was lost to the Pulse. That is what the ledger says, and the ledger is closed. Leave it closed.' },
      { filter: N('wenna'), text: WENNA_SAW },
      { filter: N('dace'), text: 'Ships don\'t break up on a calm sea, Pulse or no Pulse. I\'ve said that to exactly one person, and now it\'s two. Let\'s keep it at two.' },
      { filter: N('orrin'), text: 'It didn\'t sink. It was put down, the way you put down a lame dog. Gently. With a ledger.' },
      { text: 'The Grey Mercy? The Pulse took her. That\'s what the Wardens say, and the Wardens write it down, so it must be true.' },
    ],
  },
  {
    id: 'unwaking', name: 'Unwaking',
    lines: [
      {
        filter: N('ashka'), conditions: [st(MQ3, '=', 0), st(MQ2, '>=', 20)],
        text: 'The Sleeper\'s eye is the dream. It sees everyone on Vhal, because everyone on Vhal dreams. Except you. You pass through its sight like a draught through a keyhole. That is useful, Unwaking. There is a bone in the Ossuary of the First Rib, north-east of here where the Weald meets the Ribspine: a door in the foot of a giant vertebra. The first singers cut it from the Sleeper\'s own ear. The Tuning Bone. Pressed to a dreaming head, it only sings the dream back. Pressed to yours, it will hear the heart. Bring it out of the dark for me.',
        choices: [
          {
            text: 'I\'ll fetch the Tuning Bone.', conditions: [lacks('key_ossuary'), lacks('misc_tuning_bone')],
            actions: [{ type: 'giveItem', item: 'key_ossuary' }, go(MQ3, 10)],
            response: 'Take this key. It is older than Ribhold, and it does not like being carried, so hold it tightly. Something guards the deep room. It was made to stop dreamers. It was not made for you.',
          },
          {
            text: 'I\'ll fetch it. I already carry the Ossuary key.', conditions: [has('key_ossuary'), lacks('misc_tuning_bone')],
            actions: [go(MQ3, 10)],
            response: 'Ysolde gave you one of hers? Of course she did. The Choir hands out keys to tombs like sweets. Go. Something guards the deep room. It was made to stop dreamers. It was not made for you.',
          },
          {
            text: 'You mean this? (Show her the Tuning Bone)', conditions: [has('misc_tuning_bone')],
            actions: [go(MQ3, 10), go(MQ3, 40)],
            response: '...You already have it. You walked into the Ossuary on someone else\'s errand and walked out with the Sleeper\'s ear in your pocket, and never once heard it whisper. Oh, Unwaking. Now the real asking begins.',
          },
          { text: 'Not now.', response: 'The bone has waited a thousand years. It can wait for you to stop being frightened. Not much longer than that.' },
        ],
      },
      { filter: N('ashka'), conditions: [st(MQ3, '>=', 10)], text: 'Unwaking. Not asleep, not awake: outside. The Sleeper dreams the island and the island dreams back, and you are a hole in both dreams exactly the shape of a person. It cannot see you, so it cannot stop you. Remember that, when the others start asking.' },
      { filter: N('ashka'), text: 'Where did you learn that word? Orrin, in Ribhold, rattling his bag? He is not wrong. He is never wrong, only early. Come back when you have a reason to sit in my tent.' },
      { filter: N('orrin'), text: 'Unwaking. The bones have a word for you and it isn\'t that, but that is the nearest one you can say aloud without bleeding from the gums.' },
      { filter: N('ysolde'), text: 'Ashka Nul calls you Unwaking. A pretty word for a terrible thing. If the Sleeper cannot see you, it cannot dream you gently. Nothing holds you up, child. Be careful where you stand.' },
      { filter: N('iselde'), text: 'Moth-witch poetry. Everybody dreams. Some people simply don\'t remember, and some people make a religion of it.' },
      { filter: N('callo'), text: 'Someone who doesn\'t dream? I\'d pray for you, friend, but I\'m not sure the prayer would know where to find you. I\'ll pray loudly.' },
      { filter: N('vesna'), text: 'Fascinating, if true. Absurd, if not. Would you let me measure your skull? No? Your loss. Science\'s loss. Mostly mine.' },
      { filter: { faction: 'hollowkin' }, text: 'Unwaking? Don\'t say that word near the moths. They go quiet. Moths are never quiet.' },
      { text: 'Unwaking? Never heard it. Sounds like a hangover.' },
    ],
  },
  {
    id: 'tuning_bone', name: 'Tuning Bone',
    lines: [
      // MQ04: the three voices
      {
        filter: N('ashka'), conditions: [st(MQ4, '=', 10)],
        text: 'Press it to your ear. There: the heartbeat. Slow, enormous, patient. And it will not leave your hand, will it? Set it down and it is back in your coat. The bone has chosen an ear, and the ear is yours. So I do not ask for the bone. I ask for your ear. Listen for us, Unwaking. Follow the heartbeat to the valves that seal the Heart Gate, and open them. Let the Sleeper wake, and let its dreams, all of us pale fools, finally be free.',
        choices: [
          {
            text: 'I will listen for the Hollowkin.', actions: [go(MQ4, 20), go(MQ4, 100)],
            response: 'Then you are kin, whatever your face says. Take this: the Amulet of the Lidless. It sees in the dark the way you do, without ever blinking. Go gently. Listen hard. When the heart calls, answer it for all of us.',
          },
          refuseAll('Alone. Nobody on Vhal is alone; the dream holds us all hand in hand. But perhaps you are the first. Go, then. The heart will still be beating when you change your mind.'),
          { text: 'I need to think.', response: 'Think, then. For people like you, thinking is the nearest thing to dreaming.' },
        ],
      },
      {
        filter: N('iselde'), conditions: [st(MQ4, '=', 10)],
        text: 'I\'ve read the Choir\'s parchments about that bone. Hysterics, mostly. Here is what isn\'t hysterics: under the Heartwound lies a dreamsalt seam a hundred times richer than the Pans, and in two hundred years nobody has found the way in. You can hear it. Listen for the Concordat. Lead my sappers to the valves of the Heart Gate, and the Salt Wardens will harvest the heart. You will be paid like a captain, not a Tithe.',
        choices: [
          {
            text: 'I will listen for the Salt Wardens.', actions: [go(MQ4, 30), go(MQ4, 100)],
            response: 'Good. Sensible. Take this blade; it was mine before I earned a better one. And two hundred in coin. Don\'t spend it in Brinewick. Pell Sorrowby will find some way to have it off you by morning.',
          },
          refuseAll('Then walk carefully. Lone Tithes have a way of being written off. I would know. I do the writing.'),
          { text: 'Not yet.', response: 'Don\'t take long. Offers in Ribhold spoil faster than fish.' },
        ],
      },
      {
        filter: N('ysolde'), conditions: [st(MQ4, '=', 10)],
        text: 'The first singers cut that bone from the Sleeper\'s own ear, long ago, so they could hear when it stirred and sing it back down. It will not leave you now; a bone that has found an ear does not let go. So sing with us, child. Listen for the Choir. When the heart beats too hard, tell us where, and we will sing the Sleeper back into its long breath. Forever, if we must. And we must.',
        choices: [
          {
            text: 'I will listen for the Choir.', actions: [go(MQ4, 40), go(MQ4, 100)],
            response: 'Then you are one breath among many. Take my old staff; it remembers every dusk it ever stood through. And take this blessing, for the nights your mind frays. It will fray. Breathe slow, child. Slower than that.',
          },
          refuseAll('You choose no song. Then I will sing for you anyway, at dusk, with all the others who walked away. It is a long list. It is a long song.'),
          { text: 'Not yet.', response: 'Take your time. Not too much. Time is the one thing the Sleeper has more of than we do.' },
        ],
      },
      // After the choice
      { filter: N('ashka'), conditions: [st(MQ4, '>=', 100), vr('mq_allegiance', '=', 1)], text: 'Listen, kin. Can you hear it? Louder every dawn. It knows someone is listening now. It is trying to remember how to open its eyes.' },
      { filter: N('ashka'), conditions: [st(MQ4, '>=', 100)], text: 'You chose another ear, or none. The bone does not care. The heart does not care. I care, a little. That will pass.' },
      { filter: N('iselde'), conditions: [st(MQ4, '>=', 100), vr('mq_allegiance', '=', 2)], text: 'Keep it close and keep it quiet. When the sappers are ready, you will hear from me. Until then, you hear nothing. Understood?' },
      { filter: N('iselde'), conditions: [st(MQ4, '>=', 100)], text: 'You had a captain\'s offer and chose otherwise. Noted. In ink.' },
      { filter: N('ysolde'), conditions: [st(MQ4, '>=', 100), vr('mq_allegiance', '=', 3)], text: 'Breathe with it. In, with the heart. Out, with the song. Slower. Slower. Good. That is how we keep a world.' },
      { filter: N('ysolde'), conditions: [st(MQ4, '>=', 100)], text: 'You chose, and not us. I will still sing you to sleep at dusk, child. I sing for everyone. Even the ones who cannot hear it.' },
      // Before MQ04
      { filter: N('ashka'), conditions: [st(MQ3, '>=', 10)], text: 'In the deepest room of the Ossuary, guarded by something stitched from rib and prayer. Bring it out into the light, and let no one else hold it. Not that they could.' },
      { filter: N('ysolde'), text: 'A Choir relic, cut from the Sleeper\'s ear by the first singers and buried with them in the Ossuary. If it were ever brought out by the wrong ear... no. Let\'s not sing that verse.' },
      { filter: N('iselde'), text: 'A Choir relic. Superstition with a price tag. If it exists, I would like to know what it weighs.' },
      { filter: N('orrin'), text: 'It hums in blood. Put it to your ear and count. When the count changes, walk toward it. When it stops, run.' },
      { filter: N('callo'), text: 'The Tuning Bone? A Choir relic, lost with the first singers in the Ossuary. If you\'ve seen it, the Cantor-Mother will want to know. Gently, though. She has a weak heart and a strong grip.' },
      { text: 'A bone that tunes? Sounds like the Choir. Ask the Choir. They love a relic.' },
    ],
  },
  {
    id: 'ossuary', name: 'Ossuary',
    lines: [
      { filter: N('ashka'), text: 'The Ossuary of the First Rib. North-east of Sporewell, where the Weald meets the Ribspine and the bones come up through the moss like teeth. A door in the foot of a giant vertebra. The Choir buried their first singers there, and their secrets with them.' },
      { filter: N('ysolde'), text: 'The Ossuary of the First Rib, where the first singers were laid to rest inside the Sleeper\'s own bone. It lies north-east of Sporewell, where the Weald meets the Ribspine: a door in the foot of a great vertebra. Something guards it now. Something always guards what we bury.' },
      { filter: N('kiv'), text: 'Bone door, north-east of here. Ticks on the approach. Don\'t go in. Things in there don\'t eat. They collect.' },
      { filter: N('callo'), text: 'The first Choir singers are buried there, in the Sleeper\'s own bone. The Cantor-Mother says they\'re still humming. I\'ve never been brave enough to listen.' },
      { filter: N('orrin'), text: 'Nine rooms. Eleven sleepers. One warden of stitched rib. The thing you want is in the last room, and it wants you more than you want it.' },
      { text: 'The Ossuary of the First Rib? An old crypt in a vertebra where the Weald meets the Ribspine. Locked, thank the Sleeper.' },
    ],
  },
  {
    id: 'heart_gate', name: 'Heart Gate',
    lines: [
      { filter: N('ashka'), text: 'A door of bone over the heart, sealed with three valves. The Choir\'s first singers closed them and sang over the seams. When the valves open, the Sleeper wakes. We will open them. Someone will.' },
      { filter: N('iselde'), text: 'Sealed. For now. My sappers have tried powder, picks and prayer. It does not open for any of them. It will open for something.' },
      { filter: N('orrin'), text: 'Three valves. Three voices. One ear. Count with me. No. Count without me. I won\'t be there.' },
      { text: 'There\'s a gate down in the Heartwound, made of bone, sealed tight. Good. Let it stay that way.' },
    ],
  },

  // ════════════════ Side quests ════════════════
  {
    id: 'crawlers', name: 'crawlers',
    lines: [
      { filter: N('tobin'), conditions: [st(NETS, '>=', 100)], text: 'Nets have stayed whole three days running. I\'ve had to find new things to complain about. It\'s been hard on me.' },
      {
        filter: N('tobin'), conditions: [st(NETS, '=', 20)],
        text: 'All three dead? Ha! Here: twenty-five coin and three of my best herring, smoked over my own fire. Don\'t tell Hesk I gave fish away. He\'ll want to charge me for it.',
        actions: [go(NETS, 100)],
      },
      { filter: N('tobin'), conditions: [st(NETS, '=', 10)], text: 'Three of them, west of the dock where the kelp piles up. The spear goes where the shell meets the leg. Clack, clack. You\'ll hear them before you see them.' },
      {
        filter: N('tobin'),
        text: 'Salt crawlers. Big as dogs, nesting on the strand west of the dock. They cut my nets to get at the fish, then they eat the fish, then they come for my fingers. I\'d sort them myself, but I\'ve grown fond of my fingers. Kill three of them and I\'ll pay what I can.',
        choices: [
          { text: 'I\'ll deal with them.', actions: [go(NETS, 10)], response: 'West of the dock, where the kelp piles up. Hit them where the shell meets the leg. And if one gets your boot, don\'t pull. Twist.' },
          { text: 'Not my problem.', response: 'No. It\'s mine. Story of my life, that is.' },
        ],
      },
      { filter: N('gruss'), text: 'Crawlers on the Pans grow bigger than the ones on the strand. It\'s the salt. Or it\'s the Tithes we lose out there. Either way, don\'t feed them.' },
      { text: 'Salt crawlers? Shore scavengers with salt-crusted shells. They pinch hard and sideways, like a tax collector.' },
    ],
  },
  {
    id: 'glowcaps', name: 'glowcaps',
    lines: [
      { filter: N('wenna'), conditions: [st(FANG, '>=', 100)], text: 'She\'s drinking well. Look at her burn. I counted four ships past the Fingers last night. Four. I\'d forgotten I could count that high without crying.' },
      {
        filter: N('wenna'), conditions: [st(FANG, '>=', 10), has('ing_glowcap', 4)],
        text: 'Four glowcaps, and still glowing. Let me see them. Oh, they\'re fat ones.',
        choices: [
          {
            text: 'Hand over four glowcaps.', actions: [go(FANG, 100)],
            response: 'Into the oil they go. Listen to her hiss. There: two Waking Draughts, the barge-folk swear by them, and thirty coin. The lamp thanks you. I thank you. That\'s two thanks. You\'re doing well.',
          },
          { text: 'Not yet.', response: 'Don\'t let them dry out. A dry glowcap burns like an excuse: briefly and badly.' },
        ],
      },
      { filter: N('wenna'), conditions: [st(FANG, '>=', 10)], text: 'Four glowcaps. They grow in the Mycelweald, out west, at the feet of the big caps, and they glow at dusk so you can\'t miss them. Thessaly Moth in Sporewell sells them, if you\'d rather pay than pick.' },
      {
        filter: N('wenna'),
        text: 'She burns glowcap oil, the lamp, and I\'m down to the dregs. That\'s why the Fang Light was dark the night the Grey Mercy came round the Fingers. I can\'t leave her to fetch more; if she gutters, ships die. Will you bring me four glowcaps from the Mycelweald?',
        choices: [
          {
            text: 'I\'ll bring you four glowcaps.', actions: [go(FANG, 10)],
            response: 'Four. West, in the Mycelweald, at the feet of the big caps. Or Thessaly Moth in Sporewell sells them. Bring them before the oil\'s gone. She doesn\'t like the dark. Neither do I.',
          },
          {
            text: 'I already have four glowcaps with me.', conditions: [has('ing_glowcap', 4)], actions: [go(FANG, 10), go(FANG, 100)],
            response: 'You... already? You carry glowcaps about like other people carry coins? Oh, I like you. Into the oil they go. There: two Waking Draughts and thirty coin. Listen to her hiss. That\'s her saying thank you.',
          },
          { text: 'I can\'t right now.', response: 'No. Nobody can, right now. That\'s how lamps go out.' },
        ],
      },
      { filter: N('thessaly'), text: 'Glowcaps! Little green lanterns. They grow at the feet of the big caps all over the Weald, and I sell them too. Lamp-keepers burn the oil. I eat them on toast. Don\'t tell anyone.' },
      { text: 'Glowing mushrooms from the Weald. Lamp-keepers burn the oil.' },
    ],
  },
  {
    id: 'stolen_satchel', name: 'stolen satchel',
    lines: [
      { filter: N('pell'), conditions: [st(DEBT, '=', 110)], text: 'The Wardens burned my fish in Ribhold square. Somebody got fifty coins for it. I hope it keeps them warm. It won\'t.' },
      { filter: N('pell'), conditions: [st(DEBT, '=', 120)], text: 'Gone, you said. Funny. A fence in Ribhold is moving red salt in five-crystal lots. Small island. Very small.' },
      { filter: N('pell'), conditions: [st(DEBT, '>=', 100)], text: 'Seal unbroken, fish delivered, everyone happy. Business is good. Business is quiet. That\'s the same thing.' },
      {
        filter: N('pell'), conditions: [st(DEBT, '=', 20), has('misc_dreamsalt_satchel')],
        text: 'That\'s it. That\'s my satchel, stitch-mark and all. Hand it over and we\'re friends. Friends are worth more than salt. Usually.',
        choices: [
          {
            text: 'Here. Seal unbroken, as promised.', actions: [go(DEBT, 100)],
            response: 'Unopened. You\'re a rare thing: a Tithe with manners. A hundred, as agreed. And if you ever want steady work, you could join the Quiet Hands. Ask me. Quietly.',
          },
          {
            text: 'Lie: the bandits had already sold it.', actions: [go(DEBT, 120)],
            response: 'Sold. Of course it was. Bad luck all round. ...Thank you for looking, friend. I mean that. Mostly.',
          },
          { text: 'Not yet.', response: 'Not yet. \'Not yet\' is what bandits say. You\'re not a bandit. Are you?' },
        ],
      },
      { filter: N('pell'), conditions: [st(DEBT, '>=', 10)], text: 'Cracked Spire Camp, north-east on the Redsalt Pans, north of the Saltworks. The strongbox is locked and the leader wears the key. The satchel stays shut. I\'ll know.' },
      {
        filter: N('pell'),
        text: 'Close the door. One of my runners was carrying a satchel, oilcloth, stitched with a little hand, full of, let\'s say, red fish. Bandits from Cracked Spire Camp jumped him on the Pans. He\'s alive. He\'s also unemployed. The satchel is in their strongbox, out north-east, north of the Saltworks, and the leader wears the key. Bring it back unopened and I\'ll pay a hundred.',
        choices: [
          { text: 'I\'ll get your satchel back.', actions: [go(DEBT, 10)], response: 'Lovely. Don\'t get caught. If you get caught, we\'ve never met. We haven\'t, really. I\'ve never met anybody.' },
          { text: 'Find someone else.', response: 'Then you never heard any of this. Easy, isn\'t it? I hear it gets easier.' },
        ],
      },
      {
        filter: N('dace'), conditions: [st(DEBT, '=', 20), has('misc_dreamsalt_satchel')],
        text: 'That oilcloth... that\'s contraband, isn\'t it? Don\'t answer. Actually, do. Are you handing it in?',
        choices: turnIn(
          'Fifty coin, finder\'s fee. I\'ll log it as \'recovered from bandits\', which is even true. Pell will know it was you. Pell knows everything. Watch your back on the beach at night.',
          'Then I didn\'t see it. I\'m very good at not seeing things. It\'s most of the job.',
        ),
      },
      {
        filter: N('iselde'), conditions: [st(DEBT, '=', 20), has('misc_dreamsalt_satchel')],
        text: 'Quiet Hands stitching, and enough red salt to buy a small chapel. You\'re carrying it into my hall. Either you are very stupid or you are handing it in.',
        choices: turnIn(
          'Fifty for the recovery. The salt goes to the Concordat, the smuggler goes on my list, and you go on being useful.',
          'Then I will assume you are delivering it somewhere legal. Don\'t make me assume twice.',
        ),
      },
      {
        filter: N('gruss'), conditions: [st(DEBT, '=', 20), has('misc_dreamsalt_satchel')],
        text: 'That\'s red salt that didn\'t come out of my rigs. Hand it over and I\'ll see it gets \'found\'.',
        choices: turnIn(
          'Fifty coin for your honesty. Don\'t let it become a habit. It\'s bad for business.',
          'Then get it out of my camp before a Warden smells it on you.',
        ),
      },
      { filter: N('dace'), text: 'A satchel? Of what? No, don\'t tell me. I\'d have to write it down, and I\'m out of ink. I\'m always out of ink, when it\'s convenient.' },
      { filter: N('gruss'), text: 'The bandits at Cracked Spire took my carts too. Whatever they\'ve got of yours, kill them all and take it back. I won\'t ask what it is.' },
      { filter: N('hesk'), text: 'Pell\'s been short-tempered since some bandits on the Pans took his... nets. Very valuable nets. Red ones.' },
    ],
  },
  {
    id: 'lost_hymn', name: 'lost hymn',
    lines: [
      { filter: N('ysolde'), conditions: [st(HYMN, '>=', 100)], text: 'The dusk song is sweet again. Can you hear it? No. But you can see it in the singers\' faces. They sleep better. So does the Sleeper.' },
      {
        filter: N('ysolde'), conditions: [has('book_hymn_first_sleep')],
        text: 'The Hymn of the First Sleep. The first singers wrote it on vellum scraped from the Sleeper\'s own skin. Give it here, child. Gently.',
        choices: [
          {
            text: 'Give her the hymn.', actions: [go(HYMN, 100)],
            response: '...Oh. Oh, listen to it. Even unsung it hums. Welcome to the Choir of the Long Breath, {player}. You are a Listener now, the first of our ranks and the most important. Take the Choir Blessing for the nights your mind frays, and fifty coin for the road. Come and sing at dusk. Or just come and breathe.',
          },
          { text: 'Not yet.', response: 'Not yet. Everything in the Choir is \'not yet\'. We are very good at waiting. Do not make me prove it.' },
        ],
      },
      {
        filter: N('ysolde'), conditions: [st(HYMN, '>=', 10)],
        text: 'The Ossuary of the First Rib lies north-east of Sporewell, where the Weald meets the Ribspine. The hymn lies with the first singers in the deepest room. Whatever guards them will not want to let it go.',
        choices: [
          {
            text: 'I\'ve lost the Ossuary key.', conditions: [lacks('key_ossuary')], actions: [{ type: 'giveItem', item: 'key_ossuary' }],
            response: 'Then take another. I keep three. Singers lose everything but their voices.',
          },
        ],
      },
      {
        filter: N('ysolde'),
        text: 'When the first singers were laid in the Ossuary of the First Rib, the Hymn of the First Sleep was laid with them. We meant it to sing them safely down. Instead the Ossuary woke, and now something guards them. Without the hymn our dusk song is a copy of a copy of a copy. Bring it back to me, and there will be a place for you in the Choir.',
        choices: [
          {
            text: 'I\'ll bring back the hymn.', conditions: [lacks('key_ossuary')],
            actions: [{ type: 'giveItem', item: 'key_ossuary' }, go(HYMN, 10)],
            response: 'Take this key. The Ossuary lies north-east of Sporewell, where the Weald meets the Ribspine: a door in the foot of a great vertebra. Go in daylight. Come back before dusk if you can. We will sing for you either way.',
          },
          {
            text: 'I\'ll bring back the hymn. I have a key already.', conditions: [has('key_ossuary')], actions: [go(HYMN, 10)],
            response: 'Ashka Nul\'s key, I suppose. She and I were friends once; we share a locksmith still. Go carefully, child.',
          },
          { text: 'Perhaps another time.', response: 'Another time. The dead are patient. I am less so, but I am old, and old is a kind of patience.' },
        ],
      },
      { filter: N('callo'), text: 'The Hymn of the First Sleep, lost in the Ossuary. Ask the Cantor-Mother in Ribhold; she\'s been looking for someone foolish and brave. That\'s a compliment, coming from a Choir brother.' },
      { filter: N('orrin'), text: 'The hymn is in the box with the bone. The bone is in the box with the warden. The warden is in the box with you. Soon.' },
    ],
  },
  {
    id: 'a_bed', name: 'a bed',
    lines: [
      { filter: N('hesk'), conditions: [vr('rent_int_gutted_gull', '=', 1)], text: 'You\'ve paid. The bed by the back wall is yours, under the stuffed gull. Don\'t mind the gull. It\'s mostly stuffed.' },
      {
        filter: N('hesk'),
        text: 'Ten coin for the bed by the back wall. The straw\'s fresh this month. The fleas are fresh every month.',
        choices: rentBed('rent_int_gutted_gull', 'Done. Sleep well. If you hear scratching, that\'s the gull. If you hear singing, that\'s not.', 'Then the floor\'s free, and the floor\'s cold, and the floor is outside.'),
      },
      { filter: N('bertil'), conditions: [vr('rent_int_hollow_rib_inn', '=', 1)], text: 'Your bed is made, the sheets are boiled, and the pillow has been beaten. Not personally. Well. A little personally.' },
      {
        filter: N('bertil'),
        text: 'Ten coin a night, and you\'ll find no cleaner sheets between here and Aurel. I boil them. Twice. The spores hate it.',
        choices: rentBed('rent_int_hollow_rib_inn', 'Wonderful! The one by the hearth. Boots off before you lie down, please. Please.', 'Oh. Oh dear. Well, the chapel pews are free, and the Choir sings you to sleep whether you like it or not.'),
      },
      { filter: N('maren'), text: 'There\'s the cot by the wall, any night you need it. No charge. I\'d only spend it on rope.', actions: [setVar('rent_int_maren_hut', 1)] },
      { filter: N('wenna'), text: 'The keeper\'s cot is yours if you want it. I don\'t use it; somebody has to watch the lamp. Don\'t snore. She doesn\'t like it.', actions: [setVar('rent_int_fang_light', 1)] },
    ],
  },

  // ════════════════ Faction joining ════════════════
  {
    id: 'join_wardens', name: 'join the Wardens',
    lines: [
      { filter: N('iselde'), conditions: [member('wardens')], text: 'You already wear the red, {rank}. Wear it straighter.' },
      {
        filter: N('iselde'), conditions: [st(MQ2, '>=', 50), st(MQ2, '<', 100)],
        text: 'You did as you were told and came back alive. That is most of the job. Will you join the Wardens?',
        choices: wardenOffer(),
      },
      {
        filter: N('iselde'), conditions: [{ type: 'any', conds: [st(MQ2, '>=', 100), { type: 'level', op: '>=', value: 5 }] }],
        text: 'The Salt Wardens take Tithes who can follow an order and survive a Pulse. You seem to manage both. The pay is salt, the hours are long, and the tabard is red so the blood doesn\'t show.',
        choices: [
          {
            text: 'I\'ll take the tabard.', actions: [{ type: 'joinFaction', faction: 'wardens' }, { type: 'giveItem', item: 'warden_tabard' }],
            response: 'Tithe-Hand {player}, Salt Wardens. Report to me when you have something worth the ink.',
          },
          { text: 'Not today.', response: 'Then today you remain a number. Tomorrow too, probably.' },
        ],
      },
      { filter: N('iselde'), text: 'The Salt Wardens don\'t take strays. Do what I sent you to do. Or come back when you\'ve survived a few more Pulses.' },
      { filter: GUARD, text: 'Want the red, do you? Talk to the Captain in the Warden Hall, Ribhold. Bring a strong back and a weak conscience.' },
      { filter: N('gruss'), text: 'Recruiting\'s the Captain\'s business. I just work the recruits to death. Ribhold, Warden Hall.' },
    ],
  },
  {
    id: 'join_choir', name: 'join the Choir',
    lines: [
      { filter: N('ysolde'), conditions: [member('choir')], text: 'You already breathe with us, {rank}. Come at dusk and prove it.' },
      {
        filter: N('ysolde'), conditions: [st(HYMN, '>=', 100)],
        text: 'You brought the hymn home. That is more than most of my singers have ever carried. Will you take a place in the pews?',
        choices: [
          { text: 'I will.', actions: [{ type: 'joinFaction', faction: 'choir' }], response: 'Then breathe in. Hold it. Let it go. Welcome, Listener.' },
          { text: 'Not yet.', response: 'The pews will keep.' },
        ],
      },
      { filter: N('ysolde'), text: 'The Choir takes no voice that has not first carried something for it. Bring me the lost hymn from the Ossuary, and there will be a place for you in the pews.' },
      { filter: N('callo'), text: 'Only the Cantor-Mother can take a new voice into the Choir. Go to the Chapel of the Long Breath in Ribhold and ask her. Bring good lungs and low expectations.' },
    ],
  },
  {
    id: 'join_hollowkin', name: 'join the Hollowkin',
    lines: [
      { filter: N('ashka'), conditions: [member('hollowkin')], text: 'You are already kin, {rank}. Kin do not ask twice.' },
      {
        filter: N('ashka'), conditions: [{ type: 'any', conds: [st(MQ2, '>=', 20), origin('hollowkin')] }],
        text: 'Kin are not joined. Kin are recognised. And I... recognise something in you. Not a dream. The shape where a dream should be. Will you be counted among the Hollowkin?',
        choices: [
          { text: 'I will.', actions: [{ type: 'joinFaction', faction: 'hollowkin' }], response: 'Then be kin. The moths will know you now. Well. They will try.' },
          { text: 'Not yet.', response: 'Then be a stranger a while longer. It suits you. It suits everyone, at first.' },
        ],
      },
      { filter: N('ashka'), text: 'Kin are not joined. Kin are recognised. I do not recognise you. Yet.' },
      { filter: { faction: 'hollowkin' }, text: 'Ask the Seer. Ashka Nul decides who\'s kin. Mostly she decides by staring.' },
    ],
  },
  {
    id: 'join_quiet_hands', name: 'join the Quiet Hands',
    lines: [
      { filter: N('pell'), conditions: [member('quiet_hands')], text: 'You\'re in, {rank}. Stop saying it out loud.' },
      {
        filter: N('pell'), conditions: [st(DEBT, '=', 100)],
        text: 'You brought my salt home unopened when nobody was watching. That\'s the whole test, really. Everything else is footwork. So: will you join the Quiet Hands?',
        choices: [
          {
            text: 'Count me in. Quietly.', actions: [{ type: 'joinFaction', faction: 'quiet_hands' }],
            response: 'Lovely. You\'re a Lookout. That means you look out. Mostly for Warden Dace. Come and see me when you want work, and never in daylight.',
          },
          { text: 'Not my kind of club.', response: 'Nobody\'s kind of club. That\'s why it works.' },
        ],
      },
      { filter: N('pell'), conditions: [st(DEBT, '=', 110)], text: 'Join? You handed my salt to the Wardens. I\'d sooner hire a gull. At least a gull only steals fish.' },
      { filter: N('pell'), text: 'Join what? I mend nets. Though if you did me a favour, say, involving a stolen satchel, I might remember a little club you could join.' },
    ],
  },

  // ════════════════ Places ════════════════
  {
    id: 'brinewick', name: 'Brinewick',
    lines: [
      { filter: N('maren'), text: 'Eleven roofs, one tavern, one wayshrine and one Warden. We fish, we mend, we bury. The sea feeds us and the sea eats us, and we try to keep the two even.' },
      { filter: N('hesk'), text: 'A fishing village built on the Sleeper\'s fingers. Every Pulse the beach twitches. Visitors find that charming for about a day.' },
      { filter: N('dace'), text: 'My post. The Gutted Gull for ale, Brother Callo\'s wayshrine for wounds, Old Maren for opinions. The moth roost on the east edge if you want to leave in a hurry. Most people do, eventually.' },
      { filter: N('pell'), text: 'Lovely village. Very poor lighting at night. I\'m fond of that.' },
      { filter: N('iru'), text: 'Brinewick smells of fish and sorrow. Hush likes it. She likes all the sad places.' },
      { text: 'Brinewick\'s a fishing hamlet on the south strand, under the Fang Light. Fish, wrecks and one bored Warden.' },
    ],
  },
  {
    id: 'ribhold', name: 'Ribhold',
    lines: [
      { filter: N('sabe'), text: 'Built inside the ribs. Six arches, bone-white, sixty metres up. When the wind comes through them, the whole city whistles. You stop hearing it after a year. Then you start hearing it again.' },
      { filter: N('bertil'), text: 'The finest city on Vhal, which is like being the finest tooth in a skull. The Warden Hall is west, the Chapel of the Long Breath north under the big arch, Tallow\'s forge and Quill\'s spell-room east. My inn is the clean one.' },
      { filter: N('merrick'), text: 'Living in a ribcage makes you think about what\'s supposed to be inside a ribcage. Usually a heart. Ours is down south in a crater, beating. Don\'t think about it too hard, or you\'ll start keeping time.' },
      { filter: N('iselde'), text: 'Ribhold is the Concordat\'s anchor on this island. The Choir sings, the Hollowkin flit, but the Salt Wardens hold the gate and count the salt. Remember who counts.' },
      { filter: N('orrin'), text: 'I counted the ribs of Ribhold this morning. Six. Yesterday, seven. Tomorrow, I won\'t look.' },
      { filter: GUARD, text: 'Ribhold. Warden Hall to the west, Chapel north, smithy and spell-seller east, the Hollow Rib Inn west by the gate. Keep your blade sheathed.' },
      { text: 'Ribhold\'s the city in the ribs, far to the north. The Warden-Captain sits there, and the Choir. Coast road east, then the old road north around the Heartwound.' },
    ],
  },
  {
    id: 'sporewell', name: 'Sporewell',
    lines: [
      { filter: N('tull'), text: 'Home! Tents and caps and spore-light. Nobody locks anything because nobody remembers what they own. Ashka Nul\'s tent is the purple one, Thessaly\'s the blue, and Kiv\'s the one wandering about with a bow.' },
      { filter: N('ashka'), text: 'Sporewell is where the Weald breathes out. We camp here because the dream is thin, and we can hear it murmur.' },
      { filter: N('kiv'), text: 'Our camp. You\'re a guest. Act like one.' },
      { filter: N('thessaly'), text: 'Best air on the island! Very nutritious. Stay a week and you\'ll start glowing a little. It\'s healthy. Probably.' },
      { filter: N('iselde'), text: 'A Hollowkin camp in the western Weald. Mushrooms, moths, and people who sleepwalk professionally.' },
      { text: 'Sporewell is the Hollowkin camp out west in the Mycelweald. Pale folk, big mushrooms. Take a Waking Draught.' },
    ],
  },
  {
    id: 'saltworks', name: 'Saltworks',
    lines: [
      { filter: N('gruss'), text: 'My camp. Two rigs, a bunkhouse, an office, and forty Tithes who\'d rather be anywhere else. We cut red salt for the Concordat and we make quota. Every month. Ask anyone.' },
      { filter: MINER, text: 'Up at dawn, dig till dusk, cough all night. The rigs pull the salt up out of the crust, and the crust pulls us down.' },
      { filter: N('iselde'), text: 'The richest dig on the island, until we reach the heart. It funds everything, including your rags.' },
      { filter: GUARD, text: 'The Saltworks is east, out on the Redsalt Pans. Foreman Gruss runs it. Don\'t wander north of it; that\'s Cracked Spire bandit country.' },
      { text: 'The Saltworks? The Warden mining camp out east on the Redsalt Pans. Where Tithes go to turn red.' },
    ],
  },
  {
    id: 'mycelweald', name: 'Mycelweald',
    lines: [
      { filter: N('thessaly'), text: 'The flesh of the Sleeper, grown over with caps and moss! Everything in it is edible at least once. The glowcaps grow at the feet of the big caps; you\'ll see them shine at dusk.' },
      { filter: N('kiv'), text: 'West of the Heartwound. Big caps, soft ground, things in the canopy. Stalkers hunt in pairs. Shamblers puff spores that turn your legs to sand. Go slow.' },
      { filter: N('ashka'), text: 'The Weald is the Sleeper\'s dreaming flesh. Walk softly. It remembers footsteps.' },
      { filter: N('wenna'), text: 'Out west, the Mycelweald. Glowcaps grow there thick as moss. I used to go myself, before the lamp got greedy and stopped letting me leave.' },
      { text: 'The Mycelweald is the fungal forest in the west. Mushrooms the size of houses, glowing spores, things that eat people.' },
    ],
  },
  {
    id: 'redsalt_pans', name: 'Redsalt Pans',
    lines: [
      { filter: N('gruss'), text: 'Flat and red, hot as a forge by day and cold as a debt by night. Salt crawlers, dust wraiths, bandits. And the salt, of course. Always the salt.' },
      { filter: N('merrick'), text: 'The best ore on the island comes off the Pans. Salt-steel: red edge, never dulls, gives you nightmares if you sleep with it under your pillow. Don\'t.' },
      { text: 'The Redsalt Pans are the Sleeper\'s dried blood, out east. Crimson-white crust as far as you can see.' },
    ],
  },
  {
    id: 'ribspine', name: 'Ribspine',
    lines: [
      { filter: N('sabe'), text: 'North. Bone ridges, grey scree, and wind. Bone ticks in the gravel, carrion kites overhead. I flew over it for years. I walked it once, and once was plenty.' },
      { filter: N('kiv'), text: 'Where the Weald meets the Ribspine, the bones start pushing up through the moss like teeth. The Ossuary is there.' },
      { text: 'The Ribspine is the north: the Sleeper\'s ribcage, bone arches taller than towers. Ribhold sits inside it.' },
    ],
  },
  {
    id: 'heartwound', name: 'Heartwound',
    lines: [
      { filter: N('callo'), text: 'The crater at the island\'s centre, where the Sleeper\'s heart still beats. The dreamrot fog never lifts. My mother walked in. I sing so that others don\'t.' },
      { filter: N('iselde'), text: 'Under the Heartwound, behind the Heart Gate, lies the heart. The richest seam of dreamsalt there will ever be. The Concordat will have it. It is a question of when, not whether.' },
      { filter: N('ashka'), text: 'The Heartwound is where the Sleeper is closest to waking. Stand at its edge and you can hear it murmur. You, perhaps, cannot.' },
      { filter: N('vesna'), text: 'The dreamrot concentration rises by a factor of... no. Simpler: go in, and your mind leaks out of your ears. Don\'t go in.' },
      { filter: N('orrin'), text: 'The heart is a door. The door is a mouth. The mouth is waiting for a word. The word is in your pocket, and you can\'t hear it yet.' },
      { filter: N('maren'), text: 'Never cut across the Heartwound. I don\'t care how much time it saves. Go around.' },
      { text: 'The Heartwound is the crater in the middle of the island. Fog, sleepwalkers, worse. Go around it.' },
    ],
  },
  {
    id: 'fang_light', name: 'Fang Light',
    lines: [
      { filter: N('wenna'), text: 'Built inside one of the Sleeper\'s teeth. The lamp at the top burns glowcap oil, green-white, and on a clear night you can see her halfway to Aurel. Clear nights are rare. So are full lamps, lately.' },
      { filter: N('maren'), text: 'Wenna Lisk keeps it, west along the beach. Lonely girl. Talks to the lamp. The lamp\'s better company than most.' },
      { filter: N('tobin'), text: 'When the Fang Light\'s lit I can find the dock blind drunk. When it\'s dark I find the rocks. It\'s been dark a lot.' },
      { text: 'The lighthouse west along the beach. Built in a tooth the size of a house.' },
    ],
  },
  {
    id: 'cracked_spire', name: 'Cracked Spire',
    lines: [
      { filter: N('gruss'), text: 'Cracked Spire Camp. North-east of here, under a salt spire split down the middle. Bandits: deserters, runaway Tithes, worse. They hit my carts. Clear them out and I won\'t weep.' },
      { filter: N('pell'), text: 'North-east of the Saltworks, out on the Redsalt Pans. You\'ll know it by the cracked spire and the smell of people who\'ve given up washing.' },
      { filter: GUARD, text: 'Bandit nest north of the Saltworks. We\'re \'between patrols\'. We\'ve been between patrols for a year.' },
      { text: 'A bandit camp out on the Pans, north-east. Stay away.' },
    ],
  },
  {
    id: 'gutted_gull', name: 'Gutted Gull',
    lines: [
      { filter: N('hesk'), text: 'My tavern. Named for the gull that flew in the window on opening night and met the cook. We served it. That\'s the story. It\'s better with ale.' },
      { filter: N('tobin'), text: 'Hesk\'s place. The ale\'s sour, the herring\'s mine, and the roof only leaks on Hesk.' },
      { text: 'The tavern in Brinewick. Hesk runs it. Ale, herring, beds.' },
    ],
  },

  // ════════════════ The world ════════════════
  {
    id: 'the_sleeper', name: 'the Sleeper',
    lines: [
      { filter: N('callo'), text: 'The god that fell. We live on its body. It dreams, and the dream holds the island together, rock and root. The Choir sings at dusk to keep that dream gentle. If it wakes... well. Islands don\'t survive their gods waking.' },
      { filter: N('ysolde'), text: 'Each breath it takes lasts a day. Each dream it has is a world. We are its dream of an island, child, and we sing so it does not have a nightmare.' },
      { filter: N('ashka'), text: 'The Choir says it dreams us. The Wardens say it bleeds salt. We Hollowkin say we are its dreams, wearing skin. When it wakes, we wake. All of us. Finally.' },
      { filter: N('iselde'), text: 'A very large corpse with a stubborn heart. I don\'t worship mineral deposits.' },
      { filter: N('orrin'), text: 'It fell from the sky with its eyes shut and its mouth open. It is still falling. We are only the part that has landed.' },
      { filter: N('maren'), text: 'My mother said never to say its name after dark. Then again, it hasn\'t got a name. So that\'s easy.' },
      { filter: { faction: 'hollowkin' }, text: 'When the moths fly high enough you can hear it breathing. Slow. Slow. It isn\'t angry. It\'s tired.' },
      { text: 'The Sleeper is the god Vhal is made of. Fell out of the sky long ago. Still dreaming. Hopefully.' },
    ],
  },
  {
    id: 'the_pulse', name: 'the Pulse',
    lines: [
      { filter: N('maren'), text: 'Every dawn the ground thumps once, like a fist on a table. That\'s the Pulse: the old heart beating. For an hour after, the dreamrot things come out to feed. Stay indoors at dawn if you can.' },
      { filter: N('vesna'), text: 'Once every day, give or take three heartbeats lately, the heart contracts and dreams leak out the way blood would. I\'ve been measuring. The give-or-take is getting bigger.' },
      { filter: N('ysolde'), text: 'The Pulse is its heartbeat, and the dawn is its breath. We sing at dusk so that the next Pulse comes softly.' },
      { filter: N('orrin'), text: 'Thump. Count to a day. Thump. One morning you will count, and there will be two.' },
      { text: 'Dawn. The ground shakes and the dead walk for an hour. Every day. You get used to it. Mostly.' },
    ],
  },
  {
    id: 'dreamsalt', name: 'dreamsalt',
    lines: [
      { filter: N('gruss'), text: 'Red salt with the Sleeper\'s dreams in it. Mages crave it, nobles snort it, the Concordat taxes it, and we dig it. Carrying it without a Warden seal is a hanging offence. Unless I\'m the one carrying.' },
      { filter: N('pell'), text: 'Dreamsalt? Never touch it. Terrible stuff. Very valuable, I hear. Purely academic interest.' },
      { filter: N('vesna'), text: 'A superb reagent. One crystal under the tongue and your spells sing. Two, and you sing. Three, and something sings through you.' },
      { filter: N('dace'), text: 'It\'s illegal to carry dreamsalt without a Warden seal. I say that to everyone. Some people even hear it.' },
      { filter: N('thessaly'), text: 'The best thing in an alembic and the worst thing in a person. I keep mine in a jar with a sad face drawn on it.' },
      { filter: MINER, text: 'We dig it. We never get to keep it. Some nights I dream about it anyway. Then I wake up and dig it.' },
      { text: 'Dreamsalt is the red salt of the Pans. Worth more than gold, and twice the trouble.' },
    ],
  },
  {
    id: 'dreamrot', name: 'dreamrot',
    lines: [
      { filter: N('vesna'), text: 'Dreams leaking into flesh. In beasts it makes crawlers out of shore-crabs and hounds out of foxes. In people it makes sleepwalkers. I wrote notes on the subject. They\'re for sale.' },
      { filter: N('callo'), text: 'When the dream gets into you, you start to wander, and see things that aren\'t there. Waking Draughts help. Sleep helps. Singing helps most of all.' },
      { filter: N('thessaly'), text: 'Saltbloom, pale reed and moth dust all push it back a little, and any two of them brew together. Or buy a Waking Draught from me. Or just don\'t go where the fog is pink. That\'s the free cure.' },
      { filter: N('ashka'), text: 'You call it rot. It is the dream, putting down roots. Dreamrot is how the island remembers what it used to be.' },
      { text: 'Dreamrot? Thick near the Heartwound. Makes beasts mad and people sleepwalk.' },
    ],
  },
  {
    id: 'tithes', name: 'Tithes',
    lines: [
      { filter: N('maren'), text: 'Tithes are convicts sent from the mainland to dig the salt. Most die in the Pans. Some serve their twenty years and go home. Some, like Hesk, stay and open taverns. Which is worst I couldn\'t say.' },
      { filter: N('gruss'), text: 'Tithes are labour. Good Tithes are quota. Bad Tithes are paperwork.' },
      { filter: N('iselde'), text: 'Tithes are the Concordat\'s debts, repaid in sweat. You are one. That isn\'t an insult. It\'s an accounting term.' },
      { filter: N('hesk'), text: 'I was one of the Tithes. You never really stop being one. You just stop being counted.' },
      { filter: MINER, text: 'We\'re the Tithe. The Concordat\'s tenth part, they say. Tenth of what, nobody\'s ever told us.' },
      { text: 'Convicts from the mainland, sent to dig salt. You\'re one, aren\'t you? It\'s in the rags.' },
    ],
  },
  {
    id: 'concordat', name: 'the Concordat',
    lines: [
      { filter: N('vesna'), text: 'The Concordat of Aurel: a federation of counting-houses pretending to be a nation. I know. I used to do the pretending.' },
      { filter: N('iselde'), text: 'The Concordat of Aurel is order. Order requires salt. Salt requires Tithes. You are, in a small way, holding up civilisation. Try not to drop it.' },
      { filter: N('hesk'), text: 'The mainland. Where the coin goes and the convicts come from. Fair trade, they call it.' },
      { text: 'The mainland. The Concordat of Aurel. They send convicts, take salt, and never visit.' },
    ],
  },
  {
    id: 'salt_wardens', name: 'Salt Wardens',
    lines: [
      { filter: N('iselde'), text: 'The Concordat\'s garrison on Vhal. We keep the law, the chains and the ledger. The Choir keeps the god calm and the Hollowkin keep themselves strange, but this island runs on our salt.' },
      { filter: N('dace'), text: 'We\'re the law out here. Red tabards, iron hats, a great many forms. The Warden-Captain, Iselde Varr, runs things from Ribhold.' },
      { filter: N('pell'), text: 'Fine people, the Salt Wardens. Excellent at counting. Not quite as good as they think.' },
      { filter: N('gruss'), text: 'My masters. They take the salt and give me quota. It\'s a relationship.' },
      { filter: N('ashka'), text: 'Men with ledgers, who want to cut out the Sleeper\'s heart and weigh it.' },
      { filter: GUARD, text: 'Salt and order: the Concordat\'s Salt Wardens. Captain\'s Iselde Varr, in Ribhold. Any questions, ask her. Better yet, don\'t.' },
      { text: 'The Salt Wardens are the Concordat\'s soldiers. They run the Saltworks and Ribhold. They\'re the reason you\'re here.' },
    ],
  },
  {
    id: 'the_choir', name: 'the Choir',
    lines: [
      { filter: N('callo'), text: 'The Choir of the Long Breath. We sing every dusk to keep the Sleeper\'s dream gentle. The Cantor-Mother in Ribhold leads us. If you\'d join the Choir, ask her, but she\'ll want you to carry something for her first. She always does. Lately it\'s a lost hymn.' },
      { filter: N('ysolde'), text: 'We are the Choir of the Long Breath. We keep the god asleep with song, and the island stays an island. It costs us our voices, our nights, sometimes our people. If you would join the Choir, ask me.' },
      { filter: N('ashka'), text: 'Lullaby-singers. They would keep a god asleep forever and call it mercy. Keep a child asleep forever and they would call it something else.' },
      { filter: N('iselde'), text: 'Useful. They tithe the salt and calm the Tithes. I don\'t need to believe in their song to appreciate the quiet.' },
      { text: 'The Choir sings at dusk in Ribhold to keep the Sleeper calm. Pious lot. Their healers are good, though.' },
    ],
  },
  {
    id: 'hollowkin', name: 'Hollowkin',
    lines: [
      { filter: N('ashka'), text: 'We are the island-born. We never fully wake, because we are not fully ours. We are the Sleeper\'s dreams, wearing pale skin, and when it wakes we will be free. If you would join the Hollowkin, ask me. I may even say yes.' },
      { filter: N('kiv'), text: 'Born here. Not dug up, not shipped in. Born. Remember that.' },
      { filter: N('thessaly'), text: 'Us! Moth-pale, half asleep, all charm.' },
      { filter: N('iru'), text: 'We hear the murmur, always, like the sea in a shell. I\'ve never once not heard it. I wonder what silence sounds like. You\'d know.' },
      { filter: N('orrin'), text: 'I am Hollowkin. My dreams have dreams. One of them is you.' },
      { filter: N('iselde'), text: 'Island-born, half asleep, and very interested in shipwrecks. Hollowkin were seen on the strand the night the Grey Mercy sank.' },
      { filter: N('callo'), text: 'Gentle people, mostly. They want the Sleeper to wake. I want it not to. We share bread anyway.' },
      { text: 'The Hollowkin are the pale islanders. Half asleep, always. They camp at Sporewell, out west.' },
    ],
  },
  {
    id: 'quiet_hands', name: 'Quiet Hands',
    lines: [
      { filter: N('pell'), text: 'Never heard of them. If I had, I\'d say they\'re a helpful sort who move goods the Salt Wardens are too busy to tax. And anyone who wanted to join the Quiet Hands would have to be a friend first. Friends do favours.' },
      { filter: N('dace'), text: 'There are no Quiet Hands in Brinewick. Everyone tells me so. Very quietly.' },
      { filter: N('hesk'), text: 'I serve ale. People talk. I don\'t listen. That\'s how I\'ve stayed in business.' },
      { filter: N('iselde'), text: 'Smugglers in Brinewick. Small, irritating, persistent. Like sand in armour.' },
      { text: 'Never heard of them. And neither have you.' },
    ],
  },
  {
    id: 'moth_riders', name: 'moth-riders',
    lines: [
      { filter: N('iru'), text: 'Hush is mine, or I\'m hers. The moths are big as boats and light as paper, and they fly on the dream, not the wind. That\'s why the moth-riders only go where the dream runs thin: Brinewick, Ribhold, Sporewell.' },
      { filter: N('sabe'), text: 'Moths are honest. They go where they want, and if you\'ve paid, they want to go where you want. Mostly. Gristle once took me to Sporewell by way of a thunderstorm. She was sulking.' },
      { filter: N('tull'), text: 'The moth-riders are Hollowkin. Only we can ride, because only we half-dream. Outsiders have tried. Outsiders have fallen. Outsiders have fallen a long way, slowly, screaming.' },
      { text: 'The moth-riders fly folk between Brinewick, Ribhold and Sporewell on giant moths. Expensive. Terrifying. Fast.' },
    ],
  },

  // ════════════════ People ════════════════
  {
    id: 'ashka_nul', name: 'Ashka Nul',
    lines: [
      { filter: N('iselde'), text: 'The Hollowkin seer. Old as a stump, sharp as a hook. She\'ll tell you three truths and a riddle and dare you to sort them.' },
      { filter: N('thessaly'), text: 'Our Seer! She sees the dream like weather. She once told me it would rain spores, and it did. She also told me I\'d marry a moth. Still waiting.' },
      { filter: N('kiv'), text: 'Seer. Purple tent. Speak when she speaks to you.' },
      { filter: N('tull'), text: 'Ashka Nul? I knew her when she was only a little bit terrifying.' },
      { filter: N('ysolde'), text: 'Ashka Nul wants the god awake. She thinks that is freedom. A dream that wakes is not freed, child. It is forgotten.' },
      { text: 'The Hollowkin seer in Sporewell. Purple tent. Strange eyes.' },
    ],
  },
  {
    id: 'iselde_varr', name: 'Iselde Varr',
    lines: [
      { filter: N('dace'), text: 'My Captain. Fair, cold, and always right. Even when she isn\'t. Especially then.' },
      { filter: N('pell'), text: 'Iselde Varr counts every grain of salt on Vhal. Except the ones she doesn\'t.' },
      { filter: N('bertil'), text: 'The Warden-Captain takes her tea at the Hall, black, no salt. She tips in advice. The advice is usually \'don\'t\'.' },
      { filter: N('ashka'), text: 'Iselde Varr dreams of ledgers. I have seen it. Columns and columns, and one that never adds up, and she wakes every night reaching for a pen.' },
      { filter: N('gruss'), text: 'The Captain. She sets quota, I make quota. We get on.' },
      { filter: GUARD, text: 'The Captain\'s in the Warden Hall. Knock. Then wait. Then knock again.' },
      { text: 'Warden-Captain Iselde Varr runs the Salt Wardens from Ribhold.' },
    ],
  },
  {
    id: 'cantor_mother', name: 'Cantor-Mother',
    lines: [
      { filter: N('callo'), text: 'Cantor-Mother Ysolde has sung every dusk for sixty years and never missed one. Not even the night the chapel roof fell in. She sang louder.' },
      { filter: N('vesna'), text: 'The Cantor-Mother runs the Choir the way a debt runs a debtor. Gently. Inevitably.' },
      { filter: N('ashka'), text: 'Ysolde. She sings lullabies to a god. I sing it alarm calls. We were friends, once, when we were both young enough to think one of us was wrong.' },
      { text: 'The Cantor-Mother leads the Choir from the Chapel of the Long Breath in Ribhold.' },
    ],
  },
  {
    id: 'warden_dace', name: 'Warden Dace',
    lines: [
      { filter: N('dace'), text: 'That\'s me. Warden Dace, Brinewick post, two years without incident. Please don\'t be an incident.' },
      { filter: N('maren'), text: 'Young Dace, the Warden on the Brinewick post. Decent boy, terrible liar. Show him your writ before you go, so he can stop worrying you\'ve run.' },
      { filter: N('pell'), text: 'Dace is honest. It\'s his worst quality.' },
      { filter: N('hesk'), text: 'Drinks one ale a night, pays for it, never gets drunk. Unnatural.' },
      { text: 'The Warden posted at Brinewick. Young. Bored. Means well.' },
    ],
  },
];

/** Topics the player knows at the start of a new game. */
export const STARTING_TOPICS: string[] = ['rumors', 'advice', 'background', 'grey_mercy', 'tithes'];
