import { describe, it, expect, afterEach } from 'vitest';
import { critiquesDuCoup, relanceLaLocalisation, estUnCoupCritique, porteurDeCritique, type CauseCoupCritique, type JeuDeCritique } from './critical';
import { resetRule, setRule } from './policy';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase, FICHE_DE_TEST } from './combattantDeTest.testkit';
import { makeRNG } from './dice';
import { optsDeCritiqueDeCoque, resolveShipCriticalHit } from './shipCritical';
import { vehicleCombatant } from './vehicle';
import { findVehicleById } from '../data';

// #1595 c.6220635824, c.6221792068, c.6219992594 — le compte des Blessures critiques d'un coup.

const porteur = (p: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({ id: 'c', label: 'Cible', kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST, important: true, conditions: [], talents: [], skills: [], characteristics: { endurance: 30, force: 30, agilite: 30, initiative: 30, 'force-mentale': 30 }, wounds: blessuresDeBase(10), ...p }) as unknown as Combatant);

const personnage = porteur({});
const figurant = porteur({ important: false });
const structure = porteur({ bodyShape: 'structure', creatureId: 'porte' });
const navire = porteur({ bodyShape: 'vehicule', creatureId: 'cogue' });
const bateauFluvial = porteur({ bodyShape: 'vehicule', creatureId: 'barge-fluviale' });
const routier = porteur({ bodyShape: 'vehicule', creatureId: 'charrette' });
const engin = porteur({ bodyShape: 'engin', inert: true });

const compte = (
  c: Combatant, jeu: JeuDeCritique, coup: { cc?: CauseCoupCritique; prise?: boolean; current: number; lost: number; touche?: boolean },
) => {
  const ne = { coupCritique: coup.cc ?? null, prise: coup.prise ?? true, current: coup.current };
  return critiquesDuCoup(c, { ...ne, touche: coup.touche ?? true, relance: relanceLaLocalisation(c, ne, jeu), blessures: coup.lost }, jeu);
};

afterEach(() => { resetRule('combat-mort-subite'); });

describe('porteurDeCritique — classifieur TOTAL', () => {
  it.each([
    [personnage, 'personnage'], [structure, 'structure'], [navire, 'navire'], [bateauFluvial, 'navire'],
    [routier, 'vehicule-routier'], [engin, 'inerte'],
  ] as const)('%#', (c, attendu) => expect(porteurDeCritique(c)).toBe(attendu));

  it('une forme sans ligne lève, jamais de repli sur personnage', () => {
    expect(() => porteurDeCritique(porteur({ bodyShape: 'army' }))).toThrow(/REGIMES_DE_PORTEUR/);
  });

  it('la barque fluviale est un navire (#1595 c.6221792068 Q6)', () => {
    expect(porteurDeCritique(porteur({ bodyShape: 'vehicule', creatureId: 'barque-fluviale' }))).toBe('navire');
  });
});

// MSRC 07 l.56, l.86 ; MDG 13 l.580, l.664
describe('Critique de la même Barge au fleuve et en mer', () => {
  const fiche = findVehicleById('barge-fluviale')!;

  it('hors trajet, utilise la table de coque du catalogue', () => {
    const coque = vehicleCombatant(fiche)!;
    const issue = resolveShipCriticalHit('mixte', makeRNG(1), 55, 1, optsDeCritiqueDeCoque(coque));
    expect(issue).toMatchObject({ location: 'gouvernail', crit: { critique: { rangee: { id: 'gouvernail-fluvial' } } } });
  });

  it('sans trajet actif, utilise la voie portée par la coque de voyage', () => {
    const coque = vehicleCombatant(fiche, undefined, 'maritime')!;
    const issue = resolveShipCriticalHit('mixte', makeRNG(1), 55, 1, optsDeCritiqueDeCoque(coque));
    expect(issue).toMatchObject({ location: 'coque', crit: { critique: { rangee: { id: 'coque-abimee' } } } });
  });

  it('le trajet actif l’emporte sur la voie portée par la coque', () => {
    const coque = vehicleCombatant(fiche, undefined, 'maritime')!;
    const fleuve = resolveShipCriticalHit('mixte', makeRNG(1), 55, 1, optsDeCritiqueDeCoque(coque, { vehicle: { voie: 'fluvial' } }));
    expect(fleuve).toMatchObject({ location: 'gouvernail', crit: { critique: { rangee: { id: 'gouvernail-fluvial' } } } });

    const coqueFluviale = vehicleCombatant(fiche, undefined, 'fluvial')!;
    const mer = resolveShipCriticalHit('mixte', makeRNG(1), 55, 1, optsDeCritiqueDeCoque(coqueFluviale, { vehicle: { voie: 'maritime' } }));
    expect(mer).toMatchObject({ location: 'coque', crit: { critique: { rangee: { id: 'coque-abimee' } } } });
  });
});

