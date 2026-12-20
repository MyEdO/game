/** MyEdO/game#7024 sur les paquets livrés : dans chaque cadre décoré d'une carte, un lieu qu'une route de mer
 *  (`MapRoute.sea`) atteint touche la mer, et une route à pied reste à terre hors du symbole de ses bouts. */
import { describe, expect, it } from 'vitest';
import { listerProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { lireProjetLivre } from '../../../scripts/source/projetLivre.mjs';
import { ouvrirLeBanc } from '../../../src/noyau/banc.testkit';
import { ECRAN_DE_LA_CARTE_DU_MONDE, planDepuis } from '../../../src/noyau/carteEnVue';
import { dansLeContour } from '../../../src/noyau/decorDeCarte';
import { CADRE, RAYON_DU_LIEU, UNITES_DU_PLAN_DE_CARTE, auCadre, cadreDe, parseProject, type WorldMap } from '../../../src/noyau/worldMap';

type Point = { x: number; y: number };
type Cadre = ReturnType<typeof cadreDe>;

/** Les points du bord du symbole d'un lieu où la mer se cherche, autour de son centre. */
const POINTS_DU_BORD = 16;
/** Le bord du symbole d'un lieu, en unités de position autour de son centre : le cercle de son rayon au cadre (`RAYON_DU_LIEU`). */
const BORD = Array.from({ length: POINTS_DU_BORD }, (_, i) => {
  const angle = (i / POINTS_DU_BORD) * 2 * Math.PI;
  return { x: (Math.cos(angle) * RAYON_DU_LIEU * UNITES_DU_PLAN_DE_CARTE) / CADRE.w, y: (Math.sin(angle) * RAYON_DU_LIEU * UNITES_DU_PLAN_DE_CARTE) / CADRE.h };
});

/** Les contours des mers (`eau/mer`) du décor du cadre `cadre` de `carte` (`null` : le monde) ; `undefined` sans décor. */
function mersDuCadre(carte: WorldMap, cadre: Cadre): Point[][] | undefined {
  const decor = cadre === null ? carte.decor : carte.regions?.find((r) => r.id === cadre)?.plan?.decor;
  return decor?.zones.filter((z) => z.motif === 'eau/mer').map((z) => z.contour);
}

/** Les lieux de la carte `carte` qu'une route de mer atteint, chacun avec son cadre (`cadreDe`, `null` au monde) et les
 *  mers de ce cadre (`mersDuCadre`) ; un lieu dont le cadre n'a aucun décor n'y est pas. */
function ports(carte: WorldMap) {
  const atteints = new Set(carte.routes.filter((r) => r.sea).flatMap((r) => [r.a.id, r.b.id]));
  return carte.places.filter((p) => atteints.has(p.id)).flatMap((p) => {
    const cadre = cadreDe(carte, { lieu: p.id });
    const mers = mersDuCadre(carte, cadre);
    return mers ? [{ lieu: p, cadre, mers }] : [];
  });
}

/** Les ports de `carte` (`ports`) dont le symbole ne touche aucune mer de son cadre : ni son centre ni son bord (`BORD`)
 *  n'est dans le contour de l'une d'elles. */
function portsATerre(carte: WorldMap): string[] {
  return ports(carte)
    .filter(({ lieu, mers }) => ![{ x: 0, y: 0 }, ...BORD].some((d) => mers.some((m) => dansLeContour({ x: lieu.pos.x + d.x, y: lieu.pos.y + d.y }, m))))
    .map(({ lieu, cadre }) => `${lieu.id} (cadre ${cadre ?? 'monde'})`);
}

/** Où le segment `a`–`b` croise le segment `c`–`d` : la fraction de `a` vers `b`, `undefined` sans croisement. */
function croisement(a: Point, b: Point, c: Point, d: Point): number | undefined {
  const det = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x);
  if (det === 0) return undefined;
  const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / det;
  const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / det;
  return t >= 0 && t <= 1 && u >= 0 && u <= 1 ? t : undefined;
}

/** La longueur, en unités du cadre (`auCadre`), de ce que le tracé droit de `a` à `b` passe dans les contours `mers`
 *  hors du rayon du symbole de chacun de ses bouts (`RAYON_DU_LIEU`). */
