/** La place (m) que les ajouts d'une emprise prennent sur son mur, et leurs recouvrements. Des types de `bati.ts`, jamais
 *  ses schémas : le fil de fond qui bâtit une ville (`hotes/immersion/filDuBati.ts`) lit ce fichier. MyEdO/game#7374 */
import type { ajoutDEmpriseSchema, ModeleDApplique, ModeleDeFenetre, ModeleDePorte } from './bati';
import type { z } from 'zod';

type AjoutDEmprise = z.infer<typeof ajoutDEmpriseSchema>;

/** Ce que le dormant d'une porte couvre du mur (m) : de chaque côté du passage, et au-dessus. */
const DORMANTS: Readonly<Record<ModeleDePorte, { cote: number; dessus: number }>> = {
  cintree: { cote: 0.32, dessus: 0.36 }, linteau: { cote: 0.27, dessus: 0.24 }, coupee: { cote: 0.26, dessus: 0.21 }, vitree: { cote: 0.23, dessus: 0.22 },
  panneaux: { cote: 0.44, dessus: 1.11 }, cloutee: { cote: 0.37, dessus: 0.4 }, naine: { cote: 0.4, dessus: 0.42 }, fortune: { cote: 0.25, dessus: 0.19 },
};
/** Les appliques qui couvrent ce qu'elles usent ou condamnent, et celles qui se dressent devant le mur. */
const APPLIQUES_SANS_PLACE: ReadonlySet<ModeleDApplique> = new Set(['barreaux', 'planches', 'vitreBrisee', 'lierre', 'breche', 'fissure', 'colonne', 'arcade', 'ailes', 'voile', 'corne']);

/** Une échauguette où l'on se tient : son plancher et la tête de son mur, son rayon et celui de son dedans, et l'axe de sa ronde devant le mur (m). */
export function corpsDEchauguette({ y, w, h }: { y: number; w: number; h: number }) {
  const bas = y - h / 2, rayon = w / 2.4;
  return { bas, pied: bas + 0.17 * h, tete: bas + 0.56 * h, rayon, dedans: rayon - Math.min(0.16, 0.2 * rayon), axe: 0.35 * rayon };
}
/** La porte (m) d'une échauguette dans le mur qui la porte. */
export const PORTE_D_ECHAUGUETTE = { largeurM: 0.9, hauteurM: 2.1 };

/** L'encombrement d'une porte sur son mur, dormant compris : sa demi-largeur et son sommet (m). */
export const encombrementDePorte = ({ modele, largeurM, hauteurM }: { modele: ModeleDePorte; largeurM: number; hauteurM: number }) =>
  ({ demi: largeurM / 2 + DORMANTS[modele].cote, haut: hauteurM + DORMANTS[modele].dessus });
/** Les ajouts plaqués à un mur, qui ne peuvent s'y recouvrir. */
export type HabillageDeMur = Extract<AjoutDEmprise, { type: 'porteDeFacade' | 'portail' | 'fenetre' | 'volet' | 'lanterne' | 'auvent' | 'enseignePeinte' | 'enseigneSuspendue' | 'banniereMurale' | 'mascaron' | 'etai' | 'cabane' | 'traverse' | 'passageCouvert' | 'porteDeCharge' | 'guichet' }> | (Extract<AjoutDEmprise, { type: 'applique' }> & { modele: 'levage' | 'ancre' | 'crane' | 'toile' | 'cordage' | 'feuillage' | 'tronc' | 'guirlande' });
export const estHabillageDeMur = (a: AjoutDEmprise): a is HabillageDeMur => a.type !== 'boite' && a.type !== 'partiesDuChantier' && a.type !== 'echafaudage' && !(a.type === 'applique' && APPLIQUES_SANS_PLACE.has(a.modele));
/** Ce que l'entourage d'une fenêtre couvre du mur au-delà d'elle (m). */
const ENTOURAGES: Readonly<Record<ModeleDeFenetre, { cote: number; dessous: number; dessus: number }>> = {
  abritee: { cote: 0.34, dessous: 0.2275, dessus: 0.55 }, breteche: { cote: 0.38, dessous: 1.15, dessus: 0.55 },
  pignon: { cote: 0.36, dessous: 0.2275, dessus: 0.95 }, balcon: { cote: 0.42, dessous: 0.92, dessus: 0.105 }, fronton: { cote: 0.31, dessous: 0.2275, dessus: 0.65 },
};
/** La toile d'un auvent, au droit du dormant qui sort le plus du mur, sous son point de pose (m). */
const TOMBEE_AU_DORMANT_M = 0.27;
/** La place de `a` sur son mur (m) : du `bas` au `haut`, à `demi` de part et d'autre de son abscisse, `decalage` près. Le
 *  modèle des fenêtres et celui des auvents sont ceux de sa maison. */