describe('critiquesDuCoup — porteur × jeu × cause', () => {
  const origines = (r: ReturnType<typeof critiquesDuCoup>) => r.critiques.map((x) => `${x.origine}:${x.overkill}`);

  it.each(['double', 'empaleuse', 'incantation-critique'] as const)('ldb, Personnage, %s qui dépasse → 2 (d100 nu puis dépassement)', (cc) => {
    expect(origines(compte(personnage, 'ldb', { cc, current: 3, lost: 7 }))).toEqual(['coup-critique:0', 'depassement:4']);
  });
  it('ldb, Personnage, double sans dépassement → 1', () => {
    expect(origines(compte(personnage, 'ldb', { cc: 'double', current: 8, lost: 7 }))).toEqual(['coup-critique:0']);
  });
  it('ldb, Personnage, dépassement seul → 1 ; égalité → 0 (LDB 13 l.161)', () => {
    expect(origines(compte(personnage, 'ldb', { current: 3, lost: 5 }))).toEqual(['depassement:2']);
    expect(origines(compte(personnage, 'ldb', { current: 3, lost: 3 }))).toEqual([]);
  });
  it('aa, Personnage, double qui dépasse → 1, avec le +10 par Blessure (AA 07 l.36, l.42)', () => {
    expect(origines(compte(personnage, 'aa', { cc: 'double', current: 3, lost: 7 }))).toEqual(['coup-critique:4']);
  });
  it('aa, Personnage, tomber à 0 suffit (AA 07 l.36)', () => {
    expect(origines(compte(personnage, 'aa', { current: 3, lost: 3 }))).toEqual(['coup-critique:0']);
  });
  it("estUnCoupCritique : en aa, le Critique du passage à 0 d'un Personnage est un Coup Critique ; en ldb, le dépassement ne l'est pas (AA 07 l.34, l.38 ; LDB 18 l.23 ; #1595 c.6226467544)", () => {
    expect(compte(personnage, 'aa', { current: 3, lost: 3 }).critiques.map((x) => estUnCoupCritique(x.origine))).toEqual([true]);
    expect(compte(personnage, 'aa', { current: 0, lost: 5 }).critiques.map((x) => estUnCoupCritique(x.origine))).toEqual([true]);
    expect(compte(personnage, 'aa', { cc: 'double', current: 3, lost: 7 }).critiques.map((x) => estUnCoupCritique(x.origine))).toEqual([true]);
    expect(compte(personnage, 'ldb', { current: 3, lost: 5 }).critiques.map((x) => estUnCoupCritique(x.origine))).toEqual([false]);
  });
  it('Inoffensive contre un Personnage à 0 : +0 en aa, rien en ldb (#1595 c.6221792068 Q2, c.6227274650 Q1)', () => {
    expect(origines(compte(personnage, 'aa', { current: 0, lost: 0 }))).toEqual(['coup-critique:0']);
    expect(origines(compte(personnage, 'ldb', { current: 0, lost: 0 }))).toEqual([]);
  });

  it.each(['ldb', 'aa'] as const)('%s, Structure : double sous 25 %% → 0, au-dessus → 1 ; à 0 tout coup → 1 (AA 10 l.114)', (jeu) => {
    expect(origines(compte(structure, jeu, { cc: 'double', current: 40, lost: 9 }))).toEqual([]);
    expect(origines(compte(structure, jeu, { cc: 'empaleuse', current: 40, lost: 10 }))).toEqual(['coup-critique:0']);
    expect(origines(compte(structure, jeu, { current: 0, lost: 3 }))).toEqual(['a-zero:3']);
    expect(origines(compte(structure, jeu, { current: 2, lost: 30 }))).toEqual([]);
  });

  it.each([[navire], [bateauFluvial]])('%#, navire et bateau : double → 1, à 0 tout coup → 1, jamais de dépassement (MDG 13 l.656 ; MSRC 07 l.74)', (c) => {
    for (const jeu of ['ldb', 'aa'] as const) {
      expect(origines(compte(c, jeu, { cc: 'incantation-critique', current: 30, lost: 2 }))).toEqual(['coup-critique:0']);
      expect(origines(compte(c, jeu, { current: 0, lost: 2 }))).toEqual(['a-zero:2']);
      expect(origines(compte(c, jeu, { cc: 'double', current: 0, lost: 2 }))).toEqual(['coup-critique:2']);
      expect(origines(compte(c, jeu, { current: 3, lost: 9 }))).toEqual([]);
    }
  });

  it('véhicule routier : dépassement et double, plafond 1 (EDOC 07 l.334 ; LDB 14 l.3 ; c.6221792068 Q1)', () => {
    expect(origines(compte(routier, 'ldb', { current: 3, lost: 9 }))).toEqual(['depassement:6']);
    expect(origines(compte(routier, 'ldb', { cc: 'double', current: 3, lost: 9 }))).toEqual(['coup-critique:6']);
    expect(origines(compte(routier, 'ldb', { current: 0, lost: 0 }))).toEqual([]);
  });

  it('engin inerte : jamais de Critique', () => {
    expect(origines(compte(engin, 'ldb', { cc: 'double', current: 0, lost: 5 }))).toEqual([]);
  });

  it('coup sans prise (sauvegarde, Bouclier anti-flèches, immunité, coque bloquée) : rien, sur tout porteur', () => {
    for (const c of [personnage, structure, navire, routier])
      expect(compte(c, 'ldb', { cc: 'double', prise: false, current: 0, lost: 9 })).toEqual({ critiques: [], mortSubite: false, relance: false, blessures: 9 });
  });

  it.each([[structure], [navire]])('%#, Dégât hors touche sur une coque à 0 : aucun a-zero (AA 10 l.114 ; MDG 13 l.656)', (c) => {
    expect(origines(compte(c, 'ldb', { current: 0, lost: 3, touche: false }))).toEqual([]);
    expect(origines(compte(c, 'ldb', { current: 0, lost: 3, touche: true }))).toEqual(['a-zero:3']);
  });
});