function longueurEnMer(a: Point, b: Point, mers: readonly Point[][]): number {
  const [A, B] = [auCadre(a), auCadre(b)];
  const longueur = Math.hypot(B.x - A.x, B.y - A.y);
  const [debut, fin] = [RAYON_DU_LIEU / longueur, 1 - RAYON_DU_LIEU / longueur];
  if (!(debut < fin)) return 0;
  const coupes = mers.flatMap((m) => m.flatMap((s, i) => {
    const t = croisement(a, b, s, m[(i + 1) % m.length]);
    return t !== undefined && t > debut && t < fin ? [t] : [];
  }));
  const bornes = [debut, ...coupes.sort((x, y) => x - y), fin];
  return bornes.slice(1).reduce((somme, t, i) => {
    const milieu = (bornes[i] + t) / 2;
    const enMer = mers.some((m) => dansLeContour({ x: a.x + (b.x - a.x) * milieu, y: a.y + (b.y - a.y) * milieu }, m));
    return enMer ? somme + (t - bornes[i]) * longueur : somme;
  }, 0);
}

/** Les routes à pied de `carte` dans chacun de ses cadres décorés d'une mer (le monde, chaque ville à plan), telles que
 *  le plan les trace (`planDepuis`, sorties au bord comprises) : la route, le cadre, si l'un de ses bouts est une sortie
 *  (`LieuDuPlan.sortie`), et la longueur de son tracé droit entre ses deux lieux du plan qui passe en mer (`longueurEnMer`). */
function pistes(carte: WorldMap) {
  const banc = ouvrirLeBanc();
  banc.setState({ worldMap: carte });
  const cadres: Cadre[] = [null, ...(carte.regions ?? []).filter((r) => r.plan).map((r) => r.id)];
  return cadres.flatMap((cadre) => {
    const mers = mersDuCadre(carte, cadre);
    if (!mers?.length) return [];
    const plan = planDepuis(banc.getState(), carte, null, ECRAN_DE_LA_CARTE_DU_MONDE, cadre);
    const lieu = (id: string) => plan.lieux.find((l) => l.id === id)!;
    const pos = ({ x, y }: { x: number; y: number }) => ({ x: x * UNITES_DU_PLAN_DE_CARTE, y: y * UNITES_DU_PLAN_DE_CARTE });
    return plan.routes.filter((r) => !carte.routes.find((x) => x.id === r.route)!.sea).map((r) => {
      const [a, b] = [lieu(r.de), lieu(r.vers)];
      return { route: r.route, cadre, sortie: !!(a.sortie || b.sortie), enMer: longueurEnMer(pos(a), pos(b), mers) };
    });
  });
}

const CARTES = listerProjetsLivres().flatMap((rel) => {
  const carte = parseProject(lireProjetLivre(rel)).worldMap;
  return carte ? [[rel, carte] as const] : [];
});

describe('un port est au rivage de son cadre — paquets livrés (MyEdO/game#7024)', () => {
  it('les paquets livrés portent des ports sur une carte décorée, au monde ET dans le plan d’une région', () => {
    const cadres = CARTES.flatMap(([, carte]) => ports(carte).map((p) => p.cadre));
    expect(cadres.some((c) => c === null), 'un port au cadre du monde au moins').toBe(true);
    expect(cadres.some((c) => c !== null), 'un port dans le plan d’une région au moins').toBe(true);
  });

  it('sur chaque carte livrée, le symbole de chaque port touche une mer du décor de son cadre', () => {
    const fautes = CARTES.flatMap(([rel, carte]) => portsATerre(carte).map((port) => `${rel} : ${port}`));
    expect(fautes, fautes.join('\n')).toEqual([]);
  });
});

describe('une route à pied reste à terre dans son cadre — paquets livrés (MyEdO/game#7024)', () => {
  it('les paquets livrés portent des routes à pied sur une carte à mer, au monde ET dans le plan d’une région, et vers une sortie de plan', () => {
    const tracees = CARTES.flatMap(([, carte]) => pistes(carte));
    expect(tracees.some((p) => p.cadre === null), 'une route à pied au cadre du monde au moins').toBe(true);
    expect(tracees.some((p) => p.cadre !== null), 'une route à pied dans le plan d’une région au moins').toBe(true);
    expect(tracees.some((p) => p.sortie), 'une route à pied vers une sortie de plan au moins').toBe(true);
  });

  it('sur chaque carte livrée, le tracé droit d’une route à pied ne passe dans aucune mer de son cadre hors du symbole de ses bouts', () => {
    const fautes = CARTES.flatMap(([rel, carte]) => pistes(carte).filter((p) => p.enMer > 0).map((p) => `${rel} : ${p.route} (cadre ${p.cadre ?? 'monde'}${p.sortie ? ', vers une sortie' : ''}), ${p.enMer.toFixed(2)} unités du cadre en mer`));
    expect(fautes, fautes.join('\n')).toEqual([]);
  });
});
