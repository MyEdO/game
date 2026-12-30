import { describe, it, expect } from 'vitest';
import { catalogueDuBanc } from './banc.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as schemaDesVehicules } from '../data/schemas/defs/voyage/vehicles';
import { buildScene } from './mapSpec';
import { poserLesNavires, pontsDuNavire, typesDeNavire } from './planDeNavire';
import { isDescriptiveZone } from './monde/scene';
import { sceneZoneTiles } from './monde/zones';
import { garanti } from '../lib/garanti';

type Navire = NonNullable<LivreDeTest['vehicles.json']>[number];
type Trait = NonNullable<LivreDeTest['naval-traits.json']>[number];

const source = { book: 'livre-de-base', page: 1 };
const trait = (id: string, champs: Partial<Trait> = {}): Trait => ({ id, type: 'naval-traits', label: id, kind: 'amelioration', source, desc: id, ...champs });

/** Un navire de fixture de 3 × 2 cases sur deux ponts : la cale, sa trappe (1, 1) et l'échelle qui la joint à la cale ; le
 *  pont, le sabord de son bordé (1, 0) et la case `m` que l'Amélioration `test-hune` relève à la hauteur de `n`. */
const navire: Navire = {
  id: 'navire-de-test', type: 'vehicles', label: 'Navire de test', source, voies: [{ voie: { id: 'maritime' } }],
  propulsions: [{ propulsion: { id: 'avirons' }, m: 1, crew: 1 }],
  ponts: [
    [
      ['+-+-+-+', '|c c c|', '+ + + +', '|cHt c|', '+-+-+-+'].join('\n'),
      ['+-+x+-+', '|p p m|', '+ + + +', '|p   p|', '+-+-+-+'].join('\n'),
    ],
    { c: -1, t: 1, p: 1, m: 1, n: 5 },
  ],
  amenagement: {
    pieces: {
      cartes: { z0: ['BBB', 'B^B'], z1: ['AAA', 'A.A'] },
      legende: { A: { id: 'pont', label: 'Pont', presentation: 'exterior' }, B: { id: 'cale', label: 'Cale', presentation: 'interior' } },
    },
    sols: [{ rect: { x: 1, y: 1, w: 1, h: 1 }, z: 1, glyphe: 'p' }],
    decors: [
      { id: 'caisse-1', kind: 'prop', decor: { id: 'caisse' }, pos: { x: 0, y: 0 }, z: 1, facing: 'S', calage: { x: 0, y: 1 } },
      { id: 'tonneau-1', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 0, y: 0 }, z: 1, facing: 'S', sur: 'caisse-1' },
    ],
    ameliorations: [{
      amelioration: { id: idDeFixtureSousCatalogue('navalTrait', 'test-hune', undefined, catalogueDuBanc()) },
      releves: { m: 'n' },
      aretes: [{ x: 2, y: 0, side: 'E', z: 1, window: true }],
      sols: [{ rect: { x: 0, y: 1, w: 1, h: 1 }, z: 0, glyphe: 'p' }],
      decors: [{ id: 'canot', kind: 'prop', decor: { id: 'barque' }, pos: { x: 2, y: 1 }, z: 1, facing: 'S' }],
    }],
  },
};
const CAT = catalogueDeTest({
  ...livreDe(catalogueDuBanc()),
  'naval-traits.json': [trait('test-hune'), trait('test-sabord', { ouvreLeMot: 'sabord' }), trait('test-belier')],
  'vehicles.json': [navire, { id: 'charrette-de-test', type: 'vehicles', label: 'Charrette', source, voies: [{ voie: { id: 'terrestre' } }] }, { ...navire, id: 'second-navire', label: 'Second' }],
});
const ponts = (upgrades: string[]) => pontsDuNavire('navire-de-test', upgrades.map((id) => ({ id })), CAT);

