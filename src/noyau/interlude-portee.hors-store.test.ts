/**
 * LA PORTÉE DES ÉVÉNEMENTS D'INTERLUDE, sans store (#3059 S7) : un Événement de GROUPE tiré par un héros vaut
 * pour chaque participant, une fois ; un Événement individuel, pour le seul héros qui l'a tiré ; deux
 * Événements qui modifient la même valeur s'additionnent sur la même assiette. Les Événements sont tirés par
 * A, les effets lus sur B. LDB 22 l.5, l.32-123
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, jetSansEffet, tomberLesDes } from './cascade.testkit';
import { createHero } from '../engine/character';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { blocageDeRevenus, revenusDeLaPeriode } from './verdictsDInterlude/revenus';
import { devisDeDepot } from './verdictsDInterlude/banque';
import type { BankDeposit } from './interlude/etat';
import { clore, pratiquer, issueDActivite, idDeLActivite } from './interlude.testkit';
import { fortuneMax } from '../engine/talentEffects';
import { testValue } from '../engine/skills';
import { hasCondition } from '../engine/conditions';
import { applyOps } from '../engine/ops';
import { applierDe } from './cascade';
import { runCascadeImmediate } from './piloteDeCascade';
import { tablesPosees } from './tablesPosees';
import type { CascadeStep } from './pendings/cascade';
import { t } from '../i18n';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { emptyScene } from './monde/sceneNeuve';

/** Une graine dont le d100 de faillite passe l'Indice des fixtures. */
const GRAINE_DU_DE_TENU = 3;

const SCENE = { ...emptyScene('altdorf-centre', 2, 2), label: 'Altdorf', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] };
const ALTDORF = { id: 'w', label: 'Monde', places: [{ id: 'altdorf', label: 'Altdorf', pos: { x: 0, y: 0 }, scene: SCENE.id }], routes: [] };

/** Dés d'Événement choisis dans la donnée (Tableau des Événements, `tables.json`). */
const DE = {
  sansEffet: jetSansEffet('tableau-des-evenements'), repression: 19, prevot: 22, fausseMonnaie: 26, profits: 30, averti: 34, festivites: 37, meteo: 41,
  mauvaiseRecolte: 49, complications: 57, nouvelleLune: 64, vieillesDettes: 66, opportunite: 68, serenite: 70, miseASac: 77,
  emeutes: 80, suspect: 89,
};

/** A (soldat) tire `deA`, B (carrière `carriereB`) tire `deB` ; dix CO chacun, les dépôts `bank(a, b)`, deux
 *  semaines, séquence ouverte : `poser` en tient les dés d'Événement. */
function ouvrirLeTirage(deA: number, carriereB: string, deB: number, bank: (a: string, b: string) => BankDeposit[]) {
  const party = [
    withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 }), { gold: 10, silver: 0, brass: 0 }, idsDeTest),
    withBourseMoney(createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: carriereB, label: 'B', seed: 2 }), { gold: 10, silver: 0, brass: 0 }, idsDeTest),
  ];
  const chance = party.map((h) => h.fortune ?? 0);
  const maxima = party.map((h) => fortuneMax(h));
  const banc = ouvrirLeBanc({ graine: 3, desFixes: true, etat: { party, scene: SCENE, worldMap: ALTDORF as never, bank: bank(party[0].id, party[1].id) } });
  banc.actions.ouvrirLInterlude(2);
  const des: Record<string, number> = { [`interlude-event-${party[0].id}`]: deA, [`interlude-event-${party[1].id}`]: deB };
  const poser = (e: CascadeStep) => (e.table && !e.table.result ? des[e.id] : undefined);
  return { banc, poser, chance, maxima };
}

/** `ouvrirLeTirage`, séquence dénouée. */
function tirage(deA: number, carriereB = 'soldat', deB = DE.sansEffet, bank: (a: string, b: string) => BankDeposit[] = () => []): { banc: Banc; a: string; b: string; chance: number[]; maxima: number[] } {
  const { banc, poser, chance, maxima } = ouvrirLeTirage(deA, carriereB, deB, bank);
  // Une ligne à choix (Complications monstrueuses) est ignorée : son refus est ce que ces sondes mesurent.
  draineEtapes(banc.getState, 20, poser, () => 'non');
  expect(banc.getState().interlude?.phase, 'témoin : le tirage est dénoué').toBe('activities');
  const [a, b] = banc.getState().party.map((h) => h.id);
  return { banc, a, b, chance, maxima };
}

