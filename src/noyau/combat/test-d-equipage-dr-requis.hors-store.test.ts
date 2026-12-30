import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { draineCascade } from '../cascade.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { avecLeCalendrierDeFixture } from '../../engine/profilsDeVoyageDeTest.testkit';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { vehiculeDuLivreDeTest } from '../navireDuLivreDeTest.testkit';
import { seedBattleRng } from '../battleRng';
import { ouvrirLeTestDEquipage } from '../navireOps';

import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { drFixe, verdictFixe } from '../../engine/tests.testkit';
import { lieuDeTest } from '../../engine/lieuDeTest.testkit';
import { avecLaPosition } from '../compagnies';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { WorldMap } from '../worldMap';
import { planEnMer } from '../aubeDeVoyage.testkit';
import { moralDeTest } from '../../engine/moralDeTest.testkit';
import { emptyScene } from '../monde/sceneNeuve';

/** Le rôle, le type de Test d'équipage, l'enjeu et le navire de la fixture. */
const ROLE = 'role-de-l-equipage-de-test';
const TYPE = 'test-d-equipage-de-la-fixture';
const ENJEU = 'enjeu-du-test-d-equipage-de-la-fixture';
const NAVIRE = 'navire-de-l-equipage-de-test';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const CAT = (() => {
  const base = livreDe(avecLeCalendrierDeFixture(catalogueDuBanc()));
  const types = base['crew-test-types.json']!;
  return catalogueDeTest({
    ...base,
    'crew-roles.json': [...(base['crew-roles.json'] ?? []), { id: ROLE, type: 'crew-roles', label: 'Rôle de test', skills: [{ id: 'athletisme' }], desc: 'Texte.' }] as never,
    'crew-test-types.json': { ...types, types: [...types.types, { id: TYPE, label: 'Test d’équipage de test', roles: [ROLE], essential: { id: ROLE }, source: SOURCE }] } as never,
    'stakes.json': [...(base['stakes.json'] ?? []), { id: ENJEU, type: 'stakes', label: 'Enjeu de test', cascade: 'voyage', template: 'Texte.', form: 'descripteur', source: SOURCE }] as never,
    'vehicles.json': [...(base['vehicles.json'] ?? []), { ...vehiculeDuLivreDeTest(NAVIRE), manoeuvre: 0, ship: { crew: 2, longueurM: 10, capacity: 100, traits: [] }, propulsions: [{ propulsion: { id: 'avirons' }, m: 3, crew: 2 }] }] as never,
  });
})();

const seaMap = {
  id: 'm', label: 'Mer',
  places: [
    { id: lieuDeTest('A'), label: 'A', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'B', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
} as WorldMap;

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  seedBattleRng(1);
  const marin = (id: string) => combattantDeTest({ id, label: id, camp: 'groupe', skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 20 }] });
  set({ party: [marin('m1'), marin('m2')], scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, travelPlan: null, pendingCascade: null, suspendedCascades: [], flags: {}, journal: [], worldMap: seaMap, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), gameTime: 480,
    vessel: { uid: 'navire-1', vehicleId: NAVIRE, jauges: moralDeTest() } } as never);
});
const drapeau = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag, value: true } } as never);

/** Ouvre le Test d'équipage de la fixture, DR `bonusSL` accordé, chaque rangée réussie à DR `dr`, et le valide : rend
 *  le DR exigé de l'étape et les drapeaux posés par la branche jouée. */
function jouer(requireSL: number | undefined, dr: number, bonusSL?: number) {
  set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0])! } as never);
  const test = { crewTestType: TYPE, stake: stakeRef('voyage', ENJEU, undefined, get().catalogue), ...(requireSL ? { drRequis: requireSL } : {}), ...(bonusSL ? { drAjoutes: [{ dr: bonusSL, label: 'Bonus de la fixture' }] } : {}) };
  expect(ouvrirLeTestDEquipage(get, set, { kind: 'test', test, reussite: drapeau('ok'), echec: drapeau('ko') } as never, 'DR exigé')).toBe(true);
  const p = get().pendingCascade!;
  const etape = p.participants[p.cursor];
  const jouees = p.participants.map((s, i) => (i !== p.cursor ? s : { ...s, participants: s.participants!.map((part) => ({ ...part, result: { roll: 40, target: 60, sl: drFixe(dr), success: verdictFixe(true) } })) }));
  set({ pendingCascade: { ...p, participants: jouees } });
  draineCascade(get, 6);
  return { requireSL: etape.requireSL, flags: get().flags };
}

describe('Test d’équipage à DR exigé (`FlowTest.drRequis`) : la branche suit le verdict au seuil (ZI 13 l.51 ; MDG 79 l.59)', () => {
  it('un total positif SOUS le DR exigé prend la branche échec', () => {
    const r = jouer(50, 1);
    expect(r.requireSL, 'l’étape porte le DR exigé de la donnée').toBe(50);
    expect(r.flags).toMatchObject({ ko: true });
    expect(r.flags.ok).toBeUndefined();
  });

  it('témoin sans DR exigé : le même total prend la branche réussite', () => {
    const r = jouer(undefined, 1);
    expect(r.flags).toMatchObject({ ok: true });
    expect(r.flags.ko).toBeUndefined();
  });

  it('le bonus de DR du Test (`FlowTest.bonusSL`) s’ajoute au total : le même total atteint le DR exigé (LDB 62 l.278 ; CRB 086 l.272)', () => {
    const r = jouer(50, 1, 60);
    expect(r.flags).toMatchObject({ ok: true });
    expect(r.flags.ko).toBeUndefined();
  });
});
