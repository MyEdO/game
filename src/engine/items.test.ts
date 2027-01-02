import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { armesDuSet, recomputeLoadout, ensureDefaultLoadout, tientUneArme } from './items/armesDuPorteur';
import { totalEncumbrance, maxEncumbrance, emptyArmour } from './items/charge';
import { itemFromTrappingById } from './items/gabarit';
import { damageArmour, deviatableArmourAt, endommagerLEquipementPorte } from './items/usure';
import { buildWeapon, reachIdOf, reachRankOf, isUnarmed } from './items/arme';
import { weaponHands, isOffHandEligible } from './items/maniement';
import { activeLoadout, loadoutCreate, loadoutDelete, loadoutSetActive, loadoutSetSlot } from './items/lots';
import { unarmedWeapon } from './items/mainsNues';
import { itemLabel, customTrapping } from './items/don';
import { wornArmourPoints } from './items/armure';
import { isWearable } from './items/port';
import { lacherLArme } from './items/lacher';
import { porteeDeTir } from './items/munitions';
import { prisesEntieres, retirerLesUnites } from './items/inventaire';
import { LOCALISATIONS_DE_COUP, type Combatant, type ItemInstance, type Weapon } from './types';
import type { FaitDObjet } from './faits';
import type { Mutation } from './corruption';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const SOURCE = { book: 'livre-de-base', page: 294 };
const CAT = catalogueDeTest({
  'trappings.json': [{
    id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee', subType: null,
    availability: null, qualities: [], price: null, source: SOURCE, unarmed: true,
    damage: { plusBF: true, flat: 0 },
  }],
  'weaponGroups.json': [
    { id: 'deux-mains', type: 'weaponGroups', label: 'Deux-mains', icon: 'objet/arme', kind: 'weapon', combat: 'melee', deuxMains: true, source: SOURCE },
    { id: 'machine-de-guerre', type: 'weaponGroups', label: 'Machine de guerre', icon: 'objet/canon', kind: 'weapon', combat: 'distance', meleeParLaForce: true, source: SOURCE },
  ],
  'qualities.json': [
    {
      id: 'leger', type: 'qualities', label: 'Léger', polarite: 'atout', subType: 'objet',
      desc: 'Léger', capabilities: { encDelta: -1 }, source: SOURCE,
    },
    {
      id: 'volumineux', type: 'qualities', label: 'Volumineux', polarite: 'defaut', subType: 'objet',
      desc: 'Volumineux', capabilities: { encDelta: 1, encPorteeUn: true }, source: SOURCE,
    },
    {
      id: 'incassable', type: 'qualities', label: 'Incassable', polarite: 'atout', subType: 'arme',
      desc: 'Incassable', capabilities: { unbreakable: true }, source: SOURCE,
    },
    {
      id: 'pistolet', type: 'qualities', label: 'Pistolet', polarite: 'atout', subType: 'arme',
      desc: 'Pistolet', capabilities: { canFireWhileEngaged: true }, source: SOURCE,
    },
    {
      id: 'defensive', type: 'qualities', label: 'Défensive', polarite: 'atout', subType: 'arme',
      desc: 'Défensive', capabilities: { bonusDOpposition: 1 }, source: SOURCE,
    },
    {
      id: 'servie', type: 'qualities', label: 'Servie', polarite: 'defaut', subType: 'arme',
      desc: 'Servie', capabilities: { posteServi: true }, source: SOURCE,
    },
  ],
  'talents.json': [{
    id: 'maniement-de-deux-armes', type: 'talents', label: 'Maniement de deux armes', max: 2,
    combat: { attackModes: ['dual-wield'] }, source: SOURCE,
  }],
});
const resoudreObjet = (id: string) => entreeDe('trappings', id, CAT);

const item = (o: Partial<ItemInstance>): ItemInstance =>
  ({ uid: 'u', label: 'x', kind: 'misc', qualities: [], enc: 0, equipped: false, ...o }) as ItemInstance;

describe('itemLabel — id STABLE → libellé FR (jamais l’id brut)', () => {
  it('objet CUSTOM (hors-base, sans trappingId) : repli sur le nom libre', () => {
    expect(itemLabel(customTrapping('Fiole de sang', idsDeTest), CAT)).toBe('Fiole de sang');
  });
});

describe('weaponHands (latéralité)', () => {
  const it_ = (p: Partial<ItemInstance>): ItemInstance =>
    ({ uid: 'w', label: 'X', kind: 'melee', qualities: [], enc: 0, equipped: false, ...p } as ItemInstance);

  it('`hands` posé fait foi', () => {
    expect(weaponHands(it_({ label: 'Hallebarde', subType: "Armes d'hast", hands: 2 }), undefined, CAT)).toBe(2);
    expect(weaponHands(it_({ label: 'Epee', subType: 'Base', hands: 1 }), undefined, CAT)).toBe(1);
  });
  it('fallback sans `hands` typé : Groupe Deux-mains (subType)', () => {
    expect(weaponHands(it_({ label: 'Espadon', subType: 'deux-mains' }), undefined, CAT)).toBe(2); // id de Groupe
    expect(weaponHands(it_({ label: 'Epee', subType: 'Base' }), undefined, CAT)).toBe(1);
  });
});

describe('mutateurs de loadout (purs)', () => {
  const w = (uid: string, name: string, p: Partial<ItemInstance> = {}): ItemInstance =>
    ({ uid, label: name, kind: 'melee', qualities: [], enc: 1, equipped: true, hands: 1, ...p } as ItemInstance);
  const hero = (items: ItemInstance[]): Combatant =>
    ({ conditions: [], skills: [], id: 'h', label: 'H', camp: 'groupe', items, loadouts: [], activeLoadoutId: undefined } as unknown as Combatant);

  it('loadoutCreate ajoute un loadout vide et le rend actif', () => {
    const c = hero([w('e', 'Epee')]);
    const id = loadoutCreate(c);
    const lo = c.loadouts!.find((l) => l.id === id)!;
    expect(lo.main).toBeUndefined();
    expect(lo.secondaire).toBeUndefined();
    expect(c.activeLoadoutId).toBe(id);
  });

  it('loadoutSetSlot pose une arme ; une arme 2 mains en main vide le slot secondaire', () => {
    const c = hero([w('h2', 'Hallebarde', { hands: 2 }), w('b', 'Bouclier')]);
    const id = loadoutCreate(c);
    loadoutSetSlot(c, id, 'secondaire', 'b', CAT);
    loadoutSetSlot(c, id, 'main', 'h2', CAT); // 2 mains → secondaire effacé
    const lo = c.loadouts!.find((l) => l.id === id)!;
    expect(lo.main).toBe('h2');
    expect(lo.secondaire).toBeUndefined();
  });

  it('loadoutSetSlot(slot, null) vide le slot', () => {
    const c = hero([w('e', 'Epee')]);
    const id = loadoutCreate(c);
    loadoutSetSlot(c, id, 'main', 'e', CAT);
    loadoutSetSlot(c, id, 'main', null, CAT);
    expect(c.loadouts!.find((l) => l.id === id)!.main).toBeUndefined();
  });

  it('loadoutSetActive (ignore un id invalide)', () => {
    const c = hero([w('e', 'Epee')]);
    const id = loadoutCreate(c);
    loadoutCreate(c); // actif = le 2e
    loadoutSetActive(c, id);
    expect(c.activeLoadoutId).toBe(id);
    loadoutSetActive(c, 'inconnu');
    expect(c.activeLoadoutId).toBe(id);
  });

  it('loadoutDelete : supprime ; si actif, bascule sur le 1er restant', () => {
    const c = hero([w('e', 'Epee')]);
    const a = loadoutCreate(c);
    const b = loadoutCreate(c); // actif = b
    loadoutDelete(c, b);
    expect(c.loadouts!.map((l) => l.id)).toEqual([a]);
    expect(c.activeLoadoutId).toBe(a);
  });

  it('loadoutSetSlot : une même arme ne peut occuper les DEUX mains (déplacée, pas dupliquée)', () => {
    const c = hero([w('e', 'Epee'), w('d', 'Dague')]);
    const id = loadoutCreate(c);
    loadoutSetSlot(c, id, 'secondaire', 'e', CAT); // Épée en 2nde
    loadoutSetSlot(c, id, 'main', 'e', CAT); // puis en principale → retirée de la 2nde
    const lo = c.loadouts!.find((l) => l.id === id)!;
    expect(lo.main).toBe('e');
    expect(lo.secondaire).toBeUndefined();
  });
});

