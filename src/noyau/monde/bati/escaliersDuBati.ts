import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../../geometry/contour';
import { CONTREMARCHE_M, EYE_H, RAYON_DE_L_OEIL_M } from '../relief';
import type { Emprise, Scene } from '../scene';
import { emprisesDuBati, planAuNiveau, type Emprise3 } from './angles';
import { battantDePorte, distanceAuDebattement, vantauxDePorte } from './charniere';
import type { AtelierDeBati } from './atelier';
import { combleDuPlan, type Bord, type Comble, interieursDesTourelles, MARGE_M, MARGE_SOUS_TOIT_M, trajetLibre } from './combleHabitable';
import { toursDeLEnceinte } from './enceinte';
import { lotDe } from './lot';
import { poserVis, profilDeTour, type VisExterieure } from './visExterieure';
import type { PorteDuBati } from './portesDuBati';
import { octogoneDeTourelle, rayonSousCoiffe } from './tourelles';
import type { TourelleDeToit } from './tracerEmprise';

/** Une vis de bois : celle d'une tour, ou d'une tourelle de toit sur le plancher de son comble (`baseM`). Axe en mètres du relevé, angle du débouché du palier dans le plan XZ. */
export interface EscalierDuBati {
  emprise: string;
  x: number;
  z: number;
  rayon: number;
  angle: number;
  niveaux: number;
  story: number;
  marches: number;
  baseM?: number;
  visExterieure?: VisExterieure;
  contoursParNiveau?: Point[][];
  ronde?: { niveau: number; contours: Point[][]; voisines: string[] };
  comble?: Pick<Comble, 'sol' | 'aCiel'>;
}

export interface EscalierDeTour extends EscalierDuBati {
  indice: number;
  baseM: number;
  /** Le fût, en mètres du relevé. */
  contour: Point[];
  niveaux: 2;
}

export const coteDuPalier = (e: EscalierDuBati, etage: number) =>
  e.comble && etage === e.niveaux - 1 ? e.comble.sol : (e.baseM ?? 0) + etage * e.story;
export const SORTIE_DU_PALIER_M = 0.42;
export const ligneDeFoulee = ({ rayon }: Pick<EscalierDuBati, 'rayon'>) => Math.min(rayon * 0.61, rayon - 0.28);
export const HAUTEUR_RAMPE = 0.94;
export const DEMI_PALIER_RAD = 0.76;
/** Les mètres au sol d'une sortie de palier à la suivante : l'arc de la ligne de foulée et ses deux quarts de palier. */
export function longueurDeLaVis(e: EscalierDuBati): number {
  const foulee = ligneDeFoulee(e);
  return 2 * (Math.PI * foulee + e.rayon + SORTIE_DU_PALIER_M - foulee);
}
const RAYON_M = 1.12;
const RAYONS_DE_REPLI_M = [0.95, 0.8, 0.7, 0.62, 0.55] as const;
type Point = { x: number; y: number };

