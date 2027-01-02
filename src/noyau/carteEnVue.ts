/**
 * LA CARTE DU MONDE EN VUE (#3328) — ce qu'un hôte montre de la carte qui tient la main : son plan, et chaque trajet
 * que la carte trace depuis le lieu du groupe (`routesCliquables`), sa destination, sa longueur et chacun de ses modes
 * de voyage, écrit en verbe du noyau (`partirEnVoyage`, à la cadence du groupe, `Jeu.cadenceDeVoyage` ; sous un tour
 * de campagne, `ordonner`, `gesteDeMarcher`, MyEdO/game#7024) avec ce qui le ferme maintenant (`refusDeDepart`, ou le refus de l'ordre) et la durée que
 * son devis prévoit (`devisDeTrajet`) ; un voyage interrompu se reprend (`reprendreLeVoyage`). Le monde de la carte (`mondeEnVue`,
 * #5583), hors de toute fenêtre, que le groupe soit à un lieu, en route ou hors de la carte : son plan mis en page, le nom de
 * chaque lieu montré posé sans chevauchement à chaque niveau de zoom (`placerLesEtiquettes`, #5651) et le plan cadré sur
 * les lieux qu'il montre (#5642, #5644). Lecteurs PURS, lus par la projection des hôtes (`hote/projection.ts`).
 */
