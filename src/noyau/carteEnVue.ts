/**
 * LA CARTE DU MONDE EN VUE (#3328) — ce qu'un hôte montre de la carte qui tient la main : son plan, et sous chaque
 * lieu chaque trajet que la carte trace jusqu'à lui depuis le lieu du groupe (`routesCliquables`), sa longueur et chacun de ses modes
 * de voyage, écrit en verbe du noyau (`partirEnVoyage`, sous les ordres par défaut, `DEFAULT_VOYAGE_ORDERS`) avec ce qui le ferme maintenant (`refusDeDepart`) et la durée que
 * son devis prévoit (`devisDeTrajet`) ; un voyage interrompu se reprend (`reprendreLeVoyage`). Le monde de la carte (`mondeEnVue`,
 * #5583), hors de toute fenêtre, que le groupe soit à un lieu, en route ou hors de la carte : son plan mis en page, le nom de
 * chaque lieu posé sans chevauchement à chaque niveau de zoom (`placerLesEtiquettes`, #5651) et le plan cadré sur ses lieux
 * (#5642). Lecteurs PURS, lus par la projection des hôtes (`hote/projection.ts`).
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Jeu } from './etat';
import type { Id } from '../data/schemas/grammaire/ref';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { GesteDuNoyau } from './actionsDuNoyau';
import {
  CADRE,
  LARGEUR_DU_SYMBOLE,
  UNITES_DU_PLAN_DE_CARTE,
  auCadre,
  lieuDuGroupe,
  otherEnd,
  placeById,
  routesCliquables,
  tailleDuLieu,
  visiblePlaces,
  type MapPlace,
  type WorldMap,
} from './worldMap';
import { CADRE_DES_MOTIFS, VARIANTES_PAR_MOTIF, type IdDeMotif } from '../data/schemas/motifs';
import { hash32 } from '../lib/hash';
import { devisDeTrajet, refusDeDepart } from './travelFlow';
import { condCtx } from './bourseFlow';
import { partyFullyMounted } from '../engine/mountTravel';
import { distanceDeRoute, travelModeLabels, type Distance, type TravelMode } from '../engine/travel';
import { rule } from '../engine/policy';
import { fenetreDuJeu } from './combatAuto';
import { garanti } from '../lib/garanti';
import { factionsPresentes, tenantDe } from '../engine/factions';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';

/** Un mode de voyage par son id et son nom. */
export interface ModeEnVue { id: TravelMode; nom: string }

/** Le mode `mode` en vue. PUR. */
export function modeEnVue(mode: TravelMode): ModeEnVue {
  return { id: mode, nom: garanti(travelModeLabels()[mode], mode, 'mode de voyage') };
}

/** Un mode de voyage d'un trajet : son id et son nom, le verbe qui part (`geste`, sans cadence : la traversée prend les ordres
 *  par défaut et se règle en route, `fixerLaCadence`), pourquoi il ne part pas maintenant (`refus`, `null` s'il part)
 *  et les jours de route que son devis prévoit (`null` : aucun plan, en mer). */
export interface ModeDuTrajet { mode: ModeEnVue; geste: GesteDuNoyau; refus: string | null; jours: number | null }

/** Un trajet depuis le lieu du groupe : sa route, sa destination (`destination`, son id ; `vers`, son nom), sa
 *  longueur (`distanceDeRoute`), et chacun de ses modes. */
export interface TrajetEnVue { route: string; destination: IdDeLieu; vers: string; distance: Distance; modes: ModeDuTrajet[] }

/** Un lieu sur le plan : son nom, sa position dans le cadre de la carte (0..1 sur chaque axe), s'il est celui où se
 *  tient le groupe, et chaque trajet qui y mène depuis lui ; son symbole (`symbole`, clé `<motif>/<n>` de
 *  `DESSINS_DES_MOTIFS`, absent : le lieu reste un point) et son nom dans un bandeau (`bandeau`, une capitale). */