describe('isOffHandEligible (LDB 14 l.136 — main secondaire)', () => {
  const melee = (hands: 1 | 2): ItemInstance =>
    ({ uid: 'm', label: 'X', kind: 'melee', qualities: [], enc: 1, equipped: true, hands } as ItemInstance);

  it('mêlée à une main → éligible ; à deux mains → exclue', () => {
    expect(isOffHandEligible(melee(1), CAT)).toBe(true);
    expect(isOffHandEligible(melee(2), CAT)).toBe(false);
  });
});

describe('activeLoadout', () => {
  const base = (over: Partial<Combatant>): Combatant =>
    ({ conditions: [], skills: [], id: 'h', label: 'H', camp: 'groupe', items: [], ...over } as unknown as Combatant);

  it('aucun loadout → null (chemin legacy)', () => {
    expect(activeLoadout(base({}))).toBeNull();
  });
  it('renvoie le loadout actif par id', () => {
    const c = base({ loadouts: [{ id: 'a' }, { id: 'b' }], activeLoadoutId: 'b' });
    expect(activeLoadout(c)?.id).toBe('b');
  });
  it('id inconnu → 1er loadout (repli)', () => {
    const c = base({ loadouts: [{ id: 'a' }], activeLoadoutId: 'zzz' });
    expect(activeLoadout(c)?.id).toBe('a');
  });
});

describe('recomputeLoadout piloté par loadout', () => {
  const heroWith = (items: ItemInstance[], lo?: { loadouts: any[]; activeLoadoutId: string }): Combatant =>
    (blessuresSurLeProfil({ id: 'h', label: 'H', camp: 'groupe', characteristics: { force: 30, endurance: 30 } as any, items,
       talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: elanFixe(0), ...lo }) as unknown as Combatant);
  const w = (uid: string, name: string, p: Partial<ItemInstance> = {}): ItemInstance =>
    ({ uid, label: name, kind: 'melee', qualities: [], enc: 1, equipped: true, ...p } as ItemInstance);

  it('loadout 1 main + bouclier → 2 armes taguées main/secondaire, SANS Mains nues (set armé, #1348)', () => {
    const epee = w('e', 'Epee', { subType: 'Base', hands: 1 });
    const bouc = w('b', 'Bouclier', { subType: 'Base', hands: 1, qualities: [{ id: 'defensive' }] });
    const c = heroWith([epee, bouc], { loadouts: [{ id: 'l1', name: 'EB', main: 'e', secondaire: 'b' }], activeLoadoutId: 'l1' });
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((x) => [x.label, x.hand])).toEqual([
      ['Epee', 'main'], ['Bouclier', 'secondaire'],
    ]);
  });

  it('loadout arme 2 mains → slot secondaire ignoré', () => {
    const halle = w('h', 'Hallebarde', { subType: "Armes d'hast", hands: 2 });
    const bouc = w('b', 'Bouclier', { subType: 'Base', hands: 1 });
    const c = heroWith([halle, bouc], { loadouts: [{ id: 'l', name: 'H', main: 'h', secondaire: 'b' }], activeLoadoutId: 'l' });
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((x) => x.label)).toEqual(['Hallebarde']); // set armé : pas de Mains nues (#1348)
  });

  it('auto-prune : un slot référençant une arme absente (vendue/transférée) est vidé', () => {
    const c = heroWith([w('e', 'Epee', { subType: 'Base', hands: 1 })], { loadouts: [{ id: 'l', name: 'L', main: 'e', secondaire: 'disparu' }], activeLoadoutId: 'l' });
    recomputeLoadout(c, CAT);
    const lo = c.loadouts!.find((l) => l.id === 'l')!;
    expect(lo.main).toBe('e');
    expect(lo.secondaire).toBeUndefined(); // 'disparu' nettoyé
  });

  it('sans loadout : recompute AUTO-GÉNÈRE un loadout par défaut (un seul modèle, plus de « toutes équipées »)', () => {
    const a = w('a', 'A', { subType: 'Base', hands: 1, damage: { plusBF: true, flat: 4 } });
    const b = w('b', 'B', { subType: 'Base', hands: 1, damage: { plusBF: true, flat: 0, bare: true } });
    const c = heroWith([a, b]);
    recomputeLoadout(c, CAT);
    expect((c.loadouts ?? []).length).toBeGreaterThanOrEqual(1); // loadout créé à la volée
    expect(c.weapons.map((x) => [x.label, x.hand])).toEqual([['A', 'main']]);
  });
});

