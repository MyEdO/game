import { beforeEach, describe, expect, it } from 'vitest';
import { decompterLeFacteur, jaugeDuCatalogue } from '../engine/jauges';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { Possession } from '../engine/possession';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { avanceEtapeCascade } from './cascade.testkit';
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
const obtenu = (facteur = 'heritiers-de-mathlann-a-bord') => get().vessel!.jauges['humeur-de-manann']?.appliques?.[facteur];

describe('une unité de dix Héritiers de Mathlann à bord (SWC 03 l.418)', () => {
  it.each([false, true])('au départ, traversée rapide %s : +2d10 à l’Humeur de Manann, une fois', (fast) => {
    auPort('heritier-de-mathlann', 9);
    banc.setState({ possessions: [...get().possessions, { ...get().possessions[0], uid: 'sentinelle', ref: { id: 'sentinelle-heritiere-de-mathlann' } } as Possession] });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour', fast });
    if (fast) avanceEtapeCascade(banc.getState);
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

describe('un Tisseur de tempêtes à bord (HEPG 46 l.83)', () => {
  it.each([
    ['à l’équilibre', 'tisseur-de-tempetes', 0, true, true], ['au yenlui clair', 'tisseur-de-tempetes', 1, true, true], ['au yenlui sombre', 'tisseur-de-tempetes', -1, true, false],
    ['la règle du yenlui éteinte', 'tisseur-de-tempetes', -1, false, true], ['d’une autre Carrière', 'marin', 1, true, false],
  ] as const)('%s', (_, career, score, yenlui, plait) => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ yenlui }) });
    auPort('heritier-de-mathlann', 0);
    banc.setState({ party: get().party.map((h) => ({ ...h, career, groups: ['elfe'], jauges: { yenlui: { score } } })) });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const gain = obtenu('pretre-de-mathlann-a-bord');
    expect(gain !== undefined && gain >= 6 && gain <= 15).toBe(plait);
  });
});

describe('la faveur tient à l’unité qui est à bord (SWC 03 l.418)', () => {
  const partir = () => { banc.setState({ travelPlan: null, pendingCascade: null, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }) }); get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' }); };
  it('débarquée, elle reprend ce qu’elle a donné, et le redonne au prochain embarquement', () => {
    auPort('heritier-de-mathlann', 10);
    const { possessions } = get();
    partir();
    const donne = obtenu()!;
    banc.setState({ vessel: { ...get().vessel!, jauges: { ...get().vessel!.jauges, 'humeur-de-manann': { ...get().vessel!.jauges['humeur-de-manann'], score: donne + 7 } } }, possessions: possessions.slice(1) });
    partir();
    expect([obtenu(), get().vessel!.jauges['humeur-de-manann'].score]).toEqual([undefined, 7]);
    banc.setState({ possessions });
    partir();
    expect(get().vessel!.jauges['humeur-de-manann'].score).toBe(7 + obtenu()!);
  });

  it('décompte l’effet obtenu d’un facteur, positif ou négatif, et de lui seul', () => {
    const { catalogue } = get();
    const jauge = jaugeDuCatalogue('humeur-de-manann', catalogue);
    const [f, autre] = jauge.facteurs;
    expect(decompterLeFacteur({ score: 3, appliques: { [f.id]: -5, [autre.id]: 8 } }, jauge, f)).toEqual({ etat: { score: 8, appliques: { [autre.id]: 8 } }, delta: 5 });
  });
});

it('le Balancier ajoute 25 % à la Contenance que lit l’embarquement (SWC 03 l.1154)', () => {
  auPort('heritier-de-mathlann', 0);
  const sans = encEmbarquable(get());
  const { capacity } = get().catalogue['vehicles.json'].find((v) => v.id === 'cogue')!.ship!;
  banc.setState({ vessel: { ...get().vessel!, upgrades: [{ id: 'balancier' }] } });
  expect(encEmbarquable(get()) - sans).toBeGreaterThanOrEqual(capacity / 4);
});
