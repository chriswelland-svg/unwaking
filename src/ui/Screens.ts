/** Every menu/screen in the game. Each returns a Screen for the UI stack. */
import type { UI, Screen, ContainerView } from './UI';
import type { Actor } from '../game/Actor';
import { h, clear, bar, hex } from './dom';
import { audio } from '../engine/Audio';
import { formatTime, clamp } from '../engine/math';
import { itemDef, spellDef, invAdd, invRemove, invCount, type InvEntry } from '../game/State';
import type { AttributeId, BookDef, EffectId, EffectInstance, EquipSlot, ItemDef, ItemType, SkillId, SpellRange } from '../data/types';
import { ATTRIBUTES, CALLINGS, OMENS, ORIGINS, SKILLS, SKILL_BY_ID } from '../data/character';
import { EFFECT_BY_ID, spellCost, spellSchool } from '../data/magic';
import { FACTION_BY_ID } from '../data/creatures';
import { QUEST_BY_ID } from '../game/Quests';
import { ALL_QUESTS as QUESTS } from '../data/packs';
import { SETTLEMENTS, TRAVEL_POINTS, WORLD_SIZE } from '../data/world';
import { attrMultiplier, applyLevelUp, callingDef, healthPerLevel, newPlayerState, skillRank, xpNeeded } from '../game/Stats';
import type { DialogueChoice } from '../data/types';
import { weaponType } from '../game/Combat';
import { PERKS } from '../data/perks';
import { canTakePerk, perkPoints } from '../game/Stats';
import { checkAll, run } from '../game/Script';
import type { PadButton } from '../engine/Gamepad';

// ───────────────────────── helpers ─────────────────────────
function win(name: string, title: string, body: HTMLElement, ui: UI, opts: { cls?: string; closable?: boolean; modal?: boolean; onClose?: () => void } = {}): Screen {
  const closable = opts.closable ?? true;
  const el = h('div', { class: 'overlay' }, h('div', { class: `window ${opts.cls ?? `win-${name}`}` },
    h('div', { class: 'win-title' }, h('span', null, title), closable ? h('button', { class: 'win-close', onclick: () => ui.pop(name) }, '✕') : null),
    h('div', { class: 'win-body' }, body),
  ));
  return { name, el, modal: opts.modal, onClose: opts.onClose };
}

const btn = (label: string, onclick: () => void, cls = '') => h('button', { class: `btn ${cls}`, onclick: () => { audio.play('ui'); onclick(); } }, label);

function effectText(e: EffectInstance) {
  const d = EFFECT_BY_ID[e.effect];
  let name = d.name;
  if (e.attribute) name = name.replace('Attribute', ATTRIBUTES.find((a) => a.id === e.attribute)?.name ?? e.attribute);
  if (e.skill) name = name.replace('Skill', SKILL_BY_ID[e.skill]?.name ?? e.skill);
  const mag = d.hasMagnitude ? ` ${Math.round(e.magnitude * 10) / 10}${e.effect === 'speed' ? '%' : ' pts'}` : '';
  const dur = e.duration === 0 ? (d.hasDuration ? ' (constant)' : '') : ` for ${e.duration}s`;
  const area = e.area ? ` in ${e.area}m` : '';
  return `${name}${mag}${dur}${area} on ${e.range === 'self' ? 'Self' : e.range === 'touch' ? 'Touch' : 'Target'}`;
}

export function itemLines(ui: UI, d: ItemDef): string[] {
  const g = ui.game;
  const out: string[] = [];
  if (d.weapon) out.push(`${d.weapon.class === 'bow' ? 'Bow' : SKILL_BY_ID[d.weapon.class as SkillId]?.name ?? d.weapon.class}${d.weapon.twoHanded ? ', two-handed' : ''}`, `Damage ${d.weapon.damage[0]}–${d.weapon.damage[1]}  ·  Reach ${d.weapon.reach || '—'}  ·  Speed ${d.weapon.speed}`);
  if (d.weapon) out.push(`${{ slash: 'Slashing', crush: 'Crushing', pierce: 'Piercing' }[weaponType(d)]} damage`);
  if (d.type === 'potion' && d.effects?.length && d.effects.every((e) => EFFECT_BY_ID[e.effect].harmful)) out.push('Weapon coating: use it to coat the weapon in your hand');
  if (d.armor) out.push(`${d.armor.weightClass === 'heavy' ? 'Heavy' : 'Light'} armour (${d.armor.slot})`, `Armour rating ${d.armor.rating}`);
  if (d.shield) out.push(`${d.shield.weightClass === 'heavy' ? 'Heavy' : 'Light'} shield`, `Armour rating ${d.shield.rating}`);
  if (d.clothing) out.push(`Clothing (${d.clothing.slot})`);
  if (d.ammo) out.push(`Arrow damage ${d.ammo.damage[0]}–${d.ammo.damage[1]}`);
  if (d.ingredientEffects) {
    const n = g.magic.visibleEffects();
    d.ingredientEffects.forEach((e, i) => out.push(i < n ? `• ${EFFECT_BY_ID[e].name.replace('Attribute', ATTRIBUTES.find((a) => a.id === d.ingredientAttribute)?.name ?? 'Attribute')}` : '• ?'));
  } else if (d.effects) for (const e of d.effects) out.push(`• ${effectText(e)}`);
  if (d.description) out.push(d.description);
  out.push(`Weight ${d.weight}  ·  Value ${d.value}`);
  return out;
}

function tooltip(ui: UI, el: HTMLElement, d: ItemDef) {
  el.title = [d.name, ...itemLines(ui, d)].join('\n');
}

const CATS: { id: string; label: string; types?: ItemType[] }[] = [
  { id: 'all', label: 'All' },
  { id: 'weapons', label: 'Weapons', types: ['weapon', 'ammo'] },
  { id: 'apparel', label: 'Apparel', types: ['armor', 'clothing'] },
  { id: 'magic', label: 'Potions', types: ['potion', 'food'] },
  { id: 'ingredients', label: 'Ingredients', types: ['ingredient'] },
  { id: 'books', label: 'Books', types: ['book'] },
  { id: 'misc', label: 'Misc', types: ['misc', 'key', 'tool'] },
];

// ───────────────────────── main menu & creation ─────────────────────────
export function mainMenu(ui: UI): Screen {
  const g = ui.game;
  const latest = g.saves.latest();
  const body = h('div', { class: 'menu-body' },
    h('div', { class: 'logo' }, 'UNWAKING'),
    h('div', { class: 'tagline' }, 'An island is only a god that has not finished dying.'),
    // phones and tablets: there are no touch controls
    matchMedia('(any-pointer: fine)').matches ? null : h('div', { class: 'menu-note' }, 'Unwaking needs a keyboard and mouse, or a game controller.'),
    h('div', { class: 'menu-buttons' },
      latest ? btn(`Continue — ${latest.name}, level ${latest.level}`, () => { audio.init(); g.load(latest.slot); }) : null,
      btn('New Game', () => { audio.init(); ui.openCreation(); }),
      btn('Watch the trailer', () => { ui.closeAll(); g.trailer.play(); }),
      btn('Load Game', () => { audio.init(); ui.push(loadScreen(ui)); }),
      btn('Settings', () => ui.push(settingsScreen(ui))),
      btn('Controls', () => ui.push(controlsScreen(ui))),
    ),
    h('div', { class: 'menu-foot' }, 'v0.3 — Acts I–III · inspired by the open-world RPGs of old'),
  );
  return { name: 'mainmenu', el: h('div', { class: 'overlay main-menu' }, body), modal: true };
}