import { kmDeLaRoute } from './mesureDesRoutes';
import { bateauxDeLaRoute } from './bateauDuVoyage';
import type { IconId } from '../data/schemas/icons/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { t } from '../i18n';
import type { IdDeLieu, IdDeRegion } from '../lib/idDeLieu';
import type { Compagnie, Jeu } from './etat';
import type { Id } from '../data/schemas/grammaire/ref';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { GesteDuNoyau } from './actionsDuNoyau';
import type { IdDeRoute, IdDeModeDuDepart } from './designations';
import { CADRE, LARGEUR_DU_SYMBOLE, UNITES_DU_PLAN_DE_CARTE, auCadre, otherEnd, routesCliquables, visiblePlaces, enPosition } from './routesDuPlan';
import {
  cadreDe,
  cadreDuGroupe,
  lieuDuGroupe,
  noeudsDuCadre,
  placeById,
  placeServices,
  serviceIcon,
  tailleDuLieu,
  type MapPlace,
  type MapRoute,
  type Region,
  type ResolvedPlaceService,
  type WorldMap,
  routeEnMer,
} from './worldMap';
import { procedureDeLaVoie } from '../engine/coque';
import { type IdDeMotif, type IdDeMotifDe } from '../data/schemas/motifs';
import { LIBELLES_DE_TAILLE } from '../data/schemas/defs-scenes/worldmap';
import { villeDe, villesParentesDe } from '../data/schemas/grammaire/region';
import { PAS_DE_LA_MER, decorDuPlan, merDuDecor, symboleDuMotif, type FactionDuLieu, type MerDuDecor, pointsDuTrace, joignableParLaMer } from './decorDeCarte';
import { hash32 } from '../lib/hash';
import { devisDeTrajet, vivresDuTrajet, type DevisDeTrajet, type ConduiteDuDepart } from './devisDeTrajet';
import { refusDeDepart } from './travelFlow';
import { sePrepare } from './previsionsDeTrajet';
import { conduitesDeRoute, vehiculesDeRoute, vehiculeSurLaRoute, type ConduiteDeRoute } from './attelage';
import type { Approche } from './approches';
import { gesteDeMarcher, gestesDeLaRoute, gesteDePister } from './tourDeCampagne/gestes';
import { condCtx } from './bourseFlow';
import { fromBrass, toBrass, type Money } from '../engine/money';
import { partyFullyMounted, type Allure } from '../engine/mountTravel';
import { distanceDeRoute, prixParPassager, travelModeIcon, travelModeLabels, vehicleTravel, type Distance, type TravelMode } from '../engine/travel';
import { rule } from '../engine/policy';
import { chebyshev } from '../engine/grid';
import { fenetreDuJeu } from './combatAuto';
import { couperLaTrace } from '../lib/couperLaTrace';
import { garanti } from '../lib/garanti';
import { factionsPresentes, tenantDe } from '../engine/factions';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { metierDe, nomDuMetier, refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import { compagnieParId, effectifDeLaCompagnie, estDetention, videeParLaMort, menaceDe } from './compagnies';
import { rangsDeLaBande } from './lieutenants';
import { effectifEnVue, estVoilee, montreSesMembres, regardDe } from './vueDesBandes';
import {
  type Boite,
  boiteDeLaMarque,
  boitesDuDecor,
  type CompagnieDuPlan,
  ECRAN_DE_LA_CARTE_DU_MONDE,
  type EcranDuPlan,
  ESSAIS_DU_CORPS,
  HALO,
  INTERLIGNE,
  type LieuDuPlan,
  type LieuMisEnPage,
  type MarcheDuPlan,
  NIVEAUX_DE_ZOOM,
  type NoeudDuPlan,
  type OffreDOrdre,
  pixelsDUneUnite,
  placerLesEtiquettes,
  type PlanDeLaCarte,
  type PlanMisEnPage,
  type RangDuCartouche,
  SANS_ZOOM,
  SURPLUS_DU_CORPS,
  tenantDeLaMarque,
  type TenantEnVue,
  tronconsDe,
  aSonTrait,
} from './miseEnPageDuPlan';
import { rameAForcer } from './propulsionDeRiviere';
import { iconeDeLObjet } from './ficheDuPorteur';
import { memoParIdentiteEtDeps } from '../lib/memoParIdentite';
import { artefactsDe } from '../engine/items/inventaire';
import { itemLabel } from '../engine/items/don';
import { estTenueParUnSiege } from './sieges';
import { coqueDeDescente, propulsionsAuDepart } from './etatDeLaDescente';

/** Un mode de voyage par son id, son nom et son dessin (`travelModeIcon`). */
export interface ModeEnVue { id: TravelMode; nom: string; icone: IconId }

/** Le mode `mode` en vue. PUR. */
export function modeEnVue(mode: TravelMode): ModeEnVue {
  return { id: mode, nom: garanti(travelModeLabels()[mode], mode, 'mode de voyage'), icone: travelModeIcon(mode) };
}

/** Un mode de voyage d'un trajet : son id et son nom, le verbe qui part (`geste`, sans cadence : la traversée prend la
 *  dernière choisie, `Jeu.cadenceDeVoyage`, et se règle en route, `fixerLaCadence`), pourquoi il ne part pas maintenant (`refus`, `null` s'il part),
 *  les jours de route que son devis prévoit (`null` : aucun plan, en mer, ou un pas dans la ville au tour de campagne),
 *  les jours de vivres du voyageur le moins pourvu quand ils ne les couvrent pas (`vivres`, `null` : ils suffisent), et,
 *  au tour de campagne, le prix du passage pour tous les voyageurs, ses péages compris (`prix`, `null` : aucun), s'ils les contournent (`contourne`) et l'ordre déjà reçu (`donne`) ;
 *  chaque classe de place qui s'y achète, de la moins chère à la plus chère (`classes`, vide au tour de campagne) ;
 *  d'un véhicule possédé, sa vitesse (`kmh`), l'allure de son attelage (`allure`), le nom de la propulsion choisie à son navire mixte (`propulsion`) ou le rythme forcé de sa machine ou de la rame (`rythme`), et le Test qu'elle
 *  demande (`epreuve`) ; sur l'eau, si le bateau est à la compagnie (`aSoi`) ; `id` : le sien parmi ceux de la route, `conduite` : ce que son départ dit en plus de son mode. #6875 ; #7491 ; Lustria 83 l.150-158 */
export interface ModeDuTrajet { id: IdDeModeDuDepart; conduite: ConduiteDuDepart | null; mode: ModeEnVue; allure: Allure | null; propulsion: string | null; rythme: number | null; epreuve: ConduiteDeRoute['epreuve'] | null; kmh: number | null; aSoi: boolean; geste: GesteDuNoyau; refus: RaisonDuRefus | null; jours: number | null; vivres: number | null; prix: Money | null; contourne: boolean; donne: boolean; classes: ClasseDuTrajet[] }
/** Une classe de place d'un passage : son id et son nom, son prix par tête, et le départ qui la prend. LDB 51 l.178 */
export interface ClasseDuTrajet { id: string; nom: string; prix: Money; geste: GesteDuNoyau; refus: RaisonDuRefus | null }

/** Un ordre qui se donne au bout d'une route sans la prendre, sous un tour de campagne : la guetter, repérer ou infiltrer la place où elle mène. DSLF 099 l.7 ; MyEdO/game#7467 ; MyEdO/game#7710 */
export interface OrdreDuTrajet extends OffreDOrdre { ordre: 'embusquer' | Approche }

/** Un trajet depuis le lieu du groupe : sa route, sa destination (`destination`, son id ; `vers`, son nom), sa
 *  longueur (`distanceDeRoute`), si l'on y dort à l'auberge (`auberges`), chacun de ses modes, et les ordres
 *  qui s'y donnent sans partir (`ordres`). */
export interface TrajetEnVue { route: string; destination: IdDeLieu; vers: string; distance: Distance; auberges: boolean; modes: ModeDuTrajet[]; ordres: OrdreDuTrajet[] }

/** Le lieu que désigne le nœud `l` du plan : celui où mène sa sortie (`LieuDuPlan.sortie`), sinon le sien. PUR.
 *  MyEdO/game#7300 */
export const lieuDuNoeud = (l: Pick<LieuDuPlan, 'id' | 'sortie'>): string => l.sortie?.lieu ?? l.id;

/** L'échelle du symbole d'un lieu aux niveaux qui précèdent son apparition (`montreAuNiveau`), en symboles entiers.
 *  MyEdO/game#5728 */
export const ECHELLE_DU_LIEU_SANS_NOM = 0.5;

/** Le lieu `l` se montre-t-il, son nom et son symbole entier, au niveau de zoom d'indice `niveau` : à partir de son
 *  `apparition`. Lu par chaque hôte (`etiquetteAuNiveau`, `marqueAuNiveau`). MyEdO/game#5728 PUR. */
export const montreAuNiveau = (l: Pick<LieuMisEnPage, 'apparition'>, niveau: number): boolean => l.apparition !== null && l.apparition <= niveau;

/** Le trajet de `de` à `vers`, deux lieux du plan `plan`, par la route `route`, coupé à la part `part` de sa longueur
 *  (`couperLaTrace`) : le tracé de sa route sur le plan, lu de `de` à `vers`, ou la droite de l'un à l'autre hors des
 *  routes du plan. PUR. MyEdO/game#7308 */
export function couperLeTrajet(plan: Pick<PlanDeLaCarte, 'routes'> & { lieux: readonly Pick<LieuDuPlan, 'id' | 'x' | 'y'>[]; cadre: { w: number; h: number } }, { route, de, vers }: Pick<MarcheDuPlan, 'de' | 'vers'> & { route: string }, part: number): ReturnType<typeof couperLaTrace> {
  const bout = (id: string) => {
    const { x, y } = garanti(plan.lieux.find((l) => l.id === id), id, 'lieu du plan');
    return { x, y };
  };
  const trace = plan.routes.flatMap((r) => (r.route !== route ? [] : r.de === de && r.vers === vers ? [r.trace] : r.de === vers && r.vers === de ? [[...r.trace].reverse()] : []))[0];
  return couperLaTrace(trace ?? [bout(de), bout(vers)], part, plan.cadre.w, plan.cadre.h);
}

/** Chaque compagnie de la partie qui se tient sur le plan `plan` (`planDuCadre`), à son lieu du plan (`auPlan` : celui
 *  d'un lieu de la carte, par la route de son trajet, `undefined` hors du plan) : en marche quand le tour lui garde un trajet entre deux lieux du plan,
 *  sauf si l'un de ses bouts n'y est que posé au bord (hors de `carte.places`) par une autre route que la sienne (`routes`) ;
 *  à ce lieu quand les deux bouts de son trajet y tombent, sinon à sa position (celle du groupe pour la compagnie du
 *  groupe, `lieuDuGroupe`) ; celle d'un groupe sans héros, une compagnie cachée (`Compagnie.cachee`) et une autre que la
 *  mort a vidée (`videeParLaMort`) n'y sont pas ; ni celles que la compagnie d'un groupe qui a des héros n'a jamais vues, une perdue de vue à son dernier
 *  lieu connu (`regardDe`, `estVoilee`, MyEdO/game#7875). PUR. */
export function compagniesDuPlan(s: Jeu & Partial<CatalogueDeLaPartie>, { auPlan, routes, carte }: Pick<ReturnType<typeof planDuCadre>, 'auPlan' | 'routes' | 'carte'>): CompagnieDuPlan[] {
  const cat = catalogueDu(s);
  const duGroupe = compagnieParId(s, s.compagnieDuGroupe);
  const voilee = duGroupe && s.party.length && estVoilee(s, duGroupe) ? duGroupe : undefined;
  const regard = voilee && regardDe(s, voilee);
  const piste = (c: Compagnie): Pick<CompagnieDuPlan, 'piste'> => {
    const offre = menaceDe(s, c) ? undefined : gesteDePister(s, s.compagnieDuGroupe, c);
    return offre ? { piste: offre } : {};
  };
  const menace = (c: Compagnie): Pick<CompagnieDuPlan, 'menace'> => {
    const taille = menaceDe(s, c);
    if (!taille) return {};
    const chef = effectifDeLaCompagnie(s, c.id).find((h) => !h.dead)?.id;
    return { menace: { taille, ...(chef !== undefined && { chef }) } };
  };
  const tresors = (c: Compagnie): Pick<CompagnieDuPlan, 'tresors'> => {
    const portes = !estTenueParUnSiege(s, c.id) && !c.candidats
      ? effectifDeLaCompagnie(s, c.id).filter((h) => !h.dead).flatMap((h) => artefactsDe(h, cat).map((i) => ({ icone: iconeDeLObjet(i, cat), id: i.trappingId!, nom: itemLabel(i, cat) }))) : [];
    return portes.length ? { tresors: portes } : {};
  };
  return s.compagnies.flatMap((c): CompagnieDuPlan[] => {
    const entree = entreeDe('factions', c.faction, cat);
    const faction = c.faction ? { id: c.faction, nom: entree?.label ?? null, ...(entree?.embleme && { embleme: entree.embleme.id }), ...(entree?.couleur && { couleur: entree.couleur }) } : null;
    const vu = regard?.(c);
    if (vu && !vu.vue) {
      const lieu = vu.souvenir && auPlan(vu.souvenir.lieu);
      return lieu ? [{ id: c.id, nom: c.label, faction, membres: [], effectif: vu.souvenir!.effectif, ...(vu.souvenir!.composition && { composition: vu.souvenir!.composition.map((id) => nomDuMetier(id, cat)) }), ou: { lieu }, vueLe: vu.souvenir!.minute, ...menace(c), ...tresors(c), ...piste(c) }] : [];
    }
    if (c.cachee || (c.id === s.compagnieDuGroupe ? !s.party.length : videeParLaMort(s, c.id))) return [];
    const montree = !voilee || montreSesMembres(s, voilee, c);
    const rangs = rangsDeLaBande(s, c.id);
    const membres = montree ? effectifDeLaCompagnie(s, c.id).filter((h) => !h.dead).map((h) => ({ id: h.id, nom: h.label, carriere: metierDe(h, cat), ...(rangs(h.id) && { rang: rangs(h.id) }) })) : [];
    const effectif = montree ? membres.length : effectifEnVue(s, voilee, c);
    const t = s.tourDeCampagne?.trajets[c.id];
    const [de, vers] = t ? [auPlan(t.depuis.lieu, t.route), auPlan(t.vers.lieu, t.route)] : [];
    const poseAuBord = (n: string) => !carte.places.some((x) => x.id === n);
    if (t && de && vers && (de === vers || routes.some((r) => r.route === t.route) || (!poseAuBord(de) && !poseAuBord(vers)))) {
      const part = Math.max(0, Math.min(1, (s.gameTime - t.depart) / Math.max(1, t.arrivee - t.depart)));
      return [{ id: c.id, nom: c.label, faction, membres, effectif, ou: de === vers ? { lieu: de } : { marche: { route: t.route, de, vers, depart: t.depart, arrivee: t.arrivee, part } }, ...tresors(c), ...piste(c) }];
    }
    const position = c.id === s.compagnieDuGroupe ? lieuDuGroupe(s)?.id : c.position?.lieu;
    const lieu = position && auPlan(position);
    return lieu ? [{ id: c.id, nom: c.label, faction, membres, effectif, ou: { lieu }, ...menace(c), ...tresors(c), ...piste(c) }] : [];
  });
}

/** Le symbole de chaque Taille de lieu (`LIBELLES_DE_TAILLE`), MSRC 40 l.41-47. */
const MOTIF_DE_LA_TAILLE: Readonly<Record<number, IdDeMotifDe<'symbole'>>> = { 1: 'lieu/hameau', 2: 'lieu/village', 3: 'lieu/ville', 4: 'lieu/grande-ville' };

/** Le symbole du lieu `p` de Taille `taille` : le sien (`MapPlace.motif`), sinon celui de sa Taille ; `undefined` sans
 *  l'un ni l'autre. PUR. */
export function motifDuLieu(p: Pick<MapPlace, 'motif'>, taille: number | undefined): IdDeMotifDe<'seme' | 'symbole'> | undefined {
  return p.motif ?? (taille === undefined ? undefined : MOTIF_DE_LA_TAILLE[taille]);
}

/** Le rang du cartouche du nom d'un lieu à chaque symbole qui en donne un. MyEdO/game#5652 */
const RANG_DU_MOTIF: Readonly<Partial<Record<IdDeMotif, RangDuCartouche>>> = { 'lieu/capitale': 'capitale', 'lieu/ville': 'ville', 'lieu/grande-ville': 'ville' };

/** Le lieu `p` de Taille `taille` sur le plan, à sa position exacte dans le cadre (`MapPlace.pos` ÷
 *  `UNITES_DU_PLAN_DE_CARTE`), `ici` ou non ; son symbole (`motifDuLieu`) à la variante que son id tire
 *  (`symboleDuMotif`), le rang du cartouche que ce symbole donne (`RANG_DU_MOTIF`), sa Taille et son emblème. PUR. */
export function lieuDuPlan(p: MapPlace, ici: boolean, taille: number | undefined): LieuDuPlan {
  const motif = motifDuLieu(p, taille);
  const bandeau = motif && RANG_DU_MOTIF[motif];
  return {
    id: p.id, nom: p.label, x: p.pos.x / UNITES_DU_PLAN_DE_CARTE, y: p.pos.y / UNITES_DU_PLAN_DE_CARTE, ici,
    ...(motif && { symbole: symboleDuMotif(motif, hash32(p.id)) }),
    ...(bandeau && { bandeau }),
    ...(taille !== undefined && { taille: LIBELLES_DE_TAILLE[taille] }),
    ...(p.embleme && { embleme: p.embleme.id }),
  };
}

/** La tenue d'un lieu : son tenant, et les factions qui y sont présentes (`factionsPresentes`). */
export interface TenueEnVue { tenant: TenantEnVue | null; presentes: { id: Id<'faction'>; nom: string | null }[] }

/** La carte ouverte : son nom, son plan, chaque trajet qui part du lieu du groupe (`trajetsDepuis`), et le geste qui reprend un
 *  voyage interrompu. */
export interface CarteEnVue { nom: string; plan: PlanMisEnPage; trajets: TrajetEnVue[]; reprendre: GesteDuNoyau | null }

/** Les modes qu'un trajet offre : les siens, et en selle quand il se fait à pied et que tout le groupe est monté
 *  (EDOC 043 l.5), et chacun des `vehicules` du groupe sur cette même route (EDOC 044 l.48-68 ; #6875). */
export function modesDuTrajet(modes: readonly TravelMode[], groupeMonte: boolean, vehicules: readonly TravelMode[] = []): readonly TravelMode[] {
  return [...new Set([...modes, ...(modes.includes('pied') ? [...(groupeMonte ? ['monture' as const] : []), ...vehicules] : [])])];
}

/** Chaque classe du passage `passage` sur `route` en `mode`, de la moins chère à la plus chère ; aucune sans place à acheter. */
function classesDuPassage(s: Jeu & Partial<CatalogueDeLaPartie>, route: MapRoute, mode: TravelMode, passage: DevisDeTrajet['passage']): ClasseDuTrajet[] {
  const offre = passage?.offre;
  if (!offre || offre.couvert) return [];
  const noms = vehicleTravel(mode, catalogueDu(s))?.classes ?? [];
  return Object.keys(offre.tarif.price).map((id) => ({ id, prix: prixParPassager(offre.tarif, id, offre.issue, catalogueDu(s)) })).sort((a, b) => a.prix - b.prix).map(({ id, prix }) => ({
    id, nom: garanti(noms.find((c) => c.id === id), id, 'classe de passage').label, prix: fromBrass(prix),
    geste: { verbe: 'partirEnVoyage', args: [route.id, mode, { classeId: id }] }, refus: refusDeDepart(s, route.id, mode, { classeId: id }),
  }));
}

/** Un départ qu'offre une route : son mode, et la conduite du véhicule possédé, la propulsion de son navire mixte (`propulsionsAuDepart`), la rame qu'on force (`rame`, `rameAForcer`) ou le bateau de la compagnie (`uid`) qui le fait. */
type DepartOffert = { mode: TravelMode; conduite?: Partial<ConduiteDeRoute>; propulsion?: string; uid?: string; rame?: true };

/** L'id d'un mode de la route parmi les siens : son véhicule, et l'allure qui n'est pas le pas, sa propulsion choisie, le rythme forcé de sa machine ou de la rame, ou le bateau de la compagnie. */
const idDuMode = ({ mode, uid, rame, propulsion, conduite: { allure, rythme } = {} }: DepartOffert): IdDeModeDuDepart =>
  [mode, propulsion, uid ?? (allure === 'pas' ? undefined : allure) ?? (rythme ? (rame ? `rame-${rythme}` : `vapeur-${rythme}`) : undefined)].filter(Boolean).join('/');

/** Chaque façon de prendre la route `route` depuis le lieu `ici` : ses modes, puis chaque bateau de la compagnie du groupe sur la rivière (`bateauxDeLaRoute`, Lustria 86 l.72), refusée par la raison
 *  de son départ (`refusDeDepart`), sauf celle que nul ordre du tour ne prend ; un trajet qui se prépare (`sePrepare`) ouvre ses préparatifs ; sinon l'offre de marcher (`gesteDeMarcher`). PUR. */
export function modesDeLaRoute(s: Jeu & Partial<CatalogueDeLaPartie>, route: MapRoute, ici: IdDeLieu): ModeDuTrajet[] {
  const cat = catalogueDu(s);
  const vehicules = s.tourDeCampagne ? [] : vehiculesDeRoute(s, cat).map((v) => v.vehicleId);
  const offerts = [...modesDuTrajet(route.modes, !!rule('voyage-allures') && partyFullyMounted(s.party, s.possessions), vehicules).flatMap((mode) => {
    const mene = s.tourDeCampagne ? undefined : vehiculeSurLaRoute(s, route, mode, cat);
    if (mene || s.tourDeCampagne || !route.modes.includes(mode)) return (mene ? conduitesDeRoute(s, mene, cat) : [undefined]).map((conduite): DepartOffert => ({ mode, conduite }));
    return [undefined, ...propulsionsAuDepart(s, route, mode, cat)].flatMap((propulsion): DepartOffert[] => {
      const force = rameAForcer(coqueDeDescente(s, route, mode, cat, propulsion), cat);
      return [{ mode, propulsion }, ...(force ? [{ mode, propulsion, conduite: { rythme: force }, rame: true as const }] : [])];
    });
  }), ...(s.tourDeCampagne ? bateauxDeLaRoute(s, s.compagnieDuGroupe, route) : []).map((b): DepartOffert => ({ mode: b.vehicleId, uid: b.uid }))];
  return offerts.flatMap((offert) => {
    const { mode, uid, propulsion, conduite: { allure, rythme, epreuve } = {} } = offert;
    const opts = uid ? { bateau: uid } : allure ? { allure } : rythme || propulsion ? { ...(rythme ? { rythme } : {}), ...(propulsion ? { propulsion } : {}) } : undefined;
    const marche = gesteDeMarcher(s, s.compagnieDuGroupe, route, ici, mode, opts);
    if (marche.refus?.motif === 'ordreNonOffert') return [];
    const ordre = s.tourDeCampagne && marche;
    const voyageurs = ordre ? { compagnie: s.compagnieDuGroupe } : 'groupe';
    const { plan, passage, peages, contourne, hours, etapes, possede, bateau, kmh } = devisDeTrajet(s, voyageurs, route, ici, mode, opts);
    const jours = ordre?.surLeChamp ? null : plan?.days ?? null;
    const vivres = jours === null ? null : vivresDuTrajet(s, voyageurs, { route, jours, etapes }, mode, hours);
    const prix = (ordre && passage?.cost ? toBrass(passage.cost) : 0) + peages;
    return [{
      id: idDuMode(offert), conduite: opts ?? null,
      mode: modeEnVue(mode), allure: allure ?? null, propulsion: propulsion === undefined ? null : refLabel('propulsions', { id: propulsion }, undefined, cat), rythme: rythme ?? null, epreuve: epreuve ?? null, kmh: possede ? kmh : null, aSoi: !!bateau,
      geste: !marche.donne && sePrepare({ ...s, catalogue: cat }, route, mode, jours) ? { verbe: 'ouvrirLesPreparatifs', args: opts ? [route.id, mode, otherEnd(route, ici), opts] : [route.id, mode] }
        : marche.geste,
      refus: marche.refus,
      jours,
      vivres: jours !== null && vivres !== null && vivres < jours ? vivres : null,
      prix: prix ? fromBrass(prix) : null,
      contourne,
      donne: marche.donne,
      classes: ordre ? [] : classesDuPassage(s, route, mode, passage),
    }];
  });
}

/** Chaque trajet que la carte trace depuis le lieu `ici` (`routesCliquables`), dans l'ordre de ses routes, et ses modes (`modesDeLaRoute`) ; sous un tour de campagne, les ordres qui se donnent au bout de sa route (`gestesDeLaRoute`) ;
 *  aucun depuis un camp (`ReglageDuTour.depuisLeCamp`), dont les sorties sont à `campEnVue`. PUR. */
export function trajetsDepuis(s: Jeu & Partial<CatalogueDeLaPartie>, map: WorldMap, ici: MapPlace): TrajetEnVue[] {
  if (s.reglageDuTour?.depuisLeCamp) return [];
  const cat = catalogueDu(s);

  return routesCliquables(map, ici.id, condCtx(() => s)).map(({ route }): TrajetEnVue => ({
    route: route.id,
    destination: otherEnd(route, ici.id),
    vers: garanti(placeById(map, otherEnd(route, ici.id)), route.id, 'destination du trajet').label,
    distance: distanceDeRoute(kmDeLaRoute(map, route), routeEnMer(route, cat)),
    auberges: !!route.inns,
    modes: modesDeLaRoute(s, route, ici.id),
    ordres: s.tourDeCampagne ? gestesDeLaRoute(s, s.compagnieDuGroupe, route, ici.id) : [],
  }));
}

/** Les établissements du lieu `p` : leurs noms et leurs détenus (`nomEtDetenus`), ceux de même nom comptés, et le dessin du premier. */
function sesEtablissements(s: Pick<Jeu, 'detenus'>, p: MapPlace, cat: Catalogue): Pick<LieuMisEnPage, 'etablissements' | 'icone'> {
  const services = placeServices(p, undefined, cat);
  const parNom = new Map<string, number>();
  for (const sv of services) { const nom = nomEtDetenus(s, p.id, sv); parNom.set(nom, (parNom.get(nom) ?? 0) + 1); }
  return { etablissements: [...parNom].map(([nom, nombre]) => (nombre > 1 ? t('carte.etablissements', { nombre, nom }) : nom)), icone: services.length ? serviceIcon(services[0]) : null };
}

/** Le centre du cadre d'un plan, en unités de `MapPlace.pos`, d'où part le bord où sort une route (`planDuCadre`). */
const CENTRE_DU_PLAN = UNITES_DU_PLAN_DE_CARTE / 2;

/** Le périmètre du cadre de la carte (`CADRE`), parcouru depuis son coin haut gauche dans le sens des angles croissants. */
const PERIMETRE = 2 * (CADRE.w + CADRE.h);

/** L'abscisse, le long du périmètre (`PERIMETRE`), du point du bord le plus proche du point `p` du cadre. */
const abscisseAuBord = ({ x, y }: { x: number; y: number }) => {
  const { w: W, h: H } = CADRE;
  const cote = [y, W - x, H - y, x].reduce((k, d, j, ds) => (d < ds[k] ? j : k), 0);
  return [x, W + y, W + H + (W - x), 2 * W + H + (H - y)][cote];
};

/** Le point du bord du cadre à l'abscisse `u` le long du périmètre (`PERIMETRE`), prise modulo lui. */
const pointAuBord = (u: number) => {
  const { w: W, h: H } = CADRE;
  const s = ((u % PERIMETRE) + PERIMETRE) % PERIMETRE;
  return s <= W ? { x: s, y: 0 } : s <= W + H ? { x: W, y: s - W } : s <= 2 * W + H ? { x: 2 * W + H - s, y: H } : { x: 0, y: PERIMETRE - s };
};


/** Le décalage, en unités du cadre, vers l'intérieur du cadre d'un point du bord pour savoir s'il est en mer : le contour
 *  d'une mer longe le bord, que `dansLeContour` exclut. MyEdO/game#7300 */
const ECART_DU_BORD = 1e-6;

/** Le point du bord du plan en mer (`MerDuDecor.dans`, le point décalé de `ECART_DU_BORD` vers l'intérieur) le plus proche,
 *  le long du périmètre au pas de la mer (`PAS_DE_LA_MER`), du point `pos` du bord (unités de `MapPlace.pos`), que le port
 *  posé à `port` joint par la mer (`joignableParLaMer`) ; `pos` sans un tel bord. MyEdO/game#7300 ; MyEdO/game#7026 */
function auBordEnMer(pos: { x: number; y: number }, mer: MerDuDecor, port: { x: number; y: number }): { x: number; y: number } {
  const u0 = abscisseAuBord(auCadre(pos));
  const versLInterieur = ({ x, y }: { x: number; y: number }) => ({
    x: Math.min(Math.max(x, ECART_DU_BORD), CADRE.w - ECART_DU_BORD), y: Math.min(Math.max(y, ECART_DU_BORD), CADRE.h - ECART_DU_BORD),
  });
  for (let k = 0; k * PAS_DE_LA_MER <= PERIMETRE / 2; k++) {
    const q = [u0 + k * PAS_DE_LA_MER, u0 - k * PAS_DE_LA_MER].map(pointAuBord).find((b) => mer.dans(versLInterieur(b)) && joignableParLaMer(mer, auCadre(port), b));
    if (q) return k === 0 ? pos : enPosition(q);
  }
  return pos;
}

/** Les points `points` du bord du plan (unités de `MapPlace.pos`) écartés le long du bord, dans leur ordre autour de
 *  lui, pour que leurs symboles (`LARGEUR_DU_SYMBOLE`, mesurés au cadre, `CADRE`) ne se coupent pas : des voisins dont
 *  les symboles se coupent forment un groupe, posé pas à pas, chaque point à une largeur de symbole du précédent (passé
 *  un coin, sur l'autre côté, à une largeur du coin), centré le long du bord sur l'abscisse moyenne de ses points ; un
 *  groupe qui en coupe un voisin s'y joint. Le bord se parcourt depuis le plus grand écart entre deux points. Un point
 *  seul ne bouge pas. PUR. */
function ecarterAuBord(points: readonly { x: number; y: number }[]): { x: number; y: number }[] {
  const { w: W, h: H } = CADRE;
  const P = PERIMETRE;
  const l = LARGEUR_DU_SYMBOLE * W;
  const coins = [0, W, W + H, 2 * W + H];
  const pas = (u: number) => {
    const periode = Math.floor(u / P) * P;
    const coin = periode + [...coins, P].find((c) => periode + c > u)!;
    return coin - u >= l ? u + l : coin + l;
  };
  const poser = (u0: number, k: number) => {
    const us = [u0];
    while (us.length < k) us.push(pas(us[us.length - 1]));
    return us;
  };
  const centre = (us: readonly number[]) => {
    if (us.length === 1) return [...us];
    const m = us.reduce((a, b) => a + b, 0) / us.length;
    let [bas, haut] = [m - 2 * l * us.length, m];
    for (let i = 0; i < 60; i++) {
      const mi = (bas + haut) / 2;
      const posees = poser(mi, us.length);
      if ((posees[0] + posees[posees.length - 1]) / 2 < m) bas = mi;
      else haut = mi;
    }
    return poser(haut, us.length);
  };
  const coupent = (a: number, b: number) => {
    const [p, q] = [pointAuBord(a), pointAuBord(b)];
    return b <= a || chebyshev(p, q) < l;
  };
  const ordre = points.map((p, i) => ({ i, u: abscisseAuBord(auCadre(p)) })).sort((a, b) => a.u - b.u);
  const ecarts = ordre.map(({ u }, j) => u - (j === 0 ? ordre[ordre.length - 1].u - P : ordre[j - 1].u));
  const depart = ecarts.indexOf(Math.max(...ecarts));
  const tour = [...ordre.slice(depart), ...ordre.slice(0, depart).map((o) => ({ ...o, u: o.u + P }))];
  const groupes: { membres: typeof tour; poses: number[] }[] = [];
  for (const o of tour) {
    groupes.push({ membres: [o], poses: [o.u] });
    while (groupes.length > 1) {
      const [a, b] = groupes.slice(-2);
      if (!coupent(a.poses[a.poses.length - 1], b.poses[0])) break;
      const membres = [...a.membres, ...b.membres];
      groupes.splice(-2, 2, { membres, poses: centre(membres.map((m) => m.u)) });
    }
  }
  const ecartes = [...points];
  for (const { membres, poses } of groupes) {
    membres.forEach(({ i }, j) => {
      if (poses[j] === membres[j].u) return;
      ecartes[i] = enPosition(pointAuBord(poses[j]));
    });
  }
  return ecartes;
}

/** La clé de la sortie vers le lieu `lieu` d'une route qui sort du cadre : l'id du lieu ; d'une route de mer (`mer`),
 *  suivi de `/mer`, pour qu'une piste et une route de mer vers le même lieu sortent chacune à son point. MyEdO/game#7300 */
const idDeSortie = (lieu: string, mer: boolean) => (mer ? `${lieu}/mer` : lieu);

/** La carte `map` projetée au cadre `cadre` (`null` : la carte du monde ; sinon l'id d'une ville, `Region.plan`), sur les
 *  lieux et les routes `montres`, lue par la partie (`planDepuis`) et par l'éditeur. Chaque lieu montré s'y montre par
 *  son nœud du cadre (`noeudsDuCadre`) : lui-même au cadre de sa ville, sinon le symbole de celle-ci (`LieuDuPlan.ville`),
 *  à son `plan.pos`, d'où partent ses routes ; une route dont les deux bouts tombent sur le même symbole ne se montre
 *  pas. Au cadre d'une ville, une route qui en sort se trace jusqu'au bord du plan, vers son autre bout, posé là en
 *  sortie sous son nom (`LieuDuPlan.sortie`) : le bord que croise, depuis le centre du plan, la direction de la ville vers ce bout au premier cadre qui les
 *  sépare, à deux points distincts ; sans un tel cadre, elle ne se montre pas ; des sorties dont les symboles se
 *  coupent s'écartent le long du bord, leur direction gardée (`ecarterAuBord`) ; une route de mer sort au bord en mer le
 *  plus proche (`auBordEnMer`), à sa propre sortie (`idDeSortie`), sous l'id de son lieu quand aucune piste n'y sort
 *  (`idAuPlan`). Rend chaque nœud (`noeuds`), le lieu à la Taille que
 *  lui donne `taille`, aucun « ici » ; chaque route, d'un nœud à l'autre, et son tracé (`trace`, en unités de
 *  `MapPlace.pos`, bouts compris, `pointsDuTrace`) ; le nœud qui montre un lieu de la carte (`auPlan`), le sien ou lui-même posé au bord, par la route `route`
 *  quand elle est dite, sinon à la sortie de sa piste avant celle de sa route de mer, `undefined` hors du plan ; la carte du cadre (`carte`) : son
 *  décor (`WorldMap.decor`, `Region.plan.decor`), les régions dont le cadre est ce plan et ses nœuds, symboles de ville
 *  compris ; ce décor composé au catalogue `cat` (`decorDuPlan`), chaque chef-lieu à la faction que lui donne
 *  `factionDuLieu`, absente : celle de son tenant d'auteur ; la ville montrée et sa sortie (`PlanMisEnPage.ville`).
 *  MyEdO/game#4277 PUR. */
export function planDuCadre(map: WorldMap, cadre: IdDeRegion | null, montres: Pick<WorldMap, 'places' | 'routes'>, taille: (p: MapPlace) => number | undefined, cat: Catalogue,
  factionDuLieu: FactionDuLieu = (lieu) => map.places.find((p) => p.id === lieu)?.tenant?.faction.id) {
  const ville = cadre === null ? undefined : garanti(map.regions?.find((r) => r.id === cadre), cadre, 'ville du cadre');
  const duCadre = noeudsDuCadre(map, cadre);
  const noeuds = new Map<string, MapPlace | Region>();
  for (const p of montres.places) {
    const n = duCadre.get(p.id);
    if (n) noeuds.set(n.id, n.porteur);
  }
  /** Le nœud du plan qui montre le lieu `id` de la carte : le sien ou le symbole de sa ville, `undefined` hors du plan. */
  const auxNoeuds = (id: string) => {
    const n = duCadre.get(id);
    return n && noeuds.has(n.id) ? n.id : undefined;
  };
  /** Le point du bord du plan de la ville où sort une route vers `p`, hors d'elle, et la direction unitaire où elle sort,
   *  au premier cadre où leurs nœuds se séparent, à deux points distincts ; `undefined` sans un tel cadre. */
  const auBord = (v: Region, p: MapPlace) => {
    for (const f of [...villesParentesDe(map.regions ?? [], v).map((r) => r.id), null]) {
      const auCadreF = noeudsDuCadre(map, f);
      const [a, b] = [auCadreF.get(v.id), auCadreF.get(p.id)];
      if (!a || !b || (a.pos.x === b.pos.x && a.pos.y === b.pos.y)) continue;
      const d = { x: b.pos.x - a.pos.x, y: b.pos.y - a.pos.y };
      const t = Math.min(...[d.x, d.y].map((c) => (c === 0 ? Infinity : CENTRE_DU_PLAN / Math.abs(c))));
      const n = Math.hypot(d.x, d.y);
      return { pos: { x: CENTRE_DU_PLAN + d.x * t, y: CENTRE_DU_PLAN + d.y * t }, sortie: { dx: d.x / n, dy: d.y / n } };
    }
    return undefined;
  };
  const decor = ville ? ville.plan?.decor : map.decor;
  const mer = decor && merDuDecor(decor);
  const dehors = new Map<string, { id: string; p: MapPlace; sortie: NonNullable<LieuDuPlan['sortie']> }>();
  const routes = montres.routes.flatMap((r) => {
    const [a, b] = [r.a.id, r.b.id].map((id) => montres.places.find((x) => x.id === id));
    if (!a || !b) return [];
    /** Le bout `p` hors de la ville du cadre, l'autre bout `ici` dans son plan : posé au bord, vers lui, sous l'id de sa
     *  sortie (`idDeSortie`) ; d'une route de mer, au bord en mer le plus proche (`auBordEnMer`). */
    const auBordDe = (p: MapPlace, ici: MapPlace) => {
      const n = auxNoeuds(ici.id) && duCadre.get(ici.id);
      if (!n || !ville || duCadre.has(p.id)) return undefined;
      const bord = auBord(ville, p);
      const id = idDeSortie(p.id, routeEnMer(r, cat));
      if (bord) dehors.set(id, { id, p: { ...p, pos: routeEnMer(r, cat) && mer ? auBordEnMer(bord.pos, mer, n.pos) : bord.pos }, sortie: { ...bord.sortie, lieu: p.id } });
      return bord && id;
    };
    const [na, nb] = [auxNoeuds(a.id), auxNoeuds(b.id)];
    const [de, vers] = [na ?? auBordDe(a, b), nb ?? auBordDe(b, a)];
    if (!de || !vers || de === vers) return [];
    return [{ r, de, vers }];
  });
  /** L'id sur le plan du nœud de clé `cle` : une sortie de mer prend l'id de son lieu quand aucune piste n'y sort ;
   *  tout autre nœud garde sa clé. */
  const idAuPlan = (cle: string) => {
    const lieu = dehors.get(cle)?.p.id;
    return lieu === undefined || dehors.has(lieu) ? cle : lieu;
  };
  const lieuEnNoeud = (p: MapPlace) => {
    const t = taille(p);
    return { id: p.id, pos: p.pos, taille: t, l: lieuDuPlan(p, false, t), porteur: p };
  };
  /** Le bout `p` posé au bord, en sortie vers `sortie` : le lieu `p` (`lieuDuPlan`) sans son symbole, son cartouche ni
   *  son emblème. */
  const sortieEnNoeud = ({ id, p, sortie }: Parameters<typeof dehors.set>[1]) => {
    const t = taille(p);
    const { symbole: _symbole, bandeau: _bandeau, embleme: _embleme, ...l } = lieuDuPlan(p, false, t);
    return { id, pos: p.pos, taille: t, l: { ...l, id, sortie }, porteur: p };
  };
  /** Le symbole de la région à plan `v` : le motif de son plan, sinon celui d'une Taille de ville (`MOTIF_DE_LA_TAILLE`), le
   *  cartouche de son nom au rang de ce motif (`RANG_DU_MOTIF`). */
  const villeEnNoeud = (v: Region) => {
    const { pos, motif = MOTIF_DE_LA_TAILLE[3] } = garanti(v.plan, v.id, 'plan de la ville');
    const bandeau = RANG_DU_MOTIF[motif];
    const l: LieuDuPlan = { id: v.id, nom: v.label, x: pos.x / UNITES_DU_PLAN_DE_CARTE, y: pos.y / UNITES_DU_PLAN_DE_CARTE, ici: false, symbole: symboleDuMotif(motif, hash32(v.id)), ...(bandeau && { bandeau }), ville: { verbe: 'changerDeCadre', args: [v.id] } };
    return { id: v.id, pos, taille: undefined, l, porteur: v };
  };
  const carte = {
    ...(decor && { decor }),
    regions: (map.regions ?? []).filter((r) => villeDe(map.regions ?? [], r)?.id === ville?.id),
    places: [...new Set(duCadre.values())],
  };
  const montree: PlanMisEnPage['ville'] = ville ? { id: ville.id, nom: ville.label, sortie: { verbe: 'changerDeCadre', args: [cadreDe(map, { ville: ville.id })] } } : null;
  const sorties = [...dehors.values()];
  const auxBords = ecarterAuBord(sorties.map(({ p }) => p.pos));
  const lesNoeuds = [...[...noeuds.values()].map((n) => ('pos' in n ? lieuEnNoeud(n) : villeEnNoeud(n))), ...sorties.map((x, i) => sortieEnNoeud({ ...x, id: idAuPlan(x.id), p: { ...x.p, pos: auxBords[i] } }))];
  const pos = new Map(lesNoeuds.map((n) => [n.id, n.pos]));
  /** Le tracé de la route `r` du nœud `de` au nœud `vers`, en unités de `MapPlace.pos`, bouts compris (`pointsDuTrace`). */
  const traceDe = (r: MapRoute, de: string, vers: string) => {
    const [a, b] = [garanti(pos.get(de), r.id, 'bout de route'), garanti(pos.get(vers), r.id, 'bout de route')];
    return [a, ...pointsDuTrace(map, r, cadre, decor, [a, b], cat), b];
  };
  return {
    noeuds: lesNoeuds,
    routes: routes.map(({ r, de, vers }) => ({ route: r.id, de: idAuPlan(de), vers: idAuPlan(vers), trace: traceDe(r, idAuPlan(de), idAuPlan(vers)), ...(r.voie && { voie: procedureDeLaVoie(r.voie.id, cat) }) })),
    auPlan: (id: string, route?: IdDeRoute) =>
      auxNoeuds(id) ?? (route === undefined ? [id, idDeSortie(id, true)] : map.routes.filter((x) => x.id === route).map((x) => idDeSortie(id, routeEnMer(x, cat)))).filter((k) => dehors.has(k)).map(idAuPlan)[0],
    carte,
    decor: decorDuPlan(carte, cat, factionDuLieu),
    ville: montree,
  };
}

/** Le nom de l'établissement `sv` du lieu `lieu`, et ceux des détenus qu'il garde (`EtatDeJeu.detenus`). PUR.
 *  MyEdO/game#7420 */
const nomEtDetenus = (s: Pick<Jeu, 'detenus'>, lieu: IdDeLieu, sv: ResolvedPlaceService): string => {
  const noms = s.detenus.filter(estDetention).filter((d) => d.lieu.lieu === lieu && d.lieu.etablissement === sv.id).map((d) => d.heros.label).join(', ');
  return noms ? t('justice.detenus', { geole: sv.label, noms }) : sv.label;
};

/** La mise en page retenue par carte, rebâtie dès que change ce qu'elle pose (`planDepuis`). #5041 */
const miseDuPlan = memoParIdentiteEtDeps<WorldMap, ReturnType<typeof placerLesEtiquettes> & { corps: number }>();

/** Le plan de la carte `map` au cadre `cadre` (`planDuCadre`), sur ses lieux visibles (`visiblePlaces`) et ses routes
 *  tracées, vu du lieu `ici` (`null` : de nulle part, en route ou hors de la carte), mis en page sur ce qu'il montre.
 *  Chaque lieu visible aux proportions du cadre, ou les seuls lieux `montres` et les routes qui les relient, sans le
 *  décor, aucun autre lieu ni zoom (`SANS_ZOOM`), à leurs propres proportions ;
 *  le tenant de chaque lieu (`tenueDuLieu`), les établissements de chaque lieu (`placeServices`) et leurs détenus
 *  (`nomEtDetenus`), chaque nom posé (`placerLesEtiquettes`) et l'emprise. Le corps d'une
 *  ligne est celui qui, l'emprise montrée dans la boîte `ecran`, y vaut `ecran.corps` pixels au moins : chaque essai
 *  reprend la mise en page au corps qui tient sur l'emprise du précédent, grossi de `SURPLUS_DU_CORPS`, jusqu'à ce
 *  qu'il tienne ou au dernier des `ESSAIS_DU_CORPS`. Une route hors-piste (`MapRoute.horsPiste`) n'y
 *  est pas tracée, son trajet reste offert ; une route tracée arrête les noms (`placerLesEtiquettes`). MyEdO/game#5702,
 *  MyEdO/game#4277 PUR. */
export function planDepuis(s: Jeu & Partial<CatalogueDeLaPartie>, map: WorldMap, ici: MapPlace | null, ecran: EcranDuPlan, cadre: IdDeRegion | null, montres?: readonly IdDeLieu[]): PlanMisEnPage {
  const ctx = condCtx(() => s);
  const cat = catalogueDu(s);
  const visibles = visiblePlaces(map, ctx);
  const projete = planDuCadre(map, cadre, {
    places: montres ? visibles.filter((p) => montres.includes(p.id)) : visibles,
    routes: map.routes.filter((r) => !r.horsPiste),
  }, (p) => tailleDuLieu(p, ctx), cat, (lieu) => factionQuiTient(s, lieu));
  const { auPlan, decor } = projete;
  const routes = projete.routes.filter(aSonTrait);
  const iciAuPlan = ici ? auPlan(ici.id) : undefined;
  const lieux = projete.noeuds.map(({ porteur, ...n }): NoeudDuPlan => ({
    ...n,
    l: { ...n.l, ici: n.id === iciAuPlan },
    ...('pos' in porteur
      ? { tenant: tenueDuLieu(s, porteur.id).tenant, ...sesEtablissements(s, porteur, cat) }
      : { tenant: null, etablissements: [], icone: null }),
  }));
  const boites = montres ? [] : boitesDuDecor(projete.carte, decor);
  const niveaux = montres ? SANS_ZOOM : NIVEAUX_DE_ZOOM;
  const traits = routes.flatMap((r) => tronconsDe(r.trace.map(auCadre)));
  const groupe = lieuDuGroupe(s);
  const groupeAuPlan = groupe && auPlan(groupe.id);
  const bouts = new Set(groupe ? routesCliquables(map, groupe.id, ctx).filter((e) => e.ouverte).flatMap((e) => {
    const n = auPlan(otherEnd(e.route, groupe.id), e.route.id);
    return n ? [n] : [];
  }) : []);
  const ouvertes = new Set(ici ? routesCliquables(map, ici.id, ctx).filter((e) => e.ouverte).map((e) => e.route.id) : []);
  const { places, emprise, corps } = miseDuPlan(map, [JSON.stringify([lieux, groupeAuPlan, [...bouts], boites, traits, niveaux, ecran])], () => {
    const auCorps = (c: number) => ({ corps: c, ...placerLesEtiquettes(lieux, groupeAuPlan, bouts, boites, traits, !montres, niveaux, c) });
    let mise = auCorps(0);
    for (let essai = 0; essai < ESSAIS_DU_CORPS; essai++) {
      const tenu = ecran.corps / (CADRE.w * pixelsDUneUnite(ecran, mise.emprise));
      if (tenu <= mise.corps) break;
      mise = auCorps(tenu * SURPLUS_DU_CORPS);
    }
    return mise;
  });
  return {
    lieux: lieux.map(({ l, tenant, etablissements, icone }, i) => ({ ...l, ...places[i], tenant, etablissements, icone })),
    compagnies: compagniesDuPlan(s, projete),
    routes: routes.map((r) => ({ ...r, trace: r.trace.map((q) => ({ x: q.x / UNITES_DU_PLAN_DE_CARTE, y: q.y / UNITES_DU_PLAN_DE_CARTE })), depuisIci: ouvertes.has(r.route) })),
    symbole: LARGEUR_DU_SYMBOLE,
    decor,
    ville: projete.ville,
    cadre: { w: CADRE.w, h: CADRE.h }, niveaux, corps, interligne: INTERLIGNE, halo: HALO, emprise, ecran,
    echelleSansNom: ECHELLE_DU_LIEU_SANS_NOM,
  };
}

/** La tenue du lieu `lieu`, lue par `tenantDe` et `factionsPresentes` et le catalogue de la partie (`catalogueDu`). PUR.
 *  #5473 */
export function tenueDuLieu(s: Pick<Jeu, 'worldMap' | 'tenants' | 'compagnies'> & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu): TenueEnVue {
  return tenueDuNoeud(s, { lieu });
}

/** La faction qui tient le lieu `lieu` en jeu (`tenantDe`) : son tenant, ou celle de la compagnie qui le tient ;
 *  `undefined` : aucune. PUR. MyEdO/game#7563 */
export function factionQuiTient(s: Pick<Jeu, 'worldMap' | 'tenants' | 'compagnies'>, lieu: IdDeLieu): Id<'faction'> | undefined {
  const tenant = tenantDe(s, { lieu });
  if (tenant && 'faction' in tenant) return tenant.faction.id;
  return tenant && 'compagnie' in tenant ? compagnieParId(s, tenant.compagnie.id)?.faction : undefined;
}

/** Le détenteur et les présences, sur le lieu ou directement sur son établissement. */
export function tenueDuNoeud(s: Parameters<typeof tenueDuLieu>[0], ref: RefDeLieu): TenueEnVue {
  const nomDeLaFaction = (id: Id<'faction'>): string | null => entreeDe('factions', id, catalogueDu(s))?.label ?? null;
  const tenant = tenantDe(s, ref);
  const enVue = (): TenantEnVue | null => {
    if (!tenant) return null;
    if ('faction' in tenant) {
      const couleur = entreeDe('factions', tenant.faction.id, catalogueDu(s))?.couleur;
      return { genre: 'faction', id: tenant.faction.id, nom: nomDeLaFaction(tenant.faction.id), ...(couleur && { couleur }) };
    }
    if ('compagnie' in tenant) return { genre: 'compagnie', id: tenant.compagnie.id, nom: compagnieParId(s, tenant.compagnie.id)?.label ?? null };
    if ('pnj' in tenant) return { genre: 'pnj', id: tenant.pnj.id, nom: null };
    return { genre: 'heros', id: tenant.heros.id, nom: null };
  };
  return { tenant: enVue(), presentes: factionsPresentes(s, ref).map((id) => ({ id, nom: nomDeLaFaction(id) })) };
}

/** Le cadre que montre la carte `carte` de la partie `s` (`Jeu.cadreDeLaCarte`), celui où se tient le groupe
 *  (`cadreDuGroupe`) quand il n'en a pas changé depuis. PUR. MyEdO/game#4277 */
function cadreMontre(s: Jeu, carte: WorldMap): IdDeRegion | null {
  const duGroupe = cadreDuGroupe(s, carte);
  return s.cadreDeLaCarte?.duGroupe === duGroupe ? s.cadreDeLaCarte.cadre : duGroupe;
}

/** Le plan mis en page de la carte de la partie (`planDepuis`) au cadre qu'elle montre (`cadreMontre`), vu du lieu du
 *  groupe ; `null` : la partie n'a pas de carte. PUR. MyEdO/game#4277 */
export function mondeEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): PlanMisEnPage | null {
  if (!s.worldMap) return null;
  return planDepuis(s, s.worldMap, lieuDuGroupe(s) ?? null, ECRAN_DE_LA_CARTE_DU_MONDE, cadreMontre(s, s.worldMap));
}

