/** Les Vents Tourbillonnants qu'attire un objet : le Test d'Incantation d'un lanceur proche de son porteur en tire la force.
 *  ADE II 21 l.179 ; LDB 46 l.182-192 ; MyEdO/game#738 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import type { Combatant, ItemInstance } from '../engine/types';
import { SORT_COMMUN } from '../engine/ventsDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { sceneMetresPerTile } from '../geometry/grid';
import { porteeEnCases } from '../engine/grid';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { castSpell } from './combat/incantation';
import type { BattleState } from './etatDeBataille';
import { fenetreDIncantation } from './fenetreDIncantation';
import { incantationEnCours } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';

const SORT = 'sort-sur-soi-de-test';
const PRIERE = 'priere-sur-soi-de-test';
const surSoi = { range: { kind: 'self' }, target: { kind: 'self' }, effects: { kind: 'sequence', etapes: [] } };
const CAT = catalogueAvec({
  'spells.json': [{ ...SORT_COMMUN, id: SORT, label: 'Sort sur soi', cn: 4, ...surSoi } as never],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); banc.getState().ensemencerLeTirage(21); });
afterEach(() => vi.restoreAllMocks());

const venteux = (): ItemInstance => ({ ...itemFromTrappingById('dague', idsDeTest)!, uid: 'venteux', equipped: false, qualities: [{ id: 'vents-tourbillonnants' }] }) as ItemInstance;
/** Un lanceur de Langue (Magick) 60. */
const lanceur = (over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => combattantDeTest({
  id: 'l', label: 'Lanceur', camp: 'groupe', pos: { x: 0, y: 0 }, talents: [{ talentId: 'magie-des-arcanes', times: 1 }], spells: [SORT],
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 30 }, { id: 'focalisation', spec: 'aqshy', characteristic: 'force-mentale', advances: 30 }], ...over,
});
const porteur = (x: number, camp: Combatant['camp'] = 'groupe') => combattantDeTest({ id: 'p', label: 'Porteur', camp, pos: { x, y: 0 }, items: [venteux()] });
const combat = (vents: BattleState['windsOfMagic'], ...combatants: Combatant[]) => {
  const ids = combatants.map((c) => c.id);
  banc.setState({
    party: combatants.filter((c) => c.camp === 'groupe'), mode: 'battle', scene: testScene(),
    battle: { combatants, order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, ...(vents ? { windsOfMagic: vents } : {}) } as unknown as BattleState,
  });
};
const lancer = (id = 'l') => {
  const c = (banc.getState().battle?.combatants ?? banc.getState().party).find((x) => x.id === id)!;
  castSpell(banc.getState, banc.setState, c, c, SORT, null);
};
const etapes = () => (banc.getState().pendingCascade?.participants ?? []).map((e) => e.kind);
/** Souffle le vent au d10 `d10`, puis lance le Sort : la cible du jet, et son chiffre annoncé avant le dé. */
const incanterAuDe = (d10: number) => {
  let annoncee = 0;
  lesDesA(d10, 10, () => {
    if (etapes()[0] === 'ventsDuLancement') avanceEtapeCascade(banc.getState);
    annoncee = fenetreDIncantation(banc.getState())!.ligne!.target;
    jeterLIncantation(banc.getState());
  });
  return [annoncee, incantationEnCours(banc.getState())!.result!.target];
};
const NU = 60;

