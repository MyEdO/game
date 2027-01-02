import { expect, it } from 'vitest';
import { catalogueDeTest } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Emprise } from '../scene';
import { LIVRE_DE_SCENE, TABLE_DU_BANC } from '../sceneCatalogue.testkit';
import { emptyScene } from '../sceneNeuve';
import { EYE_H } from '../relief';
import { contoursDesDecors, decorsDuBati, obstaclesDesDecors, passagesDuCorps, preparerLesDecorsDuBati, releverLesObstacles } from './passagesDuCorps';

const cat = catalogueDeTest(LIVRE_DE_SCENE);
const maison = (id: string, x: number): Emprise => ({
  id, style: { id: 'maison' }, graine: 0,
  contour: [{ x, y: 0 }, { x: x + 4, y: 0 }, { x: x + 4, y: 4 }, { x, y: 4 }],
});
const scene = { ...emptyScene('essai', 12, 8, cat), metresPerTile: 1, emprises: [maison('boutique', 0), maison('reserve', 4)] };
const commune = { id: 'commune', emprise: 'boutique', cote: 1, voisine: { emprise: 'reserve', cote: 3 }, x: 4, z: 2, nx: 1, nz: 0, largeur: 1, hauteur: 2 };
const conduit = { emprise: 'reserve', bas: 0, haut: 3, contour: [{ x: 6, y: 1 }, { x: 6.5, y: 1 }, { x: 6.5, y: 3 }, { x: 6, y: 3 }] };
const route = { portes: [commune], conduits: [conduit], courtines: [], escaliers: [], rayonM: 0.1 };

const mobilier = () => catalogueDeTest({ ...LIVRE_DE_SCENE, 'props.json': [TABLE_DU_BANC] });
const salle = () => ({ ...scene, entities: [2, 5, 8].map((x) => ({
  id: String(x), kind: 'prop' as const, decor: { id: TABLE_DU_BANC.id }, facing: 'N' as const, pos: { x, y: 6 },
})) });

it('retrouve le rez après plusieurs étages et renouvelle les contours avec la scène, le catalogue ou l’œil', () => {
  const lieu = salle(), meubles = mobilier(), rez = decorsDuBati(lieu, meubles).auSol;
  expect(rez).toHaveLength(3);
  for (const z of [1, 2]) expect(contoursDesDecors(lieu, meubles, z, EYE_H)).toEqual([]);
  expect(decorsDuBati(lieu, meubles).auSol).toBe(rez);
  expect(decorsDuBati({ ...lieu }, meubles).auSol).not.toBe(rez);
  expect(contoursDesDecors(lieu, meubles, 0, EYE_H / 2)).not.toBe(rez);
  const retour = decorsDuBati(lieu, meubles).auSol;
  expect(decorsDuBati(lieu, mobilier()).auSol).not.toBe(retour);
});

it('partage les décors restant à projeter entre deux lecteurs et une lecture synchrone', () => {
  const lieu = salle(), meubles = mobilier(), lecture = preparerLesDecorsDuBati(lieu, meubles);
  expect(lecture.next()).toEqual({ done: false, value: 1 });
  expect([...preparerLesDecorsDuBati(lieu, meubles)]).toHaveLength(2);
  expect(lecture.next().done).toBe(true);
  expect(decorsDuBati(lieu, meubles)).toEqual(decorsDuBati(salle(), meubles));
});

it('termine les contours en ordre même après annulation au premier décor', () => {
  const lieu = salle(), meubles = mobilier();
  for (const traites of preparerLesDecorsDuBati(lieu, meubles)) {
    expect(traites).toBe(1);
    break;
  }
  const complet = decorsDuBati(lieu, meubles);
  expect(complet).toEqual(decorsDuBati(salle(), meubles));
  expect([...preparerLesDecorsDuBati(lieu, meubles)]).toEqual([]);
});

it('convertit aussi par étapes les contours déjà projetés, dans l’ordre des décors du relevé', () => {
  const lieu = { ...salle(), metresPerTile: 2, origineDuReleve: { x: 100, z: -30 },
    entities: Array.from({ length: 17 }, (_, i) => ({ ...salle().entities[i % 3], id: String(i) })) };
  const meubles = mobilier(), contours = decorsDuBati(lieu, meubles).auSol;
  const attendus = contours.map((c, i) => ({
    decor: String(i), bas: 0, haut: 0.8, contour: c.map(({ x, y }) => ({ x: 100 + x * 2, y: -30 + y * 2 })),
  }));
  expect(attendus).toHaveLength(17);
  const lecture = releverLesObstacles(lieu, meubles, EYE_H);
  expect(lecture.next().done).toBe(false);
  expect(lecture.next().done).toBe(false);
  expect(lecture.next()).toEqual({ done: true, value: attendus });
  expect(obstaclesDesDecors(lieu, meubles, EYE_H)).toEqual(attendus);
});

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
