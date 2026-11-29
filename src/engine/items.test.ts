import { idsDeTest } from './idsDeTest.testkit';
import { armeDePosteDeTest } from './objetsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  apparencesCandidates,
  recomputeLoadout,
  totalEncumbrance,
  maxEncumbrance,
  itemFromTrappingById,
  weaponWithAmmo,
  compatibleAmmo,
  selectedAmmo,
  emptyArmour,
  damageArmour,
  deviatableArmourAt,
  endommagerLEquipementPorte,
  buildWeapon,
  weaponHands,
  activeLoadout,
  ensureDefaultLoadout,
  unarmedWeapon,
  loadoutCreate,
  loadoutDelete,
  loadoutSetActive,
  loadoutSetSlot,
  setADeuxMains,
  loadoutLabel,
  isOffHandEligible,
  armourLayer,
  equipConflicts,
  isCapeItem,
  emplacementDArmure,
  emplacementDeCape,
  buildInventory,
  itemsEncumbrance,
  damageString,
  gabaritDObjet,
  hydratePoste,
  mannedPosteWeapon,
  itemLabel,
  customTrapping,
  wornArmourPoints,
  isWearable,
  reachIdOf,
  reachRankOf,
  isUnarmed,
  weaponFromItem,
  profilDArmeDuGabarit,
  lacherLArme,
  tientUneArme,
  porteeDeTir,
  loadWeapon,
  loadedAmmo,
  chargeLArme,
  ammoFamily,
} from './items';
import { apparencesAdmissiblesDObjet } from '../data/apparencesObjets';
import { effectiveWeaponRange } from './weaponDamage';
import { createHero } from './character';
import { rangeBandName } from './combat';
import { findTrappingById, findSiegeEngineById, trappings } from '../data';
import { makeRNG } from './dice';
import { Combatant, ItemInstance, Weapon } from './types';
import type { Mutation } from './corruption';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';


const item = (o: Partial<ItemInstance>): ItemInstance =>
  ({ uid: 'u', label: 'x', kind: 'misc', qualities: [], enc: 0, equipped: false, ...o }) as ItemInstance;

describe('itemLabel — id STABLE → libellé FR (jamais l’id brut)', () => {
  it('un objet CATALOGUÉ rangé affiche le libellé FR, jamais son id kebab-case (même si name a dérivé)', () => {
    const it = itemFromTrappingById('epee-batarde', idsDeTest)!;
    it.label = 'epee-large'; // name FAUTIF (save ancienne / donnée corrompue) : ne doit PAS fuir à l'affichage
    it.inside = 'sac-1'; // objet RANGÉ dans un contenant
    expect(itemLabel(it)).toBe('Épée bâtarde');
    expect(itemLabel(it)).not.toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)+$/); // aucun id kebab-case rendu
  });
  it('objet CUSTOM (hors-base, sans trappingId) : repli sur le nom libre', () => {
    expect(itemLabel(customTrapping('Fiole de sang', idsDeTest))).toBe('Fiole de sang');
  });
});

describe('weaponHands (latéralité)', () => {
  const it_ = (p: Partial<ItemInstance>): ItemInstance =>
    ({ uid: 'w', label: 'X', kind: 'melee', qualities: [], enc: 0, equipped: false, ...p } as ItemInstance);

  it('`hands` posé fait foi', () => {
    expect(weaponHands(it_({ label: 'Hallebarde', subType: "Armes d'hast", hands: 2 }))).toBe(2);
    expect(weaponHands(it_({ label: 'Epee', subType: 'Base', hands: 1 }))).toBe(1);
  });
  it('fallback sans `hands` typé : Groupe Deux-mains (subType)', () => {
    expect(weaponHands(it_({ label: 'Espadon', subType: 'deux-mains' }))).toBe(2); // id de Groupe
    expect(weaponHands(it_({ label: 'Epee', subType: 'Base' }))).toBe(1);
  });
  it('itemFromTrappingById pose `hands` depuis le champ typé — mêlée ET distance', () => {
    expect(itemFromTrappingById('arc', idsDeTest)?.hands).toBe(2);
    expect(itemFromTrappingById('arbalete-de-poing', idsDeTest)?.hands).toBe(1);
    expect(itemFromTrappingById('pistolet', idsDeTest)?.hands).toBe(1);
    expect(itemFromTrappingById('hallebarde', idsDeTest)?.hands).toBe(2);
  });
  it('Poudre noire/Ingénierie classées par le champ typé `hands` (LDB 62) : arquebuses 2 mains, pistolets 1 main', () => {
    expect(itemFromTrappingById('arquebuse', idsDeTest)?.hands).toBe(2);
    expect(itemFromTrappingById('tromblon', idsDeTest)?.hands).toBe(2);
    expect(itemFromTrappingById('long-fusil-d-hochland', idsDeTest)?.hands).toBe(2);
    expect(itemFromTrappingById('pistolet-a-repetition', idsDeTest)?.hands).toBe(1);
  });
});

describe('itemFromTrappingById — Allonge (mêlée) ⊥ Portée (distance), LDB 62', () => {
  it('arme à distance : reach nul, Portée dérivée en mètres (pas de doublon « Allonge 50 · Portée 50 »)', () => {
    const arc = itemFromTrappingById('arc', idsDeTest)!;
    expect(arc.kind).toBe('distance');
    expect(arc.reach).toBeNull(); // un projectile n'a pas d'Allonge
    expect(arc.range).toBe(50);
  });
  it('arme de mêlée : Allonge renseignée, pas de Portée', () => {
    const hall = itemFromTrappingById('hallebarde', idsDeTest)!;
    expect(hall.kind).toBe('melee');
    expect(hall.reach).toBe('Longue');
    expect(hall.range).toBeNull();
  });
});

it('l’aperçu d’une arme ignore l’UID de l’objet du catalogue fourni', () => {
  const objet = itemFromTrappingById('epee-batarde', idsDeTest)!;
  expect(profilDArmeDuGabarit(objet)).not.toHaveProperty('uid');
  expect(weaponFromItem(objet).uid).toBe(objet.uid);
});

describe('mutateurs de loadout (purs)', () => {
  const w = (uid: string, name: string, p: Partial<ItemInstance> = {}): ItemInstance =>
    ({ uid, label: name, kind: 'melee', qualities: [], enc: 1, equipped: true, hands: 1, ...p } as ItemInstance);
  const hero = (items: ItemInstance[]): Combatant =>
    ({ id: 'h', label: 'H', kind: 'heros', items, loadouts: [], activeLoadoutId: undefined } as unknown as Combatant);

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
    loadoutSetSlot(c, id, 'secondaire', 'b');
    loadoutSetSlot(c, id, 'main', 'h2'); // 2 mains → secondaire effacé
    const lo = c.loadouts!.find((l) => l.id === id)!;
    expect(lo.main).toBe('h2');
    expect(lo.secondaire).toBeUndefined();
  });

  it('loadoutSetSlot(slot, null) vide le slot', () => {
    const c = hero([w('e', 'Epee')]);
    const id = loadoutCreate(c);
    loadoutSetSlot(c, id, 'main', 'e');
    loadoutSetSlot(c, id, 'main', null);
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
    loadoutSetSlot(c, id, 'secondaire', 'e'); // Épée en 2nde
    loadoutSetSlot(c, id, 'main', 'e'); // puis en principale → retirée de la 2nde
    const lo = c.loadouts!.find((l) => l.id === id)!;
    expect(lo.main).toBe('e');
    expect(lo.secondaire).toBeUndefined();
  });
});

describe('loadoutLabel (auto-étiquetage par contenu)', () => {
  const it_ = (uid: string, name: string): ItemInstance =>
    ({ uid, label: name, kind: 'melee', qualities: [], enc: 1, equipped: true, hands: 1 } as ItemInstance);
  const c = ({ items: [it_('e', 'Épée'), it_('b', 'Bouclier')] } as unknown) as Combatant;

  it('main + secondaire → « X + Y »', () => {
    expect(loadoutLabel({ id: 'l', main: 'e', secondaire: 'b' }, c)).toBe('Épée + Bouclier');
  });
  it('main seule → « X »', () => {
    expect(loadoutLabel({ id: 'l', main: 'e' }, c)).toBe('Épée');
  });
  it('set vide → « Mains nues »', () => {
    expect(loadoutLabel({ id: 'l' }, c)).toBe('Mains nues');
  });
});

describe('isOffHandEligible (LDB 14 l.138 — main secondaire)', () => {
  const melee = (hands: 1 | 2): ItemInstance =>
    ({ uid: 'm', label: 'X', kind: 'melee', qualities: [], enc: 1, equipped: true, hands } as ItemInstance);

  it('mêlée à une main → éligible ; à deux mains → exclue', () => {
    expect(isOffHandEligible(melee(1))).toBe(true);
    expect(isOffHandEligible(melee(2))).toBe(false);
  });
  it('arme à distance NON-pistolet (Arc) → exclue', () => {
    expect(isOffHandEligible(itemFromTrappingById('arc', idsDeTest)!)).toBe(false);
  });
  it('pistolet (Atout Pistolet) → éligible ; Arbalète de poing (même Atout) aussi', () => {
    expect(isOffHandEligible(itemFromTrappingById('pistolet', idsDeTest)!)).toBe(true);
    expect(isOffHandEligible(itemFromTrappingById('arbalete-de-poing', idsDeTest)!)).toBe(true);
  });
});

describe('unarmedWeapon (Mains nues canoniques, LDB 62 l.28)', () => {
  it('dérivées du trapping : +BF+0, Personnelle, Inoffensive (pas +BF-2)', () => {
    const u = unarmedWeapon();
    expect(damageString(u.damage)).toBe('+BF+0');
    expect(u.reach).toBe('Personnelle');
    expect(u.qualities.some((q) => q.id === 'inoffensive')).toBe(true); // runtime = id de qualité (pas le libellé)
    expect(u.hand).toBe('main');
  });
});

