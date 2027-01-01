import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { weaponWithAmmo } from '../items/munitions';
import { sommeDesModificateursDR, type ItemInstance, type QualityInstance, type Weapon } from '../types';
import {
  attackDRAdjust,
  craftEncDelta,
  dangerousNine,
  hasQuality,
  isUnbreakable,
  lignesDAttaqueDeLObjet,
  lignesDuTestRateALObjet,
  magazineSize,
  parryDRAdjust,
  qualityArmourBypasses,
  qualityCritTriggered,
  reductionDArmure,
  reloadDRTarget,
  resolveQualities,
} from './dispatch';

const arme = { type: 'qualities', polarite: 'atout', subType: 'arme', desc: 'Qualité de la fixture.' } as const;
const defaut = { ...arme, polarite: 'defaut' } as const;
const sourceLdb = { book: 'livre-de-base', page: 298 } as const;
const sourceAA = { book: 'aux-armes', page: 89 } as const;
const cat = catalogueDeTest({
  'qualities.json': [
    {
      ...arme, id: 'precise', label: 'Précise', source: sourceLdb,
      passive: [{ op: 'weaponRollMod', phase: 'attaque', flatMod: 10 }],
    },
    {
      ...arme, id: 'perforante', label: 'Perforante', source: sourceLdb,
      passive: [{ op: 'armourPierce', amount: 1, bypass: 'nonMetal' }],
      capabilities: { withheldOnRestraint: true },
    },
    {
      ...arme, id: 'pointue', label: 'Pointue', source: sourceLdb,
      passive: [{ op: 'weaponRollMod', phase: 'attaqueReussie', drMod: 1 }],
    },
    {
      ...arme, id: 'empaleuse', label: 'Empaleuse', source: sourceLdb,
      passive: [{ op: 'critOnRoll', mod: 10, equals: 0 }], capabilities: { withheldOnRestraint: true },
    },
    {
      ...arme, id: 'defensive', label: 'Défensive', source: sourceLdb,
      passive: [{ op: 'weaponRollMod', phase: 'paradeDuDefenseur', drMod: 1 }],
    },
    {
      ...defaut, id: 'imprecise', label: 'Imprécise', source: sourceLdb,
      passive: [{ op: 'weaponRollMod', phase: 'attaque', drMod: -1 }],
    },
    {
      ...arme, id: 'a-enroulement', label: 'À Enroulement', source: { ...sourceLdb, page: 297 },
      passive: [{ op: 'weaponRollMod', phase: 'paradeAdverse', drMod: -1 }],
    },
    { ...arme, id: 'incassable', label: 'Incassable', source: sourceLdb, capabilities: { unbreakable: true } },
    {
      ...arme, id: 'solide', label: 'Solide', source: { ...sourceLdb, page: 292 }, subType: 'objet',
      capabilities: { repetable: true }, indice: { label: 'Indice' },
    },
    {
      ...defaut, id: 'desequilibree', label: 'Déséquilibrée', source: sourceAA,
      passive: [{ op: 'weaponRollMod', phase: 'paradeDuDefenseur', drMod: -1 }],
    },
    {
      ...defaut, id: 'arme-d-equipe', label: 'Arme d’équipe', source: { ...sourceAA, page: 124 },
      capabilities: { crewedTeam: -10 },
    },
    { ...defaut, id: 'recharge', label: 'Recharge', source: { ...sourceLdb, page: 299 } },
    { ...arme, id: 'salve', label: 'Salve', source: { ...sourceAA, page: 126 }, capabilities: { salvo: { parTirSuivant: -10 } } },
    {
      ...defaut, id: 'dangereuse', label: 'Dangereuse', source: { ...sourceLdb, page: 299 },
      capabilities: { fumbleOn9: true },
    },
    {
      ...defaut, id: 'poudre-impregnee-d-aqshy', label: 'Poudre imprégnée d’Aqshy', source: { ...sourceAA, page: 104 },
      capabilities: { fumbleDigits: [8, 9] },
    },
    {
      ...arme, id: 'pratique', label: 'Pratique', source: { ...sourceLdb, page: 292 }, subType: 'objet',
      passive: [{ op: 'weaponRollMod', phase: 'testRate', drMod: 1 }],
    },
  ],
});

const SANS_CIBLE = { attaquant: undefined, cible: null };
const w = (qualities: QualityInstance[]): Weapon => ({
  label: 'Arme de la fixture', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities,
});

