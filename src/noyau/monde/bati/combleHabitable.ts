/** LE COMBLE OÙ L'ON MARCHE : son sol, la hauteur libre sous le toit et dans les tourelles, et ce que ses murs arrêtent. */
import { RETOUR_DE_POSE_M } from '../../../data/schemas/piecesDArete';
import { carreDeLaDistanceAuSegment, dansLeContour, seCoupent } from '../../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../../geometry/indexDeBoites';
import { EYE_H, RAYON_DE_L_OEIL_M } from '../relief';
import type { Emprise, Scene } from '../scene';
import { emprisesDuBati, type Emprise3 } from './angles';
import type { PointDeBati } from './atelier';
import { enTerrasse } from './comble';
import { lotDe } from './lot';
import { interieurDeTourelle } from './tourelles';

type Point = { x: number; y: number };
export type Bord = { a: Point; b: Point };
export const MARGE_SOUS_TOIT_M = 0.15;
/** Ce qu'un corps garde d'écart au parement : l'épaisseur du mur et son rayon. */
export const MARGE_M = RETOUR_DE_POSE_M + RAYON_DE_L_OEIL_M;

export function trajetLibre(de: Point, vers: Point, bords: readonly Bord[], marge: number) {
  const r2 = marge * marge;
  return bords.every(({ a, b }) => !seCoupent(de, vers, a, b)
    && carreDeLaDistanceAuSegment(de, a, b) >= r2 && carreDeLaDistanceAuSegment(vers, a, b) >= r2
    && carreDeLaDistanceAuSegment(a, de, vers) >= r2 && carreDeLaDistanceAuSegment(b, de, vers) >= r2);
}

/** Le comble ou la terrasse où marcher : son sol, la hauteur libre au point du relevé, et la marche libre de `de` à `vers` sous `hauteur`. */
export interface Comble {
  sol: number;
  /** Une terrasse. */
  aCiel?: true;
  /** Les lignes de faîte, au sol. */
  faites: readonly Bord[];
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
  const unBord = indexDeBoites(bords.map((b) => [boiteDe([b.a, b.b], MARGE_M), b] as const), 1);
  const hauteurLibre = (x: number, z: number) => {
    const p = { x, y: z };
    let libre = Math.max(versant(p), sousCoiffe(p));
    unBord(p, p, (bord) => {
      if (bord.libre < libre && carreDeLaDistanceAuSegment(p, bord.a, bord.b) < MARGE_M ** 2) libre = bord.libre;
      return false;
    });
    return libre;
  };
  return {
    ...comble, hauteurLibre,
    trajetDegage(de, vers, hauteur) {
      if (unBord(de, vers, (b) => b.libre < hauteur && !trajetLibre(de, vers, [b], MARGE_M))) return false;
      const dx = vers.x - de.x, dz = vers.y - de.y;
      const pas = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 0.1));
      for (let i = 0; i <= pas; i++) {
        if (hauteurLibre(de.x + dx * i / pas, de.y + dz * i / pas) < hauteur) return false;
      }
      return true;
    },
  };
}

/** Au-dessus d'une salle plus haute (m), nef ou porche, le comble ne s'habite pas. MyEdO/game#7260 */
const SALLE_SANS_COMBLE_M = 6;

/** Le comble de la maison `e`, si l'œil s'y tient debout sous le toit ou dans une tourelle. */
export function combleHabitable(e: Emprise, scene: Scene): Comble | undefined {
  const plan = emprisesDuBati({ ...scene, emprises: [e] }).get(e.id);
  return plan && combleDuPlan(plan, lotDe(e, scene), interieursDesTourelles(e, scene));
}

export const interieursDesTourelles = (e: Emprise, scene: Scene) =>
  e.batisseur?.type === 'maisonMarchande' ? (e.batisseur.tourelles ?? []).map((t) => interieurDeTourelle(e, scene, t)) : [];

export function combleDuPlan(plan: Emprise3, { maison, repere, comble: toit }: ReturnType<typeof lotDe>, tours: ReturnType<typeof interieurDeTourelle>[]): Comble | undefined {
  if (enTerrasse(maison)) return {
    sol: plan.h, aCiel: true, faites: [],
    hauteurLibre: (x, y) => (tours.some(({ contour }) => dansLeContour({ x, y }, contour)) ? 0 : Infinity),
  };
  if (maison.charpente || maison.tourelles?.some((t) => t.ouverte) || plan.h - (maison.floors - 1) * maison.story > SALLE_SANS_COMBLE_M) return;
  if (maison.rise < EYE_H + MARGE_SOUS_TOIT_M && !tours.some((t) => t.sommet >= EYE_H + MARGE_SOUS_TOIT_M)) return;
  const rapport = maison.visExterieure?.rapportSommet ?? 1;
  const ca = Math.cos(repere.a) / rapport, sa = Math.sin(repere.a) / rapport;
  const c = Math.cos(repere.a), s = Math.sin(repere.a);
  const monde = ([u, , v]: PointDeBati): Point => ({ x: repere.x + c * u - s * v, y: repere.z + s * u + c * v });
  const comble: Comble = {
    sol: plan.h,
    faites: toit.lignes().filter((l) => l.sorte === 'faitage').map(({ a, b }) => ({ a: monde(a), b: monde(b) })),
    hauteurLibre(x, z) {
      const dx = x - repere.x, dz = z - repere.z;
      return toit.hauteur(ca * dx + sa * dz, -sa * dx + ca * dz) - plan.h;
    },
  };
  return tours.length ? avecTourelles(comble, plan, tours) : comble;
}
