import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { REGLES_DU_COMBAT } from '../../engine/armesDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { brancheDuWalkerDeCombat, runCombatFlow } from './triggeredTest';
import { runPureFlowLines } from './flowEval';
import { openCastCascade } from '../combatFlow'; // effet de bord : installe l'applier `testDeclenche` + le routeur + le hook onGainCondition
import { seedBattleRng } from '../battleRng';

import { testScene } from '../../scenes/test-fixture';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Combatant } from '../../engine/types';
import type { BattleState } from '../etat';
import { LIVRE_DE_SCENE, LIVRE_DU_PERSONNAGE } from '../monde/sceneCatalogue.testkit';
import { deFixe } from '../../engine/dice.testkit';
import { setCadence } from '../../engine/cadence';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { faitsDe } from '../../engine/faits';
import { issueDeMarge } from '../../engine/issueDeTest';

const source = { book: 'livre-de-base', page: 243 } as const;
const marque = 'marque-du-flux-de-test';
const catalogue = catalogueDeTest({
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT,
    { id: 'magie-vdm-incantation', type: 'reglesOptionnelles', label: 'Incantation', ref: 'VDM 02 l.5-7', group: 'Magie', kind: 'flag', default: false },
  ],
  'spells.json': [{
    id: 'chute', type: 'spells', label: 'Chute', ecole: 'Magie des Arcanes', subType: null, family: 'arcane', cn: 1,
    range: { kind: 'distance', value: { charOf: 'force-mentale' }, unit: 'm' }, target: { kind: 'count', n: 1 },
    duration: { kind: 'instant' }, effects: { kind: 'sequence', etapes: [] }, source,
  }],
  'etats.json': [{ id: marque, type: 'etats', label: 'Marque du flux de test', marqueCouleur: '#779966', source }],
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'terrains.json': LIVRE_DE_SCENE['terrains.json'],
});
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });

// runCombatFlow — exécuteur à PILE d'un Flow EN COMBAT, cadence-aware, qui porte la CONTINUATION `after`.
// Sur un nœud `test` ENFOUI dans un `sequence` :
//  - HÉROS manuel → pousse une étape de cascade `testDeclenche` (influençable) dont le `meta.after` est
//    le reste du `sequence` (le `effet` qui suivait) ; `jetLancer('cascade', id)`+`jetValider('cascade')` joue la BRANCHE puis le `effet`
//    de continuation (preuve que `after` est repris) ;
//  - ENNEMI → jet INLINE + branche + `after`, SANS étape de cascade.
// Jumeau de `run-flow.hors-store.test` (scène) et de `round-upkeep-cascade.hors-store.test` (cascade).

/** ENTITÉ PORTEUSE du Flow joué, comme en production : c'est d'elle que le Test muet DÉRIVE son enjeu
 *  (#1262 V2 L6d) — un Flow de combat n'est jamais orphelin, il est l'œuvre de quelque chose. */
const PORTEUR = { kind: 'sort', id: 'chute' } as const;

const wounds = (amount: number): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount }] } });

/** Flow `sequence[ effet(−pre PB), test{F → reussite/echec}, effet(−post PB) ]` — le `effet` final est la CONTINUATION
 *  `after` qui doit s'appliquer APRÈS la branche (jamais avalée par le test). */
function flow(pre: number, success: number, fail: number, post: number): Flow {
  return {
    kind: 'sequence',
    etapes: [
      wounds(pre),
      { kind: 'test', test: { characteristic: 'force', label: 'Force' }, reussite: wounds(success), echec: wounds(fail) },
      wounds(post), // CONTINUATION
    ],
  };
}

