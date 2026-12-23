/**
 * Réserve de Focalisation : LDB 46 l.128-132 (option désactivée) ; VDM 02 l.48, l.131-137 sous
 * `magie-vdm-incantation`, l.139-141 pour l'Interruption volontaire. Couture unique `castingNumberOf(…, caster)` → `reserveDeFocalisation`.
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import {
  castingNumberOf, niSansFocalisation, reserveDeFocalisation, focalisationAboutie, evaluateCasting,
  castOvercastBudget, incantationFocaliseeEchouee, rederiveCastSL, castLandProbability, type CastResult,
  critiqueEtMaladresseDeFocalisation, tableDeMaladresseDeFocalisation, reserveDUnAutreVent, reserveAEvacuer,
  focalisationRompueParLeTour,
} from './magic';
import { overcastBudget, overcastSourceOf } from './overcast';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDesVents, DOMAINE_A, DOMAINE_B, SORT_A, SORT_A_BIS, SORT_B, SORT_COMMUN } from './ventsDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import type { TestResult } from './tests';
import type { CastingNumberMod } from './castingNumber';
import { drFixe, verdictFixe } from './tests.testkit';

const RULE = 'magie-vdm-incantation';
const LU_AU_GRIMOIRE: CastingNumberMod[] = [{ multiply: 2, source: { book: 'VDM', page: 162 }, desc: 'grimoire' }];

function wiz(focus?: Combatant['focus'], focalisation: { spec?: string } = { spec: DOMAINE_A.id }): Combatant {
  return blessuresSurLeProfil({
    id: 'w', label: 'Sorcière', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 50, 'force-mentale': 45, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [
      { id: 'langue', spec: 'magick', advances: 10 },
      { id: 'focalisation', ...focalisation, advances: 10 },
    ] as never,
    talents: [],
    ...(focus ? { focus } : {}),
  }) as Combatant;
}

/** Deux Sorts du Vent de la réserve, de NI 4 et 8, un Sort d'un autre Vent, de NI 8, et une Prière. */
const PETIT = { ...SORT_A, id: 'petit-sort-de-reserve', cn: 4 };
const GRAND = { ...SORT_A, id: 'grand-sort-de-reserve', cn: 8 };
const AUTRE_VENT = { ...SORT_B, id: 'grand-sort-d-un-autre-vent', cn: 8 };
const PRIERE = { ...SORT_COMMUN, id: 'priere-de-reserve', family: 'beni' as const };
const sous = (option: boolean) => catalogueDesVents(catalogueDuProcessus(), { [RULE]: option }, PETIT, GRAND, AUTRE_VENT, PRIERE);
const LDB = sous(false);
const VDM = sous(true);
const jet = (sl: number, success = true): TestResult => ({ roll: success ? 22 : 87, target: 50, success: verdictFixe(success), sl: drFixe(sl), isDouble: false });

describe('option désactivée — LDB 46 l.132, inchangé', () => {
  it('Focalisation aboutie : NI 0 sur CE sort seulement ; inaboutie : aucun effet', () => {
    const c = wiz({ spell: PETIT.id, dr: 4 });
    expect(castingNumberOf(PETIT, {}, [], c, LDB)).toBe(0);
    expect(castingNumberOf(GRAND, {}, [], c, LDB)).toBe(8);
    expect(castingNumberOf(PETIT, {}, [], wiz({ spell: PETIT.id, dr: 3 }), LDB)).toBe(4);
  });

  it('NI 0 même quand un modificateur porté le relève (grimoire ×2)', () => {
    expect(castingNumberOf(PETIT, {}, LU_AU_GRIMOIRE, wiz({ spell: PETIT.id, dr: 4 }), LDB)).toBe(0);
  });

  it('échec du jet → perte ; réussite sous un DR abaissé → pas de perte', () => {
    const c = wiz({ spell: PETIT.id, dr: 4 });
    expect(incantationFocaliseeEchouee(evaluateCasting(c, PETIT, jet(-2, false), undefined, undefined, undefined, LDB), LDB)).toBe(true);
    expect(incantationFocaliseeEchouee({ ...evaluateCasting(c, PETIT, jet(1), undefined, undefined, undefined, LDB), sl: drFixe(-1), cast: false }, LDB)).toBe(false);
  });

  it('budget de Surincantation sur NI 0', () => {
    const res = evaluateCasting(wiz({ spell: PETIT.id, dr: 4 }), PETIT, jet(3), undefined, undefined, undefined, LDB);
    expect(res.niRequired).toBe(0);
  });
});

