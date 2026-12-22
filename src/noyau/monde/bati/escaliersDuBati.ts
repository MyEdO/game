import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { carreDeLaDistanceAuSegment, seCoupent } from '../../../geometry/contour';
import { dansLeContour } from '../../decorDeCarte';
import { EYE_H } from '../iso';
import type { Emprise, Scene } from '../scene';
import { longueurSousLimon, RAYON_DE_L_OEIL_M } from '../volume/partsDesCases';
import { CONTREMARCHE_M } from '../volume/pente';
import { emprisesDuBati, planAuNiveau, type Emprise3 } from './angles';
import { battantDePorte, distanceAuDebattement, vantauxDePorte } from './charniere';
import type { AtelierDeBati, PointDeBati } from './atelier';
import { lotDe } from './lot';
import { poserEscalierDeBalcon, poserVis, profilDeTour, type VisExterieure } from './visExterieure';
import type { PorteDuBati } from './portesDuBati';
import { interieurDeTourelle, octogoneDeTourelle, rayonSousCoiffe } from './tourelles';
import type { TourelleDeToit } from './tracerEmprise';

/** Axe en mètres du relevé, angle du débouché du palier dans le plan XZ. */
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
  prolongement?: EscalierDuBati;
  visExterieure?: VisExterieure;
  droite?: {
    demiLargeur: number;
    trajet: [PointDeBati, PointDeBati, PointDeBati, PointDeBati];
    debutTremie: number;
  };
  contoursParNiveau?: Point[][];
  ronde?: { niveau: number; contours: Point[][]; voisines: string[] };
  comble?: { sol: number; tours?: EscalierDeTour[] };
}

export interface EscalierDeTour extends EscalierDuBati {
  indice: number;
  baseM: number;
  contour: Point[];
  niveaux: 2;
}

export const coteDuPalier = (e: EscalierDuBati, etage: number) =>
  e.comble && etage === e.niveaux - 1 ? e.comble.sol : (e.baseM ?? 0) + etage * e.story;
export const MARGE_SOUS_TOIT_M = 0.15;
export const SORTIE_DU_PALIER_M = 0.42;
export const ligneDeFoulee = ({ rayon }: Pick<EscalierDuBati, 'rayon'>) => Math.min(rayon * 0.61, rayon - 0.28);
export const HAUTEUR_RAMPE = 0.94;
export const DEMI_PALIER_RAD = 0.76;
const RAYON_M = 1.12;
const RAYONS_DE_REPLI_M = [0.95, 0.8, 0.7, 0.62, 0.55] as const;
const MARGE_M = RETOUR_DE_POSE_M + RAYON_DE_L_OEIL_M;
type Point = { x: number; y: number };
type Bord = { a: Point; b: Point };

function trajetLibre(de: Point, vers: Point, bords: readonly Bord[], marge: number) {
  const r2 = marge * marge;
  return bords.every(({ a, b }) => !seCoupent(de, vers, a, b)
    && carreDeLaDistanceAuSegment(de, a, b) >= r2 && carreDeLaDistanceAuSegment(vers, a, b) >= r2
    && carreDeLaDistanceAuSegment(a, de, vers) >= r2 && carreDeLaDistanceAuSegment(b, de, vers) >= r2);
}

/** Le comble où marcher : son sol, la hauteur libre au point du relevé, et la marche libre de `de` à `vers` sous `hauteur`. */
interface Comble {
  sol: number;
  hauteurLibre: (x: number, z: number) => number;
  trajetDegage?: (de: Point, vers: Point, hauteur: number) => boolean;
}

