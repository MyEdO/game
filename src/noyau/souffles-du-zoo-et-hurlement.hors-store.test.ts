/**
 * Les règles propres de deux Types de Souffle et du Hurlement qu'un Test réussi surmonte, jouées par le noyau : manœuvre,
 * défense, Test du déclenché, effet durable, tours. Les entrées sont des fixtures à la forme de leur donnée.
 * Middenheim 38 l.22 ; ZI 11 l.25 ; ZI 43 l.61 ; LDB 21 l.54-56 ; CRB 041 l.23, l.43-45 ; CRB 115 l.118 ; #3263, #6289
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { resolveManeuver } from './combatManeuvers';
import { PASSE } from './laissezPasser.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { effetDurableSchema } from '../data/schemas/grammaire/valeurs/enums';
import { attaqueDeCle } from '../engine/creatureAttacks';
import { projeterLesEtats } from '../engine/conditions';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { cibleDuTest, evaluateTest, type TestResult } from '../engine/tests';
import { drFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';

const ops = (...liste: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: liste } });
const rien = { kind: 'sequence', etapes: [] };
const zoo = { book: 'zoo-imperial', page: 23 };

/** Middenheim 38 l.22 */
const CRI = {
  id: 'cri-de-test', type: 'maneuvers', label: 'Cri', kind: 'hurlement', activation: 'free', coutEnAvantage: 1, ciblage: 'adversairesAutour', range: { charOf: 'initiative' },
  cibleVivante: true, defense: 'resist', source: { book: 'middenheim', page: 115 }, rendu: { id: 'hurlement' },
  effects: [{ trigger: 'onHit', on: 'victime', flow: {
    kind: 'si', condition: { kind: 'not', of: { kind: 'effetDurable', id: 'hurlement-de-la-bete-surmonte' } },
    alors: { kind: 'sequence', etapes: [
      ops({ op: 'condition', id: { id: 'assourdi' }, value: 3 }),
      { kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'complexe' },
        reussite: ops({ op: 'effetDurable', effet: 'hurlement-de-la-bete-surmonte', finDeRencontre: true }),
        echec: ops({ op: 'condition', id: { id: 'brise' }, value: 3 }) },
    ] },
  } }],
};
/** CRB 115 l.118 */
const CRI_MAGIQUE = {
  ...CRI, id: 'cri-magique-de-test', effects: [{ trigger: 'onHit', on: 'victime', flow: ops({ op: 'condition', id: { id: 'assourdi' }, value: 3 }) }],
  variants: [{ when: { coeur: '5e' }, magic: true }],
};
/** Le Souffle, sans minimum de Blessures : une touche peut n'en infliger aucune. LDB 85 l.318-320 */
const SOUFFLE = {
  id: 'souffle', type: 'maneuvers', label: 'Souffle', kind: 'souffle', activation: 'free', coutEnAvantage: 0, stat: 'capacite-de-tir', defense: 'esquive', ciblage: 'zone',
  range: { plus: 20 }, blast: { plus: 1 }, magic: true, source: { book: 'livre-de-base', page: 341 }, rendu: { id: 'souffle' },
  effects: [{ trigger: 'onHit', on: 'victime', flow: ops({ op: 'wounds', amount: { indiceOf: true }, ignoreTB: false, ignoreAP: false }) }],
};
/** ZI 11 l.25 */
const BAVE = {
  id: 'bave-de-test', type: 'breath-types', label: 'Bave', source: zoo, bypass: 'all', rendu: { id: 'souffle-gluant' },
  effects: ops({ op: 'effetsDeclenches', effet: 'bave-gluante', durationRounds: { bonusOf: 'endurance' }, effects: [{ trigger: 'onTurnStart', on: 'soi', flow: {
    kind: 'test', test: { characteristic: 'agilite', difficulty: 'accessible' }, reussite: rien, echec: ops({ op: 'condition', id: { id: 'a-terre' } }),
  } }] }),
};
/** ZI 43 l.61 ; LDB 21 l.54-56 ; CRB 041 l.43-45 */
const cauchemars = (parDR: object) => ({
  kind: 'si', condition: { kind: 'compare', subject: { who: 'target', field: 'blessuresRecues' }, op: '>', value: 0 },
  alors: { kind: 'sequence', etapes: [
    { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', contexte: 'toxineAmbiante' }, reussite: rien,
      echec: ops({ op: 'condition', id: { id: 'brise' }, value: 2, valueParDR: { every: 1, amount: 1, enCasDEchec: true, ...parDR } }) },
    ops({ op: 'beginPsych', psychType: { id: 'peur' }, indice: 2 }),
  ] },
});
const CAUCHEMARS = {
  id: 'cauchemars-de-test', type: 'breath-types', label: 'Cauchemars', source: zoo, bypass: 'all', rendu: { id: 'souffle-de-cauchemars' },
  effects: cauchemars({}), variants: [{ when: { coeur: '5e' }, effects: cauchemars({ apresLePremier: true }) }],
};

