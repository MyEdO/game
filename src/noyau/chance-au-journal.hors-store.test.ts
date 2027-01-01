import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { actorInfluenceView } from './fluxDeJet/fermetures';
import { fermeturesDuFlux } from './verbesOuverts';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import type { ActiveEffect, Combatant } from '../engine/types';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { emptyScene } from './monde/sceneNeuve';

const hero = (p: Partial<Combatant>): Combatant => blessuresSurLeProfil({
  id: 'h1', label: 'Hilda', camp: 'groupe',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  items: [], movement: 4, ...p,
}) as Combatant;

const BENEDICTION: ActiveEffect = { label: 'Bénédiction de Chance', bonus: 0, duration: { scale: 'permanent' }, freeReroll: true, relanceSurEchecSeulement: true };

/** Le Test de Faim de l'affamée « A » (2 Points de Chance, 2 de Résilience, 3 de Destin), jeté à l'issue `issue` ou
 *  à jeter (`nonJete`), dans la cascade du repos ; `effets` : ses effets actifs ; `catalogue` : celui de la partie. */
function testDeFaimJete(issue: 'reussi' | 'rate' | 'nonJete', effets: ActiveEffect[] = [], catalogue: Catalogue | undefined = undefined) {
  const banc = ouvrirLeBanc(catalogue ? { catalogue } : {});
  banc.setState({ battle: null, mode: 'exploration', journal: [], pendingCascade: null, pendingRest: null, scene: emptyScene('scene-test', 10, 10) });
  const ration = { ...itemFromTrappingById('ration', idsDeTest)!, uid: 'r1', enc: 0 };
  banc.setState({ party: [
    hero({ id: 'A', label: 'Affamée', hunger: { days: 1, tests: 0, failures: 0 }, fortune: 2, resilience: 2, resolve: 2, fate: 3, activeEffects: effets }),
    hero({ id: 'B', label: 'Repue', items: [ration] }),
  ] });
  banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
  banc.getState().fenetreChoisir('repos', 'pitance', 'rien', 'A');
  banc.getState().fenetreChoisir('repos', 'pitance', 'ration', 'B');
  banc.getState().fenetreValider('repos');
  const p = banc.getState().pendingCascade!;
  const resultat = issue === 'reussi' ? { roll: 20, sl: drFixe(1), success: verdictFixe(true) } : { roll: 100, sl: drFixe(-5), success: verdictFixe(false) };
  if (issue !== 'nonJete') banc.setState({ pendingCascade: { ...p, participants: p.participants.map((s) => (s.kind !== 'faim' ? s : {
    ...s, participants: s.participants!.map((r) => (r.id === 'A' ? { ...r, result: { ...resultat, target: r.target } } : r)),
  })) } });
  const j0 = banc.getState().journal.length;
  /** Les faits `reserve` que le journal a reçus depuis le jet. */
  const reserves = () => faitsDe(banc.getState().journal.slice(j0)).filter((f) => f.genre === 'reserve');
  const affamee = () => banc.getState().party.find((h) => h.id === 'A')!;
  return { banc, reserves, affamee };
}

/** LDB 17 l.23-24, l.68 : la Chance et la Résilience dépensées au goulot des jets se disent par leur fait. */
describe('la Chance et la Résilience dépensées sur un jet sont un fait `reserve` (#4574)', () => {
  it('relancer un Test raté écrit EXACTEMENT le Point de Chance dépensé', () => {
    const { banc, reserves, affamee } = testDeFaimJete('rate');
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    expect(reserves()).toEqual([{ genre: 'reserve', cible: 'A', camp: 'groupe', champ: 'fortune', valeur: -1, total: 1 }]);
    expect(affamee().fortune).toBe(1);
  });

  it('ajouter +1 DR écrit EXACTEMENT le Point de Chance dépensé', () => {
    const { banc, reserves, affamee } = testDeFaimJete('reussi');
    banc.getState().jetAjouterUnDR('cascadeEnBande', 'A');
    expect(reserves()).toEqual([{ genre: 'reserve', cible: 'A', camp: 'groupe', champ: 'fortune', valeur: -1, total: 1 }]);
    expect(affamee().fortune).toBe(1);
  });

  it('forcer la réussite débite EXACTEMENT le Point de la réserve que sa fenêtre a lue (#6017), et la Détermination qui le suit (LDB 17 l.7)', () => {
    const { banc, reserves, affamee } = testDeFaimJete('rate');
    const lue = actorInfluenceView(affamee(), undefined, undefined, banc.getState().catalogue).resilience;
    banc.getState().jetForcerLaReussite('cascadeEnBande', 'A');
    expect(reserves()).toEqual([
      { genre: 'reserve', cible: 'A', camp: 'groupe', champ: 'resilience', valeur: -1, total: lue - 1 },
      { genre: 'reserve', cible: 'A', camp: 'groupe', champ: 'resolve', valeur: -1, total: lue - 1 },
    ]);
  });

  it('la relance gratuite d’une Bénédiction de Chance ne dépense aucune réserve', () => {
    const { banc, reserves, affamee } = testDeFaimJete('rate', [BENEDICTION]);
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    expect(reserves()).toEqual([]);
    expect(affamee().fortune).toBe(2);
  });
});

