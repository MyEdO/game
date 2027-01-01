/**
 * LE CALQUE DE RÉFÉRENCE D'UN PLAN (#830, #3508, #5630) : une planche que l'auteur pose sur le plan qu'il édite pour la
 * décalquer, la couche d'une scène, un plan pour chaque niveau (retour user 2026-07-25), ou la carte du monde du projet.
 * Aide d'auteur, jamais une donnée du projet : aucun export ne la porte, l'hôte la garde chez lui (`CalquesStockes`). Son
 * calage envoie un pixel de l'image sur un point du repère du plan, isotrope (`REPERES_DU_CALQUE`) : la planche reste
 * sur ses cases quand la vue tourne, et un carré de l'image reste carré sur la carte.
 */
import { z } from 'zod';
import '../../lib/zodEnFrancais';
import type { Scene } from '../monde/scene';
import { CADRE, auCadre } from '../routesDuPlan';
import { FORMAT_CALQUES } from '../persistance/formats.generated';
import { advanceCalibration, nearestNode, pointDeLImage, type CalibPoint, type CalibProgress } from './calage';

const calqueSchema = z.strictObject({
  /** La largeur et la hauteur de l'image, en pixels. */
  largeur: z.number().positive(),
  hauteur: z.number().positive(),
  /** De 0 à 1. */
  opacite: z.number().min(0).max(1),
  visible: z.boolean(),
  /** Au-dessus du plan construit, pour décalquer et comparer ; sinon dessous, vu là où rien n'est bâti. */
  dessus: z.boolean(),
  /** Le calage déduit une rotation : une planche scannée de travers. */
  rotation: z.boolean(),
  /** D'un pixel de l'image à un point du repère de son plan (`TraceTransform`). */
  calage: z.strictObject({ tx: z.number(), ty: z.number(), scale: z.number().positive(), rotateDeg: z.number() }),
});

/** Les calques d'un projet tels que l'hôte les garde : `version` vaut `FORMAT_CALQUES` ; `scenes`, par id de scène et
 *  par couche (`String(z)`), le calque ; `carte`, celui de la carte du monde du projet, `null` sans lui. */
const calquesStockesSchema = z.strictObject({
  version: z.string(),
  scenes: z.record(z.string(), z.record(z.string().regex(/^-?\d+$/), calqueSchema)),
  carte: calqueSchema.nullable(),
});

export type CalqueDeReference = z.infer<typeof calqueSchema>;
export type CalquesStockes = z.infer<typeof calquesStockesSchema>;
export type CalquesDuProjet = Omit<CalquesStockes, 'version'>;

/** Aucun calque. */
export const SANS_CALQUE: CalquesDuProjet = { scenes: {}, carte: null };

/** Ce que l'emplacement d'un calque désigne, par sorte de plan : la couche `z` de la scène `sceneId`, ou la carte du
 *  monde du projet, une seule par projet, que son identifiant renommé ne déplace pas. */
interface Emplacements {
  scene: { sceneId: string; z: number };
  carte: Record<never, never>;
}

/** La sorte du plan d'un calque. */
export type SorteDeRepere = keyof Emplacements;

/** L'emplacement d'un calque sur un plan de sorte `K` : cette sorte (`sur`) et ce qui l'y désigne. */
export type EmplacementSur<K extends SorteDeRepere> = { sur: K } & Emplacements[K];

/** L'emplacement d'un calque, sur un plan de chaque sorte (`EmplacementSur`). */
export type EmplacementDuCalque = { [K in SorteDeRepere]: EmplacementSur<K> }[SorteDeRepere];

/** Le repère du calque d'un plan de sorte `K` : le cadre de ce plan, `undefined` s'il n'est plus au projet ; l'origine
 *  où un calque neuf pose son coin haut-gauche ; le nœud que désigne un point du repère au calage ; le point du
 *  repère que désigne un point du pointeur (`PointDeCarte.f`) ; le calque de cet emplacement parmi des calques, et ces
 *  calques, celui de cet emplacement posé, ou retiré s'il est `null`. */
interface RepereDuCalque<K extends SorteDeRepere> {
  cadre(scenes: readonly Scene[], e: Emplacements[K]): { w: number; h: number } | undefined;
  origine: number;
  noeud(p: CalibPoint): CalibPoint;
  versLeRepere(f: CalibPoint): CalibPoint;
  calque(calques: CalquesDuProjet, e: Emplacements[K]): CalqueDeReference | undefined;
  avec(calques: CalquesDuProjet, e: Emplacements[K], calque: CalqueDeReference | null): CalquesDuProjet;
}

