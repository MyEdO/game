import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { heroFaceAUnEnnemi } from '../combatDeTest.testkit';
import { avanceEtapeCascade } from '../cascade.testkit';
import { testScene } from '../../scenes/test-fixture';
import { bandeTriggeredTest, resolveFlowTest, surLeDRDuJeteur } from './triggeredTest';
import { runFlow } from '../combatEffects';
import { startCascade } from '../cascade';
import { EMPTY_FLOW, type FlowTest } from '../../engine/flowCore';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Combatant } from '../../engine/types';
import { hasCondition } from '../../engine/conditions';
import { applyTriggeredEffects } from '../triggeredEffects';
import { imposerLesD100 } from '../battleRng.testkit';
import type { TriggeredEffect } from '../../engine/flowCore';

/** L'État de la fixture, que la branche `echec` pose sur son porteur. */
const MARQUE = 'marque-de-la-fixture';
const CAT = (() => {
  const base = livreDe(catalogueDuBanc());
  return catalogueDeTest({
    ...base,
    'etats.json': [...(base['etats.json'] ?? []),
      { id: MARQUE, type: 'etats', label: 'Marque de la fixture', desc: 'Texte.', source: { book: 'livre-de-base', page: 1 }, marqueCouleur: '#6a6a90' },
    ] as never,
  });
})();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

/** La branche `echec` du Test : elle pose l'État de la fixture sur son porteur. */
const ECHEC = { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id: MARQUE } }] } } as Flow;
/** Le Test de Force à DR +3 exigé, son enjeu lu sur l'État de la fixture. */
const TEST: FlowTest = { characteristic: 'force', requireSL: 3, stake: { from: { kind: 'etat', id: MARQUE } } };

/** Le héros du duel, Force 80 : le d100 75 le réussit à DR +1, sous le seuil. */
function heros(): Combatant {
  const { H } = heroFaceAUnEnnemi(banc, testScene());
  H.characteristics.force = 80;
  return H;
}
const marque = (H: Combatant) => hasCondition(banc.getState().battle!.combatants.find((c) => c.id === H.id)!, MARQUE, banc.getState().catalogue);
/** Joue l'étape courante de la cascade, chaque dé posé à 75. */
const jouer = () => avanceEtapeCascade(banc.getState, () => 75);

describe('Test de donnée à DR exigé (`FlowTest.requireSL`) : la branche suit le verdict au seuil (ZI 02 l.176 ; LDB 12 l.92-94)', () => {
  it('étape mono : réussie au d100 SOUS le DR exigé, elle prend la branche échec', () => {
    const H = heros();
    resolveFlowTest({ get: banc.getState, set: banc.setState, target: H, caster: H, label: 'DR exigé' }, { kind: 'test', test: TEST, reussite: EMPTY_FLOW, echec: ECHEC }, EMPTY_FLOW);
    const etape = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'testDeclenche');
    expect(etape?.requireSL, 'l’étape porte le DR exigé de la donnée').toBe(3);
    banc.getState().jetLancer('cascade', etape!.id);
    banc.getState().jetImposerLeResultat('cascade', 75, etape!.id);
    expect(banc.getState().pendingCascade?.participants.find((s) => s.id === etape!.id)?.result, 'l’issue reste celle du d100').toMatchObject({ success: true, sl: 1 });
    banc.getState().jetValider('cascade');
    expect(marque(H), 'branche échec jouée').toBe(true);
  });

  it('bande de testeurs : la rangée réussie SOUS le DR exigé prend la branche échec', () => {
    const H = heros();
    const step = bandeTriggeredTest(banc.getState, banc.setState, [H], { kind: 'test', test: TEST, reussite: EMPTY_FLOW, echec: ECHEC }, 'bande-dr-exige');
    expect(step?.requireSL, 'la bande porte le DR exigé de la donnée').toBe(3);
    startCascade(banc.getState, banc.setState, { title: 'DR exigé', purpose: 'test', steps: [step!] });
    expect(jouer()).toBe('testDeclencheEnBande');
    expect(marque(H), 'branche échec jouée').toBe(true);
  });

  it('Test de chacun : réussi SOUS le DR exigé, il prend la branche échec', () => {
    const H = heros();
    runFlow(banc.getState, banc.setState, { kind: 'test', test: { ...TEST, chacun: 'tous' }, reussite: EMPTY_FLOW, echec: ECHEC }, 'DR exigé');
    const etape = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'testDeChacun');
    expect(etape?.requireSL, 'la bande porte le DR exigé de la donnée').toBe(3);
    expect(jouer()).toBe('testDeChacun');
    expect(marque(H), 'branche échec jouée').toBe(true);
  });
});

/** Le Test de Force à DR +3 exigé et DR +2 accordé au jeteur : le d100 75 (DR +1) l'atteint. */
const BONUS: FlowTest = { ...TEST, bonusSL: 2 };
/** La branche `reussite` du Test : elle pose l'État de la fixture sur son porteur. */
const REUSSITE = ECHEC;

describe('Bonus de DR du jeteur (`FlowTest.bonusSL`) : chaque voie l’ajoute à son DR (LDB 62 l.280 ; CRB 086 l.272)', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it('la ligne du bonus renvoie à la fiche du foyer de l’enjeu du Test', () => {
    expect(surLeDRDuJeteur(BONUS).surLeDR).toEqual([expect.objectContaining({ dr: 2, ref: { category: 'etats', id: MARQUE } })]);
  });

  it('Test de scène (`openSkillTest`) : DR +1 et +2 accordés atteignent le DR exigé, branche réussite', () => {
    const H = heros();
    imposerLesD100(75);
    runFlow(banc.getState, banc.setState, { kind: 'test', test: BONUS, reussite: REUSSITE, echec: EMPTY_FLOW }, 'Bonus de DR');
    expect(jouer()).toBe('jetDeTestDeScene');
    expect(marque(H), 'branche réussite jouée').toBe(true);
  });

  it('Test de chacun : DR +1 et +2 accordés atteignent le DR exigé, branche réussite', () => {
    const H = heros();
    runFlow(banc.getState, banc.setState, { kind: 'test', test: { ...BONUS, chacun: 'tous' }, reussite: REUSSITE, echec: EMPTY_FLOW }, 'Bonus de DR');
    expect(jouer()).toBe('testDeChacun');
    expect(marque(H), 'branche réussite jouée').toBe(true);
  });

  it('Test de fin de Round résolu sans fenêtre (porteur que personne ne tient) : branche réussite', () => {
    const { E } = heroFaceAUnEnnemi(banc, testScene());
    E.characteristics.force = 80;
    const effet: TriggeredEffect = { trigger: 'onRoundEnd', on: 'soi', flow: { kind: 'test', test: BONUS, reussite: REUSSITE, echec: EMPTY_FLOW } as never };
    applyTriggeredEffects(banc.getState, E, [effet], 'onRoundEnd', { rng: { int: () => 75 }, set: banc.setState, deferInteractiveTest: true });
    expect(hasCondition(E, MARQUE, banc.getState().catalogue), 'branche réussite jouée').toBe(true);
  });
});
