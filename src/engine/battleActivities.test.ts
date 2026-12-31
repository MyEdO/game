import { describe, it, expect } from 'vitest';
import activitesDuCatalogue from '../data/activities.json';
import { schema as activitesSchema } from '../data/schemas/defs/regles/activities';
import { versDisque } from '../data/schemas/grammaire/prose';
import {
  activityById,
  activitiesFor,
  matchBattleOutcomes,
  battleOutcomeAmount,
  battleCondMet,
  type BattleResolution,
  testCombine,
} from './activities';
import { testsDeLActivite, type ActivityDef } from './equipageDEtape';
import { issueDeTest } from './issueDeTest';
import { issue } from './tests.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Résolution de Test (Scène de Test / Activité de préparation). `generalDown` est EXPLICITE ici (la
 *  condition — Succès simple vs Stupéfiant — est déclarée par Scène côté flux, `def.generalDownOn`). */
function testRes(success: boolean, sl: number, generalDown = false): BattleResolution {
  return { issue: issueDeTest({ roll: 42, target: 50, ...issue(sl, success) }, { requis: 0 }, catalogueDuProcessus()), roll: 42, hits: 0, kills: 0, generalDown, intervention: false, combat: false };
}
/** Résolution de COMBAT victorieuse (touches/kills, général tombé, intervention si > 1 frappeur). */
function combatWin(hits: number, kills: number, hitters: number): BattleResolution {
  return { issue: { reussi: true, sl: 0 }, roll: null, hits, kills, generalDown: true, intervention: hitters > 1, combat: true };
}
/** Résolution de COMBAT perdue. */
function combatLoss(hits: number, hitters: number): BattleResolution {
  return { issue: { reussi: false, sl: 0 }, roll: null, hits, kills: 0, generalDown: false, intervention: hitters > 1, combat: true };
}

/** Somme des deltas de Puissance (`might`/`startMight`) appliqués par une résolution, agrégée par camp. */
function deltas(def: ActivityDef, res: BattleResolution): { side: string; amount: number }[] {
  const out: { side: string; amount: number }[] = [];
  for (const b of matchBattleOutcomes(def, res)) {
    for (const o of b.battle ?? []) {
      const amount = battleOutcomeAmount(o, res);
      if (amount !== 0) out.push({ side: (o.side ?? (o.target === 'might' ? 'ennemi' : 'allie')), amount });
    }
  }
  return out;
}
/** Enchaînements imposés par une résolution. */
function chains(def: ActivityDef, res: BattleResolution): string[] {
  return matchBattleOutcomes(def, res).flatMap((b) => b.chains ?? []);
}
const total = (ds: { amount: number }[]) => ds.reduce((s, d) => s + d.amount, 0);