describe('runCombatFlow — test enfoui + continuation after (combat)', () => {
  function setup() {
    const H = combattantDeTest({ id: 'h', label: 'Héros', kind: 'heros', pos: { x: 10, y: 10 }, wounds: blessuresDeBase(200) });
    const E = combattantDeTest({ id: 'e', label: 'Ennemi', kind: 'ennemi', pos: { x: 20, y: 20 }, wounds: blessuresDeBase(200) });
    const order = [H.id, E.id];
    const battle: BattleState = {
      combatants: [H, E], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    };
    banc.setState({ screen: 'campaign', mode: 'battle', scene: testScene(), party: [H], battle });
    return { H: live(H.id), E: live(E.id) };
  }

  const live = (id: string): Combatant => banc.getState().battle!.combatants.find((x) => x.id === id)!;

  it('HÉROS manuel : test enfoui → étape testDeclenche (after = le do final, non avalé)', () => {
    seedBattleRng(7);
    const { H } = setup();
    const before = live(H.id).wounds.current;

    runCombatFlow({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'Flux', opsCtx: { source: PORTEUR } }, flow(3, 5, 99, 7));

    // Le `effet` AVANT le test est appliqué tout de suite ; le test suspend ; la continuation attend.
    expect(live(H.id).wounds.current).toBe(before - 3);
    const c = banc.getState().pendingCascade!;
    expect(c).toBeTruthy();
    expect(c.purpose).toBe('combat');
    const step = c.participants.find((s) => s.kind === 'testDeclenche')!;
    expect(step).toBeTruthy();
    expect(step.actorId).toBe(H.id);
    expect(step.result).toBeFalsy();           // pas encore lancé → influençable
    expect(step.meta?.onSuccess).toBeTruthy();
    expect(step.meta?.after).toBeTruthy();      // la continuation voyage dans le meta (sérialisable)
  });

  it('HÉROS manuel : jetLancer@cascade+jetValider@cascade joue la BRANCHE puis la continuation (Force élevée → succès)', () => {
    seedBattleRng(5);
    const { H } = setup();
    H.characteristics.force = 90; H.wounds = blessuresDeBase(200, 200, H); // Force élevée → Test réussi (branche success = −5)
    const before = live(H.id).wounds.current;

    runCombatFlow({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'Flux', opsCtx: { source: PORTEUR } }, flow(3, 5, 99, 7));
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    banc.getState().jetLancer('cascade', step.id);
    banc.getState().jetValider('cascade');

    // pre(3) + branche succès(5) + continuation after(7) = 15 ; l'échec(99) n'est PAS pris.
    expect(live(H.id).wounds.current).toBe(before - (3 + 5 + 7));
  });

  // `drainPendingLog` (`combatEffects.ts`) · l'`applique` de l'étape journalisé par `commitStep` (`cascade.ts`)
  it('HÉROS manuel : les lignes de la continuation rejoignent les conséquences de l’étape, la file différée est vide', () => {
    seedBattleRng(5);
    const { H } = setup();
    H.characteristics.force = 90; H.wounds = blessuresDeBase(200, 200, H);
    runCombatFlow({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'Flux', opsCtx: { source: PORTEUR } }, flow(3, 5, 99, 7));
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    banc.setState({ pendingLogQueue: [] });
    banc.getState().jetLancer('cascade', step.id);
    banc.getState().jetValider('cascade');

    expect(banc.getState().pendingLogQueue).toEqual([]);
    expect(faitsDe(banc.getState().battle!.log.map((e) => e.entree)).slice(-2)).toEqual([
      expect.objectContaining({ genre: 'blessures', cible: H.id, valeur: -5, mitigation: 'sans' }),
      expect.objectContaining({ genre: 'blessures', cible: H.id, valeur: -7, mitigation: 'sans' }),
    ]);
  });

  it('ENNEMI : test enfoui → INLINE (branche + after), aucune étape de cascade', () => {
    seedBattleRng(5);
    const { E } = setup();
    E.characteristics.force = 90; E.wounds = blessuresDeBase(200, 200, E); // Force élevée → succès inline (branche success = −5)
    const before = live(E.id).wounds.current;

    runCombatFlow({ get: banc.getState, set: banc.setState, target: E, caster: E, label: 'Flux' }, flow(3, 5, 99, 7));

    expect(banc.getState().pendingCascade).toBeNull(); // ennemi → jamais d'étape influençable
    // pre(3) + branche(5) + after(7) = 15, appliqués inline d'un coup.
    expect(live(E.id).wounds.current).toBe(before - (3 + 5 + 7));
    // L'entrée du Test + les conséquences partent dans la file différée.
    expect(banc.getState().pendingLogQueue.length).toBeGreaterThan(0);
  });

  it('HÉROS en cadence AUTO : test enfoui → INLINE comme un monstre (pas de cascade)', () => {
    setCadence('auto');
    seedBattleRng(5);
    const { H } = setup();
    H.characteristics.force = 90; H.wounds = blessuresDeBase(200, 200, H);
    const before = live(H.id).wounds.current;

    runCombatFlow({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'Flux', opsCtx: { source: PORTEUR } }, flow(3, 5, 99, 7));

    expect(banc.getState().pendingCascade).toBeNull(); // auto → inline
    expect(live(H.id).wounds.current).toBe(before - (3 + 5 + 7));
  });

  /**
   * Lot 2 — voie nested cast↔test : un sous-Flow de sort SYNTHÉTIQUE `seq[ do, test, do ]` lancé via
   * `runCombatFlow` EN CONTEXTE D'INCANTATION (cascade `jet:'incantation'` déjà OUVERTE par openCastCascade,
   * comme pendant un vrai `applyCast`). Le nœud `test` enfoui n'OUVRE PAS une seconde cascade : il
   * APPEND une étape `testDeclenche` à la MÊME cascade `cast` active (preuve « une seule cascade
   * enrichie »), comme Critique/Maladresse de sort. Sa validation (jetLancer('cascade', id)+jetValider('cascade')) joue la
   * branche PUIS la continuation `after` (le `effet` final). C'est la machinerie que le Lot 4 utilisera
   * quand un sort portera un nœud Flow `test` ; aucun sort n'en a ENCORE → la voie est juste prête. */
  it('CONTEXTE CAST : test enfoui APPEND à la cascade `cast` ouverte (une seule cascade enrichie)', () => {
    seedBattleRng(5);
    const { H } = setup();
    H.characteristics.force = 90; H.wounds = blessuresDeBase(200, 200, H); // Force élevée → branche succès (−5) à la validation
    const before = live(H.id).wounds.current;

    // Ordre des sites de DÉCLARATION d'incantation (`castSpell`, et le chemin de pose de zone) : le
    // `pendingCast` — la donnée que la fenêtre rend — est posé, PUIS la cascade `jet:'incantation'` l'hôte.
    // `applyCast`, lui, n'ouvre rien : il joue les effets DANS cette cascade déjà ouverte.
    banc.setState({ pendingCast: { casterId: H.id, targetId: H.id, spellId: 'chute', missile: false, result: null } });
    openCastCascade(banc.getState, banc.setState, H);
    const castCasc = banc.getState().pendingCascade!;
    expect(castCasc.purpose).toBe('combat');
    expect(castCasc.participants).toHaveLength(1);
    expect(castCasc.participants[0].jet).toBe('incantation'); // l'étape d'incantation, curseur dessus

    // Le sous-Flow du sort (avec un Test interne) joué EN CONTEXTE CAST (opsCtx propagé : sl/label).
    runCombatFlow(
      { get: banc.getState, set: banc.setState, target: H, caster: H, label: 'Sort', opsCtx: { issue: issueDeMarge(2), label: 'Sort', caster: H, source: PORTEUR } },
      flow(3, 5, 99, 7),
    );

    // Le `effet` AVANT le test s'applique tout de suite ; le test SUSPEND en appendant une étape à la
    // MÊME cascade (toujours `cast`, jamais une nouvelle) ; la continuation `after` attend dans le meta.
    expect(live(H.id).wounds.current).toBe(before - 3);
    const enriched = banc.getState().pendingCascade!;
    expect(enriched.purpose).toBe('combat');
    expect(enriched.participants).toHaveLength(2); // étape `cast` + étape `testDeclenche` APPENDUE (une seule cascade)
    expect(enriched.participants[0].jet).toBe('incantation');
    const step = enriched.participants[1];
    expect(step.kind).toBe('testDeclenche');
    expect(step.actorId).toBe(H.id);
    expect(step.result).toBeFalsy();        // pas encore lancé → influençable
    expect(step.meta?.after).toBeTruthy();  // la continuation voyage dans le meta (sérialisable, coop)

    // `jetValider('incantation')` valide l'hôte d'incantation par la sortie d'hôte (`sortirDeLHote`) : le curseur passe à
    // l'étape appendue, que la cascade JOUE. On reproduit ce seul pas d'orchestration (le test bypass `jetValider('incantation')`).
    expect(enriched.cursor).toBe(0); // curseur encore sur l'étape `cast` (résolue par la fenêtre d'incantation, hors test)
    banc.setState({ pendingCascade: { ...enriched, cursor: 1 } }); // = jetValider('incantation') : curseur sur l'étape appendue

    // Validation : la branche succès (−5) PUIS la continuation after (−7) s'appliquent.
    banc.getState().jetLancer('cascade', step.id);
    banc.getState().jetValider('cascade');
    expect(live(H.id).wounds.current).toBe(before - (3 + 5 + 7)); // pre + branche + continuation
    expect(banc.getState().pendingCascade).toBeNull();          // cascade enrichie close (toutes étapes jouées)
  });

  // flowEval.ts `combatConditionCtx` : SOURCE UNIQUE du `ConditionCtx`, nœud `si` d'un Flow routé compris.
  it('nœud `if` d’un Flow routé : la Condition `engagedAdvantageLead` lit l’avance RÉELLE de l’`OpsCtx`', () => {
    const { H } = setup();
    const before = live(H.id).wounds.current;
    const enTete: Flow = { kind: 'si', condition: { kind: 'engagedAdvantageLead', op: '>', value: 0 }, alors: wounds(4), sinon: wounds(1) };

    runCombatFlow({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'Flux', opsCtx: { source: PORTEUR, engagedAdvantageLead: 2 } }, enTete);

    expect(live(H.id).wounds.current).toBe(before - 4);
  });
});


