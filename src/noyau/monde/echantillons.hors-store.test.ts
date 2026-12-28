import { describe, expect, it } from 'vitest';
import { roofProfileSchema } from '../../data/schemas/defs-scenes/scene';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { matieresDuCatalogue } from '../../data/schemas/catalogue/matieres';
import { parLibelle } from '../../lib/ordre.mjs';
import { PARTS_RELIEF } from '../../data/schemas/materials.types';
import type { PropData } from '../../data/schemas/props.types';
import { buildFloors } from './volume/floors';
import { cretesDesFacades } from './volume/creneaux';
import { echantillonDessine, famillesDEchantillons, sceneDEchantillon, type FamilleDEchantillon } from './echantillons';
import { terrainKitDEscalier } from './terrain';
import { METRES_PER_LEVEL } from './relief';
import { roofMaterial } from './volume/matieres';
import { sceneMetresPerTile } from '../../geometry/grid';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { decorBoiteDeTest, LIVRE_DE_SCENE, terrainDeTest } from './sceneCatalogue.testkit';

const catalogueVide = catalogueDeTest({});
const TERRE = idDeFixtureSousCatalogue('terrain', 'terre-du-banc', undefined, catalogueVide);
const SABLE = idDeFixtureSousCatalogue('terrain', 'sable-du-banc', undefined, catalogueVide);
const BRONZE = idDeFixtureSousCatalogue('material', 'bronze-du-banc', 'prop', catalogueVide);
const TERRE_CUITE = idDeFixtureSousCatalogue('material', 'terre-cuite-du-banc', 'prop', catalogueVide);
const FACADE = idDeFixtureSousCatalogue('structure', 'plain', undefined, catalogueVide);
const BOITE = decorBoiteDeTest(idDeFixtureSousCatalogue('prop', 'boite-du-banc', undefined, catalogueVide));
const DECOR = {
  ...BOITE,
  id: idDeFixtureSousCatalogue('prop', 'decor-du-livre-prive', undefined, catalogueVide),
  label: 'Assemblage',
  volume: {
    ...BOITE.volume,
    primitives: [
      ...BOITE.volume.primitives,
      { kind: 'cylinder', axis: 'h', center: { xM: 0.4, yM: 0, hM: 0.6 }, radiusM: 0.15, longueurM: 1.2, sides: 8, material: BRONZE },
      { kind: 'prism', center: { xM: 0, yM: 0.4, hM: 0.75 }, size: { xM: 0.8, yM: 0.4, hM: 0.5 }, slope: 'x+', material: TERRE_CUITE },
    ],
  },
} satisfies PropData;

const COURONNE = {
  heightLevelFrac: 0.25, epaisseurM: 0.4, merlonM: 0.6, creneauM: 0.5,
  merlonHeightPx: 8, cordonM: 0.2, cordonSaillieM: 0.04, arasePx: 2,
};

const CAT = catalogueDeTest({
  'semences-de-scene.json': {
    ...LIVRE_DE_SCENE['semences-de-scene.json'],
    terrain: { id: TERRE },
    reliefDefaults: { cliff: { id: 'talus-du-banc' }, ramp: { id: 'talus-du-banc' }, deck: { id: 'tablier-du-banc' }, pilier: { id: 'tablier-du-banc' } },
    roofDefaults: { ...LIVRE_DE_SCENE['semences-de-scene.json'].roofDefaults, material: { id: 'couverture-du-banc' } },
    facade: { id: FACADE },
  },
  'defauts-de-compilation.json': LIVRE_DE_SCENE['defauts-de-compilation.json'],
  'buildings.json': [{ id: 'ouvrage', type: 'buildings', label: 'Ouvrage du banc', maison: 'Corps à ciel ouvert des échantillons.' }],
  'props.json': [BOITE, DECOR],
  'terrains.json': [
    terrainDeTest(TERRE, { label: 'Terre' }),
    terrainDeTest(SABLE, { label: 'Sable' }),
    terrainDeTest('pierre-du-banc', { label: 'Dallage', built: true, kitDEscalier: 'pierre' }),
    terrainDeTest('plancher-du-banc', { label: 'Plancher', built: true, kitDEscalier: 'bois' }),
    terrainDeTest('absence-du-banc', { label: 'Absence', walkable: false, absence: true }),
    ...LIVRE_DE_SCENE['terrains.json'].filter((t) => t.bordDuMonde),
  ],
  'materials.json': [
    ...LIVRE_DE_SCENE['materials.json'].filter((m) => m.domain === 'prop'),
    { id: BRONZE, type: 'materials', domain: 'prop', label: 'Bronze', couleur: '#886622', roughness: 0.6, metalness: 0.8 },
    { id: TERRE_CUITE, type: 'materials', domain: 'prop', label: 'Terre cuite', couleur: '#992211', roughness: 0.8, metalness: 0 },
    { id: 'talus-du-banc', type: 'materials', domain: 'relief', label: 'Talus', face: '#553311' },
    { id: 'tablier-du-banc', type: 'materials', domain: 'relief', label: 'Tablier', face: '#555566', built: true },
    { id: 'plan-du-banc', type: 'materials', domain: 'roof', label: 'Plan', vueDeDessus: true, N: '#554422' },
    { id: 'couverture-du-banc', type: 'materials', domain: 'roof', label: 'Couverture', couverture: true, kit: 'ardoise', N: '#443344', ridgeCap: '#662244', eaveOverhangM: 0.46 },
  ],
  'structureAppearance.json': [
    { id: FACADE, type: 'structureAppearance', label: 'Mur simple', kit: 'colombage', face: '#886644', post: '#442211', window: { glass: '#aabbcc' } },
    { id: 'mur-du-banc', type: 'structureAppearance', label: 'Courtine', kit: 'moellons', face: '#887766', post: '#665544', parapet: COURONNE },
    { id: 'porterie-du-banc', type: 'structureAppearance', label: 'Corps de garde', kit: 'porterie', face: '#998877', post: '#776655', parapet: COURONNE, door: { openingFrac: 0.7 } },
  ],
});
const props = collectionDuCatalogue('props', CAT);
const terrains = collectionDuCatalogue('terrains', CAT);
const { 'semences-de-scene.json': semencesDeScene, 'structureAppearance.json': structureAppearances } = CAT;