export interface LieuDuPlan { id: string; nom: string; x: number; y: number; ici: boolean; trajets: TrajetEnVue[]; symbole?: string; bandeau?: true }

/** Une route sur le plan, de l'un de ses lieux à l'autre ; `depuisIci` : un trajet ouvert depuis le lieu du groupe. */
export interface RouteDuPlan { route: string; de: string; vers: string; depuisIci: boolean }

/** Le plan de la carte : chaque lieu (`lieuDuPlan`), chaque route qui en relie deux, et la largeur d'un symbole en
 *  fraction de la largeur du plan (`LARGEUR_DU_SYMBOLE`). */
export interface PlanDeLaCarte { lieux: LieuDuPlan[]; routes: RouteDuPlan[]; symbole: number }

/** Une ligne sous le nom d'un lieu : le nom de son tenant, ou d'une compagnie qui s'y tient. */
export interface LigneSousLeNom { genre: 'tenant' | 'compagnie'; nom: string }

/** Le nom posé d'un lieu, en décalage de sa position au premier niveau, en fractions du plan : `dx` son ancre, côté
 *  symbole (`ancre`), `dy` le haut de sa boîte ; au niveau de zoom `z`, le décalage vaut `dx / z`, `dy / z`. */
export interface Etiquette { dx: number; dy: number; ancre: 'debut' | 'milieu' | 'fin' }

/** Un lieu du plan mis en page : son nom posé (`etiquette`), montré à partir du niveau d'indice `apparition` de
 *  `PlanMisEnPage.niveaux` (`null` tous deux : masqué à tous les niveaux), et les lignes sous lui. */
export interface LieuMisEnPage extends LieuDuPlan { etiquette: Etiquette | null; apparition: number | null; lignes: LigneSousLeNom[] }

/** Le plan de la carte mis en page (`planDepuis`), en fractions de sa largeur et de sa hauteur : son cadre (`CADRE`), ses
 *  niveaux de zoom (`NIVEAUX_DE_ZOOM`), le corps d'un nom et d'un nom en bandeau au premier niveau (fraction de la
 *  largeur ; au niveau `z`, divisés par `z` comme le symbole), l'interligne (en corps), le halo du texte (fraction du
 *  corps), et l'emprise de ce qu'il montre à tous ses niveaux, aux proportions du cadre. */
export interface PlanMisEnPage extends PlanDeLaCarte {
  lieux: LieuMisEnPage[];
  cadre: { w: number; h: number };
  niveaux: readonly number[];
  corps: number;
  corpsDuBandeau: number;
  interligne: number;
  halo: number;
  emprise: { x: number; y: number; largeur: number; hauteur: number };
}

/** Le symbole de chaque Taille de lieu (`LIBELLES_DE_TAILLE`), MSRC 13 l.44-50. */
const MOTIF_DE_LA_TAILLE: Readonly<Record<number, IdDeMotif>> = { 1: 'lieu/hameau', 2: 'lieu/village', 3: 'lieu/ville', 4: 'lieu/grande-ville' };

/** Le symbole du lieu `p` : le sien (`MapPlace.motif`), sinon celui de sa Taille (`tailleDuLieu`) ; `undefined` sans
 *  l'un ni l'autre. PUR. */
export function motifDuLieu(p: Pick<MapPlace, 'motif' | 'port' | 'taille'>): IdDeMotif | undefined {
  const taille = tailleDuLieu(p);
  return p.motif ?? (taille === undefined ? undefined : MOTIF_DE_LA_TAILLE[taille]);
}

/** Le lieu `p` sur le plan, à sa position exacte dans le cadre (`MapPlace.pos` ÷ `UNITES_DU_PLAN_DE_CARTE`), `ici` ou
 *  non, sous ses `trajets` ; son symbole (`motifDuLieu`) à la variante que son id tire (`hash32`), et le bandeau d'une
 *  capitale. PUR. */