describe('les ponts d’un navire, lus dans sa fiche (#6523)', () => {
  it('les navires à ponts sont les véhicules dont la fiche porte des ponts, dans l’ordre du dataset', () => {
    expect(typesDeNavire(CAT)).toEqual([{ id: 'navire-de-test', label: 'Navire de test' }, { id: 'second-navire', label: 'Second' }]);
  });

  it('une trappe est dans la pièce du pont où elle débouche, sous sa minuscule, une pièce à l’étage de la trappe', () => {
    const { zoneMap, zoneLegend } = ponts([]);
    expect(zoneMap).toEqual({ z0: ['BBB', 'BaB'], z1: ['AAA', 'A.A'] });
    expect(zoneLegend?.a).toEqual({ id: 'pont-z0', label: 'Pont', presentation: 'exterior' });
    const scene = buildScene(ponts([]), CAT);
    const trappe = garanti(scene.effectZones?.filter(isDescriptiveZone).find((z) => z.id === 'pont-z0'), 'pont-z0', 'pièce de la trappe');
    expect([trappe.z ?? 0, sceneZoneTiles(trappe).map(({ x, y }) => [x, y])]).toEqual([0, [[1, 1]]]);
  });

  it('un sol hors des cases prend la hauteur de son glyphe ; les décors gardent leur id, leur pont, leur calage et leur appui', () => {
    const { relief, entities } = ponts([]);
    expect(relief).toEqual([{ rect: [1, 1, 1, 1], height: 1, z: 1 }]);
    expect(entities).toEqual(navire.amenagement?.decors);
    const bassin = poserLesNavires(buildScene({
      id: 'bassin', label: 'Bassin', size: [8, 8], terrain: 'eau',
      entities: [{ id: 'n1', kind: 'personnage', vehicule: { id: 'navire-de-test' }, pos: { x: 3, y: 3 }, facing: 'O' }],
    }, CAT), CAT);
    expect(bassin.entities.find((e) => e.id === 'n1-tonneau-1')?.sur).toBe('n1-caisse-1');
  });

  it('une Amélioration de l’aménagement relève ses cases, pose ses arêtes, ses sols et ses décors ; absente, rien de tout cela', () => {
    const sans = ponts([]);
    const avec = ponts(['test-hune']);
    expect(avec.elevate?.m).toBe(5);
    expect(sans.elevate?.m).toBe(1);
    expect(avec.walls?.slice(sans.walls?.length)).toEqual([{ x: 2, y: 0, side: 'E', z: 1, window: true }]);
    expect(avec.relief?.slice(sans.relief?.length)).toEqual([{ rect: [0, 1, 0, 1], height: 1, z: 0 }]);
    expect(avec.entities?.map((e) => e.id)).toEqual(['caisse-1', 'tonneau-1', 'canot']);
    expect(sans.entities?.some((e) => e.id === 'canot')).toBe(false);
  });

  it('une Amélioration qui ouvre un mot en ouvre chaque arête en fenêtre aux volets clos ; une autre ne change rien à bord', () => {
    const sans = ponts([]);
    expect(ponts(['test-sabord']).walls?.slice(sans.walls?.length)).toEqual([{ x: 1, y: 0, side: 'N', z: 1, window: true, shuttered: true }]);
    expect(ponts(['test-belier'])).toEqual(sans);
  });

  it('un Plat-bord ferme tout le pourtour du pont, la trappe au bord de la coque comprise (MSRC 12 l.111)', () => {
    const plat = [['+-+-+', '|c c|', '+ + +', '|c c|', '+-+-+'].join('\n'), ['+ + +', ' p p ', '+ + +', ' p p ', '+ + +'].join('\n')];
    const aTrappe = [plat[0].replace('|c c|\n+-+-+', '|cHt|\n+-+-+'), plat[1].replace(' p p \n+ + +\n p p ', ' p p \n+ + +\n p   ')];
    for (const cartes of [plat, aTrappe]) {
      const cat = catalogueDeTest({
        ...livreDe(catalogueDuBanc()), 'naval-traits.json': [trait('test-plat-bord', { structure: { id: 'plat-bord' }, allegeDuPourtour: 1 })],
        'vehicles.json': [{ ...navire, ponts: [cartes, { c: -1, t: 1, p: 1 }], amenagement: undefined }],
      });
      const bord = (pontsDuNavire(navire.id, [{ id: 'test-plat-bord' }], cat).walls ?? []).filter((w) => w.structure === 'plat-bord');
      expect(bord.map(({ x, y, side, z }) => `${x},${y},${side},${z}`).sort()).toEqual(['0,0,N,1', '0,0,O,1', '0,1,O,1', '0,1,S,1', '1,0,E,1', '1,0,N,1', '1,1,E,1', '1,1,S,1']);
    }
  });

  it('une Amélioration inconnue est refusée', () => {
    expect(() => ponts(['voile-magique'])).toThrow(/voile-magique/);
  });
});

describe('l’aménagement des ponts, validé au parse de la fiche (#6523)', () => {
  const fautes = (amenagement: unknown, sansPonts = false) => {
    const r = parserSousCatalogue(schemaDesVehicules, [{ ...navire, ponts: sansPonts ? undefined : navire.ponts, amenagement }], CAT);
    return r.success ? [] : r.error.issues.map((i) => i.message);
  };
  const base = garanti(navire.amenagement, navire.id, 'aménagement');

  it('l’aménagement de la fixture est valide', () => {
    expect(fautes(base)).toEqual([]);
  });

  it('refuse un aménagement sans ponts', () => {
    expect(fautes(base, true)).toEqual([expect.stringMatching(/aménagement sans ponts/)]);
  });

  it('refuse une carte de pièces aux mauvaises dimensions, une lettre hors légende, une pièce hors des cases', () => {
    const avecCartes = (cartes: Record<string, string[]>) => fautes({ ...base, pieces: { ...base.pieces, cartes } });
    expect(avecCartes({ z0: ['BBB'], z1: ['AAA', 'A.A'] })).toEqual([expect.stringMatching(/3 × 2 attendues/)]);
    expect(avecCartes({ z0: ['BBB', 'B^C'], z1: ['AAA', 'A.A'] })).toEqual([expect.stringMatching(/« C » \(2, 1\)/)]);
    expect(avecCartes({ z0: ['BBB', 'B^B'], z1: ['AAA', 'AAA'] })).toEqual([expect.stringMatching(/pièce « A » \(1, 1\) hors des cases/)]);
  });

  it('refuse un glyphe sans hauteur, un sol hors du plan, un appui absent, un décor répété par une Amélioration, une arête hors du plan', () => {
    const [apport] = garanti(base.ameliorations, navire.id, 'Améliorations');
    expect(fautes({ ...base, sols: [{ rect: { x: 1, y: 1, w: 3, h: 1 }, z: 1, glyphe: 'q' }] })).toEqual([
      expect.stringMatching(/sol hors du plan/), expect.stringMatching(/glyphe « q » sans hauteur/),
    ]);
    expect(fautes({ ...base, decors: [{ ...garanti(base.decors, navire.id, 'décors')[1], sur: 'absent' }] })).toEqual([expect.stringMatching(/posé sur « absent »/)]);
    expect(fautes({ ...base, ameliorations: [{ ...apport, decors: [{ ...garanti(base.decors, navire.id, 'décors')[0] }] }] }))
      .toEqual([expect.stringMatching(/« caisse-1 » déjà posé/)]);
    expect(fautes({ ...base, ameliorations: [{ ...apport, aretes: [{ x: 4, y: 0, side: 'E', z: 1 }] }] })).toEqual([expect.stringMatching(/arête \(4, 0, E\) hors du plan/)]);
  });
});