describe('option VDM — réserve du Vent (VDM 02 l.131-133)', () => {
  it('réduit de 1 par DR, plancher 0, tout sort du même Vent', () => {
    expect(castingNumberOf(GRAND, {}, [], wiz({ spell: PETIT.id, dr: 2 }), VDM)).toBe(6);
    expect(castingNumberOf(GRAND, {}, [], wiz({ spell: PETIT.id, dr: 9 }), VDM)).toBe(0);
    expect(castingNumberOf(PETIT, {}, [], wiz({ spell: PETIT.id, dr: 2 }), VDM)).toBe(2);
  });

  it('autre Vent : aucun effet ; Arcane commun et Focalisation non spécialisée : profitent', () => {
    expect(castingNumberOf(AUTRE_VENT, {}, [], wiz({ spell: PETIT.id, dr: 2 }), VDM)).toBe(8);
    expect(castingNumberOf(SORT_COMMUN, {}, [], wiz({ spell: PETIT.id, dr: 1 }), VDM)).toBe(1);
    expect(castingNumberOf(AUTRE_VENT, {}, [], wiz({ spell: PETIT.id, dr: 2 }, {}), VDM)).toBe(6);
  });

  it('une Prière ne consomme pas la réserve', () => {
    expect(reserveDeFocalisation(wiz({ spell: PETIT.id, dr: 2 }, {}), PRIERE, VDM)).toBe(0);
  });

  it('Surincantation : budget sur le NI réduit, la réserve jamais ajoutée au DR (l.137)', () => {
    const res = evaluateCasting(wiz({ spell: PETIT.id, dr: 3 }), GRAND, jet(7), undefined, undefined, undefined, VDM);
    expect(res.niRequired).toBe(5);
    expect(res.sl).toBe(7);
    expect(castOvercastBudget(GRAND, res, undefined, wiz(), VDM)).toBe(overcastBudget(overcastSourceOf(GRAND), 7 - 5, VDM));
  });

  it('Surincantation : la réserve au-delà du NI est perdue, jamais versée au budget (l.133, l.137)', () => {
    const res = evaluateCasting(wiz({ spell: PETIT.id, dr: 12 }), GRAND, jet(7), undefined, undefined, undefined, VDM);
    expect(res.niRequired).toBe(0);
    expect(castOvercastBudget(GRAND, res, undefined, wiz(), VDM)).toBe(7);
  });

  it('échec du jet, puis réussite au DR sous le NI réduit : perte et Imparfaite Mineure (l.48, l.135)', () => {
    const c = wiz({ spell: PETIT.id, dr: 3 });
    expect(incantationFocaliseeEchouee(evaluateCasting(c, GRAND, jet(-2, false), undefined, undefined, undefined, VDM), VDM)).toBe(true);
    const sous = evaluateCasting(c, GRAND, jet(4), undefined, undefined, undefined, VDM);
    expect(sous.cast).toBe(false);
    expect(incantationFocaliseeEchouee(sous, VDM)).toBe(true);
    expect(incantationFocaliseeEchouee(evaluateCasting(c, GRAND, jet(5), undefined, undefined, undefined, VDM), VDM)).toBe(false);
  });

  it('rejeu Chance et probabilité relisent le NI réduit', () => {
    const c = wiz({ spell: PETIT.id, dr: 3 });
    const cur: CastResult = evaluateCasting(c, GRAND, jet(4), undefined, undefined, undefined, VDM);
    expect(rederiveCastSL(c, c, GRAND, cur, false, 1, VDM).cast).toBe(true);
    expect(castLandProbability(c, GRAND, undefined, VDM)).toBeGreaterThan(castLandProbability(wiz(), GRAND, undefined, VDM));
  });

  it('accumulation et dissipation : NI sans réserve ; aboutie contre ce NI', () => {
    const c = wiz({ spell: GRAND.id, dr: 8 });
    expect(niSansFocalisation(GRAND, c, VDM)).toBe(8);
    expect(focalisationAboutie(c, GRAND, VDM)).toBe(true);
    expect(castingNumberOf(GRAND, {}, [], c, VDM)).toBe(0);
  });
});

describe('Maladresse de Focalisation : LDB 46 l.140 ; VDM 02 l.149 sous option', () => {
  const rate = (roll: number, isDouble: boolean) => ({ roll, success: verdictFixe(false), isDouble });

  it('option désactivée : tout double ou tout résultat finissant par 0 raté, table Majeure', () => {
    expect(critiqueEtMaladresseDeFocalisation(rate(88, true), PETIT, false, LDB).isFumble).toBe(true);
    expect(critiqueEtMaladresseDeFocalisation(rate(90, false), PETIT, false, LDB).isFumble).toBe(true);
    expect(critiqueEtMaladresseDeFocalisation(rate(87, false), PETIT, false, LDB).isFumble).toBe(false);
    expect(tableDeMaladresseDeFocalisation(LDB)).toBe('majeure');
  });

  it('option VDM : seul le double raté, table Mineure', () => {
    expect(critiqueEtMaladresseDeFocalisation(rate(88, true), PETIT, false, VDM).isFumble).toBe(true);
    expect(critiqueEtMaladresseDeFocalisation(rate(90, false), PETIT, false, VDM).isFumble).toBe(false);
    expect(tableDeMaladresseDeFocalisation(VDM)).toBe('mineure');
  });

  it('Domaine à dizaines en mer : la Maladresse s’élargit aussi aux résultats finissant par 0, sous l’option (MDG 02 l.180)', () => {
    const domaine = { ...DOMAINE_A, id: 'domaine-de-mer-de-test', seaModifier: { critFumbleOnTens: true as const } };
    const livre = livreDe(VDM);
    const enMer = catalogueDeTest({ ...livre, 'domains.json': [...(livre['domains.json'] ?? []), domaine] });
    const marin = { ...PETIT, domainId: { id: domaine.id } };
    expect(critiqueEtMaladresseDeFocalisation(rate(90, false), marin, true, enMer).isFumble).toBe(true);
    expect(critiqueEtMaladresseDeFocalisation(rate(90, false), marin, false, enMer).isFumble).toBe(false);
    expect(critiqueEtMaladresseDeFocalisation({ roll: 30, success: verdictFixe(true), isDouble: false }, marin, true, enMer).isCritical).toBe(true);
  });

  it('un double réussi est un Critique, jamais une Maladresse', () => {
    expect(critiqueEtMaladresseDeFocalisation({ roll: 22, success: verdictFixe(true), isDouble: true }, PETIT, false, VDM)).toEqual({ isCritical: true, isFumble: false });
  });
});

