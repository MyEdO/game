/** Ce qui cloche dans un bâtiment dont le plan se tient (`plan.ts`) : pièces qu'on n'atteint pas, passages gênés, logements traversés, sol sans pièce. MyEdO/game#7260 */
import { aireCommune, aireOrientee, carreDeLaDistanceAuSegment, dansLeContour, resteSansConvexes } from '../../../geometry/contour';
import { boiteDe, indexDeBoites } from '../../../geometry/indexDeBoites';
import type { Batiment } from '../../../data/schemas/grammaire/batiment';
import { t } from '../../../i18n';
import { espaceLibre, type MilieuDesBatiments } from './espaceLibre';
import { ENJAMBEE_M, EYE_H, RAYON_DE_L_OEIL_M } from '../relief';
import { emprisesDuBati } from '../bati/angles';
import type { PorteDuBati } from '../bati/portesDuBati';
import type { Emprise, Scene } from '../scene';
import { convexesDe, DEVANT_UNE_VOLEE_M, estUneFosse, PART_D_UN_RECOIN, passagesDuPlan, type PlanDuBatiment, type Point } from './plan';

/** Le pas (m) des nœuds d'un parcours. */
const MAILLE_M = 0.25;
/** L'écart (m) jusqu'auquel un parcours rejoint le nœud d'un passage. */
const PORTEE_D_UN_NOEUD_M = 1.5 * MAILLE_M;
/** L'écart (m) de cote, une marche, jusqu'auquel un pied foule un nœud. */
const ECART_D_UN_NOEUD_M = 0.2;
/** Le recul (m) d'un nœud devant un passage ou un bout de volée. */
const RECUL_M = 0.6;
/** Le pas (m) dont se mesure la place libre d'une pièce. */
const PAS_DE_PLACE_M = 0.1;
/** Jusqu'où (m) un parcours sort à pas fins d'un nœud serré. */
const ABORD_ETROIT_M = 2;
/** Jusqu'où (m, puis en pas fins) un nœud serré se joint tout droit. */
const PORTEE_DROITE_M = 1.5, RANGS_DROITS = Math.round(PORTEE_DROITE_M / PAS_DE_PLACE_M);
/** Au-delà (m²), le sol d'un niveau décrit que nulle pièce ne couvre se signale. */
const SOL_SANS_PIECE_M2 = 1;
/** L'aire (m²) que deux maisons du tracé peuvent avoir en commun : un mur mitoyen relevé deux fois. */
const MITOYENNETE_M2 = 2;

/** Les pleins qu'un corps contourne ; `nom`, celui que dit un signalement. */
type Pleins = readonly (NonNullable<MilieuDesBatiments['obstacles']>[number] & { nom?: string })[] | undefined;

/** Les passages du plan ; au bout d'une volée que serre un mur ou un plein, le nœud se tient au plus près où un corps tient. */
function passagesReculables(plan: PlanDuBatiment, libre: ReturnType<typeof espaceLibre>) {
  const serres = passagesDuPlan(plan, DEVANT_UNE_VOLEE_M);
  /** Les nœuds serrés, d'où l'on ne sort que par la maille fine. */
  const etroits: Point[] = [], passages = passagesDuPlan(plan, RECUL_M).map((p, i) => {
    if (i >= plan.volees.length) return p;
    const chaine = [...p.chaine], fin = chaine.length - 1;
    for (const [n, voisin] of [[0, 1], [fin, fin - 1]]) if (libre.aller(chaine[voisin], chaine[n], p.cotes[voisin]) === null) etroits.push(chaine[n] = serres[i].chaine[n]);
    return { ...p, chaine };
  });
  return { passages, etroits };
}

/** Où se range une place, à sa cote : deux places à moins de 2 cm n'en font qu'une. */
const cle = (p: Point, y: number) => ((Math.round(p.x * 50) + 2 ** 20) * 2 ** 21 + Math.round(p.y * 50) + 2 ** 20) * 2 ** 8 + Math.round(y / 1.2) + 2 ** 7;

