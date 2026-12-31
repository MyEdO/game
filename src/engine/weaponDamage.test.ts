import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import {
  effectiveWeaponDamage,
  effectiveRange,
  applyAmmoMod,
  effectiveWeaponRange,
  isImprovised,
  damageWeapon,
  effectiveWeapon,
  improvisedProfile,
  solideSaveThreshold,
} from './weaponDamage';
import { resolveQualities } from './qualities/dispatch';
import { recomputeLoadout } from './items/armesDuPorteur';
import { damageString } from './items/arme';
import { itemFromTrappingById } from './items/gabarit';
import { weaponFromItem } from './items/lots';
import type { Weapon, Combatant } from './types';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';

const sourceLdb = { book: 'livre-de-base', page: 294 } as const;
const cavalerie = {
  type: 'trappings', accord: 'masculin', categorie: 'melee', subType: { id: 'cavalerie' },
  capabilities: { improvisedWithoutCharge: true },
  availability: null, price: null,
} as const;
const cat = catalogueDeTest({
  'trappings.json': [
    {
      id: 'arme-improvisee', type: 'trappings', label: 'Arme improvisée', accord: 'feminin', categorie: 'melee',
      subType: { id: 'base' }, damage: { plusBF: true, flat: 1 }, qualities: [{ id: 'inoffensive' }],
      reach: 'Variable', enc: 'Variable', improvised: true, source: sourceLdb,
      availability: null, price: null,
    },
    {
      id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee', subType: null, unarmed: true,
      damage: { plusBF: true, flat: 0 }, qualities: [], availability: null, price: null, source: sourceLdb,
    },
    {
      ...cavalerie, id: 'lance-de-cavalerie', label: 'Lance de cavalerie', damage: { plusBF: true, flat: 6 },
      qualities: [{ id: 'empaleuse' }, { id: 'percutante' }], reach: 'Très longue', enc: 3, source: sourceLdb,
    },
    {
      ...cavalerie, id: 'demi-lance-de-cavalerie', label: 'Demi-lance de cavalerie', damage: { plusBF: true, flat: 5 },
      qualities: [{ id: 'empaleuse' }, { id: 'percutante' }], reach: 'Longue', enc: 2, source: { book: 'aux-armes', page: 90 },
    },
  ],
  'qualities.json': [
    {
      id: 'solide', type: 'qualities', label: 'Solide', polarite: 'atout', subType: 'objet', desc: 'Qualité de la fixture.',
      source: { ...sourceLdb, page: 292 }, capabilities: { repetable: true, encaisse: true }, indice: { label: 'Indice' },
    },
    {
      id: 'incassable', type: 'qualities', label: 'Incassable', polarite: 'atout', subType: 'arme',
      desc: 'Qualité de la fixture.', source: { ...sourceLdb, page: 298 }, capabilities: { unbreakable: true },
    },
  ],
});
const trapping = (id: string) => entreeDe('trappings', id, cat);

const sword = (over: Partial<Weapon> = {}): Weapon => ({ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], ...over });
const bow = (over: Partial<Weapon> = {}): Weapon => ({ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, qualities: [], range: 30, ...over });

/** LDB 62 l.58 ; AA 53 l.23 */
describe('profil hors Charge des armes nées au catalogue', () => {
  it.each(['lance-de-cavalerie', 'demi-lance-de-cavalerie'])('%s déclare sa capacité et la projette', (id) => {
    const item = itemFromTrappingById(id, idsDeTest, trapping, undefined, cat)!;
    const arme = weaponFromItem(item, undefined, undefined, undefined, cat);
    expect(item.capabilities?.improvisedWithoutCharge).toBe(true);
    expect(arme.capabilities?.improvisedWithoutCharge).toBe(true);
    expect(effectiveWeapon(arme, { charged: false }, cat).damage).toEqual({ plusBF: true, flat: 1 });
    expect(effectiveWeapon(arme, { charged: true }, cat)).toBe(arme);
  });
});

