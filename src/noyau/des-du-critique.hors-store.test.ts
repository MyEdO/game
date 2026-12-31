/** Les dés des effets d'une Blessure critique et d'un contrecoup de magie : des étapes de la séquence, après la rangée
 *  révélée, et l'effet entier à la résolution du dernier. #7583 ; #7587 */
import { describe, expect, it } from 'vitest';
import type { Coeur } from '../engine/modeleDeProgression';
import { stacks } from '../engine/pionsDEtat';
import { blesseDeTest } from '../engine/combattantDeTest.testkit';
import { cannotWieldTwoHanded } from '../engine/trauma';
import type { Combatant, HitLocation } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { draineEtapes, type PoseDe } from './cascade.testkit';
import { applyCriticalToTarget } from './combat/critique';
import { applyMiscast } from './combat/contrecoupDuSort';
import { critiqueAuDe } from '../engine/critical.testkit';

function situation(coeur: Coeur = '4e', over: Partial<Combatant> = {}) {
  const banc = ouvrirLeBanc({ ...(coeur === '5e' ? { catalogue: catalogueDuJeu5e() } : {}), desFixes: true, cadence: 'manuel' });
  const hero = blesseDeTest(12, { id: 'h', camp: 'groupe', ...over });
  banc.setState({ party: [hero], scene: testScene() });
  return { banc, get: banc.getState, lu: () => banc.getState().party[0] };
}

/** Joue la séquence ouverte, chaque dé nu à la valeur de `faces` au libellé de son étape. */
function jouer(get: ReturnType<typeof situation>['get'], faces: Record<string, number>) {
  const poser: PoseDe = (e) => (e.de && !e.de.result ? faces[e.kind] ?? faces[String(e.label)] : undefined);
  return draineEtapes(get, 50, poser).filter((e) => e.de).map((e) => [e.kind, String(e.label)]);
}

function subir(s: ReturnType<typeof situation>, lieu: HitLocation, de: number) {
  const crit = critiqueAuDe(s.lu(), lieu, de, s.get().catalogue);
  applyCriticalToTarget(s.lu(), lieu, 0, [], s.banc.setState, { get: s.get, prerolled: crit });
  return crit;
}

describe('les dés d’une Blessure critique', () => {
  it('« Clavicule tordue » : le bras visé puis la durée, et rien ne s’applique avant le second. CRB 038 l.160', () => {
    const s = situation('5e');
    const crit = subir(s, 'corps', 53);
    expect(crit).toMatchObject({ critique: { rangee: { id: 'crb-corps-51' } }, membreAleatoire: 'bras' });
    expect(cannotWieldTwoHanded(s.lu(), s.get().catalogue)).toBe(false);
    expect(jouer(s.get, { 'Bras visé': 2, operationsDe: 7 })).toHaveLength(2);
    expect(s.lu().activeEffects).toMatchObject([{ duration: { scale: 'rounds', left: 7 } }]);
    expect(cannotWieldTwoHanded(s.lu(), s.get().catalogue)).toBe(true);
  });

  it('« Commotion cérébrale » : les États sans dé tombent aussitôt, Sonné et Exténué attendent les leurs. LDB 18 l.80', () => {
    const s = situation();
    expect(subir(s, 'tete', 78).critique.rangee.id).toBe('commotion-cerebrale');
    const etats = () => ['assourdi', 'hemorragique', 'sonne', 'extenue'].map((id) => stacks(s.lu(), id));
    expect(etats()).toEqual([1, 2, 0, 0]);
    expect(jouer(s.get, { operationsDe: 3 })).toHaveLength(2);
    expect(etats()).toEqual([1, 2, 3, 1]);
  });

  it('une fracture : la séquelle est posée, sa convalescence attend son dé. LDB 18 l.200', () => {
    const s = situation();
    subir(s, 'jambeG', 63);
    const fracture = () => s.lu().traumas!.find((t) => t.joursDus ?? t.recoveryDays);
    expect(fracture()?.joursDus?.de).toEqual({ n: 1, sides: 10, plus: 30 });
    expect(fracture()?.recoveryDays).toBeUndefined();
    expect(jouer(s.get, { echeanceDe: 6 }).map(([genre]) => genre)).toContain('echeanceDe');
    expect(fracture()?.joursDus).toBeUndefined();
    expect(fracture()?.recoveryDays).toBe(36);
  });
});

it('un contrecoup : sa durée à son dé, puis la rangée révélée. LDB 46 l.57-78', () => {
  const s = situation();
  applyMiscast(s.get, s.banc.setState, s.lu(), 'mineure');
  const etapes = draineEtapes(s.get, 20, (e) => (e.table && !e.table.result ? 73 : e.de && !e.de.result ? 5 : undefined));
  expect(etapes.map((e) => e.kind)).toEqual(['tableDIncantationImparfaite', 'valeurLieeDe', 'incantationImparfaite']);
  expect(s.lu().activeEffects).toMatchObject([{ duration: { scale: 'rounds', left: 5 }, passive: [{ op: 'skillMod', skill: { id: 'langue' }, mod: -10 }] }]);
});
