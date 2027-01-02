import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { itemFromTrappingById } from './items/gabarit';
import {
  forcePaceDifficulty, exhaustionDifficulty, overspeedRow, foulingEffects,
  weeklyFoulingLevel, orientationOutcome, deDuChangementDeCap, rangeesDuChangementDeCap, coteDeLaDerive, lighthouseSpotDifficulty,
  lighthouseOrientationDR, seaMilesPerDay, pursuitDistanceGain, pursuitLowMPenalty, savoirOceansBonus, ecartDeLaManche, navigationMaritime,
  type OrientationOutcome, type OverspeedRow,
} from './seaNavigation';
import { findTableEntry } from './tables';
import type { Combatant, Difficulty } from './types';
import {
  catalogueDeTest,
  REGLES_DES_FLUX,
  type LivreDeTest,
  NAVIGATION_DE_TEST,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { navigationDeTest } from '../data/schemas/catalogue/navigationDeTest.testkit';
import { blessuresPayeesParLesPieces, piecesDeLaReparation, prixDeLaReparation } from './shipBuild';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { skillDRBonus } from './drDuPorteur.testkit';

const source = { book: 'livre-de-navigation-du-temoin', page: 1 };
const temoin = navigationDeTest(source);
const vitesse = (min: number, max: number | null, difficulty: Difficulty, per: OverspeedRow['per'], damage: number) =>
  ({ min, max, difficulty, per, damage, source });
const repere = (min: number | null, max: number | null, outcome: OrientationOutcome) => ({ min, max, tenueDuCap: outcome, desc: 'Repère', source });
const changement = (min: number, max: number, outcome: ReturnType<typeof rangeesDuChangementDeCap>[number]['issue'], delayPct?: number) =>
  ({ min, max, issue: outcome, delayPct, desc: 'Cap', source });
const delta = (min: number | null, max: number | null, delta: number) => ({ min, max, delta, source });

const fiche: NonNullable<LivreDeTest['sea-navigation.json']> = {
  ...temoin,
  epuisement: { difficulty: 'accessible', forcedDifficulty: 'complexe', source },
  vitesseMax: { safeBonus: 4, source, table: [vitesse(5, 5, 'accessible', 'heure', 1), vitesse(6, 6, 'intermediaire', 'heure', 2),
    vitesse(7, 7, 'complexe', 'minute', 3), vitesse(8, 8, 'difficile', 'round', 5), vitesse(9, null, 'tresDifficile', 'round', 8)] },
  salissures: { weeklyTest: true, source, niveaux: ([
    [1, -1, 0, 0, 5], [2, -1, -1, 0, 10], [3, -2, -1, 0, 15], [4, -2, -2, 0, 20], [5, -3, -2, -1, 25],
  ] as const).map(([level, manDR, mMod, navDR, repairPctOfBase]) => ({ niveau: level, manDR, mMod, navDR, repairPctOfBase, desc: 'Salissure', source })) },
  orientation: {
    ...temoin.orientation,
    reperes: [repere(4, null, 'exact'), repere(0, 3, 'correct'), repere(-2, -1, 'derive-mineure'), repere(-4, -3, 'derive'), repere(null, -5, 'derive-majeure')],
    bonusDeDeriveMajeure: 2, coteDeLaDerive: { tribordMax: 5 },
    changementDeCap: { die: { n: 1, sides: 10 }, entries: [
      changement(1, 3, 'aucun'), changement(4, 6, 'retard', 10), changement(7, 9, 'retard', 25),
      changement(10, 11, 'quart-de-tour'), changement(12, 12, 'demi-tour'),
    ] },
  },
  phares: {
    ...temoin.phares,
    voirLaLumiere: [{ min: null, max: 5, difficulty: 'facile', source }, { min: 6, max: 10, difficulty: 'intermediaire', source },
      { min: 11, max: 15, difficulty: 'difficile', source }],
    clocher: { orientationDR: 2, distanceDiviseur: 2, source },
  },
  longsVoyages: { ...temoin.longsVoyages, millesParJourParM: 18, sansVoguerDeNuitDiviseur: 2, progressionPctParDR: 10 },
  poursuite: { ...temoin.poursuite, distanceUnitM: 10, drDeltas: [delta(4, null, 1), delta(0, 3, 0), delta(-3, -1, -1), delta(null, -4, -2)],
    lowMPenalty: [3, 2, 1].map((m) => ({ m, dr: m - 4, source })) },
};
const bande = (mode: 'plus2' | 'plus1' | 'normal' | 'minus1' | 'half', min: number | null, max: number | null) => ({ id: mode, mode, min, max, desc: 'Progression', source });
/** MDG 61 l.32-39 */
const progression: NonNullable<LivreDeTest['naval-progression.json']> = {
  id: 'progression-de-navire', type: 'naval-progression', label: 'Progression du témoin',
  entries: [bande('plus2', 4, null), bande('plus1', 1, 3), bande('normal', -2, 0), bande('minus1', -4, -3), bande('half', null, -5)],
};
const catalogueDeNavigation = (die = fiche.orientation.changementDeCap.die) => catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'naval-progression.json': progression,
  'sea-navigation.json': { ...fiche, orientation: { ...fiche.orientation, changementDeCap: { ...fiche.orientation.changementDeCap, die } } },
  'trappings.json': [{
    type: 'trappings', id: 'boussole', label: 'Boussole', accord: 'feminin', categorie: 'trapping', subType: { id: 'outils-et-necessaires' },
    enc: 0, availability: 'limitee', reach: null, localisation: null, pa: null, damage: null, qualities: [], desc: '', source,
    price: null, passive: [{ op: 'skillDRBonus', skill: { id: 'orientation' }, bonus: 1 }],
  }],
});
const cat = catalogueDeNavigation();

