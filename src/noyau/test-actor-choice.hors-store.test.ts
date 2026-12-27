import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { candidatsDuTest as candidatsDeLEtape, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { fenetreDesParticipants } from './cascade';
import {
  candidatsDuTest,
  composerLeJet,
  openPartyTest,
  avecLaLigneDe,
} from './rollSeam';
import type { JetDuGroupe } from './pendings/test';
import { cleDeFixture } from './noyau.testkit';
import { openSkillTest } from './effets/testDuFlux';
import { runFlow } from './effets/effets';
import { condCtx } from './bourseFlow';
import { testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { refDeRegle } from '../engine/reglesChiffrees';
import { memeSource } from '../engine/suspension';
import type { ModLine } from '../engine/combat';
import type { Combatant, LigneDeSource } from '../engine/types';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { capterLeJournal } from '../hote/journal.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Un héros d'Agilité `ag` et de Dextérité `dex`, ses Compétences `skills`. */
const mk = (id: string, { ag = 30, dex = 30, skills = [] }: { ag?: number; dex?: number; skills?: Combatant['skills'] } = {}) => (blessuresSurLeProfil({
  id, name: id, label: id, kind: 'heros',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: ag, dexterite: dex, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4, skills, talents: [], weapons: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
}) as unknown as Combatant);
/** Un grimpeur d'Agilité `ag`, 5 Augmentations d'Athlétisme (LDB 12 l.195). */
const grimpeur = (id: string, ag: number, advances = 5) => mk(id, { ag, skills: [{ id: 'athletisme', characteristic: 'agilite', advances }] });

const selection = () => fenetreDesParticipants(banc.getState())?.participants;
const options = () => selection()?.options.map((o) => [o.libelle, o.valeur, o.refus]);
const soutienDeLaLigne = (mods: readonly ModLine[] | undefined) => mods?.find((m) => memeSource(m.ref, refDeRegle('soutien')))?.by;

/** Test de SCÈNE : les joueurs retiennent les participants (réglage `test.participants`) ; le plus fort d'entre eux jette,
 *  les autres le soutiennent. LDB 12 l.187-200 ; #6561 */
describe('Test de scène — les participants que les joueurs retiennent', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingCascade: null }); });
  const dexterite = () => runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, EMPTY_FLOW, EMPTY_FLOW));

  it('défaut : le plus fort jette, soutenu par l’autre ; chaque option pose l’équipe sans le membre retenu', () => {
    banc.setState({ party: [mk('h1', { dex: 55 }), mk('h2', { dex: 35 })] });
    dexterite();
    expect(testOuvert(banc.getState())).toMatchObject({ actorId: 'h1', skillValue: 65, support: { count: 1, bonus: 10, ids: ['h2'] } });
    expect(selection()?.choisies).toEqual(['h1', 'h2']);
    expect(options()).toEqual([['h1', ['h2'], null], ['h2', ['h1'], null]]);
  });

  it('retirer le plus fort fait jeter le suivant, sur l’étape comme sur le Test', () => {
    banc.setState({ party: [mk('h1', { dex: 55 }), mk('h2', { dex: 35 })] });
    dexterite();
    banc.getState().jetRegler('cascade', 'participants', ['h2'], idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())).toMatchObject({ actorId: 'h2', skillValue: 35, target: 35 });
    expect(testOuvert(banc.getState())!.support).toBeUndefined();
    const pc = banc.getState().pendingCascade!;
    expect(pc.participants[pc.cursor].actorId).toBe('h2');
    expect(selection()?.choisies).toEqual(['h2']);
    expect(options()).toEqual([['h1', ['h2', 'h1'], null], ['h2', [], { motif: 'sansParticipant' }]]);
  });

  it('la ligne du jet composé remplace TOUTE celle du porteur : rien du précédent ne survit', () => {
    const porteur = {
      id: 'etape', actorId: 'h1', base: 55, mods: [{ label: 'x', value: 10 }], target: 65, clamped: { brut: 105, borne: 95 }, drComptes: true,
      drDAvantage: 1, deNaturel: 71, soldeDAvantage: 1, combat: true, sources: [{ label: 'Aide', famille: 'jet', sens: 'avantage', cause: 'regles/soutien/aide' } satisfies LigneDeSource], forcee: true, difficulty: 'difficile',
    };
    const jet: JetDuGroupe = { id: 'h2', value: 35, base: 35, target: 35, difficulty: 'intermediaire' };
    expect(avecLaLigneDe(porteur, jet)).toEqual({ id: 'etape', actorId: 'h1', base: 35, target: 35, difficulty: 'intermediaire' });
  });

  it('une équipe sans jeteur se refuse, nommée, et rien ne bouge', () => {
    banc.setState({ party: [mk('h1', { dex: 55 }), mk('h2', { dex: 35 }), { ...mk('h3', { dex: 70 }), dead: true }] });
    dexterite();
    const journal = capterLeJournal(banc);
    banc.getState().jetRegler('cascade', 'participants', ['h3'], idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())!.actorId).toBe('h1');
    expect([journal, banc.getState().refus?.raison]).toEqual([[], { motif: 'sansJeteur' }]);
  });

  it('un seul héros, sans aidant : rien à régler', () => {
    banc.setState({ party: [mk('h1', { dex: 40 })] });
    dexterite();
    expect(selection()).toBeUndefined();
    expect(testOuvert(banc.getState())!.actorId).toBe('h1');
  });

  it('le dé tombé, les participants ne se règlent plus', () => {
    banc.setState({ party: [mk('h1', { dex: 55 }), mk('h2', { dex: 35 })] });
    dexterite();
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    banc.getState().jetRegler('cascade', 'participants', ['h2'], idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())!.actorId).toBe('h1');
    expect(selection()).toBeUndefined();
  });

  it('un Test sans Soutien : l’option d’un autre membre le fait jeter seul (LDB 12 l.197)', () => {
    banc.setState({ party: [mk('h1', { dex: 55 }), mk('h2', { dex: 35 })] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0, noSupport: true }, EMPTY_FLOW, EMPTY_FLOW));
    expect(selection()?.choisies).toEqual(['h1']);
    expect(options()).toEqual([['h1', [], { motif: 'sansParticipant' }], ['h2', ['h2'], null]]);
    banc.getState().jetRegler('cascade', 'participants', ['h2'], idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())).toMatchObject({ actorId: 'h2', skillValue: 35 });
  });

  it('un seul candidat imposé, soutenu par un aidant : la sélection s’offre, et retirer l’aidant le fait jeter seul', () => {
    banc.setState({ party: [mk('h1', { dex: 35 }), mk('h2', { dex: 30 })] });
    openSkillTest(banc.getState, banc.setState, { characteristic: 'dexterite' } as never, condCtx(banc.getState), EMPTY_FLOW, EMPTY_FLOW, { actorId: 'h1' });
    expect(candidatsDeLEtape(banc.getState()).map((c) => c.id)).toEqual(['h1']);
    expect(selection()?.choisies).toEqual(['h1', 'h2']);
    banc.getState().jetRegler('cascade', 'participants', ['h1'], idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())).toMatchObject({ actorId: 'h1', skillValue: 35 });
  });

  it('une feuille `participants` touche chaque participant, jeteur et aidant (LDB 12 l.189, l.199)', () => {
    const party = [mk('h1', { dex: 55 }), mk('h2', { dex: 35 }), mk('h3', { dex: 20 })];
    banc.setState({ party });
    const blesse: FlowDeScene = { kind: 'effet', effet: { type: 'ops', on: 'participants', ops: [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }] } };
    const avant = party.map((h) => h.wounds.current);
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', requireSL: 0 }, blesse, blesse));
    banc.getState().jetRegler('cascade', 'participants', ['h1', 'h3'], idDuTest(banc.getState()));
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    banc.getState().jetValider('cascade');
    banc.reprendreTout();
    expect(banc.getState().party.map((h, i) => avant[i] - h.wounds.current)).toEqual([1, 0, 1]);
  });
});

