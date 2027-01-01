/** Les places de la ville au rez-de-chaussée d'une maison : l'hôte d'immersion n'y montre que qui a la place de s'y tenir. MyEdO/game#7264 */
import { expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { boiteDe, indexDeBoites } from '../../../src/geometry/indexDeBoites';
import { dansLeContour } from '../../../src/geometry/contour';
import { espaceDeLaScene } from '../../../src/noyau/monde/espaceDeLaScene';
import { RAYON_DE_L_OEIL_M } from '../../../src/noyau/monde/relief';
import { reperesDuReleve } from '../../../src/noyau/monde/reperesDuReleve';
import document from '../../../src/scenes/villes/ubersreik.json';
import { lireVille, scenarioDeVille } from '../../../src/scenes/villes/ville';
import places from '../releve/places.json';

const cat = catalogueDuProcessus(), ville = lireVille(document, cat), { enScene } = reperesDuReleve(ville.scene);
const maisonA = indexDeBoites(ville.secteurs.flatMap(({ id, emprises }) => emprises.map(({ contour }) => [boiteDe(contour), { secteur: id, contour }] as const)), 10);
const parSecteur = new Map<string, { place: string; p: { x: number; y: number } }[]>();
for (const { id, x, z, ...reste } of places) {
  if ('assise' in reste || 'solM' in reste) continue;
  const p = enScene({ x, y: z });
  maisonA(p, p, ({ secteur, contour }) => {
    if (!dansLeContour(p, contour)) return false;
    parSecteur.set(secteur, [...parSecteur.get(secteur) ?? [], { place: id, p }]);
    return true;
  });
}

it.each([...parSecteur])('%s : chaque place dans une maison y laisse tenir debout', (secteur, siennes) => {
  let n = 0;
  const { scene } = scenarioDeVille(ville, secteur).construire(() => `e${n++}`, cat);
  const marche = espaceDeLaScene(scene, cat).pour(RAYON_DE_L_OEIL_M);
  expect(siennes.filter(({ p }) => !marche.tient({ ...p, z: 0 }) || !marche.auRez.passe(p, p)).map(({ place }) => place)).toEqual([]);
});