const poudre: ItemInstance = {
  uid: 'munition-de-la-fixture',
  label: 'Poudre de la fixture',
  kind: 'ammo',
  enc: 0,
  equipped: false,
  damage: { plusBF: false, flat: 2 },
  qualities: [{ id: 'empaleuse' }, { id: 'perforante' }, { id: 'poudre-impregnee-d-aqshy' }],
};

describe('dispatch des qualités par id', () => {
  it('reconnaît une qualité portée avec ou sans Indice', () => {
    expect(hasQuality(w([{ id: 'precise' }]), 'precise', cat)).toBe(true);
    expect(hasQuality(w([{ id: 'solide', value: 3 }]), 'solide', cat)).toBe(true);
    expect(hasQuality(w([{ id: 'perforante' }]), 'precise', cat)).toBe(false);
    expect(hasQuality(undefined, 'precise', cat)).toBe(false);
  });

  it('recopie la qualité résolue avec son Indice et le conserve au round-trip JSON', () => {
    const porteur = w([{ id: 'solide', value: 3 }]);
    const [resolue] = resolveQualities(porteur, cat);
    expect(resolue.indice).toBe(3);
    expect(resolue.instance).toEqual({ id: 'solide', value: 3 });
    expect(resolue.instance).not.toBe(porteur.qualities[0]);
    expect(JSON.parse(JSON.stringify(resolue.instance))).toEqual({ id: 'solide', value: 3 });
  });

  it('tolère un porteur sans qualités', () => {
    const porteur = { label: 'Objet incomplet' } as Weapon;
    expect(resolveQualities(porteur, cat)).toEqual([]);
    expect(hasQuality(porteur, 'precise', cat)).toBe(false);
    expect(lignesDAttaqueDeLObjet(porteur, SANS_CIBLE, cat)).toEqual([]);
    expect(craftEncDelta(porteur, cat)).toBe(0);
  });

  it('Précise ajoute +10 au Test d’attaque (LDB 62 l.290)', () => {
    expect(lignesDAttaqueDeLObjet(w([{ id: 'precise' }]), SANS_CIBLE, cat)).toEqual([{ label: 'Précise', famille: 'jet', value: 10, ref: { category: 'qualities', id: 'precise' } }]);
    expect(lignesDAttaqueDeLObjet(w([]), SANS_CIBLE, cat)).toEqual([]);
  });

  it('Perforante réduit les PA et ignore le non-métal (LDB 62 l.268)', () => {
    const perforante = w([{ id: 'perforante' }]);
    expect(reductionDArmure(perforante, cat)).toBe(1);
    expect(qualityArmourBypasses(perforante, cat)).toEqual(['nonMetal']);
    expect(qualityArmourBypasses(w([{ id: 'precise' }]), cat)).toEqual([]);
  });

  it('Pointue ajoute +1 DR au Test réussi (LDB 62 l.286)', () => {
    const pointue = w([{ id: 'pointue' }]);
    expect(sommeDesModificateursDR(attackDRAdjust(pointue, true, cat))).toBe(1);
    expect(sommeDesModificateursDR(attackDRAdjust(pointue, false, cat))).toBe(0);
    expect(sommeDesModificateursDR(attackDRAdjust(w([]), true, cat))).toBe(0);
  });

  it('Empaleuse déclenche un Critique sur un multiple de 10 (LDB 62 l.246)', () => {
    const empaleuse = w([{ id: 'empaleuse' }]);
    expect(qualityCritTriggered(empaleuse, 20, cat)).toBe(true);
    expect(qualityCritTriggered(empaleuse, 23, cat)).toBe(false);
    expect(qualityCritTriggered(w([]), 20, cat)).toBe(false);
  });

  it('Défensive et À Enroulement se cumulent (LDB 62 l.221, l.238)', () => {
    const defensive = w([{ id: 'defensive' }]);
    const enroulement = w([{ id: 'a-enroulement' }]);
    expect(sommeDesModificateursDR(parryDRAdjust(defensive, w([]), cat))).toBe(1);
    expect(sommeDesModificateursDR(parryDRAdjust(w([]), enroulement, cat))).toBe(-1);
    expect(sommeDesModificateursDR(parryDRAdjust(defensive, enroulement, cat))).toBe(0);
    expect(sommeDesModificateursDR(parryDRAdjust(undefined, w([]), cat))).toBe(0);
  });

  it('Incassable marque l’arme (LDB 62 l.260)', () => {
    expect(isUnbreakable(w([{ id: 'incassable' }]), cat)).toBe(true);
    expect(isUnbreakable(w([]), cat)).toBe(false);
  });

  it('Déséquilibrée pénalise la parade du défenseur (AA 49 l.5)', () => {
    const desequilibree = w([{ id: 'desequilibree' }]);
    expect(sommeDesModificateursDR(parryDRAdjust(desequilibree, w([]), cat))).toBe(-1);
    expect(sommeDesModificateursDR(parryDRAdjust(w([{ id: 'defensive' }]), desequilibree, cat))).toBe(1);
  });
});

