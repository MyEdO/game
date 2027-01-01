/**
 * Inversion de Test (LDB 12 l.42) sur les flux du lot I2 : chaque source ne s'offre que sur les Tests que
 * son passage vise. Studieux LDB 11 l.55, Lecture rapide LDB 10 l.633, Sociable LDB 11 l.25, Entraînement
 * au Combat LDB 23 l.207, À sang-froid LDB 85 l.13, Mécénat ACE 93 l.60-62.
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { cascadeDeTest } from './cascade.testkit';
import { cleDeFixture } from './noyau.testkit';
import { FLOWS } from './rollFlowSpecs';
import { initialNet } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { openSkillTest } from './effets/testDuFlux';
import { condCtx } from './bourseFlow';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { activityById } from '../engine/activities';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { EMPTY_FLOW, walkFlow } from '../engine/flowCore';
import { issueDeMarge } from '../engine/issueDeTest';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { Combatant, ContexteDeTest } from '../engine/types';
import type { BatchParticipant } from './pendings/cascade';
import type { JetDuGroupe } from './pendings/test';
import type { PendingCascade } from './pendings/cascade';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { cascadeDuTest, idDuTest, testOuvert } from './testDeScene.testkit';
import { jetSeul, poserAuRound, testEtendu } from './testEtendu.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { evalCondition } from '../engine/conditionsDuFlux';

const CHARS = { force: 40, dexterite: 40, agilite: 40, endurance: 40, 'force-mentale': 55, 'capacite-de-combat': 45, 'capacite-de-tir': 45, initiative: 40, intelligence: 40, sociabilite: 40 };
const heros = (id: string, over: Partial<Combatant> = {}): Combatant => blessuresSurLeProfil({
  id, name: id, label: id, camp: 'groupe', characteristics: { ...CHARS }, wounds: blessuresDeBase(10), advantage: elanFixe(0),
  conditions: [], traumas: [], resilience: 0, fortune: 0, weapons: [unarmedWeapon()], items: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], movement: 4,
  bodyShape: 'humanoide', pos: { x: 0, y: 0 }, ...over,
}) as unknown as Combatant;
const talent = (id: string) => ({ talents: [{ talentId: id, times: 1 }] } as Partial<Combatant>);
const jeton = (c: Combatant, op: Omit<Extract<GameOp, { op: 'grantReverseToken' }>, 'op'>): Combatant => {
  applyOps(c, [{ op: 'grantReverseToken', ...op }], { auteurId: null, idNeuf: idsDeTest, label: 'Source' });
  return c;
};
const jetons = (c: Combatant) => (c.activeEffects ?? []).filter((e) => e.reverseToken);
const lu = (banc: Banc, id: string) => (banc.getState().battle?.combatants ?? banc.getState().party).find((c) => c.id === id)!;

/** Dé 64 contre 55 : échec DR −1 ; inversé 46 : réussite DR +1. */
const RATE = { target: 55, roll: 64, sl: drFixe(-1), success: verdictFixe(false) };
const INVERSE = { roll: 46, sl: drFixe(1), success: verdictFixe(true) };

describe('Test étendu : le Round s’inverse sur la Compétence du Test', () => {
  /** Le Test étendu de `h` sur `teste`, son Round raté. */
  const rater = (banc: Banc, h: string, teste: JetDuGroupe['teste']): void => {
    banc.getState().ouvrirLeTestEtendu({ jet: jetSeul(h, 55, teste), label: 'Recherche', drCible: 5 });
    poserAuRound(banc, { result: { ...RATE } });
  };

  it('Studieux sur une Recherche étendue : offert 46 réussite DR +1, le clic écrit le Round', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ battle: null, party: [heros('H', talent('studieux'))] });
    rater(banc, 'H', { skill: { id: 'recherche' } });
    expect(FLOWS.cascadeEnBande.reversePreview(banc.getState, 'H')).toEqual(INVERSE);
    banc.getState().jetInverser('cascadeEnBande', 'H');
    expect(testEtendu(banc.getState())!.rangees[0].result).toEqual({ ...INVERSE, target: 55 });
  });

  it('Studieux sur un Test étendu de Force : non offert', () => {
    const banc = ouvrirLeBanc();
    banc.setState({ battle: null, party: [heros('H', talent('studieux'))] });
    rater(banc, 'H', { characteristic: 'force' });
    expect(FLOWS.cascadeEnBande.reverseAvailable(banc.getState, 'H')).toBe(false);
  });

  it('coop : seul le siège de l’acteur du Test inverse son Round', () => {
    const banc = ouvrirLeBanc();
    banc.setState({
      battle: { combatants: [jeton(heros('h2'), {}), heros('h3')], order: ['h2', 'h3'], turn: 0, round: 1, log: [], over: null } as never,
      mode: 'battle', party: [],
      net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { h2: 1, h3: 2 }, slots: [1, 2, 0, 0], seatNames: { 0: 'Hôte', 1: 'A', 2: 'B' } },
    });
    rater(banc, 'h2', { skill: { id: 'crochetage' } });
    expect(appliquerLIntentionDUnSiege(banc.getState, 2, 'jetInverser', ['cascadeEnBande', 'h2'])).toBe('refusee');
    expect(appliquerLIntentionDUnSiege(banc.getState, 0, 'jetInverser', ['cascadeEnBande', 'h2'])).toBe('refusee');
    expect(testEtendu(banc.getState())!.rangees[0].result!.roll).toBe(64);
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'jetInverser', ['cascadeEnBande', 'h2'])).toBe('appliquee');
    expect(testEtendu(banc.getState())!.rangees[0].result).toEqual({ ...INVERSE, target: 55 });
  });
});

