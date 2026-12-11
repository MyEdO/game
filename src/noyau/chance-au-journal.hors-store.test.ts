import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { itemFromTrappingById } from '../engine/items';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { emptyScene } from './monde/scene';
import { fixtureText } from '../i18n/fixtureText';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { modeleDe } from '../engine/modeleDeProgression';
import type { ActiveEffect, Combatant } from '../engine/types';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

const hero = (p: Partial<Combatant>): Combatant => blessuresSurLeProfil({
  id: 'h1', label: 'Hilda', kind: 'heros',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
  wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  items: [], movement: 4, ...p,
}) as Combatant;

const BENEDICTION: ActiveEffect = { label: 'Bénédiction de Chance', bonus: 0, duration: { scale: 'permanent' }, freeReroll: true };

/** Le Test de Faim de l'affamée « A » (2 Points de Chance, 2 de Résilience), jeté à l'issue `issue`, dans la cascade
 *  du repos ; `effets` : ses effets actifs. */
function testDeFaimJete(issue: 'reussi' | 'rate', effets: ActiveEffect[] = []) {
  const banc = ouvrirLeBanc();
  banc.setState({ battle: null, mode: 'exploration', journal: [], pendingCascade: null, pendingRest: null, scene: emptyScene('scene-test', 10, 10) });
  const ration = { ...itemFromTrappingById('ration', idsDeTest)!, uid: 'r1', enc: 0 };
  banc.setState({ party: [
    hero({ id: 'A', label: 'Affamée', hunger: { days: 1, tests: 0, failures: 0 }, fortune: 2, resilience: 2, resolve: 2, activeEffects: effets }),
    hero({ id: 'B', label: 'Repue', items: [ration] }),
  ] });
  banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
  banc.getState().fenetreChoisir('repos', 'pitance', 'rien', 'A');
  banc.getState().fenetreChoisir('repos', 'pitance', 'ration', 'B');
  banc.getState().fenetreValider('repos');
  const p = banc.getState().pendingCascade!;
  const resultat = issue === 'reussi' ? { roll: 20, sl: drFixe(1), success: verdictFixe(true) } : { roll: 100, sl: drFixe(-5), success: verdictFixe(false) };
  banc.setState({ pendingCascade: { ...p, participants: p.participants.map((s) => (s.kind !== 'faim' ? s : {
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

  it('forcer la réussite écrit EXACTEMENT le Point du champ que le modèle de l’édition diminue', () => {
    const { banc, reserves, affamee } = testDeFaimJete('rate');
    banc.getState().jetForcerLaReussite('cascadeEnBande', 'A');
    const champ = modeleDe(affamee()).reserves.perteDeResilience;
    expect(reserves()).toEqual([{ genre: 'reserve', cible: 'A', camp: 'groupe', champ, valeur: -1, total: 1 }]);
  });

  it('la relance gratuite d’une Bénédiction de Chance ne dépense aucune réserve', () => {
    const { banc, reserves, affamee } = testDeFaimJete('rate', [BENEDICTION]);
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    expect(reserves()).toEqual([]);
    expect(affamee().fortune).toBe(2);
  });
});
