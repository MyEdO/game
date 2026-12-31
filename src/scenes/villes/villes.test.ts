import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { dansLeContour } from '../../geometry/contour';
import { sceneMetresPerTile } from '../../geometry/grid';
import { ajoutsAvales } from '../../noyau/edition/ajoutsAvales';
import { ancreDuDecor } from '../../noyau/monde/footprint';
import { maisonsConfondues } from '../../noyau/monde/batiment/verifications';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import { lireVille } from './ville';

const villes = listerDossier(import.meta.dirname).filter((f) => f.endsWith('.json'))
  .map((fichier): [string, ReturnType<typeof lireVille>] => [fichier, lireVille(JSON.parse(readFileSync(`${import.meta.dirname}/${fichier}`, 'utf8')), catalogueDuProcessus())]);

it.each(villes)('%s : ne pose aucun décor d’un secteur dans une maison d’un autre', (_fichier, { secteurs }) => {
  const pres = indexDeBoites(secteurs.flatMap(({ id: secteur, emprises, batiments = [] }) => emprises.map(({ id, contour }) => [boiteDe(contour), { secteur, id, contour, cave: batiments.some((b) => b.caveM && b.emprises.includes(id)) }] as const)), 10);
  const cat = catalogueDuProcessus(), intrus: string[] = [];
  for (const { id, decors } of secteurs) for (const d of decors) {
    const ancre = ancreDuDecor(d, sceneMetresPerTile(cat['semences-de-scene.json']), cat);
    pres(ancre, ancre, (m) => {
      if (m.secteur !== id && ((d.z ?? 0) >= 0 || m.cave) && dansLeContour(ancre, m.contour)) intrus.push(`${d.id} dans ${m.id}`);
      return false;
    });
  }
  expect(intrus).toEqual([]);
});

it.each(villes)('%s : ne trace pas deux maisons à la même place', (_fichier, { secteurs }) => {
  expect(maisonsConfondues(secteurs.flatMap((q) => q.emprises), sceneMetresPerTile(catalogueDuProcessus()['semences-de-scene.json'])).map(([a, b]) => `${a.id} et ${b.id}`)).toEqual([]);
});

it.each(villes)('%s : ne loge aucun ajout de façade dans une maison voisine', (_fichier, { scene, secteurs }) => {
  const emprises = secteurs.flatMap((q) => q.emprises), repere = { origineDuReleve: scene.origineDuReleve ?? { x: 0, z: 0 }, metresPerTile: sceneMetresPerTile(catalogueDuProcessus()['semences-de-scene.json']) };
  const avales = ajoutsAvales(emprises, repere);
  expect(emprises.flatMap((e) => avales(e).map(({ rang, voisin }) => `${e.id} n° ${rang + 1} dans ${voisin.id}`))).toEqual([]);
});

it('une ville dont deux courbes de niveau se croisent d’un secteur à l’autre ne se lit pas', () => {
  const cat = catalogueDuProcessus();
  const brut = JSON.parse(readFileSync(`${import.meta.dirname}/${villes[0][0]}`, 'utf8'));
  const avec = (x: number) => [0, 1].map((i) => ({ ...brut.secteurs[0], id: `s${i}`, emprises: [], batiments: [], decors: [], courbesDeNiveau: [{ id: `c${i}`, altitudeM: 2, contour: [[0, 0], [10, 0], [10, 10], [0, 10]].map(([u, v]) => ({ x: u + i * x, y: v + i * x })) }] }));
  expect(() => lireVille({ ...brut, secteurs: avec(5) }, cat)).toThrow('Deux courbes de niveau se croisent : c0 et c1.');
  expect(lireVille({ ...brut, secteurs: avec(20) }, cat).secteurs[1].courbesDeNiveau).toHaveLength(1);
});
