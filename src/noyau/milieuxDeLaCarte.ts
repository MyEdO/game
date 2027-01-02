/**
 * LES MILIEUX D'UN SITE DE LA CARTE (MyEdO/game#7466) : ce que lisent les règles du terrain où se tient un lieu ou une
 * route, déclaré par sa région ou dessiné par le décor de son cadre, et l'eau de ses routes ou dessinée à sa portée. PUR. VDM 75 l.40 ; MSRC 07 l.5
 */
import { collectionDuCatalogue, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import {
  carreDeLEcart,
  cordesDuContour,
  dansLeContour,
  croisement,
} from '../geometry/contour';
import { longueurHorsDe, pointsDuTrace } from './decorDeCarte';
import { nourrisParLesSiens, type OpDeSubsistance } from '../engine/provisions';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { Combatant } from '../engine/types';
import { auCadre } from './routesDuPlan';
import { kmDeLaRoute, longueurTracee } from './mesureDesRoutes';
import {
  cadreDe,
  milieuxDe,
  noeudsDuCadre,
  ouSeTient,
  placeById,
  regionDe,
  type MapPlace,
  type OuSurLaCarte,
  type PartDeRoute,
  type WorldMap,
} from './worldMap';
import type { IdDeLieu, IdDeRegion } from '../lib/idDeLieu';
import type { IdDeCompagnie } from './designations';
import { partFaite } from '../engine/travel';
import { milieuDuTerrain, terrainDuMilieu, trouveDans } from '../engine/milieux';
import { maxBy } from '../engine/pick';
import { couperLaTrace } from '../lib/couperLaTrace';
import type { DecorDeCarte } from '../data/schemas/grammaire/decor';
import type { ActiviteDuTest } from '../engine/conditionsDuFlux';
import { catalogueDu } from '../engine/catalogueDu';
import { estUneAgglomeration } from '../engine/croissances';
import { porteurDuFlow } from './compagnies';
import { memoByRef } from './monde/sceneMemo';
import { memoParIdentite } from '../lib/memoParIdentite';
import { inBattleId } from './monde/combatants';
import { isIndoor } from './monde/scene';
import { terrainSousLeCorps } from './monde/spawn';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

type Point = { x: number; y: number };

/** Le tracé `points`, un point seul ou une ligne brisée, touche-t-il le contour `contour`, en points du cadre. */
function toucheLeContour(points: readonly Point[], contour: readonly Point[]): boolean {
  return points.some((p) => dansLeContour(p, contour))
    || points.slice(1).some((b, i) => contour.some((c, j) => croisement(points[i], b, c, contour[(j + 1) % contour.length]) !== undefined));
}

/** Le tracé `points` sort-il des `contours` : son point seul, ou une part d'un de ses segments (`longueurHorsDe`). */
function sortDesContours(points: readonly Point[], contours: readonly (readonly Point[])[]): boolean {
  const dans = (p: Point) => contours.some((c) => dansLeContour(p, c));
  return points.length === 1 ? !dans(points[0]) : points.slice(1).some((b, i) => longueurHorsDe(points[i], b, { contours, dans }, []) > 0);
}

/** Le milieu que dessine le motif `motif`. */
const milieuDuMotif = (motif: string, cat: Catalogue): string | undefined => collectionDuCatalogue('milieux', cat).find((m) => m.motif === motif)?.id;

/** La portion `part` de la ligne brisée `trace`, un point seul quand ses bornes se confondent (`couperLaTrace`). */
function portionDeLaTrace(trace: readonly Point[], [de, a]: PartDeRoute): readonly Point[] {
  const { fait, reste } = couperLaTrace(trace, a, 1, 1);
  return a - de < 1e-9 ? [reste[0]] : couperLaTrace(fait, de / a, 1, 1).reste;
}

/** Le décor où se lit le site `ou` de la carte `carte`, celui de son cadre (`cadreDe`), les nœuds de ce cadre et les points du
 *  site : le lieu, ou le tracé de la route (`pointsDuTrace`), coupé à la portion du site ; aucun
 *  sans décor ni nœud. */
function dessinDuSite(carte: WorldMap, ou: OuSurLaCarte, cat: Catalogue) {
  const cadre = cadreDe(carte, ou);
  const decor = cadre === null ? carte.decor : carte.regions?.find((r) => r.id === cadre)?.plan?.decor;
  const route = 'lieu' in ou ? undefined : carte.routes.find((r) => r.id === ou.route);
  const noeuds = noeudsDuCadre(carte, cadre);
  const [a, b] = ('lieu' in ou ? [ou.lieu] : route ? [route.a.id, route.b.id] : []).flatMap((lieu) => noeuds.get(lieu)?.pos ?? []);
  if (!decor || !a) return undefined;
  const trace = (route && b ? [a, ...pointsDuTrace(carte, route, cadre, decor, [a, b], cat), b] : [a]).map(auCadre);
  return { cadre, decor, noeuds, points: 'part' in ou && ou.part && trace.length > 1 ? portionDeLaTrace(trace, ou.part) : trace };
}

/** Les zones du décor `decor` qui dessinent un milieu, le leur ou celui de leur motif, et leur contour en points du cadre. */
const zonesAMilieu = (decor: DecorDeCarte, cat: Catalogue) => decor.zones.flatMap((z) => {
  const milieu = z.milieu?.id ?? milieuDuMotif(z.motif, cat);
  return milieu === undefined ? [] : [{ milieu, contour: z.contour.map(auCadre) }];
});

/** Les milieux de terre du site `ou` de la carte `carte` : ceux que déclare sa région (`milieuxDe`) ; sinon ceux que dessinent,
 *  au décor de son cadre (`dessinDuSite`), les zones qui contiennent le lieu ou que touche le tracé de la route, chacune par son
 *  `milieu` ou celui de son motif, hors des eaux (`milieuxDessines`), et celui du terrain nu du décor pour le lieu ou la part de
 *  route qu'aucune de ces zones ne couvre. MSRC 08 l.11 ; MyEdO/game#7466 */
function terresDuSite(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue): readonly string[] {
  const declares = milieuxDe(carte, regionDe(carte, ou));
  const dessin = !declares.length && carte && ou && dessinDuSite(carte, ou, cat);
  if (!dessin) return declares;
  const { decor, points } = dessin;
  const touchees = zonesAMilieu(decor, cat).filter(({ contour }) => toucheLeContour(points, contour));
  const nu = decor.milieu && sortDesContours(points, touchees.map((z) => z.contour)) ? [decor.milieu.id] : [];
  return [...new Set([...touchees.map((z) => z.milieu).filter((m) => !entreeDe('milieux', m, cat)?.portee), ...nu])];
}

/** Les kilomètres d'une unité du cadre `cadre` de la carte `carte`, dont les nœuds sont `noeuds` : au monde, l'échelle de la carte (`WorldMap.echelle`) ; sinon la médiane, sur les
 *  routes tracées dans ce cadre, de leur distance (`kmDeLaRoute`) par unité de leur tracé (`longueurTracee`) ; aucun sans route. */
function kmParUnite(carte: WorldMap, cadre: IdDeRegion | null, noeuds: ReturnType<typeof noeudsDuCadre>): number | undefined {
  if (cadre === null && carte.echelle !== undefined) return carte.echelle;
  const rapports = carte.routes.flatMap((r) => {
    const trait = longueurTracee(carte, r, cadre, noeuds);
    return trait > 0 ? [kmDeLaRoute(carte, r) / trait] : [];
  }).sort((x, y) => x - y);
  return rapports[Math.floor(rapports.length / 2)];
}

/** Les côtés de la ligne brisée `points`, un point seul compté pour un côté nul. */
const cotesDe = (points: readonly Point[]): { a: Point; b: Point }[] =>
  (points.length === 1 ? [{ a: points[0], b: points[0] }] : points.slice(1).map((b, i) => ({ a: points[i], b })));

/** Les milieux que le décor dessine à la portée `porteeDe`, en kilomètres, du site `ou` de la carte `carte` : ceux de ses zones, de ses tracés et de ses poses
 *  dont le trait en est à cette distance (`kmParUnite`) ou dont la zone le touche ; aucun d'un milieu sans portée. LDB 10 l.911 ; MyEdO/game#6808 */
function milieuxDessines(carte: WorldMap, ou: OuSurLaCarte, porteeDe: (milieu: EntreeDuDataset<'milieux'>) => number | undefined, cat: Catalogue): string[] {
  const dessin = dessinDuSite(carte, ou, cat);
  if (!dessin) return [];
  const { cadre, decor, noeuds, points } = dessin;
  const echelle = kmParUnite(carte, cadre, noeuds);
  const site = cotesDe(points);
  const zones = zonesAMilieu(decor, cat).map((z) => ({ ...z, trait: [...z.contour, z.contour[0]] }));
  const traces = [...decor.traces, ...decor.poses.map((p) => ({ motif: p.motif, points: [p.pos] }))].map((t) => ({ milieu: milieuDuMotif(t.motif, cat), contour: [], trait: t.points.map(auCadre) }));
  return [...zones, ...traces].flatMap(({ milieu, contour, trait }) => {
    const entree = entreeDe('milieux', milieu, cat);
    const portee = entree && porteeDe(entree);
    if (!milieu || !portee) return [];
    const rayon = echelle ? portee / echelle : 0;
    return points.some((p) => dansLeContour(p, contour)) || cotesDe(trait).some((t) => site.some((c) => carreDeLEcart(c, t) <= rayon * rayon)) ? [milieu] : [];
  });
}

/** Les milieux d'eau du site `ou` de la carte `carte` : celui dont la `voie` est celle de la route (`MapRoute.voie`),
 *  ou d'une route qui finit au lieu, et ceux que son décor dessine à leur portée (`milieuxDessines`). LDB 10 l.911 */
function eauxDuSite(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue): readonly string[] {
  if (!carte || !ou) return [];
  const routes = carte.routes.filter((r) => r.voie && ('lieu' in ou ? r.a.id === ou.lieu || r.b.id === ou.lieu : r.id === ou.route));
  const voies = new Set(routes.map((r) => r.voie?.id));
  return [...new Set([...collectionDuCatalogue('milieux', cat).filter((m) => m.voie && voies.has(m.voie.id)).map((m) => m.id), ...milieuxDessines(carte, ou, (m) => m.portee, cat)])];
}

/** Les lieux de la carte `carte` à `km` au plus, à vol d'oiseau (`kmParUnite`), du lieu `depuis`, lui compris, du plus proche au plus lointain. DSLF 018 l.33 */
export function lieuxALaRonde(carte: WorldMap, depuis: IdDeLieu, km: number): MapPlace[] {
  const cadre = cadreDe(carte, { lieu: depuis });
  const noeuds = noeudsDuCadre(carte, cadre);
  const echelle = kmParUnite(carte, cadre, noeuds) ?? Infinity;
  const centre = noeuds.get(depuis);
  const ecart = (p: MapPlace): number => {
    const noeud = noeuds.get(p.id);
    if (p.id === depuis || !centre || !noeud) return p.id === depuis ? 0 : Infinity;
    const [a, b] = [centre, noeud].map((n) => auCadre(n.pos));
    return Math.hypot(b.x - a.x, b.y - a.y) * echelle;
  };
  return carte.places.map((p) => ({ p, d: ecart(p) })).filter(({ d }) => d <= km).sort((a, b) => a.d - b.d).map(({ p }) => p);
}

/** Les milieux naturels à `km` au plus du lieu `depuis` de la carte `carte` : les siens (`milieuxAuSite`), ceux de ses voisins (`lieuxALaRonde`), chacun au
 *  premier lieu qui le porte, et ceux que le décor y dessine ; aucun que des hommes ont bâti (`milieux.json`, `bati`). LDB 48 l.698 */
export function naturelsALaRonde(carte: WorldMap, depuis: IdDeLieu, km: number, cat: Catalogue): { milieu: string; lieu?: IdDeLieu }[] {
  const trouves = [
    ...lieuxALaRonde(carte, depuis, km).flatMap(({ id }) => milieuxAuSite(carte, { lieu: id }, cat).map((milieu) => ({ milieu, lieu: id }))),
    ...milieuxDessines(carte, { lieu: depuis }, () => km, cat).map((milieu) => ({ milieu })),
  ].filter(({ milieu }) => !entreeDe('milieux', milieu, cat)?.bati);
  return trouves.filter((x, i) => trouves.findIndex((y) => y.milieu === x.milieu) === i);
}

/** Les milieux retenus par carte (`memoByRef`) et catalogue, chaque site sous sa clé. */
const milieuxRetenus = memoByRef((_carte: WorldMap) => memoParIdentite((_cat: Catalogue) => new Map<string, readonly string[]>()));

/** Les milieux du site `ou` de la carte `carte` : ceux de sa terre (`terresDuSite`) et de ses eaux (`eauxDuSite`), lus une
 *  fois par site. VDM 75 l.40 ; MSRC 08 l.11 ; LDB 10 l.911 */
export function milieuxAuSite(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue): readonly string[] {
  if (!carte || !ou) return [];
  const retenus = milieuxRetenus(carte)(cat);
  const cle = 'lieu' in ou ? `lieu/${ou.lieu}` : `route/${[ou.route, ...(ou.part ?? [])].join('/')}`;
  const milieux = retenus.get(cle) ?? [...new Set([...terresDuSite(carte, ou, cat), ...eauxDuSite(carte, ou, cat)])];
  retenus.set(cle, milieux);
  return milieux;
}

/** Une portion d'un seul terrain du tracé d'une route : ses bornes, de 0 à son bout `a` à 1 à son bout `b`, et le milieu qui en
 *  fait le terrain (`milieuDuTerrain`), absent où aucun n'en a. */
export interface TronconDeRoute { readonly de: number; readonly a: number; readonly milieu: string | undefined }

/** Les tronçons retenus par carte (`memoByRef`) et catalogue, chaque route sous son id. */
const tronconsRetenus = memoByRef((_carte: WorldMap) => memoParIdentite((_cat: Catalogue) => new Map<string, readonly TronconDeRoute[]>()));

/** Les tronçons de la route `route` de la carte `carte`, de son bout `a` à son bout `b` : un seul du milieu que déclare sa
 *  région (`milieuxDe`), sinon coupés aux contours des zones que son tracé traverse (`cordesDuContour`), le terrain nu du
 *  décor où aucune ne le couvre ; lus une fois par route. PUR. MyEdO/game#5701 */
export function tronconsDeLaRoute(carte: WorldMap, route: string, cat: Catalogue): readonly TronconDeRoute[] {
  const retenus = tronconsRetenus(carte)(cat);
  const troncons = retenus.get(route) ?? tronconsLus(carte, { route }, cat);
  retenus.set(route, troncons);
  return troncons;
}

function tronconsLus(carte: WorldMap, ou: { route: string }, cat: Catalogue): TronconDeRoute[] {
  const declares = milieuxDe(carte, regionDe(carte, ou));
  const dessin = declares.length ? undefined : dessinDuSite(carte, ou, cat);
  if (!dessin || dessin.points.length < 2) return [{ de: 0, a: 1, milieu: milieuDuTerrain(declares, cat) }];
  const { decor, points } = dessin;
  const longueurs = cotesDe(points).map(({ a, b }) => Math.hypot(b.x - a.x, b.y - a.y));
  const total = longueurs.reduce((n, l) => n + l, 0) || 1;
  const cordes = zonesAMilieu(decor, cat).flatMap(({ milieu, contour }) => {
    let avant = 0;
    return cotesDe(points).flatMap(({ a, b }, i) => {
      const debut = avant;
      avant += longueurs[i];
      return cordesDuContour(contour, a, b).map(([s, t]) => ({ milieu, de: (debut + s * longueurs[i]) / total, a: (debut + t * longueurs[i]) / total }));
    });
  });
  const bornes = [...new Set([0, 1, ...cordes.flatMap((c) => [c.de, c.a])])].sort((x, y) => x - y);
  const troncons: TronconDeRoute[] = [];
  for (const [i, a] of bornes.slice(1).entries()) {
    const de = bornes[i], centre = (de + a) / 2;
    if (a - de < 1e-9) continue;
    const couvrants = cordes.filter((c) => c.de <= centre && c.a >= centre).map((c) => c.milieu);
    const milieu = milieuDuTerrain(couvrants.length ? couvrants : decor.milieu ? [decor.milieu.id] : [], cat);
    const dernier = troncons[troncons.length - 1];
    if (dernier && dernier.milieu === milieu) troncons[troncons.length - 1] = { ...dernier, a };
    else troncons.push({ de: dernier?.a ?? 0, a, milieu });
  }
  return troncons;
}

/** Le milieu qui fait le terrain de voyage du site `ou` de la carte `carte`, hors des routes et sous la règle optionnelle
 *  `voyage-en-pleine-nature` : celui de la plus grande part de sa portion de route (`tronconsDeLaRoute`), le premier à égalité ;
 *  `undefined` à un lieu, sur une route tracée, sans terrain ou règle éteinte. PUR. DSLF 108 l.28 ; DSLF 113 l.13 ; DSLF 117 l.20 */
export function terrainDuSite(carte: WorldMap | null | undefined, ou: OuSurLaCarte | undefined, cat: Catalogue): string | undefined {
  if (!carte || !ou || 'lieu' in ou || !regle('voyage-en-pleine-nature', cat)) return undefined;
  if (!ou.horsPiste && !carte.routes.find((r) => r.id === ou.route)?.horsPiste) return undefined;
  const [de, a] = ou.part ?? [0, 1];
  const troncons = tronconsDeLaRoute(carte, ou.route, cat);
  if (a - de < 1e-9) return (troncons.find((x) => de <= x.a) ?? troncons[troncons.length - 1])?.milieu;
  const parts = new Map<string | undefined, number>();
  for (const x of troncons) {
    const part = Math.min(a, x.a) - Math.max(de, x.de);
    if (part > 0) parts.set(x.milieu, (parts.get(x.milieu) ?? 0) + part);
  }
  return maxBy(parts, ([, part]) => part)?.item[0];
}

/** La part de sa vitesse qu'un voyageur garde sur toute la route hors-piste `route` : la moyenne harmonique de celles de ses
 *  tronçons (`tronconsDeLaRoute`), `ailleurs` pour ceux sans terrain ; `ailleurs` partout, règle éteinte. PUR. DSLF 108 l.11-22 */
export function vitesseDuTerrain(carte: WorldMap | null | undefined, route: string, ailleurs: number, cat: Catalogue): number {
  if (!carte || !regle('voyage-en-pleine-nature', cat)) return ailleurs;
  return 1 / tronconsDeLaRoute(carte, route, cat).reduce((n, { de, a, milieu }) => n + (a - de) / (terrainDuMilieu(milieu, cat)?.vitesseHorsPiste ?? ailleurs), 0);
}

/** La portion de la route `route` que couvre un trajet parti de `depuis`, de la part `de` à la part `a` de son chemin. */
function partDeLaRoute(route: Pick<WorldMap['routes'][number], 'a'>, depuis: IdDeLieu, de: number, a: number): PartDeRoute {
  const [debut, fin] = [de, a].map((x) => Math.min(1, Math.max(0, x)));
  return route.a.id === depuis ? [debut, fin] : [1 - fin, 1 - debut];
}

type EnChemin = Pick<Jeu, 'worldMap' | 'gameTime' | 'travelPlan'> & Parameters<typeof ouSeTient>[0];

/** La portion du trajet de la compagnie `compagnie`, par défaut celle du groupe, de la part `de` à la part `a` de son chemin, à
 *  travers champs si son trajet l'est (`TravelPlan.contourne`) ; `undefined` sans trajet sur la carte. PUR. MyEdO/game#5701 */
export function portionDuTrajet(s: EnChemin, de: number, a: number, compagnie: IdDeCompagnie = s.compagnieDuGroupe): OuSurLaCarte | undefined {
  const trajet = s.tourDeCampagne?.trajets[compagnie];
  const plan = compagnie === s.compagnieDuGroupe ? s.travelPlan : undefined;
  const [id, depuis] = trajet ? [trajet.route, trajet.depuis.lieu] : [plan?.routeId, plan?.fromPlaceId];
  const route = s.worldMap?.routes.find((r) => r.id === id);
  if (!route || !depuis) return undefined;
  return { route: route.id, part: partDeLaRoute(route, depuis, de, a), ...((trajet ?? plan)?.contourne && { horsPiste: true as const }) };
}

/** La durée en Étapes d'un trajet : leur nombre `etapes`, dont la dernière, là où une Étape est une marche
 *  (`etapesDeMarche`, celles du départ), finit à l'arrivée. PUR. DSLF 108 l.5 */
export const dureeEnEtapes = ({ etapes, etapesDeMarche }: { etapes: number; etapesDeMarche?: number }): number =>
  (etapesDeMarche === undefined ? etapes : etapes - etapesEntamees(etapesDeMarche) + etapesDeMarche);

/** Les Étapes qu'entame un trajet de `marche` Étapes de marche, une au moins. PUR. */
export const etapesEntamees = (marche: number): number => Math.max(1, Math.ceil(marche - 1e-9));

/** Où se tient la compagnie `compagnie` sur son chemin, par défaut celle du groupe : son lieu, sinon sa route (`ouSeTient`) à la
 *  portion de l'Étape ouverte (`StageContext.index`), à celle de sa journée tant qu'elle se joue (`TravelPlan.recap`), ou au
 *  point de sa part déjà faite. PUR. MyEdO/game#5701 */
export function ouEnChemin(s: EnChemin, compagnie: IdDeCompagnie = s.compagnieDuGroupe): OuSurLaCarte | undefined {
  const ou = ouSeTient(s, compagnie);
  if (!ou || 'lieu' in ou) return ou;
  const trajet = s.tourDeCampagne?.trajets[compagnie];
  const { travelPlan: plan } = s;
  const { stage, etapes, etapesDeMarche } = trajet ?? plan ?? {};
  if (stage && etapes) {
    const duree = dureeEnEtapes({ etapes, etapesDeMarche });
    return portionDuTrajet(s, stage.index / duree, (stage.index + 1) / duree, compagnie) ?? ou;
  }
  if (trajet) {
    const faite = partFaite(trajet, s.gameTime);
    return portionDuTrajet(s, faite, faite, compagnie) ?? ou;
  }
  if (!plan) return ou;
  const jours = plan.recap?.days ?? [];
  return portionDuTrajet(s, (jours[jours.length - 1]?.kmFrom ?? plan.kmDone) / plan.km, plan.kmDone / plan.km) ?? ou;
}

/** Les milieux de l'Étape de la compagnie `compagnie`, par défaut celle du groupe : hors des routes, le terrain de sa portion de
 *  route (`terrainDuSite`) au lieu de tous ceux que la route traverse, et ses eaux ; sinon ceux de sa route (`milieuxAuSite`). PUR.
 *  DSLF 117 l.20 */
export function milieuxDeLEtape(s: EnChemin, route: string, cat: Catalogue, compagnie: IdDeCompagnie = s.compagnieDuGroupe): readonly string[] {
  const milieux = milieuxAuSite(s.worldMap, { route }, cat);
  const terrain = terrainDuSite(s.worldMap, ouEnChemin(s, compagnie), cat);
  return terrain === undefined ? milieux : [terrain, ...milieux.filter((m) => m !== terrain && !terrainDuMilieu(m, cat))];
}

type OuSeTientUnActeur = Pick<Jeu, 'scene' | 'worldMap' | 'interlude' | 'battle'> & { readonly partyPos: Jeu['partyPos'] | null } & EnChemin & Parameters<typeof porteurDuFlow>[0] & Partial<CatalogueDeLaPartie>;

/** Où se tient `acteur` sous l'état `s` : le site de sa compagnie, celle du groupe sans place (`porteurDuFlow`, `ouSeTient`), sa portion de route sous
 *  la règle optionnelle `voyage-en-pleine-nature` (`ouEnChemin`),
 *  et la scène où le groupe se bat ou séjourne, avec les milieux du sol de sa case. CRB 115 l.292 */
function placeDe(s: OuSeTientUnActeur, acteur: string | undefined, cat: Catalogue) {
  const ailleurs = porteurDuFlow(s, acteur)?.compagnie;
  const ou = regle('voyage-en-pleine-nature', cat) ? ouEnChemin(s, ailleurs) : ouSeTient(s, ailleurs);
  const lieu = ou && 'lieu' in ou ? s.worldMap && placeById(s.worldMap, ou.lieu) : undefined;
  const scene = !ailleurs && !s.interlude && (s.battle || !ou || 'lieu' in ou) ? s.scene : undefined;
  const pos = s.battle ? inBattleId(s.battle, acteur)?.pos : s.partyPos;
  const sol = scene && pos ? entreeDe('terrains', terrainSousLeCorps(scene, pos, cat), cat)?.milieux ?? [] : [];
  return { ou, lieu, scene, sol };
}

/** Les milieux où se tient `acteur` sous l'état `s` : ceux que déclare sa scène, sinon ceux de son site (`milieuxAuSite`), et
 *  ceux du sol de sa case. CRB 115 l.292 */
export function milieuxDuPorteur(s: OuSeTientUnActeur, acteur: string | undefined): readonly string[] {
  const cat = catalogueDu(s);
  const { ou, scene, sol } = placeDe(s, acteur, cat);
  return [...(scene?.milieux ?? milieuxAuSite(s.worldMap, ou, cat)), ...sol];
}

/** Les milieux où `acteur` fait le Test `test` sous l'état `s` : ceux de l'Activité `activite` dont il est le Test, sinon
 *  ceux où il se tient (`milieuxDuPorteur`). Le site n'en a aucun dans une agglomération (`estUneAgglomeration`), sauf à la
 *  Spécialisation qui se joue hors d'elle (`horsDesMurs`), ni dans une scène d'intérieur (`isIndoor`).
 *  LDB 85 l.29 ; DSLF 125 l.16 */
export function milieuxDuTest(s: OuSeTientUnActeur, acteur: string, test: SujetDuJet, activite?: ActiviteDuTest): readonly string[] {
  if (activite) return activite.milieux;
  const cat = catalogueDu(s);
  const { ou, lieu, scene, sol } = placeDe(s, acteur, cat);
  const horsDesMurs = test.skill && entreeDe('skills', test.skill.id, cat)?.specs?.find((x) => x.id === test.skill?.spec)?.horsDesMurs;
  const sansSite = (scene && isIndoor(scene)) || (lieu && estUneAgglomeration(lieu) && !horsDesMurs);
  return [...(scene?.milieux ?? (sansSite ? [] : milieuxAuSite(s.worldMap, ou, cat))), ...sol];
}

/** Ceux de `bouches`, tous les `membres` par défaut, que nourrit le Talent d'un des `membres` (`nourrisParLesSiens`) à l'un
 *  des `sites`, dont un milieu est de ceux de l'op ; sous `partout`, l'eau du site (`eauxDuSite`) ou chacune de ses terres.
 *  Une op `enRoute` ne vaut que sur une route, hors d'une marche forcée. LDB 10 l.860, l.911 ; CRB 021 l.270, l.324 ;
 *  DSLF 118 l.17 */
export function nourrisAuSite(
  carte: WorldMap | null | undefined, sites: readonly OuSurLaCarte[], membres: readonly Combatant[],
  { marcheForcee, partout, bouches = membres }: { marcheForcee: boolean; partout?: true; bouches?: readonly Combatant[] }, cat: Catalogue,
): Map<string, Combatant> {
  const permise = (op: OpDeSubsistance): boolean => sites.some((ou) => {
    if (op.enRoute && ('lieu' in ou || marcheForcee)) return false;
    if (!partout) return trouveDans(milieuxAuSite(carte, ou, cat), op.milieux, cat);
    const terres = terresDuSite(carte, ou, cat);
    return trouveDans(eauxDuSite(carte, ou, cat), op.milieux, cat) || (terres.length > 0 && terres.every((m) => trouveDans([m], op.milieux, cat)));
  });
  return nourrisParLesSiens(membres, bouches, permise, cat);
}
