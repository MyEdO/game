/**
 * Réserve de Focalisation : LDB 46 l.131-135 (option désactivée) ; VDM 10 l.48, l.131-137 sous
 * `magie-vdm-incantation`, VDM 10 l.139-141 pour l'Interruption volontaire. Couture unique `castingNumberOf(…, caster)` → `reserveDeFocalisation`.
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from './types';
import {
  castingNumberOf,
  niSansFocalisation,
  reserveDeFocalisation,
  focalisationAboutie,
  incantationFocaliseeEchouee,
  type CastResult,
  reserveDUnAutreVent,
  reserveAEvacuer,
  focalisationRompueParLeTour,
} from './magic';
import {
  evaluateCasting,
  castOvercastBudget,
  rederiveCastSL,
  castLandProbability,
  critiqueEtMaladresseDeFocalisation,
  tableDeMaladresseDeFocalisation,
} from './testDeMagie';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDesVents, DOMAINE_A, DOMAINE_B, SORT_A, SORT_A_BIS, SORT_B, SORT_COMMUN } from './ventsDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import type { TestResult } from './tests';
import type { CastingNumberMod } from './castingNumber';
import { drFixe, verdictFixe } from './tests.testkit';
import { applyOps } from './ops';
import { createHero } from './character';
import { loadoutSetSlot } from './items/lots';
import { recomputeLoadout } from './items/armesDuPorteur';
import { arcaneDomainOf } from './combatFeatures/dispatch';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idsDeTest } from './idsDeTest.testkit';

const RULE = 'magie-vdm-incantation';
const LU_AU_GRIMOIRE: CastingNumberMod[] = [{ multiply: 2, source: { book: 'VDM', page: 162 }, desc: 'grimoire' }];

function wiz(focus?: Combatant['focus'], focalisation: { spec?: string } = { spec: DOMAINE_A.id }): Combatant {
  return blessuresSurLeProfil({
    id: 'w', label: 'Sorcière', camp: 'groupe',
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
const PRIERE = { ...SORT_COMMUN, id: 'priere-de-reserve', famille: 'beni' as const };
const sous = (option: boolean) => catalogueDesVents(catalogueDuProcessus(), { [RULE]: option }, PETIT, GRAND, AUTRE_VENT, PRIERE);
const LDB = sous(false);
const VDM = sous(true);
const jet = (sl: number, success = true): TestResult => ({ roll: success ? 22 : 87, target: 50, success: verdictFixe(success), sl: drFixe(sl), isDouble: false });

describe('option désactivée — LDB 46 l.135, inchangé', () => {
  it('Focalisation aboutie : NI 0 sur CE sort seulement ; inaboutie : aucun effet', () => {
    const c = wiz({ spell: PETIT.id, dr: 4 });
    expect(castingNumberOf(PETIT, {}, [], c, LDB)).toBe(0);
    expect(castingNumberOf(GRAND, {}, [], c, LDB)).toBe(8);
    expect(castingNumberOf(PETIT, {}, [], wiz({ spell: PETIT.id, dr: 3 }), LDB)).toBe(4);
  });

  it('un modificateur du lancement relève aussi le NI à atteindre (grimoire ×2)', () => {
    expect(castingNumberOf(PETIT, {}, LU_AU_GRIMOIRE, wiz({ spell: PETIT.id, dr: 4 }), LDB)).toBe(8);
    expect(castingNumberOf(PETIT, {}, LU_AU_GRIMOIRE, wiz({ spell: PETIT.id, dr: 8 }), LDB)).toBe(0);
  });

  it('échec du jet → perte ; réussite sous un DR abaissé → pas de perte', () => {
    const c = wiz({ spell: PETIT.id, dr: 4 });
    expect(incantationFocaliseeEchouee(evaluateCasting(c, PETIT, jet(-2, false), undefined, {}, undefined, LDB), LDB)).toBe(true);
    expect(incantationFocaliseeEchouee({ ...evaluateCasting(c, PETIT, jet(1), undefined, {}, undefined, LDB), sl: drFixe(-1), cast: false }, LDB)).toBe(false);
  });

  it('budget de Surincantation sur NI 0', () => {
    const res = evaluateCasting(wiz({ spell: PETIT.id, dr: 4 }), PETIT, jet(3), undefined, {}, undefined, LDB);
    expect(res.niRequired).toBe(0);
  });
});

describe('option VDM — réserve du Vent (VDM 10 l.131-133)', () => {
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
    expect(reserveDeFocalisation(wiz({ spell: PETIT.id, dr: 2 }, {}), PRIERE, {}, VDM)).toBe(0);
  });

  it('Surincantation : budget sur le NI réduit, la réserve jamais ajoutée au DR (VDM 10 l.137)', () => {
    const res = evaluateCasting(wiz({ spell: PETIT.id, dr: 3 }), GRAND, jet(7), undefined, {}, undefined, VDM);
    expect(res.niRequired).toBe(5);
    expect(res.sl).toBe(7);
    expect(castOvercastBudget(GRAND, res, undefined, wiz(), VDM)).toBe(7 - 5);
  });

  it('Surincantation : la réserve au-delà du NI est perdue, jamais versée au budget (VDM 10 l.133, VDM 10 l.137)', () => {
    const res = evaluateCasting(wiz({ spell: PETIT.id, dr: 12 }), GRAND, jet(7), undefined, {}, undefined, VDM);
    expect(res.niRequired).toBe(0);
    expect(castOvercastBudget(GRAND, res, undefined, wiz(), VDM)).toBe(7);
  });

  it('échec du jet, puis réussite au DR sous le NI réduit : perte et Imparfaite Mineure (VDM 10 l.48, VDM 10 l.135)', () => {
    const c = wiz({ spell: PETIT.id, dr: 3 });
    expect(incantationFocaliseeEchouee(evaluateCasting(c, GRAND, jet(-2, false), undefined, {}, undefined, VDM), VDM)).toBe(true);
    const sous = evaluateCasting(c, GRAND, jet(4), undefined, {}, undefined, VDM);
    expect(sous.cast).toBe(false);
    expect(incantationFocaliseeEchouee(sous, VDM)).toBe(true);
    expect(incantationFocaliseeEchouee(evaluateCasting(c, GRAND, jet(5), undefined, {}, undefined, VDM), VDM)).toBe(false);
  });

  it('rejeu Chance et probabilité relisent le NI réduit', () => {
    const c = wiz({ spell: PETIT.id, dr: 3 });
    const cur: CastResult = evaluateCasting(c, GRAND, jet(4), undefined, {}, undefined, VDM);
    expect(rederiveCastSL(c, c, GRAND, cur, false, 1, {}, {}, VDM).cast).toBe(true);
    expect(castLandProbability(c, GRAND, { env: {} }, VDM)).toBeGreaterThan(castLandProbability(wiz(), GRAND, { env: {} }, VDM));
  });

  it('accumulation et dissipation : NI sans réserve ; aboutie contre ce NI', () => {
    const c = wiz({ spell: GRAND.id, dr: 8 });
    expect(niSansFocalisation(GRAND, c, {}, VDM)).toBe(8);
    expect(focalisationAboutie(c, GRAND, {}, VDM)).toBe(true);
    expect(castingNumberOf(GRAND, {}, [], c, VDM)).toBe(0);
  });
});

describe('Maladresse de Focalisation : LDB 46 l.143 ; VDM 10 l.149 sous option', () => {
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

  it('Domaine à dizaines en mer : la Maladresse s’élargit aussi aux résultats finissant par 0, sous l’option (MDG 11 l.9)', () => {
    const domaine = { ...DOMAINE_A, id: 'domaine-de-mer-de-test', seaModifier: { critFumbleOnTens: true as const } };
    const livre = livreDe(VDM);
    const enMer = catalogueDeTest({ ...livre, 'domains.json': [...(livre['domains.json'] ?? []), domaine] });
    const marin = { ...PETIT, domain: { id: domaine.id } };
    expect(critiqueEtMaladresseDeFocalisation(rate(90, false), marin, true, enMer).isFumble).toBe(true);
    expect(critiqueEtMaladresseDeFocalisation(rate(90, false), marin, false, enMer).isFumble).toBe(false);
    expect(critiqueEtMaladresseDeFocalisation({ roll: 30, success: verdictFixe(true), isDouble: false }, marin, true, enMer).isCritical).toBe(true);
  });

  it('un double réussi est un Critique, jamais une Maladresse', () => {
    expect(critiqueEtMaladresseDeFocalisation({ roll: 22, success: verdictFixe(true), isDouble: true }, PETIT, false, VDM)).toEqual({ isCritical: true, isFumble: false });
  });
});

describe('une réserve, un Vent, rompue par une autre Action (VDM 10 l.131, l.139, l.141)', () => {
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
    expect(reserveDUnAutreVent(c, SORT_B, cat)).toBe(DOMAINE_A.ventDeMagie);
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
    expect([true, false].map((depensee) => focalisationRompueParLeTour(c, depensee, 'rompue', cat)), 'une Action close l’a rompue').toEqual([true, true]);
    expect(focalisationRompueParLeTour(c, false, undefined, cat)).toBe(false);
    expect(focalisationRompueParLeTour(lanceur(0), true, 'rompue', cat)).toBe(false);
    expect(focalisationRompueParLeTour(wiz(), true, undefined, cat)).toBe(false);
  });
});

const RUBRIQUES = { type: 'Domaine de test', xp: 200, components: '', conditions: '', sacrifices: '', consequences: '' };
/** Un Rituel que deux Domaines ouvrent, de NI 35, et un Rituel ouvert à tout Domaine, de NI 50 (25 au Domaine B). */
const RITUEL = { ...SORT_COMMUN, id: 'rituel-de-reserve', commun: undefined, cn: 35, isRitual: true, ritual: { ...RUBRIQUES, domains: [DOMAINE_A.id, DOMAINE_B.id] as never[], reduced: undefined } };
const RITUEL_REDUIT = { ...RITUEL, id: 'rituel-reduit-de-reserve', cn: 50, ritual: { ...RUBRIQUES, domains: [], reduced: { cn: 25, xp: 100, domains: [DOMAINE_B.id] as never[] } } };

