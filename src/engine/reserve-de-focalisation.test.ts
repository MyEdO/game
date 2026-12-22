/**
 * Réserve de Focalisation : LDB 46 l.128-132 (option désactivée) ; VDM 02 l.48, l.131-137 sous
 * `magie-vdm-incantation`, l.139-141 pour l'Interruption volontaire. Couture unique `castingNumberOf(…, caster)` → `reserveDeFocalisation`.
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import type { Combatant } from './types';
import { resetRule, setRule } from './policy';
import {
  castingNumberOf, niSansFocalisation, reserveDeFocalisation, focalisationAboutie, evaluateCasting,
  castOvercastBudget, incantationFocaliseeEchouee, rederiveCastSL, castLandProbability, type CastResult,
  critiqueEtMaladresseDeFocalisation, tableDeMaladresseDeFocalisation, reserveDUnAutreVent, reserveAEvacuer,
  focalisationRompueParLeTour,
} from './magic';
import { overcastBudget, overcastSourceOf } from './overcast';
import { findSpellById } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDesVents, DOMAINE_A, SORT_A, SORT_A_BIS, SORT_B, SORT_COMMUN } from './ventsDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import type { TestResult } from './tests';
import type { CastingNumberMod } from './castingNumber';
import { drFixe, verdictFixe } from './tests.testkit';

const RULE = 'magie-vdm-incantation';
const LU_AU_GRIMOIRE: CastingNumberMod[] = [{ multiply: 2, source: { book: 'VDM', page: 162 }, desc: 'grimoire' }];
afterEach(() => resetRule(RULE));

function wiz(focus?: Combatant['focus'], focalisation: { spec?: string } = { spec: 'feu' }): Combatant {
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

const sort = (id: string) => findSpellById(id)!;
const CAUTERISER = sort('cauteriser'); // Feu, NI 4
const COEURS = sort('coeurs-ardents'); // Feu, NI 8
const ILLUSION = sort('illusion'); // Ombres, NI 8
const ARME = sort('arme-aethyrique'); // Arcane commun, NI 2
const jet = (sl: number, success = true): TestResult => ({ roll: success ? 22 : 87, target: 50, success: verdictFixe(success), sl: drFixe(sl), isDouble: false });

describe('option désactivée — LDB 46 l.132, inchangé', () => {
  it('Focalisation aboutie : NI 0 sur CE sort seulement ; inaboutie : aucun effet', () => {
    const c = wiz({ spell: 'cauteriser', dr: 4 });
    expect(castingNumberOf(CAUTERISER, {}, [], c)).toBe(0);
    expect(castingNumberOf(COEURS, {}, [], c)).toBe(8);
    expect(castingNumberOf(CAUTERISER, {}, [], wiz({ spell: 'cauteriser', dr: 3 }))).toBe(4);
  });

  it('NI 0 même quand un modificateur porté le relève (grimoire ×2)', () => {
    expect(castingNumberOf(CAUTERISER, {}, LU_AU_GRIMOIRE, wiz({ spell: 'cauteriser', dr: 4 }))).toBe(0);
  });

  it('échec du jet → perte ; réussite sous un DR abaissé → pas de perte', () => {
    const c = wiz({ spell: 'cauteriser', dr: 4 });
    expect(incantationFocaliseeEchouee(evaluateCasting(c, CAUTERISER, jet(-2, false), undefined, {}))).toBe(true);
    expect(incantationFocaliseeEchouee({ ...evaluateCasting(c, CAUTERISER, jet(1), undefined, {}), sl: drFixe(-1), cast: false })).toBe(false);
  });

  it('budget de Surincantation sur NI 0', () => {
    const res = evaluateCasting(wiz({ spell: 'cauteriser', dr: 4 }), CAUTERISER, jet(3), undefined, {});
    expect(res.niRequired).toBe(0);
  });
});

describe('option VDM — réserve du Vent (VDM 02 l.131-133)', () => {
  it('réduit de 1 par DR, plancher 0, tout sort du même Vent', () => {
    setRule(RULE, true);
    expect(castingNumberOf(COEURS, {}, [], wiz({ spell: 'cauteriser', dr: 2 }))).toBe(6);
    expect(castingNumberOf(COEURS, {}, [], wiz({ spell: 'cauteriser', dr: 9 }))).toBe(0);
    expect(castingNumberOf(CAUTERISER, {}, [], wiz({ spell: 'cauteriser', dr: 2 }))).toBe(2);
  });

  it('autre Vent : aucun effet ; Arcane commun et Focalisation non spécialisée : profitent', () => {
    setRule(RULE, true);
    expect(castingNumberOf(ILLUSION, {}, [], wiz({ spell: 'cauteriser', dr: 2 }))).toBe(8);
    expect(castingNumberOf(ARME, {}, [], wiz({ spell: 'cauteriser', dr: 1 }))).toBe(1);
    expect(castingNumberOf(ILLUSION, {}, [], wiz({ spell: 'cauteriser', dr: 2 }, {}))).toBe(6);
  });

  it('une Prière ne consomme pas la réserve', () => {
    setRule(RULE, true);
    expect(reserveDeFocalisation(wiz({ spell: 'cauteriser', dr: 2 }, {}), sort('benediction-de-bataille'), {})).toBe(0);
  });

  it('Surincantation : budget sur le NI réduit, la réserve jamais ajoutée au DR (l.137)', () => {
    setRule(RULE, true);
    const res = evaluateCasting(wiz({ spell: 'cauteriser', dr: 3 }), COEURS, jet(7), undefined, {});
    expect(res.niRequired).toBe(5);
    expect(res.sl).toBe(7);
    expect(castOvercastBudget(COEURS, res, undefined)).toBe(overcastBudget(overcastSourceOf(COEURS), 7, 5));
  });

  it('Surincantation : la réserve au-delà du NI est perdue, jamais versée au budget (l.133, l.137)', () => {
    setRule(RULE, true);
    const res = evaluateCasting(wiz({ spell: 'cauteriser', dr: 12 }), COEURS, jet(7), undefined, {});
    expect(res.niRequired).toBe(0);
    expect(castOvercastBudget(COEURS, res, undefined)).toBe(7);
  });

  it('échec du jet, puis réussite au DR sous le NI réduit : perte et Imparfaite Mineure (l.48, l.135)', () => {
    setRule(RULE, true);
    const c = wiz({ spell: 'cauteriser', dr: 3 });
    expect(incantationFocaliseeEchouee(evaluateCasting(c, COEURS, jet(-2, false), undefined, {}))).toBe(true);
    const sous = evaluateCasting(c, COEURS, jet(4), undefined, {});
    expect(sous.cast).toBe(false);
    expect(incantationFocaliseeEchouee(sous)).toBe(true);
    expect(incantationFocaliseeEchouee(evaluateCasting(c, COEURS, jet(5), undefined, {}))).toBe(false);
  });

  it('rejeu Chance et probabilité relisent le NI réduit', () => {
    setRule(RULE, true);
    const c = wiz({ spell: 'cauteriser', dr: 3 });
    const cur: CastResult = evaluateCasting(c, COEURS, jet(4), undefined, {});
    expect(rederiveCastSL(c, c, COEURS, cur, false, 1, {}).cast).toBe(true);
    expect(castLandProbability(c, COEURS, undefined, {})).toBeGreaterThan(castLandProbability(wiz(), COEURS, undefined, {}));
  });

  it('accumulation et dissipation : NI sans réserve ; aboutie contre ce NI', () => {
    setRule(RULE, true);
    const c = wiz({ spell: 'coeurs-ardents', dr: 8 });
    expect(niSansFocalisation(COEURS, c, {})).toBe(8);
    expect(focalisationAboutie(c, COEURS, {})).toBe(true);
    expect(castingNumberOf(COEURS, {}, [], c)).toBe(0);
  });
});

describe('Maladresse de Focalisation : LDB 46 l.140 ; VDM 02 l.149 sous option', () => {
  const rate = (roll: number, isDouble: boolean) => ({ roll, success: verdictFixe(false), isDouble });

  it('option désactivée : tout double ou tout résultat finissant par 0 raté, table Majeure', () => {
    expect(critiqueEtMaladresseDeFocalisation(rate(88, true), CAUTERISER, false).isFumble).toBe(true);
    expect(critiqueEtMaladresseDeFocalisation(rate(90, false), CAUTERISER, false).isFumble).toBe(true);
    expect(critiqueEtMaladresseDeFocalisation(rate(87, false), CAUTERISER, false).isFumble).toBe(false);
    expect(tableDeMaladresseDeFocalisation()).toBe('majeure');
  });

  it('option VDM : seul le double raté, table Mineure', () => {
    setRule(RULE, true);
    expect(critiqueEtMaladresseDeFocalisation(rate(88, true), CAUTERISER, false).isFumble).toBe(true);
    expect(critiqueEtMaladresseDeFocalisation(rate(90, false), CAUTERISER, false).isFumble).toBe(false);
    expect(tableDeMaladresseDeFocalisation()).toBe('mineure');
  });

  it('Bête en mer : la Maladresse s’élargit aussi aux résultats finissant par 0, sous l’option (MDG 02 l.180)', () => {
    setRule(RULE, true);
    const bete = { label: 'Test Bête', ecole: 'Magie des Arcanes', domainId: { id: 'bete' }, cn: 4 };
    expect(critiqueEtMaladresseDeFocalisation(rate(90, false), bete, true).isFumble).toBe(true);
    expect(critiqueEtMaladresseDeFocalisation(rate(90, false), bete, false).isFumble).toBe(false);
    expect(critiqueEtMaladresseDeFocalisation({ roll: 30, success: verdictFixe(true), isDouble: false }, bete, true).isCritical).toBe(true);
  });

  it('un double réussi est un Critique, jamais une Maladresse', () => {
    setRule(RULE, true);
    expect(critiqueEtMaladresseDeFocalisation({ roll: 22, success: verdictFixe(true), isDouble: true }, CAUTERISER, false)).toEqual({ isCritical: true, isFumble: false });
  });
});

describe('une réserve, un Vent, rompue par une autre Action (VDM 02 l.131, l.139, l.141)', () => {
  const sous = (option: boolean) => catalogueDesVents(catalogueDuProcessus(), { [RULE]: option });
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
    expect(focalisationRompueParLeTour(c, true, true, cat)).toBe(false);
    expect(focalisationRompueParLeTour(c, false, undefined, cat)).toBe(false);
    expect(focalisationRompueParLeTour(lanceur(0), true, undefined, cat)).toBe(false);
    expect(focalisationRompueParLeTour(wiz(), true, undefined, cat)).toBe(false);
  });
});
