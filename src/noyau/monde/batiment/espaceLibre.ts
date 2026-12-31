/**
 * L'ESPACE LIBRE DES BÂTIMENTS (MyEdO/game#7260) : où un corps tient debout et par où il passe, en mètres du relevé, sans
 * case. Il lit le plan (`plan.ts`) que la 3D bâtit : rien n'arrête la marche qui ne se voie.
 */
import { abscisseSurLeSegment, dansLeContour, seCoupent } from '../../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../../geometry/indexDeBoites';
import type { Conduit } from '../bati/cheminees';
import type { Comble } from '../bati/combleHabitable';
import { ENJAMBEE_M, EYE_H, RAYON_DE_L_OEIL_M } from '../relief';
import { toucheLeBati } from '../volume/partsDesCases';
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

/** Le pas (m) d'un trajet suivi. */
const PAS_M = 0.1;
/** L'écart (m) sous lequel un pied est au plancher, et non sur une marche. */
export const PIED_A_PLAT_M = 0.05;
/** Le côté (m) d'une cellule où se rangent les bâtiments. */
const CELLULE_M = 16;
/** Le côté (m) d'une maille où se rangent les pleins, et les parois, les planchers et les montées d'un bâtiment. */
const MAILLE_M = 1;

export interface MilieuDesBatiments {
  /** Le battant du passage est-il ouvert ? */
  ouverte: (passage: string) => boolean;
  /** Les pleins posés dans les bâtiments : conduits de cheminée, meubles. */
  obstacles?: readonly Pick<Conduit, 'contour' | 'bas' | 'haut'>[];
  /** Le toit au-dessus d'un plancher de comble. */
  comble?: (plancher: PlancherDuPlan) => Pick<Comble, 'hauteurLibre' | 'trajetDegage'> | undefined;
  /** Le sol hors des bâtiments, `null` où l'on n'entre pas. */
  dehors?: (p: Point, y: number) => number | null;
  /** La voie d'un pont qui passe au-dessus d'un bâtiment. */
  tablier?: (p: Point, y: number) => number | undefined;
  /** Ce qui, hors des plans, laisse passer un corps au rez : la rue, ses décors, ses maisons sans plan. */
  passeAuRez?: (de: Point, vers: Point, y: number) => boolean;
  /** Le corps passe-t-il au travers de tout plein ? Son sol seul l'arrête. DPG 34 l.255 */
  traversant?: boolean;
  /** Le rayon (m) du corps. */
  rayonM?: number;
}

const pente = ({ a, b, bas, haut }: Troncon, p: Point) => bas + (haut - bas) * abscisseSurLeSegment(p, a, b);

/** La cote où commence le plein d'une montée. */
const piedDe = ({ bas, massif }: Troncon) => massif ?? bas;

/** Un corps prêt à prendre la montée par le bout qui est à sa cote. */
const auPied = ({ a, b, bas, haut, contour: [g, , , d] }: Troncon, p: Point, y: number, rayonM: number) => {
  const l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, demi = Math.hypot(g.x - d.x, g.y - d.y) / 2;
  const [bout, sens] = Math.abs(bas - y) <= Math.abs(haut - y) ? [a, -1] : [b, 1];
  const v = { x: p.x - bout.x, y: p.y - bout.y }, devant = sens * (v.x * u.x + v.y * u.y);
  return Math.min(Math.abs(bas - y), Math.abs(haut - y)) <= ENJAMBEE_M && devant >= 0 && devant <= 2 * rayonM && Math.abs(v.x * u.y - v.y * u.x) <= demi;
};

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