/** Un endroit de la carte : un lieu, ou la route entre deux lieux. */
export type EndroitDeLaCarte = { lieu: string } | { entre: readonly [string, string]; route: string };

/** Où l'endroit `ou` se montre au plan `plan` de la carte de `s` (`mondeEnVue`) : chaque lieu par son nœud du cadre
 *  (`noeudsDuCadre`), une route par les deux bouts de son trait (`PlanMisEnPage.routes`), une route entre deux lieux du même
 *  symbole à ce symbole ; `null` : hors du plan. PUR. */
export function endroitAuPlan(s: Jeu, plan: Pick<PlanMisEnPage, 'lieux' | 'routes'>, ou: EndroitDeLaCarte): EndroitDeLaCarte | null {
  if (!s.worldMap) return null;
  const noeuds = noeudsDuCadre(s.worldMap, cadreMontre(s, s.worldMap));
  const auPlan = (id: string) => {
    const noeud = noeuds.get(id)?.id ?? id;
    return plan.lieux.some((l) => l.id === noeud) ? noeud : null;
  };
  if ('lieu' in ou) {
    const lieu = auPlan(ou.lieu);
    return lieu === null ? null : { lieu };
  }
  const trait = plan.routes.find((r) => r.route === ou.route);
  if (trait) return { entre: [trait.de, trait.vers], route: ou.route };
  const [a, b] = ou.entre.map(auPlan);
  if (a === null || b === null) return null;
  return a === b ? { lieu: a } : { entre: [a, b], route: ou.route };
}