describe('warMachineResolveChar (DÉRIVÉ, via recomputeLoadout) — bélier → Force (ADE II 29 l.124)', () => {
  const heroWith = (items: ItemInstance[], lo?: { loadouts: any[]; activeLoadoutId: string }): Combatant =>
    (blessuresSurLeProfil({ id: 'h', label: 'H', camp: 'groupe', characteristics: { force: 30, endurance: 30 } as any, items,
       talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: elanFixe(0), ...lo }) as unknown as Combatant);
  const w = (uid: string, name: string, p: Partial<ItemInstance> = {}): ItemInstance =>
    ({ uid, label: name, kind: 'melee', qualities: [], enc: 1, equipped: true, ...p } as ItemInstance);

  it('arme de MÊLÉE du Groupe machine-de-guerre (le bélier) → resolveChar Force', () => {
    const belier = w('bel', 'Bélier', { kind: 'melee', weaponGroup: 'machine-de-guerre', hands: 2 });
    const c = heroWith([belier], { loadouts: [{ id: 'l', name: 'B', main: 'bel' }], activeLoadoutId: 'l' });
    recomputeLoadout(c, CAT);
    expect(c.weapons.find((x) => x.label === 'Bélier')?.resolveChar).toBe('force');
  });

  it('arme à DISTANCE du même Groupe (Baliste ADE II) → PAS de resolveChar (Projectiles normal)', () => {
    const baliste = w('bal', 'Baliste', { kind: 'distance', weaponGroup: 'machine-de-guerre', hands: 2 });
    const c = heroWith([baliste], { loadouts: [{ id: 'l', name: 'BA', main: 'bal' }], activeLoadoutId: 'l' });
    recomputeLoadout(c, CAT);
    expect(c.weapons.find((x) => x.label === 'Baliste')?.resolveChar).toBeUndefined();
  });

  it('arme de mêlée HORS Groupe machine-de-guerre → jamais de resolveChar (non-régression)', () => {
    const epee = w('e', 'Epee', { kind: 'melee', subType: 'base', hands: 1 });
    const c = heroWith([epee], { loadouts: [{ id: 'l', name: 'E', main: 'e' }], activeLoadoutId: 'l' });
    recomputeLoadout(c, CAT);
    expect(c.weapons.find((x) => x.label === 'Epee')?.resolveChar).toBeUndefined();
  });
});

describe('machine de guerre (capacité `posteServi` — ADE II 29 l.124) : jamais en loadout SOLO', () => {
  const heroWith = (items: ItemInstance[], lo?: { loadouts: any[]; activeLoadoutId: string }): Combatant =>
    (blessuresSurLeProfil({ id: 'h', label: 'H', camp: 'groupe', characteristics: { force: 30, endurance: 30 } as any, items,
       talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: elanFixe(0), ...lo }) as unknown as Combatant);

  it('item hors `armes-de-siege` mais portant une Qualité `posteServi` : même veto (non-régression sur les armes ordinaires)', () => {
    const engin = { uid: 'x', label: 'Engin', kind: 'melee', qualities: [{ id: 'servie', value: 4 }], enc: 1, equipped: true, hands: 1 } as unknown as ItemInstance;
    const c = heroWith([engin], { loadouts: [{ id: 'l', main: 'x' }], activeLoadoutId: 'l' });
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.label)).not.toContain('Engin');
  });

  it('arme ORDINAIRE (ni armes-de-siege, ni Qualité `posteServi`) : non-régression, dérivée normalement', () => {
    const epee = { uid: 'e', label: 'Epee', kind: 'melee', subType: 'base', qualities: [], enc: 1, equipped: true, hands: 1, damage: { plusBF: true, flat: 4 } } as unknown as ItemInstance;
    const c = heroWith([epee], { loadouts: [{ id: 'l', main: 'e' }], activeLoadoutId: 'l' });
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.label)).toContain('Epee');
  });
});

describe('ensureDefaultLoadout', () => {
  const w = (uid: string, name: string, p: Partial<ItemInstance> = {}): ItemInstance =>
    ({ uid, label: name, kind: 'melee', qualities: [], enc: 1, equipped: true, damage: { plusBF: true, flat: 4 }, ...p } as ItemInstance);
  const hero = (items: ItemInstance[]): Combatant =>
    ({ conditions: [], skills: [], id: 'h', label: 'H', camp: 'groupe', items } as unknown as Combatant);

  it('crée « Set I » = meilleure arme de mêlée en main, bouclier en secondaire', () => {
    const c = hero([
      w('e', 'Epee', { subType: 'Base', hands: 1, damage: { plusBF: true, flat: 4 } }),
      w('b', 'Bouclier', { subType: 'Base', hands: 1, damage: { plusBF: true, flat: 0, bare: true }, shield: true }),
    ]);
    ensureDefaultLoadout(c, CAT);
    const lo = c.loadouts![0]; // 1er set = mêlée
    expect(lo.main).toBe('e');
    expect(lo.secondaire).toBe('b');
    expect(c.activeLoadoutId).toBe(lo.id);
  });

  it('un bouclier n’est à la main principale que faute de toute autre arme de mêlée', () => {
    const bouclier = w('b', 'Bouclier', { hands: 1, damage: { plusBF: true, flat: 5 }, shield: true });
    const mains = (items: ItemInstance[]) => { const c = hero(items); ensureDefaultLoadout(c, CAT); return [c.loadouts![0].main, c.loadouts![0].secondaire]; };
    expect(mains([bouclier, w('d', 'Dague', { hands: 1, damage: { plusBF: true, flat: 2 } })])).toEqual(['d', 'b']);
    expect(mains([bouclier])).toEqual(['b', undefined]);
  });

  it('sa main secondaire ne prend une arme que Défensive, ou s’il attaque de ses deux armes (LDB 14 l.134-138 ; LDB 10 l.763-769)', () => {
    const pistolet = (uid: string) => w(uid, uid, { kind: 'distance', subType: 'poudre-noire', hands: 1, qualities: [{ id: 'pistolet' }] });
    const armes = () => [w('e', 'Epee', { hands: 1 }), w('d', 'Dague', { hands: 1, damage: { plusBF: true, flat: 2 } }), pistolet('p1'), pistolet('p2')];
    const secondaires = (c: Combatant) => { ensureDefaultLoadout(c, CAT); return c.loadouts!.map((l) => [l.main, l.secondaire]); };
    expect(secondaires(hero(armes()))).toEqual([['e', undefined], ['p1', undefined]]);
    expect(secondaires(hero([...armes(), w('g', 'Main gauche', { hands: 1, damage: { plusBF: true, flat: 1 }, qualities: [{ id: 'defensive' }] })]))).toEqual([['e', 'g'], ['p1', undefined]]);
    expect(secondaires({ ...hero(armes()), talents: [{ talentId: 'maniement-de-deux-armes', times: 1 }] } as Combatant)).toEqual([['e', 'd'], ['p1', 'p2']]);
  });

  it('un porteur d’arme a deux sets : le 2nd porte la 1re arme à distance (sinon vide)', () => {
    const c = hero([
      w('e', 'Epee', { subType: 'Base', hands: 1 }),
      w('arc', 'Arc', { kind: 'distance', subType: 'Arc', hands: 2, equipped: true, damage: { plusBF: false, flat: 9 } }),
    ]);
    ensureDefaultLoadout(c, CAT);
    expect(c.loadouts!).toHaveLength(2);
    expect(c.loadouts![1].main).toBe('arc'); // 2nd set = distance
    const soloMelee = hero([w('e', 'Epee', { subType: 'Base', hands: 1 })]);
    ensureDefaultLoadout(soloMelee, CAT);
    expect(soloMelee.loadouts!.map((l) => l.main)).toEqual(['e', undefined]);
  });

  it('sans aucune arme, un seul set, vide', () => {
    const c = hero([]);
    ensureDefaultLoadout(c, CAT);
    expect([c.loadouts!.map((l) => armesDuSet(c, l, CAT)), c.activeLoadoutId]).toEqual([[[]], c.loadouts![0].id]);
  });

  it('héros sans arme distance équipée : actif = Set I ; sans mêlée : actif = Set II', () => {
    const c = hero([w('arc', 'Arc', { kind: 'distance', subType: 'Arc', hands: 2, equipped: true, damage: { plusBF: false, flat: 9 } })]);
    ensureDefaultLoadout(c, CAT);
    expect(c.activeLoadoutId).toBe(c.loadouts![1].id); // pas de mêlée → actif = 2nd set (distance)
  });

  it('idempotent : ne recrée pas si loadouts déjà présents', () => {
    const c = hero([w('e', 'Epee', { subType: 'Base', hands: 1 })]);
    c.loadouts = [{ id: 'x', main: 'e' }];
    c.activeLoadoutId = 'x';
    ensureDefaultLoadout(c, CAT);
    expect(c.loadouts).toHaveLength(1);
    expect(c.activeLoadoutId).toBe('x');
  });
});

