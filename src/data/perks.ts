/**
 * Perks: the choices that make a build. The player has one point per level and spends each on a perk
 * whose skill is high enough. `Player.has(id)` is the only question game code asks.
 */
import type { SkillId } from './types';

export interface PerkDef { id: string; skill: SkillId; level: number; name: string; description: string }

const P = <I extends string>(id: I, skill: SkillId, level: number, name: string, description: string) => ({ id, skill, level, name, description });

export const PERKS = [
  P('duelist', 'blade', 25, 'Duelist', '+10% critical chance with blades.'),
  P('wideCuts', 'blade', 50, 'Wide Cuts', 'Blades also cut up to two more enemies in front of you.'),
  P('openVein', 'blade', 75, 'Open Vein', 'Fully drawn blade attacks leave a bleeding wound.'),
  P('bonebreaker', 'blunt', 25, 'Bonebreaker', 'Blunt weapons stagger enemies half as fast again.'),
  P('crush', 'blunt', 50, 'Crush', 'Blunt weapons ignore half of the target\'s armour.'),
  P('quake', 'blunt', 75, 'Quake', 'Fully drawn blunt attacks shake everything within three metres.'),
  P('longReach', 'spear', 25, 'Long Reach', 'Spears reach half a metre further.'),
  P('skewer', 'spear', 50, 'Skewer', 'Spears also strike the enemy behind the first.'),
  P('keepAtBay', 'spear', 75, 'Keep at Bay', 'Spears stagger an enemy that is winding up twice as fast.'),
  P('steadyDraw', 'marksman', 25, 'Steady Draw', 'Drawing a bow does not slow you.'),
  P('keenEye', 'marksman', 50, 'Keen Eye', '+20% critical chance with bows.'),
  P('throughShot', 'marksman', 75, 'Through and Through', 'Fully drawn arrows pass through the first enemy.'),
  P('shieldWall', 'block', 25, 'Shield Wall', 'Holding a raised guard against blows costs 40% less stamina.'),
  P('readyShield', 'block', 50, 'Ready Shield', '+15% chance to catch a blow on your shield without raising it.'),
  P('turnAside', 'block', 75, 'Turn Aside', 'Arrows and spells caught on a shield do nothing.'),
  P('wornIn', 'heavyArmor', 25, 'Worn In', 'Heavy armour you wear weighs half as much.'),
  P('conditioned', 'heavyArmor', 50, 'Conditioned', 'Heavy armour no longer hinders evasion or spells.'),
  P('immovable', 'heavyArmor', 75, 'Immovable', 'In heavy armour you take 15% less physical damage.'),
  P('lightStep', 'lightArmor', 25, 'Light Step', '+12 evasion in light armour.'),
  P('slipAway', 'lightArmor', 50, 'Slip Away', 'In light armour, a glancing blow gives back 10 stamina.'),
  P('secondSkin', 'lightArmor', 75, 'Second Skin', 'Light armour protects 30% better.'),
  P('openStance', 'unarmored', 25, 'Open Stance', '+18 evasion with no armour on.'),
  P('clearCurrent', 'unarmored', 50, 'Clear Current', 'Spells cost 15% less with no armour on.'),
  P('longStride', 'athletics', 25, 'Long Stride', 'Sprinting costs half the stamina.'),
  P('runningBlow', 'athletics', 50, 'Running Blow', 'Attacks made at a sprint hit 40% harder.'),
  P('softLanding', 'acrobatics', 25, 'Soft Landing', 'You can fall half as far again without harm.'),
  P('airStep', 'acrobatics', 50, 'Air Step', 'Jump a second time in mid-air.'),
  P('deepBurn', 'destruction', 25, 'Deep Burn', 'Burning, chill and shock take a stronger hold.'),
  P('unmake', 'destruction', 50, 'Unmake', 'Your destruction spells ignore half of any resistance.'),
  P('widerRuin', 'destruction', 75, 'Wider Ruin', 'Destruction bolts burst over two more metres.'),
  P('cleansingHand', 'restoration', 25, 'Cleansing Hand', 'Healing yourself with a spell ends poison, burning and chill.'),
  P('lastBreath', 'restoration', 50, 'Last Breath', 'Once a day, a blow that would kill you does not.'),
  P('lastingShape', 'alteration', 25, 'Lasting Shape', 'Alteration spells last half as long again.'),
  P('thickWards', 'alteration', 50, 'Thick Wards', 'Your shield and resistance spells are half as strong again.'),
  P('deeperLull', 'dreamweaving', 25, 'Deeper Lull', 'Calm and Frenzy work on creatures three levels stronger.'),
  P('lucidMind', 'dreamweaving', 50, 'Lucid Mind', 'You lose lucidity 30% more slowly.'),
  P('strongBrew', 'alchemy', 25, 'Strong Brew', 'Potions restore 25% more.'),
  P('fullBasket', 'alchemy', 50, 'Full Basket', 'You gather two of every plant.'),
  P('lingeringVenom', 'alchemy', 75, 'Lingering Venom', 'Weapon coatings last twice as many hits.'),
  P('silverTongue', 'speechcraft', 25, 'Silver Tongue', 'Failed flattery and threats no longer sour people on you.'),
  P('hagglersEar', 'mercantile', 25, 'Haggler\'s Ear', 'You buy 5% cheaper.'),
  P('fencesNod', 'mercantile', 50, 'Fence\'s Nod', 'You sell for 10% more.'),
  P('softTread', 'sneak', 25, 'Soft Tread', 'You move faster while sneaking.'),
  P('openThroat', 'sneak', 50, 'Open Throat', 'Sneak attacks deal half as much damage again.'),
] as const satisfies readonly PerkDef[];

export type PerkId = (typeof PERKS)[number]['id'];