/** L'espace `libre`, où rien ne bouge le temps d'un parcours : une place où nul corps ne tient ne se retente d'aucun côté. */
function sansRetenter(libre: ReturnType<typeof espaceLibre>) {
  const pleines = new Map<number, { p: Point; y: number }>();
  return {
    ...libre,
    aller: (de: Point, vers: Point, y: number) => {
      const k = cle(vers, y), pleine = pleines.get(k);
      if (pleine && pleine.y === y && pleine.p.x === vers.x && pleine.p.y === vers.y) return null;
      const h = libre.aller(de, vers, y);
      if (h === null && libre.aller(vers, vers, y) === null) pleines.set(k, { p: vers, y });
      return h;
    },
  };
}

/** L'espace d'un corps dans le plan, tous battants ouverts, entre les `pleins` : `pres` en borne les abords, et chaque passage
 *  y est une chaîne de nœuds à leurs cotes. */
function parcoursDe(plan: PlanDuBatiment, pleins?: Pleins) {
  const points = plan.planchers.flatMap((c) => c.contour).concat(plan.volees.flatMap((v) => v.troncons.flatMap((t) => t.contour)));
  const xs = points.map((p) => p.x), ys = points.map((p) => p.y), x0 = Math.min(...xs) - 1.5, x1 = Math.max(...xs) + 1.5, y0 = Math.min(...ys) - 1.5, y1 = Math.max(...ys) + 1.5;
  const pres = ({ x, y }: Point) => x > x0 && x < x1 && y > y0 && y < y1;
  const fosses = plan.planchers.filter(estUneFosse), surUneFosse = (p: Point) => fosses.some((c) => dansLeContour(p, c.contour));
  const libre = sansRetenter(espaceLibre([plan], { ouverte: () => true, obstacles: pleins?.filter((o) => o.contour.some(pres)), dehors: (p, y) => (Math.abs(y) < 1 && pres(p) && !surUneFosse(p) ? 0 : null) }));
  const { passages: reculables, etroits } = passagesReculables(plan, libre);
  /** `pieds` : la cote où un corps se tient à chaque nœud, une marche peut-être au-dessus de son plancher ; `null` s'il n'y tient pas. */
  const passages = reculables.map((p) => ({ ...p, pieds: p.chaine.map((q, n) => libre.aller(q, q, p.cotes[n])) }));
  const parLaRue = passages.flatMap(({ baie, chaine }) => baie?.paroi === 'facade' && baie.niveau === 0 ? chaine.filter((p) => !libre.pieceA(p, 0)).map((p) => ({ p, y: 0 })) : [])
    .concat(plan.ascenseurs.map(({ seuil, dehors, haut }) => ({ p: { x: seuil.x - RECUL_M * dehors.x, y: seuil.y - RECUL_M * dehors.y }, y: haut })))
    // Une fosse a sa volée pour porte.
    .concat(passages.slice(0, plan.volees.length).flatMap(({ chaine, cotes }) => cotes[cotes.length - 1] === 0 && surUneFosse(chaine[0]) ? [{ p: chaine[chaine.length - 1], y: 0 }] : []));
  const parLaCave = () => passages.flatMap(({ baie, chaine, cotes }) => {
    const dedans = baie && baie.niveau < 0 ? chaine.filter((p) => libre.pieceA(p, cotes[0])) : [];
    return dedans.length === 1 ? [{ p: dedans[0], y: cotes[0] }] : [];
  });
  return { libre, passages, etroits, departs: parLaRue.length ? parLaRue : parLaCave() };
}

/** Les pièces atteintes, et les nœuds foulés de chaque passage, depuis les portes de façade du rez, les ascenseurs et les volées des fosses,
 *  ou, sans eux, les baies de cave qui sortent du bâtiment, tous battants ouverts,
 *  entre les `pleins`, sans poser le pied dans une pièce `interdite` ; le parcours s'arrête aux pièces `cherchees` atteintes,
 *  ou, sans elles, à toute pièce et tout passage. */