/** Anneaux en mètres du relevé. Sur les pans de fût au contact du toit, seule la partie au-dessus du versant est fermée. */
function avecTourelles(comble: Comble, plan: Emprise3, tours: ReturnType<typeof interieurDeTourelle>[]): Comble {
  const maison = plan.anneau.map(([x, y]) => ({ x, y }));
  const versant = (p: Point) => dansLeContour(p, maison) ? comble.hauteurLibre(p.x, p.y) : 0;
  const sousCoiffe = (p: Point) => {
    let libre = 0;
    for (const t of tours) if (dansLeContour(p, t.contour)) libre = Math.max(libre, t.hauteurLibre(p.x, p.y));
    return libre;
  };
  const bords: (Bord & { libre: number })[] = [];
  function relever(contour: Point[], ouverture: (p: Point) => number) {
    contour.forEach((a, i) => {
      const b = contour[(i + 1) % contour.length];
      const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 0.1);
      let debut = a, hauteur = ouverture(a);
      for (let j = 1; j <= n; j++) {
        const fin = { x: a.x + (b.x - a.x) * j / n, y: a.y + (b.y - a.y) * j / n };
        const suivante = ouverture(fin), libre = Math.min(hauteur, suivante);
        const precedent = bords[bords.length - 1];
        if (j > 1 && precedent.libre === libre) precedent.b = fin;
        else bords.push({ a: debut, b: fin, libre });
        debut = fin;
        hauteur = suivante;
      }
    });
  }
  relever(maison, sousCoiffe);
  for (const t of tours) relever(t.contour, versant);
  const hauteurLibre = (x: number, z: number) => {
    const p = { x, y: z };
    let libre = Math.max(versant(p), sousCoiffe(p));
    for (const bord of bords) {
      if (bord.libre < libre && carreDeLaDistanceAuSegment(p, bord.a, bord.b) < MARGE_M ** 2)
        libre = bord.libre;
    }
    return libre;
  };
  return {
    sol: comble.sol, hauteurLibre,
    trajetDegage(de, vers, hauteur) {
      if (!trajetLibre(de, vers, bords.filter((b) => b.libre < hauteur), MARGE_M)) return false;
      const dx = vers.x - de.x, dz = vers.y - de.y;
      const pas = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1));
      for (let i = 0; i <= pas; i++) {
        if (hauteurLibre(de.x + dx * i / pas, de.y + dz * i / pas) < hauteur) return false;
      }
      return true;
    },
  };
}

