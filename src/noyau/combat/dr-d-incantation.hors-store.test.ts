import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { applyCast } from './resolutionDuSort';
import { createHero } from '../../engine/character';
import { seedBattleRng } from '../battleRng';
import { testScene } from '../../scenes/scene.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { stacks } from '../../engine/pionsDEtat';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import type { PerSL } from '../../engine/ops/formules';
import type { CastResult } from '../../engine/magic';
import type { Combatant } from '../../engine/types';
import { drFixe } from '../../engine/tests.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { poserLesBlessures } from '../../engine/characteristics';

/**
 * Le DR du Test d'Incantation reste lisible dans la branche d'un Test de cible (LRCC 23 l.235), pendant que `sl`
 * y devient le DR de ce Test (`applyTriggeredTestBranch`, triggeredTest.ts). Le lancer pose `drDIncantation` dans
 * `ctxDuLancer` ; la branche le relit, inline (cible ennemie) comme en cascade (cible héros manuel). #5363
 */
type Sort = NonNullable<LivreDeTest['spells.json']>[number];

type FlowDuSort = NonNullable<Sort['effects']>;

/** Un sort de test dont chaque issue du Test d'Endurance de la cible joue `branche` sur la cible. */
const sortDeTest = (id: string, branche: FlowDuSort): Sort => ({
  id, type: 'spells', label: id, famille: 'arcane', ecole: 'Magie des Arcanes', subType: null,
  cn: 0, range: { kind: 'distance', value: 30, unite: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' },
  desc: 'Sort de test.', source: { book: 'livre-de-base', page: 1 },
  effects: { kind: 'test', test: { characteristic: 'endurance', label: 'Endurance' }, reussite: branche, echec: branche },
});

const sonne = (valueParDR: PerSL): FlowDuSort =>
  ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' }, value: 0, valueParDR }] } });
const ECHELLE_D_INCANTATION = 'echelle-du-dr-d-incantation-de-test';
const ECHELLE_DE_LA_CIBLE = 'echelle-du-dr-de-la-cible-de-test';
const TERME_D_INCANTATION = 'terme-du-dr-d-incantation-de-test';
const SORTS: Sort[] = [
  sortDeTest(ECHELLE_D_INCANTATION, sonne({ every: 1, amount: 1, de: 'incantation' })),
  sortDeTest(ECHELLE_DE_LA_CIBLE, sonne({ every: 1, amount: 1 })),
  sortDeTest(TERME_D_INCANTATION, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: { dr: 'incantation' } }] } }),
];

let banc: Banc;
beforeEach(() => {
  const base = catalogueDuBanc(SANS_DEROUTE);
  banc = ouvrirLeBanc({ catalogue: catalogueDeTest({ ...livreDe(base), 'spells.json': [...base['spells.json'], ...SORTS] }) });
});

/** DR d'Incantation `k`. */
const lancer = (k: number): CastResult => ({ cast: true, roll: 10, target: 90, sl: drFixe(k), isCritical: false, isFumble: false });

function setup(endurance: number) {
  const W = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'W', seed: 3 });
  const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 4 });
  banc.setState({ party: [W, H] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const lanceur = b.combatants.find((c) => c.label === 'W')!;
  const heros = b.combatants.find((c) => c.label === 'H')!;
  const ennemis = b.combatants.filter((c) => c.camp === 'ennemis');
  ennemis.slice(1).forEach((e) => (e.dead = true));
  const ennemi = ennemis[0];
  lanceur.pos = { x: 10, y: 10 }; heros.pos = { x: 11, y: 10 }; ennemi.pos = { x: 12, y: 10 };
  for (const c of [heros, ennemi]) {
    c.characteristics.endurance = endurance;
    poserLesBlessures(c, blessuresDeBase(200, 200, c));
    c.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
  }
  banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
  return { lanceur, heros, ennemi };
}

const vivant = (id: string): Combatant => banc.getState().battle!.combatants.find((x) => x.id === id)!;
const sort = (id: string) => entreeDe('spells', id, banc.getState().catalogue)!;

/** Lance `id` au DR d'Incantation `k` sur `cible` ; en cascade, lance et valide le Test de la cible. Rend son DR `m`. */
function jouer(lanceur: Combatant, cible: Combatant, id: string, k: number): number | undefined {
  applyCast(banc.getState, banc.setState, PASSE, lanceur, [cible], sort(id), lancer(k), false);
  const etape = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'testDeclenche' && s.actorId === cible.id);
  if (!etape) return undefined;
  banc.getState().jetLancer('cascade', etape.id);
  const m = banc.getState().pendingCascade!.participants.find((s) => s.id === etape.id)!.result!.sl;
  banc.getState().jetValider('cascade');
  return m;
}

describe('DR d’Incantation dans la branche d’un Test de cible (LRCC 23 l.235)', () => {
  it.each([[5, 3], [95, 4]])('INLINE (cible ennemie, Endurance %i) : l’échelle `de: incantation` vaut le DR d’Incantation %i', (endurance, k) => {
    seedBattleRng(2);
    const { lanceur, ennemi } = setup(endurance);
    expect(jouer(lanceur, ennemi, ECHELLE_D_INCANTATION, k), 'prémisse : jet inline, aucune étape').toBeUndefined();
    expect(stacks(vivant(ennemi.id), 'sonne')).toBe(k);
  });

  it.each([[5, 3], [95, 7]])('CASCADE (cible héros, Endurance %i) : l’échelle `de: incantation` vaut %i quel que soit le DR m de la cible', (endurance, k) => {
    seedBattleRng(2);
    const { lanceur, heros } = setup(endurance);
    const m = jouer(lanceur, heros, ECHELLE_D_INCANTATION, k);
    expect(m, 'prémisse : le Test de la cible passe par la cascade').toBeTypeOf('number');
    expect(m, 'prémisse : le DR de la cible diffère du DR d’Incantation').not.toBe(k);
    expect(stacks(vivant(heros.id), 'sonne')).toBe(k);
  });

  it('CASCADE : l’échelle sans `de` lit le DR m de la cible, pas celui d’Incantation', () => {
    seedBattleRng(2);
    const { lanceur, heros } = setup(95);
    const m = jouer(lanceur, heros, ECHELLE_DE_LA_CIBLE, 6)!;
    expect(m).not.toBe(6);
    expect(stacks(vivant(heros.id), 'sonne')).toBe(Math.max(0, m));
  });

  it('INLINE : l’échelle sans `de` ignore le DR d’Incantation (Test raté : aucun État, LDB 48 l.361)', () => {
    seedBattleRng(2);
    const { lanceur, ennemi } = setup(5);
    jouer(lanceur, ennemi, ECHELLE_DE_LA_CIBLE, 6);
    expect(stacks(vivant(ennemi.id), 'sonne')).toBe(0);
  });

  it.each(['ennemi', 'heros'] as const)('le terme `{ dr: incantation }` vaut le DR d’Incantation dans la branche (cible %s)', (qui) => {
    seedBattleRng(2);
    const cibles = setup(50);
    const cible = cibles[qui];
    const avant = vivant(cible.id).wounds.current;
    jouer(cibles.lanceur, cible, TERME_D_INCANTATION, 5);
    expect(avant - vivant(cible.id).wounds.current).toBe(5);
  });
});