export function lieuDuPlan(p: MapPlace, ici: boolean, trajets: TrajetEnVue[]): LieuDuPlan {
  const motif = motifDuLieu(p);
  return {
    id: p.id, nom: p.label, x: p.pos.x / UNITES_DU_PLAN_DE_CARTE, y: p.pos.y / UNITES_DU_PLAN_DE_CARTE, ici, trajets,
    ...(motif && { symbole: `${motif}/${1 + (hash32(p.id) % VARIANTES_PAR_MOTIF[motif])}` }),
    ...(motif === 'lieu/capitale' && { bandeau: true }),
  };
}

/** Le tenant d'un lieu en vue : sa sorte, son id et, d'une faction, son libellé au catalogue de la partie. */
export interface TenantEnVue { genre: 'faction' | 'compagnie' | 'pnj' | 'heros'; id: string; nom: string | null }

/** La tenue d'un lieu : son tenant, et les factions qui y sont présentes (`factionsPresentes`). */
export interface TenueEnVue { tenant: TenantEnVue | null; presentes: { id: Id<'faction'>; nom: string | null }[] }

/** La carte ouverte : son plan, et le geste qui reprend un voyage interrompu. */
export interface CarteEnVue { plan: PlanDeLaCarte; reprendre: GesteDuNoyau | null }

/** Les modes qu'un trajet offre : les siens, et en selle quand il se fait à pied et que tout le groupe est monté
 *  (EDOC 07 l.140). */
export function modesDuTrajet(modes: readonly TravelMode[], groupeMonte: boolean): readonly TravelMode[] {
  const montureImplicite = groupeMonte && modes.includes('pied') && !modes.includes('monture');
  return montureImplicite ? [...modes, 'monture'] : modes;
}

/** Chaque trajet que la carte trace depuis le lieu `ici` (`routesCliquables`) et ses modes, chacun refusé par la raison
 *  de son départ (`refusDeDepart`). PUR. */
export function trajetsDepuis(s: Jeu, map: WorldMap, ici: MapPlace): TrajetEnVue[] {
  const groupeMonte = !!rule('voyage-allures') && partyFullyMounted(s.party, s.possessions);
  return routesCliquables(map, ici.id, condCtx(() => s)).map(({ route }): TrajetEnVue => ({
    route: route.id,
    destination: otherEnd(route, ici.id),
    vers: garanti(placeById(map, otherEnd(route, ici.id)), route.id, 'destination du trajet').label,
    distance: distanceDeRoute(route.km, route.sea),
    modes: modesDuTrajet(route.modes, groupeMonte).map((mode) => ({
      mode: modeEnVue(mode),
      geste: { verbe: 'partirEnVoyage', args: [route.id, mode] },
      refus: refusDeDepart(s, route.id, mode),
      jours: devisDeTrajet(s, route, ici.id, mode).plan?.days ?? null,
    })),
  }));
}

/** Le corps d'un nom, et d'un nom en bandeau, en fraction de la largeur du plan. */
const CORPS = 0.014;
const CORPS_DU_BANDEAU = (CORPS * 18) / 14;
/** L'interligne, en corps ; le halo du texte, en fraction du corps. */
const INTERLIGNE = 1.3;
const HALO = 0.2;
/** La chasse d'un caractère, en corps : le nom en Fell, le bandeau en capitales Fell SC, chaque ligne sous le nom. */
const CHASSE_DU_NOM = 0.6;
const CHASSE_DU_BANDEAU = 0.85;
const CHASSE_DES_LIGNES: Readonly<Record<LigneSousLeNom['genre'], number>> = { tenant: 0.85, compagnie: 0.6 };
/** La marge de l'emprise autour de ce qu'elle montre, en unités du cadre. */
const MARGE_DE_L_EMPRISE = 2;
/** Les zooms de la carte : le premier la cadre sur son emprise, chaque autre la rapproche de son facteur. */
const NIVEAUX_DE_ZOOM: readonly number[] = [1, 2, 4];

