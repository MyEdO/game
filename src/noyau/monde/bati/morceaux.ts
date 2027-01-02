/**
 * LES MORCEAUX DU BÂTI : les emprises d'une scène que rien ne lie se bâtissent à part, chaque morceau rendant sa mémoire
 * avant le suivant ou se partageant entre plusieurs fils. MyEdO/game#7374
 */
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { boiteDe, indexDeBoites } from '../../../geometry/indexDeBoites';
import type { Emprise, Scene } from '../scene';
import { ECART_MITOYEN_M } from './portesDuBati';
import { contourAuNiveau, type DecorsDuBati } from '../volume/partsDesCases';

/** Un morceau de scène, les décors du sol qui l'approchent, les tours d'autres morceaux que ses courtines rejoignent, et ses
 *  emprises qui ne sont là que pour leurs voisines, bâties par un autre morceau : ce que bâtit `atelierDuMorceau`. */
export type MorceauDeBati = readonly [scene: Scene, decors: DecorsDuBati, enFace?: readonly Emprise[], voisines?: ReadonlySet<string>];

/** Le jour (m) qui sépare deux morceaux : plus que ce que deux portes face à face balaient, un encorbellement ou une enseigne avancent. */
const JOUR_M = 3.2;
/** Le côté (m) d'une cellule d'index. */
const CELLULE_M = 16;
/** Les emprises qu'un morceau bâtit au plus, sauf un ouvrage d'un seul tenant, murs mitoyens compris : au-delà, un îlot sature
 *  la mémoire d'un fil. */
const EMPRISES_AU_PLUS = 40;

type Contour = Emprise['contour'];
const cotesDe = (contour: Contour) => contour.map((a, i) => [a, contour[(i + 1) % contour.length]] as const);
const presque = (p: Contour, q: Contour, r2: number) => p.some((s) => cotesDe(q).some(([a, b]) => carreDeLaDistanceAuSegment(s, a, b) < r2));
/** Deux contours sont-ils à moins de `r` l'un de l'autre ? */
export const sApprochent = (p: Contour, q: Contour, r: number) => presque(p, q, r * r) || presque(q, p, r * r) || dansLeContour(p[0], q) || dansLeContour(q[0], p);

/** Les emprises que nomme `e` et dont l'ouvrage se bâtit avec le sien : la tour où passe la même ronde, le pilier d'un portail. */
function nommees({ batisseur: b }: Emprise): (string | undefined)[] {
  if (b?.type === 'cloture') return [b.portailVers?.pilier];
  return b?.type === 'maisonMarchande' ? [...(b.courtines ?? []).filter((c) => !c.sansRonde).map((c) => c.vers), b.tourDeTreuil?.riveVers, b.tourDeTreuil?.chenalVers] : [];
}

/** Jusqu'où (m) `e` tient à ce qui l'entoure : l'autre bout de ce qu'elle tend au travers de la rue, ou `JOUR_M`. */
const allongeDe = (e: Emprise) => Math.max(JOUR_M, ...(e.ajouts ?? []).map((a) => a.type === 'traverse' || a.type === 'passerelle' ? a.portee + ECART_MITOYEN_M : 0));

/** Des unions d'indices : le chef d'un groupe est son plus petit indice. */
function unions(n: number) {
  const chef = Array.from({ length: n }, (_, i) => i);
  const chefDe = (i: number): number => chef[i] === i ? i : (chef[i] = chefDe(chef[i]));
  return {
    chefDe,
    lier(i: number, j: number | undefined) {
      if (j === undefined) return;
      const a = chefDe(i), b = chefDe(j);
      chef[Math.max(a, b)] = Math.min(a, b);
    },
    groupes(parmi: readonly number[]) {
      const parChef = new Map<number, number[]>();
      for (const i of parmi) {
        const groupe = parChef.get(chefDe(i));
        if (groupe) groupe.push(i);
        else parChef.set(chefDe(i), [i]);
      }
      return [...parChef.values()];
    },
  };
}

/** `ouvrages` en parts d'`EMPRISES_AU_PLUS` au plus, coupées par le milieu de leur plus grande étendue. */
function couper(ouvrages: readonly (readonly number[])[], centreDe: (ouvrage: readonly number[]) => { x: number; y: number }): number[][] {
  const nombre = ouvrages.reduce((n, o) => n + o.length, 0);
  if (nombre <= EMPRISES_AU_PLUS || ouvrages.length < 2) return [ouvrages.flat().sort((a, b) => a - b)];
  const places = ouvrages.map((ouvrage) => ({ ouvrage, centre: centreDe(ouvrage) })), { x0, y0, x1, y1 } = boiteDe(places.map((p) => p.centre));
  const axe = x1 - x0 > y1 - y0 ? 'x' : 'y', ranges = places.sort((p, q) => p.centre[axe] - q.centre[axe]).map((p) => p.ouvrage);
  let avant = 0;
  const milieu = Math.max(1, ranges.findIndex((o) => (avant += o.length) > nombre / 2));
  return [ranges.slice(0, milieu), ranges.slice(milieu)].flatMap((moitie) => couper(moitie, centreDe));
}