export function encombrementDHabillage(a: HabillageDeMur, { fenetres, auvents }: { fenetres?: ModeleDeFenetre; auvents?: 'bardeaux' }): { bas: number; haut: number; demi: number; decalage?: number } {
  switch (a.type) {
    case 'enseignePeinte': return a.cadre === 'volutes'
      ? { bas: a.y - a.h / 2 - 0.12, haut: a.y + a.h / 2 + 0.72, demi: a.w / 2 + 0.36 }
      : a.cadre === 'fronton'
      ? { bas: a.y - a.h / 2 - 0.24, haut: a.y + a.h / 2 + Math.min(0.55, a.w * 0.2) + 0.41, demi: a.w / 2 + 0.25 }
      : { bas: a.y - a.h / 2 - 0.089, haut: a.y + a.h / 2 + 0.089, demi: a.w / 2 + 0.095 };
    case 'enseigneSuspendue': {
      const traverse = a.y + 0.955 * a.h;
      if (!a.montage) return { bas: a.y, haut: a.y + a.h, demi: 0.0625 };
      const applique = a.montage === 'applique', portee = applique ? a.z - 0.025 : a.z + a.w + 0.045;
      const haut = traverse + Math.min(0.42, 0.4 * Math.max(0, portee)) + 0.08;
      return applique
        ? { bas: a.y, haut: Math.max(haut, a.y + a.h), demi: Math.max(a.w / 2 + 0.04, 0.36 * a.w + 0.0625) }
        : { bas: traverse - 0.08, haut, demi: 0.0625, decalage: -0.032 };
    }
    case 'portail': return { bas: 0, haut: a.hauteurM + 0.243, demi: a.largeurM / 2 + 0.29 };
    case 'porteDeFacade': return { bas: 0, ...encombrementDePorte(a) };
    case 'volet': case 'mascaron': case 'applique': return { bas: a.type === 'applique' && a.modele === 'levage' ? a.y : a.y - a.h / 2, haut: a.y + a.h / 2, demi: a.w / 2 };
    case 'etai': return { bas: 0, haut: a.hauteurM + 0.45, demi: 0.21 };
    case 'porteDeCharge': return { bas: a.y - 0.14, haut: a.y + a.hauteurM, demi: a.largeurM + 0.12 };
    case 'guichet': return { bas: a.y - 0.53, haut: a.y + a.hauteurM + 0.24, demi: a.largeurM / 2 + 0.14 };
    case 'traverse': return { bas: a.y - 0.2, haut: a.y + 0.2, demi: 0.15 };
    case 'passageCouvert': return { bas: 0, haut: a.hauteurM + a.logis + 0.5, demi: a.profondeur / 2 + 0.3 };
    case 'cabane': return { bas: a.y - 0.95 * a.d - 0.1, haut: a.y + a.h + 0.55 * a.d + 0.15, demi: a.w / 2 + 0.2 };
    case 'lanterne': return a.modele === 'cage' ? { bas: a.y - 0.37, haut: a.y + 0.81, demi: 0.26 }
      : a.modele === 'fleuron' ? { bas: a.y - 0.34, haut: a.y + 0.72, demi: 0.22 } : { bas: a.y - 0.27, haut: a.y + 0.6, demi: 0.15 };
    case 'auvent': return auvents ? { bas: a.y - 1.27, haut: a.y + 0.05, demi: a.w / 2 + 0.03 } : { bas: a.y - TOMBEE_AU_DORMANT_M, haut: a.y, demi: a.w / 2 };
    case 'banniereMurale': return { bas: a.y - a.h, haut: a.y + 0.1, demi: a.w / 2 + 0.29 };
    case 'fenetre': {
      if (a.vitrail) return { bas: a.y - a.h / 2 - 0.2, haut: a.y + a.h / 2 + 0.16, demi: a.w / 2 + 0.16 };
      const volet = a.volets === 'ouverts' && fenetres !== 'breteche' ? 0.067 + Math.min(a.w / 2 + 0.05, 0.65) : 0;
      const { cote, dessous, dessus } = fenetres ? ENTOURAGES[fenetres] : { cote: 0.2175, dessous: 0.2275, dessus: 0.105 };
      return { bas: a.y - a.h / 2 - dessous, haut: a.y + a.h / 2 + dessus, demi: a.w / 2 + Math.max(cote, volet) };
    }
  }
}
/** Le recouvrement (m) toléré, dans chaque sens, entre deux habillages. */
const RECOUVREMENT_M = 0.05;
/** Les habillages `a` et `b` de la maison `bati` se recouvrent-ils ? Ils partagent leur côté, et leur étage s'il recule. */
export function seRecouvrent(a: HabillageDeMur, b: HabillageDeMur, bati: { floors: number; story: number; retraitsDeNiveau?: readonly unknown[]; fenetres?: ModeleDeFenetre; auvents?: 'bardeaux' }): boolean {
  const niveau = (o: HabillageDeMur) => bati.retraitsDeNiveau?.length && 'y' in o ? Math.max(0, Math.min(bati.floors - 1, Math.floor(o.y / bati.story))) : 0;
  if (a.cote === undefined || a.cote !== b.cote || niveau(a) !== niveau(b)) return false;
  const e = encombrementDHabillage(a, bati), f = encombrementDHabillage(b, bati);
  return e.demi + f.demi - Math.abs(a.x + (e.decalage ?? 0) - b.x - (f.decalage ?? 0)) > RECOUVREMENT_M
    && Math.min(e.haut, f.haut) - Math.max(e.bas, f.bas) > RECOUVREMENT_M;
}
