/**
 * L'ESPACE LIBRE DES BÂTIMENTS (MyEdO/game#7260) : où un corps tient debout et par où il passe, en mètres du relevé, sans
 * case. Il lit le plan (`plan.ts`) que la 3D bâtit : rien n'arrête la marche qui ne se voie.
 */
import { abscisseSurLeSegment, carreDeLaDistanceAuSegment, dansLeContour } from '../../../geometry/contour';
import type { Conduit } from '../bati/cheminees';
import type { Comble } from '../bati/combleHabitable';
import { EYE_H } from '../iso';
import { RAYON_DE_L_OEIL_M, toucheLeBati } from '../volume/partsDesCases';
import {
  bande,
  dansUn,
  entrePoints,
  HAUTEUR_DE_TETE_M,
  type Paroi,
  type PlancherDuPlan,
  type PlanDuBatiment,
  type Point,
  surLePlancher,
  type Troncon,
} from './plan';

/** La plus haute marche (m) qu'un pied franchit. */
export const ENJAMBEE_M = 0.45;
/** Le pas (m) d'un trajet suivi. */
const PAS_M = 0.1;
/** Le côté (m) d'une parcelle, qui ne garde que ce qu'un pas peut y rencontrer. */
const PARCELLE_M = 1;
/** La portée (m) d'un pas autour de sa parcelle : le corps, le pas et la demi-épaisseur d'un mur, ou le pied d'une volée. */
const PORTEE_M = 2 * RAYON_DE_L_OEIL_M + 0.5;
/** L'écart (m) sous lequel un pied est au plancher, et non sur une marche. */
const PIED_A_PLAT_M = 0.05;

export interface MilieuDesBatiments {
  /** Le battant du passage est-il ouvert ? */
  ouverte: (passage: string) => boolean;
  /** Les pleins posés dans les bâtiments : conduits de cheminée, meubles. */
  obstacles?: readonly Pick<Conduit, 'contour' | 'bas' | 'haut'>[];
  /** Le toit au-dessus d'un plancher de comble. */
  comble?: (plancher: PlancherDuPlan) => Pick<Comble, 'hauteurLibre' | 'trajetDegage'> | undefined;
  /** Le sol hors des bâtiments, `null` où l'on n'entre pas. */
  dehors?: (p: Point, y: number) => number | null;
}

const pente = ({ a, b, bas, haut }: Troncon, p: Point) => bas + (haut - bas) * abscisseSurLeSegment(p, a, b);

/** Un corps prêt à prendre la montée par le bout qui est à sa cote. */
const auPied = ({ a, b, bas, haut, contour: [g, , , d] }: Troncon, p: Point, y: number) => {
  const l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, demi = Math.hypot(g.x - d.x, g.y - d.y) / 2;
  const [bout, sens] = Math.abs(bas - y) <= Math.abs(haut - y) ? [a, -1] : [b, 1];
  const v = { x: p.x - bout.x, y: p.y - bout.y }, devant = sens * (v.x * u.x + v.y * u.y);
  return Math.min(Math.abs(bas - y), Math.abs(haut - y)) <= ENJAMBEE_M && devant >= 0 && devant <= 2 * RAYON_DE_L_OEIL_M && Math.abs(v.x * u.y - v.y * u.x) <= demi;
};

/** Un trajet hors de portée d'une paroi ou d'une montée. */
const loin = ({ a, b }: { a: Point; b: Point }, de: Point, vers: Point, demi = 0.5) =>
  Math.sqrt(carreDeLaDistanceAuSegment(vers, a, b)) - Math.hypot(vers.x - de.x, vers.y - de.y) > RAYON_DE_L_OEIL_M + demi;

/** Les parts pleines d'une paroi pour un corps au pied `y`, chacune un rectangle. */
function pleinDe({ a, b, epaisseur, baies, bas }: Paroi, y: number, ouverte: MilieuDesBatiments['ouverte']): Point[][] {
  const l = Math.hypot(b.x - a.x, b.y - a.y);
  const libres = baies.filter((o) => (!o.battant || ouverte(o.passage)) && y + ENJAMBEE_M >= bas + o.bas && y + EYE_H <= bas + o.haut + ENJAMBEE_M / 2)
    .sort((o, q) => o.debut - q.debut);
  const pleins: Point[][] = [];
  let debut = 0;
  const jusqua = (fin: number) => { if (fin - debut > 1e-6) pleins.push(bande(entrePoints(a, b, debut / l), entrePoints(a, b, fin / l), epaisseur / 2)); };
  for (const o of libres) {
    jusqua(Math.min(l, o.debut));
    debut = Math.max(debut, o.fin);
  }
  jusqua(l);
  return pleins;
}