export function atteindre(plan: PlanDuBatiment, { interdite = () => false, pleins, cherchees }: { interdite?: (piece: string) => boolean; pleins?: Pleins; cherchees?: readonly string[] } = {}) {
  const parcours = parcoursDe(plan, pleins), but = cherchees ?? plan.planchers.flatMap((c) => c.pieces.map((p) => p.id));
  const { passages } = parcours, { foulees, serrer } = fouler(parcours, interdite, but, !cherchees);
  const bouts = passages.slice(0, plan.volees.length).flatMap(({ chaine }) => [chaine[0], chaine[chaine.length - 1]]);
  // Un passage hors d'atteinte se cherche à la maille fine, devant lui puis au sortir de chaque volée, avant de se dire gêné ;
  // un nœud où nul corps ne tient n'a pas de quoi être foulé.
  for (const repris of [[], bouts]) {
    const vues = foulees(), manques = passages.flatMap(({ chaine, pieds }, i) => chaine.filter((_, n) => !vues.passages[i].foules[n] && pieds[n] !== null));
    if (cherchees ? cherchees.every((id) => vues.pieces.has(id)) : !manques.length) break;
    serrer([...manques, ...repris]);
  }
  return foulees();
}

/** Vrai si l'on atteint chaque pièce de `plan` à grands pas entre les `pleins`, sans qu'aucun gêne un passage ni ne coupe une pièce. */
export function seParcourtSansGene(plan: PlanDuBatiment, pleins: Pleins): boolean {
  const parcours = parcoursDe(plan, pleins), toutes = plan.planchers.flatMap((c) => c.pieces.map((p) => p.id));
  const { pieces, passages } = fouler(parcours, () => false, toutes, true).foulees();
  if (pieces.size < toutes.length || recoins(plan, parcours).length || baiesBarrees(plan).length) return false;
  if (passages.every(({ foules }) => foules.every(Boolean))) return true;
  const degages = atteindre(plan, { pleins }).passages;
  return !atteindre(plan).passages.some(({ foules }, i) => foules.some((foule, n) => foule && !degages[i].foules[n]));
}

/** Dit si des `neufs`, ajoutés aux `pleins`, laissent atteindre à grands pas toute pièce et tout passage de `plan` qu'on atteint sans eux, sans en réduire un à un recoin. */
export function parcoursGarde(plan: PlanDuBatiment, pleins: NonNullable<Pleins>): (neufs: NonNullable<Pleins>) => boolean {
  const toutes = plan.planchers.flatMap((c) => c.pieces.map((p) => p.id));
  const parcourir = (tous: NonNullable<Pleins>) => { const parcours = parcoursDe(plan, tous), { pieces, passages } = fouler(parcours, () => false, toutes, true).foulees(); return { parcours, pieces, passages }; };
  let sans: ReturnType<typeof parcourir> | undefined, coins: ReturnType<typeof recoins> | undefined;
  return (neufs) => {
    sans ??= parcourir(pleins);
    const avec = parcourir([...pleins, ...neufs]);
    if ([...sans.pieces].some((id) => !avec.pieces.has(id)) || sans.passages.some(({ foules }, i) => foules.some((foule, n) => foule && !avec.passages[i].foules[n]))) return false;
    const neuves = recoins(plan, avec.parcours);
    if (!neuves.length) return true;
    const avant = coins ??= recoins(plan, sans.parcours);
    return neuves.every((r) => avant.some((o) => o.piece === r.piece && o.passage === r.passage));
  };
}