/** La carte du monde qui tient la main (`fenetreDuJeu`), son plan (`mondeEnVue`), et les trajets qui partent du lieu
 *  du groupe quand il se tient à l'un d'eux ; `null` : elle ne tient pas la main, ou la partie n'a pas de carte. PUR. */
export function carteEnVue(s: Jeu & Partial<CatalogueDeLaPartie>): CarteEnVue | null {
  if (fenetreDuJeu(s)?.cle !== 'carteDuMonde' || !s.worldMap) return null;
  const ici = lieuDuGroupe(s);
  return { nom: s.worldMap.label, plan: mondeEnVue(s)!, trajets: ici ? trajetsDepuis(s, s.worldMap, ici) : [], reprendre: s.travelPlan?.interrupted ? { verbe: 'reprendreLeVoyage', args: [] } : null };
}

/** Un texte montré d'un lieu : ce qu'il couvre du plan (`boites`) et, en cartouche, son ruban et la boîte de son nom à la
 *  largeur que le plan lui donne. */
interface TexteDuPlan { id: string; boites: Boite[]; cartouche: { ruban: Boite; nom: Boite } | null }

/** Chaque symbole avec ses armes (`boiteDeLaMarque`) et chaque texte montré du plan `p` à son niveau d'indice `n`, en unités de son cadre (`montres` : le
 *  lieu s'y montre-t-il, son symbole avec son nom, `montreAuNiveau`) : tailles et décalages divisés par le zoom du
 *  niveau, chaque texte à l'échelle `k` autour de son pivot (`NomPose.pivot`, celle que l'hôte donne aux noms, 1 au corps du plan), et le
 *  trait de chaque tronçon du tracé de chaque route (`tronconsDe`), le même à tout niveau. Un nom
 *  se mesure à la largeur que le plan lui donne (`largeur`) ; sans cartouche, son halo compris ; en cartouche, dans son
 *  ruban (`ruban`). Chaque texte est ancré comme l'hôte l'ancre. PUR. */
