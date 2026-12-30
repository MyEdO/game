/** Les ajouts de façade qu'une maison voisine avale : personne ne les voit de la rue, et ils encombrent son dedans. MyEdO/game#7949 */
import { dansLeContour } from '../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../geometry/indexDeBoites';
import type { RepereTrace } from '../monde/bati/tracerEmprise';
import { reperesDuReleve } from '../monde/reperesDuReleve';
import type { Emprise } from '../monde/scene';
import { facadesDuTrace } from './meublesDuTrace';

/** À quelle distance (m) du mur un ajout qui tombe chez le voisin est perdu, et le pas (m) dont se suit une traverse. */
const DEVANT_LE_MUR_M = 0.3, PAS_D_UNE_TRAVERSE_M = 0.5;
/** Le côté (cases) d'une cellule où se rangent les maisons. */
const CELLULE = 8;

/** Le rang de chaque ajout d'une emprise qu'une des `maisons` avale, et cette maison. Une traverse s'y perd aussi en chemin ; son bout, au mur d'en face, y touche. */
export function ajoutsAvales(maisons: readonly Emprise[], rep: RepereTrace) {
  const pres = indexDeBoites(maisons.map((v) => [boiteDe(v.contour), v] as const), CELLULE), { enScene } = reperesDuReleve(rep);
  return (e: Emprise): { rang: number; voisin: Emprise }[] => {
    if (!e.ajouts?.length) return [];
    const murs = facadesDuTrace(e, rep, 0);
    return e.ajouts.flatMap((ajout, rang) => {
      const mur = typeof ajout.cote === 'number' ? murs[ajout.cote] : undefined;
      if (!mur || !('x' in ajout && 'y' in ajout)) return [];
      const { x, y } = ajout, loin = ajout.type === 'traverse' ? ajout.portee - PAS_D_UNE_TRAVERSE_M : DEVANT_LE_MUR_M;
      for (let d = DEVANT_LE_MUR_M; d <= Math.max(loin, DEVANT_LE_MUR_M); d += PAS_D_UNE_TRAVERSE_M) {
        const p = enScene({ x: mur.x + mur.nz * x + mur.nx * d, y: mur.z - mur.nx * x + mur.nz * d });
        let voisin: Emprise | undefined;
        if (pres(p, p, (v) => { voisin = v; return v.id !== e.id && v.batisseur?.type === 'maisonMarchande' && y < v.batisseur.h && dansLeContour(p, v.contour); })) return [{ rang, voisin: voisin! }];
      }
      return [];
    });
  };
}

/** Les `emprises` sans les ajouts qu'une autre avale ; celles qui n'en perdent aucun restent les mêmes. */
export function sansAjoutsAvales(emprises: readonly Emprise[], rep: RepereTrace): Emprise[] {
  const avales = ajoutsAvales(emprises, rep);
  return emprises.map((e) => {
    const perdus = new Set(avales(e).map(({ rang }) => rang));
    if (!perdus.size) return e;
    const suite = { ...e, ajouts: e.ajouts!.filter((_, i) => !perdus.has(i)) };
    if (!suite.ajouts.length) delete (suite as Emprise).ajouts;
    return suite;
  });
}
