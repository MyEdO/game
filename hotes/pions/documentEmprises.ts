import { sceneMetresPerTile } from '../../src/geometry/grid';
import type { preparerVilleDuCommun } from '../../src/hote/partieDuCommun';
import type { OperationsDuTrace } from '../../src/hote/traceDeVille';
import type { VueDeLOeil } from '../immersion/immersion';

/** Les types du tracé, tirés des signatures de ses opérations. */
export type Emprise = ReturnType<OperationsDuTrace['creerEmprise']>;
export type Batiment = Parameters<OperationsDuTrace['interieurDuTrace']>[1];
export type Decor = SecteurLu['decors'][number];
export type PointTrace = Parameters<OperationsDuTrace['creerEmprise']>[1][number];
export type ModeleDeTrace = Parameters<OperationsDuTrace['creerEmprise']>[3];
export type RepereTrace = Parameters<OperationsDuTrace['creerEmprise']>[2];
export type GuideTrace = Parameters<OperationsDuTrace['guiderPoint']>[2];
export type SegmentTrace = ReturnType<OperationsDuTrace['segmentsDeToit']>[number];
export type TourelleDeToit = NonNullable<Parameters<OperationsDuTrace['modifierTourelle']>[3]>;
type VilleDuCommun = ReturnType<typeof preparerVilleDuCommun>;
type JeuDuNoyau = ReturnType<ReturnType<VilleDuCommun['ouvrir']>['etat']>;
type SecteurLu = VilleDuCommun['ville']['secteurs'][number];
/** Un secteur de la ville tel que l'Atelier le tient : le secteur lu, ses emprises validées. */
export type SecteurTrace = Omit<SecteurLu, 'emprises'> & { emprises: Emprise[] };

type PointDuReleve = { x: number; z: number };

export interface PlanDuReleve {
  /** Le plan du livre, absent d'une construction sans plan local : l'Atelier s'ouvre alors sans fond. */
  url?: string;
  /** Coordonnées en mètres des centres de pixels. En SVG, l’origine est le coin supérieur gauche du premier pixel. */
  pixelVersMonde: [[number, number, number], [number, number, number]];
  centre: PointDuReleve;
  largeur: number;
  fortifications?: {
    id: string; nom: string; repere: 'monde-xz-metres';
    ouvrages: { id: string; type: 'tour' | 'tour-de-treuil' | 'corps-de-garde'; acces: PointDuReleve[]; contour: PointDuReleve[] }[];
    liaisons: { type: 'passage' | 'chenal' | 'acces' | 'ronde' | 'herse' | 'chaine'; de: string; vers: string; axe: PointDuReleve[] }[];
  }[];
}

type Dimensions = { w: number; h: number };
const centreDuPlan = ({ w, h }: Dimensions) => ({ x: (w - 1) / 2, y: (h - 1) / 2 });

export function vuesDuPlan(scene: NonNullable<JeuDuNoyau['scene']>, depart: { x: number; y: number }, aspect: number): VueDeLOeil[] {
  const { w, h } = scene.dimensions;
  const champDeg = 60;
  const portee = sceneMetresPerTile(scene) * Math.max(h, w / (aspect || 1));
  const oeilM = 1.1 * portee / (2 * Math.tan(champDeg * Math.PI / 360));
  return [
    { nom: 'À pied', regard: 'immersion', case: depart, lacet: 0, tangage: 5 },
    { nom: 'Vue du dessus', regard: 'immersion', case: centreDuPlan(scene.dimensions), lacet: 0, tangage: -90, champDeg, oeilM },
  ];
}