export function creationScreen(ui: UI): Screen {
  const g = ui.game;
  const sel = { name: '', origin: 'aurelite', calling: 'sellsword', omen: 'drowned_bell', skin: 0, hair: 0 };
  let step = 0;
  const body = h('div', { class: 'creation' });
  const steps = ['Name', 'People', 'Calling', 'Omen', 'Face', 'Begin'];
  const render = () => {
    clear(body);
    body.appendChild(h('div', { class: 'steps' }, steps.map((s, i) => h('span', { class: i === step ? 'on' : i < step ? 'done' : '' }, s))));
    const maren = (t: string) => h('div', { class: 'maren' }, h('i', null, 'An old woman with hands like knotted rope leans over you.'), h('p', null, `“${t}”`));
    const next = (ok = true) => h('div', { class: 'row-buttons' }, step > 0 ? btn('Back', () => { step--; render(); }) : null, btn(step === 5 ? 'Wake up' : 'Next', () => { if (!ok) return; if (step === 5) finish(); else { step++; render(); } }, 'primary'));
    switch (step) {
      case 0: {
        const input = h('input', { type: 'text', maxlength: 24, placeholder: 'your name', value: sel.name, class: 'name-input' }) as HTMLInputElement;
        input.addEventListener('input', () => { sel.name = input.value; });
        input.addEventListener('keydown', (e) => { if (e.key === 'Enter' && sel.name.trim()) { step++; render(); } });
        body.append(maren('Easy now. You swallowed half the sea. The ship broke on the Fingers last night. You\'re the only one the tide gave back. What do they call you?'), input, next());
        setTimeout(() => input.focus(), 50);
        break;
      }
      case 1:
        body.append(maren('You\'ve the look of somewhere. Where were you born?'), cards(ORIGINS.map((o) => ({ id: o.id, title: o.name, text: o.description, extra: [...Object.entries(o.attributes).map(([k, v]) => `${v! > 0 ? '+' : ''}${v} ${ATTRIBUTES.find((a) => a.id === k)!.name}`), ...Object.entries(o.skills).map(([k, v]) => `+${v} ${SKILL_BY_ID[k as SkillId].name}`)].join(' · ') })), sel.origin, (id) => { sel.origin = id; sel.skin = 0; sel.hair = 0; render(); }), next());
        break;
      case 2:
        body.append(maren('Those hands have done work. What were you, before the chains?'), cards(CALLINGS.map((c) => ({ id: c.id, title: c.name, text: c.description, extra: `Major: ${c.major.map((s) => SKILL_BY_ID[s].name).join(', ')}\nMinor: ${c.minor.map((s) => SKILL_BY_ID[s].name).join(', ')}` })), sel.calling, (id) => { sel.calling = id; render(); }), next());
        break;
      case 3:
        body.append(maren('And the sky, the night you were born. What hung in it?'), cards(OMENS.map((o) => ({ id: o.id, title: o.name, text: o.description })), sel.omen, (id) => { sel.omen = id; render(); }), next());
        break;
      case 4: {
        const o = ORIGINS.find((x) => x.id === sel.origin)!;
        body.append(maren('Hold still. Let me see your face in the lamp.'),
          h('div', { class: 'swatches' }, h('div', null, 'Skin'), o.appearance.skin.map((c, i) => h('span', { class: `swatch ${i === sel.skin ? 'on' : ''}`, style: `background:${hex(c)}`, onclick: () => { sel.skin = i; render(); } }))),
          h('div', { class: 'swatches' }, h('div', null, 'Hair'), o.appearance.hair.map((c, i) => h('span', { class: `swatch ${i === sel.hair ? 'on' : ''}`, style: `background:${hex(c)}`, onclick: () => { sel.hair = i; render(); } }))),
          next());
        break;
      }
      case 5: {
        const o = ORIGINS.find((x) => x.id === sel.origin)!;
        const ps = newPlayerState(sel.name || 'Tithe', sel.origin, sel.calling, sel.omen, { skin: o.appearance.skin[sel.skin], hair: o.appearance.hair[sel.hair] });
        const c = callingDef(sel.calling);
        body.append(maren(`${sel.name || 'Tithe'}. ${an(o.name, true)}, ${an(c.name)}, born under ${OMENS.find((x) => x.id === sel.omen)!.name}. Well. The island will decide what you are now.`),
          h('div', { class: 'summary' },
            h('div', null, h('h4', null, 'Attributes'), ATTRIBUTES.map((a) => h('div', { class: 'kv' }, h('span', null, a.name), h('b', null, ps.attributes[a.id])))),
            h('div', null, h('h4', null, 'Major skills'), c.major.map((s) => h('div', { class: 'kv' }, h('span', null, SKILL_BY_ID[s].name), h('b', null, ps.skills[s]))),
              h('h4', null, 'Minor skills'), c.minor.map((s) => h('div', { class: 'kv' }, h('span', null, SKILL_BY_ID[s].name), h('b', null, ps.skills[s])))),
          ),
          next());
        break;
      }
    }
  };
  const finish = () => {
    const o = ORIGINS.find((x) => x.id === sel.origin)!;
    ui.closeAll();
    g.newGame({ name: sel.name.trim() || 'Tithe', origin: sel.origin, calling: sel.calling, omen: sel.omen, skin: o.appearance.skin[sel.skin], hair: o.appearance.hair[sel.hair] });
    ui.push(introScreen(ui));
  };
  render();
  return { name: 'creation', el: h('div', { class: 'overlay main-menu' }, h('div', { class: 'window creation-win' }, body)), modal: true };
}

function cards(list: { id: string; title: string; text: string; extra?: string }[], selected: string, pick: (id: string) => void) {
  return h('div', { class: 'cards' }, list.map((c) => h('div', { class: `card ${c.id === selected ? 'on' : ''}`, onclick: () => { audio.play('ui'); pick(c.id); } },
    h('div', { class: 'card-title' }, c.title), h('div', { class: 'card-text' }, c.text), c.extra ? h('div', { class: 'card-extra' }, c.extra) : null)));
}

function introScreen(ui: UI): Screen {
  const body = h('div', { class: 'intro' },
    h('p', null, 'Every year the Concordat sends its debtors, thieves and heretics across the Grey Sea to Vhal, the island that is a god\'s corpse, to dig the red salt out of its veins. They are called Tithes.'),
    h('p', null, 'Your ship, the Grey Mercy, never reached the salt docks. It came apart at dawn when the ground of the island thumped once, like a heart.'),
    h('p', null, 'You are the only one the sea gave back. And, though you do not know it yet, you are the only person on Vhal who does not dream.'),
    btn('Begin', () => { ui.pop('intro'); }, 'primary'),
  );
  return win('intro', 'The Grey Mercy', body, ui, { closable: false, modal: true });
}

// ───────────────────────── inventory ─────────────────────────
export function inventoryScreen(ui: UI): Screen {
  const g = ui.game;
  let cat = 'all';
  const body = h('div', { class: 'inv' });
  const render = () => {
    const p = g.player, ps = g.state.player;
    clear(body);
    const slots: EquipSlot[] = ['weapon', 'shield', 'ammo', 'head', 'chest', 'legs', 'hands', 'feet', 'ring', 'amulet'];
    const left = h('div', { class: 'inv-equip' }, h('h4', null, 'Equipped'), slots.map((s) => {
      const id = ps.equipped[s];
      const d = id ? itemDef(id, g.state) : null;
      return h('div', { class: `slot ${d ? 'filled' : ''}`, onclick: () => { if (d) { p.unequip(s); render(); } } }, h('span', { class: 'slot-name' }, s), h('span', null, d ? `${d.icon} ${d.name}` : '—'));
    }));
    const tabs = h('div', { class: 'tabs' }, CATS.map((c) => h('button', { class: `tab ${c.id === cat ? 'on' : ''}`, onclick: () => { cat = c.id; render(); } }, c.label)));
    const types = CATS.find((c) => c.id === cat)!.types;
    const rows = ps.inventory.map((e) => ({ e, d: itemDef(e.item, g.state) })).filter((r) => r.d && (!types || types.includes(r.d.type))).sort((a, b) => a.d!.type.localeCompare(b.d!.type) || a.d!.name.localeCompare(b.d!.name));
    const list = h('div', { class: 'list' }, rows.length ? rows.map(({ e, d }) => {
      const eq = p.isEquipped(e.item);
      const row = h('div', {
        class: `row ${eq ? 'equipped' : ''}`,
        onmouseenter: () => { ui.hovered = `item:${e.item}`; }, onmouseleave: () => { ui.hovered = null; },
        onclick: (ev: MouseEvent) => { if (ev.shiftKey) dropItem(e.item, e.count); else { p.use(e.item); render(); } },
        oncontextmenu: (ev: MouseEvent) => { ev.preventDefault(); dropItem(e.item, ev.shiftKey ? e.count : 1); },
      }, h('span', { class: 'icon' }, d!.icon), h('span', { class: 'name' }, d!.name, e.count > 1 ? h('small', null, ` ×${e.count}`) : null), h('span', { class: 'w' }, String(Math.round(d!.weight * e.count * 10) / 10)), h('span', { class: 'v' }, String(d!.value)));
      tooltip(ui, row, d!);
      return row;
    }) : h('div', { class: 'empty' }, 'Nothing here.'));
    const dropItem = (item: string, count: number) => {
      const d = itemDef(item, g.state);
      if (d?.questItem) { ui.message('You should keep that.'); return; }
      const n = p.removeItem(item, count);
      if (n) { g.dropItem(item, n); ui.message(`Dropped ${d?.name}${n > 1 ? ` ×${n}` : ''}.`); }
      render();
    };
    const w = p.carriedWeight(), cap = p.capacity();
    const right = h('div', { class: 'inv-stats' },
      h('div', { class: 'portrait' }, h('div', { class: 'pname' }, ps.name), h('div', { class: 'psub' }, `Level ${ps.level} ${callingDef(ps.calling).name}`)),
      bar('hp', p.health, p.maxHealth, `Health ${Math.ceil(p.health)}/${Math.round(p.maxHealth)}`),
      bar('mp', p.magicka, p.maxMagicka, `Magicka ${Math.floor(p.magicka)}/${p.maxMagicka}`),
      bar('sp', p.stamina, p.maxStamina, `Stamina ${Math.floor(p.stamina)}/${p.maxStamina}`),
      bar('lu', ps.lucidity, 100, `Lucidity ${Math.floor(ps.lucidity)}`),
      bar(w > cap ? 'hp' : 'enc', w, cap, `Weight ${Math.round(w)}/${cap}`),
      h('div', { class: 'kv' }, h('span', null, 'Armour rating'), h('b', null, Math.round(p.armorRating()))),
      h('div', { class: 'kv' }, h('span', null, 'Tooth-coins'), h('b', null, ps.gold)),
      h('div', { class: 'hint keys-only' }, 'Click: use / equip / coat weapon · Point and press 1-6: quick key · Right-click: drop one · Shift+right-click: drop all'),
    );
    body.append(left, h('div', { class: 'inv-mid' }, tabs, h('div', { class: 'list-head' }, h('span', null, ''), h('span', null, 'Item'), h('span', null, 'Wt'), h('span', null, 'Val')), list), right);
  };
  render();
  return win('inventory', 'Pack', body, ui);
}