/** Une boîte en unités du cadre (`CADRE`). */
interface Boite { x: number; y: number; l: number; h: number }
/** La boîte `b`, donnée en décalage du centre `c` au premier niveau, au niveau de zoom `z`. */
const aLEchelle = (c: { x: number; y: number }, b: Boite, z: number): Boite => ({ x: c.x + b.x / z, y: c.y + b.y / z, l: b.l / z, h: b.h / z });
const coupe = (a: Boite, b: Boite) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;
const dansLeCadre = (b: Boite) => b.x >= 0 && b.y >= 0 && b.x + b.l <= CADRE.w && b.y + b.h <= CADRE.h;

/** Les lignes sous le nom du lieu `lieu` : son tenant quand la vue le nomme (`tenueDuLieu`), puis chaque compagnie qui
 *  s'y tient (`Compagnie.position`). PUR. */
function lignesDuLieu(s: Jeu, lieu: IdDeLieu): LigneSousLeNom[] {
  const tenant = tenueDuLieu(s, lieu).tenant?.nom;
  return [
    ...(tenant ? [{ genre: 'tenant' as const, nom: tenant }] : []),
    ...s.compagnies.filter((c) => c.position?.lieu === lieu).map((c) => ({ genre: 'compagnie' as const, nom: c.label })),
  ];
}

/** Le nom de chaque lieu `lieux` de la carte `map` posé sous, à droite, à gauche puis au-dessus de son symbole, au
 *  plus petit niveau de zoom (`NIVEAUX_DE_ZOOM`) et au premier coin qui, à ce niveau et à chaque niveau plus fort, reste
 *  dans le cadre sans couper un nom déjà posé à ce niveau ni un symbole ; symboles et noms gardent leur taille à l'écran,
 *  leur taille au plan divisée par le zoom. Masqué (`null`) quand aucun coin ne tient au niveau le plus fort. Le rang d'un
 *  lieu se lit de l'état : le lieu du groupe (`lieuDuGroupe`), les bouts des routes ouvertes depuis lui, le bandeau, la
 *  Taille décroissante, sans Taille, l'ordre des lieux. Rend aussi l'emprise des symboles et des noms posés à tous les
 *  niveaux, aux proportions du cadre. PUR. */