describe('activeLoadout', () => {
  const base = (over: Partial<Combatant>): Combatant =>
    ({ id: 'h', label: 'H', kind: 'heros', items: [], ...over } as unknown as Combatant);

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
    (blessuresSurLeProfil({ id: 'h', label: 'H', kind: 'heros', characteristics: { force: 30, endurance: 30 } as any, items,
       talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: 0, ...lo }) as unknown as Combatant);
  const w = (uid: string, name: string, p: Partial<ItemInstance> = {}): ItemInstance =>
    ({ uid, label: name, kind: 'melee', qualities: [], enc: 1, equipped: true, ...p } as ItemInstance);

  it('loadout 1 main + bouclier → 2 armes taguées main/secondaire, SANS Mains nues (set armé, #1348)', () => {
    const epee = w('e', 'Epee', { subType: 'Base', hands: 1 });
    const bouc = w('b', 'Bouclier', { subType: 'Base', hands: 1, qualities: [{ id: 'defensive' }] });
    const c = heroWith([epee, bouc], { loadouts: [{ id: 'l1', name: 'EB', main: 'e', secondaire: 'b' }], activeLoadoutId: 'l1' });
    recomputeLoadout(c);
    expect(c.weapons.map((x) => [x.label, x.hand])).toEqual([
      ['Epee', 'main'], ['Bouclier', 'secondaire'],
    ]);
  });

  it('loadout arme 2 mains → slot secondaire ignoré', () => {
    const halle = w('h', 'Hallebarde', { subType: "Armes d'hast", hands: 2 });
    const bouc = w('b', 'Bouclier', { subType: 'Base', hands: 1 });
    const c = heroWith([halle, bouc], { loadouts: [{ id: 'l', name: 'H', main: 'h', secondaire: 'b' }], activeLoadoutId: 'l' });
    recomputeLoadout(c);
    expect(c.weapons.map((x) => x.label)).toEqual(['Hallebarde']); // set armé : pas de Mains nues (#1348)
  });

  it('auto-prune : un slot référençant une arme absente (vendue/transférée) est vidé', () => {
    const c = heroWith([w('e', 'Epee', { subType: 'Base', hands: 1 })], { loadouts: [{ id: 'l', name: 'L', main: 'e', secondaire: 'disparu' }], activeLoadoutId: 'l' });
    recomputeLoadout(c);
    const lo = c.loadouts!.find((l) => l.id === 'l')!;
    expect(lo.main).toBe('e');
    expect(lo.secondaire).toBeUndefined(); // 'disparu' nettoyé
  });

  it('sans loadout : recompute AUTO-GÉNÈRE un loadout par défaut (un seul modèle, plus de « toutes équipées »)', () => {
    const a = w('a', 'A', { subType: 'Base', hands: 1, damage: { plusBF: true, flat: 4 } });
    const b = w('b', 'B', { subType: 'Base', hands: 1, damage: { plusBF: true, flat: 0, bare: true } });
    const c = heroWith([a, b]);
    recomputeLoadout(c);
    expect((c.loadouts ?? []).length).toBeGreaterThanOrEqual(1); // loadout créé à la volée
    expect(c.weapons.map((x) => [x.label, x.hand])).toEqual([['A', 'main'], ['B', 'secondaire']]);
  });
});

describe('warMachineResolveChar (DÉRIVÉ, via recomputeLoadout) — bélier → Force (ADE II 8 l.233)', () => {
  const heroWith = (items: ItemInstance[], lo?: { loadouts: any[]; activeLoadoutId: string }): Combatant =>
    (blessuresSurLeProfil({ id: 'h', label: 'H', kind: 'heros', characteristics: { force: 30, endurance: 30 } as any, items,
       talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: 0, ...lo }) as unknown as Combatant);
  const w = (uid: string, name: string, p: Partial<ItemInstance> = {}): ItemInstance =>
    ({ uid, label: name, kind: 'melee', qualities: [], enc: 1, equipped: true, ...p } as ItemInstance);

  it('arme de MÊLÉE du Groupe machine-de-guerre (le bélier) → resolveChar Force', () => {
    const belier = w('bel', 'Bélier', { kind: 'melee', weaponGroup: 'machine-de-guerre', hands: 2 });
    const c = heroWith([belier], { loadouts: [{ id: 'l', name: 'B', main: 'bel' }], activeLoadoutId: 'l' });
    recomputeLoadout(c);
    expect(c.weapons.find((x) => x.label === 'Bélier')?.resolveChar).toBe('force');
  });

  it('arme à DISTANCE du même Groupe (Baliste ADE II) → PAS de resolveChar (Projectiles normal)', () => {
    const baliste = w('bal', 'Baliste', { kind: 'distance', weaponGroup: 'machine-de-guerre', hands: 2 });
    const c = heroWith([baliste], { loadouts: [{ id: 'l', name: 'BA', main: 'bal' }], activeLoadoutId: 'l' });
    recomputeLoadout(c);
    expect(c.weapons.find((x) => x.label === 'Baliste')?.resolveChar).toBeUndefined();
  });

  it('arme de mêlée HORS Groupe machine-de-guerre → jamais de resolveChar (non-régression)', () => {
    const epee = w('e', 'Epee', { kind: 'melee', subType: 'base', hands: 1 });
    const c = heroWith([epee], { loadouts: [{ id: 'l', name: 'E', main: 'e' }], activeLoadoutId: 'l' });
    recomputeLoadout(c);
    expect(c.weapons.find((x) => x.label === 'Epee')?.resolveChar).toBeUndefined();
  });
});

describe('machine de guerre (Qualité `equipe` — ADE II 8 l.233) : jamais en loadout SOLO', () => {
  const heroWith = (items: ItemInstance[], lo?: { loadouts: any[]; activeLoadoutId: string }): Combatant =>
    (blessuresSurLeProfil({ id: 'h', label: 'H', kind: 'heros', characteristics: { force: 30, endurance: 30 } as any, items,
       talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: 0, ...lo }) as unknown as Combatant);

  it('un engin ne s’instancie pas comme objet de sac', () => {
    expect(itemFromTrappingById('belier-ade2', idsDeTest)).toBeNull();
    expect(itemFromTrappingById('baliste', idsDeTest)).toBeNull();
  });

  it('belier-ade2 : sous-type armes-de-siege et empreinte 2 (#210, ADE II 8 l.239/258)', () => {
    const t = findSiegeEngineById('belier-ade2')!;
    expect(t.subType?.id).toBe('armes-de-siege');
    expect(t.siegeFootprint).toBe(2);
  });

  it('item hors `armes-de-siege` mais portant la Qualité `equipe` : même veto (non-régression sur les armes ordinaires)', () => {
    const engin = { uid: 'x', label: 'Engin', kind: 'melee', qualities: [{ id: 'equipe', value: 4 }], enc: 1, equipped: true, hands: 1 } as unknown as ItemInstance;
    const c = heroWith([engin], { loadouts: [{ id: 'l', main: 'x' }], activeLoadoutId: 'l' });
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.label)).not.toContain('Engin');
  });

  it('set par défaut : une baliste équipée n’amorce aucun set, l’arme ordinaire seule y entre', () => {
    const epee = { ...itemFromTrappingById('arme-simple', idsDeTest)!, uid: 'e', equipped: true };
    const baliste = { ...hydratePoste({ engin: { id: 'baliste' } }, 'b').item, equipped: true };
    const c = heroWith([epee, baliste]);
    recomputeLoadout(c);
    expect(c.loadouts!.map((lo) => [lo.main, lo.secondaire])).toEqual([['e', undefined], [undefined, undefined]]);
  });

  it('élagage : un set qui désigne une baliste (sauvegarde existante) se vide au premier recalcul', () => {
    const baliste = { ...hydratePoste({ engin: { id: 'baliste' } }, 'b').item, equipped: true };
    const c = heroWith([baliste], { loadouts: [{ id: 'l', main: 'b', secondaire: 'b' }], activeLoadoutId: 'l' });
    recomputeLoadout(c);
    expect(c.loadouts).toEqual([{ id: 'l' }]);
    expect(c.weapons.map((w) => w.builtinId)).toEqual(['mains-nues']);
  });

  it('arme ORDINAIRE (ni armes-de-siege, ni Qualité equipe) : non-régression, dérivée normalement', () => {
    const epee = { uid: 'e', label: 'Epee', kind: 'melee', subType: 'base', qualities: [], enc: 1, equipped: true, hands: 1, damage: { plusBF: true, flat: 4 } } as unknown as ItemInstance;
    const c = heroWith([epee], { loadouts: [{ id: 'l', main: 'e' }], activeLoadoutId: 'l' });
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.label)).toContain('Epee');
  });
});