const hull = (E: number): Combatant => (combattantDeTest({
  id: 'coque', label: 'Coque', camp: 'ennemis',
  characteristics: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: E, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
  movement: 0, wounds: blessuresDeBase(50), weapons: [], skills: [], talents: [],
}));

describe('Forcer le rythme & Épuisement (MDG 61 l.58-72)', () => {
  it('+1 M : Voile Très Difficile (−30) / Ramer Difficile (−20) ; +2 M : Ramer Très Difficile seulement', () => {
    const [voile, avirons] = NAVIGATION_DE_TEST['propulsions.json'];
    expect(forcePaceDifficulty(1, voile)).toBe('tresDifficile');
    expect(forcePaceDifficulty(1, avirons)).toBe('difficile');
    expect(forcePaceDifficulty(2, voile)).toBeNull(); // « n/a »
    expect(forcePaceDifficulty(2, avirons)).toBe('tresDifficile');
    expect(forcePaceDifficulty(3, avirons)).toBeNull();
  });

  it('Épuisement de fin de Période : Résistance Accessible (+20), Complexe (−10) si rythme forcé', () => {
    expect(exhaustionDifficulty(false, cat)).toBe('accessible');
    expect(exhaustionDifficulty(true, cat)).toBe('complexe');
  });
});

describe('« Ça va lâcher, capitaine ! » (MDG 62 l.11-32)', () => {
  it('jusqu’à M+4 : aucun risque ; M+5 → Accessible/heure/1+X ; M+9 ou plus → Très Difficile/Round/8+X', () => {
    expect(overspeedRow(5, 9, cat)).toBeNull(); // M+4
    expect(overspeedRow(5, 10, cat)).toMatchObject({ difficulty: 'accessible', per: 'heure', damage: 1 });
    expect(overspeedRow(5, 12, cat)).toMatchObject({ difficulty: 'complexe', per: 'minute', damage: 3 });
    expect(overspeedRow(5, 14, cat)).toMatchObject({ difficulty: 'tresDifficile', per: 'round', damage: 8 });
    expect(overspeedRow(5, 20, cat)).toMatchObject({ damage: 8 }); // « M+9 ou plus »
  });
});

