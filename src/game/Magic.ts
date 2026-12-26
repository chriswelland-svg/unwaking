/** Spellcasting, spellmaking and alchemy rules. */
import type { EffectId, EffectInstance, ItemDef, SpellDef } from '../data/types';
import { EFFECT_BY_ID, spellCost, spellSchool } from '../data/magic';
import { G } from './ctx';
import { audio } from '../engine/Audio';
import { clamp } from '../engine/math';
import { itemDef, spellDef } from './State';
import type { Actor } from './Actor';

export class Magic {
  successChance(spell: SpellDef): number {
    const p = G.player;
    if (spell.kind === 'power') return 100;
    const school = spellSchool(spell);
    const cost = spellCost(spell);
    return clamp(p.skill(school) * 2 + p.attr('willpower') / 5 + p.attr('luck') / 10 - cost * 1.1 + 35, 5, 100);
  }

  castReadied() {
    const p = G.player;
    const id = p.ps.readied;
    if (!id) { G.ui.message('You have no spell readied. Open your spellbook (P).'); return; }
    if (p.castAnim >= 0) return;
    const spell = spellDef(id, G.state);
    if (!spell) return;
    if (spell.kind === 'ability') { G.ui.message(`${spell.name} is always active.`); return; }
    const day = Math.floor(G.state.time / 24);
    if (spell.kind === 'power') {
      if (G.state.powersUsed[id] === day) { G.ui.message(`You have already used ${spell.name} today.`); return; }
      G.state.powersUsed[id] = day;
      this.release(spell, true);
      return;
    }
    const cost = spellCost(spell);
    if (p.magicka < cost) { G.ui.message('You do not have enough magicka.'); audio.play('castFail'); return; }
    if (Math.random() * 100 > this.successChance(spell)) {
      p.magicka -= cost * 0.5;
      p.castAnim = 0;
      G.ui.message('Your spell fizzles.');
      audio.play('castFail');
      return;
    }
    p.magicka -= cost;
    this.release(spell, false);
    p.exercise(spellSchool(spell), 1);
    G.state.stats.spellsCast++;
  }

  private release(spell: SpellDef, power: boolean) {
    const p = G.player;
    p.castAnim = 0;
    const self = spell.effects.filter((e) => e.range === 'self');
    const touch = spell.effects.filter((e) => e.range === 'touch');
    const target = spell.effects.filter((e) => e.range === 'target');
    if (self.length) {
      p.applyEffects(self, spell.id, p);
      audio.play('cast', 0.6, 1.2);
      G.particles.burst(p.pos.clone().setY(p.pos.y + 1), EFFECT_BY_ID[self[0].effect].color, 14, 1.5, 2);
    }
    if (touch.length) {
      const victim = this.touchTarget();
      audio.play('cast', 0.6, 0.9);
      if (victim) {
        victim.applyEffects(touch, spell.id, p);
        G.particles.burst(victim.pos.clone().setY(victim.pos.y + 1), EFFECT_BY_ID[touch[0].effect].color, 16, 3);
        if (touch.some((e) => EFFECT_BY_ID[e.effect].harmful)) victim.provoke(p);
        G.ui.showTarget(victim);
      }
    }
    if (target.length) {
      const dir = G.lookDir();
      const from = G.camera.position.clone().addScaledVector(dir, 0.6);
      from.y -= 0.15;
      G.combat.castProjectile(p, { ...spell, effects: target }, from, dir);
    }
    if (power) G.ui.message(`You call upon ${spell.name}.`);
  }

  private touchTarget(): Actor | null {
    const dir = G.lookDir();
    const eye = G.camera.position;
    let best: Actor | null = null, bd = 3.2;
    for (const a of G.actors.active) {
      if (a.dead) continue;
      const to = a.pos.clone().setY(a.pos.y + 1).sub(eye);
      const d = to.length();
      if (d > bd) continue;
      if (to.normalize().dot(dir) < 0.75) continue;
      bd = d; best = a;
    }
    return best;
  }