describe('ensureDefaultLoadout', () => {
  const w = (uid: string, name: string, p: Partial<ItemInstance> = {}): ItemInstance =>
    ({ uid, label: name, kind: 'melee', qualities: [], enc: 1, equipped: true, damage: { plusBF: true, flat: 4 }, ...p } as ItemInstance);
  const hero = (items: ItemInstance[]): Combatant =>
    ({ id: 'h', label: 'H', kind: 'heros', items } as unknown as Combatant);

  it('crée « Set I » = meilleure arme de mêlée en main, bouclier en secondaire', () => {
    const c = hero([
      w('e', 'Epee', { subType: 'Base', hands: 1, damage: { plusBF: true, flat: 4 } }),
      w('b', 'Bouclier', { subType: 'Base', hands: 1, damage: { plusBF: true, flat: 0, bare: true }, qualities: [{ id: 'defensive' }] }),
    ]);
    ensureDefaultLoadout(c);
    const lo = c.loadouts![0]; // 1er set = mêlée
    expect(lo.main).toBe('e');
    expect(lo.secondaire).toBe('b');
    expect(c.activeLoadoutId).toBe(lo.id);
  });

  it('crée TOUJOURS deux sets : le 2nd porte la 1re arme à distance (sinon vide)', () => {
    const c = hero([
      w('e', 'Epee', { subType: 'Base', hands: 1 }),
      w('arc', 'Arc', { kind: 'distance', subType: 'Arc', hands: 2, equipped: true, damage: { plusBF: false, flat: 9 } }),
    ]);
    ensureDefaultLoadout(c);
    expect(c.loadouts!).toHaveLength(2);
    expect(c.loadouts![1].main).toBe('arc'); // 2nd set = distance
    const soloMelee = hero([w('e', 'Epee', { subType: 'Base', hands: 1 })]);
    ensureDefaultLoadout(soloMelee);
    expect(soloMelee.loadouts!.map((l) => l.main)).toEqual(['e', undefined]);
  });

  it('le 2nd set tient une 2e arme à distance éligible en secondaire sous une principale éligible à 1 main (LDB 14 l.138)', () => {
    const pistolet = (uid: string) => ({ ...itemFromTrappingById('pistolet', idsDeTest)!, uid, equipped: true });
    const arc = w('arc', 'Arc', { kind: 'distance', subType: 'Arc', hands: 2, equipped: true, damage: { plusBF: false, flat: 9 } });
    const deux = hero([pistolet('p1'), pistolet('p2')]);
    ensureDefaultLoadout(deux);
    expect(deux.loadouts![1]).toMatchObject({ main: 'p1', secondaire: 'p2' });
    const sousLArc = hero([arc, pistolet('p2')]);
    ensureDefaultLoadout(sousLArc);
    expect([sousLArc.loadouts![1].main, sousLArc.loadouts![1].secondaire], 'l’arc tient les deux mains').toEqual(['arc', undefined]);
    const sousLaFronde = hero([{ ...itemFromTrappingById('fronde', idsDeTest)!, uid: 'f1', equipped: true }, pistolet('p2')]);
    ensureDefaultLoadout(sousLaFronde);
    expect(sousLaFronde.loadouts![1].secondaire, 'la fronde n’est pas de la paire').toBeUndefined();
  });

  it('héros sans arme distance équipée : actif = Set I ; sans mêlée : actif = Set II', () => {
    const c = hero([w('arc', 'Arc', { kind: 'distance', subType: 'Arc', hands: 2, equipped: true, damage: { plusBF: false, flat: 9 } })]);
    ensureDefaultLoadout(c);
    expect(c.activeLoadoutId).toBe(c.loadouts![1].id); // pas de mêlée → actif = 2nd set (distance)
  });

  it('idempotent : ne recrée pas si loadouts déjà présents', () => {
    const c = hero([w('e', 'Epee', { subType: 'Base', hands: 1 })]);
    c.loadouts = [{ id: 'x', main: 'e' }];
    c.activeLoadoutId = 'x';
    ensureDefaultLoadout(c);
    expect(c.loadouts).toHaveLength(1);
    expect(c.activeLoadoutId).toBe('x');
  });

  // Héros CRÉÉ (`createHero`) : le Set I se compose depuis `objetDeSlot` seul, sans lire `equipped`.
  const set1DeCarriere = (careerId: string) => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label: 'x', seed: 1 });
    const tid = (uid?: string) => (uid ? h.items?.find((i) => i.uid === uid)?.trappingId : undefined);
    return { main: tid(h.loadouts?.[0].main), secondaire: tid(h.loadouts?.[0].secondaire) };
  };

  it('Garde (arme à 1 main + targe) : la targe en secondaire', () => {
    expect(set1DeCarriere('garde')).toEqual({ main: 'arme-simple', secondaire: 'bouclier-targe' });
  });

  it('Sorcier (bâton de combat à 2 mains + dague) : aucun secondaire', () => {
    expect(set1DeCarriere('sorcier')).toEqual({ main: 'baton-de-combat', secondaire: undefined });
  });

  it('Soldat (arme à 1 main + dague, sans bouclier) : la dague en secondaire', () => {
    expect(set1DeCarriere('soldat')).toEqual({ main: 'arme-simple', secondaire: 'dague' });
  });
});

describe('couches d’armure (LDB 63) — armourLayer / equipConflicts', () => {
  const hero = (items: ItemInstance[]): Combatant => ({ id: 'h', items } as unknown as Combatant);

  it('armourLayer lit la donnée réelle : Cuir souple / Flexible (Mailles) / rigide (Cuir bouilli, Plate)', () => {
    expect(armourLayer(itemFromTrappingById('justaucorps-de-cuir', idsDeTest)!)).toBe('souple'); // subType Cuir souple (LDB 63 l.41)
    expect(armourLayer(itemFromTrappingById('chemise-de-mailles', idsDeTest)!)).toBe('flexible'); // qualité Flexible (l.105-106)
    expect(armourLayer(itemFromTrappingById('plastron-de-cuir', idsDeTest)!)).toBe('rigide'); // Cuir bouilli
    expect(armourLayer(itemFromTrappingById('plastron', idsDeTest)!)).toBe('rigide'); // Plate
  });

  it('2 cuirs souples sur le Corps = conflit ; souple + maille + plate se superposent sans conflit', () => {
    const justau = { ...itemFromTrappingById('justaucorps-de-cuir', idsDeTest)!, equipped: true };
    const veste = itemFromTrappingById('veste-de-cuir', idsDeTest)!; // souple, Bras+Corps
    const maille = { ...itemFromTrappingById('chemise-de-mailles', idsDeTest)!, equipped: true };
    const plastron = { ...itemFromTrappingById('plastron', idsDeTest)!, equipped: true };
    const c = hero([justau, veste, maille, plastron]);
    expect(equipConflicts(c, veste).map((i) => i.trappingId)).toEqual(['justaucorps-de-cuir']); // même couche, loc commune
    expect(equipConflicts(c, justau)).toEqual([]); // déjà porté : maille/plate = autres couches
    expect(equipConflicts(c, maille)).toEqual([]);
    expect(equipConflicts(c, plastron)).toEqual([]);
  });

  it('pas de conflit sans localisation commune (calotte vs justaucorps, tous deux souples)', () => {
    const calotte = { ...itemFromTrappingById('calotte-de-cuir', idsDeTest)!, equipped: true };
    const justau = itemFromTrappingById('justaucorps-de-cuir', idsDeTest)!;
    expect(equipConflicts(hero([calotte, justau]), justau)).toEqual([]);
  });

  it('la cape du catalogue publie sa racine sans recopier le défaut sur l’instance', () => {
    const cape = itemFromTrappingById('cape', idsDeTest)!;
    expect(apparencesCandidates(cape)).toEqual(['cape']);
    expect(apparencesAdmissiblesDObjet(cape).map((a) => a.id)).toContain('cape');
    expect(Object.prototype.hasOwnProperty.call(cape, 'apparence')).toBe(false);
  });

  it('isCapeItem reconnaît Cape/Manteau (trappings sans stats) ; une seule cape portée', () => {
    const cape = { ...itemFromTrappingById('cape', idsDeTest)!, equipped: true };
    const manteau = itemFromTrappingById('manteau', idsDeTest)!;
    expect(isCapeItem(cape)).toBe(true);
    expect(isCapeItem(manteau)).toBe(true);
    expect(isCapeItem(itemFromTrappingById('justaucorps-de-cuir', idsDeTest)!)).toBe(false);
    expect(equipConflicts(hero([cape, manteau]), manteau).map((i) => i.trappingId)).toEqual(['cape']);
  });

  it('emplacement couche × zone : la pièce portée de la couche, et les candidates qui couvrent la zone dans cette couche', () => {
    const justau = { ...itemFromTrappingById('justaucorps-de-cuir', idsDeTest)!, uid: 'justau', equipped: true }; // souple, Corps
    const veste = { ...itemFromTrappingById('veste-de-cuir', idsDeTest)!, uid: 'veste' }; // souple, Bras+Corps
    const calotte = { ...itemFromTrappingById('calotte-de-cuir', idsDeTest)!, uid: 'calotte' }; // souple, Tête
    const maille = { ...itemFromTrappingById('chemise-de-mailles', idsDeTest)!, uid: 'maille' }; // flexible, Corps
    const items = [justau, veste, calotte, maille];
    const corpsSouple = emplacementDArmure(items, ['corps'], 'souple');
    expect(corpsSouple.porte?.uid).toBe('justau');
    expect(corpsSouple.candidats.map((i) => i.uid)).toEqual(['veste']);
    const brasSouple = emplacementDArmure(items, ['brasG', 'brasD'], 'souple');
    expect(brasSouple.porte).toBeUndefined();
    expect(brasSouple.candidats.map((i) => i.uid)).toEqual(['veste']);
    expect(emplacementDArmure(items, ['corps'], 'flexible').candidats.map((i) => i.uid)).toEqual(['maille']);
    expect(emplacementDArmure(items, ['corps'], 'rigide')).toEqual({ porte: undefined, candidats: [] });
  });

  it('emplacement Cape : la cape portée, et les autres capes ; jamais une armure', () => {
    const cape = { ...itemFromTrappingById('cape', idsDeTest)!, uid: 'cape', equipped: true };
    const manteau = { ...itemFromTrappingById('manteau', idsDeTest)!, uid: 'manteau' };
    const justau = { ...itemFromTrappingById('justaucorps-de-cuir', idsDeTest)!, uid: 'justau' };
    const e = emplacementDeCape([cape, manteau, justau]);
    expect(e.porte?.uid).toBe('cape');
    expect(e.candidats.map((i) => i.uid)).toEqual(['manteau']);
  });

  it('buildInventory n’équipe qu’UNE pièce par couche × localisation (meilleure PA)', () => {
    const items = buildInventory((['justaucorps-de-cuir', 'veste-de-cuir', 'chemise-de-mailles', 'plastron'] as const).map((id) => ({ id })), makeRNG(1), idsDeTest);
    const worn = items.filter((i) => i.equipped).map((i) => i.trappingId);
    // Justaucorps et Veste sont tous deux Cuir souple sur le Corps → une seule des deux portée.
    expect(worn).toContain('chemise-de-mailles');
    expect(worn).toContain('plastron');
    expect(worn.filter((id) => id === 'justaucorps-de-cuir' || id === 'veste-de-cuir')).toHaveLength(1);
  });

  it('buildInventory garde au sac, sans l’équiper, l’armure de monture d’une dotation (#4135)', () => {
    const items = buildInventory([{ id: 'justaucorps-de-cuir' }, { id: 'barde' }], makeRNG(1), idsDeTest);
    expect(items.map((i) => [i.trappingId, i.equipped])).toEqual([['justaucorps-de-cuir', true], ['barde', false]]);
    expect(wornArmourPoints(items)).toEqual(wornArmourPoints(buildInventory([{ id: 'justaucorps-de-cuir' }], makeRNG(1), idsDeTest)));
  });

  it('buildInventory fusionne les Atouts ATTACHÉS de la ref (`qualities`) aux qualités de base du catalogue (#657 Lot 1)', () => {
    const [item] = buildInventory([{ id: 'epee-batarde', qualities: [{ id: 'solide' }] }], makeRNG(1), idsDeTest);
    const ids = item.qualities.map((q) => q.id);
    expect(ids).toContain('solide'); // Atout ATTACHÉ (joker de qualité résolu)
    expect(ids).toContain('devastatrice'); // qualité de BASE du catalogue, conservée
    expect(ids).toContain('defensive');
  });

  it('buildInventory préserve la `value` (Indice) d\'un Atout ATTACHÉ — « Solide 3 » (correctif juge Lot 1)', () => {
    const [item] = buildInventory([{ id: 'epee-batarde', qualities: [{ id: 'solide', value: 3 }] }], makeRNG(1), idsDeTest);
    expect(item.qualities.find((q) => q.id === 'solide')).toEqual({ id: 'solide', value: 3 });
  });
});