// ───────────────────────── character sheet ─────────────────────────
function fightRows(ui: UI) {
  const p = ui.game.player;
  const skill = (p.weaponDef()?.weapon?.class ?? 'blunt').replace('bow', 'marksman') as SkillId;
  const pct = (n: number) => `${Math.round(n * 100)}%`;
  const rows: [string, string | number, string][] = [
    ['Attack', Math.round(p.attackRating(skill)), 'Weapon skill, Agility, Luck and stamina. Weighed against evasion: the better it is, the fewer blows glance.'],
    ['Critical chance', `${Math.round(p.critChance(skill))}%`, 'Double damage.'],
    ['Evasion', Math.round(p.evasion()), 'Agility, Luck, Speed and what you wear. Turns blows into glancing ones. A heavy pack lowers it.'],
    ['Armour', Math.round(p.armorRating() + p.effectMag('shield')), 'Reduces physical damage.'],
    ['Shield catch', `${Math.round(p.shieldChance())}%`, 'Chance to block without raising your shield.'],
    ['Resist fire · frost', `${pct(p.resist('fire'))} · ${pct(p.resist('frost'))}`, 'Willpower and wards.'],
    ['Resist shock · poison', `${pct(p.resist('shock'))} · ${pct(p.resist('poison'))}`, 'Willpower or Endurance, and wards.'],
  ];
  return rows.map(([k, v, why]) => h('div', { class: 'kv', title: why }, h('span', null, k), h('b', null, v)));
}

/** Every perk, by skill, with the ones that can be taken now as buttons. */
function perkList(ui: UI) {
  const el = h('div', { class: 'stats-col perks' });
  const render = () => {
    clear(el);
    const ps = ui.game.state.player, n = perkPoints(ps);
    const sorted = [...PERKS].sort((a, b) => Number(canTakePerk(ps, b)) - Number(canTakePerk(ps, a)));
    el.append(h('h4', null, `Perks — ${n} to choose`), ...sorted.map((k) => {
      const own = ps.perks.includes(k.id), can = canTakePerk(ps, k);
      return h('div', { class: `perk ${own ? 'own' : can ? 'can' : 'dim'}` }, h('b', null, k.name), h('small', null, `${SKILL_BY_ID[k.skill].name} ${k.level}`), h('p', null, k.description),
        can ? btn('Take', () => { ps.perks.push(k.id); ui.game.player.recalcMax(); audio.play('skillup'); render(); }, 'small') : null);
    }));
  };
  render();
  return el;
}

export function statsScreen(ui: UI): Screen {
  const g = ui.game, p = g.player, ps = g.state.player;
  const skillRow = (s: SkillId) => {
    const need = xpNeeded(ps, s);
    return h('div', { class: 'skill-row', title: SKILL_BY_ID[s].description + `\nGoverned by ${ATTRIBUTES.find((a) => a.id === SKILL_BY_ID[s].governs)!.name}` },
      h('span', null, SKILL_BY_ID[s].name), h('b', null, Math.round(p.skill(s))), bar('xp', ps.skillXp[s], need));
  };
  const c = callingDef(ps.calling);
  const misc = SKILLS.map((s) => s.id).filter((s) => skillRank(ps, s) === 'misc');
  const body = h('div', { class: 'stats-grid' },
    h('div', { class: 'stats-col' },
      h('h3', null, ps.name),
      h('div', { class: 'kv' }, h('span', null, 'People'), h('b', null, ORIGINS.find((o) => o.id === ps.origin)!.name)),
      h('div', { class: 'kv' }, h('span', null, 'Calling'), h('b', null, c.name)),
      h('div', { class: 'kv' }, h('span', null, 'Omen'), h('b', null, OMENS.find((o) => o.id === ps.omen)!.name)),
      h('div', { class: 'kv' }, h('span', null, 'Level'), h('b', null, ps.level)),
      bar('xp', ps.levelProgress, 10, `Level progress ${ps.levelProgress}/10`),
      h('h4', null, 'Attributes'),
      ATTRIBUTES.map((a) => h('div', { class: 'kv', title: a.description }, h('span', null, a.name), h('b', null, Math.round(p.attr(a.id))), ps.attrUps[a.id] ? h('small', null, ` +${attrMultiplier(ps.attrUps[a.id])} next level`) : null)),
      h('h4', null, 'In a fight'),
      fightRows(ui),
      h('h4', null, 'Factions'),
      Object.keys(ps.factions).length ? Object.entries(ps.factions).map(([f, r]) => h('div', { class: 'kv' }, h('span', null, FACTION_BY_ID[f]?.name ?? f), h('b', null, FACTION_BY_ID[f]?.ranks[r] ?? r))) : h('div', { class: 'empty' }, 'None'),
      g.state.bounty ? h('div', { class: 'kv crime' }, h('span', null, 'Bounty'), h('b', null, g.state.bounty)) : null,
    ),
    h('div', { class: 'stats-col' }, h('h4', null, 'Major skills'), c.major.map(skillRow), h('h4', null, 'Minor skills'), c.minor.map(skillRow)),
    h('div', { class: 'stats-col' }, h('h4', null, 'Miscellaneous skills'), misc.map(skillRow)),
    perkList(ui),
  );
  return win('stats', 'Character', body, ui);
}