describe('NI d’un Rituel : grimoire ×4, puis moitié en Activité (VDM 12 l.11, VDM 13 l.13), aux deux régimes', () => {
  const ACTIVITE: CastingNumberMod[] = [{ divide: 2, round: 'superieur', source: { book: 'vents-de-la-magie', page: 34 } }];
  const avecRituels = (option: boolean) => catalogueDesVents(catalogueDuProcessus(), { [RULE]: option }, RITUEL, RITUEL_REDUIT);
  const ETEINTE = avecRituels(false);
  const mage = (domaine: string, focus?: Combatant['focus'], plus: Partial<Combatant> = {}): Combatant =>
    ({ ...wiz(focus, {}), talents: [{ talentId: 'magie-des-arcanes', spec: domaine, times: 1 }], spells: [RITUEL.id, RITUEL_REDUIT.id], ...plus });
  const auGrimoire = { spells: [], items: [{ uid: 'g', label: 'Grimoire', kind: 'item', qualities: [], capabilities: { isGrimoire: true }, sortsEcrits: [RITUEL.id, RITUEL_REDUIT.id] }] } as unknown as Partial<Combatant>;

  it('la moitié s’arrondit au supérieur, sur la valeur réduite du Domaine', () => {
    expect(niSansFocalisation(RITUEL, mage(DOMAINE_A.id), {}, ETEINTE, ACTIVITE)).toBe(18);
    expect(niSansFocalisation(RITUEL_REDUIT, mage(DOMAINE_B.id), {}, ETEINTE, ACTIVITE)).toBe(13);
    expect(niSansFocalisation(RITUEL_REDUIT, mage(DOMAINE_A.id), {}, ETEINTE, ACTIVITE)).toBe(25);
  });

  it('lu au grimoire : quatre fois, puis la moitié', () => {
    expect(niSansFocalisation(RITUEL, mage(DOMAINE_A.id, undefined, auGrimoire), {}, ETEINTE)).toBe(140);
    expect(niSansFocalisation(RITUEL, mage(DOMAINE_A.id, undefined, auGrimoire), {}, ETEINTE, ACTIVITE)).toBe(70);
    expect(niSansFocalisation(RITUEL_REDUIT, mage(DOMAINE_B.id, undefined, auGrimoire), {}, ETEINTE, ACTIVITE)).toBe(50);
  });

  it('règle éteinte : la réserve, aboutie au NI de l’Activité, sert en tout ou rien', () => {
    const c = (dr: number) => mage(DOMAINE_A.id, { spell: RITUEL.id, dr });
    expect(castingNumberOf(RITUEL, {}, ACTIVITE, c(17), ETEINTE)).toBe(18);
    expect(castingNumberOf(RITUEL, {}, ACTIVITE, c(18), ETEINTE)).toBe(0);
    expect(castingNumberOf(RITUEL, {}, [], c(18), ETEINTE)).toBe(35);
  });

  it('règle allumée : la réserve se retranche du NI de l’Activité', () => {
    expect(castingNumberOf(RITUEL, {}, ACTIVITE, mage(DOMAINE_A.id, { spell: RITUEL.id, dr: 7 }), avecRituels(true))).toBe(11);
  });
});