describe('Salissures (MDG 62 l.34-49)', () => {
  it('effets par niveau (tableau verbatim) ; niveau 0 = coque propre ; plafond au niveau 5', () => {
    expect(foulingEffects(0, cat)).toMatchObject({ manDR: 0, mMod: 0, navDR: 0 });
    expect(foulingEffects(1, cat)).toMatchObject({ manDR: -1, mMod: 0, repairPctOfBase: 5 });
    expect(foulingEffects(3, cat)).toMatchObject({ manDR: -2, mMod: -1, repairPctOfBase: 15 });
    expect(foulingEffects(5, cat)).toMatchObject({ manDR: -3, mMod: -2, navDR: -1, repairPctOfBase: 25 });
    expect(foulingEffects(9, cat)).toMatchObject({ niveau: 5 });
  });

  it('Test hebdomadaire raté → +1 niveau (plafonné à 5) ; réussi → inchangé', () => {
    expect(weeklyFoulingLevel(0, false, cat)).toEqual({ level: 1, gained: true });
    expect(weeklyFoulingLevel(2, true, cat)).toEqual({ level: 2, gained: false });
    expect(weeklyFoulingLevel(5, false, cat)).toEqual({ level: 5, gained: false });
  });
});

describe('Orientation — Repères & Changement de cap (MDG 64 l.3-27)', () => {
  it('bandes de Repères : 4+ exact ; 0-3 correct ; −1/−2 mineur (sans effet la 1ʳᵉ fois) ; −3/−4 dérive ; ≤−5 dérive majeure (+2)', () => {
    expect(orientationOutcome(4, false, cat)).toMatchObject({ outcome: 'exact', changeDeCap: false });
    expect(orientationOutcome(2, false, cat)).toMatchObject({ outcome: 'correct', changeDeCap: false });
    expect(orientationOutcome(-1, false, cat)).toMatchObject({ outcome: 'derive-mineure', changeDeCap: false });
    expect(orientationOutcome(-2, true, cat)).toMatchObject({ outcome: 'derive-mineure', changeDeCap: true }); // « s'il se reproduit »
    expect(orientationOutcome(-3, false, cat)).toMatchObject({ outcome: 'derive', changeDeCap: true, courseChangeBonus: 0 });
    expect(orientationOutcome(-6, false, cat)).toMatchObject({ outcome: 'derive-majeure', changeDeCap: true, courseChangeBonus: 2 });
  });

  it('Changement de cap : 1-3 sans conséquence ; 4-6 +10 % ; 7-9 +25 % ; 10-11 90° ; 12 demi-tour ; côté 1-5 tribord', () => {
    const rangees = rangeesDuChangementDeCap(cat);
    expect([2, 5, 8, 10, 12].map((de) => findTableEntry(rangees, de)).map((r) => [r.issue, r.delayPct])).toEqual([
      ['aucun', undefined], ['retard', 10], ['retard', 25], ['quart-de-tour', undefined], ['demi-tour', undefined],
    ]);
    expect([1, 5, 6, 10].map((de) => coteDeLaDerive(de, cat))).toEqual(['tribord', 'tribord', 'babord', 'babord']);
  });

  it('Changement de cap se tire au `die` VIVANT de sa table (MDG 64 l.22 ; #1667)', () => {
    const b = catalogueDeNavigation({ n: 1, sides: 3 });
    expect([cat, b, cat].map((courant) => deDuChangementDeCap(courant).sides)).toEqual([10, 3, 10]);
  });
});