// ───────────────────────── journal ─────────────────────────
export function journalScreen(ui: UI): Screen {
  const g = ui.game;
  let tab: 'active' | 'done' | 'ledger' | 'topics' | 'record' = 'active';
  let sel: string | null = null;
  const body = h('div', { class: 'journal' });
  const render = () => {
    clear(body);
    body.appendChild(h('div', { class: 'tabs' },
      (['active', 'done', 'ledger', 'topics', 'record'] as const).map((t) => h('button', { class: `tab ${tab === t ? 'on' : ''}`, onclick: () => { tab = t; sel = null; render(); } }, { active: 'Quests', done: 'Completed', ledger: 'Dream Ledger', topics: 'Topics', record: 'Record' }[t]))));
    const st = g.state;
    if (tab === 'active' || tab === 'done') {
      const qs = tab === 'active' ? g.quests.active() : g.quests.finished();
      if (!sel && qs.length) sel = qs[qs.length - 1].id;
      const left = h('div', { class: 'jl-list' }, qs.length ? qs.map((q) => h('div', { class: `row ${q.id === sel ? 'on' : ''} ${q.category}`, onclick: () => { sel = q.id; render(); } }, q.category === 'main' ? '★ ' : '', q.name)) : h('div', { class: 'empty' }, 'No entries.'));
      const entries = st.journal.filter((j) => j.quest === sel);
      const right = h('div', { class: 'jl-page' }, sel ? h('h3', null, QUEST_BY_ID[sel]?.name ?? sel) : null, entries.slice().reverse().map((j) => h('div', { class: 'jl-entry' }, h('div', { class: 'jl-date' }, formatTime(j.time).text), h('p', null, j.text))));
      body.append(h('div', { class: 'jl' }, left, right));
    } else if (tab === 'ledger') {
      const sum = st.ledger.reduce((s, v) => s + v.weight, 0);
      body.append(h('div', { class: 'ledger' },
        h('p', { class: 'ledger-intro' }, 'Every deed of weight is written into the Sleeper\'s dream. One day the dream will stage your life back at you.'),
        st.ledger.length ? st.ledger.slice().reverse().map((v) => h('div', { class: `verse ${v.weight > 0 ? 'kind' : v.weight < 0 ? 'cruel' : ''}` }, h('span', { class: 'jl-date' }, formatTime(v.time).text), h('p', null, v.text))) : h('div', { class: 'empty' }, 'No verses yet.'),
        h('div', { class: 'ledger-sum' }, sum > 3 ? 'The dream leans toward light.' : sum < -3 ? 'The dream grows teeth.' : 'The dream is undecided about you.'),
      ));
    } else if (tab === 'topics') {
      body.append(h('div', { class: 'topics-list' }, st.topics.map((t) => h('span', { class: 'topic-chip' }, t.replace(/_/g, ' ')))));
    } else {
      const s = st.stats;
      body.append(h('div', { class: 'record' },
        h('div', { class: 'kv' }, h('span', null, 'Date'), h('b', null, formatTime(st.time).text)),
        h('div', { class: 'kv' }, h('span', null, 'Creatures & foes slain'), h('b', null, s.kills)),
        h('div', { class: 'kv' }, h('span', null, 'Spells cast'), h('b', null, s.spellsCast)),
        h('div', { class: 'kv' }, h('span', null, 'Potions brewed'), h('b', null, s.potionsBrewed)),
        h('div', { class: 'kv' }, h('span', null, 'Pulses survived'), h('b', null, s.daysSurvived)),
        h('div', { class: 'kv' }, h('span', null, 'Places discovered'), h('b', null, `${st.visited.length}/${SETTLEMENTS.length}`)),
        h('div', { class: 'kv' }, h('span', null, 'Quests completed'), h('b', null, `${g.quests.finished().length}/${QUESTS.length}`)),
      ));
    }
  };
  render();
  return win('journal', 'Journal', body, ui);
}

