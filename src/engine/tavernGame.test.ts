import { describe, it, expect } from 'vitest';
import { JET_DE_TEST, drFixe, verdictFixe } from './tests.testkit';
import { makeRNG } from './dice';
import { rollTest, type TestResult } from './tests';
import { extendedTestStep } from './testEtendu';
import { getTestPolicy } from './testPolicy';
import {
  findTavernGameById, resolveTavernRound, TAVERN_FAST_RULE, TAVERN_TEST_DIFFICULTY, tavernFastRegime,
} from './tavernGame';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const sourceNadj = { book: 'nuits-agitees-et-dures-journees', page: 92 } as const;
const catalogue = catalogueDeTest({
  'tavernGames.json': [
    { id: 'dominos', type: 'tavernGames', label: 'Dominos', mode: 'oppose', skill: { id: 'pari' }, tieBreak: 'units-lowest', source: sourceNadj },
    { id: 'flechettes', type: 'tavernGames', label: 'Fléchettes', mode: 'oppose', source: sourceNadj },
    { id: 'bras-de-fer', type: 'tavernGames', label: 'Bras de fer', mode: 'etendu', characteristic: 'force', drCible: 10, drBonus: 'force', source: sourceNadj },
    { id: 'boules', type: 'tavernGames', label: 'Boules', mode: 'oppose', drCap: 6, tieBreak: 'nul', source: sourceNadj },
    { id: 'al-zahr', type: 'tavernGames', label: 'Al-Zahr', source: sourceNadj },
  ],
  'reglesOptionnelles.json': [{
    id: TAVERN_FAST_RULE, type: 'reglesOptionnelles', label: 'Jeux rapides',
    citation: 'NADJ 54 l.9-11', source: sourceNadj, group: 'Activités', kind: 'flag', default: false,
  }],
});
const catalogueRapide = catalogueDeTest({ ...livreDe(catalogue), regles: { [TAVERN_FAST_RULE]: true } });