describe('relanceLaLocalisation — la relance suit le Coup Critique du Personnage (AA 07 l.25, l.32 ; LDB 18 l.53 ; #1595 c.6226467544)', () => {
  it.each([
    [personnage, 'aa', null, 0, true],
    [personnage, 'aa', null, -2, true],
    [personnage, 'aa', null, 3, false],
    [personnage, 'ldb', null, 0, false],
    [personnage, 'ldb', 'double', 3, true],
    [personnage, 'aa', 'empaleuse', 3, true],
    [structure, 'aa', null, 0, false],
    [structure, 'aa', 'double', 3, false],
    [navire, 'aa', null, 0, false],
    [navire, 'aa', 'incantation-critique', 3, false],
    [routier, 'aa', null, 0, false],
  ] as const)('%#', (c, jeu, cause, current, attendu) => {
    expect(relanceLaLocalisation(c, { coupCritique: cause, prise: true, current }, jeu)).toBe(attendu);
  });

  it.each(['ldb', 'aa'] as const)('%s : faux sous non-prise et sous Mort subite, même sur un double (LDB 85 l.98 ; LDB 18 l.44, l.46 ; AA 07 l.65, l.67)', (jeu) => {
    expect(relanceLaLocalisation(personnage, { coupCritique: 'double', prise: true, current: 3 }, jeu), 'témoin').toBe(true);
    expect(relanceLaLocalisation(personnage, { coupCritique: 'double', prise: false, current: 3 }, jeu)).toBe(false);
    expect(relanceLaLocalisation(figurant, { coupCritique: 'double', prise: true, current: 3 }, jeu)).toBe(false);
  });

  it("aa, sans double : vrai sur une cible déjà à 0, faux au passage à 0 (AA 07 l.25, l.32)", () => {
    expect(relanceLaLocalisation(personnage, { coupCritique: null, prise: true, current: 0 }, 'aa')).toBe(true);
    expect(relanceLaLocalisation(personnage, { coupCritique: null, prise: true, current: 3 }, 'aa')).toBe(false);
    expect(compte(personnage, 'aa', { current: 3, lost: 3 }).critiques.map((x) => x.origine), 'le passage à 0 porte son Critique').toEqual(['coup-critique']);
  });

  it('critiquesDuCoup rend le verdict reçu, sans le recalculer', () => {
    expect(critiquesDuCoup(personnage, { coupCritique: null, prise: true, current: 3, touche: true, relance: true, blessures: 1 }, 'ldb').relance).toBe(true);
    expect(critiquesDuCoup(personnage, { coupCritique: 'double', prise: true, current: 3, touche: true, relance: false, blessures: 1 }, 'ldb').relance).toBe(false);
  });
});