export function espaceLibre(plans: readonly PlanDuBatiment[], { ouverte, obstacles = [], comble, dehors, tablier, passeAuRez, traversant, rayonM = RAYON_DE_L_OEIL_M }: MilieuDesBatiments) {
  const lieux = plans.map((plan) => {
    const troncons = plan.volees.flatMap((v) => v.troncons), contourDe = (c: PlancherDuPlan) => [c.contour, ...(c.tourelles ?? [])].flat();
    const indexer = () => ({
      unPlancher: indexDeBoites(plan.planchers.map((c) => [boiteDe(contourDe(c)), c] as const), MAILLE_M),
      etages: plan.planchers.filter((c) => c.parois.length).map(({ parois }) => ({
        bas: Math.min(...parois.map((p) => p.bas)), haut: Math.max(...parois.map((p) => p.haut)),
        uneParoi: indexDeBoites(parois.map((p) => [boiteDe([p.a, p.b], rayonM + p.epaisseur / 2), p] as const), MAILLE_M),
      })),
      unTroncon: indexDeBoites(troncons.map((t) => [boiteDe(t.contour, rayonM), t] as const), MAILLE_M),
      /** Les bords où le sol d'un plancher commence ou s'arrête. */
      unBord: indexDeBoites(plan.planchers.flatMap((plancher) => [plancher.contour, ...plancher.trous, ...(plancher.tourelles ?? [])]
        .flatMap((c) => c.map((a, i) => { const b = c[(i + 1) % c.length]; return [boiteDe([a, b]), { a, b, plancher }] as const; }))), MAILLE_M),
    });
    let index: ReturnType<typeof indexer> | undefined;
    return [boiteDe([...plan.planchers.flatMap(contourDe), ...troncons.flatMap((t) => t.contour)], 2 * rayonM), { ...plan, troncons, pres: () => index ??= indexer() }] as const;
  });
  const unLieu = indexDeBoites(lieux, CELLULE_M);
  const unPlein = indexDeBoites(obstacles.map((o) => [boiteDe(o.contour, rayonM), o] as const), MAILLE_M);
  /** Les pleins de chaque paroi, au dernier pied et aux derniers battants où elle s'est lue. */
  const lus = new Map<Paroi, { y: number; ouvertes: string; pleins: Point[][] }>();
  const pleinsDe = (paroi: Paroi, y: number) => {
    const ouvertes = paroi.baies.map((o) => (o.battant && !ouverte(o.passage) ? '0' : '1')).join('');
    let lu = lus.get(paroi);
    if (lu?.y !== y || lu.ouvertes !== ouvertes) lus.set(paroi, lu = { y, ouvertes, pleins: pleinDe(paroi, y, ouverte) });
    return lu.pleins;
  };
  const autour = (de: Point, vers = de) => {
    const pres: typeof lieux[number][1][] = [];
    unLieu(de, vers, (l) => { pres.push(l); return false; });
    return pres;
  };

  const comptePour = (h: number, y: number) => h >= y - ENJAMBEE_M && h < y + ENJAMBEE_M + HAUTEUR_DE_TETE_M;
  /** Le sol où un pied quitté à la cote `y` se pose en `p` ; `null` s'il n'y tient pas debout. */
  function sol(p: Point, y: number): number | null {
    let ici: number | null = null, auRezDUnPlan = false;
    const surfaces: number[] = [], massifs: number[] = [];
    unLieu(p, p, (lieu) => {
      const { unPlancher, unTroncon } = lieu.pres();
      unPlancher(p, p, (c) => {
        const compte = comptePour(c.sol, y);
        if ((!compte && (auRezDUnPlan || c.niveau !== 0)) || !surLePlancher(p, c)) return false;
        auRezDUnPlan ||= c.niveau === 0;
        if (!compte || dansUn(p, c.trous)) return false;
        const toit = c.comble && Math.abs(c.sol - y) <= ENJAMBEE_M && comble?.(c);
        if (!toit || toit.hauteurLibre(p.x, p.y) >= HAUTEUR_DE_TETE_M) surfaces.push(c.sol);
        return false;
      });
      unTroncon(p, p, (t) => { if (t.haut >= y - ENJAMBEE_M && piedDe(t) < y + ENJAMBEE_M + HAUTEUR_DE_TETE_M && dansLeContour(p, t.contour)) (t.massif === undefined ? surfaces : massifs).push(pente(t, p)); return false; });
      return false;
    });
    const [auDessus, enPlein] = [tablier?.(p, y) ?? null, dehors?.(p, y) ?? null];
    const h = auDessus !== enPlein && auRezDUnPlan ? auDessus : enPlein;
    if (h !== null) surfaces.push(h);
    for (const h of [...surfaces, ...massifs]) if (Math.abs(h - y) <= ENJAMBEE_M && (ici === null || h > ici)) ici = h;
    if (ici === null) return null;
    const pied = ici;
    return massifs.some((h) => h > pied + ENJAMBEE_M) || surfaces.some((h) => h > pied + ENJAMBEE_M && h < pied + HAUTEUR_DE_TETE_M - 0.05) ? null : ici;
  }

  /** Le corps au pied `y` va-t-il de `de` à `vers` sans toucher un mur, un garde-corps ni une volée ? */
  function passe(de: Point, vers: Point, y: number): boolean {
    if (traversant) return true;
    const tete = y + EYE_H, r2 = rayonM ** 2;
    if (unPlein(de, vers, (o) => o.bas < tete && o.haut > y + ENJAMBEE_M && toucheLeBati(o.contour, r2, de, vers))) return false;
    if (passeAuRez && (Math.abs(y) < ENJAMBEE_M || !touche(de, vers)) && !passeAuRez(de, vers, y)) return false;
    return !autour(de, vers).map((l) => l.pres()).some(({ unPlancher, etages, unTroncon }) =>
      unPlancher(vers, vers, (c) => !!c.tourelles && Math.abs(c.sol - y) <= PIED_A_PLAT_M && surLePlancher(vers, c)
        && !(comble?.(c)?.trajetDegage?.(de, vers, HAUTEUR_DE_TETE_M) ?? true))
      || etages.some((etage) => etage.bas < tete && etage.haut > y + ENJAMBEE_M && etage.uneParoi(de, vers, (paroi) => paroi.bas < tete && paroi.haut > y + ENJAMBEE_M
        && !(paroi.nature === 'gardeCorps' && paroi.bas > y + ENJAMBEE_M)
        && pleinsDe(paroi, y).some((plein) => toucheLeBati(plein, r2, de, vers))))
      || unTroncon(de, vers, (t) => {
        const basse = y + ENJAMBEE_M;
        if (t.haut <= basse || piedDe(t) >= tete || dansLeContour(vers, t.contour) || auPied(t, vers, y, rayonM)) return false;
        const denivele = t.haut - t.bas, part = (h: number) => denivele ? Math.min(1, Math.max(0, (h - t.bas) / denivele)) : +(h > t.bas);
        const [debut, fin] = [denivele ? part(basse) : 0, denivele && t.massif === undefined ? part(tete) : 1];
        const largeur = Math.hypot(t.contour[0].x - t.contour[3].x, t.contour[0].y - t.contour[3].y);
        return fin - debut >= 1e-6 && toucheLeBati(bande(entrePoints(t.a, t.b, debut), entrePoints(t.a, t.b, fin), largeur / 2), r2, de, vers);
      }));
  }

  /** Le rez, les combles et les abords d'une volée se jugent pas à pas ; entre des murs seuls, un trajet de plain-pied se juge d'un bloc. */
  const parPas = (de: Point, vers: Point) => !!passeAuRez || !!comble || autour(de, vers).some((l) => l.pres().unTroncon(de, vers, () => true));

  /** Le sol est-il le même, à la cote `y`, sur tout le trajet que ne gêne nulle volée ? */
  const dUnSeulSol = (de: Point, vers: Point, y: number, n: number) => {
    if (tablier || sol(vers, y) !== y) return false;
    if (dehors) {
      const h = dehors(vers, y);
      for (let i = 1; i < n; i++) if (dehors(entrePoints(de, vers, i / n), y) !== h) return false;
    }
    return !unLieu(de, vers, (l) => l.pres().unBord(de, vers, ({ a, b, plancher: c }) => (c.niveau === 0 || comptePour(c.sol, y)) && seCoupent(de, vers, a, b)));
  };

  /** La cote du pied au bout du trajet de `de`, quitté à la cote `y`, à `vers` ; `null` si quelque chose l'arrête. */
  function aller(de: Point, vers: Point, y: number): number | null {
    const n = Math.max(1, Math.ceil(Math.hypot(vers.x - de.x, vers.y - de.y) / PAS_M));
    const pasAPas = n > 1 && parPas(de, vers);
    if (n > 1 && !pasAPas && dUnSeulSol(de, vers, y, n)) return passe(de, vers, y) ? y : null;
    let depart = de, ici = de, cote = y;
    for (let i = 1; i <= n; i++) {
      const suivant = entrePoints(de, vers, i / n), h = sol(suivant, cote);
      if (h === null) return null;
      if (ici !== depart && (pasAPas || h !== cote)) {
        if (!passe(depart, ici, cote)) return null;
        depart = ici;
      }
      [ici, cote] = [suivant, h];
    }
    return passe(depart, ici, cote) ? cote : null;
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
  /** Un plan porte-t-il à ce point ou sur ce trajet, ou tout près. */
  const touche = (de: Point, vers = de) => unLieu(de, vers, () => true);
  return { sol, passe, aller, avancer, pieceA, touche };
}
