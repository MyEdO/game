/**
 * PROFONDEUR d'une `Face` du pivot — UNE résolution matériau → épaisseur MONDE (m), depuis les MÊMES
 * catalogues que la couleur (`couleurDeMatiere`, `./matieres`) : structures (`wallPartDepthM`, par apparence × partie,
 * sur la matière pleine `wallMatterM` ; `uprightCrossM` pour un montant), toiture
 * (`roofFasciaThickM`). Pendant GÉOMÉTRIQUE de la couleur : aucune épaisseur n'est écrite ici, elles
 * vivent toutes en DONNÉE d'apparence, authorées en MÈTRES.
 *
 * `faceQuadsOriented` (`./worldTris`) reçoit cette profondeur en paramètre et décide de la forme du volume
 * (boîte centrée sur le plan médian, croix d'un montant).
 */
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { facadeStructureAppearance, wallPartDepthM } from './structures';
import { largeurDUnMontant, wallMatterM } from './montants';
import type { WallPart } from '../../../data/schemas/structureAppearance.types';
import { roofFasciaThickM, roofMaterial } from './matieres';
import type { Face } from './types';

/** Épaisseur MONDE (m) du volume d'une face, ou `undefined` quand la face reste un PLAN.
 *
 *  Un MONTANT (face à 2 points : poteau, jambage, pilier de surplomb) reçoit la LARGEUR de sa croix par
 *  ce même canal — c'est sa seule dimension libre.
 *
 *  Restent PLATS, et c'est leur morphologie qui le dit — pas une dette :
 *  — `roof:soffite` (`noyau/monde/volume/toits.ts`) : plan OBLIQUE **coplanaire au pan** qu'il prolonge ; lui
 *    donner une épaisseur le décollerait de la couverture qu'il continue ;
 *  — `terrain:wedge` (`noyau/monde/volume/floors.ts`) : plan HORIZONTAL de raccord entre deux nappes — aucun
 *    chant à éclairer, et `faceQuadsOriented` ne volumise que les plans VERTICAUX ;
 *  — les PANS de toit (`N`/`E`/`S`/`O`) et les nappes de sol, pour la même raison.
 *  Seule la planche de rive (`roof:fascia`), verticale et de morphologie de plinthe, prend un volume. */
export function faceDepthM(face: Face, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  // Une face qui porte son dehors ferme déjà un volume (décor volumique, `./propVolumes` ; couronne d'un parcours,
  // `./creneaux`) : lui donner une épaisseur d'arête doublerait sa matière.
  if (face.oriented) return undefined;
  const { domain, id, part } = face.material;
  if (!part) return undefined;
  const app = domain === 'structure' ? facadeStructureAppearance(id, cat) : undefined;
  const montant = largeurDUnMontant(face, wallMatterM(app));
  if (montant !== undefined) return montant;
  if (domain === 'structure') return wallPartDepthM(app!, part as WallPart, wallMatterM(app));
  if (domain === 'roof' && part === 'fascia') return roofFasciaThickM(roofMaterial(id, cat));
  return undefined;
}
