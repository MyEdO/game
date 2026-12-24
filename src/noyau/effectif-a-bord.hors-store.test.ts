import { beforeEach, describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Possession } from '../engine/possession';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { carteDeMer } from './carteDeMer.testkit';
import { avecLaPosition } from './compagnies';
import { encEmbarquable } from './carriers';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();

/** Un héros suivi de `n` serviteurs du profil `profil`, au port de départ, son navire à quai. */
function auPort(profil: string, n: number): void {
  const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1);
  banc.setState({
    party, worldMap: carteDeMer, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }), gameTime: 8 * 60, lastUpkeepDay: 0, journal: [],
    possessions: Array.from({ length: n }, (_, i): Possession => ({
      uid: `suivant-${i}`, ownerId: party[0].id, nature: 'serviteur', ref: { id: profil }, location: { kind: 'avec-son-proprietaire' }, items: [],
    })),
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: {}, crew: [{ roleId: 'mousse', count: 15 }] },
  });
  seedBattleRng(1);
}
const obtenu = () => get().vessel!.jauges['humeur-de-manann']?.appliques?.['heritiers-de-mathlann-a-bord'];

describe('une unité de dix Héritiers de Mathlann à bord (SWC 03 l.418)', () => {
  it.each([false, true])('au départ, traversée rapide %s : +2d10 à l’Humeur de Manann, une fois', (fast) => {
    auPort('heritier-de-mathlann', 9);
    banc.setState({ possessions: [...get().possessions, { ...get().possessions[0], uid: 'sentinelle', ref: { id: 'sentinelle-heritiere-de-mathlann' } } as Possession] });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour', fast });
    expect(obtenu()).toBeGreaterThanOrEqual(2);
    expect(obtenu()).toBeLessThanOrEqual(20);
    expect(get().vessel!.jauges['humeur-de-manann'].score).toBe(obtenu());
  });

  it.each([['heritier-de-mathlann', 9], ['lord-finrian', 12]])('%s, %i à bord : rien', (profil, n) => {
    auPort(profil, n);
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(obtenu()).toBeUndefined();
  });
});

it('le Balancier ajoute 25 % à la Contenance que lit l’embarquement (SWC 03 l.1154)', () => {
  auPort('heritier-de-mathlann', 0);
  const sans = encEmbarquable(get());
  const { capacity } = get().catalogue['vehicles.json'].find((v) => v.id === 'cogue')!.ship!;
  banc.setState({ vessel: { ...get().vessel!, upgrades: [{ id: 'balancier' }] } });
  expect(encEmbarquable(get()) - sans).toBeGreaterThanOrEqual(capacity / 4);
});