/** Test de GROUPE hors scène (`openPartyTest`) : la même porte, le réglage `cascade.participants`. LDB 12 l.187-200 ; #6561 */
describe('Test de groupe — la porte compose le jet des participants', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingCascade: null }); });
  const franchir = () => openPartyTest(banc.getState, banc.setState, { skill: { id: 'athletisme' }, actionLabel: 'Franchir le mur', difficulty: 'intermediaire', stake: { key: { dataset: 'combat', kind: 'mutation' } } }, cleDeFixture('testDeGroupe'));
  const etape = () => banc.getState().pendingCascade!.participants[0];

  it('défaut : le plus fort, soutenu par les moins forts ; retirer un aidant réécrit le Soutien et ses noms', () => {
    banc.setState({ party: [grimpeur('h1', 55), grimpeur('h2', 35), grimpeur('h3', 30)] });
    franchir();
    expect(etape()).toMatchObject({ actorId: 'h1', target: 80, support: { count: 2, bonus: 20, ids: ['h2', 'h3'] } });
    expect(selection()?.geste).toEqual({ verbe: 'jetRegler', flux: 'cascade', reglage: 'participants' });
    banc.getState().jetRegler('cascade', 'participants', ['h1', 'h3'], etape().id);
    expect(etape()).toMatchObject({ actorId: 'h1', target: 70, support: { count: 1, bonus: 10, ids: ['h3'] } });
    expect(soutienDeLaLigne(etape().mods)).toEqual([{ id: 'h3' }]);
  });

  it('retirer le plus fort : le suivant jette, soutenu par les moins forts que lui (LDB 12 l.189)', () => {
    banc.setState({ party: [grimpeur('h1', 55), grimpeur('h2', 35), grimpeur('h3', 30)] });
    franchir();
    banc.getState().jetRegler('cascade', 'participants', ['h2', 'h3'], etape().id);
    expect(etape()).toMatchObject({ actorId: 'h2', base: 40, target: 50, support: { ids: ['h3'] } });
  });

  it('un aidant sans Augmentation ne soutient pas (LDB 12 l.195) : refus nommé', () => {
    banc.setState({ party: [grimpeur('h1', 55), mk('h2', { ag: 35 })] });
    franchir();
    const journal = capterLeJournal(banc);
    banc.getState().jetRegler('cascade', 'participants', ['h1', 'h2'], etape().id);
    expect([journal, banc.getState().refus?.raison]).toEqual([[], { motif: 'pasAidant', qui: 'h2', jeteur: 'h1' }]);
    expect(etape().support).toBeUndefined();
  });

  it('le plafond du Bonus d’Agilité du jeteur (LDB 12 l.198) : un aidant de trop se refuse, l’option le fait jeter seul', () => {
    banc.setState({ party: [grimpeur('h1', 19, 41), grimpeur('h2', 30), grimpeur('h3', 30)] });
    franchir();
    expect(etape()).toMatchObject({ actorId: 'h1', support: { count: 1, ids: ['h2'] } });
    expect(options()).toEqual([['h1', ['h2'], null], ['h2', ['h1'], null], ['h3', ['h3'], null]]);
    const journal = capterLeJournal(banc);
    banc.getState().jetRegler('cascade', 'participants', ['h1', 'h2', 'h3'], etape().id);
    expect([journal, banc.getState().refus?.raison]).toEqual([[], { motif: 'tropDAidants', jeteur: 'h1', n: 1 }]);
  });

  it('le dé tombé, les participants ne se règlent plus', () => {
    banc.setState({ party: [grimpeur('h1', 55), grimpeur('h2', 35)] });
    franchir();
    banc.getState().jetLancer('cascade', etape().id);
    expect(etape().result).not.toBeNull();
    expect(selection()).toBeUndefined();
    banc.getState().jetRegler('cascade', 'participants', ['h2'], etape().id);
    expect(etape().actorId).toBe('h1');
  });

  it('le même Test de groupe rouvert pendant que le premier attend : deux étapes de la séquence, deux ids (#1298)', () => {
    banc.setState({ party: [grimpeur('h1', 55), grimpeur('h2', 35)] });
    franchir();
    franchir();
    const etapes = banc.getState().pendingCascade!.participants;
    expect(etapes.map((e) => e.kind)).toEqual([cleDeFixture('testDeGroupe'), cleDeFixture('testDeGroupe')]);
    expect(new Set(etapes.map((e) => e.id)).size).toBe(2);
  });
});