describe('Activité d’interlude : Talents, jamais un jeton d’aventure', () => {
  const activite = (banc: Banc, h: Combatant, skillId: 'recherche' | 'ragot' | 'corps-a-corps') => banc.setState({
    battle: null, party: [h], interlude: { semaines: 1, phase: 'activities', perHero: {} },
    pendingCascade: cascadeDeTest([{ id: 'a', kind: cleDeFixture('test'), actorId: 'H', rollLabel: 'A', base: 55, target: 55, difficulty: 'intermediaire', teste: { skill: { id: skillId } }, result: { ...RATE } }]),
  });

  it('Studieux sur la Recherche d’une Activité d’interlude : offert 46', () => {
    const banc = ouvrirLeBanc();
    activite(banc, heros('H', talent('studieux')), 'recherche');
    expect(FLOWS.cascade.reversePreview(banc.getState, 'a')).toEqual(INVERSE);
    banc.getState().jetInverser('cascade', 'a');
    expect(banc.getState().pendingCascade!.participants[0].result).toMatchObject({ roll: 46, sl: 1, success: true });
  });

  it('Sociable sur le Ragot d’une Activité : offert ; sur la Recherche : non', () => {
    const banc = ouvrirLeBanc();
    activite(banc, heros('H', talent('sociable')), 'ragot');
    expect(FLOWS.cascade.reverseAvailable(banc.getState, 'a')).toBe(true);
    activite(banc, heros('H', talent('sociable')), 'recherche');
    expect(FLOWS.cascade.reverseAvailable(banc.getState, 'a')).toBe(false);
  });

  it('jeton d’Entraînement (Corps à corps) : non offert entre deux aventures', () => {
    const banc = ouvrirLeBanc();
    const h = jeton(heros('H'), { skill: { id: 'corps-a-corps' } });
    activite(banc, h, 'corps-a-corps');
    expect(FLOWS.cascade.reverseAvailable(banc.getState, 'a')).toBe(false);
  });
});

describe('À sang-froid sur une rangée de Psychologie PILOTÉE (LDB 85 l.13)', () => {
  const RANGEE: BatchParticipant = { id: 'H', interactive: true, base: 55, target: 55, difficulty: 'intermediaire', teste: { skill: { id: 'calme' } }, result: { roll: 64, target: 55, sl: drFixe(-1), success: verdictFixe(false) } };
  const bande = (banc: Banc, h: Combatant) => banc.setState({
    battle: { combatants: [h], log: [] } as never,
    pendingCascade: cascadeDeTest([{ id: 'b1', kind: cleDeFixture('psychologieDeCombat'), contexte: 'psych', aggregate: 'none', participants: [{ ...RANGEE }] }]),
  });

  it('porteur du Trait : offert 46 réussite DR +1, le clic l’écrit', () => {
    const banc = ouvrirLeBanc();
    bande(banc, heros('H', { traits: [{ id: 'a-sang-froid' }] } as Partial<Combatant>));
    expect(FLOWS.cascadeEnBande.reversePreview(banc.getState, 'H')).toEqual(INVERSE);
    banc.getState().jetInverser('cascadeEnBande', 'H');
    expect(banc.getState().pendingCascade!.participants[0].participants![0].result).toEqual({ roll: 46, target: 55, sl: 1, success: true });
  });

  it('sans le Trait : non offert', () => {
    const banc = ouvrirLeBanc();
    bande(banc, heros('H'));
    expect(FLOWS.cascadeEnBande.reverseAvailable(banc.getState, 'H')).toBe(false);
  });
});

