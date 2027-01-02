import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { openCombatEndCascade } from './combat/finDeCombat';
import { applyEffects } from './effets/effets';
import { gainCorruption } from './corruptionFlow';
import { seedBattleRng } from './battleRng';
import { bonus } from '../engine/characteristics';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { corruptionDue } from './corruptionDue.testkit';
import { drFixe } from '../engine/tests.testkit';
import { rangeeOpposee, validerLeSortOppose } from './oppositionAuSort.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Talent « Résistance (Menace) » CÂBLÉ sur les flux de jet (LDB 10 l.1012-1016) — verbe `deciderLIssue` de la
 * fabrique rollFlow (MÊME mécanisme d'auto-succès que la Résilience, autre ressource : 1× par spec et
 * par séance) : le Test tagué `menace` réussit d'office avec DR = Bonus d'Endurance. Le tag `menace` ET
 * la spec du talent sont des ids stables : exposition à la Corruption ('corruption'),
 * seuil → mutation ('mutation'), Contraction de fin de combat ('maladie'), opposition à un Sort ('magie').
 * Poison ('poison') = tag de DONNÉE (`FlowTest.menace` du Venin/lames empoisonnées) → couvert par les
 * étapes `testDeclenche`.
 */
const hero = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'a', label: 'A', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 43, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [],
    talents: [
      { talentId: 'resistance', spec: 'corruption', times: 1 },
      { talentId: 'resistance', spec: 'maladie', times: 1 },
      { talentId: 'resistance', spec: 'mutation', times: 1 },
      { talentId: 'resistance', spec: 'magie', times: 1 },
    ],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    fate: 2, fortune: 1,
    ...p,
  }) as Combatant);

function setBattle(combatants: Combatant[]) {
  banc.setState({ battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, log: [], over: null } as any });
}

describe('Résistance (Corruption) — exposition ( LDB 19 l.23-75)', () => {
  it('l’Effet corruptionExposure tague la modale `menace: corruption` ; `jetDeciderLIssue@corruption` = auto-succès à DR = BE + spec consommée', () => {
    const a = hero();
    banc.setState({ party: [a] });
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'moderee', nature: 'physique', heroId: a.id }]);
    const pc = corruptionDue(banc.getState())!;
    expect(pc.menace).toBe('corruption');
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(banc.getState())!.heroId);
    const done = corruptionDue(banc.getState())!;
    expect(done.success).toBe(true);
    expect(done.sl).toBe(bonus(43)); // « utilisez votre Bonus d'Endurance comme DR » → 4
    expect(banc.getState().party[0].usagesDeSeance).toEqual({ 'resistance|corruption': 1 });
    // Modérée + succès à DR 4 (≥ 2) → 0 Point de Corruption au resolve.
    banc.getState().jetValider('cascade');
    expect(banc.getState().party[0].corruption ?? 0).toBe(0);
  });

  it('« le premier Test […] à chaque séance » : 2e exposition la même séance → resist NO-OP ; nouvelle séance (restaurerLaFortune) → ré-armé', () => {
    const a = hero();
    banc.setState({ party: [a] });
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: a.id }]);
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(banc.getState())!.heroId);
    banc.getState().jetValider('cascade');
    // 2e exposition, même séance : la spec est consommée → le verbe ne fait RIEN (pas de jet posé).
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: a.id }]);
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(banc.getState())!.heroId);
    expect(corruptionDue(banc.getState())!.roll).toBeUndefined();
    banc.getState().jetLancer('cascadeEnBande', corruptionDue(banc.getState())!.heroId); // le jet normal reste possible
    banc.getState().jetValider('cascade');
    // Début de séance (couture UNIQUE restoreFortune) → compteur remis, le talent est de nouveau offert.
    banc.getState().restaurerLaFortune();
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: a.id }]);
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(banc.getState())!.heroId);
    expect(corruptionDue(banc.getState())!.success).toBe(true);
  });

  it('utilisable APRÈS un échec (même fenêtre que la Résilience)', () => {
    seedBattleRng(4); // 1er d100 = 93 → échec garanti (cible ≤ 63)
    const a = hero();
    banc.setState({ party: [a] });
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: a.id }]);
    banc.getState().jetLancer('cascadeEnBande', corruptionDue(banc.getState())!.heroId);
    expect(corruptionDue(banc.getState())!.success).toBe(false);
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(banc.getState())!.heroId); // rattrapage post-échec
    expect(corruptionDue(banc.getState())!.success).toBe(true);
    expect(banc.getState().party[0].usagesDeSeance).toEqual({ 'resistance|corruption': 1 });
  });

  // « Si le DR requis est important, utilisez votre Bonus d'Endurance comme DR pour le Test »
  // (LDB 10 l.1016) : le talent porte le DR à BE, y compris sur un Test RÉUSSI dont le DR ne suffit
  // pas — c'est le DR qui pilote le coût en Points d'une exposition (LDB 19 l.56).
  it('APRÈS un Test RÉUSSI à DR insuffisant (exposition MAJEURE, 40/43 → DR 0, +1 de Niveau = 2 Points) : le DR passe à BE = 4 → 0 Point, usage consommé', () => {
    seedBattleRng(18); // 1er d100 = 40 contre cible 43 → réussite à DR 0, +1 du Niveau du Talent (Succès Minime). LDB 10 l.19
    const a = hero({ fortune: 0 });
    banc.setState({ party: [a] });
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'majeure', nature: 'physique', heroId: a.id }]);
    banc.getState().jetLancer('cascadeEnBande', corruptionDue(banc.getState())!.heroId);
    const jet = corruptionDue(banc.getState())!;
    expect({ roll: jet.roll, target: jet.target, success: jet.success, sl: jet.sl }).toEqual({ roll: 40, target: 43, success: true, sl: 1 });
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(banc.getState())!.heroId);
    expect(corruptionDue(banc.getState())!.sl).toBe(bonus(43)); // DR = Bonus d'Endurance = 4
    expect(banc.getState().party[0].usagesDeSeance).toEqual({ 'resistance|corruption': 1 });
    banc.getState().jetValider('cascade');
    // Majeure : « Sur un Succès Minime (0-1 DR), gagnez 2 Points […] Sur un Succès Impressionnant
    // (4+ DR), vous ne gagnez aucun Point » (LDB 19 l.58).
    expect(banc.getState().party[0].corruption ?? 0).toBe(0);
  });

  it('jet RÉUSSI dont le DR atteint déjà BE → resist NO-OP : l’auto-succès n’a rien à y porter, l’usage de séance reste ARMÉ', () => {
    seedBattleRng(7); // 1er d100 = 2 contre cible 43 → réussite à DR 4 (= BE), +1 du Niveau du Talent. LDB 10 l.19
    const a = hero({ fortune: 0 });
    banc.setState({ party: [a] });
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'majeure', nature: 'physique', heroId: a.id }]);
    banc.getState().jetLancer('cascadeEnBande', corruptionDue(banc.getState())!.heroId);
    expect(corruptionDue(banc.getState())!.sl).toBe(bonus(43) + 1);
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(banc.getState())!.heroId);
    expect(corruptionDue(banc.getState())!.roll).toBe(2); // le jet naturel tient
    expect(banc.getState().party[0].usagesDeSeance).toBeUndefined();
  });

  it('spec non couverte → resist NO-OP (pas de dépense)', () => {
    const a = hero({ talents: [{ talentId: 'resistance', spec: 'poison', times: 1 }] });
    banc.setState({ party: [a] });
    applyEffects(banc.getState, banc.setState, [{ type: 'corruptionExposure', niveau: 'mineure', nature: 'physique', heroId: a.id }]);
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(banc.getState())!.heroId);
    expect(corruptionDue(banc.getState())!.roll).toBeUndefined();
    expect(banc.getState().party[0].usagesDeSeance).toBeUndefined();
  });
});

