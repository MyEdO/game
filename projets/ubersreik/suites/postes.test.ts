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

interface Etape { x: number; z: number; poste?: boolean; solM?: number; assise?: unknown }

const cat = catalogueDuProcessus(), ville = lireVille(document, cat), { enScene } = reperesDuReleve(ville.scene);
const maisonA = indexDeBoites(ville.secteurs.flatMap(({ id, emprises }) => emprises.map(({ contour }) => [boiteDe(contour), { secteur: id, contour }] as const)), 10);
const parSecteur = new Map<string, { habitant: string; p: { x: number; y: number } }[]>();
for (const { id, horaires } of habitants as { id: string; horaires: { tournee?: (string | Etape)[] }[] }[]) for (const e of horaires.flatMap((h) => h.tournee ?? [])) {
  if (typeof e === 'string' || !e.poste || e.assise || e.solM !== undefined) continue;
  const p = enScene({ x: e.x, y: e.z });
  maisonA(p, p, ({ secteur, contour }) => {
    if (!dansLeContour(p, contour)) return false;
    parSecteur.set(secteur, [...parSecteur.get(secteur) ?? [], { habitant: id, p }]);
    return true;
  });
}

it.each([...parSecteur])('%s : chaque habitant posté dans une maison y tient debout', (secteur, postes) => {
  let n = 0;
  const { scene } = scenarioDeVille(ville, secteur).construire(() => `e${n++}`, cat);
  const marche = espaceDeLaScene(scene, cat).pour(RAYON_DE_L_OEIL_M);
  expect(postes.filter(({ p }) => !marche.tient({ ...p, z: 0 }) || !marche.auRez.passe(p, p)).map(({ habitant }) => habitant)).toEqual([]);
});
