/**
 * LE LOGEMENT DE LA RÉSERVE (MyEdO/game#5302, MyEdO/game#5474) : un membre de la réserve se tient à l'établissement de la
 * carte de l'état où le projet le loge (`Logement`). Le temps qui passe lui joue l'entretien, le repas, la veille et la
 * nuit de cet établissement, dont il paie la note de sa bourse (`runDailyUpkeep`, MyEdO/game#5906) : son repos se lit dans
 * la `worldMap` de l'état, ses veilleurs dans la scène de l'établissement (`PlaceService.scene`). Logé à un lieu habité
 * sans établissement, il y a le gîte et le couvert au train de vie (`nuitDuLogement`, LDB 58 l.36, MyEdO/game#6083).
 */
import type { Combatant } from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Get, Set } from './flowTypes';
import type { Compagnie, Jeu } from './etat';
import type { Logement, MembreDeLaReserve, SejourDeLaReserve } from './etatDesCompagnies';
import type { PendingRest, RestFood, RestLodging } from './chambresDuRepos';
import type { IdDeCompagnie, IdDeMembre } from './designations';
import type { IdDEtablissement } from '../lib/idDeLieu';
import { betesALEntretien, betesEntretenues, type BeteEntretenue } from './monde/combatants';
import {
  estHabite,
  lieuDuGroupe,
  placeById,
  placeServices,
  refusDuNoeud,
  type MapPlace,
  type PlaceService,
  type ResolvedPlaceService,
  type ServiceDHebergement,
  estHebergement,
} from './worldMap';
import { niveauxEffectifs, type EtatDesEntreprises } from './entreprises';
import { refusDuService } from './lieuFlow';
import { couchageDuRepos, partsDuRepos } from './chambresDuRepos';
import { couchagesDeLaNuit, pitancesDuLieu, toitDuCouchage } from './restFlow';
import {
  compagnieDeLaPlace,
  compagnieParId,
  effectifDeLaCompagnie,
  estUnePlaceDeLaCompagnie,
  logesQuiRestent,
  placeDuHeros,
  reserveDuHeros,
  type EtatDesCompagniesEtPlaces,
  compagnieAuMonde,
  possessionLaOuEstLeGroupe,
  reserveSoumiseALEntretien,
} from './compagnies';
import { lieuAffame } from './etatsDesLieux';
import { estPose } from './etatsPosesDesLieux';
import { tenantDe } from '../engine/factions';
import { tenuParUnHostile } from './tourDeCampagne/presence';
import { refuserGeste } from './refusVisible';
import { refusDuMontant } from './bourseFlow';
import { fromBrass, toBrass, type Money } from '../engine/money';
import { coutDUnJour } from '../engine/trainDeVie';
import { garanti } from '../lib/garanti';
import { aubeApresNuits, dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { catalogueDu } from '../engine/catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

/** L'établissement que désigne le logement `ref` sur la carte de `s`, résolu sans la scène de son lieu, au niveau
 *  dont il a les avantages (`placeServices`, `niveauxEffectifs`) ; `undefined` : un lieu sans établissement, ou un nœud
 *  que la carte ne porte pas. ADE3 09 l.11, l.115 */
function etablissementDuLogement(ref: RefDeLieu, s: EtatDesEntreprises): ResolvedPlaceService | undefined {
  const lieu = ref.etablissement === undefined || !s.worldMap ? undefined : placeById(s.worldMap, ref.lieu);
  return lieu && placeServices(lieu, undefined, catalogueDu(s), { niveauxEffectifs: niveauxEffectifs(s) }).find((sv) => sv.id === ref.etablissement);
}

/** L'id de la scène de l'établissement du logement `ref` (`PlaceService.scene`), où se tiennent ses veilleurs. */
export const sceneDuLogement = (ref: RefDeLieu, s: EtatDesEntreprises): string | undefined =>
  etablissementDuLogement(ref, s)?.scene?.id;

/** Ce qu'un logement sert à un membre : la nuit qu'il offre, le couchage sous toit et la pitance que le membre y prend. */
export interface ServiceDuLieu {
  /** `auTrainDeVie` : la nuit se paie au prix d'un jour du Statut tenu (`coutDUnJour`), à la pitance, LDB 58 l.36 ;
   *  `offerte` : elle ne se paie pas, aux hommes de qui tient l'établissement (`nourritLesSiens`). */
  nuit: Pick<PendingRest, 'places' | 'couchages' | 'quality'> & { auTrainDeVie?: true; offerte?: true };
  /** Le couchage sous toit le moins cher ; `null` : le logement n'offre aucun toit, le membre n'y dort pas. */
  couchage: RestLodging | null;
  /** Le repas des couchages, sinon la table du logis ; `null` : le membre mange son sac. */
  pitance: Extract<RestFood, 'repas' | 'maison'> | null;
}

/** Ce que le membre vivant `h` paie pour la prise `prise` de la nuit `nuit` : rien, `offerte` ; un jour de son Statut tenu à la pitance
 *  d'une nuit au train de vie (`coutDUnJour`), sinon sa part du repos (`partsDuRepos`). LDB 66 l.12-16, l.28 ;
 *  LDB 58 l.36 ; MyEdO/game#6083 */
export function noteDuService(h: Combatant, nuit: ServiceDuLieu['nuit'], prise: PendingRest['perHero'][string], cat: Catalogue): Money {
  if (nuit.offerte) return fromBrass(0);
  if (nuit.auTrainDeVie) return fromBrass(prise.food === 'rien' ? 0 : coutDUnJour(h, cat));
  return garanti(partsDuRepos({ ...nuit, perHero: { [h.id]: prise }, jours: 1 }, [h], cat)[h.id], h.id, 'note d’un membre vivant');
}

/** Ce qu'un logement lit de l'état pour servir un membre : sa carte, ses Entreprises, et qui tient l'établissement. */
type EtatDuLogement = EtatDesEntreprises & EtatDesCompagniesEtPlaces & Pick<Jeu, 'tenants' | 'etatsPosesDesLieux' | 'gameTime'>;

/** Ce que le logement `ref` de la carte de `s` sert au membre `h` : sa nuit (`nuitDuLogement`), son couchage sous toit
 *  le moins cher (`noteDuService`) et la première pitance (`pitancesDuLieu`). LDB 66 l.12-16 */
export function serviceDuLieu(h: Combatant, ref: RefDeLieu, s: EtatDuLogement): ServiceDuLieu {
  const cat = catalogueDu(s);
  const place = placeDuHeros(s, h.id);
  const nuit = nuitDuLogement(place && compagnieDeLaPlace(s, place), ref, s);
  const prix = (lodging: RestLodging) => toBrass(noteDuService(h, nuit, { lodging, food: 'rien' }, cat));
  const couchage = couchagesSousToit(nuit).reduce<RestLodging | null>((moins, id) => (moins === null || prix(id) < prix(moins) ? id : moins), null);
  return { nuit, couchage, pitance: pitancesDuLieu(nuit)[0] ?? null };
}

/** La note d'un jour du membre vivant `h` au logement `ref` de la carte de `s`, en sous de cuivre : son couchage sous toit
 *  le moins cher et sa pitance (`serviceDuLieu`, `noteDuService`). LDB 66 l.12-16 */
export function noteDuJour(h: Combatant, ref: RefDeLieu, s: EtatDuLogement): number {
  const cat = catalogueDu(s);
  const { nuit, couchage, pitance } = serviceDuLieu(h, ref, s);
  return (couchage ? toBrass(noteDuService(h, nuit, { lodging: couchage, food: 'rien' }, cat)) : 0)
    + (pitance ? toBrass(noteDuService(h, nuit, { lodging: 'dehors', food: pitance }, cat)) : 0);
}

/** Le membre `h` de `s` paie-t-il de sa seule bourse sa note `note` (`refusDuMontant`, la cotisation du héros) ? Verdict
 *  UNIQUE de la note d'un membre, lu par l'entretien (`runDailyUpkeep`) et par le sans-le-sou (`sansLeSou`). PUR.
 *  LDB 66 l.12-16 ; MyEdO/game#5906 ; MyEdO/game#7129 */
export const couvreSaNote = (s: EtatDesCompagniesEtPlaces, h: Combatant, note: Money): boolean => !refusDuMontant(s, note, { heros: h.id });

const NUIT_SANS_SERVICE: ServiceDuLieu['nuit'] = { places: {}, quality: 'normale', couchages: [] };

/** Le gîte et le couvert d'un lieu habité : le logis et sa table, au train de vie. LDB 58 l.36 ; MyEdO/game#6083 */
const NUIT_AU_TRAIN_DE_VIE: ServiceDuLieu['nuit'] = { places: { maison: true }, quality: 'normale', couchages: [], auTrainDeVie: true };

/** Le gîte et le couvert d'un établissement qui nourrit les siens (`nourritLesSiens`). MyEdO/game#7616 */
const NUIT_OFFERTE: ServiceDuLieu['nuit'] = { places: { maison: true }, quality: 'normale', couchages: [], offerte: true };

/** L'établissement `ref` de `s`, d'un type qui nourrit les siens (`nourritLesSiens`), est-il à la compagnie `c` : une de ses
 *  places (`estUnePlaceDeLaCompagnie`), ou sans tenant à un lieu qui en est une ? PUR. MyEdO/game#7616 */
const nourritLaCompagnie = (s: EtatDuLogement, c: Compagnie, ref: RefDeLieu, { kind }: Pick<PlaceService, 'kind'>): boolean =>
  !!entreeDe('lieuxServices', kind.id, catalogueDu(s))?.nourritLesSiens
  && (estUnePlaceDeLaCompagnie(s, c, ref) || (tenantDe(s, ref) === null && estUnePlaceDeLaCompagnie(s, c, { lieu: ref.lieu })));

/** La nuit que le logement `ref` de la carte de `s` sert à la compagnie `id` : offerte par l'établissement qui la
 *  nourrit (`nourritLaCompagnie`) ; sinon le repos de l'établissement (`etablissementDuLogement`), sans son
 *  repas quand les vivres du lieu sont gâtés (CRB 072 l.91) ; à un lieu habité sans établissement (`estHabite`), le gîte et le
 *  couvert ; sinon aucun service. */
function nuitDuLogement(id: IdDeCompagnie | undefined, ref: RefDeLieu, s: EtatDuLogement): ServiceDuLieu['nuit'] {
  if (ref.etablissement !== undefined) {
    const compagnie = id === undefined ? undefined : compagnieParId(s, id);
    const declare = s.worldMap && placeById(s.worldMap, ref.lieu)?.services?.find((svc) => svc.id === ref.etablissement);
    if (compagnie && declare && nourritLaCompagnie(s, compagnie, ref, declare)) return NUIT_OFFERTE;
    const nuit = etablissementDuLogement(ref, s)?.rest ?? NUIT_SANS_SERVICE;
    const repas = estPose(s, ref.lieu, 'vivres-gates') ? couchageDuRepos(nuit, 'repas') : undefined;
    return repas ? { ...nuit, couchages: nuit.couchages.filter((c) => c !== repas) } : nuit;
  }
  const lieu = s.worldMap && placeById(s.worldMap, ref.lieu);
  return lieu && estHabite(s.worldMap, lieu, catalogueDu(s)) ? NUIT_AU_TRAIN_DE_VIE : NUIT_SANS_SERVICE;
}

/** Les couchages sous toit de la nuit `nuit` : ceux dont le toit n'est pas le campement (`toitDuCouchage`). LDB 66 l.12-16, l.28 */
const couchagesSousToit = (nuit: ServiceDuLieu['nuit']): RestLodging[] => couchagesDeLaNuit({ ...nuit, perHero: {} }, [])
  .map((c) => c.id).filter((id) => toitDuCouchage(id) !== 'campement');

/** Le logement qui porte la borne `minute`. Un déplacement à la borne vient après son entretien. */
export function lieuALaBorne(membre: MembreDeLaReserve, minute: number): Logement | null {
  if (membre.lieu && membre.lieu.depuis < minute) return membre.lieu;
  return membre.sejoursPasses?.find((sejour) => sejour.depuis < minute && minute <= sejour.jusqua) ?? null;
}

/** Un membre de la réserve et le logement qui le tient, `null` sans logement. */
export interface PlaceDuMembre { heros: Combatant; lieu: Logement | null }
interface MembreLoge extends PlaceDuMembre { lieu: Logement }

/** Ceux de `membres` que tient depuis la minute `debut` un logement que `loge` retient. LDB 09 l.265 */
const logesDepuis = (membres: readonly PlaceDuMembre[], debut: number, loge: (noeud: RefDeLieu) => boolean): MembreLoge[] =>
  membres.filter((m): m is MembreLoge => m.lieu !== null && loge(m.lieu.noeud) && m.lieu.depuis <= debut);

/** Ceux de `membres` logés au nœud `ref` depuis la minute `debut`. LDB 09 l.265 */
export const membresAuLogement = (membres: readonly PlaceDuMembre[], debut: number, ref: RefDeLieu): MembreLoge[] =>
  logesDepuis(membres, debut, (noeud) => cleDuNoeud(noeud) === cleDuNoeud(ref));

/** Ceux de `membres` logés depuis la minute `debut` à un établissement dont la scène est `sceneId`. LDB 09 l.265 */
export const membresALaScene = (membres: readonly PlaceDuMembre[], debut: number, sceneId: string, s: EtatDesEntreprises): MembreLoge[] =>
  logesDepuis(membres, debut, (noeud) => sceneDuLogement(noeud, s) === sceneId);

/** Les ids des membres de la réserve des compagnies au monde (`compagnieAuMonde`). */
export const reserveAuMonde = (s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'tourDeCampagne' | 'travelPlan'>): ReadonlySet<string> =>
  new Set(s.compagnies.flatMap((c) => (compagnieAuMonde(s, c) ? c.reserve.map(({ heros }) => heros.id) : [])));

/** Les vivants de `membres` sans logement dont la compagnie est au monde (`auMonde`) : ils se tiennent où elle se tient.
 *  MyEdO/game#5585 */
export const membresNonLoges = (membres: readonly PlaceDuMembre[], auMonde: ReadonlySet<string>): Combatant[] =>
  membres.filter(({ heros, lieu }) => !lieu && !heros.dead && auMonde.has(heros.id)).map(({ heros }) => heros);

/** Une bête ou un serviteur entretenu et sa place à une minute : le logement qui la tient, sinon la compagnie avec laquelle elle est. */
export interface PlaceDeLaBete extends PlaceDuMembre, Pick<BeteEntretenue, 'possession'> {
  compagnie: IdDeCompagnie;
  /** Son lieu loge sous toit (`couchagesSousToit`), ou son maître dort à l'auberge avec le groupe : elle est soignée à
   *  l'écurie. LDB 66 l.14 */
  heberge: boolean;
  /** Son propriétaire est logé. */
  maitreLoge: boolean;
}

/** La place de chaque bête ou serviteur entretenu (`betesEntretenues`) à la borne `minute` (absente : maintenant), les logements lus sur
 *  `reserve` : avec un maître, le logement de celui-ci (`lieuALaBorne`), sinon sa compagnie, à l'écurie si ce maître est de ceux
 *  qui dorment `aLAuberge` ; déposée à un lieu, le logement de ce lieu (`logementDuLieu`), sinon la compagnie de son maître si
 *  elle y campe, sinon le lieu. AA 66 l.9 ; LDB 66 l.14 ; #7726 */
export function placesDesBetes(
  s: Jeu & CatalogueDeLaPartie, reserve: readonly MembreDeLaReserve[] = reserveSoumiseALEntretien(s), minute = Infinity,
  aLAuberge: readonly string[] = [],
): PlaceDeLaBete[] {
  const betes = betesEntretenues(s);
  if (!betes.length) return [];
  const membres = new Map(reserve.map((m) => [m.heros.id, m]));
  const logementDe = (id: string): Logement | null => {
    const membre = membres.get(id);
    return membre ? lieuALaBorne(membre, minute) : null;
  };
  const loge = (compagnie: IdDeCompagnie, noeud: RefDeLieu): boolean => couchagesSousToit(nuitDuLogement(compagnie, noeud, s)).length > 0;
  return betes.map(({ heros, possession, porteuse }) => {
    const auLieu = porteuse.location.kind === 'au-lieu' ? porteuse.location.ref.lieu : undefined;
    const maitre = auLieu === undefined ? porteuse.ownerId : possession.ownerId;
    const compagnie = compagnieDeLaPlace(s, garanti(placeDuHeros(s, maitre), maitre, 'place du maître'));
    const commun = { heros, possession, compagnie, maitreLoge: logementDe(possession.ownerId) !== null };
    if (auLieu === undefined) {
      const lieu = logementDe(maitre);
      return { ...commun, lieu, heberge: lieu ? loge(compagnie, lieu.noeud) : aLAuberge.includes(maitre) };
    }
    const place = s.worldMap ? placeById(s.worldMap, auLieu) : undefined;
    const noeud = place ? logementDuLieu(s, place, compagnie) : undefined;
    const heberge = !!noeud && loge(compagnie, noeud);
    const auCamp = !heberge && possessionLaOuEstLeGroupe(s, possession, compagnie);
    return { ...commun, heberge, lieu: auCamp ? null : { noeud: noeud ?? { lieu: auLieu }, depuis: -Infinity } };
  });
}

/** Les bêtes et serviteurs suivis hors du groupe (`betesALEntretien`), à leur place présente. */
function betesHorsDuGroupe(s: Jeu & CatalogueDeLaPartie): PlaceDeLaBete[] {
  const duGroupe = new Set(betesALEntretien(s).map((b) => b.id));
  return placesDesBetes(s).filter(({ heros }) => !duGroupe.has(heros.id));
}

/** L'id de la scène où le groupe engagé se tient depuis la minute `debut`, `undefined` hors d'elle. LDB 09 l.265 */
export const sceneDuGroupeDepuis = (s: Pick<Jeu, 'scene' | 'enSceneDepuis'>, debut: number): string | undefined =>
  (s.enSceneDepuis !== null && s.enSceneDepuis <= debut ? s.scene?.id : undefined);

/** Les membres de la réserve suivie, et les bêtes et serviteurs hors du groupe, logés à la scène où se tient le groupe engagé, à la minute
 *  courante. MyEdO/game#5315 ; #7726 */
export function membresALaSceneDuGroupe(s: Jeu & CatalogueDeLaPartie): MembreLoge[] {
  const scene = sceneDuGroupeDepuis(s, s.gameTime);
  return scene === undefined ? [] : membresALaScene([...reserveSoumiseALEntretien(s), ...betesHorsDuGroupe(s)], s.gameTime, scene, s);
}

/** Les membres de la réserve suivie, et les bêtes et serviteurs hors du groupe, qui partagent un lieu à la minute courante, par lieu : la
 *  scène de leur établissement, sinon leur nœud, et, non logés, la compagnie au monde qu'ils suivent. LDB 20 l.199-200 ;
 *  MyEdO/game#5315 ; #7726 */
export function membresAuMemeLieu(s: Jeu & CatalogueDeLaPartie): Combatant[][] {
  const reserve = reserveSoumiseALEntretien(s);
  const betes = betesHorsDuGroupe(s);
  const places = [...reserve, ...betes];
  const noeuds = new Map(places.flatMap(({ lieu }) => (lieu ? [[cleDuNoeud(lieu.noeud), lieu.noeud] as const] : [])));
  const parLieu = new Map<string, Combatant[]>();
  for (const [cle, noeud] of noeuds) {
    const lieu = sceneDuLogement(noeud, s) ?? cle;
    parLieu.set(lieu, [...(parLieu.get(lieu) ?? []), ...membresAuLogement(places, s.gameTime, noeud).map(({ heros }) => heros)]);
  }
  const nonLoges = new Set(membresNonLoges(reserve, reserveAuMonde(s)));
  return [...parLieu.values(), ...s.compagnies.map((c) => [
    ...c.reserve.map(({ heros }) => heros).filter((h) => nonLoges.has(h)),
    ...(compagnieAuMonde(s, c) ? betes.flatMap((b) => (!b.lieu && b.compagnie === c.id ? [b.heros] : [])) : []),
  ])];
}

/** Un séjour porte-t-il encore un minuit ou une aube à régler ? */
export function sejourEnAttente(
  sejour: SejourDeLaReserve, dernierJour: number, derniereAube: number, couchage: boolean, cat: Catalogue = catalogueDuProcessus(),
): boolean {
  const prochainMinuit = (Math.max(dernierJour, dayIndex(sejour.depuis)) + 1) * MINUTES_PER_DAY;
  if (prochainMinuit <= sejour.jusqua) return true;
  if (!couchage) return false;
  const prochaineAube = Math.max(aubeApresNuits(sejour.depuis, 1, cat), (derniereAube + 1) * MINUTES_PER_DAY + dawnMinute(cat));
  return prochaineAube <= sejour.jusqua;
}

/** Le membre `m` dont le séjour `lieu` se clôt à la minute `fin`, avant la borne dont il ne paie pas la note : il quitte
 *  l'établissement. LDB 66 l.12-16 */
export function sejourClos(m: MembreDeLaReserve, lieu: Logement, fin: number): MembreDeLaReserve {
  const clos = { noeud: lieu.noeud, depuis: lieu.depuis, jusqua: fin };
  if (m.lieu === lieu) return { ...m, lieu: null, sejoursPasses: [...(m.sejoursPasses ?? []), clos] };
  return { ...m, sejoursPasses: m.sejoursPasses?.map((sejour) => (sejour === lieu ? clos : sejour)) };
}

type PorteeDeLInstallation = 'groupe' | 'toutes';

export function refusDInstallerLeReserviste(
  s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe' | 'worldMap'> & CatalogueDeLaPartie, membreId: string,
  logement: RefDeLieu | undefined, portee: PorteeDeLInstallation,
): RaisonDuRefus | null {
  const reserve = reserveDuHeros(s, membreId);
  if (!reserve || (portee === 'groupe' && reserve.compagnie !== s.compagnieDuGroupe)) return { motif: 'horsDeLaReserve' };
  return logement === undefined ? null : refusDuNoeud(s, logement);
}

/** Loge le membre `membreId` de la réserve de la compagnie du groupe au nœud `logement` de la carte de l'état, depuis la
 *  minute de jeu courante (ou depuis son arrivée s'il s'y tient déjà, LDB 09 l.265), ou sans logement sans lui ; refusé
 *  par `refusDInstallerLeReserviste`. */
export function installerLeMembre(get: Get, set: Set, membreId: IdDeMembre, logement?: RefDeLieu): void {
  const refus = refusDInstallerLeReserviste(get(), membreId, logement, 'groupe');
  if (refus) refuserGeste(get, set, refus);
  else installerLeReserviste(get, set, [membreId], logement, 'groupe');
}

/** Loge au nœud `logement` (sans logement sans lui) chacun des membres `membreIds` que `refusDInstallerLeReserviste` ne
 *  refuse pas, en une écriture. LDB 09 l.265 ; LDB 66 l.12-16 ; MyEdO/game#5982 */
export function installerLeReserviste(get: Get, set: Set, membreIds: readonly string[], logement: RefDeLieu | undefined, portee: PorteeDeLInstallation): void {
  const s = get();
  const installes = new Set(membreIds.filter((id) => refusDInstallerLeReserviste(s, id, logement, portee) === null));
  if (installes.size === 0) return;
  const touchees = new Set([...installes].map((id) => reserveDuHeros(s, id)!.compagnie));
  const changerDeLieu = (m: MembreDeLaReserve): MembreDeLaReserve => {
    if (!installes.has(m.heros.id)) return m;
    if (logement && m.lieu && cleDuNoeud(m.lieu.noeud) === cleDuNoeud(logement)) return m;
    const lieu = logement ? { noeud: logement, depuis: s.gameTime } : null;
    if (!m.lieu) return { ...m, lieu };
    const sejour = { ...m.lieu, jusqua: s.gameTime };
    const couchage = !m.heros.dead && serviceDuLieu(m.heros, m.lieu.noeud, s).couchage !== null;
    return sejourEnAttente(sejour, s.lastUpkeepDay, s.derniereAubeDeLaReserve, couchage, s.catalogue)
      ? { ...m, lieu, sejoursPasses: [...(m.sejoursPasses ?? []), sejour] }
      : { ...m, lieu };
  };
  set({ compagnies: s.compagnies.map((c) => (touchees.has(c.id) ? { ...c, reserve: c.reserve.map(changerDeLieu) } : c)) });
}

/** Le logement de la compagnie `id` au lieu `lieu` : le premier établissement qui la nourrit
 *  (`nourritLaCompagnie`), sinon, hors d'un lieu que tient un hostile (`tenuParUnHostile`, MyEdO/game#6364), le premier établissement d'hébergement déclaré du lieu
 *  (`placeServices`, sans la scène du lieu) ouvert à elle (`refusDuService`), sinon, à un lieu habité (`estHabite`), le
 *  lieu lui-même, son gîte et son couvert (`nuitDuLogement`), hors de qui l'assiège (`Compagnie.assiege`) et d'un lieu affamé (`lieuAffame`) ; `undefined` : aucun. LDB 58 l.36 ; MyEdO/game#6083 */
export function logementDuLieu(s: Jeu & CatalogueDeLaPartie, lieu: MapPlace, id: IdDeCompagnie): RefDeLieu | undefined {
  const compagnie = garanti(compagnieParId(s, id), id, 'compagnie à loger');
  const desSiens = (lieu.services ?? []).find((svc) => nourritLaCompagnie(s, compagnie, { lieu: lieu.id, etablissement: svc.id }, svc));
  if (desSiens) return { lieu: lieu.id, etablissement: desSiens.id };
  if (tenuParUnHostile(s, compagnie.faction, lieu.id)) return undefined;
  const hebergement = placeServices(lieu, undefined, s.catalogue)
    .find((svc): svc is ServiceDHebergement & { id: IdDEtablissement } => estHebergement(svc) && refusDuService(s, svc, id) === null);
  if (hebergement) return { lieu: lieu.id, etablissement: hebergement.id };
  return estHabite(s.worldMap, lieu, s.catalogue) && compagnie.assiege === undefined && !lieuAffame(s, lieu.id) ? { lieu: lieu.id } : undefined;
}

/** Chaque membre logé de la compagnie `id` quitte son logement, sauf qui y reste (`logesQuiRestent`). MyEdO/game#5906 */
export function quitterLeLogement(get: Get, set: Set, id: IdDeCompagnie): void {
  const c = compagnieParId(get(), id);
  if (!c) return;
  const restent = logesQuiRestent(c);
  const partent = c.reserve.filter((m) => m.lieu && !restent.has(m.heros.id)).map((m) => m.heros.id);
  if (partent.length) installerLeReserviste(get, set, partent, undefined, 'toutes');
}

/** La compagnie pilotée `id` loge chacun de ses membres vivants nommés par `membres` (absent : tous) au logement du lieu
 *  où elle se tient (`logementDuLieu`, `installerLeReserviste`) ; sans logement, ses membres quittent le leur (`quitterLeLogement`).
 *  MyEdO/game#5906 ; MyEdO/game#6083 */
export function logerLaCompagnieASonLieu(get: Get, set: Set, id: IdDeCompagnie, membres?: readonly string[]): void {
  const s = get();
  const lieu = compagnieParId(s, id)?.pilotage && lieuDuGroupe(s, id);
  if (!lieu) return;
  const logement = logementDuLieu(s, lieu, id);
  if (!logement) return quitterLeLogement(get, set, id);
  const loges = effectifDeLaCompagnie(s, id).filter((h) => !h.dead && (!membres || membres.includes(h.id))).map((h) => h.id);
  installerLeReserviste(get, set, loges, logement, 'toutes');
}

/** Le refus de changer ce que l'établissement `ref` sert à ses logés tant qu'une borne d'entretien d'un membre logé à ce
 *  nœud, ou qui l'a quitté, reste due ; `null` sinon. LDB 09 l.265 ; LDB 66 l.12-16 */
export function refusDesSejoursDus(s: Jeu & Partial<CatalogueDeLaPartie>, ref: RefDeLieu): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const cle = cleDuNoeud(ref);
  for (const { reserve } of s.compagnies) for (const { heros, lieu, sejoursPasses } of reserve) {
    if (heros.dead) continue;
    const sejours = [...(sejoursPasses ?? []), ...(lieu ? [{ ...lieu, jusqua: s.gameTime }] : [])];
    for (const sejour of sejours) {
      if (cleDuNoeud(sejour.noeud) !== cle) continue;
      const couchage = serviceDuLieu(heros, sejour.noeud, s).couchage !== null;
      if (sejourEnAttente(sejour, s.lastUpkeepDay, s.derniereAubeDeLaReserve, couchage, cat)) return { motif: 'jetFerme', fermeture: 'etapesDues' };
    }
  }
  return null;
}
