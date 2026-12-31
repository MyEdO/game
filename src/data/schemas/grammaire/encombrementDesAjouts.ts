/** La place (m) que les ajouts d'une emprise prennent sur son mur, et leurs recouvrements. Des types de `bati.ts`, jamais
 *  ses schémas : le fil de fond qui bâtit une ville (`hotes/immersion/filDuBati.ts`) lit ce fichier. MyEdO/game#7374 */
import type { ajoutDEmpriseSchema, ModeleDApplique, ModeleDeFenetre, ModeleDePorte } from './bati';
import type { z } from 'zod';

type AjoutDEmprise = z.infer<typeof ajoutDEmpriseSchema>;

/** Ce que le dormant d'une porte couvre du mur (m) : de chaque côté du passage, et au-dessus. */
const DORMANTS: Readonly<Record<ModeleDePorte, { cote: number; dessus: number }>> = {
  cintree: { cote: 0.32, dessus: 0.36 }, linteau: { cote: 0.27, dessus: 0.24 }, coupee: { cote: 0.26, dessus: 0.21 }, vitree: { cote: 0.23, dessus: 0.22 },
  panneaux: { cote: 0.44, dessus: 1.11 }, cloutee: { cote: 0.37, dessus: 0.4 }, naine: { cote: 0.4, dessus: 0.42 }, fortune: { cote: 0.25, dessus: 0.19 }, defoncee: { cote: 0.29, dessus: 0.21 },
};
/** Les appliques qui couvrent ce qu'elles usent ou condamnent, et celles qui se dressent devant le mur. */
const SANS_PLACE = ['barreaux', 'planches', 'porteCondamnee', 'vitreBrisee', 'lierre', 'breche', 'clayonnage', 'trou', 'fissure', 'colonne', 'arcade', 'ailes', 'voile', 'corne', 'pignonNain'] as const satisfies readonly ModeleDApplique[];
const APPLIQUES_SANS_PLACE: ReadonlySet<ModeleDApplique> = new Set(SANS_PLACE);

/** Une échauguette où l'on se tient : son plancher et la tête de son mur, son rayon et celui de son dedans, et l'axe de sa ronde devant le mur (m). */
export function corpsDEchauguette({ y, w, h }: { y: number; w: number; h: number }) {
  const bas = y - h / 2, rayon = w / 2.4;
  return { bas, pied: bas + 0.17 * h, tete: bas + 0.56 * h, rayon, dedans: rayon - Math.min(0.16, 0.2 * rayon), axe: 0.35 * rayon };
}
/** La porte (m) d'une échauguette dans le mur qui la porte. */
export const PORTE_D_ECHAUGUETTE = { largeurM: 0.9, hauteurM: 2.1 };
/** Les appliques où l'on se tient, bâties sur `corpsDEchauguette`. */
type GueriteDeMur = Extract<AjoutDEmprise, { type: 'applique' }> & { modele: 'echauguette' | 'tourelle' };
export const estUneGueriteDeMur = (a: AjoutDEmprise): a is GueriteDeMur => a.type === 'applique' && (a.modele === 'echauguette' || a.modele === 'tourelle');
/** L'étage où ouvre une guérite de mur. */
export const niveauDeLaGuerite = (a: { y: number; w: number; h: number }, story: number) => Math.round(corpsDEchauguette(a).pied / story);
export type Oriel = Extract<AjoutDEmprise, { type: 'oriel' }>;
/** La loge d'un oriel de la maison `bati`, au repère de son côté : son plan de l'un à l'autre bout de son mur, ses étages, son pied, sa tête et la hauteur de sa coiffe (m). */
export function corpsDeLOriel({ niveau, niveaux, w, d }: Pick<Oriel, 'niveau' | 'niveaux' | 'w' | 'd'>, { story, h }: { story: number; h: number }) {
  const demi = w / 2, devant = Math.max(0.55 * demi, demi - 0.8 * d), coiffe = 0.9 * d, pied = niveau * story, tete = Math.min((niveau + niveaux) * story, h - coiffe - 0.1);
  const plan: readonly (readonly [number, number])[] = [[-demi, 0], [-devant, d], [devant, d], [demi, 0]];
  return { plan, coiffe, pied, tete, etages: Array.from({ length: niveaux }, (_, k) => ({ niveau: niveau + k, sol: pied + k * story, plafond: Math.min(pied + (k + 1) * story, tete) })) };
}
/** La baie (m) par où l'on entre dans un oriel, à chacun de ses étages. */
export const baieDeLOriel = ({ w }: Pick<Oriel, 'w'>) => ({ largeurM: w - 0.5, hauteurM: 2.1 });
export type Portique = Extract<AjoutDEmprise, { type: 'portique' }>;
/** Ce que l'appentis d'un portique monte par mètre vers son mur. */
export const MONTEE_DU_PORTIQUE = 0.36;
export type Galerie = Extract<AjoutDEmprise, { type: 'galerie' }>;
/** Les niveaux d'une galerie de la maison `bati` : le bas et le haut de son ouverture dans le mur (m). */
export const etagesDeLaGalerie = ({ niveau, niveaux }: Pick<Galerie, 'niveau' | 'niveaux'>, { floors, story, h }: { floors: number; story: number; h: number }) =>
  Array.from({ length: niveaux }, (_, k) => ({ bas: (niveau + k) * story + 0.06, haut: (niveau + k + 1 < floors ? (niveau + k + 1) * story : h) - 0.44 }));