/** La montée et la descente empruntent le même arc, dans les deux sens. */
function sousLeToit({ hauteurLibre, trajetDegage }: Comble, centre: Point, rayon: number, angle: number, denivele: number) {
  const libre = (r: number, a: number) => hauteurLibre(centre.x + r * Math.cos(a), centre.y + r * Math.sin(a));
  const tete = EYE_H + MARGE_SOUS_TOIT_M;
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

/** Le comble de la maison `e`, si l'œil s'y tient debout sous le toit ou dans une tourelle. */
export function combleHabitable(e: Emprise, scene: Scene): Comble | undefined {
  const plan = emprisesDuBati({ ...scene, emprises: [e] }).get(e.id);
  return plan && combleDuPlan(plan, lotDe(e, scene), interieursDesTourelles(e, scene));
}

const interieursDesTourelles = (e: Emprise, scene: Scene) =>
  e.batisseur?.type === 'maisonMarchande' ? (e.batisseur.tourelles ?? []).map((t) => interieurDeTourelle(e, scene, t)) : [];

function combleDuPlan(plan: Emprise3, { maison, repere, comble: toit }: ReturnType<typeof lotDe>, tours: ReturnType<typeof interieurDeTourelle>[]): Comble | undefined {
  if (maison.rise < EYE_H + MARGE_SOUS_TOIT_M && !tours.some((t) => t.sommet >= EYE_H + MARGE_SOUS_TOIT_M)) return;
  const rapport = maison.visExterieure?.rapportSommet ?? 1;
  const ca = Math.cos(repere.a) / rapport, sa = Math.sin(repere.a) / rapport;
  const comble: Comble = {
    sol: plan.h,
    hauteurLibre(x, z) {
      const dx = x - repere.x, dz = z - repere.z;
      return toit.hauteur(ca * dx + sa * dz, -sa * dx + ca * dz) - plan.h;
    },
  };
  return tours.length ? avecTourelles(comble, plan, tours) : comble;
}

type Implantation = Pick<EscalierDuBati, 'x' | 'z' | 'angle' | 'rayon' | 'comble'>;

const centreDe = (c: Implantation): Point => ({ x: c.x, y: c.z });
const sortieDe = (c: Implantation): Point => ({
  x: c.x + Math.cos(c.angle) * (c.rayon + SORTIE_DU_PALIER_M),
  y: c.z + Math.sin(c.angle) * (c.rayon + SORTIE_DU_PALIER_M),
});

function plateforme(e: Emprise, scene: Scene, tour: TourelleDeToit, indice: number) {
  const story = Math.max(2.05, tour.futM - 2.15);
  const rayonM = rayonSousCoiffe(tour, story + 1.9);
  const apotheme = rayonM * Math.cos(Math.PI / 8);
  const libre = apotheme - MARGE_M - 0.005;
  const rayons = [RAYON_M, ...RAYONS_DE_REPLI_M].filter((rayon) =>
    rayon + SORTIE_DU_PALIER_M + ligneDeFoulee({ rayon }) <= 2 * libre);
  if (!rayons.length) return;
  const contour = octogoneDeTourelle(e, scene, { ...tour, rayonM }).map(([x, y]) => ({ x, y }));
  const x = (contour[0].x + contour[4].x) / 2, z = (contour[0].y + contour[4].y) / 2;
  return { x, z, contour, indice, story, libre, rayons };
}
type Plateforme = NonNullable<ReturnType<typeof plateforme>>;

/** Le cercle inscrit du palier, réduit de la marge de l’œil, contient tout l’arc de foulée et son débouché. */
function desservirTour(etage: Plateforme, principale: Implantation, comble: Comble, precedentes: EscalierDeTour[], emprise: string): EscalierDeTour | undefined {
  const { x, z, libre, contour, indice, story } = etage;
  const depuis = sortieDe(principale), cages = [principale, ...precedentes];
  const direction = Math.atan2(depuis.y - z, depuis.x - x);
  const chemins = precedentes.map(sortieDe);
  const separation = 0.31;
  const libreDesCages = (p: Point, q: Point) => cages.every((c) =>
    carreDeLaDistanceAuSegment(centreDe(c), p, q) >= (c.rayon + separation) ** 2);
  for (const rayon of etage.rayons) {
    const foulee = ligneDeFoulee({ rayon });
    const proche = Math.max(0, rayon + SORTIE_DU_PALIER_M - libre), loin = libre - foulee;
    for (const ecart of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6, -6, 7, -7, 8]) {
      const angle = direction + ecart * Math.PI / 8, u = Math.cos(angle), v = Math.sin(angle);
      for (const recul of [loin, (proche + loin) / 2, proche]) {
        const centre = { x: x - recul * u, y: z - recul * v };
        const pose = { x: centre.x, z: centre.y, angle, rayon };
        const vers = sortieDe(pose), marche = { x: centre.x + foulee * u, y: centre.y + foulee * v };
        if (cages.some((c) => Math.hypot(c.x - pose.x, c.z - pose.z) < c.rayon + rayon + 2 * separation)) continue;
        if (!libreDesCages(depuis, vers) || !libreDesCages(vers, marche)) continue;
        if ([vers, ...chemins].some((p) =>
          carreDeLaDistanceAuSegment(centre, depuis, p) < (rayon + separation) ** 2)) continue;
        const tete = EYE_H + MARGE_SOUS_TOIT_M;
        if (!comble.trajetDegage?.(depuis, vers, tete) || !comble.trajetDegage(vers, marche, tete)) continue;
        return {
          ...pose, indice, emprise, baseM: comble.sol, contour, niveaux: 2, story,
          marches: Math.ceil(story / CONTREMARCHE_M),
        };
      }
    }
  }
}