/** Le repère du calque par sorte de plan. La scène : ses cases continues (une case centrée sur l'entier,
 *  `PointDeCarte.f`), le coin de la case 0, 0 pour origine, le coin de case le plus proche pour nœud (`nearestNode`).
 *  La carte : son cadre (`CADRE`), aux unités isotropes de son dessin (`auCadre`), sans grille : le nœud est le point
 *  lui-même. */
const REPERES_DU_CALQUE: { readonly [K in SorteDeRepere]: RepereDuCalque<K> } = {
  scene: {
    cadre: (scenes, { sceneId }) => scenes.find((sc) => sc.id === sceneId)?.dimensions,
    origine: -0.5,
    noeud: nearestNode,
    versLeRepere: (f) => f,
    calque: (calques, { sceneId, z }) => calques.scenes[sceneId]?.[String(z)],
    avec: (calques, { sceneId, z }, calque) => {
      const { [String(z)]: _retire, ...autres } = calques.scenes[sceneId] ?? {};
      return { ...calques, scenes: { ...calques.scenes, [sceneId]: calque ? { ...autres, [String(z)]: calque } : autres } };
    },
  },
  carte: {
    cadre: () => CADRE,
    origine: 0,
    noeud: (p) => p,
    versLeRepere: auCadre,
    calque: (calques) => calques.carte ?? undefined,
    avec: (calques, _e, calque) => ({ ...calques, carte: calque }),
  },
};

/** Le repère du calque à l'emplacement `e` (`REPERES_DU_CALQUE`). */
export const repereDu = <K extends SorteDeRepere>(e: EmplacementSur<K>): RepereDuCalque<K> => REPERES_DU_CALQUE[e.sur];

/** Ce que l'auteur règle sur un calque posé. */
export type ReglageDuCalque = Partial<Pick<CalqueDeReference, 'opacite' | 'visible' | 'dessus' | 'rotation'>>;

/** L'opacité d'un calque neuf. */
const OPACITE_NEUVE = 0.6;

/** Le calque neuf d'une image de `largeur` × `hauteur` pixels sur le cadre `cadre` d'un repère : l'image entière dans
 *  le cadre, sans déformation, son coin haut-gauche à l'`origine` du repère, visible, au-dessus, sans rotation. */
export function calqueNeuf(cadre: { w: number; h: number }, origine: number, largeur: number, hauteur: number): CalqueDeReference {
  const scale = Math.min(cadre.w / largeur, cadre.h / hauteur);
  return { largeur, hauteur, opacite: OPACITE_NEUVE, visible: true, dessus: true, rotation: false, calage: { tx: origine, ty: origine, scale, rotateDeg: 0 } };
}

/** Les quatre coins du calque `c` dans le repère de son plan, dans l'ordre haut-gauche, haut-droit, bas-droit,
 *  bas-gauche de l'image. */
export function coinsDuCalque(c: CalqueDeReference): CalibPoint[] {
  return ([[0, 0], [c.largeur, 0], [c.largeur, c.hauteur], [0, c.hauteur]] as const).map(([px, py]) => pointDeLImage(c.calage, px, py));
}

/** Le plan du calque de la couche `z` de la scène `scene` : la hauteur la plus fréquente de ses cases, en mètres, la
 *  plus basse à égalité. */
export function planDuCalque(scene: Scene, z: number): number {
  const compte = new Map<number, number>();
  for (const h of scene.layers.find((l) => l.z === z)?.height ?? [0]) compte.set(h, (compte.get(h) ?? 0) + 1);
  return [...compte].sort(([h1, n1], [h2, n2]) => n2 - n1 || h1 - h2)[0][0];
}

/** Le calage `calage` avancé d'un clic au point `f` du pointeur sur le calque `c` (`advanceCalibration`) : le repère
 *  d'arrivée est celui du plan, `repere`, où `f` se porte (`versLeRepere`) et où un nœud est son `noeud`. */
export const caler = (calage: CalibProgress, c: CalqueDeReference, repere: Pick<RepereDuCalque<SorteDeRepere>, 'noeud' | 'versLeRepere'>, f: CalibPoint) =>
  advanceCalibration(calage, repere.versLeRepere(f), c.calage, repere.noeud, (x, y) => ({ cx: x, cy: y }), c.rotation);

/** Les calques que l'hôte a gardés, `lu`, s'ils sont du format courant et entiers ; `null` sinon. */
export function calquesLus(lu: unknown): CalquesDuProjet | null {
  const passe = calquesStockesSchema.safeParse(lu);
  if (!passe.success || passe.data.version !== FORMAT_CALQUES) return null;
  const { version: _version, ...calques } = passe.data;
  return calques;
}

/** Les calques `calques` dans la forme que l'hôte garde. */
export const calquesAStocker = (calques: CalquesDuProjet): CalquesStockes => ({ version: FORMAT_CALQUES, ...calques });