/** Le parcours depuis ses départs : `foulees`, ce qu'il a foulé ; `serrer`, sa suite, de nouveaux nœuds cherchés de près. */
function fouler({ libre, passages, etroits: serres, departs }: ReturnType<typeof parcoursDe>, interdite: (piece: string) => boolean, but: readonly string[], noeuds: boolean) {
  const unNoeud = indexDeBoites(passages.flatMap(({ chaine }) => chaine.map((p, j) => [boiteDe([p], PORTEE_D_UN_NOEUD_M), { chaine, j }] as const)), 1);
  const etroits = [...serres];
  /** `maille` : le nœud serré dont le point suit la maille fine. */
  const pieces = new Set<string>(), file: { p: Point; y: number; maille?: Point }[] = [...departs];
  const clesDe = (p: Point, y: number) => [-ECART_D_UN_NOEUD_M, ECART_D_UN_NOEUD_M].map((e) => cle(p, y + e));
  const vus = new Set(file.map(({ p, y }) => cle(p, y)));
  const aVoir = new Set(but), aFouler = noeuds ? passages.flatMap(({ chaine, pieds }) => chaine.flatMap((p, i) => (pieds[i] === null ? [] : [clesDe(p, pieds[i])]))) : [];
  const fini = () => {
    if (aVoir.size) return false;
    while (aFouler.length && aFouler[aFouler.length - 1].some((c) => vus.has(c))) aFouler.pop();
    return !aFouler.length;
  };
  /** Un pas voisin arrive à la cote d'où il part ; le long d'une volée, sous sa tête, le même point est aussi au rez. */
  const visiter = (de: { p: Point; y: number }, vers: Point, voisin = true, maille?: Point) => {
    if ((voisin && vus.has(cle(vers, de.y))) || Math.hypot(vers.x - de.p.x, vers.y - de.p.y) < 1e-6) return;
    const y = libre.aller(de.p, vers, de.y);
    if (y === null || vus.has(cle(vers, y))) return;
    const piece = libre.pieceA(vers, y)?.piece;
    if (piece !== undefined && interdite(piece)) return;
    vus.add(cle(vers, y));
    if (piece !== undefined) { pieces.add(piece); aVoir.delete(piece); }
    file.push({ p: vers, y, maille });
  };
  /** Les pas de la maille large, et ceux qui joignent un nœud serré ou suivent un passage. */
  const parGrandsPas = (ici: typeof file[number]) => {
    const gx = Math.round(ici.p.x / MAILLE_M), gy = Math.round(ici.p.y / MAILLE_M);
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) visiter(ici, { x: (gx + dx) * MAILLE_M, y: (gy + dy) * MAILLE_M });
    // Droit d'un nœud serré à ce qui l'entoure, et l'inverse, comme `desservir` joint ses volées.
    for (const p of etroits) if (p !== ici.p && Math.hypot(p.x - ici.p.x, p.y - ici.p.y) < PORTEE_DROITE_M) visiter(ici, p);
    const proches: { chaine: Point[]; j: number }[] = [];
    unNoeud(ici.p, ici.p, (n) => { proches.push(n); return false; });
    for (const { chaine, j } of proches) if (Math.hypot(chaine[j].x - ici.p.x, chaine[j].y - ici.p.y) <= PORTEE_D_UN_NOEUD_M) visiter(ici, chaine[j]);
    // Un nœud de la maille tient lieu de celui de la chaîne dont il a la clé.
    for (const { chaine, j } of proches) if (cle(chaine[j], ici.y) === cle(ici.p, ici.y)) {
      if (j > 0) visiter(ici, chaine[j - 1], false);
      if (j < chaine.length - 1) visiter(ici, chaine[j + 1], false);
    }
  };
  const parPasFins = (ici: typeof file[number]) => {
    // La maille fine se cale sur le nœud serré : une bande large d'un pas y passerait entre deux nœuds du monde.
    for (const p of ici.maille ? [ici.maille] : etroits) if (Math.hypot(p.x - ici.p.x, p.y - ici.p.y) < ABORD_ETROIT_M) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++)
      visiter(ici, { x: p.x + (Math.round((ici.p.x - p.x) / PAS_DE_PLACE_M) + dx) * PAS_DE_PLACE_M, y: p.y + (Math.round((ici.p.y - p.y) / PAS_DE_PLACE_M) + dy) * PAS_DE_PLACE_M }, true, p);
    if (etroits.includes(ici.p)) for (let dx = -RANGS_DROITS; dx <= RANGS_DROITS; dx++) for (let dy = -RANGS_DROITS; dy <= RANGS_DROITS; dy++)
      if (Math.hypot(dx, dy) <= RANGS_DROITS) visiter(ici, { x: ici.p.x + dx * PAS_DE_PLACE_M, y: ici.p.y + dy * PAS_DE_PLACE_M }, true, ici.p);
  };
  // Les pas fins attendent que les grands n'aillent plus nulle part.
  let i = 0, j = 0;
  const suivre = () => { while (j < file.length && !fini()) if (i < file.length) parGrandsPas(file[i++]); else parPasFins(file[j++]); };
  suivre();
  const serrer = (points: readonly Point[]) => {
    const neufs = [...new Set(points)].filter((p) => !etroits.includes(p));
    etroits.push(...neufs);
    file.push(...file.filter(({ p, maille }) => !maille && neufs.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < Math.max(PORTEE_DROITE_M, ABORD_ETROIT_M))));
    suivre();
  };
  const foulees = () => ({ pieces, passages: passages.map(({ id, chaine, cotes, pieds }) => ({ id, chaine, cotes, foules: chaine.map((p, i) => clesDe(p, pieds[i] ?? cotes[i]).some((c) => vus.has(c))) })) });
  return { foulees, serrer };
}