const livre = livreDe(catalogueDuBanc(SANS_DEROUTE));
const catalogue = (coeur: Coeur) => catalogueDeTest({
  ...livre, coeur,
  'maneuvers.json': [...(livre['maneuvers.json'] ?? []).filter((m) => m.id !== SOUFFLE.id), SOUFFLE, CRI, CRI_MAGIQUE] as never,
  'breath-types.json': [...(livre['breath-types.json'] ?? []), BAVE, CAUCHEMARS] as never,
  'traits.json': [...(livre['traits.json'] ?? []), { id: 'cri-de-test', type: 'traits', label: 'Cri', source: zoo, grantsManeuvers: [{ id: CRI.id }], rendu: null },
    { id: 'cri-magique-de-test', type: 'traits', label: 'Cri magique', source: zoo, grantsManeuvers: [{ id: CRI_MAGIQUE.id }], rendu: null },
    { id: 'garde-de-test', type: 'traits', label: 'Garde', source: zoo, indice: { label: 'Indice' }, capabilities: { wardSave: true }, rendu: null }] as never,
});

const COEURS: readonly Coeur[] = ['4e', '5e'];
const AUTEUR = 'auteur';
const CIBLE = 'cible';
let banc: Banc;
const g = () => banc.getState();
const relu = (id: string): Combatant => garanti(g().battle?.combatants.find((c) => c.id === id), id, 'combattant');
const peurs = (id = CIBLE) => (relu(id).psychState ?? []).map((p) => [p.type, p.sourceId, p.indice]);
const etats = (id = CIBLE) => relu(id).conditions.map((c) => [c.id, c.value]);

/** L'auteur (Bonus d'Endurance 6), sa cible (Bonus d'Endurance 3) et les `autres`, au tour de la cible. */
function combat(coeur: Coeur, traits: Combatant['traits'], cible: Partial<Combatant> = {}, autres: Combatant[] = [], graine = 1): void {
  banc = ouvrirLeBanc({ catalogue: catalogue(coeur), desFixes: true, graine });
  const auteur = combattantDeTest({ id: AUTEUR, label: 'Auteur', camp: 'ennemis', pos: { x: 1, y: 1 }, traits, characteristics: { endurance: 60, initiative: 60 } });
  const victime = combattantDeTest({ id: CIBLE, label: 'Cible', camp: 'groupe', pos: { x: 4, y: 1 }, fate: 0, wounds: blessuresDeBase(60), characteristics: { endurance: 30, agilite: 30, 'force-mentale': 60 }, ...cible });
  const order = [AUTEUR, CIBLE, ...autres.map((c) => c.id)];
  banc.setState({
    mode: 'battle', scene: { ...emptyScene('scene-test', 12, 3), metresPerTile: 1 }, party: [victime], pendingCascade: null,
    battle: { combatants: [auteur, victime, ...autres], order, baseOrder: order, turn: 1, round: 1, log: [], zones: [], over: null, movementUsed: 0, movedPreAction: false, acted: false } as never,
  });
}

/** L'auteur joue sa manœuvre `cle` à l'Indice `indice` ; chaque Test de la cible tombe à `de`. Rend les Tests déclenchés joués. */
function jouer(cle: string, indice: number, de: number): number {
  const auteur = relu(AUTEUR);
  const { def } = garanti(attaqueDeCle(auteur.traits!, cle, g().catalogue), cle, 'attaque');
  const jet: TestResult | null = def.stat ? { ...evaluateTest(10, cibleDuTest(90)), sl: drFixe(9) } : null;
  resolveManeuver(banc.getState, banc.setState, PASSE, auteur, def, indice, jet, 0, relu(CIBLE));
  return draineCascade(banc.getState, 60, () => de).filter((k) => k === 'testDeclenche').length;
}

describe('un Test réussi immunise contre le Hurlement jusqu’à la fin de la rencontre (Middenheim 38 l.22)', () => {
  it.each(COEURS)('%s, échoué : le second cri se rejoue en entier', (coeur) => {
    combat(coeur, [{ id: 'cri-de-test' }]);
    expect([jouer(CRI.id, 0, 99), etats()]).toEqual([1, [['assourdi', 3], ['brise', 3]]]);
    expect([jouer(CRI.id, 0, 99), etats()]).toEqual([1, [['assourdi', 6], ['brise', 6]]]);
  });

  it.each(COEURS)('%s, réussi : le second cri ne pose ni Test, ni Assourdi, ni Brisé', (coeur) => {
    combat(coeur, [{ id: 'cri-de-test' }]);
    expect([jouer(CRI.id, 0, 1), etats()]).toEqual([1, [['assourdi', 3]]]);
    expect(relu(CIBLE).activeEffects?.map((e) => [e.effectId, e.finDeRencontre])).toEqual([['hurlement-de-la-bete-surmonte', true]]);
    expect([jouer(CRI.id, 0, 99), etats()]).toEqual([0, [['assourdi', 3]]]);
  });
});