describe('items — recomputeLoadout / encombrement', () => {
  it('recomputeLoadout dérive armes ET armure actives des objets ÉQUIPÉS', () => {
    const c = {
      conditions: [], skills: [], characteristics: { force: 30, endurance: 30 },
      items: [
        item({ label: 'Hache', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true }),
        item({ label: 'Plastron', kind: 'armor', pa: 2, locs: ['corps'], equipped: true }),
        item({ label: 'Casque rangé', kind: 'armor', pa: 3, locs: ['tete'], equipped: false }),
      ],
    } as unknown as Combatant;
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.label)).toContain('Hache');
    expect(c.weapons.map((w) => w.label)).not.toContain('Mains nues'); // set armé de la Hache (#1348)
    expect(c.armour.corps).toBe(2); // armure équipée appliquée à sa localisation
    expect(c.armour.tete).toBe(0); // l'armure NON équipée ne compte pas
  });
  it('recomputeLoadout propage la TEINTE d’un objet légendaire au Weapon actif (rendu recoloré)', () => {
    const c = { conditions: [], skills: [], items: [item({ uid: 'lame', label: 'Lame du Crépuscule', kind: 'melee', damage: { plusBF: true, flat: 5 }, equipped: true, teinte: 'aethyrique' })] } as unknown as Combatant;
    recomputeLoadout(c, CAT);
    expect(c.weapons.find((w) => w.uid === 'lame')?.teinte).toBe('aethyrique');
    expect(c.weapons.find((w) => w.builtinId === 'mains-nues')?.teinte).toBeUndefined();
  });
  it("totalEncumbrance somme l'encombrement de tous les objets portés", () => {
    const c = { skills: [], items: [item({ enc: 2 }), item({ enc: 3 }), item({ enc: 0 })] } as unknown as Combatant;
    expect(totalEncumbrance(c, CAT)).toBe(5);
  });
  it('totalEncumbrance : la monnaie personnelle (Bourse) ajoute 1 Enc / 200 PIÈCES (LDB 61 l.29) — le NOMBRE de pièces, pas leur valeur en sous', () => {
    const bourse200 = { skills: [], items: [item({ enc: 0, money: { gold: 0, silver: 0, brass: 200 } })] } as unknown as Combatant;
    expect(totalEncumbrance(bourse200, CAT)).toBe(1);
    const bourse199 = { skills: [], items: [item({ enc: 0, money: { gold: 0, silver: 0, brass: 199 } })] } as unknown as Combatant;
    expect(totalEncumbrance(bourse199, CAT)).toBe(0);
    const bourse400 = { skills: [], items: [item({ enc: 0, money: { gold: 0, silver: 0, brass: 400 } })] } as unknown as Combatant;
    expect(totalEncumbrance(bourse400, CAT)).toBe(2);
    // mêlées de pièces réparties sur les 3 dénominations : le compte total de pièces prime, pas la valeur.
    const mixed = { skills: [], items: [item({ enc: 0, money: { gold: 100, silver: 150, brass: 150 } })] } as unknown as Combatant; // 400 pièces
    expect(totalEncumbrance(mixed, CAT)).toBe(2);
  });
  it('amputation de main : arme à deux mains exclue de la dotation ; Merveille PORTÉE la rétablit (LDB 18 l.261 / 73)', () => {
    const c = {
      conditions: [], skills: [], characteristics: { force: 30, endurance: 30 },
      traumas: [{ label: 'Main', location: 'brasD', ops: [{ op: 'maxWeaponHands', hands: 1 }], prosthesis: [{ id: 'merveille-d-ingenierie', cancels: 'all' }] }],
      items: [item({ label: 'Espadon', kind: 'melee', damage: { plusBF: true, flat: 5 }, subType: 'deux-mains', equipped: true })],
    } as unknown as Combatant;
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.label)).not.toContain('Espadon'); // pas d'arme à 2 mains avec une main amputée
    c.items!.push(item({ trappingId: 'merveille-d-ingenierie', label: "Merveille d'ingénierie", subType: 'protheses', equipped: true }));
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.label)).toContain('Espadon'); // prothèse portée → arme à 2 mains de nouveau utilisable
  });

  it('amputation de main : loadout Arc (2 mains) exclu → Mains nues ; loadout Arbalète de poing (1 main) utilisable', () => {
    const c = {
      conditions: [], skills: [], characteristics: { force: 30, endurance: 30 },
      traumas: [{ label: 'Main', location: 'brasD', ops: [{ op: 'maxWeaponHands', hands: 1 }] }],
      items: [
        item({ uid: 'arc', label: 'Arc long', kind: 'distance', subType: 'Arc', hands: 2, equipped: true }),
        item({ uid: 'arb', label: 'Arbalète de poing', kind: 'distance', subType: 'Arbalète', hands: 1, equipped: true }),
      ],
      loadouts: [{ id: 'larc', name: 'Arc', main: 'arc' }, { id: 'larb', name: 'Arbalète', main: 'arb' }],
      activeLoadoutId: 'larc',
    } as unknown as Combatant;
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.label)).toEqual(['Mains nues']); // Arc à 2 mains exclu par l'amputation
    c.activeLoadoutId = 'larb';
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.label)).toContain('Arbalète de poing'); // 1 main → utilisable
  });
  it('amputation de la main SECONDAIRE (brasG) : le bouclier (slot secondaire) tombe ; l’arme directrice reste (LDB 18)', () => {
    const c = {
      conditions: [], skills: [], characteristics: { force: 30, endurance: 30 },
      traumas: [{ label: 'Main', location: 'brasG', ops: [{ op: 'maxWeaponHands', hands: 1 }] }],
      items: [
        item({ uid: 'ep', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true }),
        item({ uid: 'bo', trappingId: 'bouclier', label: 'Bouclier', kind: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [{ id: 'protectrice', value: 1 }, { id: 'defensive' }], equipped: true }),
      ],
      loadouts: [{ id: 'l1', name: 'Épée+Bouclier', main: 'ep', secondaire: 'bo' }],
      activeLoadoutId: 'l1',
    } as unknown as Combatant;
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.label)).toContain('Épée');
    expect(c.weapons.map((w) => w.trappingId)).not.toContain('bouclier'); // main secondaire amputée → impossible de tenir le bouclier
  });
  it('amputation de la main DIRECTRICE (brasD) : arme directrice conservée (−20, adaptation) ; la 2e arme (slot secondaire) tombe', () => {
    const c = {
      conditions: [], skills: [], characteristics: { force: 30, endurance: 30 },
      traumas: [{ label: 'Main', location: 'brasD', ops: [{ op: 'maxWeaponHands', hands: 1 }] }],
      items: [
        item({ uid: 'ep', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true }),
        item({ uid: 'da', label: 'Dague', kind: 'melee', damage: { plusBF: true, flat: 0, bare: true }, equipped: true }),
      ],
      loadouts: [{ id: 'l1', name: 'Deux armes', main: 'ep', secondaire: 'da' }],
      activeLoadoutId: 'l1',
    } as unknown as Combatant;
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.label)).toContain('Épée'); // conservée (il reste une main)
    expect(c.weapons.map((w) => w.label)).not.toContain('Dague'); // une seule main fonctionnelle → la 2e arme tombe
  });
  it('amputation des DEUX mains : Mains nues seulement', () => {
    const c = {
      conditions: [], skills: [], characteristics: { force: 30, endurance: 30 },
      traumas: [
        { label: 'Main', location: 'brasD', ops: [{ op: 'maxWeaponHands', hands: 1 }] },
        { label: 'Main', location: 'brasG', ops: [{ op: 'maxWeaponHands', hands: 1 }] },
      ],
      items: [item({ uid: 'ep', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true })],
      loadouts: [{ id: 'l1', name: 'X', main: 'ep' }],
      activeLoadoutId: 'l1',
    } as unknown as Combatant;
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.label)).toEqual(['Mains nues']);
  });
  it('auto-prune : un slot pointant vers une arme DÉTRUITE (Incident de Tir / usure) est vidé', () => {
    const c = {
      conditions: [], skills: [], characteristics: { force: 30, endurance: 30 },
      items: [item({ uid: 'ep', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true, destroyed: true })],
      loadouts: [{ id: 'l1', name: 'X', main: 'ep' }],
      activeLoadoutId: 'l1',
    } as unknown as Combatant;
    recomputeLoadout(c, CAT);
    expect(c.loadouts![0].main).toBeUndefined(); // slot vidé (l'arme détruite n'est plus tenable)
    expect(c.weapons.map((w) => w.label)).toEqual(['Mains nues']);
  });
  it('Merveille d’ingénierie (cancels all) sur la main secondaire amputée : le bouclier reste utilisable (LDB 73)', () => {
    const c = {
      conditions: [], skills: [], characteristics: { force: 30, endurance: 30 },
      traumas: [{ label: 'Main', location: 'brasG', ops: [{ op: 'maxWeaponHands', hands: 1 }], prosthesis: [{ id: 'merveille-d-ingenierie', cancels: 'all' }] }],
      items: [
        item({ uid: 'ep', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true }),
        item({ uid: 'bo', trappingId: 'bouclier', label: 'Bouclier', kind: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [{ id: 'protectrice', value: 1 }], equipped: true }),
        item({ trappingId: 'merveille-d-ingenierie', label: "Merveille d'ingénierie", subType: 'protheses', equipped: true }),
      ],
      loadouts: [{ id: 'l1', name: 'X', main: 'ep', secondaire: 'bo' }],
      activeLoadoutId: 'l1',
    } as unknown as Combatant;
    recomputeLoadout(c, CAT);
    expect(c.weapons.map((w) => w.trappingId)).toContain('bouclier'); // prothèse « tout » → main rétablie, bouclier de nouveau tenu
  });
  it('prothèse PORTÉE = Enc 0 ; possédée mais non portée = son Enc (LDB 73)', () => {
    const worn = { skills: [], items: [item({ label: 'Fausse jambe', subType: 'protheses', enc: 2, equipped: true })] } as unknown as Combatant;
    expect(totalEncumbrance(worn, CAT)).toBe(0);
    const carried = { skills: [], items: [item({ label: 'Fausse jambe', subType: 'protheses', enc: 2, equipped: false })] } as unknown as Combatant;
    expect(totalEncumbrance(carried, CAT)).toBe(2);
  });
  it("maxEncumbrance = Bonus de Force + Bonus d'Endurance (LDB)", () => {
    expect(maxEncumbrance({ conditions: [], skills: [], characteristics: { force: 35, endurance: 42 } } as unknown as Combatant, CAT)).toBe(3 + 4);
  });

  it('totalEncumbrance : une armure ÉQUIPÉE (portée) compte −1 ; arme tenue et armure rangée non (LDB Enc. l.22)', () => {
    const c = {
      skills: [], items: [
        item({ label: 'Armure de cuir', kind: 'armor', enc: 1, equipped: true }), // portée → 0
        item({ label: 'Cotte de mailles', kind: 'armor', enc: 2, equipped: true }), // portée → 1
        item({ label: 'Plastron rangé', kind: 'armor', enc: 2, equipped: false }), // rangé → 2
        item({ label: 'Épée', kind: 'melee', enc: 1, equipped: true }), // tenue, non « portée » → 1
      ],
    } as unknown as Combatant;
    expect(totalEncumbrance(c, CAT)).toBe(0 + 1 + 2 + 1);
  });
  it('itemFromTrappingById : trapping inconnu → null', () => {
    expect(itemFromTrappingById('objet-totalement-imaginaire-xyz', idsDeTest, undefined, undefined, CAT)).toBeNull();
  });
});

