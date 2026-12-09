import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { candidatsDuTest, capterLeJournal, ouvrirLeBanc, type Banc } from './banc.testkit';
import { fenetreDuTesteur } from './cascade';
import { avecLaLigneDe, openPartyTest } from './rollSeam';
import type { CandidatDuTest } from './pendings';
import { cleDeFixture } from './noyau.testkit';
import { t } from '../i18n';
import { runFlow } from './combatEffects';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Test de SCÈNE (dialogue/exploration) : au lieu de désigner AUTOMATIQUEMENT le meilleur du groupe,
 *  on porte la liste des candidats et le JOUEUR choisit qui lance (réglage `test.testeur`) avant le jet. */
describe('Test de scène — choix du lanceur dans le groupe', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingTest: null }); });

  const mk = (id: string, name: string, dex: number) => (blessuresSurLeProfil({
    id, name, label: name, kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: dex, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
  }) as unknown as Combatant);

  it('candidats = tout le groupe ; défaut = le meilleur ; réglage test.testeur re-cible le Test', () => {
    banc.setState({ party: [mk('h1', 'Alric', 55), mk('h2', 'Bri', 35)] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = banc.getState().pendingTest!;
    expect(candidatsDuTest(banc.getState()).map((c) => c.id)).toEqual(['h1', 'h2']); // tout le groupe vivant
    expect(fenetreDuTesteur(banc.getState())?.testeur.options.map((o) => o.valeur)).toEqual(['h1', 'h2']);
    expect(pt.actorId).toBe('h1'); // défaut = le meilleur (Dex 55)
    // SOUTIEN (LDB 12) : l'AUTRE membre assiste (+10, plafond Bonus de Carac 5) → 55 + 10.
    expect(pt.skillValue).toBe(65);
    // Le joueur DÉSIGNE Bri (Dex 35) → valeur + cible re-ciblées sans recalcul ; Alric, plus fort, ne la soutient pas.
    banc.getState().jetRegler('test', 'testeur', 'h2');
    const pt2 = banc.getState().pendingTest!;
    expect(pt2.actorId).toBe('h2');
    expect(pt2.skillValue).toBe(35); // LDB 12 l.189
    expect(pt2.target).toBe(35); // Intermédiaire (+0)
    // L'étape qui héberge le Test suit le même porteur, dans le même état.
    const pc = banc.getState().pendingCascade!;
    expect(pc.participants[pc.cursor].actorId).toBe('h2');
    expect(fenetreDuTesteur(banc.getState())?.testeur.choisie).toBe('h2');
  });

  it('la ligne du candidat désigné remplace TOUTE celle du porteur : rien du précédent ne survit', () => {
    const porteur = {
      id: 'etape', actorId: 'h1', base: 55, mods: [{ label: 'x', value: 10 }], target: 65, clamped: { brut: 105, borne: 95 }, drComptes: true,
      drDAvantage: 1, combat: true, sources: ['aide'], forcee: true, difficulty: 'difficile',
    };
    const candidat: CandidatDuTest = { id: 'h2', value: 35, base: 35, target: 35, difficulty: 'intermediaire' };
    expect(avecLaLigneDe(porteur, candidat)).toEqual({ id: 'etape', actorId: 'h1', base: 35, target: 35, difficulty: 'intermediaire' });
  });

  it('un héros hors des candidats ne se désigne pas : refus nommé, rien ne bouge', () => {
    banc.setState({ party: [mk('h1', 'Alric', 55), mk('h2', 'Bri', 35), { ...mk('h3', 'Cid', 70), dead: true }] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const journal = capterLeJournal(banc);
    banc.getState().jetRegler('test', 'testeur', 'h3');
    expect(banc.getState().pendingTest!.actorId).toBe('h1');
    expect(journal).toEqual([t('jet.refus.pasCandidat', { name: 'Cid' })]);
  });

  it('un seul héros vivant → pas de choix', () => {
    banc.setState({ party: [mk('h1', 'Solo', 40)] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(fenetreDuTesteur(banc.getState())).toBeNull();
    expect(banc.getState().pendingTest!.actorId).toBe('h1');
  });

  it('réglage test.testeur refusé APRÈS le jet (le lanceur est figé)', () => {
    banc.setState({ party: [mk('h1', 'Alric', 55), mk('h2', 'Bri', 35)] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    banc.getState().jetLancer('test');
    banc.getState().jetRegler('test', 'testeur', 'h2'); // après le jet → no-op
    expect(banc.getState().pendingTest!.actorId).toBe('h1');
    expect(fenetreDuTesteur(banc.getState())).toBeNull();
  });
});

/** Test de GROUPE hors scène (`openPartyTest`) : la même porte propose le meilleur, porte les candidats sur l'étape,
 *  et le réglage `cascade.testeur` les désigne. LDB 12 l.189 ; #6561 */
describe('Test de groupe — la porte unique désigne par les joueurs', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingTest: null, pendingCascade: null }); });

  const mk = (id: string, ag: number) => (blessuresSurLeProfil({
    id, name: id, kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: ag, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: 0, conditions: [], movement: 4, talents: [],
    skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 5 }], // LDB 12 l.195 : l'aidant a des Augmentations
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
  }) as unknown as Combatant);

  it('proposé = le plus fort ; désigné = un autre, soutenu par les moins forts que lui, sa ligne sur l’étape', () => {
    banc.setState({ party: [mk('h1', 55), mk('h2', 35), mk('h3', 30)] });
    openPartyTest(banc.getState, banc.setState, { skill: { id: 'athletisme' }, actionLabel: 'Franchir le mur', difficulty: 'intermediaire', stake: { key: { dataset: 'combat', kind: 'mutation' } } }, cleDeFixture('testDeGroupe'));
    const id = banc.getState().pendingCascade!.participants[0].id;
    const etape = () => banc.getState().pendingCascade!.participants[0];
    expect(etape().actorId).toBe('h1');
    expect(candidatsDuTest(banc.getState()).map((c) => [c.id, c.value])).toEqual([['h1', 80], ['h2', 50], ['h3', 35]]);
    expect(fenetreDuTesteur(banc.getState())?.testeur.geste).toEqual({ verbe: 'jetRegler', flux: 'cascade', reglage: 'testeur' });
    banc.getState().jetRegler('cascade', 'testeur', 'h2', id);
    expect(etape().actorId).toBe('h2');
    expect(etape().base).toBe(40);
    expect(etape().target).toBe(50); // 40 + 10, le Soutien de h3 seul : LDB 12 l.189-190
  });

  it('le dé tombé, le testeur ne se désigne plus', () => {
    banc.setState({ party: [mk('h1', 55), mk('h2', 35)] });
    openPartyTest(banc.getState, banc.setState, { skill: { id: 'athletisme' }, actionLabel: 'Franchir le mur', difficulty: 'intermediaire', stake: { key: { dataset: 'combat', kind: 'mutation' } } }, cleDeFixture('testDeGroupe'));
    const id = banc.getState().pendingCascade!.participants[0].id;
    banc.getState().jetLancer('cascade', id);
    expect(banc.getState().pendingCascade!.participants[0].result).not.toBeNull();
    expect(fenetreDuTesteur(banc.getState())).toBeNull();
    banc.getState().jetRegler('cascade', 'testeur', 'h2', id);
    expect(banc.getState().pendingCascade!.participants[0].actorId).toBe('h1');
  });
});