describe('Mécénat (ACE 93 l.60-62) : jeton de Sociabilité face à l’amateur que la fiche déclare', () => {
  const testSocial = (skillId: string, contexte?: ContexteDeTest): PendingCascade => cascadeDuTest({
    actorId: 'H', sujet: { skill: { id: skillId } }, skillValue: 55, difficulty: 'intermediaire',
    roll: 64, success: verdictFixe(false), sl: drFixe(-1),
    ...(contexte ? { contexte } : {}),
  });
  /** Les ops que pose le Mécénat réussi à `sl` DR. */
  const gain = (sl: number): GameOp[] => {
    const flow = activityById('mecenat')!.flow!;
    if (flow.kind !== 'test') throw new Error('Mécénat : son Flow s’ouvre par son Test');
    let branche = flow.reussite;
    while (branche.kind === 'si') branche = evalCondition(branche.condition, { flags: {}, gameTime: 0, issue: issueDeMarge(drFixe(sl)) }) ? branche.alors : branche.sinon ?? EMPTY_FLOW;
    const ops: GameOp[] = [];
    walkFlow(branche, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops') ops.push(...n.effet.ops); });
    return ops;
  };

  it('+6 DR : jeton de Sociabilité face à un amateur de théâtre, jamais consommé', () => {
    const banc = ouvrirLeBanc();
    const h = heros('H');
    applyOps(h, gain(6), { auteurId: null, idNeuf: idsDeTest, label: 'Mécénat' });
    expect(jetons(h).map((e) => e.reverseToken)).toEqual([{ characteristic: 'sociabilite', contexte: 'amateurDeTheatre', illimite: true }]);
    banc.setState({ battle: null, party: [h], pendingCascade: testSocial('charme', 'amateurDeTheatre') });
    expect(FLOWS.cascade.reversePreview(banc.getState, 'test')).toEqual(INVERSE);
    banc.getState().jetInverser('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())).toMatchObject(INVERSE);
    expect(jetons(lu(banc, 'H'))).toHaveLength(1);
  });

  it('+6 DR : non offert face à un simple amateur d’art, ni sans contrepartie', () => {
    const banc = ouvrirLeBanc();
    const h = heros('H');
    applyOps(h, gain(6), { auteurId: null, idNeuf: idsDeTest, label: 'Mécénat' });
    banc.setState({ battle: null, party: [h], pendingCascade: testSocial('charme', 'amateurDArt') });
    expect(FLOWS.cascade.reverseAvailable(banc.getState, 'test')).toBe(false);
    banc.setState({ pendingCascade: testSocial('charme') });
    expect(FLOWS.cascade.reverseAvailable(banc.getState, 'test')).toBe(false);
  });

  it('+3 à +5 DR : jeton d’amateur d’art, offert face à un amateur de théâtre, consommé', () => {
    const banc = ouvrirLeBanc();
    const h = heros('H');
    applyOps(h, gain(3), { auteurId: null, idNeuf: idsDeTest, label: 'Mécénat' });
    banc.setState({ battle: null, party: [h], pendingCascade: testSocial('charme', 'amateurDeTheatre') });
    expect(FLOWS.cascade.reversePreview(banc.getState, 'test')).toEqual(INVERSE);
    banc.getState().jetInverser('cascade', idDuTest(banc.getState()));
    expect(jetons(lu(banc, 'H'))).toEqual([]);
  });

  it('un Test de Perception face à l’amateur : non offert (pas un Test de Sociabilité)', () => {
    const banc = ouvrirLeBanc();
    const h = heros('H');
    applyOps(h, gain(3), { auteurId: null, idNeuf: idsDeTest, label: 'Mécénat' });
    banc.setState({ battle: null, party: [h], pendingCascade: testSocial('perception', 'amateurDArt') });
    expect(FLOWS.cascade.reverseAvailable(banc.getState, 'test')).toBe(false);
  });

  it('le Test ouvert dans un dialogue lit la contrepartie sur la fiche de l’interlocuteur', () => {
    const banc = ouvrirLeBanc();
    banc.setState({
      battle: null, party: [heros('H')],
      scene: { ...emptyScene('s'), entities: [{ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 1, y: 1 }, amateur: 'amateurDeTheatre' }] } as never,
      dialogue: { dialogue: { id: 'd', start: { id: 'n' }, nodes: [] } as never, nodeId: 'n', speakerId: 'pnj', session: 1 },
    });
    openSkillTest(banc.getState, banc.setState, { skill: { id: 'charme' } } as never, condCtx(banc.getState), EMPTY_FLOW, EMPTY_FLOW, { actorId: 'H' });
    expect(testOuvert(banc.getState())?.contexte).toBe('amateurDeTheatre');
  });
});