describe('bâton enchanté tenu : −1 au NI (VDM 73 l.11)', () => {
  const au4e = catalogueDesVents(catalogueDuProcessus(), {}, GRAND, AUTRE_VENT, RITUEL);
  const au5e = catalogueDeTest({ ...livreDe(au4e), coeur: '5e' });
  /** Un mage du Domaine A, un bâton du Domaine `spec` en main, ou au sac. */
  const muni = (spec: string, cat = au4e, enMain = true) => {
    const c = wiz();
    c.talents = [{ talentId: 'magie-des-arcanes', spec: DOMAINE_A.id, times: 1 }];
    applyOps(c, [{ op: 'giveTrapping', objet: { id: 'baton-enchante' } }], { auteurId: null, idNeuf: idsDeTest, catalogue: cat });
    const baton = c.items![0];
    baton.spec = spec;
    c.loadouts = [enMain ? { main: baton.uid } : {}] as Combatant['loadouts'];
    recomputeLoadout(c, cat);
    return c;
  };
  const ni = (sort: { id: string }, spec: string, cat = au4e, enMain = true) => castingNumberOf(entreeDe('spells', sort.id, cat)!, {}, [], muni(spec, cat, enMain), cat);

  it('les Sorts de son Domaine et les Sorts d’Arcane communs, aucun autre, tant qu’il est tenu', () => {
    expect([ni(GRAND, DOMAINE_A.id), ni(SORT_COMMUN, DOMAINE_A.id), ni(AUTRE_VENT, DOMAINE_A.id), ni(GRAND, DOMAINE_A.id, au4e, false)]).toEqual([7, 1, 8, 8]);
  });
  it('la cible de la Focalisation le lit', () => {
    expect(niSansFocalisation(GRAND, muni(DOMAINE_A.id), {}, au4e)).toBe(7);
  });
  it('au cœur 5e, un Sort d’Arcane commun ne le lit que du Domaine que pratique le lanceur (CRB 070 l.397 ; CRB 099 l.9)', () => {
    expect([ni(SORT_COMMUN, DOMAINE_A.id), ni(SORT_COMMUN, DOMAINE_B.id)], 'cœur 4e : n’importe quel Sort d’Arcane').toEqual([1, 1]);
    expect([ni(SORT_COMMUN, DOMAINE_A.id, au5e), ni(SORT_COMMUN, DOMAINE_B.id, au5e)], 'cœur 5e').toEqual([1, 2]);
    expect([ni(RITUEL, DOMAINE_A.id), ni(RITUEL, DOMAINE_B.id)], 'cœur 4e : un Rituel des deux Domaines').toEqual([34, 34]);
    expect([ni(RITUEL, DOMAINE_A.id, au5e), ni(RITUEL, DOMAINE_B.id, au5e)], 'cœur 5e : un Rituel des deux Domaines').toEqual([34, 35]);
  });
  it('né avec un héros créé, il est lié au Domaine de son Talent', () => {
    const cat = catalogueDuProcessus();
    const cauteriser = entreeDe('spells', 'cauteriser', cat)!;
    const c = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier-5e', careerLevel: 3, label: 'x', seed: 2 });
    c.spells = [cauteriser.id];
    const [baton, ...autres] = c.items!.filter((i) => i.trappingId === 'baton-enchante');
    expect([autres.length, baton.spec, arcaneDomainOf(c)]).toEqual([0, 'feu', 'feu']);
    expect(castingNumberOf(cauteriser, {}, [], c), 'au sac').toBe(4);
    loadoutSetSlot(c, c.loadouts![0].id, 'main', baton.uid);
    recomputeLoadout(c);
    expect(castingNumberOf(cauteriser, {}, [], c), 'en main').toBe(3);
  });
  it('donné à un lanceur, il naît lié au Domaine qu’il pratique', () => {
    const c = wiz();
    c.talents = [{ talentId: 'magie-des-arcanes', spec: DOMAINE_A.id, times: 1 }];
    applyOps(c, [{ op: 'giveTrapping', objet: { id: 'baton-enchante' } }], { auteurId: null, idNeuf: idsDeTest, catalogue: au4e });
    expect(c.items?.map((i) => [i.trappingId, i.spec])).toEqual([['baton-enchante', DOMAINE_A.id]]);
  });
});