describe("Le Coup Critique du passage à 0 reste au Personnage, en aa (#1595 c.6227274650 Q4)", () => {
  it.each([[structure], [navire], [bateauFluvial]])('%#, structure ou navire : aucun coup-critique sans cause, a-zero inchangé', (c) => {
    const r0 = compte(c, 'aa', { current: 0, lost: 3 });
    expect(r0.critiques.map((x) => x.origine)).toEqual(['a-zero']);
    expect(compte(c, 'aa', { current: 3, lost: 9 }).critiques).toEqual([]);
  });
  it('véhicule routier : aucun coup-critique sans cause', () => {
    for (const current of [0, 3])
      expect(compte(routier, 'aa', { current, lost: 9 }).critiques.some((x) => estUnCoupCritique(x.origine))).toBe(false);
  });
});

describe('critiquesDuCoup — Mort subite (LDB 18 l.44, l.46 ; AA 07 l.65, l.67 ; #1595 c.6219992594)', () => {
  it('ldb : aucun Critique, même sur un double ; la Mort subite sur le dépassement, sans relance de Localisation', () => {
    expect(relanceLaLocalisation(figurant, { coupCritique: 'double', prise: true, current: 3 }, 'ldb')).toBe(false);
    expect(compte(figurant, 'ldb', { cc: 'double', current: 3, lost: 5 })).toEqual({ critiques: [], mortSubite: true, relance: false, blessures: 5 });
    expect(compte(figurant, 'ldb', { cc: 'double', current: 8, lost: 5 })).toEqual({ critiques: [], mortSubite: false, relance: false, blessures: 5 });
  });
  it('aa : aucun Critique, et la sortie reste celle de horsDeCombatParMortSubite', () => {
    expect(compte(figurant, 'aa', { cc: 'double', current: 3, lost: 5 })).toEqual({ critiques: [], mortSubite: false, relance: false, blessures: 5 });
  });
  it('règle off : le figurant reçoit ses Critiques', () => {
    setRule('combat-mort-subite', 'off');
    expect(compte(figurant, 'ldb', { cc: 'double', current: 3, lost: 5 }).critiques).toHaveLength(2);
  });
});

