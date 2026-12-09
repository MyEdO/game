import { describe, expect, it } from 'vitest';
import { roofProfileSchema } from '../../data/schemas/defs-scenes/scene';
import { collectionDuCatalogue, entreeDe } from '../../data/schemas/catalogue/catalogue';
import { matieresDuCatalogue } from '../../data/schemas/catalogue/matieres';
import { parLibelle } from '../../lib/ordre.mjs';
import { PARTS_RELIEF } from '../../data/schemas/materials.types';
import { buildFloors } from './volume/floors';
import { cretesDesFacades } from './volume/creneaux';
import { echantillonDessine, famillesDEchantillons, sceneDEchantillon, type FamilleDEchantillon } from './echantillons';
import { terrainKitDEscalier } from './terrain';
import { METRES_PER_LEVEL } from './relief';
import { roofMaterial } from './volume/matieres';
import { sceneMetresPerTile } from '../../geometry/grid';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';

const CAT = catalogueDeTest(livreDe(catalogueDuBanc()));
const props = collectionDuCatalogue('props', CAT);
const terrains = collectionDuCatalogue('terrains', CAT);
const { 'semences-de-scene.json': semencesDeScene, 'structureAppearance.json': structureAppearances } = CAT;

const matieres = (dessine: { surfaces: { matiere: string }[] }): string[] => dessine.surfaces.map((s) => s.matiere);
const matieresDuVolume = (volume: { morceaux: { surfaces: { matiere: string }[] }[] }): string[] => volume.morceaux.flatMap(matieres);
const entrees = (famille: FamilleDEchantillon): string[] => famillesDEchantillons(CAT).find((f) => f.id === famille)!.entrees.map((e) => e.id);

describe('les échantillons du monde (#3802)', () => {
  it('l’atelier liste et dessine le décor de son catalogue sur le sol choisi par sa semence', () => {
    const base = catalogueDuBanc();
    const decor = { ...props[0], id: 'decor-du-livre-prive', label: 'Décor privé' };
    const catalogue = (terrain: 'terre' | 'sable') => catalogueDeTest({
      ...livreDe(base),
      'props.json': [decor],
      'semences-de-scene.json': { ...base['semences-de-scene.json'], terrain: { id: terrain } },
    });
    const a = catalogue('terre');
    const b = catalogue('sable');
    expect(famillesDEchantillons(a).find((f) => f.id === 'decor')?.entrees).toEqual([{ id: decor.id, libelle: decor.label }]);
    expect(sceneDEchantillon('decor', decor.id, a).layers[0].tiles.every((t) => t === 'terre')).toBe(true);
    expect(sceneDEchantillon('decor', decor.id, b).layers[0].tiles.every((t) => t === 'sable')).toBe(true);
    expect(sceneDEchantillon('decor', decor.id, a).entities[0]).toMatchObject({ decor: { id: decor.id }, label: decor.label });
    expect(matieresDuVolume(echantillonDessine('decor', decor.id, a).monde)).toContain('terrain--terre');
    expect(matieresDuVolume(echantillonDessine('decor', decor.id, b).monde)).toContain('terrain--sable');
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
