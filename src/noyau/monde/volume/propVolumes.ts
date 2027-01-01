/**
 * COMPILATION VOLUMIQUE d'un décor — la recette locale d'un `PropData` (`volume.primitives`) devient
 * des `Face[]` du pivot, en espace MONDE. PUR au sens le plus strict du builder : ni scène, ni caméra,
 * ni React, ni store, ni `three` ne sont importés ici — l'appelant apporte le type de décor et son
 * ANCRAGE (point monde, cap, altitude du pied), d'où qu'il vienne ; `facesDuDecor` le lit au catalogue par sa ref.
 *
 * REPÈRE ET UNITÉS : la recette est authorée dans le repère LOCAL du type, en MÈTRES sur les trois axes
 * (origine à l'ancre, `hM` au-dessus du pied, cf. la RÈGLE D'UNITÉ de `data/schemas/props.types.ts`). Le monde,
 * lui, est en CASES : ce builder est la PREMIÈRE des deux coutures qui traduisent, par DIVISION du plan
 * par le `metresPerTile` de la scène (`mpt`) — la seconde est la résolution d'assise
 * (`noyau/monde/seating.ts`). La hauteur, elle, est métrique des deux côtés : rien à diviser.
 * Le cap (défaut `S` chez l'appelant) fait tourner la recette UNE fois autour de l'origine locale ;
 * `baseHeightM` s'ajoute UNE fois à chaque hauteur.
 *
 * GÉOMÉTRIE : les polygones locaux d'une primitive viennent de `polygonesDePrimitive`
 * (`data/schemas/props.types.ts`), leur SEULE définition — celle même que `validatePropCatalog` vérifie en
 * coquille close. Ce module n'y ajoute qu'une transformation rigide : rotation au cap, translation à
 * l'ancre, montée au pied.
 *
 * ORIENTATION : chaque polygone sort tourné vers le DEHORS de la primitive qui le porte, dans la
 * convention du rendu (`(x, y, h) → three (X, Y, Z) = (x, h, y)`, `noyau/monde/volume/worldTris:gpToWorld`),
 * et le DÉCLARE par `Face.oriented` — le volume du monde (`trianglesOrientes`, `./worldTris`) garde ce
 * sens tel quel au lieu de le re-dériver du centre de la carte.
 */
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { capVolumique, polygonesDePrimitive, rotationDuDecor, type PropData, type PropPrimitive } from '../../../data/schemas/props.types';
import type { Dir4, Dir8 } from '../../../geometry/dir8';
import type { Face, GP } from './types';

/** ANCRAGE d'une recette dans le monde : le point (fractionnaire, en cases) où son origine locale se
 *  pose, le cap qui la tourne, l'altitude métrique de son pied, et l'entité qui la porte quand il y en
 *  a une — une feature de façade ou un ornement de bâtiment n'en a aucune (`entId` absent : rien à
 *  désigner au pointeur). */
export interface AncrageVolume {
  ancre: { x: number; y: number };
  /** Cap CARDINAL du décor — le type refuse la diagonale (cf. `Dir4`, #1680 ligne 3). */
  facing: Dir4;
  /** Les degrés horaires dont il tourne au-delà de ce cap. */
  biaisDeg?: number;
  /** Combien de fois la taille de la recette il prend, depuis son pied. */
  echelle?: number;
  /** Altitude métrique du PIED de la recette (surface de la case + surélévation déclarée). */
  baseHeightM: number;
  entId?: string;
}

/**
 * Les faces MONDE d'un décor volumique, de la recette locale posée à son cap, à son ancre et sur `baseHeightM`,
 * servent au rendu et à la prise selon l'hôte.
 * L'ancre est un point MONDE quelconque — le centre d'une case pour un prop d'entité, un point
 * fractionnaire d'arête pour une feature de façade, le milieu d'une empreinte pour un ornement de
 * faîte : la recette y subit la MÊME translation rigide. Chaque face porte le matériau de sa primitive
 * (`domain: 'prop'`) et, s'il y en a un, l'id de l'ENTITÉ sur lequel le picking la résout une fois
 * fondue dans la géométrie commune.
 * `mpt` est un paramètre DISTINCT de l'ancrage : une ancre est un point, un cap et un pied — l'échelle
 * de la scène n'en fait pas partie.
 */
export function buildPropVolumes(prop: PropData, ancrage: AncrageVolume, mpt: number): Face[] {
  const verser = poseDesFaces(ancrage, mpt, polygonesDePrimitive);
  const out: Face[] = [];
  for (const primitive of prop.volume.primitives) verser(primitive, out);
  return out;
}

/** Un parcours de décors partage leurs polygones locaux et garde les faces de chaque primitive séparées. */
export function volumesParPrimitive() {
  const locaux = new Map<PropPrimitive, ReturnType<typeof polygonesDePrimitive>>();
  const lire = (p: PropPrimitive) => locaux.get(p) ?? locaux.set(p, polygonesDePrimitive(p)).get(p)!;
  return (prop: PropData, ancrage: AncrageVolume, mpt: number): Face[][] => {
    const verser = poseDesFaces(ancrage, mpt, lire);
    return prop.volume.primitives.map((primitive) => verser(primitive, []));
  };
}

function poseDesFaces(ancrage: AncrageVolume, mpt: number, lire: typeof polygonesDePrimitive) {
  const { ancre, baseHeightM, entId, echelle = 1 } = ancrage;
  const tourner = rotationDuDecor(ancrage);
  return (primitive: PropPrimitive, out: Face[]) => {
    const material = { domain: 'prop' as const, id: primitive.material };
    for (const poly of lire(primitive)) {
      const monde: GP[] = poly.map((p) => {
        const [rx, ry] = tourner(echelle * p.xM / mpt, echelle * p.yM / mpt);
        return { x: ancre.x + rx, y: ancre.y + ry, h: baseHeightM + echelle * p.hM };
      });
      out.push({ poly: monde, material, oriented: true, ...(entId ? { entId } : {}) });
    }
    return out;
  };
}

/** Les faces MONDE du décor de type `ref` posé par `ancrage`, au cap demandé (défaut : son cap d'identité,
 *  `capVolumique`) ; `null` quand il ne se dessine pas en volume : un type que le catalogue ne résout pas (#877), ou un cap
 *  que la recette refuse. La SEULE décision volume ou non d'un décor, que lisent le volume du monde des hôtes et
 *  l'émetteur de décor du rendu web. */
export function facesDuDecor(
  ref: string | undefined,
  ancrage: Omit<AncrageVolume, 'facing'> & { facing?: Dir8 },
  mpt: number,
  cat: Catalogue = catalogueDuProcessus(),
): Face[] | null {
  const resolu = decorEnVolume(ref, ancrage.facing, cat);
  return resolu && buildPropVolumes(resolu.prop, { ...ancrage, facing: resolu.cap }, mpt);
}

/** Le type de décor `ref` et son cap cardinal résolu (`capVolumique`) depuis `facing`, quand il se dessine en volume ;
 *  `null` sinon (`facesDuDecor`). PUR. */
export function decorEnVolume(
  ref: string | undefined,
  facing: Dir8 | undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { prop: PropData; cap: Dir4 } | null {
  const prop = entreeDe('props', ref, cat);
  const cap = capVolumique(facing);
  return prop && cap ? { prop, cap } : null;
}
