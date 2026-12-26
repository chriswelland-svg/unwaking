/**
 * UNWAKING — ACT II book texts. Appended to BOOKS by the engine.
 * Each page is plain text; a blank line separates paragraphs.
 *
 * Continuity with Act I: the Grey Mercy's own master was Captain Ewart Saye (see grey_mercy_log); Corvan Hesse
 * commanded the Warden cutter Diligence that came alongside her. The Treasury party was "Assessor H. Olm and two
 * clerks" (wardens_ledger); Pelham Strake was the clerk who did the counting.
 */
import type { BookDef } from '../types';

export const BOOKS2: BookDef[] = [
  {
    id: 'hesse_confession',
    title: 'Captain\'s Last Entry',
    author: 'Corvan Hesse, late master of the Warden cutter Diligence',
    pages: [
      `DILIGENCE. Master's private log. Last entry, kept ashore at Gullrock. Date unknown; I have stopped counting days and started counting other things.

For the record, since I have always kept one.

On the 8th of Greyfall I brought the Diligence alongside the Grey Mercy off the Fingers with orders under the Warden-Captain's seal. Lieutenant Abery took six men aboard to inspect her hold. They opened her seacocks and cut her wheel-ropes, on my order, which was Iselde Varr's order, which I had been paid three hundred in Concordat silver to obey. The purse had her initials stitched on it. She is a tidy woman.

Aboard: two hundred and twelve Tithes in chains. Thirty crew under Ewart Saye, who was a better captain than I am and wrote everything down. Assessor Olm, who had the title. And his clerk, Pelham Strake, who had the arithmetic, and a ledger that matched every cask she wrote off as lost to the Pulse to the hold that carried it away. Mine.`,

      `I went back before the Pulse, alone, in the jolly-boat. I told myself it was to make sure of the ledger.

Strake was in the water, holding it up in its oilskin like a man holding a child out of a fire. I took it. He asked for my hand. I said there was no room. There was room for six.

There was another, lashed to a hatch-cover with the rigging round its neck. I thought it was dead. I am no longer sure I looked very hard.

Then the Pulse, and her lamps going out one, two, three, and I rowed east and did not look back.

I kept the ledger. Not for justice. For insurance. She does not pay twice; she pays once, and then she tidies.

Saye's men stand on the sand every dawn now, facing my door. They do not knock. They have better manners than I had.

If you are reading this, I am dead, or you hold a key you should not. Either way, it is in the chest. Do something better with it than I did.`,
    ],
  },

  {
    id: 'valves_of_the_heart',
    title: 'On the Valves of the Heart',
    author: 'Cantor Aubrin of the Choir of the Long Breath, copied by his pupil',
    pages: [
      `A treatise for Choristers, set down in the year I was asked to go down.

The first singers did not build the Heart Gate. They found it: a door of bone the Sleeper grew over its own heart as it fell, the way a hand closes over a wound. What the singers built were the three valves, the places where the dream rising from the heart is dammed before it can reach the Gate. Each valve sits in a different part of the body, and each holds back a different part of the dream.

THE FIRST VALVE: SALT, WHICH IS BLOOD. It lies in the east, under the crimson spires north of the Pans, in a vein that still runs. The Saltvein dams the Sleeper's dreaming blood, which is to say its wanting: hunger, heat, appetite. Where it leaks, men dig for red salt and cannot stop digging.

I take no position on the Salt Wardens. I note only that they have never once stopped digging.`,

      `THE SECOND VALVE: ROT, WHICH IS FLESH. It lies far in the west of the Weald, inside the hollow stalk the Hollowkin call the Rootdeep. It dams the Sleeper's dreaming flesh, which is its growing: the moss, the caps, the moths, the pale children of Sporewell. Where it leaks, things become more of what they already are. This is not always an improvement.

THE THIRD VALVE: MARROW, WHICH IS BONE. It lies under the Ribspine, east of Ribhold, in the vault our order sealed. It dams the Sleeper's dreaming bone, which is its remembering: its shape, its size, the fact of its being a god and not an island. Of the three, this is the valve we fear most. A god that forgets its body may sleep forever. A god that remembers it may wish to stand up.

The Tuning Bone, cut from the Sleeper's ear, hears all three. So, the oldest songs say, would anyone who did not dream. We have never met such a person. I hope we never shall.`,

      `THE OLD ARGUMENT.

There have always been two schools among the singers, and they have never agreed on anything except at funerals.

The Loosening school holds that a dam is a cruelty. The dream must flow, they say, or it pools and festers, and the festering is the dreamrot we suffer every Pulse. Open the valves a little and the Sleeper dreams easier, and the island with it. Some went further: open them all the way, they said, and let it wake, and let us see what we were for. Those are called Hollowkin now, and do not come to our services.

The Tightening school, to which I belong, holds that a dam is a mercy. Every turn of a valve toward shut is a lullaby sung in iron. Close them hard enough and the Sleeper forgets it ever had a heart to beat.

I am asked to go down into the Marrow Vault, to sing the third valve shut, and to be sealed in behind it so that the song need never stop. I have said yes. I wanted it written down that I was not certain. — A.

[Added beneath, in a younger hand: He did not come back up. We still hear him, some nights. — Y.]`,
    ],
  },
];