/** CRB 025 l.7-11, l.30-32 ; CRB 076 l.95 ; LDB 17 l.24 ; LDB 19 l.17 ; #1816 */
describe('au cœur 5e, la Chance et le Destin dépensés sur un jet (#6166)', () => {
  const fermeture = (banc: ReturnType<typeof testDeFaimJete>['banc']) => fermeturesDuFlux(banc.getState(), 'cascadeEnBande', 'A');

  it('« +1 DR » n’est pas offert et ne dépense rien', () => {
    const { banc, reserves, affamee } = testDeFaimJete('reussi', [], catalogueDuJeu5e());
    expect(fermeture(banc).ajouterUnDR).toBe('nonOffert');
    banc.getState().jetAjouterUnDR('cascadeEnBande', 'A');
    expect([reserves(), affamee().fortune]).toEqual([[], 2]);
  });

  it('la Chance relance un Test réussi, puis relance encore, un Point par relance', () => {
    const { banc, reserves } = testDeFaimJete('reussi', [], catalogueDuJeu5e());
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    expect(reserves()).toEqual([
      { genre: 'reserve', cible: 'A', camp: 'groupe', champ: 'fortune', valeur: -1, total: 1 },
      { genre: 'reserve', cible: 'A', camp: 'groupe', champ: 'fortune', valeur: -1, total: 0 },
    ]);
  });

  it('témoin 4e : la Chance ne relance pas un Test réussi', () => {
    const { banc, reserves } = testDeFaimJete('reussi');
    expect(fermeture(banc).relancer).toBe('jetReussi');
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    expect(reserves()).toEqual([]);
  });

  /** LDB 41 l.64 ; CRB 066 l.101 */
  it('la Bénédiction de Chance ne relance pas un Test réussi : la Chance le relance, et la Bénédiction reste armée', () => {
    const { banc, reserves, affamee } = testDeFaimJete('reussi', [BENEDICTION], catalogueDuJeu5e());
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    expect([reserves(), affamee().activeEffects]).toEqual([
      [{ genre: 'reserve', cible: 'A', camp: 'groupe', champ: 'fortune', valeur: -1, total: 1 }], [BENEDICTION],
    ]);
  });

  /** LDB 41 l.64 ; CRB 066 l.101 */
  it('la Bénédiction de Chance relance un Test raté sans dépenser de réserve, et se consomme', () => {
    const { banc, reserves, affamee } = testDeFaimJete('rate', [BENEDICTION], catalogueDuJeu5e());
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    expect([reserves(), affamee().fortune, affamee().activeEffects]).toEqual([[], 2, []]);
  });

  it('« Je ne faillirai pas ! » se paie en Destin avant le jet', () => {
    const { banc, reserves } = testDeFaimJete('nonJete', [], catalogueDuJeu5e());
    banc.getState().jetForcerLaReussite('cascadeEnBande', 'A');
    expect(reserves()).toEqual([{ genre: 'reserve', cible: 'A', camp: 'groupe', champ: 'fate', valeur: -1, total: 2 }]);
  });

  it('« Je ne faillirai pas ! » n’est plus offert une fois le dé jeté', () => {
    const { banc, reserves } = testDeFaimJete('rate', [], catalogueDuJeu5e());
    expect(fermeture(banc).forcerLaReussite).toBe('nonOffert');
    banc.getState().jetForcerLaReussite('cascadeEnBande', 'A');
    expect(reserves()).toEqual([]);
  });

  it.each([['4e', null], ['5e', 'reserveAuxHeros']] as const)('le Sombre Pacte au cœur %s : %s', (coeur, ferme) => {
    const { banc } = testDeFaimJete('rate', [], coeur === '5e' ? catalogueDuJeu5e() : undefined);
    expect(fermeture(banc).pactiser).toBe(ferme);
  });
});