  /** Effects the player can use in the spellmaker: those present in spells they know. */
  knownEffects(): EffectId[] {
    const set = new Set<EffectId>();
    for (const id of G.player.ps.spells) {
      const s = spellDef(id, G.state);
      if (!s || s.kind !== 'spell') continue;
      for (const e of s.effects) set.add(e.effect);
    }
    return [...set];
  }

  createSpell(name: string, effects: EffectInstance[]): SpellDef {
    const id = `custom_spell_${G.state.customSpells.length + 1}_${Date.now() % 100000}`;
    const spell: SpellDef = { id, name, kind: 'spell', effects };
    G.state.customSpells.push(spell);
    G.player.ps.spells.push(id);
    return spell;
  }

  // ───────────────────────── alchemy ─────────────────────────
  /** How many effects of each ingredient the player can see. */
  visibleEffects(): number {
    const s = G.player.skill('alchemy');
    return s >= 45 ? 4 : s >= 30 ? 3 : s >= 15 ? 2 : 1;
  }

  effectKey(d: ItemDef, i: number) {
    const e = d.ingredientEffects![i];
    return e === 'fortifyAttribute' ? `${e}:${d.ingredientAttribute}` : e;
  }

  /** Shared effects of the chosen ingredients → the potion recipe. */
  brewPreview(ids: string[]): EffectInstance[] {
    const counts = new Map<string, number>();
    for (const id of ids) {
      const d = itemDef(id, G.state);
      if (!d?.ingredientEffects) continue;
      const seen = new Set<string>();
      d.ingredientEffects.forEach((_, i) => { const k = this.effectKey(d, i); if (!seen.has(k)) { seen.add(k); counts.set(k, (counts.get(k) ?? 0) + 1); } });
    }
    const p = G.player;
    const power = (p.skill('alchemy') + p.attr('intellect') / 5 + p.attr('luck') / 10) / 1.5;
    const out: EffectInstance[] = [];
    for (const [k, n] of counts) {
      if (n < 2) continue;
      const [eff, attr] = k.split(':') as [EffectId, string | undefined];
      const def = EFFECT_BY_ID[eff];
      const mag = def.hasMagnitude ? Math.max(1, Math.round(power / (def.baseCost > 4 ? 2 : 1) * (eff.startsWith('restore') ? 1.4 : 0.6))) : 1;
      const dur = def.hasDuration && !eff.startsWith('restore') ? Math.round(power * 2) : 0;
      out.push({ effect: eff, magnitude: mag, duration: dur, range: 'self', attribute: attr as EffectInstance['attribute'] });
    }
    return out;
  }

  brew(ids: string[], name?: string): ItemDef | null {
    const effects = this.brewPreview(ids);
    const p = G.player;
    for (const id of ids) p.removeItem(id, 1);
    p.exercise('alchemy', 1.5);
    if (!effects.length) { G.ui.message('The mixture turns to useless sludge.'); audio.play('castFail'); return null; }
    const harmful = effects.some((e) => EFFECT_BY_ID[e.effect].harmful);
    const main = EFFECT_BY_ID[effects[0].effect].name;
    const key = JSON.stringify(effects);
    let d = G.state.customItems.find((i) => i.type === 'potion' && JSON.stringify(i.effects) === key);
    if (!d) {
      const value = Math.round(effects.reduce((s, e) => s + EFFECT_BY_ID[e.effect].baseCost * (e.magnitude + 1) * (Math.max(1, e.duration) + 1) / 10, 0) * 1.5 + 5);
      d = {
        id: `potion_custom_${G.state.customItems.length + 1}`,
        name: name || `${harmful ? 'Poison' : 'Potion'} of ${main}`,
        type: 'potion', weight: 0.5, value, icon: harmful ? '☠️' : '🧪',
        color: EFFECT_BY_ID[effects[0].effect].color, effects,
      };
      G.state.customItems.push(d);
    }
    p.addItem(d.id, 1, true);
    G.state.stats.potionsBrewed++;
    audio.play('drink', 0.5);
    G.ui.message(`You brew a ${d.name}.`);
    return d;
  }
}
