/**
 * UNWAKING — ACT III book texts. Appended to BOOKS by the engine.
 * Each page is plain text; a blank line separates paragraphs.
 *
 *   unwaking_prophecy  item book_unwaking_prophecy (placed in Ashka Nul's tent at Sporewell). A half-burned fragment,
 *                      Hollowkin hand on Choir vellum. It names the four doors in the heart, and is ambiguous on purpose
 *                      about whether the choosing saves the island or ends it. Its last page hints at the hidden
 *                      fourth ending ("if the island has written them kindly" = a Dream Ledger sum of 3 or more).
 *   seam_orders        item book_seam_orders (given by the Warden commander at fq_wardens_seam stage 10).
 */
import type { BookDef } from '../types';

export const BOOKS3: BookDef[] = [
  {
    id: 'unwaking_prophecy',
    title: 'The Unwaking (a fragment)',
    author: 'Unknown. A Hollowkin hand, on scraped Choir vellum',
    pages: [
      `[The leaf is scorched brown at every edge. The hand is Hollowkin, all loops and no corners, but the vellum is Choir stock, scraped clean and written over. Someone has tried to burn it, and then thought better of it, and then tried again.]

...and the singers say the dream holds up the island, and the dreamers say the island holds up the dream, and both are right, and both will be [burned away]

Hear it. When the heart has breathed a thousand years, and the valves are tired of holding, there will come up out of the sea one who does not dream. The Sleeper will not see them come. The moths will land on them and find nothing to drink. The bones in the reader's bag will turn over to face them.

They will be counted, and the count will be wrong. They will be asked three times, by three voices, for the same thing, and they will [burned]`,

      `...go down the throat of the Gate when it breathes, past the walking dead, and the singing dead, and the dead who count, into the heart, where no one has ever stood who could be seen.

And everything they did upon the island will stand up in the heart to meet them: every kindness a friend at their side, every cruelty a [burned]. So let them be kind, we say. Let them be kind, if they can manage it.

And the one who does not dream will stand in the heart, and choose.

Here the singers' copy reads: and in the choosing the island will be saved.

Here the dreamers' copy reads: and in the choosing the island will be ended.

[In the margin, in a third hand, much later and very small:] In the old tongue these are the same word. We have been arguing about it for three hundred years.`,

      `[The last leaf is mostly ash. What survives is in the first hand, hurried, the letters leaning as if into wind.]

...four doors in the heart. The first is the waking, and the dreams go free, and some of them are people. The second is the [burned], and the dream goes on, and on, and on. The third is the knife, and the dream goes out like a lamp, and the island is only a [burned] with ribs.

The fourth door is not a door. It is a bed.

The one who does not dream may lie down in it, if the island has written them kindly, and learn how, and [burned]. And the Sleeper, being lifted off the island at last, will finish its falling, and [burned]

[The rest is burned. Below the burn, scratched into the vellum with a pin, in a child's capitals:] ORRIN WAS HERE`,
    ],
  },

  {
    id: 'seam_orders',
    title: 'Sealed Orders: Operation Heartseam',
    author: 'Treasury of the Concordat of Aurel, Office of Extraordinary Yield',
    pages: [
      `CONCORDAT OF AUREL. TREASURY OF EXTRAORDINARY YIELD.
SEALED ORDERS. To be opened by the Officer Commanding, Ribhold Garrison, Vhal, only in the event that the Heart Gate is observed to breathe.

OPERATION HEARTSEAM.

1. The Officer Commanding will breach the Heart Gate by means of one Saltfire Charge (Pattern 4, held in the powder store at the Saltworks), placed against the seam.

2. The structure beyond the Gate (hereafter "the Deposit") is to be treated as a mineral seam for the purposes of the Mining Acts. It is not to be referred to as a heart in correspondence.

3. Estimated yield: four hundred tons of dreamsalt, first grade. Tithe labour losses are not to exceed forty in the hundred. Losses above this figure are to be reported as Pulse-related.

4. The Choir of the Long Breath is to be informed afterwards.

5. The Hollowkin are not to be informed.

6. Should the Deposit exhibit volition, the Officer Commanding will note the fact in the margin, and proceed.

These orders supersede all previous instructions, including any instruction not to dig.

By order. [The seal is a hand holding a pair of scales. The signature is a stamp.]`,
    ],
  },
];
