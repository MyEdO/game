/**
 * LES ÉLÉMENTS DU VOLUME DU MONDE (#3476) : ce que les builders purs dérivent d'une scène, en espace MONDE (unités de
 * grille continues + mètres), sans caméra ni projection — la géométrie que tout hôte dessine.
 *
 * SENS DES FACES : toute `Face` déclare son régime (`oriented`, requis) — une face de coquille close, comme
 * une paroi ou une contremarche de sol, porte son dehors dans son sens de parcours ; une surface ouverte
 * (nappe de sol, toit, montant) déclare `false` et reçoit alors le régime de la loi d'orientation : normale vers le
 * HAUT si elle est horizontale, vers l'EXTÉRIEUR de la carte si elle est verticale (`orienterPoly`,
 * `./worldTris.ts`).
 */
import type { CellSide, FacadeFeature } from '../scene';
import type { MaterialRef } from '../../../data/schemas/materials.types';

/** Point MONDE : (x,y) en unités de GRILLE continues (coins de case à ±0.5), `h` en MÈTRES.
 *  Jamais de rotation ni d'écran ici — la conversion monde le porte en mètres : `{ x·mpt, y·mpt, h }`
 *  (`faceQuadsOriented`, `./worldTris.ts`). */
export interface GP {
  x: number;
  y: number;
  h: number;
}

export interface Face {
  poly: GP[];
  material: MaterialRef;
  architectureFeatureId?: string;
  architectureFeatureKind?: FacadeFeature['kind'];
  /** Arête de la case qui porte la face (relief/wedge/mur) — la cuisson en dérive la normale sans
   *  re-scanner la scène. */
  side?: CellSide;
  /** REQUIS — chaque producteur DÉCLARE le régime de sa face, le compilateur refuse l'oubli.
   *  `true` : le SENS DE PARCOURS du polygone porte déjà le DEHORS du volume que la face ferme
   *  (`noyau/monde/volume/propVolumes.ts` : chaque primitive sort tournée vers son dehors ; `./floors`, `./pente` :
   *  une paroi vers la voisine plus basse, une contremarche vers sa marche basse) ; un consommateur qui
   *  a besoin d'une normale la prend TELLE QUELLE (`faceQuadsOriented`, `./worldTris.ts`).
   *  `false` : surface OUVERTE, sans convention de sens (nappe de sol, toit, montant) — le consommateur
   *  l'oriente lui-même, et le régime déclaré de ces faces est l'heuristique de la LOI D'ORIENTATION
   *  (vers le HAUT si horizontale, vers l'EXTÉRIEUR de la carte si verticale,
   *  `orienterPoly`, `./worldTris.ts`). */
  oriented: boolean;
  /** Id de l'ENTITÉ de scène dont la face vient (décor volumique, `noyau/monde/volume/propVolumes.ts`) — ce que
   *  le picking résout une fois la face fondue dans la géométrie commune du monde. */
  entId?: string;
}

/** Élément à FACES (géométrie monde) : un toit. */
export interface RoofEl {
  kind: 'roof';
  /** Clé STABLE d'identité MONDE. */
  key: string;
  /** Case d'ancrage. `z` = INDEX DE COUCHE (tri de profondeur), découplé de la hauteur métrique. */
  cell: { x: number; y: number; z: number };
  /** La nappe est au-dessus de l'espace où se tient un allié : elle se lève. */
  roofOccupied: boolean;
  /** Relations stables d'une masse architecturale authorée. Absentes sur un `RoofEl` construit à la main. */
  bodyId?: string;
  sectionId?: string;
  panId?: string;
  roomZoneIds?: string[];
  profile?: 'gable' | 'hip' | 'shed' | 'flat';
  ridge?: 'x' | 'y';
  pitch?: number;
  /** ALTITUDE (m) du bord bas de la nappe — l'index de couche `cell.z` désigne un étage, pas une
   *  hauteur (le plancher porte du relief). */
  eaveHeightM: number;
  /** Cellules exactes de l'empreinte, triées par y puis x. */
  cells: { x: number; y: number }[];
  /** Matériau de couverture (id `RoofMaterialDef`) : ses teintes se résolvent par `part` (`couleurDeMatiere`, `./matieres.ts`). */
  material: string;
  /** PANS CONTINUS : UNE face par pan (plane 'slope', part = orientation N/E/S/O de la pente
   *  DESCENDANTE), jamais une nappe par cellule. Le VOLUME de l'avant-toit ajoute, par égout, une face
   *  `part:'soffite'` (débord coplanaire) et une face `part:'fascia'` (planche de rive verticale, sombre)
   *  — teintées depuis la def du matériau (`soffite`/`fascia`). */
  faces: Face[];
}