/** Le gain de Revenus réussis du batelier B, graine 42, sans Événement (`revenusDeB(DE.sansEffet, 'batelier')`). */
const REVENUS_DU_BATELIER = 60;

const restantes = (banc: Banc, id: string) => banc.getState().interlude!.perHero[id].left;
const herosDe = (banc: Banc, id: string) => banc.getState().party.find((h) => h.id === id)!;
const bourse = (banc: Banc, id: string) => toBrass(bourseOf(herosDe(banc, id)));

/** Le gain de Revenus réussis de B sous `deA` et `deB`, joué par le geste, graine fixe. */
function revenusDeB(deA: number, carriereB: string, deB = DE.sansEffet): number {
  const { banc, b } = tirage(deA, carriereB, deB);
  banc.actions.ensemencerLeTirage(42);
  pratiquer(banc.getState, b, 'revenus');
  banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
  banc.setState((s) => issueDActivite(s, { roll: 10, success: verdictFixe(true), sl: drFixe(1) }));
  banc.actions.jetValider('cascade');
  tomberLesDes(banc.getState);
  return banc.getState().interlude!.perHero[b].revenueBrass;
}

describe('Événements de GROUPE tirés par A : ils valent pour B', () => {
  it('Répression du crime : le roublard B ne peut pas entreprendre Revenus (LDB 22 l.32)', () => {
    const { banc, b } = tirage(DE.repression, 'charlatan');
    expect(blocageDeRevenus(banc.getState(), b)).toEqual({ motif: 'incomeBlocked', qui: 'B', evenement: { category: 'effectTableRows', id: 'repression-du-crime' } });
  });

  it('Le Prévôt arrive : la bourse de B perd 30 % (LDB 22 l.36)', () => {
    const { banc, b } = tirage(DE.prevot);
    expect(bourse(banc, b)).toBe(1680);
  });

  it('Fausse monnaie : le dépôt de B perd 20 %, ses Revenus aussi (LDB 22 l.40)', () => {
    const { banc, b } = tirage(DE.fausseMonnaie);
    expect(devisDeDepot(banc.getState(), b, 'planque', 1000).depose).toBe(800);
    expect(revenusDeLaPeriode(banc.getState(), herosDe(banc, b)).pct).toBe(-20);
  });

  it('Profits abondants : le Riverain B gagne 50 % de plus, par le geste (LDB 22 l.44)', () => {
    expect(revenusDeB(DE.profits, 'batelier')).toBe(Math.floor((REVENUS_DU_BATELIER * 150) / 100));
  });

  it('Mauvaise récolte : le Rural B ne peut pas entreprendre Revenus (LDB 22 l.64)', () => {
    const { banc, b } = tirage(DE.mauvaiseRecolte, 'chasseur');
    expect(blocageDeRevenus(banc.getState(), b)).toEqual({ motif: 'incomeBlocked', qui: 'B', evenement: { category: 'effectTableRows', id: 'mauvaise-recolte' } });
  });

  it('Complications monstrueuses ignorée : B, quelle que soit sa Classe, ne peut pas entreprendre Revenus (LDB 22 l.72)', () => {
    const { banc, b } = tirage(DE.complications);
    expect(blocageDeRevenus(banc.getState(), b)).toEqual({ motif: 'incomeBlocked', qui: 'B', evenement: { category: 'effectTableRows', id: 'complications-monstrueuses' } });
  });

  it('Nouvelle lune : le roublard B gagne 20 % de plus (LDB 22 l.83)', () => {
    const { banc, b } = tirage(DE.nouvelleLune, 'charlatan');
    expect(revenusDeLaPeriode(banc.getState(), herosDe(banc, b)).pct).toBe(20);
  });

  it('Opportunité de passage : le Citadin B gagne 50 % de plus (LDB 22 l.91)', () => {
    const { banc, b } = tirage(DE.opportunite, 'artisan');
    expect(revenusDeLaPeriode(banc.getState(), herosDe(banc, b)).pct).toBe(50);
  });

  it('Émeutes : le Courtisan B ne peut pas entreprendre Revenus (LDB 22 l.111)', () => {
    const { banc, b } = tirage(DE.emeutes, 'artiste');
    expect(blocageDeRevenus(banc.getState(), b)).toEqual({ motif: 'incomeBlocked', qui: 'B', evenement: { category: 'effectTableRows', id: 'emeutes' } });
  });

  it('Émeutes : le dépôt investi déjà en banque vérifie sa faillite ; tenu, son dé au pilote immédiat ne dit que sa trace (LDB 22 l.111)', () => {
    const depot = (_a: string, b: string): BankDeposit[] => [{ uid: 'depot-b', heroId: b, kind: 'investir', brass: 500, rate: 10 }];
    const { banc, poser } = ouvrirLeTirage(DE.emeutes, 'artiste', DE.sansEffet, depot);
    const courante = () => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };
    for (let i = 0; i < 20 && courante() && courante()!.kind !== 'deBancaire'; i++) avanceEtapeCascade(banc.getState, poser, () => 'non');
    const etape = courante()!;
    expect(etape.kind, 'témoin : la faillite se vérifie par son d100').toBe('deBancaire');
    banc.setState({ pendingCascade: null });
    banc.actions.ensemencerLeTirage(GRAINE_DU_DE_TENU);
    const entrees = capterLesEntrees(banc);
    const [joue] = runCascadeImmediate(banc.getState, banc.setState, [etape])!;
    expect(joue.result!.success, 'témoin : le d100 passe l’Indice, la banque tient').toBe(false);
    expect(entrees).toEqual([{
      sorte: 'jet', camp: { nom: null, sujet: { libelle: etape.label }, roll: joue.result!.roll, cible: etape.target },
      reussi: false, contexte: { id: 'seuil', verdict: t('if.deBancaireTient') },
    }]);
    const [, b] = banc.getState().party.map((h) => h.id);
    expect(banc.getState().bank).toEqual(depot('', b));
  });

  /** C13 (#7079) — MUTATION : rétablir la ligne de faillite dans l'annonce de `bourseDInterlude` (`interlude/`). */
  it('Émeutes, dépôt investi : l’annonce de la bourse d’interlude est ce que son étape applique (LDB 22 l.111)', () => {
    const depot = (_a: string, b: string): BankDeposit[] => [{ uid: 'depot-b', heroId: b, kind: 'investir', brass: 500, rate: 10 }];
    const { banc, poser } = ouvrirLeTirage(DE.emeutes, 'artiste', DE.sansEffet, depot);
    const courante = () => { const p = banc.getState().pendingCascade; return p?.participants[p.cursor]; };
    for (let i = 0; i < 20 && courante() && courante()!.kind !== 'bourseDInterlude'; i++) avanceEtapeCascade(banc.getState, poser, () => 'non');
    const etape = courante()!;
    expect(etape.kind).toBe('bourseDInterlude');
    const annonce = tablesPosees().annonces.bourseDInterlude!(banc.getState(), etape, banc.getState().catalogue);
    const applique = applierDe('bourseDInterlude')!(banc.getState, banc.setState, etape, undefined, { steps: [], index: 0 })?.applique;
    expect(annonce).toEqual(applique);
  });

  it('Suspect : A et B renoncent chacun à une Activité (LDB 22 l.123)', () => {
    const { banc, a, b } = tirage(DE.suspect);
    expect([restantes(banc, a), restantes(banc, b)]).toEqual([1, 1]);
    expect(banc.getState().interlude!.perHero[b].granted).toBe(1);
  });

  it('Suspect tiré par les deux : une seule Activité perdue chacun', () => {
    const { banc, a, b } = tirage(DE.suspect, 'soldat', DE.suspect);
    expect([restantes(banc, a), restantes(banc, b)]).toEqual([1, 1]);
  });
});