describe('isWearable — objet PORTABLE sur le corps (#640, LDB 61 l.21 / LDB 73)', () => {
  it('une armure est toujours portable', () => {
    expect(isWearable(item({ kind: 'armor' }))).toBe(true);
  });
  it('misc « vêtements et accessoires » (bijoux/vêtements) et « prothèses » sont portables', () => {
    expect(isWearable(item({ kind: 'misc', subType: 'vetements-et-accessoires' }))).toBe(true);
    expect(isWearable(item({ kind: 'misc', subType: 'protheses' }))).toBe(true);
  });
  it('misc TRANSPORTÉ (outils, sacs, possessions diverses) n’est PAS portable — pas d’exploit d’Encombrement', () => {
    expect(isWearable(item({ kind: 'misc', subType: 'outils-et-necessaires' }))).toBe(false);
    expect(isWearable(item({ kind: 'misc', subType: 'sacs-et-contenants' }))).toBe(false);
    expect(isWearable(item({ kind: 'misc', subType: 'possessions-diverses' }))).toBe(false);
  });
});

describe('totalEncumbrance — qualités d’artisanat (LDB 60 l.18/62)', () => {
  const enc = (items: ItemInstance[]) => totalEncumbrance({ skills: [], items } as unknown as Combatant, CAT);
  it('Léger réduit l’Enc de 1 (plancher 0)', () => {
    expect(enc([item({ kind: 'misc', enc: 2, qualities: [{ id: 'leger' }] })])).toBe(1);
    expect(enc([item({ kind: 'misc', enc: 1, qualities: [{ id: 'leger' }] })])).toBe(0);
  });
  it('Volumineux augmente l’Enc de 1 (objet NON porté)', () => {
    expect(enc([item({ kind: 'melee', enc: 2, qualities: [{ id: 'volumineux' }] })])).toBe(3);
  });
  it('armure portée : -1 (existant) ; Volumineux porté = Enc 1 ; Léger porté cumule (l.62)', () => {
    expect(enc([item({ kind: 'armor', enc: 2, equipped: true })])).toBe(1); // 2-1 (inchangé)
    expect(enc([item({ kind: 'armor', enc: 2, equipped: true, qualities: [{ id: 'volumineux' }] })])).toBe(1); // forcé à 1
    expect(enc([item({ kind: 'armor', enc: 3, equipped: true, qualities: [{ id: 'leger' }] })])).toBe(1); // (3-1)-1 = 1
  });
});