/** Les passages qui n'ouvrent qu'un recoin d'une pièce, coupée par un meuble, un vantail ouvert ou un mur : la maille large
 *  en écarte la plupart, la fine tranche. */
function recoins(plan: PlanDuBatiment, { libre, passages }: ReturnType<typeof parcoursDe>): { piece: string; passage: string }[] {
  const dits: { piece: string; passage: string }[] = [], volees = plan.volees.length;
  for (const { sol, pieces } of plan.planchers) for (const { id, contour } of pieces) {
    const y = (p: Point, de = p, cote = sol) => {
      const h = dansLeContour(p, contour) ? libre.aller(de, p, cote) : null;
      return h !== null && Math.abs(h - sol) < PAS_DE_PLACE_M ? h : null;
    };
    const xs = contour.map((p) => p.x), ys = contour.map((p) => p.y);
    const etroitAu = (pas: number) => {
      let entiere: number | undefined;
      /** Les places d'un seul tenant déjà trouvées assez nombreuses. */
      const amples = new Set<string>(), place = (p: Point) => `${Math.round(p.x / pas)},${Math.round(p.y / pas)}`;
      const compter = () => {
        let n = 0;
        for (let x = Math.min(...xs); x < Math.max(...xs); x += pas) for (let z = Math.min(...ys); z < Math.max(...ys); z += pas) if (y({ x, y: z }) !== null) n++;
        return n;
      };
      /** De `de`, tient-on moins de la part d'un recoin d'un seul tenant ? */
      return (de: Point) => {
        const places = PART_D_UN_RECOIN * (entiere ??= compter()), vus = new Set(['0,0']), file = [{ i: 0, j: 0, p: de }];
        for (const { i, j, p } of file) if (vus.size >= places || amples.has(place(p))) {
          for (const q of file) amples.add(place(q.p));
          return false;
        } else for (let u = i - 1; u <= i + 1; u++) for (let v = j - 1; v <= j + 1; v++) {
          const q = { x: de.x + u * pas, y: de.y + v * pas };
          if (vus.has(`${u},${v}`) || y(q, p) === null) continue;
          vus.add(`${u},${v}`);
          file.push({ i: u, j: v, p: q });
        }
        return vus.size < places;
      };
    };
    const etroits = [MAILLE_M, PAS_DE_PLACE_M].map(etroitAu);
    passages.forEach(({ id: passage, chaine, cotes }, i) => {
      // D'une volée, son pied et sa dernière marche ; d'une baie, ses deux côtés.
      const noeuds = i < volees ? [0, chaine.length - 2] : [0, 1];
      if (noeuds.some((n) => Math.abs(cotes[n] - sol) < PAS_DE_PLACE_M && y(chaine[n]) !== null && etroits.every((etroit) => etroit(chaine[n])))
        && !dits.some((d) => d.piece === id && d.passage === passage)) dits.push({ piece: id, passage });
    });
  }
  return dits;
}