const matieres = (dessine: { surfaces: { matiere: string }[] }): string[] => dessine.surfaces.map((s) => s.matiere);
const matieresDuVolume = (volume: { morceaux: { surfaces: { matiere: string }[] }[] }): string[] => volume.morceaux.flatMap(matieres);
const entrees = (famille: FamilleDEchantillon): string[] => famillesDEchantillons(CAT).find((f) => f.id === famille)!.entrees.map((e) => e.id);

describe('les échantillons du monde (#3802)', () => {
  it('l’atelier liste et dessine le décor de son catalogue sur le sol choisi par sa semence', () => {
    const catalogue = (terrain: typeof TERRE) => catalogueDeTest({
      ...livreDe(CAT),
      'props.json': [DECOR],
      'semences-de-scene.json': { ...semencesDeScene, terrain: { id: terrain } },
    });
    const a = catalogue(TERRE);
    const b = catalogue(SABLE);
    expect(famillesDEchantillons(a).find((f) => f.id === 'decor')?.entrees).toEqual([{ id: DECOR.id, libelle: DECOR.label }]);
    expect(sceneDEchantillon('decor', DECOR.id, a).layers[0].tiles.every((t) => t === TERRE)).toBe(true);
    expect(sceneDEchantillon('decor', DECOR.id, b).layers[0].tiles.every((t) => t === SABLE)).toBe(true);
    expect(sceneDEchantillon('decor', DECOR.id, a).entities[0]).toMatchObject({ decor: { id: DECOR.id }, label: DECOR.label });
    expect(matieresDuVolume(echantillonDessine('decor', DECOR.id, a).monde)).toContain(`terrain--${TERRE}`);
    expect(matieresDuVolume(echantillonDessine('decor', DECOR.id, b).monde)).toContain(`terrain--${SABLE}`);
  });

  it('chaque famille liste chaque entrée de sa donnée', () => {
    expect(famillesDEchantillons(CAT).map((f) => [f.id, f.entrees.length])).toEqual([
      ['decor', props.length], ['sol', terrains.filter((t) => !t.absence).length], ['relief', matieresDuCatalogue('relief', CAT).length], ['toit', matieresDuCatalogue('roof', CAT).length], ['mur', structureAppearances.length],
    ]);
  });

  it('chaque famille sert ses entrées dans l’ordre de leurs libellés', () => {
    for (const { entrees: liste } of famillesDEchantillons(CAT)) expect(liste.map((e) => e.libelle)).toEqual(liste.map((e) => e.libelle).sort(parLibelle));
  });

  it.each(entrees('decor'))('le décor %s se pose en volume, chaque primitive à sa matière', (id) => {
    const posees = new Set(matieresDuVolume(echantillonDessine('decor', id, CAT).monde).filter((m) => m.startsWith('prop--')));
    expect(posees).toEqual(new Set(entreeDe('props', id, CAT)!.volume.primitives.map((p) => `prop--${p.material}`)));
  });

  it.each(entrees('sol'))('le sol %s couvre la scène de sa matière', (id) => {
    expect(matieresDuVolume(echantillonDessine('sol', id, CAT).monde)).toContain(`terrain--${id}`);
  });

  it.each(entrees('sol'))('le sol %s à marches porte une volée de trois cases, dont les côtés bordent le sol', (id) => {
    const cotes = echantillonDessine('sol', id, CAT).cotesDeMarches;
    if (!terrainKitDEscalier(id, CAT)) return expect(cotes).toEqual([]);
    expect(new Set(cotes.map((c) => c.classe))).toEqual(new Set(['rejointe', 'vide']));
    expect(new Set(cotes.map((c) => `${c.case.x},${c.case.y}`)).size, 'les marches de la volée, et son pied').toBe(4);
    expect(cotes.every((c) => c.famille === terrainKitDEscalier(id, CAT))).toBe(true);
  });

  it('l’échelle de l’enclos, haute du dénivelé de la case haussée', () => {
    const { aretes } = echantillonDessine('mur', structureAppearances[0].id, CAT);
    expect(aretes.filter((a) => a.piece === 'echelle').map((a) => [a.hauteurM, a.pied])).toEqual([[METRES_PER_LEVEL, 0]]);
  });

  it.each(entrees('relief'))('la matière de relief %s habille chaque partie de la terrasse', (id) => {
    const scene = sceneDEchantillon('relief', id, CAT);
    const parties = buildFloors(scene, undefined, { activeZ: Math.max(...scene.layers.map((l) => l.z)) }, CAT)
      .flatMap((el) => el.faces).filter((f) => f.material.domain === 'relief' && f.material.id === id).map((f) => f.material.part);
    expect([...new Set(parties)].sort()).toEqual([...PARTS_RELIEF].sort());
    expect(matieresDuVolume(echantillonDessine('relief', id, CAT).monde)).toContain(`relief--${id}`);
  });

  it.each(entrees('toit'))('la matière de toit %s couvre une nappe par profil', (id) => {
    const { toits } = echantillonDessine('toit', id, CAT);
    expect(toits).toHaveLength(roofProfileSchema.options.length);
    for (const nappe of toits) expect(matieres(nappe)).toContain(`roof--${id}`);
  });

  it.each(matieresDuCatalogue('roof', CAT).filter((m) => m.couverture).map((m) => m.id))('la couverture %s montre sa faîtière sur le faîte du pignon et de la croupe, et le bardage des pignons (#4471)', (id) => {
    const { piecesDeToit, toits } = echantillonDessine('toit', id, CAT);
    expect(new Set(piecesDeToit.map((f) => f.couverture))).toEqual(new Set([id]));
    const faites = piecesDeToit.filter((f) => f.piece === 'faitiere');
    const debord = roofMaterial(id, CAT).eaveOverhangM! / sceneMetresPerTile(sceneDEchantillon('toit', id, CAT));
    expect(faites.reduce((l, f) => l + Math.hypot(f.sens.x, f.sens.y), 0), 'le faîte du pignon (3 cases et ses deux rives) et celui de la croupe (1)').toBeCloseTo(4 + 2 * debord, 9);
    const pignons = toits.filter((n) => matieres(n).includes(`structure--${semencesDeScene.facade.id}`));
    expect(pignons.length, 'le pignon et l’appentis ferment leur comble').toBe(2);
  });

  it.each(structureAppearances)('l’apparence de mur $id pose chaque pièce de son kit, et sa couronne', (apparence) => {
    const { aretes, couronnes } = echantillonDessine('mur', apparence.id, CAT);
    expect(aretes.map((a) => `${a.piece}--${a.position}`).sort()).toEqual([
      'breche--seule', 'echelle--seule', 'fenetre--seule', 'fenetre-close--seule', 'mur--seule', 'mur--seule', 'mur--seule',
      'porte-fermee--droite', 'porte-fermee--gauche', 'porte-fermee--seule', 'porte-ouverte--seule',
    ]);
    expect(aretes.every((a) => a.famille === apparence.kit)).toBe(true);
    const debout = apparence.door ? aretes : aretes.filter((a) => a.piece !== 'breche');
    expect(couronnes.map((c) => c.cle).sort(), 'aucune sur la brèche, sauf le linteau d’un corps de garde').toEqual(apparence.parapet ? debout.map((a) => a.cle).sort() : []);
  });

  it.each(structureAppearances)('l’apparence de mur $id ceint de sa crête, sur ses quatre côtés, la case maçonnée de sa façade couronnée si elle a une couronne', (apparence) => {
    const cretes = cretesDesFacades(sceneDEchantillon('mur', apparence.id, CAT), CAT);
    expect(new Set(cretes.map(({ arete: { x, y, side } }) => `${x},${y},${side}`)).size).toBe(apparence.parapet ? 4 : 0);
    expect(cretes.every((c) => c.apparence.id === apparence.id)).toBe(true);
    expect(matieresDuVolume(echantillonDessine('mur', apparence.id, CAT).monde).includes(`structure--${apparence.id}`)).toBe(apparence.parapet !== undefined);
  });
});