describe('Dégâts d’armure (LDB 63 l.19-21)', () => {
  const heroWith = (items: ItemInstance[]): Combatant =>
    ({ conditions: [], skills: [], characteristics: { force: 30, endurance: 30 }, items, armour: emptyArmour() }) as unknown as Combatant;

  it('recomputeLoadout dérive la PA NETTE des dégâts de l’Emplacement (plancher 0)', () => {
    const c = heroWith([item({ kind: 'armor', pa: 3, locs: ['corps'], equipped: true, usure: { corps: 1 } })]);
    recomputeLoadout(c, CAT);
    expect(c.armour.corps).toBe(2);
  });
  it('Emplacement inutilisable (Dégâts > PA) → n’apporte plus de PA à cet Emplacement, la pièce protège les autres', () => {
    const c = heroWith([item({ kind: 'armor', pa: 2, locs: ['brasG', 'brasD', 'corps'], equipped: true, usure: { corps: 3 } })]);
    recomputeLoadout(c, CAT);
    expect(c.armour).toMatchObject({ corps: 0, brasG: 2, brasD: 2 });
  });
  it('damageArmour : une cotte de mailles touchée au Corps ne perd ses PA qu’au Corps (LDB 63 l.19)', () => {
    const c = heroWith([item({ kind: 'armor', pa: 2, locs: ['brasG', 'brasD', 'corps'], equipped: true })]);
    recomputeLoadout(c, CAT);
    damageArmour(c, 'corps', CAT);
    expect(c.armour).toMatchObject({ corps: 1, brasG: 2, brasD: 2 });
    expect(c.items![0].usure).toEqual({ corps: 1 });
  });
  it('damageArmour (héros) : endommage la pièce la plus solide + re-dérive', () => {
    const c = heroWith([item({ kind: 'armor', pa: 3, locs: ['corps'], equipped: true })]);
    recomputeLoadout(c, CAT);
    expect(damageArmour(c, 'corps', CAT)).toMatchObject({ genre: 'objet', objet: { armure: 'corps' }, valeur: -1, issue: 'usee' });
    expect(c.armour.corps).toBe(2);
  });
  it('damageArmour (ennemi sans items : armure plate) : décrément direct', () => {
    const enemy = { skills: [], armour: { ...emptyArmour(), tete: 2 } } as unknown as Combatant;
    expect(damageArmour(enemy, 'tete', CAT)).toMatchObject({ genre: 'objet', objet: { armure: 'tete' }, valeur: -1, issue: 'usee' });
    expect(enemy.armour.tete).toBe(1);
  });
  it('damageArmour : pas d’armure utilisable → false', () => {
    expect(damageArmour({ skills: [], armour: emptyArmour() } as unknown as Combatant, 'corps', CAT)).toBeNull();
  });
});

/** Mutation fabriquée : `ap` partout, marquée hors Déviation ou non. */
const mutationAP = (id: string, amount: number, noDeviation?: boolean): Mutation =>
  ({ id, type: 'mutations', label: id, desc: '', kind: 'physique', roll: 0, passive: [{ op: 'ap', amount, ...(noDeviation ? { noDeviation } : {}) }] });

