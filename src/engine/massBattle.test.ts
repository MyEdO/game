import { describe, it, expect, vi } from 'vitest';
import type { RNG } from './dice';
import * as tests from './tests';
import { verdictFixe } from './tests.testkit';
import {
  mightFromRelation, normalizeMights,
  mightReduction, rollMightTest, resolveClash,
  battleOutcome, isDestroyed, gapDifficulty, roundToStep,
  battleHazard, clampMight, deDAleaDeBataille,
  rallyHealAmount, initHoldState, resolveHoldRound, holdEnemyBonus, INSPIRE_BONUS,
} from './massBattle';
import { desEnSuite } from './dice.testkit';
import { facesDuDe } from './tables';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'archives-de-l-empire-2', page: 82 };
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'mass-battle.json': {
    id: 'mass-battle', type: 'mass-battle', label: 'Puissances et aléas du test',
    powerEstimate: ['insignifiante', 'desavantagee', 'egale', 'avantagee', 'ecrasante'].map((id, i) => ({
      id, label: id, allie: 30 + 10 * i, ennemi: 70 - 10 * i, example: '', source,
    })),
    mightModifiers: [],
    warMachines: [],
    structures: [{ id: 'mur-en-pierre', label: 'Mur en pierre', be: 12, wounds: 40, traits: '', source }],
    hazards: {
      die: { n: 1, sides: 10 },
      entries: Array.from({ length: 10 }, (_, i) => ({
        id: `alea-${i + 1}`, min: i + 1, max: i + 1, label: i === 0 ? 'Tempête' : i === 9 ? 'Peur' : `Aléa ${i + 1}`, desc: '', source,
      })),
    },
  },
});

/** RNG déterministe : renvoie tour à tour les d100 fournis (bornés à [min,max]). */
function seqRNG(...vals: number[]): RNG {
  return desEnSuite(vals, { boucle: true, borne: true });
}

describe('Puissance de Bataille — estimation (ADE II 08 l.24-47)', () => {
  it('table de force relative (l.28-32) : couple {allié, ennemi}', () => {
    expect(mightFromRelation('egale', cat)).toEqual({ allie: 50, ennemi: 50 });
    expect(mightFromRelation('insignifiante', cat)).toEqual({ allie: 30, ennemi: 70 });
    expect(mightFromRelation('ecrasante', cat)).toEqual({ allie: 70, ennemi: 30 });
    expect(collectionDuCatalogue('massBattlePowerEstimate', cat)).toHaveLength(5);
  });

  it('lit les forces dans le catalogue reçu et retrouve la force égale par id', () => {
    const table = livreDe(cat)['mass-battle.json']!;
    const egale = entreeDe('massBattlePowerEstimate', 'egale', cat)!;
    const variante = catalogueDeTest({ 'mass-battle.json': {
      ...table,
      powerEstimate: [{ ...egale, allie: 52, ennemi: 48 }, ...table.powerEstimate.filter((r) => r.id !== egale.id)],
    } });
    expect(mightFromRelation('inconnue', variante)).toEqual({ allie: 52, ennemi: 48 });
  });

  it('normalisation (l.34) : retirer 10 aux deux jusqu\'à ≤ 100 ; décidé si écart brut > 100', () => {
    expect(normalizeMights(50, 50)).toEqual({ allie: 50, ennemi: 50, decided: false });
    expect(normalizeMights(120, 40)).toEqual({ allie: 100, ennemi: 20, decided: false }); // −20 des deux
    const r = normalizeMights(150, 30);
    expect(r.decided).toBe(true); // écart brut 120 > 100
    expect(r.allie).toBe(100);
    expect(r.ennemi).toBe(0);
  });
});

describe('Test spectaculaire de Puissance (l.120)', () => {
  it('réduction = 10 + DR, minimum 5', () => {
    expect(mightReduction(0)).toBe(10);
    expect(mightReduction(3)).toBe(13);
    expect(mightReduction(-3)).toBe(7);
    expect(mightReduction(-6)).toBe(5); // 10 − 6 = 4 → plancher 5
    expect(mightReduction(-20)).toBe(5);
  });

  it('un Test NON opposé jette d100 ≤ Puissance', () => {
    const t = rollMightTest('army-Alliés', 60, 0, seqRNG(34), cat);
    expect(t.roll).toBe(34);
    expect(t.success).toBe(true);
    expect(t.sl).toBe(3); // dizaines(60) − dizaines(34) = 6 − 3
  });

  it('la Puissance transmet le catalogue et ses bandes de d100 à chaque Test', () => {
    const catalogueSansBandes = catalogueDeTest({ ...livreDe(cat), regles: { 'test-bandes-auto': 'off' } });
    const catalogueInverse = catalogueDeTest({ ...livreDe(cat), regles: { 'test-bandes-auto': 'inverted' } });
    const rollTest = vi.spyOn(tests, 'rollTest');
    try {
      const catalogues = [catalogueSansBandes, catalogueInverse, catalogueSansBandes];
      const resultats = catalogues.map((catalogue) => rollMightTest('armée privée', 40, 0, seqRNG(96), catalogue));
      expect(resultats.map(({ roll, target, success }) => ({ roll, target, success }))).toEqual([
        { roll: 96, target: 40, success: verdictFixe(false) },
        { roll: 96, target: 40, success: verdictFixe(true) },
        { roll: 96, target: 40, success: verdictFixe(false) },
      ]);
      expect(rollTest).toHaveBeenCalledTimes(3);
      catalogues.forEach((catalogue, i) => expect(rollTest.mock.calls[i][6]).toBe(catalogue));
    } finally {
      rollTest.mockRestore();
    }
  });

  it('affrontement simultané : chaque armée réduit l\'adverse de 10 + son DR (min 5)', () => {
    // Allié 60 → jette 34 (DR +3) ; Ennemi 40 → jette 55 (échec, DR −1 : dizaines 4 − 5).
    const c = resolveClash({ allie: 'army-Alliés', ennemi: 'army-Ennemis' }, 60, 40, { rng: seqRNG(34, 55) }, cat);
    expect(c.allyTest.sl).toBe(3);
    expect(c.enemyTest.sl).toBe(-1);
    expect(c.enemyLoss).toBe(13); // 10 + 3
    expect(c.allyLoss).toBe(9); // 10 − 1
  });
});