it('les deux hôtes jouent la même condition sous le catalogue du Flow', () => {
  const active = catalogueDeTest({ ...livreDe(catalogue), regles: { 'test-critiques-doubles': true } });
  const branche: Flow = {
    kind: 'si', condition: { kind: 'regle', regle: { id: 'test-critiques-doubles' }, valeur: true },
    alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: marque } }] } },
  };
  const jouer = (cat: typeof catalogue) => {
    const pur = combattantDeTest({ id: 'pur' });
    const combat = combattantDeTest({ id: 'combat' });
    runPureFlowLines(pur, undefined, branche, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: deFixe(1) });
    runCombatFlow({ get: () => ({ ...banc.getState(), catalogue: cat }), set: banc.setState, target: combat, label: 'Flux' }, branche);
    return [pur, combat].map((c) => c.conditions.find((pion) => pion.id === marque)?.value ?? 0);
  };
  expect([jouer(active), jouer(catalogue), jouer(active)]).toEqual([[1, 1], [0, 0], [1, 1]]);
});

it('la table privée ouvre la porte au dé et exclut le chemin pur', () => {
  const id = 'tirage-prive-du-flux';
  const avecTable = catalogueDeTest({
    ...livreDe(catalogue),
    'tables.json': [{
      id, type: 'tables', kind: 'tiree', label: 'Table privée', source, die: { n: 1, sides: 10 },
      enjeu: { key: { dataset: 'combat', kind: id } }, entries: [{ id: 'issue-privee', min: 1, max: 10, label: 'Issue', ops: [] }],
    }],
  });
  const table = { id: idDeFixtureSousCatalogue('table', id, 'tiree', avecTable) };
  const branche: Flow = { kind: 'si', condition: { kind: 'regle', regle: { id: 'test-critiques-doubles' }, valeur: true },
    alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'rollTable', table }] } },
  };
  expect([avecTable, catalogue, avecTable].map((cat) => brancheDuWalkerDeCombat(branche, cat))).toEqual([true, false, true]);
  const pur = (cat: typeof catalogue) => runPureFlowLines(combattantDeTest(), undefined, branche, {
    catalogue: cat, auteurId: null, idNeuf: idsDeTest, rng: deFixe(1),
  });
  expect(() => pur(avecTable)).toThrow(/une op à DÉ ouvre sa magnitude à la porte/);
  expect(pur(catalogue)).toEqual([]);
});
