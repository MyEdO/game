/**
 * LA CARTE DU MONDE EN VUE (#3328) — ce qu'un hôte montre de la carte qui tient la main : son plan, et sous chaque
 * lieu chaque trajet que la carte trace jusqu'à lui depuis le lieu du groupe (`routesCliquables`), sa longueur et chacun de ses modes
 * de voyage, écrit en verbe du noyau (`partirEnVoyage`, sous les ordres par défaut, `DEFAULT_VOYAGE_ORDERS`) avec ce qui le ferme maintenant (`refusDeDepart`) et la durée que
 * son devis prévoit (`devisDeTrajet`) ; un voyage interrompu se reprend (`reprendreLeVoyage`). Le monde de la carte (`mondeEnVue`,
 * #5583), hors de toute fenêtre, que le groupe soit à un lieu, en route ou hors de la carte : son plan, la tenue de chaque lieu
 * (`tenueDuLieu`) et les compagnies qui s'y tiennent. Lecteurs PURS, lus par la projection des hôtes (`hote/projection.ts`).
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Jeu } from './etat';
import type { Id } from '../data/schemas/grammaire/ref';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { GesteDuNoyau } from './actionsDuNoyau';
import {
  LARGEUR_DU_SYMBOLE,
  UNITES_DU_PLAN_DE_CARTE,
  lieuDuGroupe,
  otherEnd,
  placeById,
  routesCliquables,
  tailleDuLieu,
  visiblePlaces,
  type MapPlace,
  type WorldMap,
} from './worldMap';
import { VARIANTES_PAR_MOTIF, type IdDeMotif } from '../data/schemas/motifs';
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

/** Une compagnie qui se tient à un lieu : son id et son nom. */
export interface CompagnieEnVue { id: string; nom: string }

/** Un lieu du monde que quelqu'un tient ou occupe : sa tenue, et les compagnies qui s'y tiennent. */
export interface LieuDuMonde { lieu: IdDeLieu; tenue: TenueEnVue; compagnies: CompagnieEnVue[] }

/** Le monde de la carte : son plan vu du lieu du groupe, sans trajets, et chaque lieu qu'un tenant, une faction présente
 *  ou une compagnie occupe. */
export interface MondeEnVue { plan: PlanDeLaCarte; lieux: LieuDuMonde[] }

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

/** Le plan de la carte `map` vu du lieu `ici` (`null` : de nulle part, en route ou hors de la carte), chacun de ses
 *  `trajets` (`trajetsDepuis`) sous sa destination. PUR. */
export function planDepuis(s: Jeu, map: WorldMap, ici: MapPlace | null, trajets: TrajetEnVue[]): PlanDeLaCarte {
  const ctx = condCtx(() => s);
  const lieux = visiblePlaces(map, ctx);
  const existe = new Set(lieux.map((p) => p.id));
  const ouvertes = new Set(ici ? routesCliquables(map, ici.id, ctx).filter((e) => e.ouverte).map((e) => e.route.id) : []);
  return {
    lieux: lieux.map((p) => lieuDuPlan(p, p.id === ici?.id, trajets.filter((tr) => tr.destination === p.id))),
    routes: map.routes.filter((r) => existe.has(r.a.id) && existe.has(r.b.id)).map((r) => ({ route: r.id, de: r.a.id, vers: r.b.id, depuisIci: ouvertes.has(r.id) })),
    symbole: LARGEUR_DU_SYMBOLE,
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

/** Chaque lieu qui existe sur la carte `map` (`visiblePlaces`) qu'un tenant, une faction présente ou une compagnie
 *  (`Compagnie.position`) occupe. PUR. */
function mondeDeLaCarte(s: Jeu, map: WorldMap): LieuDuMonde[] {
  return visiblePlaces(map, condCtx(() => s)).flatMap(({ id: lieu }): LieuDuMonde[] => {
    const tenue = tenueDuLieu(s, lieu);
    const compagnies = s.compagnies.filter((c) => c.position?.lieu === lieu).map((c) => ({ id: c.id, nom: c.label }));
    return tenue.tenant || tenue.presentes.length || compagnies.length ? [{ lieu, tenue, compagnies }] : [];
  });
}

/** Le monde de la carte de la partie ; `null` : la partie n'a pas de carte. PUR. */
export function mondeEnVue(s: Jeu): MondeEnVue | null {
  if (!s.worldMap) return null;
  return { plan: planDepuis(s, s.worldMap, lieuDuGroupe(s) ?? null, []), lieux: mondeDeLaCarte(s, s.worldMap) };
}

/** La carte du monde qui tient la main (`fenetreDuJeu`), vue du lieu du groupe quand il se tient à l'un d'eux ; `null` :
 *  elle ne tient pas la main, ou la partie n'a pas de carte. PUR. */
export function carteEnVue(s: Jeu): CarteEnVue | null {
  if (fenetreDuJeu(s)?.cle !== 'carteDuMonde' || !s.worldMap) return null;
  const ici = lieuDuGroupe(s) ?? null;
  return { plan: planDepuis(s, s.worldMap, ici, ici ? trajetsDepuis(s, s.worldMap, ici) : []), reprendre: s.travelPlan?.interrupted ? { verbe: 'reprendreLeVoyage', args: [] } : null };
}