it('la vitesse, la difficulté et le barème de réparation suivent le catalogue passé', () => {
  const source = { book: 'livre-de-navigation-du-temoin', page: 1 };
  const fiche = navigationDeTest(source);
  const composer = (variante: boolean) => catalogueDeTest({
    'sea-navigation.json': {
      ...fiche,
      longsVoyages: { ...fiche.longsVoyages, millesParJourParM: variante ? 10 : 20 },
      vitesseMax: { ...fiche.vitesseMax, table: [{ min: 1, max: null, difficulty: variante ? 'tresDifficile' : 'difficile', per: 'heure', damage: variante ? 4 : 1, source }] },
      reparation: { ...fiche.reparation, portCostGoldPerWound: variante ? 3 : 1, piecesEncParTranche: variante ? 4 : 2 },
    },
  });
  const a = composer(false);
  const b = composer(true);
  expect([a, b, a].map((cat) => ({
    milles: seaMilesPerDay(5, true, 0, cat),
    survitesse: overspeedRow(5, 6, cat),
    prix: prixDeLaReparation(2, false, cat),
    cout: piecesDeLaReparation(2, false, cat),
    blessures: blessuresPayeesParLesPieces(4, false, cat),
  }))).toEqual([
    { milles: 100, survitesse: { difficulty: 'difficile', per: 'heure', damage: 1 }, prix: 2, cout: 4, blessures: 2 },
    { milles: 50, survitesse: { difficulty: 'tresDifficile', per: 'heure', damage: 4 }, prix: 6, cout: 8, blessures: 1 },
    { milles: 100, survitesse: { difficulty: 'difficile', per: 'heure', damage: 1 }, prix: 2, cout: 4, blessures: 2 },
  ]);
});

describe('Phares & clochers (MDG 64 l.29-47)', () => {
  it('Voir la lumière : ≤5 milles Facile (+40) ; 5-10 Intermédiaire ; 10-15 Difficile ; au-delà : invisible', () => {
    expect(lighthouseSpotDifficulty(3, false, cat)).toBe('facile');
    expect(lighthouseSpotDifficulty(8, false, cat)).toBe('intermediaire');
    expect(lighthouseSpotDifficulty(15, false, cat)).toBe('difficile');
    expect(lighthouseSpotDifficulty(15.01, false, cat)).toBeNull();
    expect(lighthouseSpotDifficulty(20, false, cat)).toBeNull();
  });

  it('clocher : distances divisées par 2 (MDG 64 l.47) → une cloche à 8 milles se juge comme une lumière à 16 (inaudible)', () => {
    expect(lighthouseSpotDifficulty(8, true, cat)).toBeNull();
    expect(lighthouseSpotDifficulty(4, true, cat)).toBe('intermediaire');
  });

  it('clocher : l’arrondi suit la division — 2,2 milles ≤ 2,5 Facile, 7,2 ≤ 7,5 Difficile, 7,6 inaudible (MDG 64 l.47)', () => {
    expect(lighthouseSpotDifficulty(2.2, true, cat)).toBe('facile');
    expect(lighthouseSpotDifficulty(7.2, true, cat)).toBe('difficile');
    expect(lighthouseSpotDifficulty(7.6, true, cat)).toBeNull();
  });

  it('bonus d’Orientation : phare = premier chiffre de Savoir (Océans) (MDG 64 l.31) ; clocher = +2 DR forfaitaires (MDG 64 l.47)', () => {
    const nav = combattantDeTest({
      ...hull(30), id: 'nav',
      characteristics: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0, dexterite: 0, intelligence: 30, 'force-mentale': 0, sociabilite: 0 },
      skills: [{ id: 'savoir', spec: 'oceans', characteristic: 'intelligence', advances: 6 }],
    });
    expect(savoirOceansBonus(nav, cat)).toBe(3); // Int 30 + 6 avances = 36 → +3
    expect(lighthouseOrientationDR(nav, false, cat)).toBe(3);
    expect(lighthouseOrientationDR(nav, true, cat)).toBe(2);
    expect(savoirOceansBonus(hull(30), cat)).toBe(0); // sans la Compétence acquise, pas de bonus
  });
});