describe('buildInventory — vêtements et accessoires portés par défaut (LDB 61 l.21)', () => {
  it('vêtements, première cape et bottes portés, seconde cape au sac ; Encombrement réduit de 1 par objet porté', () => {
    const items = buildInventory((['vetements', 'cape', 'cape', 'bottes'] as const).map((id) => ({ id })), makeRNG(1), idsDeTest);
    expect(items.map((i) => [i.trappingId, !!i.equipped])).toEqual([['vetements', true], ['cape', true], ['cape', false], ['bottes', true]]);
    const attendu = items.reduce((s, i) => s + Math.max(0, (i.enc ?? 0) - (i.equipped ? 1 : 0)), 0);
    expect(itemsEncumbrance(items)).toBe(attendu);
  });
});

describe('buildInventory — quantité d’une dotation (LDB 74 l.41 ; `merchantFlow`)', () => {
  it('« 1d10 Bandages » : autant d’objets que le dé tiré sur le RNG injecté (makeRNG(5) → 7), sans `qty`', () => {
    const items = buildInventory([{ id: 'bandages', count: { roll: { n: 1, sides: 10 } } }], makeRNG(5), idsDeTest);
    expect(items.map((i) => [i.trappingId, i.qty])).toEqual(Array.from({ length: 7 }, () => ['bandages', undefined]));
    expect(new Set(items.map((i) => i.uid)).size).toBe(7);
  });
  it('une munition garde sa quantité en un seul paquet', () => {
    const items = buildInventory([{ id: 'fleche', count: { fixed: 12 } }], makeRNG(5), idsDeTest);
    expect(items.map((i) => i.qty)).toEqual([12]);
  });
  it('Petites munitions et poudre : un lot de 12 à l’achat (AA 08 l.499)', () => {
    expect(itemFromTrappingById('petites-munitions-et-poudre', idsDeTest)!.qty).toBe(12);
  });
});

describe('items — recomputeLoadout / encombrement', () => {
  it('recomputeLoadout dérive armes ET armure actives des objets ÉQUIPÉS', () => {
    const c = {
      characteristics: { force: 30, endurance: 30 },
      items: [
        item({ label: 'Hache', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true }),
        item({ label: 'Plastron', kind: 'armor', pa: 2, locs: ['corps'], equipped: true }),
        item({ label: 'Casque rangé', kind: 'armor', pa: 3, locs: ['tete'], equipped: false }),
      ],
    } as unknown as Combatant;
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.label)).toContain('Hache');
    expect(c.weapons.map((w) => w.label)).not.toContain('Mains nues'); // set armé de la Hache (#1348)
    expect(c.armour.corps).toBe(2); // armure équipée appliquée à sa localisation
    expect(c.armour.tete).toBe(0); // l'armure NON équipée ne compte pas
  });
  it('recomputeLoadout propage la TEINTE d’un objet légendaire au Weapon actif (rendu recoloré)', () => {
    const c = { items: [item({ uid: 'lame', label: 'Lame du Crépuscule', kind: 'melee', damage: { plusBF: true, flat: 5 }, equipped: true, teinte: 'aethyrique' })] } as unknown as Combatant;
    recomputeLoadout(c);
    expect(c.weapons.find((w) => w.uid === 'lame')?.teinte).toBe('aethyrique');
    expect(c.weapons.find((w) => w.builtinId === 'mains-nues')?.teinte).toBeUndefined();
  });
  it("totalEncumbrance somme l'encombrement de tous les objets portés", () => {
    const c = { items: [item({ enc: 2 }), item({ enc: 3 }), item({ enc: 0 })] } as unknown as Combatant;
    expect(totalEncumbrance(c)).toBe(5);
  });
  it('totalEncumbrance : la monnaie personnelle (Bourse) ajoute 1 Enc / 200 PIÈCES (LDB 61 l.29) — le NOMBRE de pièces, pas leur valeur en sous', () => {
    const bourse200 = { items: [item({ enc: 0, money: { gold: 0, silver: 0, brass: 200 } })] } as unknown as Combatant;
    expect(totalEncumbrance(bourse200)).toBe(1);
    const bourse199 = { items: [item({ enc: 0, money: { gold: 0, silver: 0, brass: 199 } })] } as unknown as Combatant;
    expect(totalEncumbrance(bourse199)).toBe(0);
    const bourse400 = { items: [item({ enc: 0, money: { gold: 0, silver: 0, brass: 400 } })] } as unknown as Combatant;
    expect(totalEncumbrance(bourse400)).toBe(2);
    // mêlées de pièces réparties sur les 3 dénominations : le compte total de pièces prime, pas la valeur.
    const mixed = { items: [item({ enc: 0, money: { gold: 100, silver: 150, brass: 150 } })] } as unknown as Combatant; // 400 pièces
    expect(totalEncumbrance(mixed)).toBe(2);
  });
  it('amputation de main : arme à deux mains exclue de la dotation ; Merveille PORTÉE la rétablit (LDB 18 l.263 / 73)', () => {
    const c = {
      characteristics: { force: 30, endurance: 30 },
      traumas: [{ label: 'Main', location: 'brasD', ops: [{ op: 'maxWeaponHands', hands: 1 }], prosthesis: [{ id: 'merveille-d-ingenierie', cancels: 'all' }] }],
      items: [item({ label: 'Espadon', kind: 'melee', damage: { plusBF: true, flat: 5 }, subType: 'deux-mains', equipped: true })],
    } as unknown as Combatant;
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.label)).not.toContain('Espadon'); // pas d'arme à 2 mains avec une main amputée
    c.items!.push(item({ trappingId: 'merveille-d-ingenierie', label: "Merveille d'ingénierie", subType: 'protheses', equipped: true }));
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.label)).toContain('Espadon'); // prothèse portée → arme à 2 mains de nouveau utilisable
  });
  it('Crochet porté (prothèse) fournit une arme « Dague » (+BF+2, LDB 73)', () => {
    const c = { characteristics: { force: 30, endurance: 30 }, items: [{ ...itemFromTrappingById('crochet', idsDeTest)!, equipped: true }] } as unknown as Combatant;
    recomputeLoadout(c);
    const cr = c.weapons.find((w) => w.label === 'Crochet');
    expect(damageString(cr!.damage)).toBe('+BF+2');
  });
  it('amputation de main : loadout Arc (2 mains) exclu → Mains nues ; loadout Arbalète de poing (1 main) utilisable', () => {
    const c = {
      characteristics: { force: 30, endurance: 30 },
      traumas: [{ label: 'Main', location: 'brasD', ops: [{ op: 'maxWeaponHands', hands: 1 }] }],
      items: [
        item({ uid: 'arc', label: 'Arc long', kind: 'distance', subType: 'Arc', hands: 2, equipped: true }),
        item({ uid: 'arb', label: 'Arbalète de poing', kind: 'distance', subType: 'Arbalète', hands: 1, equipped: true }),
      ],
      loadouts: [{ id: 'larc', name: 'Arc', main: 'arc' }, { id: 'larb', name: 'Arbalète', main: 'arb' }],
      activeLoadoutId: 'larc',
    } as unknown as Combatant;
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.label)).toEqual(['Mains nues']); // Arc à 2 mains exclu par l'amputation
    c.activeLoadoutId = 'larb';
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.label)).toContain('Arbalète de poing'); // 1 main → utilisable
  });
  it('amputation de la main SECONDAIRE (brasG) : le bouclier (slot secondaire) tombe ; l’arme directrice reste (LDB 18)', () => {
    const c = {
      characteristics: { force: 30, endurance: 30 },
      traumas: [{ label: 'Main', location: 'brasG', ops: [{ op: 'maxWeaponHands', hands: 1 }] }],
      items: [
        item({ uid: 'ep', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true }),
        item({ uid: 'bo', trappingId: 'bouclier', label: 'Bouclier', kind: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [{ id: 'protectrice', value: 1 }, { id: 'defensive' }], equipped: true }),
      ],
      loadouts: [{ id: 'l1', name: 'Épée+Bouclier', main: 'ep', secondaire: 'bo' }],
      activeLoadoutId: 'l1',
    } as unknown as Combatant;
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.label)).toContain('Épée');
    expect(c.weapons.map((w) => w.trappingId)).not.toContain('bouclier'); // main secondaire amputée → impossible de tenir le bouclier
  });
  it('amputation de la main DIRECTRICE (brasD) : arme directrice conservée (−20, adaptation) ; la 2e arme (slot secondaire) tombe', () => {
    const c = {
      characteristics: { force: 30, endurance: 30 },
      traumas: [{ label: 'Main', location: 'brasD', ops: [{ op: 'maxWeaponHands', hands: 1 }] }],
      items: [
        item({ uid: 'ep', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true }),
        item({ uid: 'da', label: 'Dague', kind: 'melee', damage: { plusBF: true, flat: 0, bare: true }, equipped: true }),
      ],
      loadouts: [{ id: 'l1', name: 'Deux armes', main: 'ep', secondaire: 'da' }],
      activeLoadoutId: 'l1',
    } as unknown as Combatant;
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.label)).toContain('Épée'); // conservée (il reste une main)
    expect(c.weapons.map((w) => w.label)).not.toContain('Dague'); // une seule main fonctionnelle → la 2e arme tombe
  });
  it('amputation des DEUX mains : Mains nues seulement', () => {
    const c = {
      characteristics: { force: 30, endurance: 30 },
      traumas: [
        { label: 'Main', location: 'brasD', ops: [{ op: 'maxWeaponHands', hands: 1 }] },
        { label: 'Main', location: 'brasG', ops: [{ op: 'maxWeaponHands', hands: 1 }] },
      ],
      items: [item({ uid: 'ep', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true })],
      loadouts: [{ id: 'l1', name: 'X', main: 'ep' }],
      activeLoadoutId: 'l1',
    } as unknown as Combatant;
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.label)).toEqual(['Mains nues']);
  });
  it('auto-prune : un slot pointant vers une arme DÉTRUITE (Incident de Tir / usure) est vidé', () => {
    const c = {
      characteristics: { force: 30, endurance: 30 },
      items: [item({ uid: 'ep', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true, destroyed: true })],
      loadouts: [{ id: 'l1', name: 'X', main: 'ep' }],
      activeLoadoutId: 'l1',
    } as unknown as Combatant;
    recomputeLoadout(c);
    expect(c.loadouts![0].main).toBeUndefined(); // slot vidé (l'arme détruite n'est plus tenable)
    expect(c.weapons.map((w) => w.label)).toEqual(['Mains nues']);
  });
  it('Merveille d’ingénierie (cancels all) sur la main secondaire amputée : le bouclier reste utilisable (LDB 73)', () => {
    const c = {
      characteristics: { force: 30, endurance: 30 },
      traumas: [{ label: 'Main', location: 'brasG', ops: [{ op: 'maxWeaponHands', hands: 1 }], prosthesis: [{ id: 'merveille-d-ingenierie', cancels: 'all' }] }],
      items: [
        item({ uid: 'ep', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, equipped: true }),
        item({ uid: 'bo', trappingId: 'bouclier', label: 'Bouclier', kind: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [{ id: 'protectrice', value: 1 }], equipped: true }),
        item({ trappingId: 'merveille-d-ingenierie', label: "Merveille d'ingénierie", subType: 'protheses', equipped: true }),
      ],
      loadouts: [{ id: 'l1', name: 'X', main: 'ep', secondaire: 'bo' }],
      activeLoadoutId: 'l1',
    } as unknown as Combatant;
    recomputeLoadout(c);
    expect(c.weapons.map((w) => w.trappingId)).toContain('bouclier'); // prothèse « tout » → main rétablie, bouclier de nouveau tenu
  });
  it('prothèse PORTÉE = Enc 0 ; possédée mais non portée = son Enc (LDB 73)', () => {
    const worn = { items: [item({ label: 'Fausse jambe', subType: 'protheses', enc: 2, equipped: true })] } as unknown as Combatant;
    expect(totalEncumbrance(worn)).toBe(0);
    const carried = { items: [item({ label: 'Fausse jambe', subType: 'protheses', enc: 2, equipped: false })] } as unknown as Combatant;
    expect(totalEncumbrance(carried)).toBe(2);
  });
  it("maxEncumbrance = Bonus de Force + Bonus d'Endurance (LDB)", () => {
    expect(maxEncumbrance({ characteristics: { force: 35, endurance: 42 } } as unknown as Combatant)).toBe(3 + 4);
  });
  it('maxEncumbrance : +2 par niveau de Costaud (LDB talents)', () => {
    const c = { characteristics: { force: 30, endurance: 30 }, talents: [{ talentId: 'costaud', times: 1 }] } as unknown as Combatant;
    expect(maxEncumbrance(c)).toBe(3 + 3 + 2); // BF+BE + Costaud×2
  });
  it("totalEncumbrance : `sizeFor` ne double JAMAIS l'Enc à l'exécution — le catalogue ogre est déjà saisi à son Enc final (ADE II 2 l.651/l.755, valeurs vérifiées contre les tables l.656-701)", () => {
    const native = { items: [item({ label: 'Massue ogre', enc: 2, sizeFor: 'grande' })] } as unknown as Combatant;
    expect(totalEncumbrance(native)).toBe(2);
    const noSizeFor = { items: [item({ label: 'Épée', enc: 1 })] } as unknown as Combatant;
    expect(totalEncumbrance(noSizeFor)).toBe(1);
  });
  it("catalogue ogre réel (`massue-ogre`) : Enc au total = son Enc de catalogue tel quel (2), jamais doublé", () => {
    const massue = itemFromTrappingById('massue-ogre', idsDeTest)!;
    expect(massue.sizeFor).toBe('grande');
    const c = { items: [{ ...massue, equipped: false }] } as unknown as Combatant;
    expect(totalEncumbrance(c)).toBe(2);
  });
  it('totalEncumbrance : une armure ÉQUIPÉE (portée) compte −1 ; arme tenue et armure rangée non (LDB Enc. l.22)', () => {
    const c = {
      items: [
        item({ label: 'Armure de cuir', kind: 'armor', enc: 1, equipped: true }), // portée → 0
        item({ label: 'Cotte de mailles', kind: 'armor', enc: 2, equipped: true }), // portée → 1
        item({ label: 'Plastron rangé', kind: 'armor', enc: 2, equipped: false }), // rangé → 2
        item({ label: 'Épée', kind: 'melee', enc: 1, equipped: true }), // tenue, non « portée » → 1
      ],
    } as unknown as Combatant;
    expect(totalEncumbrance(c)).toBe(0 + 1 + 2 + 1);
  });
  it('itemFromTrappingById : trapping inconnu → null', () => {
    expect(itemFromTrappingById('objet-totalement-imaginaire-xyz', idsDeTest)).toBeNull();
  });
  it('itemFromTrappingById : objet du catalogue = identifié (qualités connues) (#2)', () => {
    const it = itemFromTrappingById('hallebarde', idsDeTest);
    expect(it).toBeTruthy();
    expect(it!.identified).not.toBe(false); // connu (undefined = identifié par défaut)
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
  it('contrat anti-exploit : un misc TRANSPORTÉ équipé ne réduit PAS son Enc, un vêtement équipé le réduit de 1 (LDB 61 l.21)', () => {
    const corde = itemFromTrappingById('corde', idsDeTest)!; // possessions-diverses, enc 1
    expect(corde.subType).toBe('possessions-diverses');
    const equippedCorde = { items: [{ ...corde, equipped: true }] } as unknown as Combatant;
    expect(totalEncumbrance(equippedCorde)).toBe(corde.enc); // pas de réduction : la corde se TRANSPORTE

    const vetements = itemFromTrappingById('vetements', idsDeTest)!; // vetements-et-accessoires, enc 1
    expect(vetements.subType).toBe('vetements-et-accessoires');
    const equippedVetements = { items: [{ ...vetements, equipped: true }] } as unknown as Combatant;
    expect(totalEncumbrance(equippedVetements)).toBe(Math.max(0, vetements.enc - 1));
  });
});