describe('Météo défavorable : −10 aux Tests de Sociabilité de tout le groupe pendant la prochaine aventure (LDB 22 l.56)', () => {
  const tests = (banc: Banc) => banc.getState().party.map((h) => (['sociabilite', 'force'] as const).map((c) => testValue(h, { characteristic: c })));

  it.each([['A seul la tire', DE.sansEffet], ['A et B la tirent : une seule fois', DE.meteo]])('%s', (_nom, deB) => {
    const { banc } = tirage(DE.meteo, 'soldat', deB);
    const avant = tests(banc);
    clore(banc);
    expect(tests(banc)).toEqual(avant.map(([soc, force]) => [soc - 10, force]));
  });
});

describe('Événements INDIVIDUELS tirés par A : B n’en subit rien', () => {
  it('Paix et sérénité : seul A est en pleine forme au début de l’aventure, ses Blessures guéries et plus d’Exténué (LDB 22 l.95)', () => {
    const { banc, a, b } = tirage(DE.serenite);
    const dus = [a, b].map((id) => (banc.getState().interlude!.perHero[id].closeOps ?? []).flatMap((lot) => lot.ops));
    clore(banc);
    const las = { ...herosDe(banc, a), wounds: { ...herosDe(banc, a).wounds, current: 1 } };
    const ctx = { idNeuf: idsDeTest, auteurId: null };
    applyOps(las, [{ op: 'condition', id: { id: 'extenue' }, value: 2 }], ctx);
    expect([dus[1], hasCondition(las, 'extenue')]).toEqual([[], true]);
    applyOps(las, dus[0], ctx);
    expect([las.wounds.current, hasCondition(las, 'extenue')]).toEqual([las.wounds.max, false]);
  });

  it.each([['Festivités', DE.festivites], ['Vieilles dettes', DE.vieillesDettes]])('%s : seul A perd une Activité (LDB 22 l.52, l.87)', (_nom, de) => {
    const { banc, a, b } = tirage(de);
    expect([restantes(banc, a), restantes(banc, b)]).toEqual([1, 2]);
  });

  it('Un homme averti en vaut deux : seul A gagne +1 au maximum de Chance, pour la prochaine aventure (LDB 22 l.48)', () => {
    const { banc, chance, maxima } = tirage(DE.averti);
    expect(banc.getState().party.map((h) => h.fortune ?? 0), 'la Chance courante ne bouge pas').toEqual(chance);
    expect(banc.getState().party.map((h) => fortuneMax(h)), 'rien pendant l’intermède').toEqual(maxima);
    clore(banc);
    expect(banc.getState().party.map((h) => fortuneMax(h)), 'à la clôture, pour l’aventure').toEqual([maxima[0] + 1, maxima[1]]);
  });

  it('Mise à sac : seule la planque de A est dévalisée (LDB 22 l.107)', () => {
    const { banc, b } = tirage(DE.miseASac, 'soldat', DE.sansEffet, (a, b) => [
      { uid: 'depot-a', heroId: a, kind: 'planque', brass: 100, rate: 0 }, { uid: 'depot-b', heroId: b, kind: 'planque', brass: 100, rate: 0 },
    ]);
    expect(banc.getState().bank).toEqual([{ uid: 'depot-b', heroId: b, kind: 'planque', brass: 100, rate: 0 }]);
  });
});

describe('Cumul : deux Événements sur la même valeur s’additionnent sur la même assiette (LDB 22)', () => {
  it('Fausse monnaie (A) et Profits abondants (B) : le Riverain B a +30 % de Revenus', () => {
    const { banc, b } = tirage(DE.fausseMonnaie, 'batelier', DE.profits);
    expect(revenusDeLaPeriode(banc.getState(), herosDe(banc, b)).pct).toBe(30);
  });

  it('… et le geste Revenus le crédite : 130 % du gain de base', () => {
    expect(revenusDeB(DE.fausseMonnaie, 'batelier', DE.profits)).toBe(Math.floor((REVENUS_DU_BATELIER * 130) / 100));
  });
});
