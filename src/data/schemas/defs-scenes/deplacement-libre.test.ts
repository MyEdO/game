/**
 * Une scène au déplacement libre ne porte ni mur, ni corps d'architecture, ni zone d'effet, ni couche au-dessus du sol, ni
 * passage, ni eau profonde, ni navire : le parse les refuse, chacun à son champ. Une ville tracée porte son déplacement jusqu'à sa scène bâtie.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { collectionDuCatalogue, type EntreeDuDataset } from '../catalogue/catalogue';
import { parserSousCatalogue } from '../catalogue/references';
import { type Scene } from '../../../noyau/monde/scene';
import { lireVille, scenarioDeVille } from '../../../scenes/villes/ville';
import { sceneSchema } from './scene';
import { emptyScene } from '../../../noyau/monde/sceneNeuve';

const cat = catalogueDuProcessus();
const NUE = emptyScene('plan-libre', 6, 6, cat);
const navire = (cle: 'ship' | 'terrestre') => collectionDuCatalogue('vehicles', cat).find((v) => (cle === 'ship' ? !!v.ship : !v.ship && !!v.hull))!.id;
const coque = (id: string) => ({ entities: [{ id: 'coque', kind: 'personnage', pos: { x: 1, y: 1 }, facing: 'N', vehicule: { id } }], metresPerTile: 10 });
const terrain = (a: (t: EntreeDuDataset<'terrains'>) => boolean) => {
  const { id } = collectionDuCatalogue('terrains', cat).find(a)!;
  return { layers: [{ ...NUE.layers[0], tiles: NUE.layers[0].tiles.map((x, i) => (i === 0 ? id : x)) }] };
};
const etage = { layers: [...NUE.layers, { z: 1, tiles: NUE.layers[0].tiles, height: NUE.layers[0].tiles.map(() => 3) }] };

const refus = (champs: object, deplacement: Scene['deplacement']) => {
  const r = parserSousCatalogue(sceneSchema, { ...NUE, ...champs, deplacement }, cat);
  return r.success ? [] : r.error.issues.map((i) => ({ champ: i.path.join('.'), message: i.message }));
};

describe('une scène au déplacement libre', () => {
  it.each<[string, object, string, string]>([
    ['un mur', { walls: [{ x: 1, y: 1, side: 'N' }] }, 'walls', '`walls`'],
    ['un corps d’architecture', { architecture: [{ id: 'corps', storeys: [], masses: [], facades: [] }] }, 'architecture', '`architecture`'],
    ['une zone d’effet', { effectZones: [{ id: 'piege', label: 'Piège', area: { kind: 'rect', x: 0, y: 0, w: 1, h: 1 } }] }, 'effectZones', '`effectZones`'],
    ['une couche au-dessus du sol', etage, 'layers.1.z', '`layers`'],
    ['un passage', terrain((t) => !!t.passage), 'layers', '`layers`'],
    ['une eau profonde', terrain((t) => !!t.eau && !t.walkable), 'layers', '`layers`'],
    ['un navire', coque(navire('ship')), 'entities.0.vehicule', '`entities`'],
  ])('refuse %s à son champ, que la même scène à cases porte', (_nom, champs, champ, nomme) => {
    expect(refus(champs, undefined)).toEqual([]);
    const refuses = refus(champs, 'libre');
    expect(refuses.map((r) => r.champ)).toEqual([champ]);
    expect(refuses[0].message).toContain(nomme);
    expect(refuses[0].message).toContain('déplacement libre');
  });

  it('se lit nue, et avec une coque terrestre', () => {
    expect([refus({}, 'libre'), refus(coque(navire('terrestre')), 'libre')]).toEqual([[], []]);
  });

  it.each(['libre', undefined] as const)('une ville au déplacement %s le porte à sa scène bâtie', (deplacement) => {
    const ville = lireVille({ type: 'ville', id: 'essai', label: 'Essai', maison: 'Ville d’essai.', scene: {
      id: 'essai', label: 'Essai', desc: 'Essai.', dimensions: { w: 6, h: 6 }, deplacement, terrain: cat['semences-de-scene.json'].terrain.id, ambiance: 'exterieur', northDeg: 0,
      origineDuReleve: { x: 0, z: 0 }, heroStart: { x: 0, y: 0 },
    }, secteurs: [] }, cat);
    let n = 0;
    expect(scenarioDeVille(ville).construire(() => `e${n++}`, cat).scene.deplacement).toBe(deplacement);
  });
});
