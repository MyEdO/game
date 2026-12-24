/**
 * LES MORCEAUX DU BÂTI : les emprises d'une scène que rien ne lie se bâtissent à part, chaque morceau rendant sa mémoire
 * avant le suivant ou se partageant entre plusieurs fils. MyEdO/game#7374
 */
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../../geometry/contour';
import { sceneMetresPerTile } from '../../../geometry/grid';
import { boiteDe, indexDeBoites } from '../../../geometry/indexDeBoites';
import type { Emprise, Scene } from '../scene';
import type { DecorsDuBati } from '../volume/partsDesCases';

/** Un morceau de scène et les décors du sol qui l'approchent : ce que bâtit `atelierDuMorceau`. */
export type MorceauDeBati = readonly [scene: Scene, decors: DecorsDuBati];

/** Le jour (m) qui sépare deux morceaux : plus que ce que deux portes face à face balaient, un encorbellement ou une enseigne avancent. */
const JOUR_M = 3.2;
/** Le côté (m) d'une cellule d'index. */
const CELLULE_M = 16;

type Contour = Emprise['contour'];
const cotesDe = (contour: Contour) => contour.map((a, i) => [a, contour[(i + 1) % contour.length]] as const);
const presque = (p: Contour, q: Contour, r2: number) => p.some((s) => cotesDe(q).some(([a, b]) => carreDeLaDistanceAuSegment(s, a, b) < r2));
/** Deux contours sont-ils à moins de `r` l'un de l'autre ? */
const sApprochent = (p: Contour, q: Contour, r: number) => presque(p, q, r * r) || presque(q, p, r * r) || dansLeContour(p[0], q) || dansLeContour(q[0], p);

/** Les emprises que nomme `e` : la tour d'en face, le pilier d'un portail. */
function nommees({ batisseur: b }: Emprise): (string | undefined)[] {
  if (b?.type === 'cloture') return [b.portailVers?.pilier];
  return b?.type === 'maisonMarchande' ? [b.courtineVers, b.tourDeTreuil?.riveVers, b.tourDeTreuil?.chenalVers] : [];
}

/** Les morceaux de `scene`, dans l'ordre de leur première emprise ; les ouvrages du fleuve vont au premier. */
export function morceauxDuBati(scene: Scene, decors: DecorsDuBati): MorceauDeBati[] {
  const emprises = scene.emprises ?? [], mpc = sceneMetresPerTile(scene), jour = JOUR_M / mpc, pas = CELLULE_M / mpc;
  const rang = new Map(emprises.map((e, i) => [e.id, i])), chef = emprises.map((_, i) => i);
  const chefDe = (i: number): number => chef[i] === i ? i : (chef[i] = chefDe(chef[i]));
  const lier = (i: number, j: number | undefined) => {
    if (j === undefined) return;
    const a = chefDe(i), b = chefDe(j);
    chef[Math.max(a, b)] = Math.min(a, b);
  };
  const boites = emprises.map((e) => boiteDe(e.contour, jour));
  const proches = indexDeBoites(emprises.map((e, i) => [boiteDe(e.contour), i] as const), pas);
  emprises.forEach((e, i) => {
    const { x0, y0, x1, y1 } = boites[i];
    proches({ x: x0, y: y0 }, { x: x1, y: y1 }, (j) => {
      if (j < i && chefDe(i) !== chefDe(j) && sApprochent(e.contour, emprises[j].contour, jour)) lier(i, j);
      return false;
    });
    for (const id of nommees(e)) if (id !== undefined) lier(i, rang.get(id));
  });
  for (const { emprises: ids } of scene.batiments ?? []) for (const id of ids) lier(rang.get(ids[0])!, rang.get(id));

  const parChef = new Map<number, number[]>();
  emprises.forEach((_, i) => {
    const groupe = parChef.get(chefDe(i));
    if (groupe) groupe.push(i);
    else parChef.set(chefDe(i), [i]);
  });
  const groupes = [...parChef.values()];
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
  return groupes.map((g, m) => [
    { ...scene, emprises: g.map((i) => emprises[i]), batiments: siens[m].batiments, ...(m > 0 && { quais: undefined, pontons: undefined, fleuve: undefined }) },
    { auSol: siens[m].auSol, foyers: siens[m].foyers },
  ]);
}