/** La montée et la descente empruntent le même arc, dans les deux sens. */
function sousLeToit({ hauteurLibre, trajetDegage, aCiel }: Comble, centre: Point, rayon: number, angle: number, denivele: number) {
  const libre = (r: number, a: number) => hauteurLibre(centre.x + r * Math.cos(a), centre.y + r * Math.sin(a));
  const tete = EYE_H + MARGE_SOUS_TOIT_M;
  if (aCiel) {
    const large = 2 * RAYON_DE_L_OEIL_M, [x, z] = [Math.cos(angle), Math.sin(angle)].map((u) => (rayon + SORTIE_DU_PALIER_M) * u);
    for (let i = 0; i < 16; i++) if (!hauteurLibre(centre.x + x + large * Math.cos(i * Math.PI / 8), centre.y + z + large * Math.sin(i * Math.PI / 8))) return false;
  }
  if (libre(rayon + SORTIE_DU_PALIER_M, angle) < tete || hauteurLibre(centre.x, centre.y) < HAUTEUR_RAMPE + 0.13) return false;
  const foulee = ligneDeFoulee({ rayon });
  const sortie = rayon + SORTIE_DU_PALIER_M - foulee;
  if (trajetDegage) {
    const point = (r: number) => ({ x: centre.x + r * Math.cos(angle), y: centre.y + r * Math.sin(angle) });
    if (!trajetDegage(point(foulee), point(foulee + sortie), tete)) return false;
  }
  const sections = Math.ceil(sortie / 0.1);
  for (let i = 0; i <= sections; i++) {
    if (libre(foulee + sortie * i / sections, angle) < tete
      || libre(foulee, angle - DEMI_PALIER_RAD * i / sections) < tete) return false;
  }
  const arc = 2 * (Math.PI - DEMI_PALIER_RAD);
  const pas = Math.ceil(denivele / CONTREMARCHE_M) * 2;
  for (let i = 0; i <= pas; i++) {
    const a = angle - DEMI_PALIER_RAD - arc * i / pas;
    if (libre(rayon, a) < HAUTEUR_RAMPE + 0.06 || libre(foulee, a) < tete - denivele * i / pas) return false;
  }
  return true;
}

type Implantation = Pick<EscalierDuBati, 'x' | 'z' | 'angle' | 'rayon' | 'comble'>;

const centreDe = (c: Implantation): Point => ({ x: c.x, y: c.z });
export const sortieDe = (c: Implantation): Point => ({
  x: c.x + Math.cos(c.angle) * (c.rayon + SORTIE_DU_PALIER_M),
  y: c.z + Math.sin(c.angle) * (c.rayon + SORTIE_DU_PALIER_M),
});

function plateforme(e: Emprise, scene: Scene, tour: TourelleDeToit, indice: number) {
  if (tour.coiffe === 'cheminee' || tour.tortueuse || tour.ouverte) return;
  const story = Math.max(2.05, tour.futM - 2.15);
  const rayonM = rayonSousCoiffe(tour, story + 1.9);
  const apotheme = rayonM * Math.cos(Math.PI / 8);
  const libre = apotheme - MARGE_M - 0.005;
  const rayons = [RAYON_M, ...RAYONS_DE_REPLI_M].filter((rayon) =>
    rayon + SORTIE_DU_PALIER_M + ligneDeFoulee({ rayon }) <= 2 * libre);
  if (!rayons.length) return;
  const contour = octogoneDeTourelle(e, scene, { ...tour, radiusM: rayonM }).map(([x, y]) => ({ x, y }));
  const x = (contour[0].x + contour[4].x) / 2, z = (contour[0].y + contour[4].y) / 2;
  return { x, z, contour, indice, story, libre, rayons };
}
type Plateforme = NonNullable<ReturnType<typeof plateforme>>;

/** Les tourelles de `e` assez larges et hautes pour une vis. */
export const tourellesAGravir = (e: Emprise, scene: Scene) =>
  (e.batisseur?.type === 'maisonMarchande' ? e.batisseur.tourelles ?? [] : []).filter((t, i) => plateforme(e, scene, t, i)).length;

/** Les vis des tourelles de `e`, gravies depuis `depuis` sur le plancher du comble, à l'écart de ses `tremies` ; chacune
 *  tient dans le cercle inscrit du fût, réduit de la marge de l'œil. */
export function desservirLesTourelles(e: Emprise, scene: Scene, comble: Comble, depuis: Point, tremies: readonly (readonly Point[])[]): EscalierDeTour[] {
  const tours = e.batisseur?.type === 'maisonMarchande' ? e.batisseur.tourelles ?? [] : [];
  const posees: EscalierDeTour[] = [];
  const bords = tremies.flatMap((t) => t.map((a, i): Bord => ({ a, b: t[(i + 1) % t.length] })));
  for (const [indice, tour] of tours.entries()) {
    const etage = plateforme(e, scene, tour, indice), pose = etage && desservirTour(etage, depuis, bords, comble, posees, e.id);
    if (pose) posees.push(pose);
  }
  return posees;
}