function implantation(plan: Emprise3, aveugles: readonly number[], portes: readonly PorteDuBati[], comble: Comble | undefined, denivele: number, plateformes: Plateforme[], arrivee?: Bord, recherche?: { lot: ReturnType<typeof lotDe>; tours: ReturnType<typeof interieurDeTourelle>[] }): Implantation | undefined {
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
  function atteindreLeComble(pose: Implantation, comble: Comble) {
    const centre = centreDe(pose), { rayon, angle } = pose;
    if (!sousLeToit(comble, centre, rayon, angle, denivele)) return;
    if (!plateformes.length) return { ...pose, comble: { sol: comble.sol } };
    const tours: EscalierDeTour[] = [];
    for (const plateforme of plateformes) {
      const tour = desservirTour(plateforme, pose, comble, tours, plan.id);
      if (tour) tours.push(tour);
    }
    const desserte = { ...pose, comble: { sol: comble.sol, tours } };
    if (tours.length === plateformes.length) return desserte;
    if (tours.length > (repli?.comble?.tours?.length ?? -1)) repli = desserte;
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
      for (const { b } of passages) {
        const angle = Math.atan2(b.y - centre.y, b.x - centre.x);
        const recul = rayon + SORTIE_DU_PALIER_M + 0.04;
        const sortie = { x: centre.x + recul * Math.cos(angle), y: centre.y + recul * Math.sin(angle) };
        const loin = Math.hypot(b.x - centre.x, b.y - centre.y) > recul ? b : sortie;
        if (trajetLibre(centre, loin, murs, MARGE_M) && trajetLibre(centre, loin, battants, RAYON_DE_L_OEIL_M)
          && salles.every((salle, i) => !i || trajetLibre(centre, sortie, salle.murs, MARGE_M))) {
          const pose = { x: centre.x, z: centre.y, angle, rayon };
          if (!comble) return pose;
          repli ??= pose;
          const desserte = atteindreLeComble(pose, comble);
          if (desserte) return desserte;
        }
      }
    }
  }
  if (recherche && comble) {
    const axes = axesDesCombles(recherche.lot, comble, murs, recherche.tours);
    const debattements = portes.filter((p) => p.emprise === plan.id).flatMap(vantauxDePorte).map((p) => distanceAuDebattement(p));
    const tete = EYE_H + MARGE_SOUS_TOIT_M;
    for (const { a, b } of axes.slice(0, 12)) for (const sens of [1, -1]) {
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (l < 0.01) continue;
      const u = sens * (b.x - a.x) / l, v = sens * (b.y - a.y) / l;
      const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
      const angle = Math.atan2(v, u);
      const debut = Math.min(...contour.map((p) => (p.x - x) * u + (p.y - y) * v));
      const positions = new Set([debut + 0.85, debut + 1, debut + 1.2, debut + 1.5, -1, -0.75, -0.5, 0]);
      for (let i = 0; i <= 8; i++) positions.add(l * (i / 8 - 0.5));
      for (const t of positions) for (const ecart of [0, 0.12, -0.12, 0.24, -0.24]) {
        const centre = { x: x + t * u - ecart * v, y: y + t * v + ecart * u };
        const disponible = placePourLaVis(centre, 0.55);
        if (!disponible) continue;
        for (const rayon of RAYONS_DE_REPLI_M) {
          if (rayon > disponible.rayon || debattements.some((d) => d(centre) < rayon + 0.085)) continue;
          if ((passages.length > 1 || plan.niveaux) && separe(centre, rayon)) continue;
          const pose = { x: centre.x, z: centre.y, angle, rayon };
          const sortie = sortieDe(pose);
          if (comble.hauteurLibre(sortie.x, sortie.y) < tete
            || !salles.every((salle) => trajetLibre(centre, sortie, salle.murs, MARGE_M))
            || !trajetLibre(centre, sortie, battants, RAYON_DE_L_OEIL_M)) continue;
          const libre = (p: Point, q: Point) =>
            carreDeLaDistanceAuSegment(centre, p, q) >= (rayon + RAYON_DE_L_OEIL_M + 0.02) ** 2
            && trajetLibre(p, q, murs, MARGE_M) && trajetLibre(p, q, battants, RAYON_DE_L_OEIL_M);
          if (!passages.some(({ a, b }) => {
            if (libre(b, sortie)) return true;
            const coudes = [
              { x: b.x + b.x - a.x, y: b.y + b.y - a.y },
              { x: sortie.x - v, y: sortie.y + u }, { x: sortie.x + v, y: sortie.y - u },
            ];
            return coudes.some((c) => libre(b, c) && libre(c, sortie));
          })) continue;
          if (![0, 0.9, -0.9].some((delta) => {
            const dx = Math.cos(angle + delta), dy = Math.sin(angle + delta);
            const fin = { x: sortie.x + 0.4 * dx, y: sortie.y + 0.4 * dy };
            if (!trajetLibre(sortie, fin, salles[salles.length - 1].murs, MARGE_M)
              || (comble.trajetDegage && !comble.trajetDegage(sortie, fin, tete))) return false;
            for (let i = 0; i <= 4; i++) {
              const px = sortie.x + 0.1 * i * dx, py = sortie.y + 0.1 * i * dy;
              if (comble.hauteurLibre(px, py) < tete || [-0.11, 0.11].some((d) =>
                comble.hauteurLibre(px - d * dy, py + d * dx) < EYE_H)) return false;
            }
            return true;
          })) continue;
          const desserte = atteindreLeComble(pose, comble);
          if (desserte) return desserte;
        }
      }
    }
    return repli;
  }
  return chercher(0.3, 1.06) ?? chercher(0.08, 0.55) ?? repli;
}