describe('Jeux de taverne (NADJ 54)', () => {
  it('variante rapide (NADJ 54 l.11) : le plus de DR l’emporte — une compétence supérieure gagne le plus souvent', () => {
    const dominos = findTavernGameById('dominos', catalogueRapide)!;
    let pWins = 0;
    for (let seed = 0; seed < 60; seed++) {
      const rng = makeRNG(seed);
      const playerTR = rollTest(JET_DE_TEST, 70, TAVERN_TEST_DIFFICULTY, rng);
      const opponentTR = rollTest(JET_DE_TEST, 25, TAVERN_TEST_DIFFICULTY, rng);
      const r = resolveTavernRound(dominos, playerTR, opponentTR);
      if (r.winner === 'joueur') pWins++;
    }
    expect(pWins).toBeGreaterThan(40); // 70 % vs 25 % : le joueur fort domine
  });

  it('déterminisme : même seed → même issue', () => {
    const flechettes = findTavernGameById('flechettes', catalogue)!;
    const rngA = makeRNG(3);
    const a = resolveTavernRound(flechettes, rollTest(JET_DE_TEST, 45, TAVERN_TEST_DIFFICULTY, rngA), rollTest(JET_DE_TEST, 45, TAVERN_TEST_DIFFICULTY, rngA));
    const rngB = makeRNG(3);
    const b = resolveTavernRound(flechettes, rollTest(JET_DE_TEST, 45, TAVERN_TEST_DIFFICULTY, rngB), rollTest(JET_DE_TEST, 45, TAVERN_TEST_DIFFICULTY, rngB));
    expect(a).toEqual(b);
  });

  /** NADJ 57 l.7 ; LDB 12 l.174 */
  it('mode ÉTENDU (Bras de fer, NADJ 57 l.7) : le DR de chaque manche s’AJOUTE AVEC SON SIGNE, le TOTAL est planché (LDB 12 l.174)', () => {
    const bras = findTavernGameById('bras-de-fer', catalogue)!;
    expect(bras.mode).toBe('etendu');
    expect(bras.drCible).toBe(10);
    const manches = [4, 3, -3, 2]; // DR de manche POSÉS : aucun dé, l'arithmétique seule est en cause
    let total = 0;
    for (const sl of manches) total = extendedTestStep(total, { success: sl >= 0, sl, isDouble: false }, bras.drCible!, getTestPolicy()).total;
    expect(total, 'le Test étendu : 4+3−3+2').toBe(6);
    expect(manches.reduce((n, sl) => n + Math.max(0, sl), 0)).toBe(9);
    expect(extendedTestStep(2, { success: false, sl: -9, isDouble: false }, 10, getTestPolicy())).toEqual({ total: 0, done: false, repart: true, echoue: false, sl: -9 });
  });

  /** NADJ 57 l.7 */
  it('mode ÉTENDU : le Bonus de Caractéristique s’ajoute au DR de la manche, par camp (NADJ 57 l.7)', () => {
    const bras = findTavernGameById('bras-de-fer', catalogue)!;
    expect(bras.drBonus).toBe('force');
    const fort: TestResult = { roll: 30, target: 45, sl: drFixe(1), success: verdictFixe(true), isDouble: false, base: 45 };
    const faible: TestResult = { roll: 20, target: 35, sl: drFixe(2), success: verdictFixe(true), isDouble: false, base: 35 };
    expect(resolveTavernRound(bras, fort, faible).winner, 'sans Bonus, 1 DR contre 2').toBe('adversaire');
    const avec = resolveTavernRound(bras, fort, faible, { joueur: 4, adversaire: 1 });
    expect(avec.dr.joueur).toBe(5);
    expect(avec.dr.adversaire).toBe(3);
    expect(avec.winner, 'Bonus de Force compris, la manche bascule').toBe('joueur');
  });

  it('plafond de DR par manche (Boules = 6, drCap)', () => {
    const boules = findTavernGameById('boules', catalogue)!;
    expect(boules.drCap).toBe(6);
    for (let seed = 0; seed < 40; seed++) {
      const rng = makeRNG(seed);
      // valeurs énormes → DR bruts > 6
      const r = resolveTavernRound(boules, rollTest(JET_DE_TEST, 100, TAVERN_TEST_DIFFICULTY, rng), rollTest(JET_DE_TEST, 100, TAVERN_TEST_DIFFICULTY, rng));
      expect(r.dr.joueur).toBeLessThanOrEqual(6);
      expect(r.dr.adversaire).toBeLessThanOrEqual(6);
    }
  });

  it('Al-Zahr prend Pari en régime rapide (NADJ 54 l.11)', () => {
    expect(findTavernGameById('al-zahr', catalogue)!.skill).toBeUndefined();
    expect(findTavernGameById('al-zahr', catalogueRapide)?.skill).toEqual({ id: 'pari' });
  });

  it('lit le même id dans deux catalogues aux fiches et aux régimes distincts', () => {
    const id = 'jeu-prive-de-taverne';
    const a = catalogueDeTest({
      ...livreDe(catalogue),
      'tavernGames.json': [
        { id, type: 'tavernGames', label: 'Jeton clair', mode: 'etendu', drCible: 10, source: sourceNadj },
      ],
    });
    const b = catalogueDeTest({
      ...livreDe(catalogueRapide),
      'tavernGames.json': [
        { id, type: 'tavernGames', label: 'Jeton sombre', mode: 'etendu', drCible: 12, characteristic: 'force', source: sourceNadj },
      ],
    });

    expect(tavernFastRegime(a)).toBe(false);
    expect(tavernFastRegime(b)).toBe(true);
    const complet = findTavernGameById(id, a);
    expect(complet).toMatchObject({ id, label: 'Jeton clair', mode: 'etendu', drCible: 10 });
    const rapide = findTavernGameById(id, b);
    expect(rapide).toMatchObject({ id, label: 'Jeton sombre', mode: 'oppose', skill: { id: 'pari' } });
    expect(rapide).not.toHaveProperty('drCible');
    expect(rapide).not.toHaveProperty('characteristic');
    expect(findTavernGameById(id, a)).toBe(complet);
  });

  it('rend undefined pour un jeu absent dans un catalogue sans règle', () => {
    expect(findTavernGameById('absent', catalogueDeTest({}))).toBeUndefined();
  });
});
