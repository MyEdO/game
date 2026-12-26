/**
 * LE COUP D'UNE ATTAQUE SPÉCIALE DE CRÉATURE (#5928) : une manœuvre à cible unique (`melee`, `distance`) émet sur le bus
 * (`EVT.ANIM_ATTACK`, `kind: 'creature'`) son coup de l'attaquant vers sa cible, et `effetsDeLAppel` en rend un `coup` au
 * rendu de sa manœuvre : touché quand ses effets s'appliquent, manqué quand la cible l'évite ou y résiste. Le chemin
 * réel : `resolveManeuver`, la défense en cascade d'un héros (`defenseDeManoeuvre`) ou le chemin silencieux (`hitOne`).
 */
import { projeterLesEtats } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { bus, EVT, type ChargeDAttaque } from './bus';
import { effetsDeLAppel, type Effet } from './effetsDeLAppel';
import { resolveManeuver } from './combatManeuvers';
import { draineCascade } from './cascade.testkit';
import { livreDe, catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import type { TestResult } from '../engine/tests';
import type { Jeu } from './etat';
import { issue } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';

type Manoeuvre = NonNullable<LivreDeTest['maneuvers.json']>[number];
type Rendu = NonNullable<LivreDeTest['rendus.json']>[number];
/** Le rendu que nomme le regard de test, posé par la fixture : sa couleur, son impact, son manque. */
const RENDU: Rendu = { id: 'regard-petrifiant', type: 'rendus', label: 'Regard de test', couleur: '#3a6e9b', impactVisuel: 'givre', manqueVisuel: 'poussiere' };
/** Un regard de test à cible unique, opposé à l'Initiative, qui blesse d'une Blessure. */
const REGARD_DE_TEST: Manoeuvre = {
  id: 'regard-de-test', type: 'maneuvers', label: 'Regard de test', kind: 'regard', activation: 'action', coutEnAvantage: 1, stat: 'capacite-de-tir',
  defense: 'init', ciblage: 'distance', rendu: { id: 'regard-petrifiant' }, source: { book: 'livre-de-test', page: 1 }, stake: 'Enjeu de la fixture.', stakeForm: 'descripteur',
  effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 1 }] } } }],
};
/** Le catalogue du banc, où le regard de test est la seule manœuvre de sa sorte et son rendu celui de la fixture. */
const LIVRE = livreDe(catalogueDuBanc(SANS_DEROUTE));
const CATALOGUE = catalogueDeTest({
  ...LIVRE,
  'maneuvers.json': [...(LIVRE['maneuvers.json'] ?? []).filter((m) => m.kind !== REGARD_DE_TEST.kind), REGARD_DE_TEST],
  'rendus.json': [...(LIVRE['rendus.json'] ?? []).filter((r) => r.id !== RENDU.id), RENDU],
});
const REGARD = collectionDuCatalogue('maneuvers', CATALOGUE).find((m) => m.id === REGARD_DE_TEST.id)!;
/** Le jet de l'attaquant, réussi de 5 DR. */
const JET: TestResult = { roll: 6, target: 70, base: 70, ...issue(5, true), isDouble: false };

let banc: Banc;
let coups: ChargeDAttaque[];
let off: () => void;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CATALOGUE });
  coups = [];
  off = bus.on(EVT.ANIM_ATTACK, (a) => { coups.push(structuredClone(a)); });
});
afterEach(() => { off(); });

/** Le combat d'un héros contre un ennemi à trois cases, le héros d'Initiative 1. */
function monter() {
  const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [H] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.getState().ensemencerLeTirage(2);
  const b = banc.getState().battle!;
  const ennemis = b.combatants.filter((c) => c.kind === 'ennemi');
  ennemis.slice(1).forEach((e) => (e.dead = true));
  const E = ennemis[0];
  const h = b.combatants.find((c) => c.label === 'H')!;
  E.pos = { x: 5, y: 5 };
  h.pos = { x: 5, y: 8 };
  h.characteristics.initiative = 1;
  projeterLesEtats(h, []);
  coups = [];
  return { E, h };
}

/** Le coup de `de` sur `vers` que l'appel rend des émissions captées. */
function leCoup(de: string, vers: string): Extract<Effet, { quoi: 'coup' }> {
  const charges = coups.filter((a) => a.from === de && a.to === vers);
  expect(charges).toHaveLength(1);
  const effets = effetsDeLAppel(banc.getState() as unknown as Jeu, [{ type: 'emis', evt: 'anim_attack', payload: charges[0] }]);
  expect(effets).toHaveLength(1);
  return effets[0] as Extract<Effet, { quoi: 'coup' }>;
}

describe('le coup d’une attaque spéciale de créature (#5928)', () => {
  it('le regard d’une créature sur un héros qui ne lui résiste pas : touché, au rendu de la manœuvre', () => {
    const { E, h } = monter();
    expect(resolveManeuver(banc.getState, banc.setState, PASSE, E, REGARD, 0, JET, 0, h)).toBe(true);
    draineCascade(banc.getState);
    expect(leCoup(E.id, h.id)).toMatchObject({ de: E.id, vers: h.id, issue: 'touche', couleur: RENDU.couleur, arrivee: { visuel: RENDU.impactVisuel } });
  });

  it('le héros qui y résiste (Résilience) : manqué', () => {
    const { E, h } = monter();
    resolveManeuver(banc.getState, banc.setState, PASSE, E, REGARD, 0, JET, 0, h);
    const etape = banc.getState().pendingCascade!.participants[0];
    banc.getState().jetForcerLaReussite('cascade', etape.id);
    banc.getState().jetValider('cascade');
    expect(leCoup(E.id, h.id)).toMatchObject({ issue: 'manque', arrivee: { visuel: RENDU.manqueVisuel } });
  });

  it('le chemin silencieux, un héros au regard sur une créature : touché', () => {
    const { E, h } = monter();
    E.characteristics.initiative = 1;
    expect(resolveManeuver(banc.getState, banc.setState, PASSE, h, REGARD, 0, JET, 0, E)).toBe(false);
    expect(leCoup(h.id, E.id)).toMatchObject({ issue: 'touche', arrivee: { visuel: RENDU.impactVisuel } });
  });
});