describe('Bave gluante : un Test d’Agilité par tour de toute cible touchée (ZI 11 l.25)', () => {
  it('deux touches sans Blessure : un seul Test par tour, À Terre à l’échec, pendant le Bonus d’Endurance de l’auteur', () => {
    combat('4e', [{ id: 'souffle', value: 0, arg: BAVE.id }]);
    jouer('souffle', 0, 1);
    jouer('souffle', 0, 1);
    expect(relu(CIBLE).wounds.current).toBe(60);
    expect(relu(CIBLE).activeEffects?.map((e) => [e.effectId, e.label, e.duration])).toEqual([['bave-gluante', libelleDeValeur(effetDurableSchema, 'bave-gluante'), { scale: 'rounds', left: 6 }]]);
    const auTourDeLaCible: unknown[] = [];
    while (g().battle!.round < 9) {
      advanceTurn(banc.getState, banc.setState);
      if (g().pendingRoundStart) g().fenetreValider('debutDuRound');
      const b = g().battle!;
      const actif = b.order[b.turn];
      const echoue = b.round % 2 === 0;
      const tests = draineCascade(banc.getState, 60, () => (echoue ? 99 : 1)).filter((k) => k === 'testDeclenche').length;
      if (actif === CIBLE) auTourDeLaCible.push([b.round, tests, etats().some(([id]) => id === 'a-terre')]);
      projeterLesEtats(relu(CIBLE), []);
    }
    expect(auTourDeLaCible.slice(0, 6)).toEqual([[2, 1, true], [3, 1, false], [4, 1, true], [5, 1, false], [6, 1, true], [7, 0, false]]);
  });
});

describe('Cauchemars : la cible blessée se teste sur la Résistance, immunisée ou non (ZI 43 l.61)', () => {
  const SOUFFLE_DE_CAUCHEMARS = [{ id: 'souffle', value: 12, arg: CAUCHEMARS.id }];
  it.each([
    ['4e', 38, 2], ['4e', 58, 4], ['5e', 38, 2], ['5e', 58, 3],
  ] as const)('%s, jet de %i contre 30 : %i États Brisé (LDB 21 l.54 ; CRB 041 l.43)', (coeur, de, brises) => {
    for (const psychImmune of [undefined, true] as const) {
      combat(coeur, SOUFFLE_DE_CAUCHEMARS, psychImmune ? { psychImmune } : {});
      expect([jouer('souffle', 12, de), etats(), peurs()]).toEqual([1, [['brise', brises]], psychImmune ? [] : [['peur', AUTEUR, 2]]]);
    }
  });

  it.each([['4e', [['peur', AUTEUR, 2]]], ['5e', []]] as const)('%s : l’allié connu de l’auteur subit le Test et ses États ; sa Peur, %j (CRB 041 l.23)', (coeur, attendues) => {
    const allie = combattantDeTest({ id: 'allie', label: 'Allié', camp: 'ennemis', pos: { x: 5, y: 1 }, wounds: blessuresDeBase(60), characteristics: { endurance: 6, agilite: 30 } });
    combat(coeur, SOUFFLE_DE_CAUCHEMARS, {}, [allie], 7);
    jouer('souffle', 12, 38);
    expect([etats('allie').map(([id]) => id), peurs('allie'), etats(), peurs()]).toEqual([['brise'], attendues, [['brise', 2]], [['peur', AUTEUR, 2]]]);
  });

  it('réussi, aucun État mais la Peur 2 (LDB 21 l.56) ; une cible touchée sans Blessure n’éprouve rien', () => {
    combat('4e', SOUFFLE_DE_CAUCHEMARS);
    expect([jouer('souffle', 12, 1), etats(), peurs()]).toEqual([1, [], [['peur', AUTEUR, 2]]]);
    combat('4e', SOUFFLE_DE_CAUCHEMARS);
    expect([jouer('souffle', 0, 99), relu(CIBLE).wounds.current, etats(), peurs()]).toEqual([0, 60, [], []]);
  });
});

describe('une manœuvre magique dans une seule édition n’y ouvre qu’à elle la sauvegarde contre la magie (CRB 115 l.118)', () => {
  it.each([['4e', 0], ['5e', 1]] as const)('%s : %i sauvegarde jetée', (coeur, attendues) => {
    combat(coeur, [{ id: 'cri-magique-de-test' }], { traits: [{ id: 'garde-de-test', value: 8 }] });
    const { def } = garanti(attaqueDeCle(relu(AUTEUR).traits!, CRI_MAGIQUE.id, g().catalogue), CRI_MAGIQUE.id, 'attaque');
    resolveManeuver(banc.getState, banc.setState, PASSE, relu(AUTEUR), def, 0, null, 0, relu(CIBLE));
    const jouees = draineCascade(banc.getState, 60, () => 1);
    expect(jouees.filter((k) => k === 'sauvegarde')).toHaveLength(attendues);
  });
});