/** Axes de recherche du palier haut sous les faîtages, les coiffes et les pointes. */
function axesDesCombles(lot: ReturnType<typeof lotDe>, comble: Comble, murs: Bord[], tours: ReturnType<typeof interieurDeTourelle>[]) {
  const { repere, comble: toit } = lot;
  const ca = Math.cos(repere.a), sa = Math.sin(repere.a);
  const monde = ([u, , v]: PointDeBati) => ({ x: repere.x + ca * u - sa * v, y: repere.z + sa * u + ca * v });
  const tete = EYE_H + MARGE_SOUS_TOIT_M;
  const lignes = toit.lignes();
  const axes: Bord[] = lignes.filter((l) => l.sorte === 'faitage' && Math.max(l.a[1], l.b[1]) >= comble.sol + tete)
    .map(({ a, b }) => ({ a: monde(a), b: monde(b) }));
  const sansFaitage = !axes.length;
  for (const tour of tours) {
    if (tour.sommet < tete) continue;
    const [p, , , , q] = tour.contour;
    const centre = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const directions: Point[] = [];
    for (const { a, b } of murs) {
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (l < 0.1) continue;
      const x = (b.x - a.x) / l, y = (b.y - a.y) / l;
      if (directions.some((d) => Math.abs(x * d.y - y * d.x) < 0.02)) continue;
      directions.push({ x, y });
      axes.push({ a: { x: centre.x - x, y: centre.y - y }, b: { x: centre.x + x, y: centre.y + y } });
    }
  }
  if (sansFaitage) {
    let sommet: PointDeBati | undefined;
    for (const { sorte, a, b } of lignes) {
      if (sorte !== 'aretier') continue;
      const haut = a[1] >= b[1] ? a : b;
      if (!sommet || haut[1] > sommet[1]) sommet = haut;
    }
    if (sommet && sommet[1] >= comble.sol + tete) {
      const [u, h, v] = sommet;
      for (let i = 0; i < 8; i++) {
        const angle = i * Math.PI / 8, x = Math.cos(angle), y = Math.sin(angle);
        axes.push({ a: monde([u - x, h, v - y]), b: monde([u + x, h, v + y]) });
      }
    }
  }
  return axes;
}