describe('totalEncumbrance — qualités d’artisanat (LDB 60 l.18/62)', () => {
  const enc = (items: ItemInstance[]) => totalEncumbrance({ items } as unknown as Combatant);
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
    ({ characteristics: { force: 30, endurance: 30 }, items, armour: emptyArmour() }) as unknown as Combatant;

  it('recomputeLoadout dérive la PA NETTE des dégâts de l’Emplacement (plancher 0)', () => {
    const c = heroWith([item({ kind: 'armor', pa: 3, locs: ['corps'], equipped: true, usure: { corps: 1 } })]);
    recomputeLoadout(c);
    expect(c.armour.corps).toBe(2);
  });
  it('Emplacement inutilisable (Dégâts > PA) → n’apporte plus de PA à cet Emplacement, la pièce protège les autres', () => {
    const c = heroWith([item({ kind: 'armor', pa: 2, locs: ['brasG', 'brasD', 'corps'], equipped: true, usure: { corps: 3 } })]);
    recomputeLoadout(c);
    expect(c.armour).toMatchObject({ corps: 0, brasG: 2, brasD: 2 });
  });
  it('damageArmour : une cotte de mailles touchée au Corps ne perd ses PA qu’au Corps (LDB 63 l.19)', () => {
    const c = heroWith([item({ kind: 'armor', pa: 2, locs: ['brasG', 'brasD', 'corps'], equipped: true })]);
    recomputeLoadout(c);
    damageArmour(c, 'corps');
    expect(c.armour).toMatchObject({ corps: 1, brasG: 2, brasD: 2 });
    expect(c.items![0].usure).toEqual({ corps: 1 });
  });
  it('damageArmour (héros) : endommage la pièce la plus solide + re-dérive', () => {
    const c = heroWith([item({ kind: 'armor', pa: 3, locs: ['corps'], equipped: true })]);
    recomputeLoadout(c);
    expect(damageArmour(c, 'corps')).toMatchObject({ genre: 'objet', objet: { armure: 'corps' }, valeur: -1, issue: 'usee' });
    expect(c.armour.corps).toBe(2);
  });
  it('damageArmour (ennemi sans items : armure plate) : décrément direct', () => {
    const enemy = { armour: { ...emptyArmour(), tete: 2 } } as unknown as Combatant;
    expect(damageArmour(enemy, 'tete')).toMatchObject({ genre: 'objet', objet: { armure: 'tete' }, valeur: -1, issue: 'usee' });
    expect(enemy.armour.tete).toBe(1);
  });
  it('damageArmour : pas d’armure utilisable → false', () => {
    expect(damageArmour({ armour: emptyArmour() } as unknown as Combatant, 'corps')).toBeNull();
  });
});

/** Mutation fabriquée : `ap` partout, marquée hors Déviation ou non. */
const mutationAP = (id: string, amount: number, noDeviation?: boolean): Mutation =>
  ({ id, type: 'mutations', label: id, desc: '', kind: 'physique', roll: 0, passive: [{ op: 'ap', amount, ...(noDeviation ? { noDeviation } : {}) }] });