export function fondDuPlan(plan: PlanDuReleve | undefined, { origineDuReleve: o, metresPerTile: m }: RepereTrace, dimensions: Dimensions) {
  if (!plan) return { centre: centreDuPlan(dimensions), largeur: dimensions.w, url: undefined, matrice: undefined, fortifications: undefined };
  const [[a, c, e], [b, d, f]] = plan.pixelVersMonde;
  const projeter = ({ x, z }: PointDuReleve) => ({ x: (x - o.x) / m, y: (z - o.z) / m });
  return {
    url: plan.url, matrice: [a / m, b / m, c / m, d / m, (e - (a + c) / 2 - o.x) / m, (f - (b + d) / 2 - o.z) / m],
    centre: projeter(plan.centre), largeur: plan.largeur / m,
    fortifications: plan.fortifications?.map(({ id, nom, ouvrages, liaisons }) => ({
      id, nom,
      ouvrages: ouvrages.map(({ type, contour, acces }) => ({ type, contour: contour.map(projeter), acces: acces.map(projeter) })),
      liaisons: liaisons.map(({ type, axe }) => ({ type, axe: axe.map(projeter) })),
    })),
  };
}

/** Le tracé de la ville lue `ville`, ouverte en `jeu` : son repère, ses secteurs, chacun formé une fois de ses
 *  emprises validées (`lireEmprises`, sur toutes à la fois, pour les liaisons d'un secteur à l'autre), et le modèle des
 *  nouveaux murs, sa première maison marchande à repère, ou `empriseNeuve` sans elle. */
export function traceDeLaVille(jeu: JeuDuNoyau, ville: VilleDuCommun['ville'], lireEmprises: OperationsDuTrace['lireEmprises'], empriseNeuve: ModeleDeTrace) {
  const scene = jeu.scene!;
  const repere = { origineDuReleve: scene.origineDuReleve ?? { x: 0, z: 0 }, metresPerTile: sceneMetresPerTile(scene) };
  const emprises = lireEmprises(ville.secteurs.flatMap((s) => s.emprises), repere, jeu.catalogue);
  let rang = 0;
  const secteurs: SecteurTrace[] = ville.secteurs.map((secteur) => ({ ...secteur, emprises: emprises.slice(rang, rang += secteur.emprises.length) }));
  const modeleInitial: ModeleDeTrace = emprises.find((e) => e.batisseur?.type === 'maisonMarchande' && e.repere) ?? empriseNeuve;
  return { repere, secteurs, modeleInitial };
}

export function vuesDuTrace(e: Emprise, { metresPerTile: m }: RepereTrace, aspect: number): VueDeLOeil[] {
  const xs = e.contour.map((p) => p.x), ys = e.contour.map((p) => p.y);
  const x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2;
  let rayon = Math.max(...e.contour.map((p) => Math.hypot(p.x - x, p.y - y))) * m;
  let h = e.batisseur?.type === 'cloture' ? e.batisseur.h
    : e.batisseur?.type === 'monument' ? Math.max(...e.batisseur.volumes.map((v) => v.y + (v.type === 'etendard' || v.type === 'trompe' ? 0 : v.h) + (v.type === 'tour' ? v.flecheM ?? 0 : 0)))
    : e.batisseur && 'h' in e.batisseur ? e.batisseur.h + e.batisseur.rise : (e.levels ?? 1) * (e.hauteurDEtageM ?? 3) + 3;
  if (e.batisseur?.type === 'maisonMarchande') {
    for (const t of e.batisseur.tourelles ?? []) {
      rayon = Math.max(rayon, Math.hypot(t.x - x, t.y - y) * m + 1.2 * t.rayonM);
      h = Math.max(h, e.batisseur.h + t.futM + t.flecheM);
    }
  }
  const distance = Math.max(8, rayon * 1.4 / Math.min(1, aspect || 1), h);
  const vues: VueDeLOeil[] = [];
  for (const sens of [1, -1]) {
    const lacet = sens === 1 ? 30 : 210;
    const cas = (d: number) => ({ x: x - sens * 0.5 * d / m, y: y + sens * Math.sqrt(0.75) * d / m });
    vues.push({ nom: sens === 1 ? 'Survol' : 'Autre versant', regard: 'immersion', case: cas(distance), lacet, tangage: -45, oeilM: distance + h / 2 });
    if (sens === 1) vues.push({ nom: 'À pied', regard: 'immersion', case: cas(rayon + 3), lacet, tangage: 15 });
  }
  return vues;
}