function placerLesEtiquettes(s: Jeu, map: WorldMap, lieux: readonly { p: MapPlace; l: LieuDuPlan; lignes: LigneSousLeNom[] }[], ctx: ReturnType<typeof condCtx>) {
  const groupe = lieuDuGroupe(s);
  const bouts = new Set(groupe ? routesCliquables(map, groupe.id, ctx).filter((e) => e.ouverte).map((e) => otherEnd(e.route, groupe.id)) : []);
  const demiL = (LARGEUR_DU_SYMBOLE * CADRE.w) / 2;
  const demiH = (demiL * CADRE_DES_MOTIFS.hauteur) / CADRE_DES_MOTIFS.largeur;
  const centres = lieux.map(({ p }) => auCadre(p.pos));
  const symbole: Boite = { x: -demiL, y: -demiH, l: 2 * demiL, h: 2 * demiH };
  const symboles = NIVEAUX_DE_ZOOM.map((z) => centres.map((c) => aLEchelle(c, symbole, z)));
  const rang = ({ p, l }: (typeof lieux)[number]) => {
    const taille = tailleDuLieu(p);
    return [p.id === groupe?.id ? 0 : 1, bouts.has(p.id) ? 0 : 1, l.bandeau ? 0 : 1, taille === undefined ? 1 : 0, -(taille ?? 0)];
  };
  const rangs = lieux.map(rang);
  const ordre = lieux.map((_, i) => i).sort((a, b) => rangs[a].reduce((d, v, k) => d || v - rangs[b][k], 0) || a - b);
  const posees: Boite[][] = NIVEAUX_DE_ZOOM.map(() => []);
  const places: { etiquette: Etiquette | null; apparition: number | null }[] = lieux.map(() => ({ etiquette: null, apparition: null }));
  for (const i of ordre) {
    const { l, lignes } = lieux[i];
    const c = centres[i];
    const corpsDuNom = (l.bandeau ? CORPS_DU_BANDEAU : CORPS) * CADRE.w;
    const corps = CORPS * CADRE.w;
    const hNom = corpsDuNom * INTERLIGNE;
    const larg = Math.max(l.nom.length * (l.bandeau ? CHASSE_DU_BANDEAU : CHASSE_DU_NOM) * corpsDuNom, ...lignes.map((g) => g.nom.length * CHASSE_DES_LIGNES[g.genre] * corps));
    const haut = hNom + lignes.length * corps * INTERLIGNE;
    const m = HALO * corpsDuNom;
    const coins: { gauche: number; haut: number; ancre: Etiquette['ancre']; x: number }[] = [
      { gauche: -larg / 2, haut: demiH + m, ancre: 'milieu', x: 0 },
      { gauche: demiL + m, haut: -hNom / 2, ancre: 'debut', x: demiL + m },
      { gauche: -demiL - m - larg, haut: -hNom / 2, ancre: 'fin', x: -demiL - m },
      { gauche: -larg / 2, haut: -demiH - m - haut, ancre: 'milieu', x: 0 },
    ];
    const tient = (b: Boite, n: number) => {
      const ici = aLEchelle(c, b, NIVEAUX_DE_ZOOM[n]);
      return dansLeCadre(ici) && !posees[n].some((o) => coupe(o, ici)) && !symboles[n].some((o, j) => j !== i && coupe(o, ici));
    };
    const pris = NIVEAUX_DE_ZOOM.flatMap((_, k) => coins.map((coin) => ({ k, coin, b: { x: coin.gauche - m, y: coin.haut - m, l: larg + 2 * m, h: haut + 2 * m } })))
      .find(({ k, b }) => NIVEAUX_DE_ZOOM.every((_, n) => n < k || tient(b, n)));
    if (!pris) continue;
    NIVEAUX_DE_ZOOM.forEach((z, n) => { if (n >= pris.k) posees[n].push(aLEchelle(c, pris.b, z)); });
    places[i] = { etiquette: { dx: pris.coin.x / CADRE.w, dy: pris.coin.haut / CADRE.h, ancre: pris.coin.ancre }, apparition: pris.k };
  }
  return { places, emprise: emprise([...symboles.flat(), ...posees.flat()]) };
}

/** L'emprise des boîtes `boites` plus `MARGE_DE_L_EMPRISE`, élargie aux proportions du cadre, en fractions du plan ; le
 *  cadre entier sans boîte. PUR. */
function emprise(boites: readonly Boite[]): PlanMisEnPage['emprise'] {
  if (!boites.length) return { x: 0, y: 0, largeur: 1, hauteur: 1 };
  const x0 = Math.min(...boites.map((b) => b.x)) - MARGE_DE_L_EMPRISE;
  const y0 = Math.min(...boites.map((b) => b.y)) - MARGE_DE_L_EMPRISE;
  const x1 = Math.max(...boites.map((b) => b.x + b.l)) + MARGE_DE_L_EMPRISE;
  const y1 = Math.max(...boites.map((b) => b.y + b.h)) + MARGE_DE_L_EMPRISE;
  const echelle = Math.max((x1 - x0) / CADRE.w, (y1 - y0) / CADRE.h);
  const cx = (x0 + x1) / 2;
  const cy = (y0 + y1) / 2;
  return { x: (cx - (echelle * CADRE.w) / 2) / CADRE.w, y: (cy - (echelle * CADRE.h) / 2) / CADRE.h, largeur: echelle, hauteur: echelle };
}