function desservirTour(etage: Plateforme, depuis: Point, tremies: readonly Bord[], comble: Comble, precedentes: EscalierDeTour[], emprise: string): EscalierDeTour | undefined {
  const { x, z, libre, contour, indice, story } = etage;
  const direction = Math.atan2(depuis.y - z, depuis.x - x);
  const chemins = precedentes.map(sortieDe);
  const separation = 0.31, tete = EYE_H + MARGE_SOUS_TOIT_M;
  const degage = (p: Point, q: Point) => trajetLibre(p, q, tremies, RAYON_DE_L_OEIL_M)
    && precedentes.every((c) => carreDeLaDistanceAuSegment(centreDe(c), p, q) >= (c.rayon + separation) ** 2);
  for (const rayon of etage.rayons) {
    const foulee = ligneDeFoulee({ rayon });
    const proche = Math.max(0, rayon + SORTIE_DU_PALIER_M - libre), loin = libre - foulee;
    for (const ecart of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8]) {
      const angle = direction + ecart * Math.PI / 8, u = Math.cos(angle), v = Math.sin(angle);
      for (const recul of [loin, (proche + loin) / 2, proche]) {
        const centre = { x: x - recul * u, y: z - recul * v };
        const pose = { x: centre.x, z: centre.y, angle, rayon };
        const vers = sortieDe(pose), marche = { x: centre.x + foulee * u, y: centre.y + foulee * v };
        if (precedentes.some((c) => Math.hypot(c.x - pose.x, c.z - pose.z) < c.rayon + rayon + 2 * separation)) continue;
        if (tremies.some(({ a, b }) => carreDeLaDistanceAuSegment(centre, a, b) < (rayon + separation) ** 2)) continue;
        if (!degage(depuis, vers) || !degage(vers, marche)) continue;
        if ([vers, ...chemins].some((p) =>
          carreDeLaDistanceAuSegment(centre, depuis, p) < (rayon + separation) ** 2)) continue;
        if (!comble.trajetDegage?.(depuis, vers, tete) || !comble.trajetDegage(vers, marche, tete)) continue;
        return {
          ...pose, indice, emprise, baseM: comble.sol, contour, niveaux: 2, story,
          marches: Math.ceil(story / CONTREMARCHE_M),
        };
      }
    }
  }
}

