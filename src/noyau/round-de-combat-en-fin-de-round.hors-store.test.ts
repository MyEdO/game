/**
 * LA CONDITION `roundDeCombat` D'UN EFFET DE FIN DE ROUND (#6156) : vraie dans un Round de combat, fausse dans les Rounds
 * que le temps fait passer hors combat (`jouerLEntretienDesRoundsEcoules`). C'est elle qui sépare, sur un État, sa
 * récupération de combat de sa récupération hors combat, et c'est elle qui fait jouer sans péril l'effet hors combat dans
 * l'entretien des Rounds écoulés. L'État témoin est celui que ce fichier déclare.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { heroDuDuel, heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { draineCascade } from './cascade.testkit';
import { fireTriggers } from './triggeredEffects';
import { collectRoundEndTestSteps } from './combat/triggeredTest';
import { battleRng } from './battleRng';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { applyOps } from '../engine/ops';
import { retirerLEtat } from '../engine/conditions';
import { miscastRowSource, miscastTableId } from '../engine/miscast';
import { tirerAuDe } from '../engine/miscast.testkit';
import { TIME_COST } from '../engine/timeCost';
import { testScene } from '../scenes/test-fixture';
import type { Combatant } from '../engine/types';

const TEMOIN = 'temoin-de-fixture';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const RETIRE_UN_PION = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'removeCondition', id: { id: TEMOIN }, value: 1 }] } } as const;
/** Hors combat, chaque fin de Round retire 1 pion sans Test ; en combat, seul un Test, gardé par la Condition, en retire. */
const ETAT_TEMOIN = {
  id: TEMOIN, type: 'etats', label: 'Témoin de fixture', desc: '', source: SOURCE, persistsAfterCombat: true, icon: 'etat/sonne',
  effects: [
    { trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'si', condition: { kind: 'not', of: { kind: 'roundDeCombat' } }, alors: RETIRE_UN_PION } },
    {
      trigger: 'onRoundEnd', on: 'soi', flow: {
        kind: 'test',
        test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', label: 'Témoin de fixture', gate: { kind: 'roundDeCombat' } },
        reussite: RETIRE_UN_PION,
        echec: { kind: 'sequence', etapes: [] },
      },
    },
  ],
} as const;
poserLeDataset('etats', (livre) => [...livre, ETAT_TEMOIN as never]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const pions = (c: Combatant | undefined): number => c?.conditions.find((x) => x.id === TEMOIN)?.value ?? 0;
const marquer = (c: Combatant, n: number): void => {
  applyOps(c, [{ op: 'condition', id: { id: TEMOIN }, value: n }], { auteurId: null, idNeuf: banc.getState().forgerUnId, rng: battleRng() });
};

describe('#6156 — `roundDeCombat` dans l’effet de fin de Round d’un État', () => {
  it('hors combat : chaque Round écoulé retire un pion sans Test, et le Test gardé ne s’ouvre pas', () => {
    const heros = heroDuDuel();
    marquer(heros, 3);
    banc.setState({ party: [heros] });
    banc.getState().avancerLeTemps(2 * TIME_COST.combatRound);
    expect(pions(banc.getState().party[0]), 'deux Rounds retirent deux pions').toBe(1);
    expect(banc.getState().pendingCascade, 'aucun Test ne s’ouvre hors combat').toBeNull();
  });

  it('en combat : la fin de Round ne retire rien sans Test, et collecte le Test gardé', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    draineCascade(banc.getState);
    expect(banc.getState().battle?.over, 'prémisse : le combat tourne').toBeNull();
    marquer(H, 3);
    fireTriggers(banc.getState, H, 'onRoundEnd', { rng: battleRng(), set: banc.setState, deferInteractiveTest: true });
    const apres = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(pions(apres), 'la branche hors combat ne joue pas').toBe(3);
    expect(collectRoundEndTestSteps(banc.getState, apres), 'le Test gardé s’ouvre en combat').toHaveLength(1);
  });
});

describe.each(['4e', '5e'] as const)('en combat au cœur %s, l’État que seule la Prière lève (LDB 40 l.59, l.72 ; CRB 065 l.46, l.56)', (coeur) => {
  it.each([[16, 0, 'a-terre', 'devotion-a-prouver'], [46, 2, 'aveugle', 'cecite-divine']] as const)('au dé %i, %i Péché : son Test s’ouvre tant que l’État %s est porté, puis l’effet cesse sans Test', (de, peche, id, effet) => {
    const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc();
    banc = ouvrirLeBanc({ catalogue });
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    draineCascade(banc.getState);
    const porteur = () => banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    const finDuRound = () => { fireTriggers(banc.getState, porteur(), 'onRoundEnd', { rng: battleRng(), set: banc.setState, deferInteractiveTest: true }); };
    const porte = () => (porteur().activeEffects ?? []).some((e) => e.effectId === effet);
    porteur().skills.push({ id: 'priere', characteristic: 'sociabilite', advances: 30 });
    const { tirage, ops } = tirerAuDe('colere', de, catalogue, { peche });
    applyOps(porteur(), ops, { auteurId: null, idNeuf: banc.getState().forgerUnId, rng: battleRng(), source: miscastRowSource(miscastTableId('colere', catalogue), tirage.rangee.id), catalogue });
    finDuRound();
    expect([porte(), collectRoundEndTestSteps(banc.getState, porteur()).length]).toEqual([true, 1]);
    retirerLEtat(porteur(), id, 'tous', catalogue, undefined, 'verrouCompris');
    expect(collectRoundEndTestSteps(banc.getState, porteur())).toEqual([]);
    finDuRound();
    expect(porte()).toBe(false);
  });
});