describe('effectiveWeaponDamage (LDB 62 l.133)', () => {
  it('réduit les Dégâts de damageTaken', () => {
    expect(effectiveWeaponDamage(sword({ damageTaken: 2 }), { bf: 3, passif: 0 }, cat)).toBe(5); // BF3 + (4-2)
    expect(effectiveWeaponDamage(bow({ damageTaken: 3 }), { bf: 3, passif: 0 }, cat)).toBe(6);   // 9-3, pas de BF
  });
  it('plancher +0 (BF+0) → improvisée, ne descend pas sous BF', () => {
    expect(effectiveWeaponDamage(sword({ damageTaken: 9 }), { bf: 3, passif: 0 }, cat)).toBe(3); // BF+0
    expect(isImprovised(sword({ damageTaken: 4 }), cat)).toBe(true);
    expect(isImprovised(sword({ damageTaken: 3 }), cat)).toBe(false);
    expect(isImprovised(bow({ damageTaken: 9 }), cat)).toBe(true);
  });
  it("préserve une arme non endommagée (dégâts inchangés)", () => {
    const hache: Weapon = { label: 'Hache', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
    expect(effectiveWeaponDamage(hache, { bf: 3, passif: 0 }, cat)).toBe(7); // BF3 + 4, arme intacte
  });
});

describe('effectiveRange (LDB 62) — résolution de la Portée à l’usage (miroir effectiveWeaponDamage)', () => {
  it('mètres fixes (number) → inchangés ; {bf} → BF×N ; null/undefined → null', () => {
    expect(effectiveRange(50, 4)).toBe(50); // arc : 50 m quel que soit le BF
    expect(effectiveRange({ bf: 3 }, 4)).toBe(12); // javelot : BF4 × 3
    expect(effectiveRange({ bf: 1 }, 5)).toBe(5);  // bombe : BF×1
    expect(effectiveRange(null, 4)).toBeNull();
    expect(effectiveRange(undefined, 4)).toBeNull();
  });
  it('DYNAMIQUE : un BF plus haut allonge la Portée de jet (≠ mètres fixes)', () => {
    expect(effectiveRange({ bf: 3 }, 2)).toBe(6);
    expect(effectiveRange({ bf: 3 }, 5)).toBe(15);
    expect(effectiveRange(30, 2)).toBe(30); // fixe : insensible au BF
  });
});

describe('applyAmmoMod + effectiveWeaponRange (LDB 62) — la munition modifie la Portée de l’arme', () => {
  it('applyAmmoMod : {mult} arrondi, {add} ± mètres (plancher 0), null/sans-Portée inchangé', () => {
    expect(applyAmmoMod(50, { facteur: 0.5 })).toBe(25);
    expect(applyAmmoMod(50, { facteur: 0.25 })).toBe(13); // round(12.5)
    expect(applyAmmoMod(50, { add: 50 })).toBe(100);
    expect(applyAmmoMod(50, { add: -10 })).toBe(40);
    expect(applyAmmoMod(5, { add: -10 })).toBe(0); // plancher 0
    expect(applyAmmoMod(50, null)).toBe(50);
    expect(applyAmmoMod(null, { facteur: 0.5 })).toBeNull();
  });
  it('effectiveWeaponRange : arc 50 m + {mult:0.5} → 25 ; + {add:50} → 100 ; sans mod → 50', () => {
    expect(effectiveWeaponRange({ range: 50 }, { facteur: 0.5 }, 3)).toBe(25);
    expect(effectiveWeaponRange({ range: 50 }, { add: 50 }, 3)).toBe(100);
    expect(effectiveWeaponRange({ range: 50 }, null, 3)).toBe(50);
    // arme de JET {bf} : BF×N résolu D'ABORD, puis modificateur de munition.
    expect(effectiveWeaponRange({ range: { bf: 3 } }, { facteur: 0.5 }, 4)).toBe(6); // (4×3=12) → ½ = 6
  });
});

describe('recomputeLoadout — Portée = SPEC COPIÉE (résolue à l’usage, pas au loadout)', () => {
  it('une arme de jet conserve sa spec {bf} sur le Weapon actif (non pré-résolue)', () => {
    const c = hero([{ uid: 'jav', label: 'Javelot', kind: 'distance', damage: { plusBF: true, flat: 0, bare: true }, qualities: [], enc: 1, equipped: true, range: { bf: 3 } }]);
    recomputeLoadout(c, cat);
    const jav = c.weapons.find((w) => w.label === 'Javelot');
    expect(jav?.range).toEqual({ bf: 3 }); // copiée telle quelle ; effectiveRange la résout au tir/affichage
  });
});

describe('effectiveWeapon — bascule Arme improvisée à +0 (LDB 62 l.133)', () => {
  it('arme usée à +0 → +BF+1, Inoffensive, sans Atout (Empaleuse/Perforante perdus)', () => {
    const w = effectiveWeapon(sword({ damageTaken: 4, qualities: [{ id: 'empaleuse' }, { id: 'perforante' }] }), undefined, cat);
    expect(damageString(w.damage)).toBe('+BF+1');
    expect(w.qualities).toEqual([{ id: 'inoffensive' }]);
    expect(effectiveWeaponDamage(w, { bf: 3, passif: 0 }, cat)).toBe(4); // BF3 + 1
  });
  it('arme non usée renvoyée telle quelle (même référence)', () => {
    const w = sword({ damageTaken: 2, qualities: [{ id: 'empaleuse' }] });
    expect(effectiveWeapon(w, undefined, cat)).toBe(w);
  });
});

describe('Solide (Indice) — absorption des Dégâts d’arme + sauvegarde (LDB 60 l.30-32)', () => {
  it('Solide(N) absorbe les N premiers points de damageTaken (pas de pénalité)', () => {
    expect(effectiveWeaponDamage(sword({ damageTaken: 3, qualities: [{ id: 'solide', value: 3 }] }), { bf: 3, passif: 0 }, cat)).toBe(7); // BF3+4 (3 absorbés)
    expect(effectiveWeaponDamage(sword({ damageTaken: 4, qualities: [{ id: 'solide', value: 3 }] }), { bf: 3, passif: 0 }, cat)).toBe(6); // BF3 + (4 - max(0,4-3))
    expect(isImprovised(sword({ damageTaken: 4, qualities: [{ id: 'solide', value: 3 }] }), cat)).toBe(false);
    expect(isImprovised(sword({ damageTaken: 7, qualities: [{ id: 'solide', value: 3 }] }), cat)).toBe(true);
  });
  it('seuil de sauvegarde : 9+ (Solide 1), 8+ (Solide 2), null sans Solide', () => {
    expect(solideSaveThreshold(sword({ qualities: [{ id: 'solide', value: 1 }] }), cat)).toBe(9);
    expect(solideSaveThreshold(sword({ qualities: [{ id: 'solide', value: 2 }] }), cat)).toBe(8);
    expect(solideSaveThreshold(sword({ qualities: [{ id: 'solide', value: 4 }] }), cat)).toBe(6);
    expect(solideSaveThreshold(sword(), cat)).toBeNull();
  });
});

describe('damageWeapon', () => {
  it('incrémente damageTaken', () => { const w = sword(); damageWeapon(w, cat); expect(w.damageTaken).toBe(1); });
  it('Incassable exempte des dégâts', () => {
    const w = sword({ qualities: [{ id: 'incassable' }] });
    damageWeapon(w, cat); expect(w.damageTaken ?? 0).toBe(0);
  });
});

function hero(items: Combatant['items']): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'T', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, items,
  }) as Combatant;
}