/** Du plancher d'une galerie à la main courante de son garde-corps (m). */
export const APPUI_DE_GALERIE_M = 0.95;
/** La porte (m) d'une cabane, et l'épaisseur de ses murs. */
export const porteDeCabane = ({ w, h }: { w: number; h: number }) => ({ largeurM: Math.min(0.8, w - 0.4), hauteurM: Math.min(1.9, h - 0.08) });
export const MUR_DE_CABANE_M = 0.1;
/** L'étage où ouvre une cabane, et le plus grand écart (m) de son plancher au sien. */
export const niveauDeLaCabane = ({ y }: { y: number }, story: number) => Math.round(y / story);
export const ECART_DE_CABANE_M = 0.15;
type Passerelle = Extract<AjoutDEmprise, { type: 'passerelle' }>;
/** La porte (m) d'une passerelle, à chacun de ses bouts : de planches, ou cintrée sur un palier de pierre. */
export const porteDePasserelle = ({ matiere }: Pick<Passerelle, 'matiere'>) => (matiere ? { largeurM: 1.5, hauteurM: 2.5 } : { largeurM: 0.9, hauteurM: 2 });
/** L'escalier d'une passerelle : sa largeur, le jour qui l'écarte du mur, et ce qu'il avance pour monter d'un mètre (m). */
const ESCALIER_DE_PASSERELLE = { bois: { largeurM: 1.2, jourM: 0.12, avanceM: 1.05 }, pierre: { largeurM: 1.9, jourM: 0, avanceM: 1.45 } };
/** L'escalier d'une passerelle dont le tablier est à `hauteurM`, au repère de son côté : son pied et sa tête, et sa largeur. */
export function escalierDePasserelle({ x, largeurM: largeur, escalier, matiere }: Pick<Passerelle, 'x' | 'largeurM' | 'escalier' | 'matiere'>, hauteurM: number) {
  if (!escalier) return undefined;
  const { largeurM, jourM, avanceM } = ESCALIER_DE_PASSERELLE[matiere ? 'pierre' : 'bois'], s = escalier === 'droite' ? 1 : -1, z = jourM + largeurM / 2, tete = x + s * largeur / 2;
  return { s, largeurM, pied: { x: tete + s * avanceM * hauteurM, z }, tete: { x: tete, z } };
}

/** L'encombrement d'une porte sur son mur, dormant compris : sa demi-largeur et son sommet (m). */
export const encombrementDePorte = ({ modele, largeurM, hauteurM }: { modele: ModeleDePorte; largeurM: number; hauteurM: number }) =>
  ({ demi: largeurM / 2 + DORMANTS[modele].cote, haut: hauteurM + DORMANTS[modele].dessus });