function voleeDroite(plan: Emprise3, lot: ReturnType<typeof lotDe>, comble: Comble, portes: PorteDuBati[],
  tours: ReturnType<typeof interieurDeTourelle>[], vis?: EscalierDuBati): EscalierDuBati | undefined {
  const { maison } = lot;
  const contour = plan.anneau.map(([x, y]) => ({ x, y }));
  const bords = (points: Point[]) => points.map((a, i) => ({ a, b: points[(i + 1) % points.length] }));
  const murs = bords(contour);
  const niveau = maison.floors - 1, baseM = niveau * maison.story;
  const denivele = comble.sol - baseM;
  const tete = EYE_H + MARGE_SOUS_TOIT_M;
  if (niveau && denivele < tete + 0.15) return;
  const bas = niveau && plan.niveaux ? planAuNiveau(plan, niveau).anneau.map(([x, y]) => ({ x, y })) : contour;
  const mursBas = bas === contour ? murs : bords(bas);
  const liaison = vis && {
    centre: centreDe(vis), sortie: sortieDe(vis), rayon: vis.rayon,
    foulee: { x: vis.x + ligneDeFoulee(vis) * Math.cos(vis.angle), y: vis.z + ligneDeFoulee(vis) * Math.sin(vis.angle) },
  };
  const axes = axesDesCombles(lot, comble, murs, tours);
  const marches = Math.ceil(denivele / CONTREMARCHE_M), pas = denivele / marches;
  const palier = 0.55;
  const passages = portes.map((p) => {
    const sens = p.emprise === plan.id ? 1 : -1;
    return { a: { x: p.x, y: p.z }, b: { x: p.x - sens * p.nx * 0.9, y: p.z - sens * p.nz * 0.9 } };
  });
  const vantaux = portes.filter((p) => p.emprise === plan.id).flatMap(vantauxDePorte);
  const debattements = vantaux.map((p) => ({ hauteur: p.hauteur, distance: distanceAuDebattement(p) }));
  const ouverts = vantaux.map((p) => {
    const [a, b] = battantDePorte(p, 1).map(({ x, z }) => ({ x, y: z }));
    return { a, b };
  });
  const sommet = (p: Point, y: number): PointDeBati => [p.x, y, p.y];
  const libre = (p: Point) => comble.hauteurLibre(p.x, p.y);
  for (const giron of [0.22, 0.18, 0.16]) {
    const longueur = marches * giron;
    const sousLimon = longueurSousLimon(longueur, denivele, EYE_H);
    const debutTremie = Math.max(0, (denivele - tete - pas) * longueur / denivele - 0.15);
    let meilleure: EscalierDuBati | undefined, note = -Infinity;
    for (const { a, b } of axes) for (const sens of [1, -1]) {
      const l = Math.hypot(b.x - a.x, b.y - a.y);
      if (l < 0.01) continue;
      const u = sens * (b.x - a.x) / l, v = sens * (b.y - a.y) / l;
      const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
      const projection = (p: Point) => (p.x - x) * u + (p.y - y) * v;
      const min = Math.min(...bas.map(projection)) + MARGE_M + palier + longueur + 0.01;
      const max = Math.max(...contour.map(projection)) - MARGE_M - palier - 0.01;
      if (min > max) continue;
      const positions = new Set([min, max, (min + max) / 2, 0, -palier, l / 2 - 1.2, 0.45, -1]);
      if (liaison) positions.add(projection(liaison.sortie) + longueur + palier);
      for (let i = 1; i < 8; i++) positions.add(min + (max - min) * i / 8);
      for (const t of positions) {
        if (t < min || t > max) continue;
        for (const ecart of [0, -0.16, 0.16, -0.32, 0.32]) {
          const haut = { x: x + t * u - ecart * v, y: y + t * v + ecart * u };
          if (!dansLeContour(haut, contour) || libre(haut) < tete) continue;
          for (const pente of [0, -0.12, 0.12, -0.22, 0.22]) {
            const angle = Math.atan2(v, u) + pente, dx = Math.cos(angle), dz = Math.sin(angle);
            const point = (s: number, cote = 0) => ({ x: haut.x + s * dx - cote * dz, y: haut.y + s * dz + cote * dx });
            const entree = point(-longueur - palier), pied = point(-longueur), sortie = point(palier);
            const ouverture = mursBas === murs ? entree : point(debutTremie - longueur);
            if (libre(sortie) < tete || !trajetLibre(ouverture, sortie, murs, MARGE_M)
              || (mursBas !== murs && !trajetLibre(entree, haut, mursBas, MARGE_M))) continue;
            if (niveau && !dansLeContour(pied, bas)) continue;
            if (liaison && (carreDeLaDistanceAuSegment(liaison.centre, entree, sortie) < (liaison.rayon + 0.31) ** 2
              || carreDeLaDistanceAuSegment(liaison.centre, liaison.sortie, entree) < (liaison.rayon + 0.31) ** 2)) continue;
            const approche = (p: Point, q: Point) => trajetLibre(p, q, mursBas, MARGE_M)
              && trajetLibre(p, q, ouverts, RAYON_DE_L_OEIL_M + 0.05);
            const convient = (r: number) => {
              const bord = r + 0.02;
              if (!trajetLibre(pied, haut, mursBas, RETOUR_DE_POSE_M + bord)
                || (mursBas !== murs && !trajetLibre(ouverture, haut, murs, RETOUR_DE_POSE_M + bord))
                || (liaison && carreDeLaDistanceAuSegment(liaison.centre, pied, haut) < (liaison.rayon + bord + 0.05) ** 2)
                || !trajetLibre(pied, point(sousLimon - longueur), passages, bord + RAYON_DE_L_OEIL_M)) return false;
              for (const { hauteur, distance } of debattements) {
                const limite = longueurSousLimon(longueur, denivele, hauteur);
                const n = Math.ceil(limite / giron);
                const marge = Math.hypot(bord + 0.05, limite / (2 * n));
                for (let i = 0; i <= n; i++)
                  if (distance(point(limite * i / n - longueur)) < marge) return false;
                if (distance(entree) < RAYON_DE_L_OEIL_M + 0.05) return false;
              }
              const coins = [-1, 1].flatMap((s) => [point(-longueur, s * bord), point(sousLimon - longueur, s * bord)]);
              const flancs = [0, 1, 3, 2].map((i, j, ordre) => ({ a: coins[i], b: coins[ordre[(j + 1) % 4]] }));
              const rejoindre = (p: Point, q: Point) => approche(p, q) && trajetLibre(p, q, flancs, RAYON_DE_L_OEIL_M);
              if (liaison && (!rejoindre(liaison.foulee, liaison.sortie) || !rejoindre(liaison.sortie, entree))) return false;
              if (passages.length && !passages.some(({ b }) => rejoindre(b, entree) || [-1, 1].some((s) => {
                const coude = point(-longueur - palier, s * (bord + RAYON_DE_L_OEIL_M + 0.05));
                if (!rejoindre(coude, entree)) return false;
                if (rejoindre(b, coude)) return true;
                const arriere = point(sousLimon - longueur + palier, s * (bord + RAYON_DE_L_OEIL_M + 0.05));
                return rejoindre(b, arriere) && rejoindre(arriere, coude);
              }))) return false;
              const section = (s: number, reste: number) => libre(point(s)) + reste >= tete && [-1, 1].every((c) =>
                libre(point(s, c * 0.11)) + reste >= EYE_H && libre(point(s, c * 0.25)) + reste >= 1.46
                && libre(point(s, c * r)) + (s >= debutTremie - longueur ? 0 : reste) >= HAUTEUR_RAMPE + 0.04);
              for (let i = 0; i <= 6; i++) if (!section(palier * i / 6, 0)) return false;
              if (niveau && comble.trajetDegage && !comble.trajetDegage(haut, sortie, tete)) return false;
              for (let i = 1; i <= marches && i * giron <= longueur - debutTremie + giron; i++) {
                const reste = (i - 1) * pas;
                if (!section(-i * giron, reste) || !section((0.5 - i) * giron, reste)) return false;
                if (niveau && comble.trajetDegage && tete > reste
                  && !comble.trajetDegage(point(-i * giron), point((1 - i) * giron), tete - reste)) return false;
              }
              return true;
            };
            const demiLargeur = [0.49, 0.44].find(convient);
            if (!demiLargeur) continue;
            let espace = 0;
            for (const s of [0, -0.7, 0.7, -1.4, 1.4]) {
              const q = point(palier + 0.65 * Math.cos(s), 0.65 * Math.sin(s));
              if (trajetLibre(sortie, q, murs, MARGE_M) && libre(q) >= tete) espace++;
            }
            const acces = liaison ? Math.hypot(entree.x - liaison.sortie.x, entree.y - liaison.sortie.y) : 0;
            const score = espace + demiLargeur * 3 - Math.abs(pente) - Math.abs(ecart) - 0.2 * acces;
            if (score <= note) continue;
            note = score;
            meilleure = {
              emprise: plan.id, x: pied.x, z: pied.y, rayon: demiLargeur, angle, niveaux: 2, story: maison.story, marches, comble: { sol: comble.sol },
              ...(niveau > 0 && { baseM }),
              droite: { demiLargeur, debutTremie, trajet: [sommet(entree, baseM), sommet(pied, baseM), sommet(haut, comble.sol), sommet(sortie, comble.sol)] },
            };
            if (niveau && !vis) return meilleure;
          }
        }
      }
    }
    if (meilleure) return meilleure;
  }
}