describe('Résistance (Mutation) — Test de SEUIL de Corruption (LDB 19 l.70)', () => {
  it('le seuil ouvre la modale taguée `menace: mutation` ; resist → contenu (pas de mutation)', () => {
    const a = hero({ corruption: 7 }); // seuil BFM+BE = 3+4 = 7 → le prochain gain déborde
    banc.setState({ party: [a] });
    setBattle([a]);
    gainCorruption(banc.getState, banc.setState, a, 1);
    const pc = corruptionDue(banc.getState())!;
    expect(pc.kind).toBe('seuil');
    expect(pc.menace).toBe('mutation');
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', corruptionDue(banc.getState())!.heroId);
    expect(corruptionDue(banc.getState())!.success).toBe(true);
    banc.getState().jetValider('cascade');
    expect((a.mutations ?? []).length).toBe(0); // contenu « pour cette fois »
    expect(a.usagesDeSeance).toEqual({ 'resistance|mutation': 1 });
  });
});

describe('Résistance (Maladie) — Contraction de fin de combat (LDB 20 l.25/51)', () => {
  it('étape `maladieDeFinDeCombat` taguée `menace: maladie` ; jetDeciderLIssue@cascade → réussite à DR = BE → PAS de contraction', () => {
    const a = hero({ diseaseExposure: [{ disease: 'purulence-de-test' }] });
    setBattle([a]);
    banc.setState({ party: [hero()] });
    openCombatEndCascade(banc.getState, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    const p = banc.getState().pendingCascade!;
    // #1117 L4 : bande par entrée de règle — le tag `menace` et l'auto-succès vivent SUR LA RANGÉE
    // (deux porteurs d'une même bande ne partagent ni leur Talent ni leur consommation).
    const bande = p.participants.find((s) => s.kind === 'maladieDeFinDeCombat')!;
    const row = bande.participants!.find((r) => r.id === a.id)!;
    expect(row.menace).toBe('maladie');
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', row.id);
    const rolled = banc.getState().pendingCascade!.participants
      .find((s) => s.id === bande.id)!.participants!.find((r) => r.id === a.id)!;
    expect(rolled.result).toEqual({ roll: 1, target: row.target, sl: bonus(43), success: true, forcee: true, sansDe: true });
    banc.getState().jetValider('cascade');
    expect(a.diseases ?? []).toHaveLength(0); // résisté → pas de Blessure Purulente
    expect(a.usagesDeSeance).toEqual({ 'resistance|maladie': 1 });
  });
});

describe('Résistance (Magie) — opposition à un Sort (« résister aux sorts »)', () => {
  it('la rangée porte la menace `magie` : l’issue décidée fait résister la cible (DR = BE)', () => {
    const a = hero();
    const foe = hero({ id: 'e', label: 'E', camp: 'ennemis', talents: [] });
    banc.setState({ party: [a] });
    setBattle([a, foe]);
    validerLeSortOppose(banc, foe.id, a.id, { cast: true, roll: 30, target: 70, sl: drFixe(6), isCritical: false, isFumble: false });
    banc.getState().jetDeciderLIssue('cascadeEnBande', 'reussite', a.id);
    expect(rangeeOpposee(banc.getState(), a.id)).toMatchObject({ menace: 'magie', result: { success: true, sl: bonus(43) } });
    expect(a.usagesDeSeance).toEqual({ 'resistance|magie': 1 });
  });
});
