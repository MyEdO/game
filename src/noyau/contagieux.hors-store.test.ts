import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { openCombatEndCascade } from './combat/finDeCombat';
import { fireTriggers } from './triggeredEffects';
import { applyOps } from '../engine/ops';
import { diseaseDefs } from '../engine/disease';
import { easeDifficulty } from '../engine/tests';
import { modificateurDeDifficulte } from '../engine/types';
import { seedBattleRng } from './battleRng';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Trait « Contagieux (Type) » — EDO 82 l.59-61 : « La créature héberge la maladie indiquée, et
 * elle peut la transmettre au toucher. Dans ce cas, la victime doit tester s'il y a Contraction, mais
 * le Test est de 2 niveaux plus difficile que la normale. Si la maladie est contractée, son incubation
 * est changée en “Instantanée”. » 100 % DONNÉE (traits.json : effet onHit → op `exposeDisease`
 * étendue `difficultyShift:-2` + `incubation:'instant'`, maladie = l'arg d'instance `$arg`). « Au
 * toucher » : SANS exiger de perte de PB (≠ Infecté, dont le texte l'exige).
 */
const mk = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', label: 'X', camp: 'ennemis',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

const get = (() => ({ battle: { combatants: [] } })) as never;

describe('Contagieux (Type) — transmission au toucher (EDO 82 l.59-61)', () => {
  it('touche SANS perte de PB → exposition quand même (« au toucher », ≠ Infecté), avec shift −2 + instant', () => {
    const atk = mk({ traits: [{ id: 'contagieux', arg: 'fievre-de-test' }] as never });
    const vic = mk({ id: 'v', camp: 'groupe' });
    fireTriggers(get, atk, 'onHit', { victim: vic, woundsDealt: 0 } as never);
    expect(vic.diseaseExposure).toEqual([{ disease: 'fievre-de-test', difficultyShift: -2, instant: true, transmetteur: { groupes: [], traits: ['contagieux'] } }]);
  });

  it('trait posé SANS arg (Type manquant) → op droppée (aucune exposition, pas de plantage)', () => {
    const atk = mk({ traits: [{ id: 'contagieux' }] as never });
    const vic = mk({ id: 'v', camp: 'groupe' });
    fireTriggers(get, atk, 'onHit', { victim: vic, woundsDealt: 3 } as never);
    expect(vic.diseaseExposure ?? []).toEqual([]);
  });

  it('double exposition à la MÊME maladie (Maladie (Type) puis Contagieux) → fusion en gardant la PIRE', () => {
    const vic = mk({ id: 'v', camp: 'groupe' });
    applyOps(vic, [{ op: 'exposeDisease', disease: { id: 'fievre-de-test' } }], { auteurId: null, idNeuf: idsDeTest });
    applyOps(vic, [{ op: 'exposeDisease', disease: { id: 'fievre-de-test' }, difficultyShift: -2, incubation: 'instant' }], { auteurId: null, idNeuf: idsDeTest });
    expect(vic.diseaseExposure).toEqual([{ disease: 'fievre-de-test', difficultyShift: -2, instant: true }]);
    // L'ordre inverse donne le même résultat (le plus dur gagne, pas le dernier).
    const vic2 = mk({ id: 'v2', camp: 'groupe' });
    applyOps(vic2, [{ op: 'exposeDisease', disease: { id: 'fievre-de-test' }, difficultyShift: -2, incubation: 'instant' }], { auteurId: null, idNeuf: idsDeTest });
    applyOps(vic2, [{ op: 'exposeDisease', disease: { id: 'fievre-de-test' } }], { auteurId: null, idNeuf: idsDeTest });
    expect(vic2.diseaseExposure).toEqual([{ disease: 'fievre-de-test', difficultyShift: -2, instant: true }]);
  });

  it('bilan de fin de combat : le Test de Contraction est 2 NIVEAUX plus difficile (Accessible → Complexe)', () => {
    const a = mk({ id: 'a', label: 'A', camp: 'groupe', diseaseExposure: [{ disease: 'fievre-de-test', difficultyShift: -2, instant: true }] });
    banc.setState({ battle: { combatants: [a], order: ['a'], turn: 0, round: 1, log: [], over: null } as never, party: [mk({ id: 'a', camp: 'groupe' })] });
    openCombatEndCascade(banc.getState, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    // #1117 L4 : le Test de Contraction est une RANGÉE de la bande de son entrée de règle (Contagion),
    // et c'est la rangée qui porte la cible et l'incubation propre à CE porteur.
    const bande = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'maladieDeFinDeCombat')!;
    const row = bande.participants!.find((r) => r.id === 'a')!;
    const base = 30; // Résistance = E 30, sans avance
    expect(diseaseDefs()['fievre-de-test'].contractDifficulty).toBe('accessible'); // normale : +20
    expect(easeDifficulty('accessible', -2)).toBe('complexe'); // « 2 niveaux plus difficile » : −10
    expect(row.target).toBe(base + modificateurDeDifficulte('complexe', '4e')); // 30 − 10 = 20 (vs 50 sans Contagieux)
    expect(row.meta?.instant).toBe(true);
  });

  it('contractée → incubation « Instantanée » : la maladie démarre ACTIVE (symptômes immédiats)', () => {
    seedBattleRng(4); // 1er d100 = 93 → Test de Contraction raté (cible 20)
    const a = mk({ id: 'a', label: 'A', camp: 'groupe', diseaseExposure: [{ disease: 'fievre-de-test', difficultyShift: -2, instant: true }] });
    banc.setState({ battle: { combatants: [a], order: ['a'], turn: 0, round: 1, log: [], over: null } as never, party: [mk({ id: 'a', camp: 'groupe' })] });
    openCombatEndCascade(banc.getState, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    const bande = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'maladieDeFinDeCombat')!;
    banc.getState().jetLancer('cascadeEnBande', bande.participants![0].id);
    banc.getState().jetValider('cascade');
    const dz = a.diseases?.find((d) => d.id === 'fievre-de-test');
    expect(dz).toBeTruthy();
    expect(dz!.phase).toBe('active'); // incubation « Instantanée » (3d10+5 jours d'incubation SAUTÉS)
  });

  it('SANS Contagieux (Infecté simple) : difficulté normale et incubation tirée (non-régression)', () => {
    seedBattleRng(4);
    const a = mk({ id: 'a', label: 'A', camp: 'groupe', diseaseExposure: [{ disease: 'fievre-de-test' }] });
    banc.setState({ battle: { combatants: [a], order: ['a'], turn: 0, round: 1, log: [], over: null } as never, party: [mk({ id: 'a', camp: 'groupe' })] });
    openCombatEndCascade(banc.getState, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
    const bande = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'maladieDeFinDeCombat')!;
    expect(bande.participants![0].target).toBe(30 + modificateurDeDifficulte('accessible', '4e')); // 50 — difficulté RAW de la maladie
    banc.getState().jetLancer('cascadeEnBande', bande.participants![0].id); // 93 → raté
    banc.getState().jetValider('cascade');
    const dz = a.diseases?.find((d) => d.id === 'fievre-de-test');
    expect(dz).toBeTruthy();
    expect(dz!.phase).toBe('incubation'); // incubation 3d10+5 jours (RAW), pas « Instantanée »
  });
});