/** Les ajouts plaqués à un mur, qui ne peuvent s'y recouvrir. */
export type HabillageDeMur = Extract<AjoutDEmprise, { type: 'porteDeFacade' | 'portail' | 'fenetre' | 'volet' | 'lanterne' | 'auvent' | 'enseignePeinte' | 'enseigneSuspendue' | 'banniereMurale' | 'mascaron' | 'etai' | 'cabane' | 'oriel' | 'galerie' | 'portique' | 'traverse' | 'passageCouvert' | 'porteDeCharge' | 'guichet' }> | (Extract<AjoutDEmprise, { type: 'applique' }> & { modele: Exclude<ModeleDApplique, (typeof SANS_PLACE)[number]> });
export const estHabillageDeMur = (a: AjoutDEmprise): a is HabillageDeMur => a.type !== 'boite' && a.type !== 'partiesDuChantier' && a.type !== 'echafaudage' && a.type !== 'passerelle' && a.type !== 'abri' && !(a.type === 'applique' && APPLIQUES_SANS_PLACE.has(a.modele));
/** Ce que l'entourage d'une fenêtre couvre du mur au-delà d'elle (m). */
const ENTOURAGES: Readonly<Record<ModeleDeFenetre, { cote: number; dessous: number; dessus: number }>> = {
  abritee: { cote: 0.34, dessous: 0.2275, dessus: 0.55 }, breteche: { cote: 0.38, dessous: 1.15, dessus: 0.55 },
  pignon: { cote: 0.36, dessous: 0.2275, dessus: 0.95 }, balcon: { cote: 0.42, dessous: 0.92, dessus: 0.105 }, fronton: { cote: 0.31, dessous: 0.2275, dessus: 0.65 }, ogive: { cote: 0.29, dessous: 0.2275, dessus: 0.76 },
};
/** La toile d'un auvent, au droit du dormant qui sort le plus du mur, sous son point de pose (m). */
const TOMBEE_AU_DORMANT_M = 0.27;
/** La place de `a` sur son mur (m) : du `bas` au `haut`, à `demi` de part et d'autre de son abscisse, `decalage` près. Le
 *  modèle des fenêtres et celui des auvents sont ceux de sa maison. */
export function encombrementDHabillage(a: HabillageDeMur, bati: { floors: number; story: number; h: number; fenetres?: ModeleDeFenetre; auvents?: 'bardeaux' }): { bas: number; haut: number; demi: number; decalage?: number } {
  const { fenetres, auvents } = bati;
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
    case 'oriel': { const { pied, tete, coiffe } = corpsDeLOriel(a, bati); return { bas: pied - 0.12 - 0.9 * a.d, haut: tete + coiffe, demi: a.w / 2 + 0.2 }; }
    case 'galerie': { const etages = etagesDeLaGalerie(a, bati); return { bas: etages[0].bas - 0.23, haut: etages[etages.length - 1].haut + 0.24, demi: a.w / 2 + 0.12 }; }
    case 'portique': { const contre = a.hauteurM + 0.36 + MONTEE_DU_PORTIQUE * a.d; return { bas: contre - 0.12, haut: contre + 0.16, demi: a.w / 2 + 0.28 }; }
    case 'lanterne': return a.modele === 'cage' ? { bas: a.y - 0.37, haut: a.y + 0.81, demi: 0.26 }
      : a.modele === 'falot' ? { bas: a.y - 0.22, haut: a.y + 0.44, demi: 0.13 }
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
/** L'habillage `o` se loge-t-il devant la cabane `c`, ou dessous, entre ses jambes de force ? */
const contourneLaCabane = (c: HabillageDeMur, o: HabillageDeMur, { haut, demi }: { haut: number; demi: number }) => c.type === 'cabane'
  && (('z' in o && o.z >= c.z + c.d) || (haut <= c.y - 0.12 && Math.abs(o.x - c.x) + demi <= c.w / 2 - 0.17));
/** Les habillages `a` et `b` de la maison `bati` se recouvrent-ils ? Ils partagent leur côté, et leur étage s'il recule. */
export function seRecouvrent(a: HabillageDeMur, b: HabillageDeMur, bati: { floors: number; story: number; h: number; retraitsDeNiveau?: readonly unknown[]; fenetres?: ModeleDeFenetre; auvents?: 'bardeaux' }): boolean {
  const niveau = (o: HabillageDeMur) => bati.retraitsDeNiveau?.length && 'y' in o ? Math.max(0, Math.min(bati.floors - 1, Math.floor(o.y / bati.story))) : 0;
  if (a.cote === undefined || a.cote !== b.cote || niveau(a) !== niveau(b)) return false;
  const e = encombrementDHabillage(a, bati), f = encombrementDHabillage(b, bati);
  if (contourneLaCabane(a, b, f) || contourneLaCabane(b, a, e)) return false;
  return e.demi + f.demi - Math.abs(a.x + (e.decalage ?? 0) - b.x - (f.decalage ?? 0)) > RECOUVREMENT_M
    && Math.min(e.haut, f.haut) - Math.max(e.bas, f.bas) > RECOUVREMENT_M;
}