/** Les morceaux de `scene`, dans l'ordre de leur première emprise ; les ouvrages du fleuve vont au premier. */
export function morceauxDuBati(scene: Scene, decors: DecorsDuBati): MorceauDeBati[] {
  const emprises = scene.emprises ?? [], mpc = sceneMetresPerTile(scene), jour = JOUR_M / mpc, pas = CELLULE_M / mpc;
  const rang = new Map(emprises.map((e, i) => [e.id, i])), ouvrages = unions(emprises.length), ilots = unions(emprises.length);
  const nommeesDe = (i: number) => nommees(emprises[i]).flatMap((id) => (id === undefined ? undefined : rang.get(id)) ?? []);
  emprises.forEach((_, i) => { for (const j of nommeesDe(i)) ouvrages.lier(i, j); });
  for (const { emprises: ids } of scene.batiments ?? []) for (const id of ids) ouvrages.lier(rang.get(ids[0])!, rang.get(id));
  const proches = indexDeBoites(emprises.map((e, i) => [boiteDe([...e.contour, ...contourAuNiveau(e, 0, mpc)]), i] as const), pas);
  const approchees = (i: number, si: (j: number) => boolean, jusqua = jour) => {
    const { x0, y0, x1, y1 } = boiteDe(emprises[i].contour, jusqua), trouvees: number[] = [];
    proches({ x: x0, y: y0 }, { x: x1, y: y1 }, (j) => {
      if (j !== i && si(j) && sApprochent(emprises[i].contour, emprises[j].contour, jusqua)) trouvees.push(j);
      return false;
    });
    return trouvees;
  };
  emprises.forEach((e, i) => {
    for (const j of approchees(i, (j) => j < i)) {
      ilots.lier(i, j);
      if (sApprochent(e.contour, emprises[j].contour, ECART_MITOYEN_M / mpc)) ouvrages.lier(i, j);
    }
  });
  emprises.forEach((_, i) => ilots.lier(i, ouvrages.chefDe(i)));
  const centreDe = (ouvrage: readonly number[]) => {
    const { x0, y0, x1, y1 } = boiteDe(ouvrage.flatMap((i) => emprises[i].contour));
    return { x: (x0 + x1) / 2, y: (y0 + y1) / 2 };
  };
  const parts = ilots.groupes(emprises.map((_, i) => i)).flatMap((ilot) => couper(ouvrages.groupes(ilot), centreDe).map((part) => ({ part, ilot }))).sort((p, q) => p.part[0] - q.part[0]);
  const groupes = parts.map(({ part }) => part);
  if (groupes.length < 2) return [[scene, decors]];
  const morceauDe = new Map(groupes.flatMap((g, m) => g.map((i) => [emprises[i].id, m] as const)));
  const siens = groupes.map(() => ({ batiments: [] as NonNullable<Scene['batiments']>, auSol: [] as DecorsDuBati['auSol'][number][], foyers: [] as DecorsDuBati['foyers'][number][] }));
  for (const b of scene.batiments ?? []) siens[morceauDe.get(b.emprises[0])!].batiments.push(b);
  const ranger = (contour: readonly { x: number; y: number }[], vers: (m: number) => void) => {
    const { x0, y0, x1, y1 } = boiteDe(contour, jour), vus = new Set<number>();
    proches({ x: x0, y: y0 }, { x: x1, y: y1 }, (i) => { vus.add(morceauDe.get(emprises[i].id)!); return false; });
    vus.forEach(vers);
  };
  for (const contour of decors.auSol) ranger(contour, (m) => siens[m].auSol.push(contour));
  for (const foyer of decors.foyers) ranger(foyer, (m) => siens[m].foyers.push(foyer));
  const enFace = (g: readonly number[], m: number) => g.flatMap((i) => {
    const b = emprises[i].batisseur;
    return b?.type === 'maisonMarchande' ? (b.courtines ?? []).filter((c) => c.sansRonde).map((c) => rang.get(c.vers)!) : [];
  }).filter((i) => i !== undefined && morceauDe.get(emprises[i].id) !== m).map((i) => emprises[i]);
  /** Par emprise, celles dont une passerelle la vise : elle y ouvre sa porte. */
  const viseuses = new Map<number, number[]>();
  emprises.forEach((e, i) => {
    if (e.ajouts?.some((a) => a.type === 'passerelle')) for (const j of approchees(i, () => true, allongeDe(e) / mpc)) viseuses.set(j, [...viseuses.get(j) ?? [], i]);
  });
  /** Les voisines d'une part d'îlot : ce qui l'approche, ce qui la vise d'une passerelle, et ce dont l'ouvrage de ces voisines dépend. */
  const voisinesDe = (g: readonly number[], m: number) => {
    const ailleurs = (i: number) => morceauDe.get(emprises[i].id) !== m, voisines = new Set(g.flatMap((i) => [...approchees(i, ailleurs, allongeDe(emprises[i]) / mpc), ...(viseuses.get(i) ?? []).filter(ailleurs)]));
    for (const i of [...voisines]) for (const j of nommeesDe(i)) if (ailleurs(j)) voisines.add(j);
    return [...voisines];
  };
  return parts.map(({ part: g, ilot }, m) => {
    const voisines = voisinesDe(g, m), idsVoisins = new Set(voisines.map((i) => emprises[i].id));
    const ici = new Set([...g, ...voisines]), emprisesIci = [...ici].sort((a, b) => a - b).map((i) => emprises[i]);
    /** Le reste de l'îlot ferme ses cours. */
    const auLoin = ilot.filter((i) => !ici.has(i)).map((i) => contourAuNiveau(emprises[i], 0, mpc));
    return [
      { ...scene, emprises: emprisesIci, batiments: siens[m].batiments, ...(m > 0 && { quais: undefined, pontons: undefined, fleuve: undefined }) },
      { auSol: [...siens[m].auSol, ...auLoin], foyers: siens[m].foyers, decoupes: Object.fromEntries(g.flatMap((i) => { const { id } = emprises[i], decoupe = decors.decoupes[id]; return decoupe ? [[id, decoupe]] : []; })) },
      enFace(g, m).filter((e) => !idsVoisins.has(e.id)),
      idsVoisins,
    ];
  });
}
