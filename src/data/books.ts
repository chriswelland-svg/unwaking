/**
 * UNWAKING — book texts. One entry per `book:` id referenced in items.ts.
 * Each page is plain text; a blank line separates paragraphs.
 */
import type { BookDef } from './types';

export const BOOKS: BookDef[] = [
  {
    id: 'fall_of_sleeper',
    title: 'The Fall of the Sleeper',
    author: 'Precentor Aldwyn Coss, of the Choir of the Long Breath',
    pages: [
      `Before the island there was only the Grey Sea, and the sky above it, and the sky was not empty.

Something walked the upper air in those days, larger than weather. The old songs do not give it a name, because a name is a handle, and no one has ever been large enough to lift it. They say its footsteps were the first thunder and its shadow was the first night.

Why it fell, no singer agrees. The Choir teaches that it grew tired, as all great things do, and lay down. The Hollowkin say it was pushed. The Salt Wardens say the question has no bearing on tonnage. I record all three, as a Precentor must, and believe the first.`,

      `It fell for a year and a day, and when it struck the Grey Sea the water stood up like a wall and did not come down again for a generation.

It came to rest face-down and broken. Its fingers lie half-sunk in the south, where Brinewick now mends its nets. Its blood ran east and dried to the crimson crust of the Redsalt Pans. Its flesh, in the west, grew soft and then grew caps and moss, and became the Mycelweald. Its ribs rose in the north, and men later built Ribhold among them, as men will build anywhere there is shelter and something to sell.

And at the centre, under the crater we call the Heartwound, its heart did not stop.`,

      `It beats once a day, at dawn. We call that beat the Pulse. With every Pulse the Sleeper's dreams leak up through the ground like water through a cracked hull, and where they pool, beasts twist and men walk in their sleep.

The first singers learned that a voice held long and low could soothe it. They sang at dusk, and the Pulse came softer. They cut a bone from the Sleeper's ear so they might hear when it stirred, and they closed the three valves of the Heart Gate and sang over the seams. Then they lay down in the Ossuary of the First Rib and were sung to sleep in their turn.

We sing still. Remember, reader: an island is only a god that has not finished dying.`,
    ],
  },

  {
    id: 'tithes_primer',
    title: 'A Tithe\'s Primer',
    author: 'Office of Penal Labour, Concordat of Aurel',
    pages: [
      `TO THE BEARER.

You have been granted the opportunity to repay your debt to the Concordat of Aurel through honest labour on the island of Vhal. Your sentence and number are recorded on your Tithe Writ. Keep it on your person at all times.

Within ten days of landing, every Tithe must present themselves and their Writ to the Salt Wardens at the Warden Hall in Ribhold, there to be registered and assigned. A Tithe found unregistered after ten days will be treated as a runaway.

[In the margin, in pencil: Ribhold is four days' walk from the landing. Nobody tells you that.]`,

      `CONDUCT.

1. The carrying of dreamsalt without a Warden seal is forbidden. The penalty is set by the Warden-Captain and is generally final.

2. The tremor experienced each dawn (locally, "the Pulse") is a natural phenomenon and no cause for alarm.

[Margin: natural. ha.]

3. Tithes should sleep indoors. A Tithe observed walking in their sleep should be reported to the nearest Warden, and not followed.

[Margin: especially not followed.]

4. Tithes will refrain from fraternising with the native Hollowkin, from attending unlicensed religious gatherings, and from looking directly at the crater for extended periods.`,

      `RELEASE.

Upon completion of their term, Tithes are entitled to a Certificate of Discharge and to passage home at their own expense.

[Margin, underlined twice: at their OWN expense.]

The Concordat thanks you for your contribution to the common prosperity.

[At the foot of the page, in a different hand: If you are reading this, you are not dead yet. Good. Keep it that way. Drink the ale, not the water. Twenty years is long but it does end. I know. H.]`,
    ],
  },

  {
    id: 'notes_dreamrot',
    title: 'Notes on Dreamrot',
    author: 'V. Quill, Licentiate (lapsed)',
    pages: [
      `I. DEFINITION.

"Dreamrot" is the vulgar name for the seepage of the Sleeper's dream into living tissue. It is densest in the Heartwound and thins with distance, though it pools unpredictably in low ground, in caves, and in places where the dead are kept.

In fauna the effect is morphological. Shore-crabs exposed over generations become salt crawlers. Foxes become the hounds of the crater. Moths, curiously, are improved: larger, calmer, and attuned to the dream in ways I have not yet been permitted to study, the moth-riders being unhelpful on the point.`,

      `II. IN PERSONS.

In people the effect is first mental. I find it useful to speak of "lucidity": the portion of the mind still securely one's own.

When lucidity falls below roughly half, subjects report whispering, a drift in the colours of things, a sense of being watched by the ground. Below a quarter, they see figures that are not present. These phantoms will attack, and will vanish when struck, but the fright is real, and fright feeds the rot. At nothing, the subject collapses and wakes elsewhere, usually somewhere they last slept, and usually poorer.

Untreated, the long-term result is the sleepwalker: a person who has gone so far into the dream that their body continues without them.`,

      `III. REMEDIES.

Sleep in a proper bed, under a roof. Sleep in the open does not count; I have tested this, regrettably on myself.

The Waking Draught restores lucidity swiftly. Its virtue is shared by saltbloom, pale reed and moth dust, any two of which will brew a weak version. The Choir's blessing is effective, though the Choir will not explain why, and I suspect they do not know.

N.B. The same leak that rots a mind can be channelled by a disciplined one. What the Hollowkin do by instinct, the light, the calm, the fading, can be learned. I call the discipline dreamweaving. The Concordat calls it unlicensed. Both of us are correct.`,
    ],
  },

  {
    id: 'moth_riders',
    title: 'Song of the Moth-Riders',
    author: 'Hollowkin traditional, as sung at the Sporewell roost',
    pages: [
      `Not on the wind, my love, not on the wind,
the moth goes up on the dream.
The wind is a liar, the wind has a mind,
but the dream goes where dreams have been.

Dust on your knuckles, dust in your hair,
eye-spots wide on the wing,
we go where the dreaming is thinnest and fair
and we never, we never sing.

(For singing is Choir and the Choir is down,
and down is a long way to fall,
and the moth will not carry a song or a crown,
only quiet, and that is all.)`,

      `Brinewick for sorrow and Ribhold for bone,
Sporewell for spore and for kin,
three roosts in the dark and the rest of it gone
where the dream runs too thick to swim.

And if you should slip, my love, if you should slip,
do not scream as you tumble and spin;
the moth drops the things that she cannot keep,
and she will not come back for them.

Not on the wind, my love, not on the wind.
Hold fast. Hold fast. Hold fast.
The Sleeper is breathing a long way beneath,
and every breath may be the last.`,
    ],
  },

  {
    id: 'seven_cuts',
    title: 'Seven Cuts',
    author: 'Sergeant-at-Arms Odo Brannick, Salt Wardens',
    pages: [
      `A recruit asked me once how many ways there are to kill a man with a sword. I told him seven, and that the seventh is the hardest. This book is the seven. Learn them in order. Do not skip to the end; it will not make sense, and you will be dead.

THE FIRST CUT: THE LEDGER LINE. A level cut at the height of the belt, drawn from your strong side. It is plain and it is honest. Most fights are decided by whoever makes it first.

THE SECOND CUT: THE TITHE'S BOW. Rise onto the balls of the feet and bring the blade down through the collarbone. You bow into it, as a Tithe bows to the overseer. Use it on a taller man. Most men on Vhal are taller than they should be.`,

      `THE THIRD CUT: THE RIB-BREAKER. Low to high, inside the guard, up under the arm. The point finds the gap where armour lies. Every armour has one. So does every man.

THE FOURTH CUT: THE QUIET ANSWER. Let his blow land on your shield or your blade. Do not push. Let it slide. Then answer, short and fast, while his arm is still out where he left it. A quiet answer ends more arguments than a loud one.

THE FIFTH CUT: THE GULL'S TURN. Step off the line to your weak side and cut back across as you turn, the way a gull drops off the wind. It is a cut for when you are outnumbered. You will be.`,

      `THE SIXTH CUT: THE LONG COUNT. This is not a cut. It is the waiting. Hold your guard, breathe, and let him swing at the air until his arm tires and his temper rises. Strength is spent by the stroke. Patience is not spent at all.

THE SEVENTH CUT: THE ONE YOU DO NOT MAKE.

You will meet men you cannot beat, and men you need not. You will meet sleepwalkers who were Wardens once, and Tithes who are hungry, and things in the Heartwound that a sword was not made for. Sheathe your blade and walk away. It is the hardest cut there is, because nobody will ever praise you for it, and you will make it alone.

I have made it four times. I am still alive to write this. Draw your own conclusions.`,
    ],
  },

  {
    id: 'kitchen_weald',
    title: 'The Kitchen of the Weald',
    author: 'Mother Ilsabet Moth',
    pages: [
      `Everything that grows on the Sleeper has four virtues, little one, the way a hand has four fingers and a thumb that minds its own business. You learn the virtues by tasting, by grinding, by getting it wrong. The first is easy. The fourth takes years. Do not be in a hurry; the Weald is not.

You will need a mortar and pestle, a clean pot, and a stomach that forgives you. Grind two or three things together and only what they share will survive the pot. That is the whole secret of the kitchen. It is also the whole secret of marriage.`,

      `LANTERN BROTH. Glowcap and moth dust, ground fine. Both hold the light. Drink it before a cave and you will carry a little dusk-glow with you, enough to see your own feet.

WAKE-ME-UP. Saltbloom, pale reed and moth dust. Any two will do, all three is better. It clears the head when the dream gets in, and it tastes of the sea, which is to say, of salt and regret.

STRAND STEW. Bloodmoss, crawler meat and strand kelp. All three mend the body. Boil it long. Eat it hot. Do not ask what the crawler ate before you ate the crawler.`,

      `FEATHERWEIGHT TEA. Kite feather and pale reed. Your pack grows light, and so do your thoughts, for a little while. Good for long walks, bad for arguments.

HUSH PORRIDGE. Shambler spore and moth dust. It calms a beast, if you can get the beast to eat it. Mostly I give it to my nephew.

WARNINGS. Leech bile poisons and muddles both; keep it for your enemies. Spore wine is for feast-nights only, because it steals a little of you with every cup. And dreamsalt, little one, is not an ingredient. It is a guest that never leaves. Lock the jar, and draw a sad face on it, so you remember.`,
    ],
  },

  {
    id: 'honest_liar',
    title: 'The Honest Liar',
    author: 'A gentleman of no fixed address',
    pages: [
      `FIRST PRINCIPLE: Never lie when the truth will do the work.

The amateur lies about everything and is caught on the smallest thing. The professional tells the truth about everything except the one thing that matters, and is believed about that, too, because everything around it was true.

People want to believe you. It is less effort than doubt, and doubt is tiring at the end of a long day. Your task is merely not to interrupt them while they do it. Speak slowly. Leave pauses. Let them finish your sentences for you; they will finish them more kindly than you would have dared.`,

      `THE FOUR DOORS.

Every person you meet has four doors, and every door opens with a different key.

The first door is vanity. Admire them, sincerely if you can and convincingly if you can't. The second is fear. Intimidate them, but only if you are prepared to be what you are pretending to be. The third is pride. Taunt them, and they will rush out through the door to prove you wrong, straight into your arms. The fourth is the purse. Bribe them, and be quick about it; a bribe that lingers becomes a debt.

Know which door you are knocking on. Knock on the wrong one and it will be bolted against you for good.`,

      `ON BEING CAUGHT.

You will be caught. Everyone is caught, once. When it happens, do not compound the lie. Smile. Admit to something smaller and nearby. People forgive a confession far more readily than they forgive an argument.

AND LASTLY.

The most dangerous lie is the one you tell yourself: that you are only doing this once, that this one does not count, that nobody is keeping score.

Somebody is always keeping score. On Vhal, I am told, it is the island itself. Mind your verses.`,
    ],
  },

  {
    id: 'hymn_first_sleep',
    title: 'Hymn of the First Sleep',
    author: 'The first singers of the Choir',
    pages: [
      `Lie down, lie down, you who fell,
the sea has made your bed;
the salt has stopped your bleeding well,
the moss has kissed your head.

Lie down, lie down, and do not stir,
we have no other ground;
we build our houses in your fur,
we bury in your wound.

Breathe long, breathe long, and slow, and deep,
one breath for every day;
and we will hold the edge of sleep
and sing the dawn away.

Your blood is red upon the plain,
your bones are white and high;
we drink your dreaming with the rain
and wake, and do not die.`,

      `Three doors we closed upon your heart,
three seams we sang to stone;
we cut a bone to hear you start,
and keep it as our own.

And if you wake, then wake to song,
and if you dream, dream kind;
the night is short, the breath is long,
and we are close behind.

Lie down, lie down. The dusk is here.
Lie down, lie down. We stay.
Lie down, lie down, and do not fear.
Lie down. Lie down. Lie...

[The last line trails into a long stave of held notes, marked only with breath-signs. Beneath it, in a smaller and much older hand: "Sing until it sleeps. Then sing a little longer."]`,
    ],
  },

  {
    id: 'wardens_ledger',
    title: 'Warden Salt Ledger',
    author: 'Ribhold Garrison, quarter-book',
    pages: [
      `QUARTER OF GREYFALL. Saltworks yield and despatch.

Week 1. Cut: 118 casks. Despatched Brinewick for Aurel: 104. Lost to the Pulse: 14.
Week 2. Cut: 121 casks. Despatched: 98. Lost to the Pulse: 23.
Week 3. Cut: 116 casks. Despatched: 87. Lost to the Pulse: 29.
Week 4. Cut: 124 casks. Despatched: 81. Lost to the Pulse: 43.

Note (Foreman Gruss): Quota met every week. Losses not mine. Ask the road.
Note (in a tidier hand): Losses consistent with seasonal Pulse activity. Written down per standing order. I.V.`,

      `INBOUND.

Grey Mercy, prison transport, out of Aurel. 212 Tithes; crew 30; passengers 3 (Concordat Treasury: Assessor H. Olm and two clerks, bound Ribhold, to examine garrison books). Expected off the Fingers, 9th Greyfall.

9th Greyfall. GREY MERCY: LOST TO THE PULSE off the Fingers. No survivors. Cutter Diligence returned to station, no losses. I.V.

Quarter's shortfall to Aurel (316 casks) written down against Pulse losses, including cargo space aboard Grey Mercy. Assessor's examination postponed indefinitely. I.V.

[Below, in a different hand: Survivor reported at Brinewick. One Tithe. Amend? D.]

[Beneath that, in the tidy hand: Register as normal. Watch. I.V.]`,
    ],
  },

  {
    id: 'grey_mercy_log',
    title: 'Torn Logbook of the Grey Mercy',
    author: 'Captain Ewart Saye',
    pages: [
      `2nd Greyfall. Cleared Aurel roads on the morning tide. 212 Tithes below, chained by the dozen. Crew 30. Also embarked, by order of the Concordat Treasury: Assessor Hadrian Olm and two clerks, with four sealed cases of papers, bound for Ribhold to examine the Warden books.

The men are uneasy carrying a Treasury man among convicts. I told them a man with a ledger is safer than a man with a knife.

I am less sure of that now than I was.

5th Greyfall. Fair wind. The Assessor dines with me and talks of nothing but salt tonnage. He says the Ribhold figures "do not breathe properly." I said I did not know figures breathed. He said, on Vhal, everything does.`,

      `8th Greyfall. Off the Fingers at dusk. Fang Light dark; we stood well out.

A Warden cutter, the Diligence, came alongside with orders under seal, signed I. Varr, Warden-Captain: heave to in deep water and await the dawn Pulse before approaching Brinewick, "for the safety of the vessel." I have run this coast eleven years and never had such an order. Complied.

The cutter's lieutenant asked to inspect the hold for contraband. The Assessor protested. The lieutenant was very polite about it. His men were below a long while. They took nothing off that I saw.

They rowed back to the cutter at midnight, and the cutter put out all her lamps.`,

      `9th Greyfall, before dawn. Water in the bilge, a good deal more than there ought to be. The carpenter went down and came up white. He says the seacocks are open, and the wheels have been

[The rest of the page has been torn away. The tear is clean and straight, as if made against a rule.]

[On the inside of the back cover, in pencil, in a shaking hand:]

If found, give this to the Treasury office in Aurel. Not to the Wardens. Not to the Wardens. Not to`,
    ],
  },
];

export const BOOK_BY_ID: Record<string, BookDef> = Object.fromEntries(BOOKS.map((b) => [b.id, b]));