describe('une réserve, un Vent, rompue par une autre Action (VDM 02 l.131, l.139, l.141)', () => {
  const lanceur = (dr: number) => wiz({ spell: SORT_A.id, dr }, { spec: DOMAINE_A.id });

  it('option désactivée : ni Vent refusé, ni réserve à évacuer, ni rupture', () => {
    const cat = sous(false);
    const c = lanceur(2);
    expect(reserveDUnAutreVent(c, SORT_B, cat)).toBeNull();
    expect(reserveAEvacuer(c, cat)).toBe(false);
    expect(focalisationRompueParLeTour(c, true, undefined, cat)).toBe(false);
  });

  it('option VDM : un Sort d’un autre Vent nomme le Vent de la réserve ; même Vent ou Arcane commun : aucun refus', () => {
    const cat = sous(true);
    const c = lanceur(2);
    expect(reserveDUnAutreVent(c, SORT_B, cat)).toBe(DOMAINE_A.wind);
    expect(reserveDUnAutreVent(c, SORT_A_BIS, cat)).toBeNull();
    expect(reserveDUnAutreVent(c, SORT_COMMUN, cat)).toBeNull();
    expect(reserveDUnAutreVent(lanceur(0), SORT_B, cat)).toBeNull();
  });

  it('option VDM : l’Action dépensée rompt la réserve sauf tenue ; sans Action ni réserve, rien', () => {
    const cat = sous(true);
    const c = lanceur(2);
    expect(reserveAEvacuer(c, cat)).toBe(true);
    expect(focalisationRompueParLeTour(c, true, undefined, cat)).toBe(true);
    expect(focalisationRompueParLeTour(c, true, 'focalisation', cat)).toBe(false);
    expect(focalisationRompueParLeTour(c, false, undefined, cat)).toBe(false);
    expect(focalisationRompueParLeTour(lanceur(0), true, undefined, cat)).toBe(false);
    expect(focalisationRompueParLeTour(wiz(), true, undefined, cat)).toBe(false);
  });
});

describe('objet magique tenu : NI des Sorts du Domaine associé (VDM 12 l.48 ; CRB 099 l.7, l.20)', () => {
  const vents = livreDe(catalogueDesVents(catalogueDuProcessus(), {}));
  const BATON = { ...vents['trappings.json']!.find((t) => t.id === 'baton-enchante')!, id: 'baton-de-fixture', variants: undefined, niMods: [{ delta: -1, min: 0, scope: { domaineAssocie: true }, source: { book: 'vents-de-la-magie', page: 152 } }] };
  const CAT = catalogueDeTest({ ...vents, 'trappings.json': [...vents['trappings.json']!, BATON as never] });
  const porteur = (baton: object = {}, domaine: string = DOMAINE_A.id): Combatant => ({
    ...wiz(), talents: [{ talentId: 'magie-des-arcanes', spec: domaine, times: 1 }], items: [{ uid: 'b', trappingId: 'baton-de-fixture', label: 'Bâton', equipped: true, ...baton }],
  }) as never;
  const ni = (c: Combatant, s: { id: string }): number => castingNumberOf(CAT['spells.json']!.find((x) => x.id === s.id)!, {}, [], c, CAT);
  it('−1 au Domaine du porteur et à ses Sorts d’Arcane communs, rien aux autres', () => {
    expect([ni(porteur(), SORT_A), ni(porteur(), SORT_COMMUN), ni(porteur(), SORT_B)]).toEqual([1, 1, 2]);
  });
  it('le Domaine de l’objet prime celui du porteur', () => {
    const b = porteur({ spec: DOMAINE_B.id });
    expect([ni(b, SORT_A), ni(porteur({ spec: DOMAINE_A.id }), SORT_A)]).toEqual([2, 1]);
  });
  it('rangé ou détruit, il ne sert pas', () => {
    expect([ni(porteur({ equipped: false }), SORT_A), ni(porteur({ destroyed: true }), SORT_A)]).toEqual([2, 2]);
  });
});