/** La composition sous un jeteur imposé, qui n'a pas à être le plus fort : un aidant plus fort que lui ne le soutient pas.
 *  LDB 12 l.189 ; LDB 16 l.74 */
describe('composerLeJet — un jeteur imposé', () => {
  it('l’aidant plus fort que l’imposé se refuse ; le défaut ne le retient pas', () => {
    const [faible, fort] = [grimpeur('faible', 30), grimpeur('fort', 55)];
    const g = candidatsDuTest({ membres: [faible, fort], impose: faible }, { skill: { id: 'athletisme' } }, { difficulty: 'intermediaire' })!;
    expect(g.propose.support).toBeUndefined();
    const porteur = (id: string) => [faible, fort].find((c) => c.id === id);
    expect(composerLeJet(g.candidats, ['faible', 'fort'], porteur)).toEqual({ refus: { motif: 'aidantPlusFort', qui: 'fort', jeteur: 'faible' } });
  });
});

/** Au `5e`, l'aide est un Avantage, et au Test étendu chaque aidant retenu jette. CRB 024 l.144-146 ; CRB 076 l.115 */
describe('composerLeJet — au cœur 5e', () => {
  const CAT_5E = catalogueDuJeu5e();
  const force = (id: string, f: number) => ({ ...mk(id), characteristics: { ...mk(id).characteristics, force: f } }) as Combatant;
  const groupe = [force('a', 55), force('b', 40), force('c', 35)];
  const porteur = (id: string) => groupe.find((c) => c.id === id);

  it('l’aide des participants retenus est un Avantage, nommé sur eux', () => {
    const g = candidatsDuTest({ membres: groupe }, { characteristic: 'force' }, { difficulty: 'intermediaire' }, CAT_5E)!;
    const aide = [{ sens: 'avantage', cause: 'regles/soutien/aide' }];
    expect(g.propose).toMatchObject({ id: 'a', sources: aide, support: { count: 2, ids: ['b', 'c'], avantage: aide } });
    expect(composerLeJet(g.candidats, ['a', 'c'], porteur)).toMatchObject({ id: 'a', sources: aide, support: { count: 1, bonus: 0, ids: ['c'], avantage: aide } });
    const seul = composerLeJet(g.candidats, ['a'], porteur);
    expect(seul).toMatchObject({ id: 'a', value: 55 });
    expect('sources' in seul ? seul.sources : undefined).toBeUndefined();
  });

  it('au Test étendu, seuls les aidants retenus jettent avec le meneur', () => {
    const g = candidatsDuTest({ membres: groupe, etendu: true }, { characteristic: 'force' }, { difficulty: 'intermediaire' }, CAT_5E)!;
    expect(g.propose.aidants?.map((a) => a.id)).toEqual(['b', 'c']);
    const jet = composerLeJet(g.candidats, ['a', 'c'], porteur);
    expect('aidants' in jet && jet.aidants?.map((a) => a.id)).toEqual(['c']);
    expect('support' in jet && jet.support).toBeFalsy();
  });

  // DSLF 093 l.15
  it('au Test étendu, les modificateurs du Test pèsent sur le jet de chaque aidant comme sur celui du meneur', () => {
    const surLeDR = [{ label: 'x' as never, dr: -1, famille: 'circonstance' as const }];
    const g = candidatsDuTest({ membres: groupe, etendu: true }, { characteristic: 'force' }, { difficulty: 'intermediaire', surLeDR: () => surLeDR }, CAT_5E)!;
    expect([g.propose, ...g.propose.aidants ?? []].map((l) => l.drComptes)).toEqual([-1, -1, -1]);
  });

  it('les lignes de DR d’une voie se prennent selon qui jette, meneur ou aidant (MyEdO/game#7489)', () => {
    const DR = { a: 1, b: 2, c: 3 };
    const surLeDR = (c: { id: string }) => [{ label: 'x' as never, dr: DR[c.id as keyof typeof DR], famille: 'circonstance' as const }];
    const g = candidatsDuTest({ membres: groupe, etendu: true }, [{ test: { characteristic: 'force' }, surLeDR }], { difficulty: 'intermediaire' }, CAT_5E)!;
    expect([g.propose, ...g.propose.aidants ?? []].map((l) => l.drComptes)).toEqual([1, 2, 3]);
  });
});