describe('Activités de préparation de bataille (ADE II 28 l.23-54) — données RAW', () => {
  it('les 6 Activités de préparation existent (contexte bataille)', () => {
    const ids = activitiesFor('bataille').map((a) => a.id).sort();
    expect(ids).toEqual(['infiltration', 'inspire', 'planification', 'rassembler-des-forces', 'reperage', 'sabotage'].sort());
  });

  it('Planification (ADE II 28 l.23-33) : Savoir (Guerre), assistée ; Succès +10 / Stupéfiant +20 aux Tests alliés', () => {
    const plan = activityById('planification')!;
    expect(testsDeLActivite(plan)).toEqual([{ skill: { id: 'savoir', spec: 'guerre' } }]);
    expect(plan.assisted).toBe(true);
    expect(plan.grantsFlag).toBe('planned');
    // Succès (DR < 6) : +10 permanent (ADE II 28 l.25).
    expect(matchBattleOutcomes(plan, testRes(true, 2)).flatMap((b) => b.battle!)).toEqual([{ target: 'allyTestMod', echelle: 'fixed', amount: 10 }]);
    // Succès Stupéfiant (DR ≥ 6) : +20 (ADE II 28 l.33).
    expect(matchBattleOutcomes(plan, testRes(true, 6)).flatMap((b) => b.battle!)).toEqual([{ target: 'allyTestMod', echelle: 'fixed', amount: 20 }]);
  });

  it('Infiltration (ADE II 28 l.19) : combiné Discrétion+Perception, ou Divertissement (Interprétation)+Perception, requiert la Planification ; Succès = +20 à la Planification', () => {
    const inf = activityById('infiltration')!;
    expect(testsDeLActivite(inf)).toEqual([{ skill: { id: 'discretion' } }, { skill: { id: 'divertissement', spec: 'interpretation' } }]);
    expect(testCombine(inf)).toEqual({ test: { skill: { id: 'perception' } }, difficulty: 'intermediaire' });
    expect(inf.requires).toEqual(['planned']);
    // RAW ADE II 28 l.19 : « En cas de Succès, le Personnage obtient un bonus de +20 à l'Activité Planification. »
    expect(matchBattleOutcomes(inf, testRes(true, 1)).flatMap((b) => b.battle!)).toEqual([{ target: 'planningBonus', echelle: 'fixed', amount: 20 }]);
  });

  it('Repérage (ADE II 28 l.44-46) : combiné Chevaucher+Perception, octroie scouted ; Succès +10 à la Planification', () => {
    const rep = activityById('reperage')!;
    expect([testsDeLActivite(rep), testCombine(rep)?.test]).toEqual([[{ skill: { id: 'chevaucher' } }], { skill: { id: 'perception' } }]);
    expect(rep.grantsFlag).toBe('scouted');
    expect(matchBattleOutcomes(rep, testRes(true, 1)).flatMap((b) => b.battle!)).toEqual([{ target: 'planningBonus', echelle: 'fixed', amount: 10 }]);
  });

  it('Sabotage (ADE II 28 l.48-50) : requiert le Repérage ; ennemi −5 (Succès) / −10 (Stupéfiant) de départ', () => {
    const sab = activityById('sabotage')!;
    expect(sab.requires).toEqual(['scouted']);
    expect(matchBattleOutcomes(sab, testRes(true, 2)).flatMap((b) => b.battle!)).toEqual([{ side: 'ennemi', target: 'startMight', echelle: 'fixed', amount: -5 }]);
    expect(matchBattleOutcomes(sab, testRes(true, 6)).flatMap((b) => b.battle!)).toEqual([{ side: 'ennemi', target: 'startMight', echelle: 'fixed', amount: -10 }]);
  });

  it('Rassembler des forces (ADE II 28 l.38-40) : +5 (Succès) / +10 (Stupéfiant) / −10 (Éch. Stupéfiant) de départ allié', () => {
    const ras = activityById('rassembler-des-forces')!;
    expect(testsDeLActivite(ras).map(({ skill }) => skill?.id)).toEqual(['commandement', 'charme', 'intimidation']);
    expect(matchBattleOutcomes(ras, testRes(true, 2)).flatMap((b) => b.battle!)).toEqual([{ side: 'allie', target: 'startMight', echelle: 'fixed', amount: 5 }]);
    expect(matchBattleOutcomes(ras, testRes(true, 6)).flatMap((b) => b.battle!)).toEqual([{ side: 'allie', target: 'startMight', echelle: 'fixed', amount: 10 }]);
    // Échec Stupéfiant (DR ≤ −6) : −10 (mutinerie/désertion, ADE II 28 l.40).
    expect(matchBattleOutcomes(ras, testRes(false, -6)).flatMap((b) => b.battle!)).toEqual([{ side: 'allie', target: 'startMight', echelle: 'fixed', amount: -10 }]);
    // Échec ordinaire : aucun effet.
    expect(matchBattleOutcomes(ras, testRes(false, -2)).flatMap((b) => b.battle ?? [])).toEqual([]);
  });
});

describe('références des enchaînements de bataille', () => {
  const doc = versDisque(activitesDuCatalogue);
  const enchainement = (cible: string) => doc.map((a) => a.id === 'compte-a-rebours'
    ? { ...a, issues: [{ on: 'echec', chains: [cible] }] }
    : a);

  it('un enchaînement désigne une Scène de Round au parse', () => {
    expect(parserSousCatalogue(activitesSchema, enchainement('motivation'), catalogueDuProcessus()).success).toBe(true);
    for (const id of ['activite-inconnue-1615', 'planification']) {
      const r = parserSousCatalogue(activitesSchema, enchainement(id), catalogueDuProcessus());
      expect(r.error?.issues).toEqual([
        expect.objectContaining({ path: [expect.any(Number), 'issues', 0, 'chains', 0], message: expect.stringContaining(id) }),
      ]);
    }
  });

  it('le contexte de Round et la nature de Scène déclarent le même domaine', () => {
    const sansNature = doc.map((a) => a.id === 'compte-a-rebours' ? { ...a, sceneKind: undefined } : a);
    const r = parserSousCatalogue(activitesSchema, sansNature, catalogueDuProcessus());
    expect(r.error?.issues).toEqual([
      expect.objectContaining({ path: [expect.any(Number), 'sceneKind'], message: expect.stringContaining('compte-a-rebours') }),
    ]);
  });
});