export function escaliersDuBati(scene: Scene, portes: readonly PorteDuBati[], dehors: AtelierDeBati): EscalierDuBati[] {
  const plans = emprisesDuBati(scene);
  const escaliers: EscalierDuBati[] = [];
  for (const e of scene.emprises ?? []) {
    const b = e.batisseur, plan = plans.get(e.id);
    if (!plan || b?.type !== 'maisonMarchande') continue;
    const lot = lotDe(e, scene);
    const { repere } = lot;
    const tour = b.visExterieure && profilDeTour(plan, repere, b);
    const vis = tour ? poserVis(dehors, tour, HAUTEUR_RAMPE) : poserEscalierDeBalcon(dehors, plan, e, b.story, HAUTEUR_RAMPE);
    const planHaut = tour ? { ...plan, anneau: tour.anneau(plan.h) } : plan;
    const sortie = (p: [number, number, number]) => ({ x: p[0], y: p[2] });
    const arrivee = vis && { a: sortie(vis.trajet[vis.trajet.length - 2]), b: sortie(vis.trajet[vis.trajet.length - 1]) };
    const denivele = plan.h - (b.floors - 1) * b.story;
    const tours = b.tourelles ?? [];
    const interieurs = interieursDesTourelles(e, scene);
    const plateformes = tours.map((t, i) => plateforme(e, scene, t, i)).filter((p): p is Plateforme => !!p);
    const comble = combleDuPlan(plan, lot, interieurs);
    if (b.floors === 1 && !comble) continue;
    const entrees = portes.filter((p) => p.emprise === e.id || p.voisine?.emprise === e.id);
    const seuils = tour ? entrees.map((p) => {
      const [x, , z] = tour.point(p.x, plan.h, p.z);
      return { ...p, x, z };
    }) : entrees;
    const aveugles = e.cotesAveugles ?? [];
    let pose = implantation(planHaut, aveugles, seuils, comble, denivele, plateformes, arrivee);
    const opposees = seuils.length === 2 && seuils[0].nx * seuils[1].nx + seuils[0].nz * seuils[1].nz < -0.9;
    if ((seuils.length === 1 && (!pose || pose.rayon < 1.06 || (comble && !pose.comble))) || (opposees && comble && !pose?.comble)) {
      let aInverser: PorteDuBati | undefined;
      for (const p of seuils) {
        if (p.emprise !== e.id || p.voisine || p.gondADroite || p.versDehors || p.seuil?.deuxVantaux) continue;
        const inverse: PorteDuBati = { ...p, gondADroite: true };
        const [a, b] = battantDePorte(inverse, 1).map(({ x, z }) => ({ x, y: z }));
        const autres = seuils.filter((q) => q !== p).map((q) => ({
          a: { x: q.x, y: q.z }, b: { x: q.x - q.nx, y: q.z - q.nz },
        }));
        if (!trajetLibre(a, b, autres, RAYON_DE_L_OEIL_M)) continue;
        const autre = implantation(planHaut, aveugles, seuils.map((q) => q === p ? inverse : q), comble, denivele, plateformes, arrivee);
        const desserte = (c: Implantation) => c.comble ? 1 + (c.comble.tours?.length ?? 0) : 0;
        if (autre && (!pose || desserte(autre) > desserte(pose) || (desserte(autre) === desserte(pose) && autre.rayon > pose.rayon))) {
          aInverser = entrees[seuils.indexOf(p)];
          pose = autre;
        }
      }
      if (aInverser && (b.floors > 1 || pose?.comble)) aInverser.gondADroite = true;
    }
    if (comble && !tour && !pose?.comble) {
      if (b.floors === 1) {
        const droite = voleeDroite(plan, lot, comble, entrees, interieurs);
        if (droite) { escaliers.push(droite); continue; }
      }
      pose = implantation(planHaut, aveugles, seuils, comble, denivele, plateformes, arrivee, { lot, tours: interieurs }) ?? pose;
    }
    if (!pose || (b.floors === 1 && !pose.comble)) continue;
    const niveaux = b.floors + (pose.comble ? 1 : 0);
    const marches = Math.ceil((pose.comble ? Math.max(denivele, b.story) : b.story) / CONTREMARCHE_M);
    const escalier: EscalierDuBati = { ...pose, emprise: e.id, niveaux, story: b.story, marches };
    if (b.floors > 1 && comble && !pose.comble && !b.visExterieure && !plateformes.length) {
      const prolongement = voleeDroite(plan, lot, comble, [], interieurs, escalier);
      if (prolongement) escalier.prolongement = prolongement;
      else if (RAYONS_DE_REPLI_M.some((r) => r < escalier.rayon) && voleeDroite(plan, lot, comble, [], interieurs)) {
        for (const rayon of RAYONS_DE_REPLI_M) {
          if (rayon >= escalier.rayon) continue;
          const droite = voleeDroite(plan, lot, comble, [], interieurs, { ...escalier, rayon });
          if (!droite) continue;
          escalier.rayon = rayon;
          escalier.prolongement = droite;
          break;
        }
      }
    }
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
