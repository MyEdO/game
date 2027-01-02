/** Des créatures du même type mettent leur pouvoir en commun : le focaliseur gagne 1 DR par semblable, les autres n'incantent
 *  pas ce Round. EDOC 105 l.17 */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe, collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { castContextMods } from './combat/contexteDuSort';
import { refusDIncanter } from './combat/incantation';
import { noterLaMagieDuTour } from './combat/tourPilote';
import { franchirLeRound } from './ouvertureDuTour.testkit';
import { emptyScene } from './monde/sceneNeuve';

const cat = catalogueDuBanc();
const TRAIT = collectionDuCatalogue('traits', cat).find((t) => t.capabilities?.pouvoirEnCommun)!;
const { dieu, max } = TRAIT.capabilities!.pouvoirEnCommun!;
const [SORT] = entreeDe('gods', dieu.id, cat)!.chaosSpells!.map((id) => entreeDe('spells', id, cat)!).filter((s) => !s.isRitual && !s.conditionDeLancement);
const AUTRE = collectionDuCatalogue('spells', cat).find((s) => s.famille === SORT.famille && !entreeDe('gods', dieu.id, cat)!.chaosSpells!.includes(s.id))!;

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;
const horreur = (id: string, x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', creatureId: 'horreur-rose-de-tzeentch', pos: { x, y: 1 }, wounds: blessuresDeBase(20), traits: [{ id: TRAIT.id }], ...over });
function poser(...combatants: Combatant[]) {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: emptyScene('plaine', 60, 3), party: [],
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: false } as never,
  });
}
const dr = (sort = SORT, kind?: 'focalisation') => castContextMods(g(), lu('a'), lu('a'), sort, { skipWard: true, ...(kind ? { kind } : {}) }, cat).foule.dr.filter((l) => l.ref?.id === TRAIT.id).map((l) => l.dr);

beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });

describe('le pouvoir en commun (EDOC 105 l.17)', () => {
  it('+1 DR par semblable à portée : ni un autre type, ni un lointain, ni un corps hors de combat', () => {
    poser(horreur('a', 2), horreur('b', 3), horreur('c', 4), horreur('type-b', 3, { creatureId: 'horreur-bleue-de-tzeentch' }), horreur('loin', 50), horreur('tombee', 1, { dead: true }));
    expect(dr()).toEqual([2]);
  });

  it('au plus le maximum du livre, à la seule Incantation d’un Sort de ce dieu', () => {
    poser(horreur('a', 2), ...Array.from({ length: max + 2 }, (_, i) => horreur(`b${i}`, 1 + (i % 4))));
    expect([dr(), dr(SORT, 'focalisation'), dr(AUTRE)]).toEqual([[max], [], []]);
  });

  it('le focaliseur incante, les autres lui ont prêté leur pouvoir jusqu’à la fin du Round', () => {
    poser(horreur('a', 2), horreur('b', 3), horreur('loin', 50));
    const refus = (id: string) => refusDIncanter(g(), lu(id), SORT)?.motif;
    expect(refus('b')).not.toBe('pouvoirPrete');
    noterLaMagieDuTour(g, banc.setState, lu('a'));
    expect([refus('a') === 'pouvoirPrete', refus('b'), refus('loin') === 'pouvoirPrete']).toEqual([false, 'pouvoirPrete', false]);
    franchirLeRound(banc, ['a']);
    expect(refus('b')).not.toBe('pouvoirPrete');
  });
});