describe('qualités d’artillerie', () => {
  it('Arme d’équipe au service d’un seul servant (AA 79 l.3-29)', () => {
    const renfort = (value: number) => w([{ id: 'arme-d-equipe', value }]);
    expect(sommeDesModificateursDR(attackDRAdjust(renfort(2), true, cat))).toBe(0);
    expect(sommeDesModificateursDR(attackDRAdjust(renfort(3), true, cat))).toBe(-1);
    expect(dangerousNine(renfort(4), 19, false, cat)).toBe(true);
    expect(dangerousNine(renfort(3), 19, false, cat)).toBe(false);
    expect(reloadDRTarget({ qualities: [{ id: 'recharge', value: 3 }], reload: 3 }, cat)).toBe(3);
    expect(reloadDRTarget({ ...renfort(2), reload: 3 }, cat)).toBe(6);
  });

  it('Salve donne un chargeur d’Indice (AA 79 l.34)', () => {
    expect(magazineSize(w([{ id: 'salve', value: 7 }]), cat)).toBe(7);
    expect(magazineSize(w([{ id: 'recharge', value: 3 }]), cat)).toBeUndefined();
  });
});

describe('Maladresse de l’arme', () => {
  it('Dangereuse réagit au chiffre 9 sur un échec (LDB 62 l.313)', () => {
    const dangereuse = w([{ id: 'dangereuse' }]);
    expect(dangerousNine(dangereuse, 91, false, cat)).toBe(true);
    expect(dangerousNine(dangereuse, 19, false, cat)).toBe(true);
    expect(dangerousNine(dangereuse, 99, false, cat)).toBe(true);
    expect(dangerousNine(dangereuse, 84, false, cat)).toBe(false);
  });

  it('la Poudre imprégnée d’Aqshy chargée élargit le seuil aux chiffres 8 et 9 (AA 64 l.29)', () => {
    const armee = weaponWithAmmo(w([{ id: 'empaleuse' }]), poudre);
    expect(dangerousNine(armee, 84, false, cat)).toBe(true);
    expect(dangerousNine(armee, 48, false, cat)).toBe(true);
    expect(dangerousNine(armee, 91, false, cat)).toBe(true);
    expect(dangerousNine(armee, 73, false, cat)).toBe(false);
    expect(dangerousNine(armee, 84, true, cat)).toBe(false);
  });

  it('Dangereuse et la poudre combinent les chiffres (LDB 62 l.313, AA 64 l.29)', () => {
    const armee = w([{ id: 'dangereuse' }, { id: 'poudre-impregnee-d-aqshy' }]);
    expect(dangerousNine(armee, 84, false, cat)).toBe(true);
    expect(dangerousNine(armee, 91, false, cat)).toBe(true);
    expect(dangerousNine(armee, 73, false, cat)).toBe(false);
  });
});

it('un Test raté reçoit une ligne de DR par source de passif (LDB 60 l.22, l.58)', () => {
  const objet = {
    ...w([{ id: 'pratique' }]),
    label: 'Marteau de la fixture',
    trappingId: 'marteau',
    passive: [{ op: 'weaponRollMod', phase: 'testRate', drMod: -1 }] satisfies Weapon['passive'],
  };
  expect(lignesDuTestRateALObjet(objet, false, cat)).toEqual([
    { label: 'Pratique', famille: 'jet', dr: 1, ref: { category: 'qualities', id: 'pratique' } },
    { label: 'Marteau de la fixture', famille: 'jet', dr: -1, ref: { category: 'trappings', id: 'marteau' } },
  ]);
  expect(lignesDuTestRateALObjet(objet, true, cat)).toEqual([]);
});