function implantation(plan: Emprise3, aveugles: readonly number[], portes: readonly PorteDuBati[], comble: Comble | undefined, denivele: number, arrivee?: Bord): Implantation | undefined {
  const anneaux = plan.niveaux?.map((n) => n.anneau) ?? [plan.anneau];
  if (plan.niveaux && comble) anneaux.push(plan.anneau);
  const salles = anneaux.map((anneau) => {
    const contour = anneau.map(([x, y]) => ({ x, y }));
    const murs = contour.map((a, i) => ({ a, b: contour[(i + 1) % contour.length], aveugle: aveugles.includes(i) }));
    return { contour, murs };
  });
  const { contour, murs } = salles[0];
  const passages = portes.map((p) => {
    const sens = p.emprise === plan.id ? 1 : -1;
    return { a: { x: p.x, y: p.z }, b: { x: p.x - sens * p.nx * 0.9, y: p.z - sens * p.nz * 0.9 } };
  });
  const milieu = { x: contour.reduce((s, p) => s + p.x, 0) / contour.length, y: contour.reduce((s, p) => s + p.y, 0) / contour.length };
  /** Où mène le premier palier : devant une porte ou, dans une tour où l'on n'entre que par la ronde, au milieu de la salle. */
  const arrivees = passages.length ? passages.map(({ b }) => b) : [milieu];
  const battants = portes.filter((p) => p.emprise === plan.id).flatMap(vantauxDePorte).map((p) => {
    const [a, b] = battantDePorte(p, 1).map(({ x, z }) => ({ x, y: z }));
    return { a, b, debattement: p.seuil?.deuxVantaux ? distanceAuDebattement(p) : undefined };
  });
  const xs = contour.map((p) => p.x), ys = contour.map((p) => p.y);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  let repli: Implantation | undefined;
  /** Deux arcs de murs disjoints à moins d'un diamètre de marche de la cage divisent la pièce. */
  function separe(centre: Point, rayon: number) {
    const r2 = (rayon + RETOUR_DE_POSE_M + 2 * RAYON_DE_L_OEIL_M + 0.08) ** 2;
    for (const salle of salles) {
      let arcs = 0;
      for (const { a, b } of salle.murs) {
        if ((centre.x - a.x) ** 2 + (centre.y - a.y) ** 2 >= r2
          && carreDeLaDistanceAuSegment(centre, a, b) < r2 && ++arcs > 1) return true;
      }
    }
    return false;
  }
  function placePourLaVis(centre: Point, minimum: number) {
    if (!salles.every((salle) => dansLeContour(centre, salle.contour))) return;
    let distance = Infinity, aveugle = false;
    for (const salle of salles) for (const mur of salle.murs) {
      const d = carreDeLaDistanceAuSegment(centre, mur.a, mur.b);
      if (d < distance) { distance = d; aveugle = mur.aveugle; }
    }
    const place = Math.sqrt(distance) - RETOUR_DE_POSE_M;
    let rayon = Math.min(RAYON_M, place - 0.035);
    if (arrivee) rayon = Math.min(rayon, Math.sqrt(carreDeLaDistanceAuSegment(centre, arrivee.a, arrivee.b)) - RAYON_DE_L_OEIL_M - 0.02);
    if (rayon < minimum) return;
    for (const { a, b } of passages) rayon = Math.min(rayon, Math.sqrt(carreDeLaDistanceAuSegment(centre, a, b)) - RAYON_DE_L_OEIL_M - 0.02);
    for (const { a, b, debattement } of battants) {
      rayon = Math.min(rayon, Math.sqrt(carreDeLaDistanceAuSegment(centre, a, b)) - 0.085 - 2 * RAYON_DE_L_OEIL_M);
      if (debattement) rayon = Math.min(rayon, debattement(centre) - 0.085);
    }
    if (rayon < minimum) return;
    return { rayon, aveugle, place };
  }
  function chercher(pas: number, minimum: number) {
    const emplacements: { centre: Point; rayon: number; note: number }[] = [];
    for (let x = x0 + minimum + RETOUR_DE_POSE_M; x < x1 - minimum; x += pas) {
      for (let y = y0 + minimum + RETOUR_DE_POSE_M; y < y1 - minimum; y += pas) {
        const centre = { x, y };
        const disponible = placePourLaVis(centre, minimum);
        if (!disponible) continue;
        const { aveugle, place } = disponible;
        let { rayon } = disponible;
        if (passages.length > 1 || plan.niveaux) {
          while (rayon > minimum && separe(centre, rayon)) rayon = Math.max(minimum, rayon - pas);
          if (separe(centre, rayon)) continue;
        }
        emplacements.push({ centre, rayon, note: rayon * 6 + (aveugle ? 0.3 : 0) - (place - rayon) });
      }
    }
    emplacements.sort((a, b) => b.note - a.note);
    for (const { centre, rayon } of emplacements) {
      for (const b of arrivees) {
        const angle = Math.atan2(b.y - centre.y, b.x - centre.x);
        const recul = rayon + SORTIE_DU_PALIER_M + 0.04;
        const sortie = { x: centre.x + recul * Math.cos(angle), y: centre.y + recul * Math.sin(angle) };
        const loin = Math.hypot(b.x - centre.x, b.y - centre.y) > recul ? b : sortie;
        if (trajetLibre(centre, loin, murs, MARGE_M) && trajetLibre(centre, loin, battants, RAYON_DE_L_OEIL_M)
          && salles.every((salle, i) => !i || trajetLibre(centre, sortie, salle.murs, MARGE_M))) {
          const pose = { x: centre.x, z: centre.y, angle, rayon };
          if (!comble) return pose;
          repli ??= pose;
          if (sousLeToit(comble, centre, rayon, angle, denivele)) return { ...pose, comble: { sol: comble.sol, ...(comble.aCiel && { aCiel: true }) } };
        }
      }
    }
  }
  return chercher(0.3, 1.06) ?? chercher(0.08, 0.55) ?? repli;
}