// ───────────────────────── map ─────────────────────────
let mapImage: HTMLCanvasElement | null = null;
export function mapScreen(ui: UI): Screen {
  const g = ui.game;
  const size = 560;
  const cv = h('canvas', { width: size * 2, height: size * 2, class: 'map-canvas', style: `width:${size}px;height:${size}px` }) as HTMLCanvasElement;
  const ctx = cv.getContext('2d')!;
  if (!mapImage) mapImage = g.world.terrain.renderMap();
  const toMap = (x: number, z: number): [number, number] => [((x + WORLD_SIZE / 2) / WORLD_SIZE) * size, ((z + WORLD_SIZE / 2) / WORLD_SIZE) * size];
  ctx.scale(2, 2);
  ctx.drawImage(mapImage, 0, 0, size, size);
  ctx.font = '13px Georgia, serif';
  ctx.textAlign = 'center';
  for (const s of SETTLEMENTS) {
    const [mx, my] = toMap(s.center[0], s.center[1]);
    const known = g.state.visited.includes(s.id);
    ctx.fillStyle = known ? '#2a1a0a' : 'rgba(40,30,20,0.6)';
    ctx.beginPath(); ctx.arc(mx, my, known ? 4 : 3, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = known ? '#1a1008' : 'rgba(40,30,20,0.7)';
    ctx.fillText(known ? s.name : '?', mx, my - 8);
  }
  for (const t of TRAVEL_POINTS) { const [mx, my] = toMap(t.pos[0], t.pos[1]); ctx.fillStyle = '#5a3a8a'; ctx.fillText('🦋', mx + 10, my + 4); }
  ctx.font = 'italic 15px Georgia, serif'; ctx.fillStyle = 'rgba(90,34,18,0.85)';
  const labels: [string, number, number][] = [['Brinewick Strand', 0, 440], ['Redsalt Pans', 330, -10], ['The Mycelweald', -320, -60], ['The Ribspine', 0, -420], ['The Heartwound', 0, 60]];
  for (const [n, x, z] of labels) { const [mx, my] = toMap(x, z); ctx.fillText(n, mx, my); }
  const p = g.player;
  let px = p.pos.x, pz = p.pos.z, inside = '';
  if (g.currentCell.interior) {
    const out = g.world.outsideOf(g.currentCell.id);
    inside = g.currentCell.name;
    if (out) { px = out.pos[0]; pz = out.pos[1]; }
  }
  const [mx, my] = toMap(px, pz);
  ctx.save(); ctx.translate(mx, my); ctx.rotate(-p.yaw);
  ctx.fillStyle = '#c02020'; ctx.strokeStyle = '#200'; ctx.lineWidth = 1.5;
  ctx.beginPath(); ctx.moveTo(0, -9); ctx.lineTo(6, 7); ctx.lineTo(0, 3); ctx.lineTo(-6, 7); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
  const body = h('div', { class: 'map' }, cv, h('div', { class: 'map-foot' }, inside ? `You are inside ${inside}.` : `${g.world.terrain.regionAt(p.pos.x, p.pos.z).name} — ${formatTime(g.state.time).text}`, h('small', null, '  The map shows no quest markers: ask people, read your journal, follow the roads and signposts.')));
  return win('map', 'Map of Vhal', body, ui);
}

// ───────────────────────── spellbook ─────────────────────────
export function spellsScreen(ui: UI): Screen {
  const g = ui.game;
  const body = h('div', { class: 'spells' });
  const render = () => {
    clear(body);
    const ps = g.state.player, p = g.player;
    const spells = ps.spells.map((id) => spellDef(id, g.state)).filter(Boolean) as NonNullable<ReturnType<typeof spellDef>>[];
    const group = (title: string, kind: string) => {
      const list = spells.filter((s) => s.kind === kind);
      if (!list.length) return null;
      return h('div', null, h('h4', null, title), list.map((s) => {
        const day = Math.floor(g.state.time / 24);
        const info = kind === 'spell' ? `${g.magic.costOf(s)} mp` : kind === 'power' ? (g.state.powersUsed[s.id] === day ? 'used today' : 'once a day') : 'always on';
        return h('div', { class: `row ${ps.readied === s.id ? 'on' : ''}`, title: s.effects.map(effectText).join('\n'), onmouseenter: () => { ui.hovered = kind === 'ability' ? null : `spell:${s.id}`; }, onmouseleave: () => { ui.hovered = null; }, onclick: () => { if (kind !== 'ability') { ps.readied = s.id; render(); } } },
          h('span', { class: 'name' }, s.name), h('span', { class: 'school' }, kind === 'spell' ? SKILL_BY_ID[spellSchool(s)].name : ''), h('span', { class: 'v' }, info));
      }));
    };
    body.append(
      h('div', { class: 'spell-lists' }, group('Powers', 'power'), group('Spells', 'spell'), group('Abilities', 'ability')),
      h('div', { class: 'active-effects' }, h('h4', null, 'Active effects'),
        p.effects.length ? p.effects.map((e) => h('div', { class: 'kv' }, h('span', null, effectText({ effect: e.effect, magnitude: e.magnitude, duration: 0, range: 'self', attribute: e.attribute, skill: e.skill }).replace(/ on Self$/, '').replace(' (constant)', '')), h('b', null, e.remaining === Infinity ? '∞' : `${Math.ceil(e.remaining)}s`))) : h('div', { class: 'empty' }, 'None')),
      h('div', { class: 'hint keys-only' }, 'Click a spell to ready it, then press R to cast. Point at one and press 1-6 to give it a quick key.'),
    );
  };
  render();
  return win('spells', 'Spellbook', body, ui);
}

// ───────────────────────── containers & barter ─────────────────────────
export function containerScreen(ui: UI, v: ContainerView): Screen {
  const g = ui.game;
  const body = h('div', { class: 'container two-col' });
  const owned = v.owner && !g.mayTake(v.owner);
  const take = (item: string, count: number) => {
    if (owned) {
      const value = (itemDef(item, g.state)?.value ?? 1) * count;
      if (g.theft(v.owner!, value)) { /* seen */ }
    }
    const n = invRemove(v.inv, item, count);
    g.player.addItem(item, n, true);
    audio.play('pickup');
    render();
  };
  const render = () => {
    clear(body);
    const cList = h('div', { class: 'list' }, v.inv.length || v.gold ? [
      v.gold ? h('div', { class: 'row', onclick: () => { if (owned) g.theft(v.owner!, v.gold); g.player.addItem('gold', v.gold); v.setGold(0); v.gold = 0; render(); } }, h('span', { class: 'icon' }, '🪙'), h('span', { class: 'name' }, `${v.gold} tooth-coins`)) : null,
      ...v.inv.map((e) => { const d = itemDef(e.item, g.state)!; const r = h('div', { class: 'row', onclick: (ev: MouseEvent) => take(e.item, ev.shiftKey ? e.count : 1) }, h('span', { class: 'icon' }, d?.icon ?? '?'), h('span', { class: 'name' }, d?.name ?? e.item, e.count > 1 ? h('small', null, ` ×${e.count}`) : null)); if (d) tooltip(ui, r, d); return r; }),
    ] : h('div', { class: 'empty' }, 'Empty.'));
    const pList = h('div', { class: 'list' }, g.state.player.inventory.map((e) => {
      const d = itemDef(e.item, g.state)!;
      const r = h('div', { class: `row ${g.player.isEquipped(e.item) ? 'equipped' : ''}`, onclick: (ev: MouseEvent) => { if (d?.questItem) { ui.message('You should keep that.'); return; } const n = g.player.removeItem(e.item, ev.shiftKey ? e.count : 1); invAdd(v.inv, e.item, n); render(); } },
        h('span', { class: 'icon' }, d?.icon ?? '?'), h('span', { class: 'name' }, d?.name ?? e.item, e.count > 1 ? h('small', null, ` ×${e.count}`) : null));
      if (d) tooltip(ui, r, d);
      return r;
    }));
    body.append(
      h('div', { class: 'col' }, h('h4', null, v.title, owned ? h('span', { class: 'owned' }, ' (owned)') : null), cList, h('div', { class: 'row-buttons' }, btn('Take all', () => { if (v.gold) { if (owned) g.theft(v.owner!, v.gold); g.player.addItem('gold', v.gold, true); v.setGold(0); v.gold = 0; } for (const e of [...v.inv]) take(e.item, e.count); ui.pop('container'); }))),
      h('div', { class: 'col' }, h('h4', null, 'Your pack'), pList),
    );
  };
  render();
  return win('container', v.title, body, ui);
}

export function barterScreen(ui: UI, a: Actor): Screen {
  const g = ui.game;
  const d = g.dialogue;
  const mg = g.merchantGold(a);
  const body = h('div', { class: 'barter two-col' });
  const render = () => {
    clear(body);
    const ps = g.state.player;
    const sells = a.npc?.barter?.sells ?? [];
    const buys = a.npc?.barter?.buys ?? [];
    const stock = h('div', { class: 'list' }, sells.map((id) => {
      const it = itemDef(id, g.state)!;
      const price = d.buyPrice(a, it.value);
      const r = h('div', { class: `row ${ps.gold < price ? 'dim' : ''}`, onclick: () => {
        if (ps.gold < price) { ui.message('You cannot afford that.'); return; }
        ps.gold -= price; mg.gold += price; g.player.addItem(id, 1, true); g.player.exercise('mercantile', 0.3); audio.play('gold'); render();
      } }, h('span', { class: 'icon' }, it.icon), h('span', { class: 'name' }, it.name), h('span', { class: 'v' }, `${price}`));
      tooltip(ui, r, it);
      return r;
    }));
    const mine = h('div', { class: 'list' }, ps.inventory.map((e) => ({ e, it: itemDef(e.item, g.state)! })).filter(({ it }) => it && buys.includes(it.type) && !it.questItem).map(({ e, it }) => {
      const price = d.sellPrice(a, it.value);
      const r = h('div', { class: `row ${g.player.isEquipped(e.item) ? 'equipped' : ''} ${mg.gold < price ? 'dim' : ''}`, onclick: () => {
        if (mg.gold < price) { ui.message(`${a.name} cannot afford that.`); return; }
        g.player.removeItem(e.item, 1); ps.gold += price; mg.gold -= price; g.player.exercise('mercantile', 0.3); audio.play('gold'); render();
      } }, h('span', { class: 'icon' }, it.icon), h('span', { class: 'name' }, it.name, e.count > 1 ? h('small', null, ` ×${e.count}`) : null), h('span', { class: 'v' }, `${price}`));
      tooltip(ui, r, it);
      return r;
    }));
    body.append(
      h('div', { class: 'col' }, h('h4', null, `${a.name} sells`, h('small', null, ` — has ${mg.gold} coins`)), stock),
      h('div', { class: 'col' }, h('h4', null, 'You sell', h('small', null, ` — you have ${ps.gold} coins`)), mine),
    );
  };
  render();
  return win('barter', `Barter — ${a.name}`, body, ui);
}

export function trainingScreen(ui: UI, a: Actor): Screen {
  const g = ui.game;
  const body = h('div', { class: 'training' });
  const render = () => {
    clear(body);
    const ps = g.state.player;
    body.append(h('p', { class: 'hint' }, `Lessons this level: ${ps.trainedThisLevel}/5. You have ${ps.gold} coins.`),
      ...(a.npc?.training ?? []).map((s) => {
        const price = g.dialogue.buyPrice(a, g.trainingPrice(ps.skills[s]));
        return h('div', { class: 'row' }, h('span', { class: 'name' }, `${SKILL_BY_ID[s].name} (${ps.skills[s]})`), h('span', { class: 'v' }, `${price} coins`), btn('Train', () => { if (g.train(a, s)) render(); }));
      }));
  };
  render();
  return win('training', `Training — ${a.name}`, body, ui);
}

export function buySpellsScreen(ui: UI, a: Actor): Screen {
  const g = ui.game;
  const body = h('div', { class: 'buyspells' });
  const render = () => {
    clear(body);
    const ps = g.state.player;
    const list = (a.npc?.spellsForSale ?? []).filter((id) => !ps.spells.includes(id)).map((id) => spellDef(id, g.state)!).filter(Boolean);
    body.append(h('p', { class: 'hint' }, `You have ${ps.gold} coins.`), list.length ? h('div', { class: 'list' }, list.map((s) => {
      const price = g.dialogue.buyPrice(a, spellCost(s) * 4 + 10);
      return h('div', { class: `row ${ps.gold < price ? 'dim' : ''}`, title: s.effects.map(effectText).join('\n'), onclick: () => {
        if (ps.gold < price) { ui.message('You cannot afford that.'); return; }
        ps.gold -= price; ps.spells.push(s.id); audio.play('cast'); ui.message(`You have learned ${s.name}.`); render();
      } }, h('span', { class: 'name' }, s.name), h('span', { class: 'school' }, `${SKILL_BY_ID[spellSchool(s)].name} · ${g.magic.costOf(s)} mp`), h('span', { class: 'v' }, `${price}`));
    })) : h('div', { class: 'empty' }, 'You know everything they can teach.'));
  };
  render();
  return win('buyspells', `Spells — ${a.name}`, body, ui);
}

export function spellmakerScreen(ui: UI, a: Actor): Screen {
  const g = ui.game;
  const effects: EffectInstance[] = [];
  let name = '';
  const body = h('div', { class: 'spellmaker' });
  const render = () => {
    clear(body);
    const known = g.magic.knownEffects();
    const spell = { id: 'preview', name, kind: 'spell' as const, effects };
    const cost = effects.length ? spellCost(spell) : 0;
    const price = g.dialogue.buyPrice(a, cost * 6 + 20);
    const rows = effects.map((e, i) => {
      const d = EFFECT_BY_ID[e.effect];
      const num = (label: string, val: number, max: number, set: (v: number) => void) => {
        const inp = h('input', { type: 'number', min: label === 'Dur' ? 1 : 1, max, value: val, class: 'num' }) as HTMLInputElement;
        inp.addEventListener('change', () => { set(clamp(Math.round(Number(inp.value) || 1), 1, max)); render(); });
        return h('label', null, label, inp);
      };
      const rangeSel = h('select', null, d.ranges.map((r) => h('option', { value: r, selected: r === e.range }, r))) as HTMLSelectElement;
      rangeSel.addEventListener('change', () => { e.range = rangeSel.value as SpellRange; render(); });
      const attrSel = d.needsAttribute ? h('select', null, ATTRIBUTES.map((at) => h('option', { value: at.id, selected: at.id === e.attribute }, at.name))) as HTMLSelectElement : null;
      attrSel?.addEventListener('change', () => { e.attribute = attrSel.value as AttributeId; render(); });
      return h('div', { class: 'sm-row' }, h('b', null, d.name), attrSel, d.hasMagnitude ? num('Mag', e.magnitude, 100, (v) => { e.magnitude = v; }) : null, d.hasDuration ? num('Dur', Math.max(1, e.duration), 300, (v) => { e.duration = v; }) : null, h('label', null, 'Range', rangeSel), e.range === 'target' ? num('Area', e.area ?? 0, 15, (v) => { e.area = v; }) : null, btn('✕', () => { effects.splice(i, 1); render(); }));
    });
    const nameInp = h('input', { type: 'text', value: name, placeholder: 'Spell name', class: 'name-input small' }) as HTMLInputElement;
    nameInp.addEventListener('input', () => { name = nameInp.value; });
    body.append(
      h('div', { class: 'sm-known' }, h('h4', null, 'Known effects'), known.length ? known.map((id) => btn(EFFECT_BY_ID[id].name, () => { if (effects.length >= 4) return; const d = EFFECT_BY_ID[id]; effects.push({ effect: id as EffectId, magnitude: d.hasMagnitude ? 10 : 1, duration: d.hasDuration ? 10 : 0, range: d.ranges[0], attribute: d.needsAttribute ? 'strength' : undefined }); render(); }, 'small')) : h('div', { class: 'empty' }, 'Learn some spells first — you can only weave effects you already know.')),
      h('div', { class: 'sm-build' }, h('h4', null, 'Your spell'), rows.length ? rows : h('div', { class: 'empty' }, 'Add up to four effects.'), nameInp,
        h('div', { class: 'kv' }, h('span', null, 'Magicka cost'), h('b', null, cost)),
        h('div', { class: 'kv' }, h('span', null, 'Cost for you now'), h('b', null, effects.length ? g.magic.costOf(spell) : '—')),
        h('div', { class: 'kv' }, h('span', null, 'Price'), h('b', null, price)),
        btn('Create spell', () => {
          if (!effects.length) return;
          if (!name.trim()) { ui.message('Name your spell.'); return; }
          if (g.state.player.gold < price) { ui.message('You cannot afford that.'); return; }
          g.state.player.gold -= price;
          g.magic.createSpell(name.trim(), effects.map((e) => ({ ...e, duration: EFFECT_BY_ID[e.effect].hasDuration ? e.duration : 0 })));
          ui.message(`You have created ${name.trim()}.`);
          audio.play('cast', 1, 1.4);
          effects.length = 0; name = ''; render();
        }, 'primary')),
    );
  };
  render();
  return win('spellmaker', `Spellmaking — ${a.name}`, body, ui);
}

export function travelScreen(ui: UI, a: Actor): Screen {
  const g = ui.game;
  const body = h('div', { class: 'travel' }, h('p', { class: 'hint' }, 'The moth shivers its great dusty wings. Where to?'),
    (a.npc?.travel ?? []).map((t) => {
      const tp = TRAVEL_POINTS.find((x) => x.id === t.to)!;
      const price = g.dialogue.buyPrice(a, t.price);
      return h('div', { class: 'row' }, h('span', { class: 'name' }, tp.name), h('span', { class: 'v' }, `${price} coins`), btn('Fly', () => { ui.closeAll(); g.endDialogue(); g.travel(t.to, price); }));
    }));
  return win('travel', `Travel — ${a.name}`, body, ui);
}

// ───────────────────────── alchemy ─────────────────────────
export function alchemyScreen(ui: UI): Screen {
  const g = ui.game;
  const chosen: string[] = [];
  let potionName = '';
  const body = h('div', { class: 'alchemy two-col' });
  const render = () => {
    clear(body);
    if (g.player.count('mortar_pestle') <= 0) { body.append(h('div', { class: 'empty' }, 'You need a mortar and pestle.')); return; }
    const ings = g.state.player.inventory.filter((e) => itemDef(e.item, g.state)?.type === 'ingredient');
    const preview = g.magic.brewPreview(chosen);
    const vis = g.magic.visibleEffects();
    const knownKeys = new Set<string>();
    for (const id of chosen) { const d = itemDef(id, g.state)!; d.ingredientEffects!.forEach((_, i) => { if (i < vis) knownKeys.add(g.magic.effectKey(d, i)); }); }
    const nameInp = h('input', { type: 'text', value: potionName, placeholder: 'Potion name (optional)', class: 'name-input small' }) as HTMLInputElement;
    nameInp.addEventListener('input', () => { potionName = nameInp.value; });
    body.append(
      h('div', { class: 'col' }, h('h4', null, 'Ingredients'), h('div', { class: 'list' }, ings.length ? ings.map((e) => {
        const d = itemDef(e.item, g.state)!;
        const r = h('div', { class: `row ${chosen.includes(e.item) ? 'on' : ''}`, onclick: () => { const i = chosen.indexOf(e.item); if (i >= 0) chosen.splice(i, 1); else if (chosen.length < 4) chosen.push(e.item); render(); } },
          h('span', { class: 'icon' }, d.icon), h('span', { class: 'name' }, d.name, h('small', null, ` ×${e.count}`)));
        tooltip(ui, r, d);
        return r;
      }) : h('div', { class: 'empty' }, 'You carry no ingredients.'))),
      h('div', { class: 'col' }, h('h4', null, 'Mixture'),
        h('div', { class: 'slots' }, [0, 1, 2, 3].map((i) => h('div', { class: 'aslot' }, chosen[i] ? `${itemDef(chosen[i], g.state)!.icon} ${itemDef(chosen[i], g.state)!.name}` : '—'))),
        h('h4', null, 'Expected effects'),
        preview.length ? preview.map((e) => { const k = e.attribute ? `${e.effect}:${e.attribute}` : e.effect; return h('div', { class: 'kv' }, h('span', null, knownKeys.has(k) ? effectText(e).replace(/ on Self$/, '') : 'An effect you cannot yet identify')); }) : h('div', { class: 'empty' }, chosen.length < 2 ? 'Choose at least two ingredients.' : 'These share no effects.'),
        nameInp,
        btn('Brew', () => { if (chosen.length < 2) return; for (const id of chosen) if (g.player.count(id) <= 0) return; g.magic.brew([...chosen], potionName.trim() || undefined); for (let i = chosen.length - 1; i >= 0; i--) if (g.player.count(chosen[i]) <= 0) chosen.splice(i, 1); render(); }, 'primary'),
        h('p', { class: 'hint' }, `Alchemy ${Math.round(g.player.skill('alchemy'))}: you can identify ${vis} of each ingredient's 4 effects.`)),
    );
  };
  render();
  return win('alchemy', 'Alchemy', body, ui);
}

// ───────────────────────── rest, level, death, arrest ─────────────────────────
export function restScreen(ui: UI, inBed: boolean): Screen {
  const g = ui.game;
  let hours = 8;
  const body = h('div', { class: 'rest' });
  const render = () => {
    clear(body);
    const slider = h('input', { type: 'range', min: 1, max: 24, value: hours, class: 'slider' }) as HTMLInputElement;
    slider.addEventListener('input', () => { hours = Number(slider.value); label.textContent = `${hours} hour${hours > 1 ? 's' : ''}`; });
    const label = h('div', { class: 'rest-hours' }, `${hours} hour${hours > 1 ? 's' : ''}`);
    const p = g.player;
    const untilHealed = Math.max(1, Math.min(24, Math.ceil((p.maxHealth - p.health) / (p.attr('endurance') * 0.12 + 2))));
    body.append(
      h('div', { class: 'rest-time' }, formatTime(g.state.time).text),
      h('p', { class: 'hint' }, inBed ? 'A bed. Sleep here restores lucidity as well as health.' : 'You can rest anywhere, but only a bed clears the dream from your mind.'),
      label, slider,
      h('div', { class: 'row-buttons' },
        btn(inBed ? 'Sleep' : 'Rest', () => { ui.pop('rest'); ui.fade(() => g.rest(hours, inBed), 1.2); }, 'primary'),
        btn('Until healed', () => { ui.pop('rest'); ui.fade(() => g.rest(untilHealed, inBed), 1.2); }),
        btn('Cancel', () => ui.pop('rest'))),
    );
  };
  render();
  return win('rest', inBed ? 'Sleep' : 'Rest', body, ui);
}

export function levelUpScreen(ui: UI): Screen {
  const g = ui.game;
  const chosen: AttributeId[] = [];
  const body = h('div', { class: 'levelup' });
  const render = () => {
    clear(body);
    const ps = g.state.player;
    body.append(
      h('p', { class: 'level-text' }, `You dream of what you have done, and wake as something more. Level ${ps.level + 1}.`),
      h('p', { class: 'hint' }, 'Choose three attributes to raise. Practising their skills raises them further. You also gain a perk to choose on the character sheet.'),
      h('div', { class: 'attr-pick' }, ATTRIBUTES.map((a) => {
        const mult = a.id === 'luck' ? 2 : attrMultiplier(ps.attrUps[a.id] ?? 0);
        const on = chosen.includes(a.id);
        return h('div', { class: `row ${on ? 'on' : ''} ${ps.attributes[a.id] >= 100 ? 'dim' : ''}`, onclick: () => { if (on) chosen.splice(chosen.indexOf(a.id), 1); else if (chosen.length < 3 && ps.attributes[a.id] < 100) chosen.push(a.id); render(); } },
          h('span', { class: 'name' }, a.name), h('b', null, ps.attributes[a.id]), h('span', { class: 'v' }, `+${mult}`));
      })),
      btn('Confirm', () => {
        if (chosen.length < 3) return;
        applyLevelUp(ps, chosen);
        g.player.recalcMax();
        g.player.health = Math.min(g.player.maxHealth, g.player.health + healthPerLevel(ps));
        audio.play('levelup');
        ui.message(`You are now level ${ps.level}.`, 'level');
        ui.pop('levelup');
        if (g.player.levelReady()) ui.openLevelUp();
      }, 'primary'),
    );
  };
  render();
  return win('levelup', 'Level Up', body, ui, { closable: false, modal: true });
}

export function deathScreen(ui: UI): Screen {
  const g = ui.game;
  const latest = g.saves.latest();
  const body = h('div', { class: 'death' },
    h('div', { class: 'death-title' }, 'You have died.'),
    h('p', null, 'The Sleeper does not see you go. No one dreams of you.'),
    h('div', { class: 'menu-buttons' },
      latest ? btn(`Load most recent (${latest.slot})`, () => { ui.closeAll(); g.load(latest.slot); }, 'primary') : null,
      btn('Load…', () => ui.push(loadScreen(ui))),
      btn('Main menu', () => { ui.closeAll(); g.quitToMenu(); })),
  );
  return { name: 'death', el: h('div', { class: 'overlay death-overlay' }, body), modal: true };
}

export function arrestScreen(ui: UI, guard: Actor): Screen {
  const g = ui.game;
  const bounty = g.state.bounty;
  const close = () => { ui.pop('arrest'); g.endDialogue(); };
  const body = h('div', { class: 'arrest' },
    h('p', null, `“Halt, ${g.state.player.name}. You've broken Concordat law. The fine is ${bounty} coins. Pay it, or come with me to the cells.”`),
    h('div', { class: 'menu-buttons' },
      btn(`Pay ${bounty} coins`, () => { if (g.payFine()) close(); }, g.state.player.gold >= bounty ? 'primary' : 'dim'),
      btn('Go to jail', () => { close(); g.goToJail(); }),
      btn('Resist arrest', () => { close(); g.resistArrest(guard); })),
  );
  return win('arrest', guard.name, body, ui, { closable: false, modal: true, onClose: () => g.endDialogue() });
}

export function signScreen(ui: UI, lines: string[]): Screen {
  return win('sign', 'Signpost', h('div', { class: 'sign' }, lines.map((l) => h('div', { class: 'sign-line' }, l)), btn('OK', () => ui.pop('sign'))), ui);
}

export function bookScreen(ui: UI, b: BookDef, itemId?: string): Screen {
  const g = ui.game;
  let page = 0;
  const body = h('div', { class: 'book' });
  // reading a skill book for the first time teaches
  const item = itemId ? itemDef(itemId, g.state) : null;
  if (item?.skillBook && !g.state.player.readBooks.includes(item.id)) {
    g.state.player.readBooks.push(item.id);
    g.player.exercise(item.skillBook, 0);
    g.state.player.skills[item.skillBook] = Math.min(100, g.state.player.skills[item.skillBook] + 1);
    ui.message(`Reading ${b.title} teaches you something. ${SKILL_BY_ID[item.skillBook].name} +1.`, 'skill');
    audio.play('skillup');
  }
  g.quests.fire('read', b.id);
  const render = () => {
    clear(body);
    const left = b.pages[page] ?? '', right = b.pages[page + 1] ?? '';
    const pageEl = (t: string, n: number) => h('div', { class: 'page' }, n === 0 ? h('h2', null, b.title) : null, n === 0 && b.author ? h('div', { class: 'author' }, b.author) : null, t.split(/\n\s*\n/).map((p) => h('p', null, p)), h('div', { class: 'pnum' }, t ? String(n + 1) : ''));
    body.append(h('div', { class: 'pages' }, pageEl(left, page), pageEl(right, page + 1)),
      h('div', { class: 'row-buttons' }, page > 0 ? btn('◀ Prev', () => { page -= 2; render(); }) : null, page + 2 < b.pages.length ? btn('Next ▶', () => { page += 2; render(); }) : null, btn('Close', () => ui.pop('book'))));
  };
  render();
  return win('book', b.title, body, ui, { cls: 'book-win' });
}

// ───────────────────────── system menus ─────────────────────────
export function pauseScreen(ui: UI): Screen {
  const g = ui.game;
  const body = h('div', { class: 'menu-buttons' },
    btn('Resume', () => ui.pop('pause'), 'primary'),
    btn('Rest', () => { ui.pop('pause'); ui.open('rest'); }),
    btn('Save game', () => ui.push(saveScreen(ui))),
    btn('Load game', () => ui.push(loadScreen(ui))),
    btn('Settings', () => ui.push(settingsScreen(ui))),
    btn('Controls', () => ui.push(controlsScreen(ui))),
    btn('Quit to main menu', () => { if (!g.save('auto')) return; ui.closeAll(); g.quitToMenu(); }),
  );
  return win('pause', 'Paused', body, ui);
}

export function saveScreen(ui: UI): Screen {
  const g = ui.game;
  const body = h('div', { class: 'saves' });
  const render = () => {
    clear(body);
    const metas = g.saves.list();
    for (const slot of ['slot1', 'slot2', 'slot3', 'slot4', 'slot5']) {
      const m = metas.find((x) => x.slot === slot);
      body.appendChild(h('div', { class: 'row', onclick: () => { g.save(slot); render(); } }, h('span', { class: 'name' }, slot.replace('slot', 'Slot ')), h('span', { class: 'v' }, m ? `${m.name} · L${m.level} · ${g.world.cellName(m.cell)} · ${new Date(m.saved).toLocaleString()}` : 'empty')));
    }
  };
  render();
  return win('save', 'Save', body, ui);
}

export function loadScreen(ui: UI): Screen {
  const g = ui.game;
  const metas = g.saves.list();
  const body = h('div', { class: 'saves' }, metas.length ? metas.map((m) => h('div', { class: 'row', onclick: () => { ui.closeAll(); g.load(m.slot); } },
    h('span', { class: 'name' }, m.slot), h('span', { class: 'v' }, `${m.name} · Level ${m.level} · ${g.world?.cellName(m.cell) ?? m.cell} · ${formatTime(m.time).text} · ${new Date(m.saved).toLocaleString()}`))) : h('div', { class: 'empty' }, 'No saved games.'));
  return win('load', 'Load', body, ui);
}

const QUALITY_CHOICES: [string, string][] = [['auto', 'Automatic'], ['high', 'High'], ['medium', 'Medium'], ['low', 'Low']];

export function settingsScreen(ui: UI): Screen {
  const g = ui.game, s = g.settings;
  const slider = (label: string, key: 'mouseSensitivity' | 'padSensitivity' | 'renderScale' | 'fov' | 'volume' | 'viewDistance', min: number, max: number, step: number) => {
    const val = h('b', null, String(s[key]));
    const inp = h('input', { type: 'range', min, max, step, value: s[key], class: 'slider' }) as HTMLInputElement;
    inp.addEventListener('input', () => { s[key] = Number(inp.value); val.textContent = inp.value; g.applySettings(); });
    return h('div', { class: 'setting' }, h('span', null, label), inp, val);
  };
  const tick = (label: string, key: 'invertY' | 'vibration', after?: () => void) => {
    const box = h('input', { type: 'checkbox', checked: s[key] }) as HTMLInputElement;
    box.addEventListener('change', () => { s[key] = box.checked; g.applySettings(); after?.(); });
    return h('label', { class: 'setting' }, h('span', null, label), box);
  };
  const quality = h('select', null, QUALITY_CHOICES.map(([id, label]) => h('option', { value: id, selected: s.quality === id }, label))) as HTMLSelectElement;
  quality.addEventListener('change', () => { s.quality = quality.value as typeof s.quality; g.applySettings(); });
  const body = h('div', { class: 'settings' },
    slider('Mouse sensitivity', 'mouseSensitivity', 0.2, 3, 0.1),
    slider('Controller look speed', 'padSensitivity', 0.3, 2.5, 0.1),
    slider('Field of view', 'fov', 55, 100, 1),
    h('label', { class: 'setting' }, h('span', null, 'Graphics quality'), quality),
    slider('Sharpness (lower is faster)', 'renderScale', 0.5, 1.5, 0.05),
    slider('View distance', 'viewDistance', 0.5, 2, 0.1),
    slider('Volume', 'volume', 0, 1, 0.05),
    tick('Invert looking up and down', 'invertY'),
    tick('Controller vibration', 'vibration', () => g.rumble(0.6, 0.6, 200)),
  );
  return win('settings', 'Settings', body, ui);
}

export function controlsScreen(ui: UI): Screen {
  const rows: [string, string][] = [
    ['W A S D', 'Move'], ['Mouse', 'Look'], ['Shift', 'Sprint'], ['Caps Lock', 'Switch between walking and running'], ['Space', 'Jump · rise while levitating'], ['C', 'Sneak (toggle)'], ['Q', 'Autorun'],
    ['Left mouse', 'Attack — hold to charge, release to swing / draw a bow'], ['Right mouse', 'Raise your guard'], ['1-6', 'Quick keys (set them in your pack or spellbook)'], ['F', 'Draw / sheathe weapon'], ['R', 'Cast readied spell'], ['E', 'Talk, open, take, harvest'],
    ['Tab / I', 'Pack'], ['J', 'Journal'], ['M', 'Map'], ['K', 'Character'], ['P', 'Spellbook'], ['T', 'Rest'], ['F5 / F9', 'Quicksave / Quickload'], ['Esc', 'Menu'],
  ];
  const pad = ui.game.input.pad, L = (...b: PadButton[]) => b.map((x) => pad.label(x)).join(' ');
  const padRows: [string, string][] = [
    ['Left stick', 'Move. Tilt it gently to walk'], ['Right stick', 'Look'], [`Click ${L('l3')}`, 'Sprint until you let the stick go'], [L('y'), 'Jump · rise while levitating'], [L('b'), 'Sneak (toggle)'],
    [L('rt'), 'Attack. Hold to charge, release to swing or loose an arrow'], [L('lt'), 'Raise your guard'], [L('rb'), 'Cast readied spell'], [L('x'), 'Draw / sheathe weapon'], [L('a'), 'Talk, open, take, harvest'],
    [L('up', 'right', 'down', 'left'), 'Quick slots 1 to 4'], [`Hold ${L('lb')} + ${L('up', 'right')}`, 'Quick slots 5 and 6'],
    [L('view'), `Pack. ${L('lb')} and ${L('rb')} turn to the journal, map, character and spellbook`], [L('menu'), 'Menu: rest, save, load, settings'],
  ];
  const body = h('div', { class: 'controls' });
  let which = ui.game.input.device;
  const render = () => {
    clear(body).append(
      h('div', { class: 'tabs' }, ([['keys', 'Keyboard and mouse'], ['pad', 'Controller']] as const).map(([id, label]) => h('button', { class: `tab ${which === id ? 'on' : ''}`, onclick: () => { which = id; render(); } }, label))),
      ...(which === 'pad' ? padRows : rows).map(([k, v]) => h('div', { class: 'kv' }, h('span', { class: 'key' }, k), h('span', null, v))));
  };
  render();
  return win('controls', 'Controls', body, ui);
}

/** Writing a name without a keyboard. Fills in the text field it was opened from. */
export function lettersScreen(ui: UI, field: HTMLInputElement): Screen {
  let text = field.value;
  const max = field.maxLength > 0 ? field.maxLength : 32;
  const line = h('div', { class: 'letters-line' });
  const keys = h('div', { class: 'letters' });
  const show = () => {
    line.textContent = `${text}▏`;
    const cap = /(^|[\s-])$/.test(text); // names start with capitals
    for (const k of keys.querySelectorAll<HTMLElement>('.letter')) k.textContent = cap ? k.dataset.key!.toUpperCase() : k.dataset.key!;
  };
  const type = (c: string) => { if (text.length < max) text += c; show(); };
  for (const row of ['qwertyuiop', 'asdfghjkl\'', 'zxcvbnm-']) {
    keys.append(h('div', { class: 'letters-row' }, row.split('').map((c) => h('button', { class: 'btn letter', 'data-key': c, onclick: (e: MouseEvent) => type((e.currentTarget as HTMLElement).textContent!) }, c))));
  }
  keys.append(h('div', { class: 'letters-row' }, btn('Space', () => type(' ')), btn('⌫', () => { text = text.slice(0, -1); show(); }),
    btn('Done', () => { ui.pop('letters'); field.value = text; field.dispatchEvent(new Event('input', { bubbles: true })); }, 'primary')));
  show();
  return win('letters', field.placeholder || 'Write', h('div', null, line, keys), ui);
}

/** Choosing a quick slot without number keys. */
export function quickSlotScreen(ui: UI, what: string): Screen {
  const g = ui.game;
  const name = (s: string | null) => { if (!s) return '—'; const id = s.slice(s.indexOf(':') + 1); return s.startsWith('spell:') ? spellDef(id, g.state)?.name ?? '—' : g.itemName(id); };
  const body = h('div', { class: 'menu-buttons' }, g.state.player.hotbar.map((s, i) => btn(`${ui.slotName(i)}   ${name(s)}`, () => { ui.pop('quickslot'); ui.setSlot(i, what); }, s === what ? 'primary' : '')));
  return win('quickslot', `Quick slot for ${name(what)}`, body, ui);
}

export { invCount };

function an(word: string, cap = false) {
  const a = /^[aeiou]/i.test(word) ? 'an' : 'a';
  return `${cap ? a[0].toUpperCase() + a.slice(1) : a} ${word}`;
}

/** A choice window that scripts can open from anywhere (valves, objects, hooks). */
export function promptScreen(ui: UI, title: string, text: string, choices: DialogueChoice[]): Screen {
  const g = ui.game;
  const body = h('div', { class: 'prompt-win' });
  // eslint-disable-next-line prefer-const
  let self: Screen;
  const closeSelf = () => ui.remove(self);
  const show = (t: string, list: DialogueChoice[] | undefined) => {
    clear(body);
    const txt = g.dialogue.substitute(t, null);
    g.dialogue.learnFrom(txt);
    body.append(...txt.split(/\n\s*\n/).map((p) => h('p', null, p)));
    const visible = (list ?? []).filter((c) => checkAll(c.conditions));
    const box = h('div', { class: 'dlg-choices' });
    for (const c of visible) {
      box.appendChild(h('button', { class: 'btn choice', onclick: () => {
        audio.play('ui');
        run(c.actions);
        if (!ui.stack.includes(self)) return;
        if (c.response || c.choices?.length) show(c.response ?? '', c.choices);
        else closeSelf();
      } }, g.dialogue.substitute(c.text, null)));
    }
    if (!visible.length) box.appendChild(btn('Continue', () => closeSelf(), 'primary'));
    body.appendChild(box);
  };
  self = win('prompt', title, body, ui);
  show(text, choices);
  return self;
}

/** End-of-game screen. The player can keep exploring afterwards. */
export function creditsScreen(ui: UI, title: string, text: string): Screen {
  const g = ui.game, st = g.state;
  const sum = st.ledger.reduce((s, v) => s + v.weight, 0);
  const body = h('div', { class: 'credits' },
    h('div', { class: 'credits-title' }, title),
    ...text.split(/\n\s*\n/).map((p) => h('p', null, p)),
    h('div', { class: 'credits-stats' },
      h('div', { class: 'kv' }, h('span', null, 'Days on Vhal'), h('b', null, Math.floor(st.time / 24) + 1)),
      h('div', { class: 'kv' }, h('span', null, 'Verses in the Dream Ledger'), h('b', null, `${st.ledger.length} (${sum >= 0 ? '+' : ''}${sum})`)),
      h('div', { class: 'kv' }, h('span', null, 'Quests completed'), h('b', null, g.quests.finished().length)),
      h('div', { class: 'kv' }, h('span', null, 'Foes slain'), h('b', null, st.stats.kills)),
      h('div', { class: 'kv' }, h('span', null, 'Level'), h('b', null, st.player.level)),
    ),
    h('div', { class: 'credits-made' }, 'UNWAKING — made with Three.js. Every model, sound and word was generated for this game.'),
    h('div', { class: 'menu-buttons' },
      btn('Keep exploring Vhal', () => ui.pop('credits'), 'primary'),
      btn('Return to the main menu', () => { if (!g.save('auto')) return; ui.closeAll(); g.quitToMenu(); })),
  );
  return { name: 'credits', el: h('div', { class: 'overlay credits-overlay' }, body), modal: true };
}