/** Test ÉTENDU de l'Effet `extendedTest` : la même porte propose le meneur, porte les candidats sur l'étape `jetEtendu`,
 *  et le réglage `testEtendu.testeur` les désigne avant le premier Round. LDB 12 l.170-200 ; #6561 */
describe('Test étendu — la porte unique désigne le meneur', () => {
  beforeEach(() => { banc.setState({ battle: null, flags: {}, pendingExtendedTest: null, pendingCascade: null, suspendedCascades: [] } as never); });

  const mk = (id: string, ag: number) => (blessuresSurLeProfil({
    id, name: id, label: id, kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: ag, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(10), advantage: 0, conditions: [], movement: 4, talents: [],
    skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 5 }], // LDB 12 l.195
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
  }) as unknown as Combatant);
  const grimper = () => runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'extendedTest', skill: { id: 'athletisme' }, difficulty: 'intermediaire', label: 'Gravir la falaise', drCible: 3, flag: 'gravie' } });

  it('proposé = le plus fort ; désigné = un autre, soutenu par les moins forts que lui, son Round re-ciblé', () => {
    banc.setState({ party: [mk('h1', 55), mk('h2', 35), mk('h3', 30)] });
    grimper();
    expect(banc.getState().pendingExtendedTest).toMatchObject({ actorId: 'h1', target: 80 });
    expect(candidatsDuTest(banc.getState()).map((c) => [c.id, c.value])).toEqual([['h1', 80], ['h2', 50], ['h3', 35]]);
    expect(fenetreDuTesteur(banc.getState())?.testeur.geste).toEqual({ verbe: 'jetRegler', flux: 'testEtendu', reglage: 'testeur' });
    banc.getState().jetRegler('testEtendu', 'testeur', 'h2');
    const p = banc.getState().pendingExtendedTest!;
    expect(p).toMatchObject({ actorId: 'h2', target: 50, support: { count: 1, ids: ['h3'] } }); // LDB 12 l.189-190
    expect(p.rounds).toHaveLength(1);
    expect(banc.getState().pendingCascade!.participants.find((e) => e.jet === 'testEtendu')?.actorId).toBe('h2');
  });

  it('le premier Round jeté, le meneur ne se désigne plus', () => {
    banc.setState({ party: [mk('h1', 55), mk('h2', 35)] });
    grimper();
    const p = banc.getState().pendingExtendedTest!;
    banc.getState().jetLancer('testEtendu', p.rounds[0].id);
    expect(fenetreDuTesteur(banc.getState())).toBeNull();
    banc.getState().jetRegler('testEtendu', 'testeur', 'h2');
    expect(banc.getState().pendingExtendedTest!.actorId).toBe('h1');
  });
});