describe("recomputeLoadout — propagation des Dégâts d'arme", () => {
  it("propage damageTaken de l'ItemInstance vers le Weapon actif", () => {
    const c = hero([{ uid: 'w1', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], enc: 1, equipped: true, damageTaken: 2 }]);
    recomputeLoadout(c, cat);
    const s = c.weapons.find((w) => w.label === 'Épée');
    expect(s?.damageTaken).toBe(2);
  });
  it("une arme détruite n'est pas équipée (repli mains nues)", () => {
    const c = hero([{ uid: 'w1', label: 'Épée', kind: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], enc: 1, equipped: true, destroyed: true }]);
    recomputeLoadout(c, cat);
    expect(c.weapons.some((w) => w.label === 'Épée')).toBe(false);
    expect(c.weapons.some((w) => w.label === 'Mains nues')).toBe(true);
  });
});

describe('effectiveWeapon — Lance-harpon, corde séparée (ADE II 12 l.75, mode de tir choisi #476)', () => {
  const harpoon = (): Weapon => ({
    label: 'Lance-harpon', type: 'distance', damage: { plusBF: false, flat: 10 }, range: 20,
    qualities: [{ id: 'immobilisante' }, { id: 'recharge', value: 2 }],
  });
  it('sans ctx.harpoonRopeCut : profil de base inchangé (Portée 20, Immobilisante conservée)', () => {
    const w = harpoon();
    const eff = effectiveWeapon(w, undefined, cat);
    expect(eff.range).toBe(20);
    expect(eff.qualities).toEqual([{ id: 'immobilisante' }, { id: 'recharge', value: 2 }]);
  });
  it('ctx.harpoonRopeCut : Portée → 60, Immobilisante perdue, Recharge(2) conservée', () => {
    const eff = effectiveWeapon(harpoon(), { harpoonRopeCut: true }, cat);
    expect(eff.range).toBe(60);
    expect(resolveQualities(eff, cat).map(({ id, indice }) => ({ id, indice }))).toEqual([{ id: 'recharge', indice: 2 }]);
  });
});

