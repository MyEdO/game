/** CE QU'UNE VILLE PUBLIE DE SES GENS : ses rues, ses locaux et leurs places, et qui y vit. Calculé avec son bâti, jamais en jeu. PUR. MyEdO/game#8166 */
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import type { Peuplement } from '../../../data/schemas/defs-scenes/peuplement';
import { dansLeContour } from '../../../geometry/contour';
import { boiteDe } from '../../../geometry/indexDeBoites';
import { auMillieme } from '../../../lib/auMillieme';
import { deposerLeBati, espaceDeLaScene, type BatiDeLaScene } from '../espaceDeLaScene';
import { RAYON_DE_L_OEIL_M } from '../relief';
import { reperesDuReleve } from '../reperesDuReleve';
import type { Scene } from '../scene';
import type { HabitantDeVille, LocalDeVille, PointDeVille, UsageDePlace } from './gens';
import { locauxDeLaVille, type PlacePosee } from './locaux';
import { defautsDesGens, peupler, type LiensDeFiche, type VilleAPeupler } from './peupler';
import { releverLesRues, type TrameDesRues } from './rues';

/** Le pas (m) des points d'un tablier, de combien (m) un chemin en sort avant la rue, et une cote (m) au-dessus de tout pont. */
const PAS_DU_TABLIER_M = 4, HORS_DE_LA_RAMPE_M = 1.5, CIEL_M = 1000;

/** Une place d'un local, telle qu'elle se sert : au relevé (m), la cote de son plancher, la hauteur du siège ou du lit au-dessus de lui, et le cap, en degrés horaires du nord. */
export type PlaceServie = readonly [x: number, z: number, solM: number, hautM: number, lacet: number];
export interface LocalServi extends LocalDeVille { places: Partial<Record<UsageDePlace, PlaceServie[]>> }
/** Les gens d'une ville et leurs lieux, servis avec elle, et le peuplement dont ils viennent. */
export interface GensServis { peuplement: Peuplement; rues: TrameDesRues; locaux: LocalServi[]; gens: HabitantDeVille[] }

/** Une ville bâtie, son peuplement, et ce qu'en disent ses fiches, son guide et sa carte. */
export interface VilleAPublier {
  scene: Scene;
  bati: BatiDeLaScene;
  cat: Catalogue;
  secteurs: readonly { id: string; emprises: readonly { id: string }[] }[];
  peuplement: Peuplement;
  fiches: readonly LiensDeFiche[];
  adresses: readonly { id: string; position: PointDeVille; lieu?: string }[];
  effectifs: VilleAPeupler['effectifs'];
}

const servir = (places: readonly PlacePosee[]): LocalServi['places'] => places.reduce<LocalServi['places']>((servies, { usage, x, z, solM, hautM, lacet }) => {
  (servies[usage] ??= []).push([auMillieme(x), auMillieme(z), auMillieme(solM), auMillieme(hautM), lacet]);
  return servies;
}, {});

/** Les gens de la ville, et ceux que ses ateliers n'ont pu prendre. Lève sur un défaut (`defautsDesGens`) : elle ne se publie pas. */
export function publierLesGens({ scene, bati, cat, secteurs, peuplement, fiches, adresses, effectifs }: VilleAPublier): GensServis & { sansAtelier: string[] } {
  deposerLeBati(scene, cat, bati);
  const espace = espaceDeLaScene(scene, cat), marche = espace.pour(RAYON_DE_L_OEIL_M), { enScene, enReleve } = reperesDuReleve(scene);
  const quartiers = new Map(peuplement.quartiers.flatMap((q) => q.secteurs.map((s) => [s, q.id] as const)));
  const quartierDe = new Map(secteurs.flatMap(({ id, emprises }) => { const q = quartiers.get(id); return q === undefined ? [] : emprises.map((e) => [e.id, q] as const); }));
  const contours = (scene.emprises ?? []).flatMap(({ id, contour }) => { const quartier = quartierDe.get(id); return quartier === undefined ? [] : [{ quartier, contour: contour.map(enReleve) }]; });
  /** Le quartier de la maison où tombe `p`, sinon de la plus proche. */
  const quartierAu = ({ x, z }: PointDeVille): string => {
    const loin = (contour: readonly { x: number; y: number }[]) => (dansLeContour({ x, y: z }, contour) ? 0 : Math.min(...contour.map((a) => Math.hypot(a.x - x, a.y - z))));
    return contours.map(({ quartier, contour }) => ({ quartier, d: loin(contour) })).reduce((a, b) => (b.d < a.d ? b : a)).quartier;
  };
  const poses = locauxDeLaVille({
    scene, bati, cat, quartierDe: (emprise) => quartierDe.get(emprise), adresses,
    solSous(p, niveau) { const la = { ...enScene({ x: p.x, y: p.z }), z: niveau }; return marche.tient(la) ? espace.coteDe(la) : null; },
  });
  const locaux = poses.map(({ local }) => local), quartiersDits = new Set(peuplement.quartiers.map((q) => q.id));
  const ville: VilleAPeupler = {
    peuplement, locaux, fiches, effectifs: effectifs.filter(({ lieu }) => quartiersDits.has(lieu)),
    adresses: new Map(adresses.map(({ id, position, lieu }) => [id, { ...position, quartier: lieu !== undefined && quartiersDits.has(lieu) ? lieu : quartierAu(position) }])),
  };
  const peuplee = peupler(ville), defauts = defautsDesGens(ville, peuplee);
  if (defauts.length) throw new Error(`${peuplement.id} ne se publie pas :\n${defauts.join('\n')}`);
  const { x0, y0, x1, y1 } = boiteDe([{ x: espace.bornes.x0, y: espace.bornes.y0 }, { x: espace.bornes.x1, y: espace.bornes.y1 }].map(enReleve)), auSol = (p: PointDeVille) => enScene({ x: p.x, y: p.z });
  /** Le tablier d'un pont, d'une rue à l'autre. */
  const tabliers = (scene.pontons ?? []).filter((p) => p.pont).map(({ passerelle }) => {
    const [a, b] = [passerelle[0], passerelle[passerelle.length - 1]], long = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(long / PAS_DU_TABLIER_M);
    return Array.from({ length: n + 3 }, (_, i) => {
      const t = Math.min(1 + HORS_DE_LA_RAMPE_M / long, Math.max(-HORS_DE_LA_RAMPE_M / long, (i - 1) / n)), p = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      return { ...p, pontM: auMillieme(espace.solSous(auSol(p), CIEL_M) ?? 0) };
    });
  });
  const rues = releverLesRues({ x0, z0: y0, x1, z1: y1 }, (p) => marche.tient({ ...auSol(p), z: 0 }), (de, vers) => marche.trajet({ ...auSol(de), z: 0 }, auSol(vers))?.z === 0, tabliers);
  return { peuplement, rues, locaux: poses.map(({ local, places }) => ({ ...local, places: servir(places) })), gens: peuplee.gens, sansAtelier: peuplee.sansAtelier };
}