export function espaceLibre(plans: readonly PlanDuBatiment[], { ouverte, obstacles = [], comble, dehors }: MilieuDesBatiments) {
  const lieux = plans.map((plan) => {
    const parois = plan.planchers.flatMap((c) => c.parois), troncons = plan.volees.flatMap((v) => v.troncons);
    const points = [...plan.planchers.flatMap((c) => [c.contour, ...(c.tourelles ?? [])].flat()), ...troncons.flatMap((t) => t.contour)];
    const xs = points.map((p) => p.x), ys = points.map((p) => p.y), r = 2 * RAYON_DE_L_OEIL_M;
    return { ...plan, parois, troncons, x0: Math.min(...xs) - r, x1: Math.max(...xs) + r, y0: Math.min(...ys) - r, y1: Math.max(...ys) + r };
  });
  const parcelles = new Map<number, { lieux: typeof lieux; obstacles: typeof obstacles }>();
  /** Ce qu'un pas dans la parcelle de `p` peut rencontrer. */
  const parcelleDe = ({ x, y }: Point) => {
    const cx = Math.floor(x / PARCELLE_M), cy = Math.floor(y / PARCELLE_M), cle = cx * 1e6 + cy;
    const connue = parcelles.get(cle);
    if (connue) return connue;
    const x0 = cx * PARCELLE_M - PORTEE_M, y0 = cy * PARCELLE_M - PORTEE_M, cote = PARCELLE_M + 2 * PORTEE_M;
    const pres = (contour: readonly Point[]) => contour.some((q) => q.x >= x0) && contour.some((q) => q.x <= x0 + cote) && contour.some((q) => q.y >= y0) && contour.some((q) => q.y <= y0 + cote);
    const parcelle = {
      obstacles: obstacles.filter((o) => pres(o.contour)),
      lieux: lieux.map((l) => ({ ...l, planchers: l.planchers.filter((c) => pres(c.contour) || c.tourelles?.some(pres)), parois: l.parois.filter(({ a, b }) => pres([a, b])), troncons: l.troncons.filter((s) => pres(s.contour)) })),
    };
    parcelles.set(cle, parcelle);
    return parcelle;
  };
  const autour = (p: Point) => parcelleDe(p).lieux.filter((l) => p.x >= l.x0 && p.x <= l.x1 && p.y >= l.y0 && p.y <= l.y1);

  /** Le sol où un pied quitté à la cote `y` se pose en `p` ; `null` s'il n'y tient pas debout. */
  function sol(p: Point, y: number): number | null {
    let ici: number | null = null, dedans = false;
    const surfaces: number[] = [];
    for (const lieu of autour(p)) {
      for (const c of lieu.planchers) {
        if (!surLePlancher(p, c)) continue;
        if (c.niveau === 0) dedans = true;
        if (dansUn(p, c.trous)) continue;
        const toit = c.comble && Math.abs(c.sol - y) <= ENJAMBEE_M && comble?.(c);
        if (!toit || toit.hauteurLibre(p.x, p.y) >= HAUTEUR_DE_TETE_M) surfaces.push(c.sol);
      }
      for (const t of lieu.troncons) if (dansLeContour(p, t.contour)) surfaces.push(pente(t, p));
    }
    if (!dedans) {
      const h = dehors ? dehors(p, y) : null;
      if (h !== null) surfaces.push(h);
    }
    for (const h of surfaces) if (Math.abs(h - y) <= ENJAMBEE_M && (ici === null || h > ici)) ici = h;
    if (ici === null) return null;
    const pied = ici;
    return surfaces.some((h) => h > pied + ENJAMBEE_M && h < pied + HAUTEUR_DE_TETE_M - 0.05) ? null : ici;
  }

  /** Le corps au pied `y` va-t-il de `de` à `vers` sans toucher un mur, un garde-corps ni une volée ? */
  function passe(de: Point, vers: Point, y: number): boolean {
    const tete = y + EYE_H, r2 = RAYON_DE_L_OEIL_M ** 2;
    if (parcelleDe(vers).obstacles.some((o) => o.bas < tete && o.haut > y + ENJAMBEE_M && toucheLeBati(o.contour, r2, de, vers))) return false;
    return autour(vers).every(({ planchers, parois, troncons }) =>
      planchers.every((c) => !c.tourelles || Math.abs(c.sol - y) > PIED_A_PLAT_M || !surLePlancher(vers, c)
        || (comble?.(c)?.trajetDegage?.(de, vers, HAUTEUR_DE_TETE_M) ?? true))
      && parois.every((paroi) => paroi.bas >= tete || paroi.haut <= y + ENJAMBEE_M
        || (paroi.nature === 'gardeCorps' && paroi.bas > y + ENJAMBEE_M) || loin(paroi, de, vers)
        || pleinDe(paroi, y, ouverte).every((plein) => !toucheLeBati(plein, r2, de, vers)))
      && troncons.every((t) => {
        const basse = y + ENJAMBEE_M;
        if (t.haut <= basse || t.bas >= tete || dansLeContour(vers, t.contour) || auPied(t, vers, y)) return true;
        const denivele = t.haut - t.bas, part = (h: number) => denivele ? Math.min(1, Math.max(0, (h - t.bas) / denivele)) : +(h > t.bas);
        const [debut, fin] = [denivele ? part(basse) : 0, denivele ? part(tete) : 1];
        const largeur = Math.hypot(t.contour[0].x - t.contour[3].x, t.contour[0].y - t.contour[3].y);
        return fin - debut < 1e-6 || !toucheLeBati(bande(entrePoints(t.a, t.b, debut), entrePoints(t.a, t.b, fin), largeur / 2), r2, de, vers);
      }));
  }

  /** La cote du pied au bout du trajet de `de`, quitté à la cote `y`, à `vers` ; `null` si quelque chose l'arrête. */
  function aller(de: Point, vers: Point, y: number): number | null {
    const n = Math.max(1, Math.ceil(Math.hypot(vers.x - de.x, vers.y - de.y) / PAS_M));
    let ici = de, cote = y;
    for (let i = 1; i <= n; i++) {
      const suivant = entrePoints(de, vers, i / n), h = sol(suivant, cote);
      if (h === null || !passe(ici, suivant, h)) return null;
      [ici, cote] = [suivant, h];
    }
    return cote;
  }

  /** Le pas de `de` à `vers` tenté depuis la cote `y`, ramené vers l'axe de la volée où l'on est quand un mur l'arrête ; contre
   *  un garde-corps, le corps regagne d'abord cet axe sans monter. */
  function avancer(de: Point, vers: Point, y: number): { p: Point; y: number } | null {
    const h = aller(de, vers, y);
    if (h !== null) return { p: vers, y: h };
    const t = autour(de).flatMap((l) => l.troncons).find((v) => dansLeContour(de, v.contour) && Math.abs(pente(v, de) - y) <= ENJAMBEE_M);
    if (!t) return null;
    const pas = Math.hypot(vers.x - de.x, vers.y - de.y);
    for (const q of [vers, de]) {
      const axe = entrePoints(t.a, t.b, abscisseSurLeSegment(q, t.a, t.b)), ecart = Math.hypot(axe.x - q.x, axe.y - q.y);
      const p = ecart ? entrePoints(q, axe, Math.min(1, pas / ecart)) : q, cote = aller(de, p, y);
      if (cote !== null) return { p, y: cote };
    }
    return null;
  }

  /** Le bâtiment et la pièce où se tient un pied à la cote `y`. */
  function pieceA(p: Point, y: number): { batiment: string; niveau: number; piece?: string } | undefined {
    for (const lieu of autour(p)) for (const c of lieu.planchers) {
      if (Math.abs(c.sol - y) > ENJAMBEE_M || !surLePlancher(p, c)) continue;
      return { batiment: lieu.id, niveau: c.niveau, piece: c.pieces.find((q) => dansLeContour(p, q.contour))?.id };
    }
  }
  /** Un plan porte-t-il à ce point, ou tout près. */
  const touche = (p: Point) => autour(p).length > 0;
  return { sol, passe, aller, avancer, pieceA, touche };
}