describe('le lancement près du porteur', () => {
  it.each([[1, -30], [2, -10], [5, 0], [8, 10], [10, 30]] as const)('hors combat, un d10 à %i vaut %i au Test, dit avant le dé', (d10, mod) => {
    banc.setState({ party: [lanceur(), porteur(3)], battle: null });
    lancer();
    expect(etapes()).toEqual(['ventsDuLancement']);
    expect(incanterAuDe(d10)).toEqual([NU + mod, NU + mod]);
  });
  it('en combat, jusqu’à 10 mètres inclus, porteur de l’un ou l’autre camp', () => {
    const limite = porteeEnCases(10, sceneMetresPerTile(testScene()));
    for (const kind of ['groupe', 'ennemis'] as const) {
      const vus = [limite, limite + 1].map((x) => {
        banc.setState({ pendingCascade: null });
        combat(null, lanceur(), porteur(x, kind));
        lancer();
        return etapes();
      });
      expect(vus, kind).toEqual([['ventsDuLancement'], ['incantation']]);
    }
  });
  it('le porteur qui incante est à portée de lui-même', () => {
    combat(null, lanceur({ items: [venteux()] }));
    lancer();
    expect(etapes()).toEqual(['ventsDuLancement']);
  });
  it('sans porteur, aucun vent', () => {
    combat(null, lanceur());
    lancer();
    expect(etapes()).toEqual(['incantation']);
  });
  it('les Vents déjà tirés pour le combat valent seuls', () => {
    combat({ roll: 8, mod: 10, connusDe: ['groupe', 'ennemis'] }, lanceur({ items: [venteux()] }));
    lancer();
    expect(etapes()).toEqual(['incantation']);
    expect(incanterAuDe(1)).toEqual([NU + 10, NU + 10]);
  });
  it('chaque lancement tire les siens, et le vent tiré interdit d’y renoncer', () => {
    banc.setState({ party: [lanceur({ items: [venteux()] })], battle: null });
    lancer();
    lesDesA(1, 10, () => avanceEtapeCascade(banc.getState));
    banc.getState().jetAnnuler('cascade');
    expect([incantationEnCours(banc.getState())?.vents, banc.getState().refus?.raison.motif]).toEqual([{ roll: 1, mod: -30 }, 'castCancelLocked']);
    banc.setState({ pendingCascade: null });
    lancer();
    expect(etapes(), 'le jet attend ses Vents').toEqual(['ventsDuLancement']);
  });
  it('un lanceur que le moteur conduit tire le vent puis incante', () => {
    combat(null, lanceur({ camp: 'ennemis', items: [venteux()] }), porteur(9));
    lesDesA(1, 10, () => lancer());
    expect(incantationEnCours(banc.getState())).toMatchObject({ vents: { roll: 1, mod: -30 }, result: { target: NU - 30 } });
  });
  it('un héros en combat automatique tire le vent puis incante', () => {
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'auto' });
    combat(null, lanceur({ items: [venteux()] }), porteur(9, 'ennemis'));
    let vu: unknown;
    banc.subscribe((e) => { if (incantationEnCours(e)?.result) vu ??= incantationEnCours(e); });
    lesDesA(1, 10, () => { lancer(); banc.jusquA(() => !!vu); });
    expect(vu).toMatchObject({ vents: { roll: 1, mod: -30 }, result: { target: NU - 30 } });
  });
});

describe('ce que l’objet n’atteint pas', () => {
  it('la Focalisation', () => {
    combat(null, lanceur({ items: [venteux()] }));
    banc.getState().focaliserLeSort('l', SORT);
    expect(etapes().includes('ventsDuLancement')).toBe(false);
    expect(etapes().length).toBeGreaterThan(0);
  });
  it('la Prière (LDB 46 l.184)', () => {
    const cat = catalogueAvec({ 'spells.json': [{ ...SORT_COMMUN, id: PRIERE, label: 'Prière sur soi', commun: undefined, famille: 'beni', ...surSoi } as never] });
    banc.recomposer(cat);
    combat(null, lanceur({ items: [venteux()], spells: [PRIERE], talents: [{ talentId: 'beni', spec: 'sigmar', times: 1 }], skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 30 }] as never }));
    const c = banc.getState().battle!.combatants[0];
    castSpell(banc.getState, banc.setState, c, c, PRIERE, null);
    expect(etapes()).toEqual(['incantation']);
  });
});