/** LDB 85 l.325, l.447 ; LDB 63 l.19 ; LDB 62 l.135 */
describe('endommagerLEquipementPorte — toutes les Armures et Armes portées subissent 1 Dégât', () => {
  const porteur = (items: ItemInstance[], main?: string, off?: string): Combatant => {
    const c = (blessuresSurLeProfil({ id: 'h', label: 'H', kind: 'heros', characteristics: { force: 30, endurance: 30 } as any, items, armour: emptyArmour(),
      talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: 0,
      loadouts: [{ id: 'l1', name: 'set', main, secondaire: off }], activeLoadoutId: 'l1' }) as unknown as Combatant);
    recomputeLoadout(c);
    return c;
  };
  const arme = (uid: string, p: Partial<ItemInstance> = {}): ItemInstance =>
    item({ uid, label: uid, kind: 'melee', subType: 'Base', hands: 1, equipped: true, damage: { plusBF: true, flat: 4 }, ...p });

  it('chaque pièce portée perd 1 PA, chaque arme tenue prend 1 Dégât ; une pièce rangée est intacte', () => {
    const c = porteur([
      item({ uid: 'casque', kind: 'armor', pa: 2, locs: ['tete'], equipped: true }),
      item({ uid: 'veste', kind: 'armor', pa: 1, locs: ['corps'], equipped: true }),
      item({ uid: 'sac', kind: 'armor', pa: 3, locs: ['corps'], equipped: false }),
      arme('epee'), arme('dague', { damage: { plusBF: true, flat: 2 } }),
    ], 'epee', 'dague');
    expect(endommagerLEquipementPorte(c)).toEqual({ localisations: 2, armes: 2 });
    expect(c.armour.tete).toBe(1);
    expect(c.armour.corps).toBe(0);
    expect(c.items!.find((i) => i.uid === 'sac')!.damageTaken).toBeUndefined();
    expect(c.items!.find((i) => i.uid === 'epee')!.damageTaken).toBe(1);
    expect(c.items!.find((i) => i.uid === 'dague')!.damageTaken).toBe(1);
  });
  it('les armes de TOUS les sets sont portées ; une arme rangée dans un contenant ne l’est pas', () => {
    const c = porteur([arme('epee'), arme('hache', { equipped: false }), arme('arc', { equipped: false, inside: 'sac' })], 'epee');
    c.loadouts!.push({ id: 'l2', main: 'hache' });
    expect(endommagerLEquipementPorte(c).armes).toBe(2);
    expect(c.items!.map((i) => [i.uid, i.damageTaken])).toEqual([['epee', 1], ['hache', 1], ['arc', undefined]]);
  });
  it('arme Incassable : intacte', () => {
    const c = porteur([arme('runique', { qualities: [{ id: 'incassable' }] })], 'runique');
    expect(endommagerLEquipementPorte(c).armes).toBe(0);
    expect(c.items![0].damageTaken).toBeUndefined();
  });
  it('arme réduite à +0 par ses Dégâts (improvisée, LDB 62 l.135) : détruite, Mains nues en main', () => {
    const c = porteur([arme('baton', { damage: { plusBF: true, flat: 1 }, damageTaken: 1 })], 'baton');
    expect(endommagerLEquipementPorte(c).armes).toBe(1);
    expect(c.items![0].destroyed).toBe(true);
    expect(tientUneArme(c.weapons)).toBe(false);
  });
  it('Arme improvisée du catalogue : inutile dès son premier Dégât (LDB 62 l.135)', () => {
    const it0 = { ...itemFromTrappingById('arme-improvisee', idsDeTest)!, uid: 'chaise', equipped: true };
    const c = porteur([it0], 'chaise');
    expect(endommagerLEquipementPorte(c).armes).toBe(1);
    expect(c.items![0].destroyed).toBe(true);
    expect(tientUneArme(c.weapons)).toBe(false);
  });
  it('statbloc sans objet : l’armure plate perd 1 PA à chaque Localisation qui en a ; les attaques naturelles sont épargnées', () => {
    const griffe = buildWeapon({ label: 'Griffes', natural: true, damage: { plusBF: true, flat: 3 }, uid: 'griffes' });
    const lame = buildWeapon({ label: 'Lame', damage: { plusBF: true, flat: 4 }, uid: 'lame' });
    const c = { items: [], weapons: [griffe, lame], armour: { ...emptyArmour(), tete: 2, corps: 1 } } as unknown as Combatant;
    expect(endommagerLEquipementPorte(c)).toEqual({ localisations: 2, armes: 1 });
    expect(c.armour).toMatchObject({ tete: 1, corps: 0, brasG: 0 });
    expect(griffe.damageTaken).toBeUndefined();
    expect(lame.damageTaken).toBe(1);
  });

  it('héros muté sans pièce portée : l’usure se compte sur la mutation, son `passive` intact, et survit au recalcul et au JSON', () => {
    const c = porteur([]);
    c.mutations = [mutationAP('peau', 2)];
    const passive = structuredClone(c.mutations[0].passive);
    recomputeLoadout(c);
    expect(c.armour).toEqual({ ...emptyArmour(), tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 });
    expect(endommagerLEquipementPorte(c)).toEqual({ localisations: 6, armes: 0 });
    recomputeLoadout(c);
    expect(c.armour).toEqual({ ...emptyArmour(), tete: 1, brasG: 1, brasD: 1, corps: 1, jambeG: 1, jambeD: 1 });
    expect(endommagerLEquipementPorte(c)).toEqual({ localisations: 6, armes: 0 });
    expect(endommagerLEquipementPorte(c)).toEqual({ localisations: 0, armes: 0 });
    expect(c.mutations[0].passive).toEqual(passive);
    expect(c.mutations[0].usure).toEqual({ tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 });
    const relu = JSON.parse(JSON.stringify(c)) as Combatant;
    recomputeLoadout(relu);
    expect(relu.armour).toEqual(emptyArmour());
  });
  it('héros muté : une pièce portée prend l’usure à sa Localisation, la mutation l’ailleurs ; une Localisation sans PA n’est pas comptée', () => {
    const c = porteur([item({ uid: 'casque', kind: 'armor', pa: 2, locs: ['tete'], equipped: true })]);
    c.mutations = [{ ...mutationAP('cornes', 1), passive: [{ op: 'ap', loc: 'corps', amount: 1 }] }];
    recomputeLoadout(c);
    expect(endommagerLEquipementPorte(c)).toEqual({ localisations: 2, armes: 0 });
    recomputeLoadout(c);
    expect(c.armour).toMatchObject({ tete: 1, corps: 0, brasG: 0 });
  });
});

/** LDB 63 l.19, l.30 ; EDO App.2 l.196 */
describe('damageArmour — armure dérivée d’un héros sans pièce à la Localisation', () => {
  const heros = (mutations: Mutation[]): Combatant => {
    const c = (blessuresSurLeProfil({ id: 'h', label: 'H', kind: 'heros', characteristics: { force: 30, endurance: 30 } as any, items: [], armour: emptyArmour(),
      talents: [], skills: [], conditions: [], wounds: blessuresDeBase(10), advantage: 0, mutations }) as unknown as Combatant);
    recomputeLoadout(c);
    return c;
  };

  it('le PA de mutation usé persiste après recalcul', () => {
    const c = heros([mutationAP('peau', 2)]);
    expect(damageArmour(c, 'corps')).toMatchObject({ genre: 'objet', valeur: -1, issue: 'usee' });
    recomputeLoadout(c);
    expect(c.armour.corps).toBe(1);
    expect(c.armour.tete).toBe(2);
  });
  it('un PA déviable s’use d’abord ; le PA hors Déviation reste, non déviable', () => {
    const c = heros([mutationAP('ecailles', 1, true), mutationAP('peau', 1)]);
    expect(deviatableArmourAt(c, 'corps')).toBe(true);
    expect(damageArmour(c, 'corps')).toMatchObject({ genre: 'objet', valeur: -1, issue: 'usee' });
    recomputeLoadout(c);
    expect(c.armour.corps).toBe(1);
    expect(deviatableArmourAt(c, 'corps')).toBe(false);
    expect(damageArmour(c, 'corps')).toMatchObject({ genre: 'objet', valeur: -1, issue: 'usee' });
    recomputeLoadout(c);
    expect(c.armour.corps).toBe(0);
    expect(damageArmour(c, 'corps')).toBeNull();
  });
});

