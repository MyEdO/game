/**
 * L'ESPACE LIBRE DES BÂTIMENTS (MyEdO/game#7260) : où un corps tient debout et par où il passe, en mètres du relevé, sans
 * case. Il lit le plan (`plan.ts`) que la 3D bâtit : rien n'arrête la marche qui ne se voie.
 */
import { abscisseSurLeSegment, carreDeLaDistanceAuSegment } from '../../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../../geometry/indexDeBoites';
import { dansLeContour } from '../../decorDeCarte';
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
/** L'écart (m) sous lequel un pied est au plancher, et non sur une marche. */
export const PIED_A_PLAT_M = 0.05;
/** Le côté (m) d'une cellule où se rangent les bâtiments et leurs pleins. */
const CELLULE_M = 16;

export interface MilieuDesBatiments {
  /** Le battant du passage est-il ouvert ? */
  ouverte: (passage: string) => boolean;
  /** Les pleins posés dans les bâtiments : conduits de cheminée, meubles. */
  obstacles?: readonly Pick<Conduit, 'contour' | 'bas' | 'haut'>[];
  /** Le toit au-dessus d'un plancher de comble. */
  comble?: (plancher: PlancherDuPlan) => Pick<Comble, 'hauteurLibre' | 'trajetDegage'> | undefined;
  /** Le sol hors des bâtiments, `null` où l'on n'entre pas. */
  dehors?: (p: Point, y: number) => number | null;
  /** Ce qui, hors des plans, laisse passer un corps au rez : la rue, ses décors, ses maisons sans plan. */
  passeAuRez?: (de: Point, vers: Point) => boolean;
  /** Le rayon (m) du corps. */
  rayonM?: number;
}

const pente = ({ a, b, bas, haut }: Troncon, p: Point) => bas + (haut - bas) * abscisseSurLeSegment(p, a, b);

/** Un corps prêt à prendre la montée par le bout qui est à sa cote. */
const auPied = ({ a, b, bas, haut, contour: [g, , , d] }: Troncon, p: Point, y: number, rayonM: number) => {
  const l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, demi = Math.hypot(g.x - d.x, g.y - d.y) / 2;
  const [bout, sens] = Math.abs(bas - y) <= Math.abs(haut - y) ? [a, -1] : [b, 1];
  const v = { x: p.x - bout.x, y: p.y - bout.y }, devant = sens * (v.x * u.x + v.y * u.y);
  return Math.min(Math.abs(bas - y), Math.abs(haut - y)) <= ENJAMBEE_M && devant >= 0 && devant <= 2 * rayonM && Math.abs(v.x * u.y - v.y * u.x) <= demi;
};

/** Un trajet hors de portée d'une paroi. */
const loin = ({ a, b }: { a: Point; b: Point }, de: Point, vers: Point, rayonM: number) =>
  Math.sqrt(carreDeLaDistanceAuSegment(vers, a, b)) - Math.hypot(vers.x - de.x, vers.y - de.y) > rayonM + 0.5;

/** Les parts pleines d'une paroi pour un corps au pied `y`, chacune un rectangle. */
export function pleinDe({ a, b, epaisseur, baies, bas }: Paroi, y: number, ouverte: MilieuDesBatiments['ouverte']): Point[][] {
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

export function espaceLibre(plans: readonly PlanDuBatiment[], { ouverte, obstacles = [], comble, dehors, passeAuRez, rayonM = RAYON_DE_L_OEIL_M }: MilieuDesBatiments) {
  const lieux = plans.map((plan) => {
    const parois = plan.planchers.flatMap((c) => c.parois), troncons = plan.volees.flatMap((v) => v.troncons);
    const points = [...plan.planchers.flatMap((c) => [c.contour, ...(c.tourelles ?? [])].flat()), ...troncons.flatMap((t) => t.contour)];
    return [boiteDe(points, 2 * rayonM), { ...plan, parois, troncons }] as const;
  });
  const unLieu = indexDeBoites(lieux, CELLULE_M);
  const unPlein = indexDeBoites(obstacles.map((o) => [boiteDe(o.contour, rayonM), o] as const), CELLULE_M);
  const autour = (de: Point, vers = de) => {
    const pres: typeof lieux[number][1][] = [];
    unLieu(de, vers, (l) => { pres.push(l); return false; });
    return pres;
  };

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
    const tete = y + EYE_H, r2 = rayonM ** 2;
    if (unPlein(de, vers, (o) => o.bas < tete && o.haut > y + ENJAMBEE_M && toucheLeBati(o.contour, r2, de, vers))) return false;
    if (passeAuRez && (Math.abs(y) < ENJAMBEE_M || !touche(de, vers)) && !passeAuRez(de, vers)) return false;
    return autour(de, vers).every(({ planchers, parois, troncons }) =>
      planchers.every((c) => !c.tourelles || Math.abs(c.sol - y) > PIED_A_PLAT_M || !surLePlancher(vers, c)
        || (comble?.(c)?.trajetDegage?.(de, vers, HAUTEUR_DE_TETE_M) ?? true))
      && parois.every((paroi) => paroi.bas >= tete || paroi.haut <= y + ENJAMBEE_M
        || (paroi.nature === 'gardeCorps' && paroi.bas > y + ENJAMBEE_M) || loin(paroi, de, vers, rayonM)
        || pleinDe(paroi, y, ouverte).every((plein) => !toucheLeBati(plein, r2, de, vers)))
      && troncons.every((t) => {
        const basse = y + ENJAMBEE_M;
        if (t.haut <= basse || t.bas >= tete || dansLeContour(vers, t.contour) || auPied(t, vers, y, rayonM)) return true;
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

  /** Le pas de `de` à `vers` tenté depuis la cote `y`, ramené vers l'axe de la volée où l'on est quand un mur l'arrête. */
  function avancer(de: Point, vers: Point, y: number): { p: Point; y: number } | null {
    const h = aller(de, vers, y);
    if (h !== null) return { p: vers, y: h };
    const t = autour(de).flatMap((l) => l.troncons).find((v) => dansLeContour(de, v.contour) && Math.abs(pente(v, de) - y) <= ENJAMBEE_M);
    if (!t) return null;
    const axe = entrePoints(t.a, t.b, abscisseSurLeSegment(vers, t.a, t.b)), ecart = Math.hypot(axe.x - vers.x, axe.y - vers.y);
    const p = ecart ? entrePoints(vers, axe, Math.min(1, Math.hypot(vers.x - de.x, vers.y - de.y) / ecart)) : vers, cote = aller(de, p, y);
    return cote === null ? null : { p, y: cote };
  }

  /** Le bâtiment et la pièce où se tient un pied à la cote `y`. */
  function pieceA(p: Point, y: number): { batiment: string; niveau: number; piece?: string } | undefined {
    for (const lieu of autour(p)) for (const c of lieu.planchers) {
      if (Math.abs(c.sol - y) > ENJAMBEE_M || !surLePlancher(p, c)) continue;
      return { batiment: lieu.id, niveau: c.niveau, piece: c.pieces.find((q) => dansLeContour(p, q.contour))?.id };
    }
  }
  /** Un plan porte-t-il à ce point ou sur ce trajet, ou tout près. */
  const touche = (de: Point, vers = de) => unLieu(de, vers, () => true);
  return { sol, passe, aller, avancer, pieceA, touche };
}
