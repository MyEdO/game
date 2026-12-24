/**
 * Risques d'incantation & Focalisation (LDB 46 l.26-32, l.125, l.130, l.140, l.150-152) :
 * spécialisation par Vent, maladresse de Focalisation élargie, « Repousser les
 * Vents » (−1 DR/PA d'armure portée), Avantage sur l'Incantation (pas la
 * Focalisation).
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant, ItemInstance } from './types';
import {
  castingValue, armourCastDRPenalty, resolveCasting, focusSkillFor,
  incantationArcane, incantationCritique,
  focalisationValue, castingBaseValue, effectiveSpellRangeTiles,
} from './magic';
import { resolveFocus } from './focalisation.testkit';
import { makeRNG } from './dice';
import { deSelonLaPlage } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';

const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const SORT_DU_TEST = 'sort-de-caracteristique-du-test';
const PRIERE_DU_TEST = 'priere-de-caracteristique-du-test';
const GROUPE_D_ARMURE_DU_TEST = 'armure-metallique-de-test';
const catalogueDIncantation = (regles: LivreDeTest['regles'] = {}, coeur?: LivreDeTest['coeur']) => catalogueDeTest({
  ...LIVRE_D_INCANTATION, coeur,
  regles,
  'domains.json': [{ id: 'brume-de-test', label: 'Ombres', type: 'domains', wind: 'Ulgu' }],
  'skills.json': [
    { id: 'langue', type: 'skills', label: 'Langue', desc: 'Compétence de test.', source: SOURCE, acces: 'avancee', characteristic: 'intelligence' },
    { id: 'focalisation', type: 'skills', label: 'Focalisation', desc: 'Compétence de test.', source: SOURCE, acces: 'avancee', characteristic: 'force-mentale' },
  ],
  'talents.json': [
    { id: 'magie-des-arcanes', type: 'talents', label: 'Talent d’Arcane de test', source: SOURCE, max: null, test: null, combat: { castingKind: 'arcane' } },
    { id: 'magie-du-chaos', type: 'talents', label: 'Talent du Chaos de test', source: SOURCE, max: null, test: null, combat: { castingKind: 'chaos' } },
  ],
  'spells.json': [
    { id: SORT_DU_TEST, family: 'arcane' as const },
    { id: PRIERE_DU_TEST, family: 'beni' as const },
  ].map(({ id, family }) => ({
    id, type: 'spells', family, label: id, ecole: family, subType: null, cn: null, range: null, target: null, duration: null,
    desc: 'Sort de test.', source: SOURCE,
  })),
  'qualities.json': [{ id: 'flexible', type: 'qualities', label: 'Flexible', polarite: 'atout', subType: 'armure', source: SOURCE, capabilities: { layerable: true } }],
  'weaponGroups.json': [
    { id: 'cuir-souple', label: 'Cuir souple', type: 'weaponGroups', kind: 'armour', matiere: 'leather', couche: 0, rangDePort: 'souple' },
    { id: 'cuir-bouilli', label: 'Cuir bouilli', type: 'weaponGroups', kind: 'armour', matiere: 'leather', couche: 1 },
    { id: 'mailles', label: 'Mailles', type: 'weaponGroups', kind: 'armour', matiere: 'metal', couche: 2 },
    { id: 'armure-du-chaos', label: 'Armure du Chaos', type: 'weaponGroups', kind: 'armour', matiere: 'chaos', couche: 4 },
    { id: GROUPE_D_ARMURE_DU_TEST, label: 'Armure métallique du test', type: 'weaponGroups', kind: 'armour', matiere: 'metal', couche: 2 },
  ],
});
const CATALOGUE = catalogueDIncantation();
const VDM_ACTIF = catalogueDIncantation({ 'magie-vdm-incantation': true });
const COEUR_5E = catalogueDIncantation({}, '5e');

function wiz(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'w', label: 'Sorcière', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 50, 'force-mentale': 45, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [
      { id: 'langue', spec: 'magick', advances: 10 },
      { id: 'focalisation', spec: 'feu', advances: 10 },
    ] as never,
    talents: [],
    ...p,
  }) as Combatant;
}

const SORT_FEU = { label: 'Boule', ecole: 'Magie des Arcanes', subType: 'Feu', domainId: { id: 'feu' }, cn: 5, desc: 'x' };
const SORT_OMBRES = { label: 'Voile', ecole: 'Magie des Arcanes', subType: 'Ombres', domainId: { id: 'brume-de-test' }, cn: 4, desc: 'x' };
const SORT_COMMUN = { label: 'Arme aethyrique', ecole: 'Magie des Arcanes', subType: null, cn: 2, desc: 'x' };

describe('Focalisation — spécialisation par Vent (LDB 46)', () => {
  it('un sort de Domaine exige la Focalisation du MÊME Vent', () => {
    const c = wiz();
    expect(focusSkillFor(c, SORT_FEU)).toBeTruthy();
    expect(focusSkillFor(c, SORT_OMBRES)).toBeUndefined();
    const r = resolveFocus(c, SORT_OMBRES, makeRNG(1), undefined, undefined, undefined, undefined, {}, CATALOGUE);
    expect(r.roll).toBe(0);
  });
  it('un sort d\'Arcane commun accepte n\'importe quel Vent ; une compétence sans spec accepte tout', () => {
    expect(focusSkillFor(wiz(), SORT_COMMUN)).toBeTruthy();
    const sansSpec = wiz({ skills: [{ id: 'focalisation', advances: 8 }] as never }); // creatures.json, careerLevels.json
    expect(focusSkillFor(sansSpec, SORT_FEU)).toBeTruthy();
  });
});

describe('Focalisation — maladresse élargie (l.140)', () => {
  it('un échec se terminant par 0 (non-double) est une Maladresse ; un échec quelconque non', () => {
    // FM 45 + 10 → valeur 55. roll 90 (échec, finit par 0) → fumble ; roll 87 (échec) → non.
    const c = wiz();
    // On force les jets via un RNG stub.
    const rngFor = (roll: number) => deSelonLaPlage((lo, hi) => (hi === 100 ? roll : lo));
    const f90 = resolveFocus(c, SORT_FEU, rngFor(90), undefined, undefined, undefined, undefined, {}, CATALOGUE);
    expect(f90.isFumble).toBe(true);
    const f87 = resolveFocus(c, SORT_FEU, rngFor(87), undefined, undefined, undefined, undefined, {}, CATALOGUE);
    expect(f87.isFumble).toBe(false);
    const f99 = resolveFocus(c, SORT_FEU, rngFor(99), undefined, undefined, undefined, undefined, {}, CATALOGUE); // double raté
    expect(f99.isFumble).toBe(true);
    const f44 = resolveFocus(c, SORT_FEU, rngFor(44), undefined, undefined, undefined, undefined, {}, CATALOGUE); // double RÉUSSI → critique, pas maladresse
    expect(f44.isFumble).toBe(false);
    expect(f44.isCritical).toBe(true);
  });
});

describe('« Repousser les Vents » — armure portée (LDB 46 l.150-152)', () => {
  const mailles: ItemInstance = { uid: 'a1', name: 'Chemise de mailles', subType: 'mailles', kind: 'armor', enc: 2, equipped: true, pa: 2, locs: ['corps'], qualities: [{ id: 'flexible' }] } as never; // LDB 63 l.50
  const cuir: ItemInstance = { uid: 'a2', name: 'Veste de cuir', subType: 'cuir-souple', kind: 'armor', enc: 1, equipped: true, pa: 1, locs: ['corps'], qualities: [] } as never;
  const chaosArmour: ItemInstance = { uid: 'a3', name: 'Armure du Chaos', subType: 'armure-du-chaos', kind: 'armor', enc: 2, equipped: true, pa: 2, locs: ['corps'], qualities: [] } as never;
  const plastron: ItemInstance = { uid: 'a4', name: 'Plastron de cuir', subType: 'cuir-bouilli', kind: 'armor', enc: 2, equipped: true, pa: 2, locs: ['corps'], qualities: [] } as never;
  it('−1 DR par PA sur la Localisation la mieux protégée : PA cumulés à la Localisation, cuir souple compris (LDB 63 l.50, l.60)', () => {
    expect(armourCastDRPenalty(wiz(), undefined, CATALOGUE)).toBe(0);
    expect(armourCastDRPenalty(wiz({ items: [mailles, cuir] }), undefined, CATALOGUE)).toBe(3);
    expect(armourCastDRPenalty(wiz({ items: [plastron, cuir] }), undefined, CATALOGUE)).toBe(3);
    expect(armourCastDRPenalty(wiz({ items: [mailles, { ...cuir, locs: ['brasG'] }] }), undefined, CATALOGUE)).toBe(2);
  });
  it('Magie des Arcanes (Métal) ignore le métal ; (Bêtes) ignore le cuir — inconditionnel', () => {
    const metalMage = wiz({ items: [mailles], talents: [{ talentId: 'magie-des-arcanes', spec: 'metal', times: 1 }] });
    expect(armourCastDRPenalty(metalMage, undefined, CATALOGUE)).toBe(0);
    expect(armourCastDRPenalty({ ...metalMage, items: [mailles, cuir] }, undefined, CATALOGUE)).toBe(1);
    const beastMage = wiz({ items: [cuir], talents: [{ talentId: 'magie-des-arcanes', spec: 'bete', times: 1 }] });
    expect(armourCastDRPenalty(beastMage, undefined, CATALOGUE)).toBe(0);
    // …mais pas l'inverse.
    expect(armourCastDRPenalty(wiz({ items: [mailles], talents: [{ talentId: 'magie-des-arcanes', spec: 'bete', times: 1 }] }), undefined, CATALOGUE)).toBe(2);
  });
  it('exempte une pièce sélectionnée selon la matière de son groupe dans le catalogue reçu', () => {
    const sorcier = wiz({ items: [cuir], talents: [{ talentId: 'magie-des-arcanes', spec: 'metal', times: 1 }] });
    const armureDuTest = { ...mailles, subType: GROUPE_D_ARMURE_DU_TEST };

    expect(armourCastDRPenalty(sorcier, undefined, CATALOGUE)).toBe(1);
    expect(armourCastDRPenalty(sorcier, [armureDuTest], CATALOGUE)).toBe(0);
  });
  describe('Sorcier du Chaos ignore les armures du Chaos (VDM 02 l.169) — GATÉ par magie-vdm-incantation en 4e', () => {
    it('ON + Talent Magie du Chaos : exemption', () => {
      const chaosSorcerer = wiz({ items: [chaosArmour], talents: [{ talentId: 'magie-du-chaos', spec: 'nurgle', times: 1 }] });
      expect(armourCastDRPenalty(chaosSorcerer, undefined, VDM_ACTIF)).toBe(0);
    });
    it('ON + Talent Magie du Chaos : le métal ordinaire reste pénalisé', () => {
      expect(armourCastDRPenalty(wiz({ items: [mailles], talents: [{ talentId: 'magie-du-chaos', spec: 'nurgle', times: 1 }] }), undefined, VDM_ACTIF)).toBe(2);
    });
    it('ON, SANS le Talent Magie du Chaos : pénalisé même sous armure du Chaos (contrôle négatif)', () => {
      expect(armourCastDRPenalty(wiz({ items: [chaosArmour] }), undefined, VDM_ACTIF)).toBe(2);
    });
    it('cœur 5e, règle du VDM absente : exemption de l’armure du Chaos seule, au seul sorcier du Chaos (CRB 070 l.145)', () => {
      const chaos = [{ talentId: 'magie-du-chaos', spec: 'nurgle', times: 1 }];
      expect(armourCastDRPenalty(wiz({ items: [chaosArmour], talents: chaos }), undefined, COEUR_5E)).toBe(0);
      expect(armourCastDRPenalty(wiz({ items: [mailles], talents: chaos }), undefined, COEUR_5E)).toBe(2);
      expect(armourCastDRPenalty(wiz({ items: [chaosArmour] }), undefined, COEUR_5E)).toBe(2);
    });
    it('OFF (défaut) : pénalisé même AVEC le Talent Magie du Chaos — la règle VDM est désactivée', () => {
      expect(armourCastDRPenalty(wiz({ items: [chaosArmour], talents: [{ talentId: 'magie-du-chaos', spec: 'nurgle', times: 1 }] }), undefined, CATALOGUE)).toBe(2);
    });
  });
  it('le DR d\'incantation est réduit par l\'armure (succès conservé)', () => {
    // Valeur 60 (Int 50 + 10) ; jet 10 → DR +5 ; armure 2 PA → DR +3.
    const c = wiz({ items: [mailles] });
    const rngFor = (roll: number) => deSelonLaPlage((lo, hi) => (hi === 100 ? roll : lo));
    const res = resolveCasting(c, SORT_COMMUN, rngFor(10), undefined, undefined, undefined, undefined, {}, undefined, CATALOGUE);
    expect(res.sl).toBe(3);
    expect(res.cast).toBe(true); // DR 3 ≥ NI 2
  });
});

describe('Avantage et magie (l.125)', () => {
  it('l\'Avantage s\'applique à l\'Incantation (+10/point), PAS à la Focalisation', () => {
    const c = wiz({ advantage: elanFixe(2)});
    expect(castingValue(c, incantationArcane(), CATALOGUE)).toBe(50 + 10 + 20);
    expect(focalisationValue(c, { id: 'focalisation', spec: 'feu' }, CATALOGUE)).toBe(45 + 10);
  });

  it('la valeur d’incantation et la portée lisent les effets du même catalogue', () => {
    const caracteristiques = ['intelligence', 'force-mentale'] as const;
    const c = wiz({
      skills: [],
      activeEffects: caracteristiques.flatMap((characteristic) =>
        [SORT_DU_TEST, PRIERE_DU_TEST].map((id) => ({
          label: id, characteristic, bonus: 10, source: { kind: 'sort', id },
          duration: { scale: 'rounds', left: 1 },
        }))),
    });
    c.characteristics.intelligence = 30;
    c.characteristics['force-mentale'] = 10;
    expect(castingBaseValue(c, incantationArcane(), CATALOGUE)).toBe(50);
    const range = { kind: 'distance', value: { charOf: 'force-mentale' }, unit: 'm' } as const;
    expect(effectiveSpellRangeTiles({ range }, c, 0, 1, CATALOGUE)).toBe(30);
  });
});

describe('Incantation Critique (LDB 46 l.26-32) : jamais pour une Prière (LDB 40 l.13)', () => {
  const sort = entreeDe('spells', SORT_DU_TEST, CATALOGUE)!;
  const priere = entreeDe('spells', PRIERE_DU_TEST, CATALOGUE)!;

  it('critique seulement pour le jet critique d\'un Sort', () => {
    expect([sort, priere].flatMap((s) => [true, false].map((isCritical) => incantationCritique({ isCritical }, s))))
      .toEqual([true, false, false, false]);
  });
});