describe('Discours inspirant (l.71)', () => {
  it('Difficulté depuis l\'écart de Puissance, arrondi au pas déclaré (la dizaine)', () => {
    expect(roundToStep(23, 10)).toBe(20);
    expect(roundToStep(-24, 10)).toBe(-20);
    expect(gapDifficulty(60 - 40, 10)).toBe('accessible');     // allié +20 → plus facile
    expect(gapDifficulty(50 - 50, 10)).toBe('intermediaire');  // égalité → +0
    expect(gapDifficulty(30 - 60, 10)).toBe('tresDifficile');  // allié −30 → plus dur
  });

  it('mappe un modificateur sur la bande de Difficulté la plus proche', () => {
    expect(tests.difficultyFromModifier(0)).toBe('intermediaire');
    expect(tests.difficultyFromModifier(40)).toBe('facile');
    expect(tests.difficultyFromModifier(-20)).toBe('difficile');
  });

  it('bonus +10 au premier Round sur Succès (l.71)', () => {
    expect(INSPIRE_BONUS).toBe(10);
  });
});

describe('« Tenez votre position » — Point de rupture (l.161-163)', () => {
  const hold = { breakpoint: 10, maxRounds: 5, enemyBonusPerHold: 10 };

  it('bonus d\'opposition cumulatif : +10 par Round DÉJÀ tenu (l.163)', () => {
    expect(holdEnemyBonus(hold, 0)).toBe(0);
    expect(holdEnemyBonus(hold, 1)).toBe(10);
    expect(holdEnemyBonus(hold, 3)).toBe(30);
  });

  it('un DR net d\'ennemi négatif/nul → la position TIENT ; le Point de rupture reste borné à 0', () => {
    const r = resolveHoldRound(initHoldState(), hold, -2);
    expect(r.held).toBe(true);
    expect(r.next.breakpoint).toBe(0); // max(0, 0 + (−2))
    expect(r.next.held).toBe(1);
    expect(r.next.broken).toBe(false);
    expect(r.nextEnemyBonus).toBe(10);
  });

  it('le Point de rupture ACCUMULE les DR positifs de l\'ennemi entre Rounds', () => {
    let st = initHoldState();
    st = resolveHoldRound(st, hold, 3).next;
    expect(st.breakpoint).toBe(3);
    expect(st.held).toBe(1);
    st = resolveHoldRound(st, hold, 4).next;
    expect(st.breakpoint).toBe(7);
    expect(st.held).toBe(2);
    expect(st.broken).toBe(false);
  });

  it('Point de rupture ≥ 10 → la position CÈDE (déroute), ce Round n\'est PAS une tenue', () => {
    const st = resolveHoldRound({ breakpoint: 7, held: 2, broken: false }, hold, 4); // 7 + 4 = 11 ≥ 10
    expect(st.next.breakpoint).toBe(11);
    expect(st.held).toBe(false);
    expect(st.next.held).toBe(2);
    expect(st.next.broken).toBe(true);
  });

  it('5 Rounds écoulés → écrasement même si le Point de rupture n\'a pas atteint le seuil (l.163)', () => {
    const st = resolveHoldRound({ breakpoint: 0, held: 4, broken: false }, hold, 0);
    expect(st.next.broken).toBe(true); // 5ᵉ Round (held+1 = 5 = maxRounds)
    expect(st.next.breakpoint).toBe(0);
  });
});

describe('Rassemblement (l.122)', () => {
  it('guérit DR + Bonus d\'Endurance (DR négatif borné à 0)', () => {
    expect(rallyHealAmount(3, 4)).toBe(7);
    expect(rallyHealAmount(0, 4)).toBe(4);
    expect(rallyHealAmount(-2, 4)).toBe(4);
  });
});

describe('Issue de la bataille (l.124) & aléa (l.309)', () => {
  it('l\'armée à la plus haute Puissance gagne', () => {
    expect(battleOutcome(30, 20)).toBe('allie');
    expect(battleOutcome(10, 40)).toBe('ennemi');
    expect(battleOutcome(25, 25)).toBe('egalite');
    expect(isDestroyed(0)).toBe(true);
    expect(isDestroyed(5)).toBe(false);
  });

  it('facteur environnemental 1d10 et structure du catalogue', () => {
    expect(collectionDuCatalogue('massBattleHazards', cat)).toHaveLength(facesDuDe(deDAleaDeBataille(cat)!));
    expect(battleHazard(1, cat).label).toBe('Tempête');
    expect(battleHazard(10, cat).label).toBe('Peur');
    expect(entreeDe('massBattleStructures', 'mur-en-pierre', cat)).toMatchObject({ be: 12, wounds: 40 });
  });

  it('clampMight borne et arrondit', () => {
    expect(clampMight(-4)).toBe(0);
    expect(clampMight(130)).toBe(100);
    expect(clampMight(49.6)).toBe(50);
  });
});
