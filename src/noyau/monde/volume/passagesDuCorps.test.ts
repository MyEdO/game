import { expect, it } from 'vitest';
import { catalogueDeTest } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Emprise } from '../scene';
import { LIVRE_DE_SCENE } from '../sceneCatalogue.testkit';
import { emptyScene } from '../sceneNeuve';
import { passagesDuCorps } from './passagesDuCorps';

const cat = catalogueDeTest(LIVRE_DE_SCENE);
const maison = (id: string, x: number): Emprise => ({
  id, style: { id: 'maison' }, graine: 0,
  contour: [{ x, y: 0 }, { x: x + 4, y: 0 }, { x: x + 4, y: 4 }, { x, y: 4 }],
});
const scene = { ...emptyScene('essai', 12, 8, cat), metresPerTile: 1, emprises: [maison('boutique', 0), maison('reserve', 4)] };
const commune = { id: 'commune', emprise: 'boutique', cote: 1, voisine: { emprise: 'reserve', cote: 3 }, x: 4, z: 2, nx: 1, nz: 0, largeur: 1, hauteur: 2 };
const conduit = { emprise: 'reserve', bas: 0, haut: 3, contour: [{ x: 6, y: 1 }, { x: 6.5, y: 1 }, { x: 6.5, y: 3 }, { x: 6, y: 3 }] };
const route = { portes: [commune], conduits: [conduit], courtines: [], escaliers: [], rayonM: 0.1 };

it('ouvre les deux parements du seuil commun au rez-de-chaussée et conserve le conduit de la voisine', () => {
  const rez = passagesDuCorps(scene, cat, 0, 1.7, route);
  const a = { x: 3, y: 2 }, b = { x: 5, y: 2 }, c = { x: 7, y: 2 };
  expect(rez(() => false)(a, b)).toBe(false);
  expect(rez(() => true)(a, b)).toBe(true);
  expect(rez(() => true)(b, c)).toBe(false);
  expect(passagesDuCorps(scene, cat, 0, 1.7, { ...route, conduits: [] })(() => true)(b, c)).toBe(true);
  expect(passagesDuCorps(scene, cat, 1, 1.7, route)(() => true)(a, b)).toBe(false);
});

it('consulte chaque battant une fois dans l’ordre des portes même si la voisine est la même emprise', () => {
  const autre = { ...commune, id: 'autre', z: 1, voisine: { emprise: 'boutique', cote: 1 } };
  const vues: string[] = [];
  const passe = passagesDuCorps(scene, cat, 0, 1.7, { ...route, portes: [commune, autre] });
  passe((p) => { vues.push(p.id); return true; })({ x: 1, y: 2 }, { x: 2, y: 2 });
  expect(vues).toEqual(['commune', 'autre']);
});

it('ne lit chaque porte et conduit qu’une fois pour toute la rue et jamais à l’étage', () => {
  const emprises = Array.from({ length: 32 }, (_, i) => maison(String(i), 4 * i));
  const rue = { ...scene, emprises };
  let lectures = 0;
  function compter<T>(liste: T[]) {
    return new Proxy(liste, { get(cible, cle, receveur) {
      if (typeof cle === 'string' && /^\d+$/.test(cle)) lectures++;
      return Reflect.get(cible, cle, receveur);
    } });
  }
  const portes = compter(emprises.map(({ id }, i) => ({ ...commune, id, emprise: id, x: 4 * (i + 1), voisine: undefined })));
  const conduits = compter(emprises.map(({ id }) => ({ ...conduit, emprise: id })));
  const trajet = { ...route, portes, conduits };
  passagesDuCorps(rue, cat, 1, 1.7, trajet);
  expect(lectures).toBe(0);
  passagesDuCorps(rue, cat, 0, 1.7, trajet);
  expect(lectures).toBe(portes.length + conduits.length);
});