describe('Munitions & rechargement', () => {
  it('itemFromTrappingById lit subType + qty (préfixe) pour une munition', () => {
    const fleche = itemFromTrappingById('fleche', idsDeTest)!;
    expect(fleche.kind).toBe('ammo');
    expect(fleche.subType).toBe('arc'); // id de Groupe
    expect(fleche.qty).toBe(12);
    expect(fleche.qualities.some((q) => q.id === 'empaleuse')).toBe(true); // runtime = id
  });
  it('weaponWithAmmo combine Dégâts (concaténés) et fusionne les Atouts', () => {
    const arc: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [], subType: 'arc', reload: 0 };
    const fleche = itemFromTrappingById('fleche', idsDeTest)!;
    const w = weaponWithAmmo(arc, fleche);
    expect(w.qualities.some((q) => q.id === 'empaleuse')).toBe(true); // runtime = id
    // La Flèche n'a pas de modificateur de Dégâts → reste +9.
    expect(damageString(w.damage)).toBe('+9');
  });
  describe('weaponWithAmmo : qualité de la munition majorée (+N) ou à Indice (#4346, #4361)', () => {
    const arme = (id: string) => weaponFromItem(itemFromTrappingById(id, idsDeTest)!);
    const tir = (armeId: string, munitionId: string) => weaponWithAmmo(
      findSiegeEngineById(armeId) ? armeDePosteDeTest(armeId) : arme(armeId),
      itemFromTrappingById(munitionId, idsDeTest)!,
    );
    const indice = (w: Weapon, id: string) => w.qualities.find((q) => q.id === id)?.value;
    it.each([
      ['tromblon', 'petites-munitions-et-poudre', 'a-explosion', 4], // Explosion 3 + 1 : LDB 62 l.123, arbitrage #4346 « +1 (Recommandé) »
      ['tromblon-a-meche', 'petites-munitions-et-poudre', 'a-explosion', 1], // arme sans Explosion : arbitrage #4346 « La qualité à N (Recommandé) »
      ['tromblon-a-meche', 'ferraille-et-poudre', 'tir-de-zone', 6], // Tir de zone 3 + 3 : AA 08 l.496
      ['mortier-a-main', 'grappin-munition', 'recharge', 4], // Recharge 2 + 2 : AA 08 l.497
      ['mortier-ade2', 'bombe-incendiaire-mortier', 'a-explosion', 4], // la munition remplace : arbitrage #4361 « Celle de la munition (Recommandé) »
      ['canon-ade2', 'boulet-et-poudre', 'a-explosion', 2],
    ])('%s + %s : %s %d, et l’arme tirée ne porte aucune majoration', (armeId, munitionId, qualite, attendu) => {
      const w = tir(armeId, munitionId);
      expect(indice(w, qualite)).toBe(attendu);
      expect(w.qualities.filter((q) => q.majoration != null)).toEqual([]);
    });
    it('`reload` de l’arme tirée suit la Recharge fusionnée : mortier à main + grappin → 4 (AA 08 l.497 ; #4417)', () => {
      expect(tir('mortier-a-main', 'grappin-munition').reload).toBe(4);
    });
    it('une qualité de munition sans Indice laisse celle de l’arme inchangée (Empaleuse de la Flèche)', () => {
      const arc: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [{ id: 'empaleuse' }], subType: 'arc', reload: 0 };
      expect(weaponWithAmmo(arc, itemFromTrappingById('fleche', idsDeTest)!).qualities).toEqual([{ id: 'empaleuse' }]);
    });
  });
  it('compatibleAmmo filtre par subType et qty>0', () => {
    const c = { items: [itemFromTrappingById('fleche', idsDeTest), itemFromTrappingById('carreau', idsDeTest)] } as unknown as Combatant;
    const arc: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], subType: 'arc', reload: 0 };
    const list = compatibleAmmo(findTrappingById, c, arc);
    expect(list.length).toBe(1);
    expect(list[0].label).toBe('Flèche');
  });
  it('compatibleAmmo : Poudre noire ET Ingénierie acceptent les munitions « Poudre noire et ingénierie » (LDB 62 l.120)', () => {
    const c = { items: [itemFromTrappingById('balle-et-poudre', idsDeTest)] } as unknown as Combatant;
    const pistolet: Weapon = { label: 'Pistolet', type: 'distance', damage: { plusBF: false, flat: 8 }, qualities: [{ id: 'pistolet' }], subType: 'poudre-noire', reload: 1 };
    const arqRep: Weapon = { label: 'Arquebus à répétition', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], subType: 'ingenierie', reload: 5 };
    expect(compatibleAmmo(findTrappingById, c, pistolet).map((a) => a.label)).toContain('Balle et Poudre');
    expect(compatibleAmmo(findTrappingById, c, arqRep).map((a) => a.label)).toContain('Balle et Poudre');
  });
  it('compatibleAmmo : une arme de siège ne charge que les munitions de sa fiche (AA 10 l.150 ; MDG 12 l.410-424)', () => {
    const c = { items: ['carreau-de-baliste', 'mitraille-et-poudre', 'bombe-de-mortier'].map((id) => itemFromTrappingById(id, idsDeTest)) } as unknown as Combatant;
    const canon = armeDePosteDeTest('canon-moyen');
    expect(compatibleAmmo(findTrappingById, c, canon).map((a) => a.trappingId)).toEqual(['mitraille-et-poudre']);
  });
  describe('munitions d’Aux Armes : chacune se charge dans sa famille d’arme (AA 08 l.366-381, l.486-500 ; #4356)', () => {
    const MUNITIONS_AA = ['baton-pointu', 'fleche-barbelee', 'fleche-bodkin', 'bille-de-plomb', 'caillou', 'balle-de-gros-calibre-et-poudre', 'bombe-explosive', 'cartouche-en-papier', 'cartouche-et-poudre-de-precision', 'ferraille-et-poudre', 'grappin-munition', 'poudre-impregnee-d-aqshy'];
    const porteur = () => ({ items: MUNITIONS_AA.map((id) => itemFromTrappingById(id, idsDeTest)!) }) as unknown as Combatant;
    const arme = (id: string) => weaponFromItem(itemFromTrappingById(id, idsDeTest)!);
    const chargees = (id: string) => compatibleAmmo(findTrappingById, porteur(), arme(id)).map((a) => a.trappingId);
    it('Arc : bâton pointu, flèches barbelée et bodkin, rien d’autre (AA 08 l.372-376)', () => {
      expect(chargees('arc').sort()).toEqual(['baton-pointu', 'fleche-barbelee', 'fleche-bodkin']);
    });
    it('Fronde : bille de plomb et caillou, rien d’autre (AA 08 l.378-380)', () => {
      expect(chargees('fronde').sort()).toEqual(['bille-de-plomb', 'caillou']);
    });
    it.each([
      ['tromblon', ['ferraille-et-poudre']], // AA 08 l.482
      ['arquebuse', ['cartouche-en-papier', 'cartouche-et-poudre-de-precision', 'poudre-impregnee-d-aqshy']], // AA 08 l.528-530, l.542
      ['haquebute', ['balle-de-gros-calibre-et-poudre']], // AA 08 l.517
      ['mortier-a-main', ['balle-de-gros-calibre-et-poudre', 'bombe-explosive', 'grappin-munition']], // AA 08 l.517, l.521, l.534
    ])('%s charge %j (AA 08 l.487)', (id, attendues) => {
      expect(chargees(id)).toEqual(expect.arrayContaining(attendues));
    });
    it('Porte : la Ferraille chargée dans un tromblon part au tir avec ses Dégâts, Infecté et sa Portée moitié (AA 08 l.495, l.532)', () => {
      const c = porteur();
      const tromblon = { ...arme('tromblon'), ammoUid: c.items!.find((a) => a.trappingId === 'ferraille-et-poudre')!.uid };
      loadWeapon(findTrappingById, c, tromblon);
      const munition = loadedAmmo(findTrappingById, c, tromblon)!;
      expect(munition.trappingId).toBe('ferraille-et-poudre');
      const tir = weaponWithAmmo(tromblon, munition);
      expect(damageString(tir.damage)).toBe('+7');
      expect(tir.qualities.some((q) => q.id === 'infecte')).toBe(true);
      expect(porteeDeTir(findTrappingById, c, tromblon)).toBe(10);
    });
  });
  describe('chargeLArme : une arme qui nomme ses munitions ne charge qu’elles ; les autres, leur famille moins les munitions nommées (#4360)', () => {
    const objet = (id: string) => itemFromTrappingById(id, idsDeTest)!;
    const distances = trappings.filter((t) => t.categorie === 'distance');
    const munitions = trappings.filter((t) => t.categorie === 'ammunition');
    const charge = (armeId: string, munitionId: string) => chargeLArme(findTrappingById, objet(munitionId), objet(armeId));
    const armesQuiChargent = (munitionId: string) => distances.filter((a) => charge(a.id, munitionId)).map((a) => a.id).sort();
    it('Pistolet : balle et poudre seule parmi les munitions à poudre que le livre réserve (LDB 62 l.131 ; AA 08 l.517, l.521, l.534 ; ADE II 02 l.712)', () => {
      expect(charge('pistolet', 'balle-et-poudre')).toBe(true);
      for (const m of ['petites-munitions-et-poudre', 'munitions-improvisees-et-poudre', 'ferraille-et-poudre', 'balle-crache-plomb', 'boulet-crache-plomb', 'grappin-munition', 'bombe-explosive'])
        expect(charge('pistolet', m), m).toBe(false);
    });
    it.each(['tromblon', 'tromblon-a-meche'])('%s : petites munitions, ferraille, munitions improvisées (LDB 62 l.131 ; AA 08 l.482)', (id) => {
      for (const m of ['petites-munitions-et-poudre', 'ferraille-et-poudre', 'munitions-improvisees-et-poudre']) expect(charge(id, m), m).toBe(true);
    });
    it.each([
      ['grappin-munition', ['mortier-a-main']], // AA 08 l.534
      ['bombe-explosive', ['mortier-a-main']], // AA 08 l.521-523
      ['balle-de-gros-calibre-et-poudre', ['haquebute', 'mortier-a-main']], // AA 08 l.517
      ['balle-crache-plomb', ['canon-crache-plomb']], // ADE II 02 l.712
      ['boulet-crache-plomb', ['canon-crache-plomb']], // ADE II 02 l.712
    ])('les armes à distance qui chargent %s : exactement %j', (munitionId, attendues) => {
      expect(armesQuiChargent(munitionId)).toEqual(attendues);
    });
    it.each([
      ['tromblon', 'petites-munitions-et-poudre'], // AA 08 l.482
      ['mortier-a-main', 'bombe-explosive'], // AA 08 l.509
      ['canon-crache-plomb', 'balle-crache-plomb'], // ADE II 02 l.712
    ])('%s : sa munition représentative est %s', (armeId, munitionId) => {
      expect(objet(armeId).defaultAmmo).toBe(munitionId);
    });
    it('une arme qui nomme ses munitions charge exactement sa liste, siège compris (AA 10 l.150 ; MDG 12 l.410-424)', () => {
      for (const a of distances.filter((t) => t.munitions))
        expect(munitions.filter((m) => charge(a.id, m.id)).map((m) => m.id).sort(), a.id).toEqual([...a.munitions!].sort());
    });
    it('une arme sans liste charge sa famille moins les munitions qu’une arme nomme', () => {
      const nommees = new Set(trappings.flatMap((t) => t.munitions ?? []));
      for (const a of distances.filter((t) => !t.munitions)) {
        const famille = ammoFamily(a.subType?.id);
        const attendues = munitions.filter((m) => famille !== '' && ammoFamily(m.subType?.id) === famille && !nommees.has(m.id)).map((m) => m.id);
        expect(munitions.filter((m) => charge(a.id, m.id)).map((m) => m.id), a.id).toEqual(attendues);
      }
    });
  });
  it('recomputeLoadout dérive reload depuis « Recharge N » + subType', () => {
    const c = {
      items: [{ ...itemFromTrappingById('tromblon', idsDeTest)!, equipped: true }],
      weapons: [],
      armour: emptyArmour(),
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    } as unknown as Combatant;
    recomputeLoadout(c);
    const tromblon = c.weapons.find((w) => w.label === 'Tromblon')!;
    expect(tromblon.reload).toBe(2);
    expect(tromblon.subType).toBe('poudre-noire'); // id de Groupe
  });
  it('munition à modificateur de Portée sélectionnée → la Portée (et la bande) de l’arme est modifiée (LDB 62)', () => {
    const bow: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [], subType: 'arc', reload: 0 };
    const heavy = { ...itemFromTrappingById('fleche', idsDeTest)!, ammoRangeMod: { mult: 0.5 as number }, qty: 10 };
    const c = { items: [heavy], ammoUid: heavy.uid } as unknown as Combatant;
    // selectedAmmo récupère la munition équipée et porte son modificateur.
    expect(selectedAmmo(findTrappingById, c, bow)?.ammoRangeMod).toEqual({ mult: 0.5 });
    // Portée pleine 60 m → 30 m avec la munition (expression EXACTE des sites combat).
    const full = effectiveWeaponRange(bow, null, 3);
    const withAmmo = effectiveWeaponRange(bow, selectedAmmo(findTrappingById, c, bow)?.ammoRangeMod, 3);
    expect(full).toBe(60);
    expect(withAmmo).toBe(30);
    // À 6 m (distanceTiles 3) la fourchette se décale : « Bout portant » (pleine) → « Courte portée » (½).
    expect(rangeBandName(3, full!, 2)).toBe('Bout portant');
    expect(rangeBandName(3, withAmmo!, 2)).toBe('Courte portée');
  });
  it('recomputeLoadout : Arc (sans « Recharge ») → reload 0', () => {
    const c = {
      items: [{ ...itemFromTrappingById('arc', idsDeTest)!, equipped: true }],
      weapons: [],
      armour: emptyArmour(),
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    } as unknown as Combatant;
    recomputeLoadout(c);
    const arc = c.weapons.find((w) => w.label === 'Arc')!;
    expect(arc.reload).toBe(0);
    expect(arc.subType).toBe('arc'); // id de Groupe
  });
});

