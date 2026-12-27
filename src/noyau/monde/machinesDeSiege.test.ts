import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { hydratePoste } from '../../engine/items/postes';
import type { AuthoredShipPoste } from '../../engine/types';
import { buildScene } from '../mapSpec';
import { footprintTiles } from './footprint';
import { forceLEnceinte, machinesDe, mettreEnBatterie, type MachineDeSiege } from './machinesDeSiege';
import { tileKey } from './path';

const CAT = catalogueDuProcessus();
const SCENE = buildScene({ id: 'glacis', label: 'Glacis', size: [20, 20], terrain: 'herbe', heroStart: [10, 10], ambientLight: 'jour' });
const DEPART = { x: 10, y: 10 };
const machine = (uid: string, trappingId: AuthoredShipPoste['engin']['id'], ownerId = 'h1'): MachineDeSiege =>
  ({ uid, nature: 'engin', exemplaire: hydratePoste({ engin: { id: trappingId } }, `${uid}-piece`).item, ownerId, location: { kind: 'avec-son-proprietaire' }, items: [] });
const BELIER = machine('pos-1', 'belier-ade2');
const hommes = (n: number) => Array.from({ length: n }, (_, i) => combattantDeTest({ id: `h${i + 1}` }));

describe('les machines de siège d’un camp (MyEdO/game#7632)', () => {
  it('ne compte que les engins intacts que l’effectif a avec lui', () => {
    const possessions = [
      BELIER, { ...BELIER, uid: 'brise', destroyed: true }, { ...BELIER, uid: 'ailleurs', ownerId: 'autre' },
      { ...BELIER, uid: 'laisse', location: { kind: 'au-lieu' as const, ref: { lieu: 'altdorf' as never } } },
    ];
    expect(machinesDe(possessions, hommes(2)).map((m) => m.uid)).toEqual(['pos-1']);
  });

  it('une enceinte se force avec une machine à l’Atout Siège et la moitié de son équipe au moins ; ADE II 08 l.233', () => {
    expect([2, 3, 6].map((n) => forceLEnceinte([BELIER], n, CAT))).toEqual([false, true, true]);
    expect(forceLEnceinte([machine('b', 'baliste-ade2')], 12, CAT), 'baliste : sans l’Atout Siège').toBe(false);
  });

  it('le bélier entre au départ du camp, son propriétaire pour chef, son équipe de six sur ses flancs et derrière lui, le devant libre', () => {
    const prises = new Set<string>();
    const { mises: [mise], arriere } = mettreEnBatterie(SCENE, DEPART, hommes(12), [machine('pos-1', 'belier-ade2', 'h3')], 'N', prises, CAT);
    expect(mise.pos).toEqual(DEPART);
    expect(mise.servants).toEqual(['h3', 'h1', 'h2', 'h4', 'h5', 'h6']);
    expect([...mise.places.values()].every((p) => p.y >= DEPART.y)).toBe(true);
    expect([...footprintTiles(mise.pos, 2), ...mise.places.values()].every((p) => prises.has(tileKey(p.x, p.y, 0)))).toBe(true);
    expect(arriere).toEqual({ x: 10, y: 13 });
  });

  it('chaque homme sert une seule machine ; celle que les hommes restants ne servent pas n’entre pas', () => {
    const deux = [BELIER, machine('pos-2', 'belier-ade2')];
    const servants = (n: number) => mettreEnBatterie(SCENE, DEPART, hommes(n), deux, 'N', new Set(), CAT).mises.map((m) => m.servants.length);
    expect([servants(2), servants(8), servants(9), servants(12)]).toEqual([[], [6], [6, 3], [6, 6]]);
  });

  it('le prêtre dont le dieu réprouve la machine n’en est pas ; LDB 31 l.39', () => {
    const camp = hommes(7).map((h, i) => (i === 0 ? { ...h, talents: [{ talentId: 'beni', spec: 'shallya', times: 1 }] } : h));
    expect(mettreEnBatterie(SCENE, DEPART, camp, [BELIER], 'N', new Set(), CAT).mises[0].servants).toEqual(['h2', 'h3', 'h4', 'h5', 'h6', 'h7']);
  });

  it('sans machine, le camp se forme au départ', () => {
    expect(mettreEnBatterie(SCENE, DEPART, hommes(4), [], 'N', new Set(), CAT)).toEqual({ mises: [], arriere: DEPART });
  });
});
