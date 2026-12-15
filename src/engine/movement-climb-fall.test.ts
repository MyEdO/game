import { describe, it, expect } from 'vitest';
import { JET_DE_TEST } from './tests.testkit';
import { resolveSurfaceClimb, fallFromTest } from './movement';
import { jetPose, rollTest } from './tests';
import { getTestPolicy } from './testPolicy';
import { testDeRegle } from './reglesChiffrees';
import type { Coeur } from './modeleDeProgression';
import { garanti } from '../lib/garanti';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import {
  pursuitOutcome, pursuitMoveBonus, pursuitLaggard, npcSacrificeChoice, npcPursuerChoice,
  PURSUIT_ESCAPE_DISTANCE, type PursuitRunner,
} from './pursuit';
import { deFixe } from './dice.testkit';
import { catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

/** Les règles de Test que lit tout jet (`getTestPolicy`). */
const cat = catalogueDeTest({ 'reglesOptionnelles.json': REGLES_DES_FLUX });

/** RNG d100 → `roll` (le reste des int() renvoie `roll` aussi ; escalade/chute n'utilisent qu'un d100). */
const fixed = deFixe;

describe('Escalade (LDB 15 l.53-57)', () => {
  it('surface à prises : (½M + DR) mètres sur réussite, 0 sur échec', () => {
    const ok = resolveSurfaceClimb(JET_DE_TEST, 80, 4, fixed(1), undefined, cat); // réussite
    expect(ok.metres).toBeGreaterThanOrEqual(2); // ½M(=2) + DR
    const ko = resolveSurfaceClimb(JET_DE_TEST, 20, 4, fixed(99), undefined, cat); // échec
    expect(ko.metres).toBe(0);
  });
  it('surface exigeant Grimpeur, sans le Talent → escalade impossible', () => {
    const r = resolveSurfaceClimb(JET_DE_TEST, 80, 4, fixed(1), { requiresGrimpeur: true, hasGrimpeur: false }, cat);
    expect(r.impossible).toBe(true);
    expect(r.metres).toBe(0);
  });
});

type Regles = NonNullable<LivreDeTest['regles.json']>;
const ldb = { book: 'livre-de-base', page: 166 } as const;
const crb = { book: 'core-rulebook-5e', page: 157 } as const;
const tenter = (difficulty: 'accessible' | 'intermediaire', source: typeof ldb | typeof crb) =>
  [{ id: 'tenter', label: 'Chute volontaire', source, test: { skill: { id: 'athletisme' }, difficulty } }];
const PAR_DR = { every: 1, amount: 1 };
const APRES_LE_PREMIER = { ...PAR_DR, apresLePremier: true } as const;

/** La chute du livre : Accessible et −1 m par DR au LDB, Intermédiaire et −1 m à la réussite puis par DR au-delà du premier
 *  au CRB. */
const CHUTE: Regles = [{ id: 'chute', type: 'regles', label: 'Chute', desc: 'Chute de fixture.', source: ldb,
  tests: tenter('accessible', ldb), reductionDeChute: { aLaReussite: 0, perSL: PAR_DR },
  variants: [{ when: { coeur: '5e' }, source: crb, tests: tenter('intermediaire', crb), reductionDeChute: { aLaReussite: 1, perSL: APRES_LE_PREMIER } }] }];
/** La même chute déclarée à rebours : la base dit le CRB, la variante du cœur 5e le LDB. */
const CHUTE_INVERSEE: Regles = [{ id: 'chute', type: 'regles', label: 'Chute', desc: 'Chute inversée.', source: ldb,
  tests: tenter('intermediaire', ldb), reductionDeChute: { aLaReussite: 1, perSL: APRES_LE_PREMIER },
  variants: [{ when: { coeur: '5e' }, source: crb, tests: tenter('accessible', crb), reductionDeChute: { aLaReussite: 0, perSL: PAR_DR } }] }];

const chute = (coeur: Coeur, regles: Regles = CHUTE) =>
  catalogueDeTest({ 'reglesOptionnelles.json': REGLES_DES_FLUX, 'regles.json': regles, coeur });

/** La Difficulté de la chute volontaire sous `cat`, et la hauteur effective d'une chute de 6 m sur un jet de `roll`
 *  contre `cible`, résolu sous la politique de Test de `cat`. */
function chuteVolontaire(cat: Catalogue, roll: number, cible: number) {
  const { difficulty } = testDeRegle('chute', 'tenter', cat);
  const t = jetPose(rollTest(JET_DE_TEST, cible, garanti(difficulty, 'chute', 'Difficulté'), fixed(roll), 0, getTestPolicy(cat)));
  const issue = fallFromTest(t, 6, cat);
  return { difficulty, success: issue.success, dr: issue.dr, effectiveMetres: issue.effectiveMetres };
}

/** Jets d'un porteur à 30 avant Difficulté : un échec, puis des jets de 30, 20 et 10, réussites à DR 0, 1 et 2 sous un Test
 *  Intermédiaire, à DR 2, 3 et 4 sous un Test Accessible. */
const JETS = { echec: 99, de30: 30, de20: 20, de10: 10 } as const;
const issues = (cat: Catalogue, cible: number) =>
  Object.fromEntries(Object.entries(JETS).map(([k, roll]) => [k, chuteVolontaire(cat, roll, cible)]));

/** L'issue de `JETS` sous la chute du LDB. */
const difficulty = 'accessible';
const LDB = {
  echec: { difficulty, success: false, dr: expect.any(Number), effectiveMetres: 6 },
  de30: { difficulty, success: true, dr: 2, effectiveMetres: 4 },
  de20: { difficulty, success: true, dr: 3, effectiveMetres: 3 },
  de10: { difficulty, success: true, dr: 4, effectiveMetres: 2 },
};

describe('Chute volontaire : la fiche déclarée décide, sous chaque cœur (LDB 15 l.82 ; CRB 032 l.43)', () => {
  it('LDB : Test Accessible, −1 m par DR, aucune réduction à l’échec', () => {
    expect(issues(chute('4e'), 30)).toEqual(LDB);
  });
  it('CRB : Test Intermédiaire, −1 m à la réussite à DR 0 ou 1, puis −1 m par DR au-delà du premier ; rien à l’échec', () => {
    expect(issues(chute('5e'), 30)).toEqual({
      echec: { difficulty: 'intermediaire', success: false, dr: expect.any(Number), effectiveMetres: 6 },
      de30: { difficulty: 'intermediaire', success: true, dr: 0, effectiveMetres: 5 },
      de20: { difficulty: 'intermediaire', success: true, dr: 1, effectiveMetres: 5 },
      de10: { difficulty: 'intermediaire', success: true, dr: 2, effectiveMetres: 4 },
    });
  });
  it('fiche inversée : le champ décide, pas le cœur', () => {
    expect(issues(chute('5e', CHUTE_INVERSEE), 30)).toEqual(LDB);
    expect(chuteVolontaire(chute('4e', CHUTE_INVERSEE), 30, 30)).toEqual({ difficulty: 'intermediaire', success: true, dr: 0, effectiveMetres: 5 });
  });
  it('un DR suffisant ramène la chute à 0 m, jamais en dessous', () => {
    expect(chuteVolontaire(chute('5e'), 1, 90).effectiveMetres).toBe(0);
  });
});

describe('Poursuite terrestre — Distance (LDB 15 l.86-108)', () => {
  it('issue partagée : ≤0 rattrapé, ≥10 semé, sinon continue', () => {
    expect(pursuitOutcome(0)).toBe('caught');
    expect(pursuitOutcome(-2)).toBe('caught');
    expect(pursuitOutcome(PURSUIT_ESCAPE_DISTANCE)).toBe('escaped');
    expect(pursuitOutcome(5)).toBe('ongoing');
  });
  it('bonus de Mouvement = différence avec le plus lent (M8/M7/M9 → 1/0/2)', () => {
    expect(pursuitMoveBonus(8, 7)).toBe(1);
    expect(pursuitMoveBonus(7, 7)).toBe(0);
    expect(pursuitMoveBonus(9, 7)).toBe(2);
  });
  /** Les trois décisions de l.94, du côté du camp PNJ (le camp joueur, lui, ouvre une fenêtre). */
  const coureur = (id: string, movement: number, total = 0): PursuitRunner => ({ id, label: id, movement, total });

  it('« le plus lent d’entre eux » (l.94) : le plus petit Mouvement, départagé par le DR de la manche', () => {
    expect(pursuitLaggard([coureur('a', 5), coureur('b', 4), coureur('c', 6)])?.id).toBe('b');
    expect(pursuitLaggard([coureur('a', 4, 2), coureur('b', 4, -1)])?.id).toBe('b');
    expect(pursuitLaggard([coureur('seul', 4)]), 'sacrifier le dernier fuyard n’a personne à sauver').toBeUndefined();
  });

  /**
   * L'EXEMPLE CANONIQUE tranche le défaut (l.98-100) : les trois cultistes n'ont AUCUN Mouvement
   * distinct au Source — leur « plus lent » se départage au DR de la manche (0 contre 2 et 2) — et ils
   * l'abandonnent quand même. Le sacrifice sert « à ralentir les poursuivants » (l.94) : il OCCUPE la
   * chasse, il n'allège pas le camp. Une politique par défaut indexée sur l'écart de Mouvement
   * rendrait donc `affronter` sur ce camp-là — et la voie (a) serait morte par défaut.
   */
  it('camp PNJ poursuivi, exemple canonique : trois coureurs de MÊME Mouvement (DR 0/2/2) SACRIFIENT', () => {
    const camp = [coureur('cultiste-1', 4, 0), coureur('cultiste-2', 4, 2), coureur('cultiste-3', 4, 2)];
    const laggard = pursuitLaggard(camp)!;
    expect(laggard.id, 'à Mouvement égal, le plus lent est celui qui traine au DR').toBe('cultiste-1');
    expect(npcSacrificeChoice({}, laggard, camp)).toBe('sacrifier');
  });

  it('camp PNJ poursuivi : la RETENUE reste disponible en donnée (jamais / à partir d’un écart de M)', () => {
    const lent = coureur('lent', 3);
    const camp = [lent, coureur('rapide', 5)];
    expect(npcSacrificeChoice({ sacrifice: 'jamais' }, lent, camp)).toBe('affronter');
    expect(npcSacrificeChoice({ sacrifice: 'si-ecart', ecartM: 1 }, lent, camp)).toBe('sacrifier');
    const homogene = [coureur('a', 5), coureur('b', 5)];
    expect(npcSacrificeChoice({ sacrifice: 'si-ecart', ecartM: 1 }, homogene[0], homogene)).toBe('affronter');
  });

  it('camp PNJ poursuivant : le plus lent s’arrête ; le retardataire NON prioritaire est ignoré (l.94)', () => {
    const camp = [coureur('vif', 6), coureur('trainard', 4)];
    const abandonne = coureur('abandonne', 3);
    const arret = npcPursuerChoice({}, abandonne, camp);
    expect(arret).toEqual({ go: 'arreter', who: camp[1] });
    // Une scène qui NOMME ses cibles prioritaires rend l'abandon possible : le retardataire n'en est pas.
    expect(npcPursuerChoice({ prioritaires: ['un-autre'] }, abandonne, camp)).toEqual({ go: 'ignorer' });
    expect(npcPursuerChoice({ prioritaires: ['abandonne'] }, abandonne, camp).go).toBe('arreter');
    expect(npcPursuerChoice({ arret: 'aucun' }, abandonne, camp)).toEqual({ go: 'ignorer' });
  });
});