export function boitesAuNiveau(p: PlanMisEnPage, n: number, k: number) {
  const { w, h } = p.cadre;
  const z = p.niveaux[n];
  const cote = (p.symbole * w) / z;
  const symboles = p.lieux.map((l): Boite => {
    const b = boiteDeLaMarque(cote, { embleme: !!l.embleme, tenant: !!tenantDeLaMarque(l) });
    return { ...b, x: l.x * w + b.x, y: l.y * h + b.y };
  });
  const textes = p.lieux.flatMap((l): TexteDuPlan[] => {
    const e = l.etiquette;
    if (!e || !montreAuNiveau(l, n)) return [];
    const corpsDuNom = (e.corps * w) / z;
    const x = l.x * w + (e.dx * w) / z;
    const y = l.y * h + (e.dy * h) / z;
    const o = { x: l.x * w + (e.pivot.dx * w) / z, y: l.y * h + (e.pivot.dy * h) / z };
    const autour = (b: Boite): Boite => ({ x: o.x + (b.x - o.x) * k, y: o.y + (b.y - o.y) * k, l: b.l * k, h: b.h * k });
    const gauche = (larg: number) => ({ debut: x, milieu: x - larg / 2, fin: x - larg })[e.ancre];
    const largeur = (e.largeur * w) / z;
    if (!('cartouche' in e)) {
      const halo = (p.halo * corpsDuNom) / 2;
      return [{ id: l.id, boites: [autour({ x: gauche(largeur) - halo, y: y - halo, l: largeur + 2 * halo, h: corpsDuNom * p.interligne + 2 * halo })], cartouche: null }];
    }
    const c = e.cartouche;
    const ruban: Boite = { x: l.x * w + (c.dx * w) / z, y: l.y * h + (c.dy * h) / z, l: (c.largeur * w) / z, h: (c.hauteur * h) / z };
    const nom: Boite = { x: gauche(largeur), y, l: largeur, h: corpsDuNom * p.interligne };
    return [{ id: l.id, boites: [autour(ruban)], cartouche: { ruban: autour(ruban), nom: autour(nom) } }];
  });
  const traits = p.routes.map((r) => tronconsDe(r.trace.map((q) => ({ x: q.x * w, y: q.y * h }))));
  return { symboles, textes, traits, montres: p.lieux.map((l) => montreAuNiveau(l, n)) };
}