describe('improvisedProfile — profil de l’Arme improvisée', () => {
  it('suit le résolveur injecté pour les dégâts, les Atouts et l’Allonge', () => {
    const resolver = (id: string) => {
      const profil = trapping(id);
      return profil && { ...profil, damage: { plusBF: true, flat: 7 } as const, qualities: [{ id: 'assommante' as const }], reach: 'Longue' as const };
    };
    const eff = improvisedProfile(sword(), resolver, cat);
    expect(eff.damage).toEqual({ plusBF: true, flat: 7 });
    expect(eff.qualities).toEqual([{ id: 'assommante' }]);
    expect(eff.reach).toBe('Longue');
  });

  it('profil du livre (LDB 62 l.31) : +BF+1, Inoffensive, Allonge Variable', () => {
    const eff = improvisedProfile(sword(), undefined, cat);
    expect(eff.damage).toEqual({ plusBF: true, flat: 1 });
    expect(eff.qualities).toEqual([{ id: 'inoffensive' }]);
    expect(eff.reach).toBe('Variable');
  });

  it('mécaniques de dérivation conservées : `subType` intact, usure remise à 0, familles bloquées', () => {
    const eff = improvisedProfile(sword({ subType: 'escrime', damageTaken: 5 }), undefined, cat);
    expect(eff.subType).toBe('escrime'); // la Spé de Groupe survit à l'improvisation
    expect(eff.damageTaken).toBe(0);
    expect(eff.noFamilyQualities).toBe(true);
  });

  it('entrée absente = donnée cassée, BRUYANTE — jamais un profil deviné', () => {
    expect(() => improvisedProfile(sword(), () => undefined, cat)).toThrow(/arme-improvisee/);
  });

  it('les 4 branches improvisées d’`effectiveWeapon` rendent TOUTES ce même profil de donnée', () => {
    const ref = improvisedProfile(sword(), undefined, cat);
    const usure = effectiveWeapon(sword({ damageTaken: 9 }), undefined, cat);                                   // LDB 62 l.133
    const lance = effectiveWeapon(weaponFromItem(itemFromTrappingById('lance-de-cavalerie', idsDeTest, trapping, undefined, cat)!, undefined, undefined, undefined, cat), { charged: false }, cat); // l.58
    const contact = effectiveWeapon(sword({ reach: 'Longue' }), { auContact: true }, cat);            // l.174
    const funnel = effectiveWeapon(sword(), { improvised: true }, cat);                               // ADE II 29 l.140
    for (const eff of [usure, lance, contact, funnel]) {
      expect({ damage: eff.damage, qualities: eff.qualities, reach: eff.reach, noFamilyQualities: eff.noFamilyQualities })
        .toEqual({ damage: ref.damage, qualities: ref.qualities, reach: ref.reach, noFamilyQualities: true });
    }
  });
});


it('effectiveWeapon lit le profil improvisé et les Atouts optionnels dans le catalogue reçu', () => {
  const id = 'arme-privee-a-options';
  const profil = {
    id, type: 'trappings', label: 'Arme de la fixture', accord: 'feminin', categorie: 'melee', subType: null, source: sourceLdb,
    availability: null, price: null,
  } as const;
  const impro = trapping('arme-improvisee')!;
  const a = catalogueDeTest({
    ...livreDe(cat),
    'trappings.json': [
      impro,
      { ...profil, qualities: [{ id: 'precise' }, { id: 'defensive' }, { id: 'empaleuse' }], qualitesAuChoix: ['precise', 'defensive'] },
    ],
  });
  const b = catalogueDeTest({
    ...livreDe(cat),
    'trappings.json': [
      { ...impro, damage: { plusBF: true, flat: 7 }, qualities: [{ id: 'assommante' }], reach: 'Longue' },
      { ...profil, qualities: [{ id: 'precise' }, { id: 'defensive' }, { id: 'empaleuse' }], qualitesAuChoix: ['defensive', 'empaleuse'] },
    ],
  });
  const arme = sword({ trappingId: id, qualities: [{ id: 'precise' }, { id: 'defensive' }, { id: 'empaleuse' }] });
  function lire(catalogue: Catalogue) {
    const ordinaire = effectiveWeapon(arme, undefined, catalogue);
    const improvisee = effectiveWeapon(arme, { improvised: true }, catalogue);
    return {
      atout: ordinaire.atoutOptionnel,
      qualites: ordinaire.qualities.map((q) => q.id),
      degats: damageString(improvisee.damage),
      allonge: improvisee.reach,
      qualitesImprovisees: improvisee.qualities.map((q) => q.id),
    };
  }

  const premier = {
    atout: 'precise', qualites: ['precise', 'empaleuse'], degats: '+BF+1',
    allonge: 'Variable', qualitesImprovisees: ['inoffensive'],
  };
  expect(lire(a)).toEqual(premier);
  expect(lire(b)).toEqual({
    atout: 'defensive', qualites: ['precise', 'defensive'], degats: '+BF+7',
    allonge: 'Longue', qualitesImprovisees: ['assommante'],
  });
  expect(lire(a)).toEqual(premier);
});