/** LDB 85 l.325, l.447 ; LDB 63 l.19 ; LDB 62 l.133 */
describe('endommagerLEquipementPorte — toutes les Armures et Armes portées subissent 1 Dégât', () => {
  const porteur = (items: ItemInstance[], main?: string, off?: string): Combatant => {
    const c = (blessuresSurLeProfil({ id: 'h', label: 'H', camp: 'groupe', characteristics: { force: 30, endurance: 30 } as any, items, armour: emptyArmour(),
      talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: elanFixe(0),
      loadouts: [{ id: 'l1', name: 'set', main, secondaire: off }], activeLoadoutId: 'l1' }) as unknown as Combatant);
    recomputeLoadout(c, CAT);
    return c;
  };
  const arme = (uid: string, p: Partial<ItemInstance> = {}): ItemInstance =>
    item({ uid, label: uid, kind: 'melee', subType: 'Base', hands: 1, equipped: true, damage: { plusBF: true, flat: 4 }, ...p });
  /** Chaque fait rendu : la Localisation de la pièce ou l'id de l'objet tenu, et son issue. */
  const issues = (faits: FaitDObjet[]) => faits.map((f) => ['armure' in f.objet ? f.objet.armure : f.objet.id, f.issue]);

  it('chaque pièce portée perd 1 PA, chaque arme tenue prend 1 Dégât ; une pièce rangée est intacte', () => {
    const c = porteur([
      item({ uid: 'casque', kind: 'armor', pa: 2, locs: ['tete'], equipped: true }),
      item({ uid: 'veste', kind: 'armor', pa: 1, locs: ['corps'], equipped: true }),
      item({ uid: 'sac', kind: 'armor', pa: 3, locs: ['corps'], equipped: false }),
      arme('epee'), arme('dague', { damage: { plusBF: true, flat: 2 } }),
    ], 'epee', 'dague');
    const faits = endommagerLEquipementPorte(c, CAT).faits;
    expect(issues(faits)).toEqual([['tete', 'usee'], ['corps', 'usee'], ['epee', 'usee'], ['dague', 'usee']]);
    expect(faits[2]).toEqual({ genre: 'objet', cible: 'h', camp: 'groupe', objet: { id: 'epee', nom: 'epee' }, valeur: -1, issue: 'usee' });
    expect(c.armour.tete).toBe(1);
    expect(c.armour.corps).toBe(0);
    expect(c.items!.find((i) => i.uid === 'sac')!.damageTaken).toBeUndefined();
    expect(c.items!.find((i) => i.uid === 'epee')!.damageTaken).toBe(1);
    expect(c.items!.find((i) => i.uid === 'dague')!.damageTaken).toBe(1);
  });
  it('un fait par pièce et par Localisation : deux pièces empilées au corps y donnent deux faits, comme leurs 2 PA perdus', () => {
    const c = porteur([
      item({ uid: 'veste', kind: 'armor', pa: 1, locs: ['brasG', 'brasD', 'corps'], equipped: true }),
      item({ uid: 'plastron', kind: 'armor', pa: 2, locs: ['corps'], equipped: true }),
    ]);
    expect(issues(endommagerLEquipementPorte(c, CAT).faits)).toEqual([['brasG', 'usee'], ['brasD', 'usee'], ['corps', 'usee'], ['corps', 'usee']]);
    expect(c.items!.map((i) => [i.uid, i.usure])).toEqual([['veste', { brasG: 1, brasD: 1, corps: 1 }], ['plastron', { corps: 1 }]]);
  });
  it('les armes de TOUS les sets sont portées ; une arme rangée dans un contenant ne l’est pas', () => {
    const c = porteur([arme('epee'), arme('hache', { equipped: false }), arme('arc', { equipped: false, inside: 'sac' })], 'epee');
    c.loadouts!.push({ id: 'l2', main: 'hache' });
    expect(issues(endommagerLEquipementPorte(c, CAT).faits)).toEqual([['epee', 'usee'], ['hache', 'usee']]);
    expect(c.items!.map((i) => [i.uid, i.damageTaken])).toEqual([['epee', 1], ['hache', 1], ['arc', undefined]]);
  });
  it('arme Incassable : intacte', () => {
    const c = porteur([arme('runique', { qualities: [{ id: 'incassable' }] })], 'runique');
    expect(endommagerLEquipementPorte(c, CAT).faits).toEqual([]);
    expect(c.items![0].damageTaken).toBeUndefined();
  });
  it('arme réduite à +0 par ses Dégâts (improvisée, LDB 62 l.133) : détruite, Mains nues en main', () => {
    const c = porteur([arme('baton', { damage: { plusBF: true, flat: 1 }, damageTaken: 1 })], 'baton');
    expect(issues(endommagerLEquipementPorte(c, CAT).faits)).toEqual([['baton', 'brisee']]);
    expect(c.items![0].destroyed).toBe(true);
    expect(tientUneArme(c.weapons)).toBe(false);
  });

  it('statbloc sans objet : l’armure plate perd 1 PA à chaque Localisation qui en a ; les attaques naturelles sont épargnées', () => {
    const griffe = buildWeapon({ label: 'Griffes', natural: true, damage: { plusBF: true, flat: 3 }, uid: 'griffes' });
    const lame = buildWeapon({ label: 'Lame', damage: { plusBF: true, flat: 4 }, uid: 'lame' });
    const c = { skills: [], items: [], weapons: [griffe, lame], armour: { ...emptyArmour(), tete: 2, corps: 1 } } as unknown as Combatant;
    expect(issues(endommagerLEquipementPorte(c, CAT).faits)).toEqual([['lame', 'usee'], ['tete', 'usee'], ['corps', 'usee']]);
    expect(c.armour).toMatchObject({ tete: 1, corps: 0, brasG: 0 });
    expect(griffe.damageTaken).toBeUndefined();
    expect(lame.damageTaken).toBe(1);
  });

  it('héros muté sans pièce portée : l’usure se compte sur la mutation, son `passive` intact, et survit au recalcul et au JSON', () => {
    const c = porteur([]);
    c.mutations = [mutationAP('peau', 2)];
    const passive = structuredClone(c.mutations[0].passive);
    recomputeLoadout(c, CAT);
    expect(c.armour).toEqual({ ...emptyArmour(), tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 });
    const partout = LOCALISATIONS_DE_COUP.map((loc) => [loc, 'usee']);
    expect(issues(endommagerLEquipementPorte(c, CAT).faits)).toEqual(partout);
    recomputeLoadout(c, CAT);
    expect(c.armour).toEqual({ ...emptyArmour(), tete: 1, brasG: 1, brasD: 1, corps: 1, jambeG: 1, jambeD: 1 });
    expect(issues(endommagerLEquipementPorte(c, CAT).faits)).toEqual(partout);
    expect(endommagerLEquipementPorte(c, CAT).faits).toEqual([]);
    expect(c.mutations[0].passive).toEqual(passive);
    expect(c.mutations[0].usure).toEqual({ tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 });
    const relu = JSON.parse(JSON.stringify(c)) as Combatant;
    recomputeLoadout(relu, CAT);
    expect(relu.armour).toEqual(emptyArmour());
  });
  it('héros muté : une pièce portée prend l’usure à sa Localisation, la mutation l’ailleurs ; une Localisation sans PA n’est pas comptée', () => {
    const c = porteur([item({ uid: 'casque', kind: 'armor', pa: 2, locs: ['tete'], equipped: true })]);
    c.mutations = [{ ...mutationAP('cornes', 1), passive: [{ op: 'ap', localisation: 'corps', amount: 1 }] }];
    recomputeLoadout(c, CAT);
    expect(issues(endommagerLEquipementPorte(c, CAT).faits)).toEqual([['tete', 'usee'], ['corps', 'usee']]);
    recomputeLoadout(c, CAT);
    expect(c.armour).toMatchObject({ tete: 1, corps: 0, brasG: 0 });
  });
});

/** LDB 63 l.19, l.30 ; EDO 82 l.27 */
describe('damageArmour — armure dérivée d’un héros sans pièce à la Localisation', () => {
  const heros = (mutations: Mutation[]): Combatant => {
    const c = (blessuresSurLeProfil({ id: 'h', label: 'H', camp: 'groupe', characteristics: { force: 30, endurance: 30 } as any, items: [], armour: emptyArmour(),
      talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: elanFixe(0), mutations }) as unknown as Combatant);
    recomputeLoadout(c, CAT);
    return c;
  };

  it('le PA de mutation usé persiste après recalcul', () => {
    const c = heros([mutationAP('peau', 2)]);
    expect(damageArmour(c, 'corps', CAT)).toMatchObject({ genre: 'objet', valeur: -1, issue: 'usee' });
    recomputeLoadout(c, CAT);
    expect(c.armour.corps).toBe(1);
    expect(c.armour.tete).toBe(2);
  });
  it('un PA déviable s’use d’abord ; le PA hors Déviation reste, non déviable', () => {
    const c = heros([mutationAP('ecailles', 1, true), mutationAP('peau', 1)]);
    expect(deviatableArmourAt(c, 'corps', CAT)).toBe(true);
    expect(damageArmour(c, 'corps', CAT)).toMatchObject({ genre: 'objet', valeur: -1, issue: 'usee' });
    recomputeLoadout(c, CAT);
    expect(c.armour.corps).toBe(1);
    expect(deviatableArmourAt(c, 'corps', CAT)).toBe(false);
    expect(damageArmour(c, 'corps', CAT)).toMatchObject({ genre: 'objet', valeur: -1, issue: 'usee' });
    recomputeLoadout(c, CAT);
    expect(c.armour.corps).toBe(0);
    expect(damageArmour(c, 'corps', CAT)).toBeNull();
  });
});