/** Test ÉTENDU de l'Effet `extendedTest` : le réglage `testEtendu.participants` avant le premier Round. LDB 12 l.170-200 ; #6561 */
describe('Test étendu — les participants du meneur', () => {
  beforeEach(() => { banc.setState({ battle: null, flags: {}, pendingExtendedTest: null, pendingCascade: null, suspendedCascades: [] } as never); });
  const gravir = () => runFlow(banc.getState, banc.setState, { kind: 'effet', effet: { type: 'extendedTest', skill: { id: 'athletisme' }, difficulty: 'intermediaire', label: 'Gravir la falaise', drCible: 3, flag: 'gravie' } });

  it('retirer le plus fort : le suivant mène, soutenu par les moins forts, son Round re-ciblé', () => {
    banc.setState({ party: [grimpeur('h1', 55), grimpeur('h2', 35), grimpeur('h3', 30)] });
    gravir();
    expect(banc.getState().pendingExtendedTest).toMatchObject({ actorId: 'h1', target: 80 });
    expect(selection()?.geste).toEqual({ verbe: 'jetRegler', flux: 'testEtendu', reglage: 'participants' });
    banc.getState().jetRegler('testEtendu', 'participants', ['h2', 'h3']);
    const p = banc.getState().pendingExtendedTest!;
    expect(p).toMatchObject({ actorId: 'h2', target: 50, support: { count: 1, ids: ['h3'] } });
    expect(p.rounds).toHaveLength(1);
    expect(banc.getState().pendingCascade!.participants.find((e) => e.jet === 'testEtendu')?.actorId).toBe('h2');
  });

  it('le premier Round jeté, les participants ne se règlent plus', () => {
    banc.setState({ party: [grimpeur('h1', 55), grimpeur('h2', 35)] });
    gravir();
    const p = banc.getState().pendingExtendedTest!;
    banc.getState().jetLancer('testEtendu', p.rounds[0].id);
    expect(selection()).toBeUndefined();
    banc.getState().jetRegler('testEtendu', 'participants', ['h2']);
    expect(banc.getState().pendingExtendedTest!.actorId).toBe('h1');
  });
});