/** Le plan de la carte `map` vu du lieu `ici` (`null` : de nulle part, en route ou hors de la carte), chacun de ses
 *  `trajets` (`trajetsDepuis`) sous sa destination, mis en page : les lignes sous chaque nom (`lignesDuLieu`), chaque nom
 *  posé (`placerLesEtiquettes`) et l'emprise. PUR. */
export function planDepuis(s: Jeu, map: WorldMap, ici: MapPlace | null, trajets: TrajetEnVue[]): PlanMisEnPage {
  const ctx = condCtx(() => s);
  const visibles = visiblePlaces(map, ctx);
  const existe = new Set(visibles.map((p) => p.id));
  const ouvertes = new Set(ici ? routesCliquables(map, ici.id, ctx).filter((e) => e.ouverte).map((e) => e.route.id) : []);
  const lieux = visibles.map((p) => ({ p, l: lieuDuPlan(p, p.id === ici?.id, trajets.filter((tr) => tr.destination === p.id)), lignes: lignesDuLieu(s, p.id) }));
  const { places, emprise } = placerLesEtiquettes(s, map, lieux, ctx);
  return {
    lieux: lieux.map(({ l, lignes }, i) => ({ ...l, ...places[i], lignes })),
    routes: map.routes.filter((r) => existe.has(r.a.id) && existe.has(r.b.id)).map((r) => ({ route: r.id, de: r.a.id, vers: r.b.id, depuisIci: ouvertes.has(r.id) })),
    symbole: LARGEUR_DU_SYMBOLE,
    cadre: { w: CADRE.w, h: CADRE.h }, niveaux: NIVEAUX_DE_ZOOM, corps: CORPS, corpsDuBandeau: CORPS_DU_BANDEAU, interligne: INTERLIGNE, halo: HALO, emprise,
  };
}

/** La tenue du lieu `lieu`, lue par `tenantDe` et `factionsPresentes` et le catalogue de la partie (`catalogueDu`). PUR.
 *  #5473 */
export function tenueDuLieu(s: Pick<Jeu, 'worldMap' | 'tenants' | 'compagnies'> & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu): TenueEnVue {
  const nomDeLaFaction = (id: Id<'faction'>): string | null => entreeDe('factions', id, catalogueDu(s))?.label ?? null;
  const tenant = tenantDe(s, { lieu });
  const enVue = (): TenantEnVue | null => {
    if (!tenant) return null;
    if ('faction' in tenant) return { genre: 'faction', id: tenant.faction.id, nom: nomDeLaFaction(tenant.faction.id) };
    if ('compagnie' in tenant) return { genre: 'compagnie', id: tenant.compagnie.id, nom: null };
    if ('pnj' in tenant) return { genre: 'pnj', id: tenant.pnj.id, nom: null };
    return { genre: 'heros', id: tenant.heros.id, nom: null };
  };
  return { tenant: enVue(), presentes: factionsPresentes(s, { lieu }).map((id) => ({ id, nom: nomDeLaFaction(id) })) };
}

/** Le plan mis en page de la carte de la partie, vu du lieu du groupe, sans trajets ; `null` : la partie n'a pas de
 *  carte. PUR. */
export function mondeEnVue(s: Jeu): PlanMisEnPage | null {
  if (!s.worldMap) return null;
  return planDepuis(s, s.worldMap, lieuDuGroupe(s) ?? null, []);
}

/** La carte du monde qui tient la main (`fenetreDuJeu`), vue du lieu du groupe quand il se tient à l'un d'eux ; `null` :
 *  elle ne tient pas la main, ou la partie n'a pas de carte. PUR. */
export function carteEnVue(s: Jeu): CarteEnVue | null {
  if (fenetreDuJeu(s)?.cle !== 'carteDuMonde' || !s.worldMap) return null;
  const ici = lieuDuGroupe(s) ?? null;
  return { plan: planDepuis(s, s.worldMap, ici, ici ? trajetsDepuis(s, s.worldMap, ici) : []), reprendre: s.travelPlan?.interrupted ? { verbe: 'reprendreLeVoyage', args: [] } : null };
}