describe('Scènes cinématiques de bataille (ADE II 29 l.28-116) — données RAW', () => {
  it('les 12 Scènes existent (contexte bataille-round) + le Rassemblement', () => {
    const ids = activitiesFor('bataille-round').map((a) => a.id);
    expect(ids).toEqual(expect.arrayContaining([
      'motivation', 'pluie-de-fleches', 'protection', 'tenez-votre-position', 'compte-a-rebours',
      'percee', 'ligne-de-mire', 'tuez-la-bete', 'survol', 'charge', 'duel', 'intrus', 'rassemblement',
    ]));
  });

  it('Motivation (ADE II 29 l.40) : ally +DR', () => {
    const m = activityById('motivation')!;
    expect(m.sceneKind).toBe('test');
    expect(total(deltas(m, testRes(true, 4)))).toBe(4);
    expect(total(deltas(m, testRes(false, -2)))).toBe(0);
  });

  it('Charge (ADE II 29 l.30) : −1/touche ET −2/kill (5 touches + 1 kill = −7)', () => {
    const charge = activityById('charge')!;
    expect(charge.sceneKind).toBe('combat');
    expect(total(deltas(charge, combatWin(5, 1, 1)))).toBe(-7);
  });

  it('Ligne de mire (ADE II 29 l.99) : −5, et −5 de PLUS quand le général tombe (bande generalDown)', () => {
    const ldm = activityById('ligne-de-mire')!;
    expect(total(deltas(ldm, testRes(true, 2)))).toBe(-5);
    expect(total(deltas(ldm, testRes(true, 2, true)))).toBe(-10); // generalDown → −5 de plus
  });

  it('Survol (ADE II 29 l.108) : −5, et −15 de PLUS quand le général tombe ; Échec Stupéfiant → Charge', () => {
    const survol = activityById('survol')!;
    expect(total(deltas(survol, testRes(true, 2)))).toBe(-5);
    expect(total(deltas(survol, testRes(true, 6, true)))).toBe(-20); // −5 −15 generalDown
    expect(chains(survol, testRes(false, -6))).toEqual(['charge']);
    expect(chains(survol, testRes(false, -2))).toEqual([]);
  });

  it('Duel (ADE II 29 l.114-116) : −20 solo, −10 + Charge si intervention, −20 ALLIÉ si le champion PERD', () => {
    const duel = activityById('duel')!;
    expect(total(deltas(duel, combatWin(3, 1, 1)))).toBe(-20); // solo (noIntervention)
    expect(chains(duel, combatWin(3, 1, 1))).toEqual([]);
    expect(total(deltas(duel, combatWin(4, 1, 2)))).toBe(-10); // intervention
    expect(chains(duel, combatWin(4, 1, 2))).toEqual(['charge']);
    // Défaite : le camp ALLIÉ perd −20 (ADE II 29 l.116, symétrique) ; pas de Charge.
    expect(deltas(duel, combatLoss(2, 1))).toEqual([{ side: 'allie', amount: -20 }]);
    expect(chains(duel, combatLoss(2, 1))).toEqual([]);
  });

  it('Compte à rebours (ADE II 29 l.58) : ennemi −10 ; échec → Motivation imposée', () => {
    const cr = activityById('compte-a-rebours')!;
    expect(total(deltas(cr, testRes(true, 3)))).toBe(-10);
    expect(chains(cr, testRes(false, -2))).toEqual(['motivation']);
  });

  it('Percée (ADE II 29 l.64) : COMBAT, victoire → ally +10 ; défaite → Charge (pas de +10)', () => {
    const percee = activityById('percee')!;
    expect(percee.sceneKind).toBe('combat');
    expect(deltas(percee, combatWin(4, 2, 1))).toEqual([{ side: 'allie', amount: 10 }]);
    expect(chains(percee, combatWin(4, 2, 1))).toEqual([]);
    expect(deltas(percee, combatLoss(2, 1))).toEqual([]);
    expect(chains(percee, combatLoss(2, 1))).toEqual(['charge']);
  });

  it('Tenez votre position (ADE II 29 l.52) : sceneKind hold + paramètres du Point de rupture ; issue −2 ennemi', () => {
    const t = activityById('tenez-votre-position')!;
    expect(t.sceneKind).toBe('hold');
    expect(t.hold).toEqual({ breakpoint: 10, maxRounds: 5, enemyBonusPerHold: 10 });
    expect(total(deltas(t, testRes(true, 0)))).toBe(-2); // −2 Puissance ennemie par Round tenu (ADE II 29 l.54)
  });

  it('Intrus (ADE II 29 l.110) : sceneKind threat, pénalité −20 aux autres Scènes', () => {
    const intrus = activityById('intrus')!;
    expect(intrus.sceneKind).toBe('threat');
    expect(intrus.threat?.penalty).toBe(-20);
  });

  it('Rassemblement (ADE II 29 l.13) : sceneKind rally, Test de Résistance — sa résolution passe par le genre de Scène', () => {
    const r = activityById('rassemblement')!;
    expect(r.sceneKind).toBe('rally');
    expect(r.test).toEqual({ skill: { id: 'resistance' }, difficulty: 'intermediaire' });
    // Son étape `bataille-rassemblement` (`massBattleFlow.TABLES`) le résout : aucune bande d'issue, aucun résolveur.
    expect(r.issues ?? []).toEqual([]);
    expect(r.resolver).toBeUndefined();
  });
});

describe('Conditions de bataille (battleCondMet)', () => {
  it('generalDown / intervention / combatWon / combatLost', () => {
    expect(battleCondMet(undefined, testRes(true, 0))).toBe(true);
    expect(battleCondMet('generalDown', testRes(true, 6, true))).toBe(true);
    expect(battleCondMet('generalDown', testRes(true, 3))).toBe(false);
    expect(battleCondMet('intervention', combatWin(3, 1, 2))).toBe(true);
    expect(battleCondMet('noIntervention', combatWin(3, 1, 1))).toBe(true);
    expect(battleCondMet('combatWon', combatWin(3, 1, 1))).toBe(true);
    expect(battleCondMet('combatLost', combatLoss(2, 1))).toBe(true);
    expect(battleCondMet('combatWon', combatLoss(2, 1))).toBe(false);
  });
});