/** Les baies que nul ne franchit droit tant qu'une volée, sa rampe ou son échelle, tient devant : on y passe si elle s'ôte. */
function baiesBarrees(plan: PlanDuBatiment): { volee: string; passage: string }[] {
  const franchies = (volees: PlanDuBatiment['volees']) => {
    const { libre, passages } = parcoursDe({ ...plan, volees });
    return passages.slice(volees.length).filter(({ chaine: [de, vers], cotes }) => libre.aller(de, vers, cotes[0]) !== null).map((p) => p.id);
  };
  const toutes = new Set(franchies(plan.volees));
  return plan.volees.flatMap((v) => franchies(plan.volees.filter((w) => w !== v)).filter((id) => !toutes.has(id)).map((passage) => ({ volee: v.passage, passage })));
}

/** `volee` mène-t-elle, seule à y monter, à une pièce de l'étage où elle arrive ? Un étage sans pièce ne se juge pas. */
function meneAuPalier(plan: PlanDuBatiment, volee: PlanDuBatiment['volees'][number]): boolean {
  const palier = plan.planchers.filter((c) => c.sol === volee.haut).flatMap((c) => c.pieces);
  if (!palier.length) return true;
  const { pieces } = atteindre({ ...plan, volees: plan.volees.filter((v) => v === volee || v.haut !== volee.haut) });
  return palier.some(({ id }) => pieces.has(id));
}

/** Les maisons de `scene` hors du bâtiment `b`, pleines jusqu'à leur corniche, sauf celles où mène une porte mitoyenne de `portes`. */
export function maisonsVoisines(scene: Pick<Scene, 'emprises' | 'metresPerTile' | 'origineDuReleve'>, b: Pick<Batiment, 'emprises'>, portes: readonly PorteDuBati[]): NonNullable<Pleins> {
  const siennes = new Set(b.emprises), ouvertes = new Set(portes.flatMap(({ emprise, voisine }) => !voisine ? [] : siennes.has(emprise) ? [voisine.emprise] : siennes.has(voisine.emprise) ? [emprise] : []));
  return [...emprisesDuBati(scene).values()].filter((e) => !siennes.has(e.id) && !ouvertes.has(e.id)).map(({ anneau, h, ...e }) => ({ bas: 0, haut: h, contour: anneau.map(([x, y]) => ({ x, y })), nom: t('bati.signalement.la-maison', { maison: e.id }) }));
}

/** Les paires de maisons de `emprises` tracées à la même place, l'une au moins de `parmi`. */
export function maisonsConfondues(emprises: readonly Emprise[], metresPerTile: number, parmi: ReadonlySet<Emprise> = new Set(emprises)): [Emprise, Emprise][] {
  const maisons = emprises.filter((e) => e.batisseur?.type === 'maisonMarchande'), boites = new Map(maisons.map((e) => [e, boiteDe(e.contour)]));
  return maisons.flatMap((a, i) => {
    if (!parmi.has(a)) return [];
    const A = boites.get(a)!, parts = convexesDe(a.contour);
    return maisons.filter((b, j) => {
      if (a === b || (j < i && parmi.has(b))) return false;
      const B = boites.get(b)!;
      return A.x0 < B.x1 && B.x0 < A.x1 && A.y0 < B.y1 && B.y0 < A.y1
        && parts.reduce((s, part) => s + aireCommune(b.contour, part), 0) * metresPerTile ** 2 > MITOYENNETE_M2;
    }).map((b): [Emprise, Emprise] => [a, b]);
  });
}

/** Les `pleins` qui touchent un corps debout en `p`, à la cote `y`. */
const pleinsAutourDe = (pleins: Pleins, p: Point, y: number) => (pleins ?? []).filter(({ bas, haut, contour }) => bas < y + EYE_H && haut > y + ENJAMBEE_M
  && (dansLeContour(p, contour) || contour.some((a, i) => carreDeLaDistanceAuSegment(p, a, contour[(i + 1) % contour.length]) < RAYON_DE_L_OEIL_M ** 2)));
/** La pièce dont le sol, à la cote `y` à une marche près, porte `p`. */
const pieceDe = (plan: PlanDuBatiment, p: Point, y: number) =>
  plan.planchers.filter((c) => Math.abs(c.sol - y) < ENJAMBEE_M).flatMap((c) => c.pieces).find((c) => dansLeContour(p, c.contour))?.id;