// #222 — hydratation d'un poste d'artillerie : la base est RÉSOLUE du catalogue au spawn, l'état d'instance
// préservé ; une réf inconnue échoue franchement (fail-fast).
describe('hydratePoste (#222) — réf catalogue → arme hydratée, fail-fast', () => {
  const chef = { characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 }, weapons: [] } as unknown as Combatant;

  it('forme NEUVE : `{ trappingId }` → item complet du catalogue, arme dérivée FONCTIONNELLE', () => {
    const p = hydratePoste({ engin: { id: 'canon-moyen' }, side: 'tribord', crewIds: ['g1'] }, 'poste-de-test');
    expect(p.item.trappingId).toBe('canon-moyen');
    const cat = findSiegeEngineById('canon-moyen')!;
    expect(p.item.damage).toEqual(cat.damage); // base RÉSOLUE (jamais copiée en donnée)
    expect(p.item.qualities.map((q) => q.id)).toEqual(cat.qualities.map((q) => q.id));
    expect(p.side).toBe('tribord');
    expect(p.crewIds).toEqual(['g1']);
    const w = mannedPosteWeapon(chef, p)!; // tir/recharge : l'arme dérivée porte le canon complet
    expect(w.type).toBe('distance');
    expect(w.mountSide).toBe('tribord');
    expect(w.reload).toBeGreaterThan(0); // Recharge N (canon moyen)
  });

  it('uid : celui de sa place (#2907)', () => {
    expect(hydratePoste({ engin: { id: 'pierrier' } }, 'poste-de-test').item.uid).toBe('poste-de-test');
  });

  it.each(['engin-inexistant-222', 'dague'])('un poste refuse une référence hors catalogue des engins : %s', (trappingId) => {
    expect(() => hydratePoste({ engin: { id: trappingId } }, 'poste-de-test')).toThrow(/Engin de siège inconnu/);
  });

  it('coffre : chaque munition est le gabarit du catalogue à sa quantité, sous l’uid de sa place ; la choisie la désigne (MDG 12 l.410-424)', () => {
    const p = hydratePoste({ engin: { id: 'canon-moyen' }, ammo: { 'boulet-et-poudre': 12, 'mitraille-et-poudre': 4 }, selectedAmmo: { id: 'mitraille-et-poudre' } }, 'poste-de-test');
    expect(p.ammo).toEqual([
      { ...gabaritDObjet('boulet-et-poudre'), uid: 'poste-de-test-boulet-et-poudre', qty: 12 },
      { ...gabaritDObjet('mitraille-et-poudre'), uid: 'poste-de-test-mitraille-et-poudre', qty: 4 },
    ]);
    expect(p.ammoUid).toBe('poste-de-test-mitraille-et-poudre');
  });

});

describe('wornArmourPoints (#612) — une pièce `destroyed` ne fournit plus de PA', () => {
  const armor = (p: Partial<ItemInstance> = {}): ItemInstance =>
    ({ uid: 'a', label: 'Cuirasse', kind: 'armor', qualities: [], enc: 1, equipped: true, pa: 2, locs: ['corps'], ...p } as unknown as ItemInstance);

  it('équipée et NON détruite : sa PA nette compte', () => {
    const pa = wornArmourPoints([armor()]);
    expect(pa.corps).toBe(2);
  });

  it('équipée mais `destroyed: true` : ne compte plus (0 PA sur ses localisations)', () => {
    const pa = wornArmourPoints([armor({ destroyed: true })]);
    expect(pa.corps).toBe(0);
  });
});

describe('axe d’ALLONGE — ids STABLES (LDB 62 l.156-164)', () => {
  it('les libellés d’Allonge du catalogue tombent sur l’axe, dans l’ordre RAW', () => {
    const catalogue = [...new Set(trappings.map((t) => t.reach).filter((r): r is NonNullable<typeof r> => !!r))];
    // Toute Allonge du CATALOGUE tombe sur l'axe, SAUF « Variable » — la valeur que le livre imprime
    // pour l'Arme improvisée (LDB 62 l.31), hors axe par nature (elle dépend de l'objet saisi).
    expect(catalogue.filter((r) => reachIdOf(r) == null)).toEqual(['Variable']);
    expect(reachIdOf('Très courte')).toBe('tres-courte');
    expect(reachIdOf('Considérable')).toBe('considerable');
    const rangs = ['Personnelle', 'Très courte', 'Courte', 'Moyenne', 'Longue', 'Très longue', 'Considérable'].map(reachRankOf);
    expect(rangs).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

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
    }));
    expect(w.label).toBe('Poings');
    expect(w.damage).toEqual({ plusBF: true, flat: 3 });
    expect(w.reach).toBe('Courte');
    expect(w.subType).toBe('parade');
    expect(w.qualities.some((q) => q.id === 'assommante')).toBe(true);
  });

  it('donnée réelle (LDB 62 l.28) : +BF+0, Personnelle, Inoffensive', () => {
    const w = unarmedWeapon();
    expect(w.damage).toEqual({ plusBF: true, flat: 0 });
    expect(w.reach).toBe('Personnelle');
    expect(w.qualities.some((q) => q.id === 'inoffensive')).toBe(true);
  });

  it('entrée absente = donnée cassée, BRUYANTE — plus aucun repli codé en dur', () => {
    expect(() => unarmedWeapon(() => undefined)).toThrow(/mains-nues/);
  });
});

/** LDB 62 l.28 ; #2967 */
describe('isUnarmed — la marque intrinsèque naît avec l’arme', () => {
  const w = (over: Partial<Weapon>): Weapon =>
    ({ uid: 'w1', label: 'Mains nues', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], ...over }) as Weapon;

  it('l’arme canonique naît mains nues', () => {
    expect(isUnarmed(unarmedWeapon())).toBe(true);
  });

  it('l’arme dérivée d’une instance garde sa marque', () => {
    expect(isUnarmed(weaponFromItem(itemFromTrappingById('mains-nues', idsDeTest)!))).toBe(true);
  });

  it('une arme réelle du catalogue n’est jamais « mains nues », ni une arme sans identité', () => {
    expect(isUnarmed(w({ trappingId: 'epee', label: 'Épée' }))).toBe(false);
    expect(isUnarmed(w({ label: 'Arme de créature' }))).toBe(false);
  });
});

// `LDB 62 l.28` : les Mains nues ne sont pas une VRAIE arme tenue (`tientUneArme`), et le repli ne les double jamais.
describe('lacherLArme — idempotent sur les Mains nues', () => {
  it('tientUneArme([Mains nues]) est faux, et deux lâchers rendent [Mains nues]', () => {
    expect(tientUneArme([unarmedWeapon()])).toBe(false);
    const epee = { uid: 'sb-1', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
    const c = { id: 'e', kind: 'ennemi', items: [], weapons: [epee] } as unknown as Combatant;
    lacherLArme(c, epee);
    lacherLArme(c, epee);
    expect(c.weapons.map((w) => w.label)).toEqual(['Mains nues']);
  });
});

// Arme DÉRIVÉE d'un objet porté (`derivedWeapon`) : son objet source est l'objet porté ; détruit, il ne dérive plus rien.
describe('arme dérivée (Crochet) — objet source et destruction', () => {
  it('l’arme porte `derivedFromItem`, et un Crochet détruit n’est plus dérivé', () => {
    const crochet = { ...itemFromTrappingById('crochet', idsDeTest)!, uid: 'crochet-1', equipped: true };
    const c = { id: 'h', kind: 'heros', items: [crochet], weapons: [], traits: [], activeEffects: [] } as unknown as Combatant;
    recomputeLoadout(c);
    expect(c.weapons.find((w) => w.label === 'Crochet')?.derivedFromItem).toBe('crochet-1');
    crochet.destroyed = true;
    recomputeLoadout(c);
    expect(c.weapons.some((w) => w.label === 'Crochet')).toBe(false);
  });
});

// LDB 62 l.143 « Quand elles ne sont pas utilisées ainsi, toutes les armes à deux mains issues du Groupe d'armes de Cavalerie sont aussi considérées comme des armes à Deux Mains ».
describe('Cavalerie (2M) tenue par un cavalier MONTÉ', () => {
  const cavalier = (monte: boolean): Combatant => {
    const c = { id: 'h', kind: 'heros', label: 'Cavalier', characteristics: {}, conditions: [], traits: [], activeEffects: [], weapons: [], items: [{ ...itemFromTrappingById('marteau-a-bec-de-corbin', idsDeTest)!, uid: 'm1', equipped: true }, { ...itemFromTrappingById('bouclier', idsDeTest)!, uid: 'b1', equipped: true }], loadouts: [{ id: 'lo', secondaire: 'b1' }], activeLoadoutId: 'lo' } as unknown as Combatant;
    if (monte) c.mountId = 'cheval';
    return c;
  };

  it('monté : le Marteau à bec-de-corbin choisi en main principale laisse le Bouclier en secondaire', () => {
    const c = cavalier(true);
    loadoutSetSlot(c, 'lo', 'main', 'm1');
    recomputeLoadout(c);
    expect(c.loadouts![0]).toMatchObject({ main: 'm1', secondaire: 'b1' });
    expect(c.weapons.map((x) => x.uid).sort()).toEqual(['b1', 'm1']);
    expect(setADeuxMains(c, c.loadouts![0])).toBe(false);
  });

  it('à pied : la même arme est à deux mains, la main secondaire se vide', () => {
    const c = cavalier(false);
    loadoutSetSlot(c, 'lo', 'main', 'm1');
    expect(c.loadouts![0].secondaire).toBeUndefined();
    expect(setADeuxMains(c, c.loadouts![0])).toBe(true);
  });
});

/** LDB 62 : la Portée d'une arme de jet est BF × N ; la munition sélectionnée la module. */
describe('porteeDeTir — la Portée de l’arme aux mains de SON tireur', () => {
  const tireur = (items: Combatant['items']): Combatant => blessuresSurLeProfil({
    id: 'h', label: 'T', kind: 'heros',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
    wounds: blessuresDeBase(12), advantage: 0, conditions: [],
    weapons: [], armour: emptyArmour(), skills: [], talents: [], movement: 4, items,
  }) as Combatant;
  const arme = (range: Weapon['range']): Weapon => ({ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], range, subType: 'arc', reload: 0 });
  it('arc 60 m, flèche lourde {mult: 0.5} sélectionnée → 30 m', () => {
    const fleche = { ...itemFromTrappingById('fleche', idsDeTest)!, ammoRangeMod: { mult: 0.5 as number }, qty: 10 };
    expect(porteeDeTir(findTrappingById, { ...tireur([fleche]), ammoUid: fleche.uid } as Combatant, arme(60))).toBe(30);
  });
  it('arme de jet {bf: 3}, Force 40 (BF 4) → 12 m', () => {
    expect(porteeDeTir(findTrappingById, tireur([]), arme({ bf: 3 }))).toBe(12);
  });
});