/** Les vis des tours : celles de l'enceinte, celles qu'une vis extérieure ceint, et celles qui en demandent une. */
export const estTourAVis = (e: Emprise, enceinte: ReadonlySet<string>) =>
  e.batisseur?.type === 'maisonMarchande' && (!!e.batisseur.visExterieure || e.batisseur.escalier === 'vis' || enceinte.has(e.id));

export function escaliersDuBati(scene: Scene, portes: readonly PorteDuBati[], dehors: AtelierDeBati): EscalierDuBati[] {
  const enceinte = toursDeLEnceinte(scene), tours = (scene.emprises ?? []).filter((e) => estTourAVis(e, enceinte));
  const plans = emprisesDuBati({ ...scene, emprises: tours });
  const escaliers: EscalierDuBati[] = [];
  for (const e of tours) {
    const b = e.batisseur, plan = plans.get(e.id);
    if (!plan || b?.type !== 'maisonMarchande') continue;
    const lot = lotDe(e, scene);
    const tour = b.visExterieure && profilDeTour(plan, lot.repere, b);
    const vis = tour && poserVis(dehors, tour, HAUTEUR_RAMPE);
    const planHaut = tour ? { ...plan, anneau: tour.anneau(plan.h) } : plan;
    const sortie = (p: [number, number, number]) => ({ x: p[0], y: p[2] });
    const arrivee = vis && { a: sortie(vis.trajet[vis.trajet.length - 2]), b: sortie(vis.trajet[vis.trajet.length - 1]) };
    const denivele = plan.h - (b.floors - 1) * b.story;
    const comble = combleDuPlan(plan, lot, interieursDesTourelles(e, scene));
    if (b.floors === 1 && !comble) continue;
    const entrees = portes.filter((p) => p.emprise === e.id || p.voisine?.emprise === e.id);
    const seuils = tour ? entrees.map((p) => {
      const [x, , z] = tour.point(p.x, plan.h, p.z);
      return { ...p, x, z };
    }) : entrees;
    const pose = implantation(planHaut, e.cotesAveugles ?? [], seuils, comble, denivele, arrivee);
    if (!pose || (b.floors === 1 && !pose.comble)) continue;
    const niveaux = b.floors + (pose.comble ? 1 : 0);
    const marches = Math.ceil((pose.comble ? Math.max(denivele, b.story) : b.story) / CONTREMARCHE_M);
    const escalier: EscalierDuBati = { ...pose, emprise: e.id, niveaux, story: b.story, marches };
    if (vis) escalier.visExterieure = vis;
    if (tour) {
      escalier.contoursParNiveau = Array.from({ length: niveaux }, (_, i) =>
        tour.anneau(coteDuPalier(escalier, i) + EYE_H).map(([x, y]) => ({ x, y })));
    } else if (plan.niveaux) {
      escalier.contoursParNiveau = Array.from({ length: niveaux }, (_, i) =>
        planAuNiveau(plan, i).anneau.map(([x, y]) => ({ x, y })));
    }
    escaliers.push(escalier);
  }
  return escaliers;
}
