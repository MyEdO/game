/** Les postes des habitants au rez-de-chaussée : l'hôte d'immersion n'y montre que qui a la place de s'y tenir. MyEdO/game#7264 */
import { expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { boiteDe, indexDeBoites } from '../../../src/geometry/indexDeBoites';
import { dansLeContour } from '../../../src/geometry/contour';
import { espaceDeLaScene } from '../../../src/noyau/monde/espaceDeLaScene';
import { RAYON_DE_L_OEIL_M } from '../../../src/noyau/monde/relief';
import { reperesDuReleve } from '../../../src/noyau/monde/reperesDuReleve';
import document from '../../../src/scenes/villes/ubersreik.json';
import { lireVille, scenarioDeVille } from '../../../src/scenes/villes/ville';
import habitants from '../releve/habitants.json';
import { reduireAuxAbords } from './abords.testkit';

interface Etape { x: number; z: number; poste?: boolean; solM?: number; assise?: unknown }

/** De quoi (en cases) garder le voisinage d'une maison habitée. */
const VOISINAGE = 4;

const cat = catalogueDuProcessus(), { enScene } = reperesDuReleve((document as never as { scene: Parameters<typeof reperesDuReleve>[0] }).scene);
const postes = (habitants as { id: string; horaires: { tournee?: (string | Etape)[] }[] }[]).flatMap(({ id, horaires }) => horaires.flatMap((h) => h.tournee ?? [])
  .flatMap((e) => (typeof e === 'string' || !e.poste || e.assise || e.solM !== undefined ? [] : [{ habitant: id, p: enScene({ x: e.x, y: e.z }) }])));
const ville = lireVille(reduireAuxAbords(structuredClone(document) as never, postes.map(({ p }) => p), VOISINAGE), cat);
const maisonA = indexDeBoites(ville.secteurs.flatMap(({ id, emprises }) => emprises.map(({ contour }) => [boiteDe(contour), { secteur: id, contour }] as const)), 10);
const parSecteur = new Map<string, typeof postes>();
for (const poste of postes) maisonA(poste.p, poste.p, ({ secteur, contour }) => {
  if (!dansLeContour(poste.p, contour)) return false;
  parSecteur.set(secteur, [...parSecteur.get(secteur) ?? [], poste]);
  return true;
});

it.each([...parSecteur])('%s : chaque habitant posté dans une maison y tient debout', (secteur, postes) => {
  let n = 0;
  const { scene } = scenarioDeVille(ville, secteur).construire(() => `e${n++}`, cat);
  const marche = espaceDeLaScene(scene, cat).pour(RAYON_DE_L_OEIL_M);
  expect(postes.filter(({ p }) => !marche.tient({ ...p, z: 0 }) || !marche.auRez.passe(p, p)).map(({ habitant }) => habitant)).toEqual([]);
});