describe('wornArmourPoints (#612) — une pièce `destroyed` ne fournit plus de PA', () => {
  const armor = (p: Partial<ItemInstance> = {}): ItemInstance =>
    ({ uid: 'a', label: 'Cuirasse', kind: 'armor', qualities: [], enc: 1, equipped: true, pa: 2, locs: ['corps'], ...p } as unknown as ItemInstance);

  it('équipée et NON détruite : sa PA nette compte', () => {
    const pa = wornArmourPoints([armor()], undefined, CAT);
    expect(pa.corps).toBe(2);
  });

  it('équipée mais `destroyed: true` : ne compte plus (0 PA sur ses localisations)', () => {
    const pa = wornArmourPoints([armor({ destroyed: true })], undefined, CAT);
    expect(pa.corps).toBe(0);
  });
});

describe('axe d’ALLONGE — ids STABLES (LDB 62 l.154-162)', () => {
  it('une Allonge absente ou hors de l’axe n’a pas de rang', () => {
    expect(reachRankOf(null)).toBeNull();
    expect(reachRankOf(undefined)).toBeNull();
    expect(reachRankOf('Variable')).toBeNull();
    expect(reachIdOf('BFx3')).toBeNull();
  });
});

/**
 * Test de CÂBLAGE — les Mains nues sont LUES dans l'entrée `mains-nues` de `trappings.json`
 * (LDB 62 l.28), pas recopiées en dur : un résolveur injecté portant d'autres valeurs déplace l'arme
 * rendue. Et l'entrée absente est bruyante : aucun repli deviné ne la couvre.
 */
describe('unarmedWeapon — arme LUE dans la donnée (`mains-nues`)', () => {
  const fakeTrapping = (over: Record<string, unknown>) =>
    ({ id: 'mains-nues', label: 'Mains nues', type: 'melee', qualities: [], ...over }) as never;

  it('suit la donnée : dégâts, Allonge, Atouts et Groupe viennent de l’entrée résolue', () => {
    const w = unarmedWeapon(() => fakeTrapping({
      label: 'Poings', damage: { plusBF: true, flat: 3 }, reach: 'Courte', qualities: [{ id: 'assommante' }], subType: { id: 'parade' },
    }), CAT);
    expect(w.label).toBe('Poings');
    expect(w.damage).toEqual({ plusBF: true, flat: 3 });
    expect(w.reach).toBe('Courte');
    expect(w.subType).toBe('parade');
    expect(w.qualities.some((q) => q.id === 'assommante')).toBe(true);
  });

  it('entrée absente = donnée cassée, BRUYANTE — plus aucun repli codé en dur', () => {
    expect(() => unarmedWeapon(() => undefined, CAT)).toThrow(/mains-nues/);
  });
});

/** LDB 62 l.28 ; #2967 */
describe('isUnarmed — la marque intrinsèque naît avec l’arme', () => {
  const w = (over: Partial<Weapon>): Weapon =>
    ({ uid: 'w1', label: 'Mains nues', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], ...over }) as Weapon;

  it('une arme réelle du catalogue n’est jamais « mains nues », ni une arme sans identité', () => {
    expect(isUnarmed(w({ trappingId: 'epee', label: 'Épée' }))).toBe(false);
    expect(isUnarmed(w({ label: 'Arme de créature' }))).toBe(false);
  });
});

// `LDB 62 l.28` : les Mains nues ne sont pas une VRAIE arme tenue (`tientUneArme`), et le repli ne les double jamais.
describe('lacherLArme — idempotent sur les Mains nues', () => {
  it('tientUneArme([Mains nues]) est faux, et deux lâchers rendent [Mains nues]', () => {
    expect(tientUneArme([unarmedWeapon(undefined, CAT)])).toBe(false);
    const epee = { uid: 'sb-1', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
    const c = { id: 'e', camp: 'ennemis', items: [], conditions: [], skills: [], weapons: [epee] } as unknown as Combatant;
    lacherLArme(c, epee, CAT);
    lacherLArme(c, epee, CAT);
    expect(c.weapons.map((w) => w.label)).toEqual(['Mains nues']);
  });
});

/** LDB 62 : la Portée d'une arme de jet est BF × N ; la munition sélectionnée la module. */
describe('porteeDeTir — la Portée de l’arme aux mains de SON tireur', () => {
  const tireur = (items: Combatant['items']): Combatant => blessuresSurLeProfil({
    id: 'h', label: 'T', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: emptyArmour(), skills: [], talents: [], movement: 4, items,
  }) as Combatant;
  const arme = (range: Weapon['range']): Weapon => ({ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], range, subType: 'arc', reload: 0 });

  it('arme de jet {bf: 3}, Force 40 (BF 4) → 12 m', () => {
    expect(porteeDeTir(resoudreObjet, tireur([]), arme({ bf: 3 }), CAT)).toBe(12);
  });
  it.each([[0, 4], [2, 6]])('une Portée au Bonus de Force Mentale suit un Bonus accru de %i : %i m', (amount, portee) => {
    const c = { ...tireur([]), activeEffects: [{ label: 'x', bonus: 0, duration: { scale: 'permanent' as const }, passive: [{ op: 'bonusMod' as const, characteristic: 'force-mentale' as const, amount }] }] };
    expect(porteeDeTir(resoudreObjet, c, { ...arme(1), porteeDuBonus: 'force-mentale' }, CAT)).toBe(portee);
  });
});

describe('un contenant quitte le sac (LDB 64 l.5)', () => {
  const garni = (): Combatant => ({ id: 'h', conditions: [], skills: [], weapons: [], armour: emptyArmour(), items: [item({ uid: 'malle', enc: 4 }), item({ uid: 'corde', enc: 1, inside: 'malle' }), item({ uid: 'gourde', enc: 1 })] }) as unknown as Combatant;

  it('seul, son contenu reste, sorti et pesant', () => {
    const c = garni();
    retirerLesUnites(c, { malle: 1 }, [], undefined, CAT);
    expect([c.items!.map((i) => [i.uid, i.inside]), totalEncumbrance(c, CAT)]).toEqual([[['corde', undefined], ['gourde', undefined]], 2]);
  });

  it('entier, il emporte son contenu', () => {
    const c = garni();
    retirerLesUnites(c, prisesEntieres(c, [c.items![0]]), [], undefined, CAT);
    expect(c.items!.map((i) => i.uid)).toEqual(['gourde']);
  });
});

describe('Ithilmar : Encombrement 1 au moins hors du port (HEPG 09 l.74)', () => {
  it('le heaume en ithilmar compte 1 transporté, 0 porté', () => {
    const heaume = itemFromTrappingById('heaume-en-ithilmar', idsDeTest)!;
    expect(totalEncumbrance({ skills: [], items: [heaume] } as unknown as Combatant)).toBe(1);
    expect(totalEncumbrance({ skills: [], items: [{ ...heaume, equipped: true }] } as unknown as Combatant)).toBe(0);
  });
});