describe('Boussole — +1 DR aux Tests d’Orientation (MDG 76 l.41, passif d’objet)', () => {
  it('un héros qui possède une boussole gagne +1 DR d’Orientation (skillDRBonus, NON gaté sur le port)', () => {
    const c = combattantDeTest({
      ...hull(30), id: 'nav2',
      items: [{ ...itemFromTrappingById('boussole', idsDeTest, undefined, undefined, cat)!, uid: 'u1' }],
    });
    expect(skillDRBonus(c, { id: 'orientation' }, undefined, cat)).toBe(1);
    expect(skillDRBonus(c, { id: 'perception' }, undefined, cat)).toBe(0);
    expect(skillDRBonus(combattantDeTest({ ...c, items: [] }), { id: 'orientation' }, undefined, cat)).toBe(0);
  });
});

describe('Longs voyages & Poursuite (MDG 78 l.52-77 ; MDG 65 l.3-68)', () => {
  it('milles/jour = 18 × M ; ÷2 sans voguer de nuit ; ±10 % par DR de Progression', () => {
    expect(seaMilesPerDay(5, true, 0, cat)).toBe(90);
    expect(seaMilesPerDay(5, false, 0, cat)).toBe(45);
    expect(seaMilesPerDay(5, true, 2, cat)).toBe(108); // +20 %
    expect(seaMilesPerDay(5, true, -3, cat)).toBe(63); // −30 %
  });

  // #4419 : les demi-milles sont EXACTS, l'arrondi au mille des appelants les monte (31,5 → 32).
  it.each([
    [-9, 4.5],
    [-7, 13.5],
    [-3, 31.5],
  ] as const)('M 5 sans voguer de nuit, Progression %s DR → %s milles exacts', (dr, milles) => {
    expect(seaMilesPerDay(5, false, dr, cat)).toBe(milles);
    expect(Math.round(seaMilesPerDay(5, false, dr, cat))).toBe(milles + 0.5);
  });

  it('Poursuite : Distance gagnée = mètres ÷ 10 (min 1) ±1/−2 selon la bande de DR (MDG 65 l.28-47)', () => {
    // M 5, DR 4 → Progression M+2 = 7 → 14 m → 1 (÷10 floor, min 1) + 1 = 2.
    expect(pursuitDistanceGain(5, 4, 2, cat)).toBe(2);
    // M 5, DR 1 → M+1 = 6 → 12 m → 1 + 0 = 1.
    expect(pursuitDistanceGain(5, 1, 2, cat)).toBe(1);
    // M 5, DR −1 → M = 5 → 10 m → 1 − 1 = 0.
    expect(pursuitDistanceGain(5, -1, 2, cat)).toBe(0);
    // M 5, DR −5 → M÷2 = 2 → 4 m → 1 − 2 = −1 (perd du terrain).
    expect(pursuitDistanceGain(5, -5, 2, cat)).toBe(-1);
  });

  it('Poursuite : le Test manqué à 0 DR est à la rangée « –0 à –3 », le réussi à « 0 à 3 » (MDG 65 l.27-46)', () => {
    const contre = (m: number, dr: number, rate: boolean) => ecartDeLaManche({ m, dr, rate }, { m: 5, dr: 0, rate: false, arrete: true }, 2, cat) / navigationMaritime(cat).poursuite.roundsParManche;
    expect([contre(5, 0, false), contre(5, 0, true), contre(5, -1, true), contre(5, -4, true)]).toEqual([
      pursuitDistanceGain(5, 0, 2, cat), pursuitDistanceGain(5, -1, 2, cat), pursuitDistanceGain(5, -1, 2, cat), pursuitDistanceGain(5, -4, 2, cat)]);
    expect(contre(5, 0, false) - contre(5, 0, true)).toBe(1);
    expect(contre(1, 0, true), 'le malus du bateau lent ne se compte pas deux fois').toBe(pursuitDistanceGain(1, -3, 2, cat));
  });

  it('bateaux lents : M 3 → −1 DR ; M 2 → −2 ; M 1 → −3 (MDG 65 l.48)', () => {
    expect(pursuitLowMPenalty(4, cat)).toBe(0);
    expect(pursuitLowMPenalty(3, cat)).toBe(-1);
    expect(pursuitLowMPenalty(2, cat)).toBe(-2);
    expect(pursuitLowMPenalty(1, cat)).toBe(-3);
  });
});