/** Les signalements d'un bâtiment, en français, prêts pour l'Atelier ; sans pièce, son dedans n'est pas décrit. */
export function signalementsDuBatiment(b: Batiment, plan: PlanDuBatiment, pleins?: Pleins): string[] {
  const pieces = b.pieces ?? [], dits: string[] = [];
  const nom = (id: string) => pieces.find((p) => p.id === id)?.label ?? id;
  const lieu = (id: string) => ({ piece: nom(id), id });
  const localVide = ({ label }: { label: string }) => t('bati.signalement.local-sans-piece', { local: label });
  const meuble = pleins && atteindre(plan, { pleins }), sansReste = meuble?.pieces.size === pieces.length && meuble.passages.every(({ foules }) => foules.every(Boolean));
  const { pieces: atteintes, passages } = sansReste ? meuble : atteindre(plan);
  for (const p of pieces) if (!atteintes.has(p.id)) dits.push(t('bati.signalement.piece-isolee', lieu(p.id)));
  const degages = meuble?.passages ?? passages;
  passages.forEach(({ id, foules }, i) => {
    if (i < plan.volees.length && !foules.slice(1, -1).some(Boolean)) dits.push(t('bati.signalement.escalier-bouche', { passage: id }));
    else if (i < plan.volees.length && !foules[foules.length - 1] && !meneAuPalier(plan, plan.volees[i])) dits.push(t('bati.signalement.arrivee-bouchee', { passage: id }));
    else {
      const n = foules.findIndex((foule, k) => foule && !degages[i].foules[k]);
      if (n < 0) return;
      const { chaine, cotes } = degages[i], piece = pieceDe(plan, chaine[n], cotes[n]), cote = piece ? nom(piece) : t('bati.signalement.la-rue');
      const noms = [...new Set(pleinsAutourDe(pleins, chaine[n], cotes[n]).map((o) => o.nom ?? t('bati.signalement.un-plein')))].join(', ');
      dits.push(noms ? t('bati.signalement.passage-encombre', { passage: id, cote, noms }) : t('bati.signalement.passage-coupe', { passage: id, cote }));
    }
  });
  for (const barree of baiesBarrees(plan)) dits.push(t('bati.signalement.volee-devant-porte', barree));
  if (pleins) for (const { piece, passage } of recoins(plan, parcoursDe(plan, pleins))) dits.push(t('bati.signalement.recoin', { passage, ...lieu(piece) }));
  for (const local of b.locaux ?? []) {
    const siennes = pieces.filter((p) => p.local?.id === local.id);
    if (!siennes.length) { dits.push(localVide(local)); continue; }
    const { pieces: seul } = atteindre(plan, { cherchees: siennes.map((p) => p.id).filter((id) => atteintes.has(id)), interdite: (id) => { const q = pieces.find((p) => p.id === id); return !!q?.local && q.local.id !== local.id; } });
    const traversee = siennes.filter((p) => atteintes.has(p.id) && !seul.has(p.id));
    if (traversee.length) dits.push(t('bati.signalement.local-traverse', { local: local.label, pieces: traversee.map((p) => t('bati.signalement.piece', lieu(p.id))).join(', ') }));
  }
  if (b.locaux?.length) for (const p of pieces) if (!p.local && !p.commune) dits.push(t('bati.signalement.piece-a-personne', lieu(p.id)));
  for (const c of pieces.length ? plan.planchers : []) {
    if (!c.emprise) continue;
    if (!c.pieces.length) {
      if (!c.comble && !b.chantier) dits.push(t('bati.signalement.niveau-sans-piece', { niveau: c.niveau, emprise: c.emprise }));
      continue;
    }
    const couvert = c.pieces.flatMap((p) => convexesDe(p.contour));
    const reste = convexesDe(c.contour).flatMap((t) => resteSansConvexes(t.map(({ x, y }) => [x, y]), couvert))
      .reduce((s, r) => s + Math.abs(aireOrientee(r.map(([x, y]) => ({ x, y })))), 0);
    if (reste > SOL_SANS_PIECE_M2) dits.push(t('bati.signalement.sol-sans-piece', { niveau: c.niveau, aire: reste.toFixed(1).replace('.', ',') }));
  }
  return dits;
}
