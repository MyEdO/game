/**
 * LA GARDE D'UN LIEU (MyEdO/game#7672) : les hommes en armes que le lieu compte (`MapPlace.effectif`) le défendent au nom de
 * son tenant, sans compagnie permanente. Une rencontre du tour de campagne qui les engage les met sur pied en une
 * compagnie de défense (`Compagnie.garde`), que son issue rend au lieu. Une levée ou une recrue de la faction tenante prend
 * un homme à la garnison (`MembreDeLaReserve.homme`), qui y rentre quand sa compagnie se dissout.
 */
import type { Combatant } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Compagnie, Jeu, MembreDeLaReserve } from './etat';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Id } from '../data/schemas/grammaire/ref';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import type { RaisonDuRefus } from '../engine/journal';
import {
  apresLesPertes,
  auxPostes,
  avecLesHommes,
  effectifEnArmes,
  nombreDHommes,
  reunis,
  troupesDe,
  type HommeDuLieu,
  type PosteDuLieu,
} from '../engine/effectifs';
import { memeVille, tenantDe } from '../engine/factions';
import { dataLabel } from '../data/schemas/dataLabel';
import { conditionCtxDe } from './bourseFlow';
import { refuserGeste } from './refusVisible';
import { catalogueDu } from '../engine/catalogueDu';
import { currentSeason } from '../engine/travelStages';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import {
  avecLaCompagnie,
  avecLaReserve,
  compagnieDeLaPlace,
  compagnieParId,
  hommesDebout,
  placeDuHeros,
  tenantDeLaCompagnie,
  type EtatDesCompagniesEtPlaces,
} from './compagnies';
import { jouerPourLIA } from './cascade';
import { WORLD_STEP_OWNER } from './pendings';
import { spawnEnemy } from './monde/spawn';
import { ecrireLaCarte, lieuxParDistance, placeById } from './worldMap';

/** Ce que lit la garde d'un lieu. */
type EtatDesGardes = EtatDesCompagniesEtPlaces & Pick<Jeu, 'worldMap' | 'tenants' | 'gameTime'> & Partial<CatalogueDeLaPartie>;

/** L'effectif où une rencontre se joue au plateau, par camp : au-delà, elle se résout en Puissance. Valeur maison. */
export const HOMMES_AU_PLATEAU = 12;

/** La faction que servent les hommes du lieu `lieu` : celle de son tenant (`tenantDe`), de sa compagnie ou de la compagnie
 *  de son héros tenant ; `undefined` sans. PUR. */
export function factionDuTenant(s: EtatDesGardes, lieu: IdDeLieu): Id<'faction'> | undefined {
  const tenant = tenantDe(s, { lieu });
  if (tenant === null) return undefined;
  if ('faction' in tenant) return tenant.faction.id;
  if ('compagnie' in tenant) return compagnieParId(s, tenant.compagnie.id)?.faction;
  const place = 'heros' in tenant ? placeDuHeros(s, tenant.heros.id) : undefined;
  return place && compagnieParId(s, compagnieDeLaPlace(s, place))?.faction;
}

/** Les postes comptés du lieu `lieu` dont les hommes sont de la faction `faction`, dans l'ordre où elle y prend les siens : sa
 *  garnison, au tenant, où ses soldats ou sa milice sont comptés, et son Guet, à la faction qu'il nomme (`MapPlace.guet`), sinon au
 *  tenant. PUR. */
function postesDeLaFaction(s: EtatDesGardes, faction: Id<'faction'> | undefined, lieu: IdDeLieu): PosteDuLieu[] {
  const place = s.worldMap ? placeById(s.worldMap, lieu) : undefined;
  if (faction === undefined || !place?.effectif) return [];
  const tenant = factionDuTenant(s, lieu) === faction;
  const { garnison, milice } = place.effectif;
  return [
    ...(tenant && (garnison ?? milice) !== undefined ? ['garnison' as const] : []),
    ...(place.guet && (place.guet.faction ? place.guet.faction.id === faction : tenant) ? ['guet' as const] : []),
  ];
}

/** La garde du lieu `lieu`, telle qu'elle se mettrait sur pied : une compagnie de ses hommes en armes à cette saison (`effectifEnArmes`), hors d'un
 *  Guet d'une autre faction, sous la faction de son tenant (`factionDuTenant`) ; `undefined` : il n'a personne en armes, ou
 *  nulle faction ne les commande. PUR. */
export function gardeDuLieu(s: EtatDesGardes, lieu: IdDeLieu): Compagnie | undefined {
  const place = s.worldMap ? placeById(s.worldMap, lieu) : undefined;
  if (!place?.effectif || nombreDHommes(place.effectif) === 0) return undefined;
  const faction = factionDuTenant(s, lieu);
  const effectif = auxPostes(effectifEnArmes(place.effectif, currentSeason(s.gameTime, catalogueDu(s))), [...postesDeLaFaction(s, faction, lieu), 'milice']);
  return faction === undefined || nombreDHommes(effectif) === 0 ? undefined
    : { id: `garde-${lieu}`, label: t('tour.garde', { lieu: place.label }), reserve: [], position: { lieu }, richesseVersee: true, garde: true, faction, effectif };
}

/** Écrit les hommes du lieu `lieu` par `f` : SEUL écrivain de `MapPlace.effectif`. */
const ecrireLEffectif = (get: Get, set: Set, lieu: IdDeLieu, f: (e: EffectifDuLieu) => EffectifDuLieu): void =>
  ecrireLaCarte(get, set, (carte) => ({ ...carte, places: carte.places.map((p) => (p.id === lieu ? { ...p, effectif: f(p.effectif ?? {}) } : p)) }));

/** Met sur pied la garde du lieu `lieu` (`gardeDuLieu`), si les compagnies `camps` d'une rencontre la désignent : ses hommes
 *  passent du lieu à elle, ses postes y restent comptés. */
export function mettreSurPied(get: Get, set: Set, lieu: IdDeLieu, camps: readonly IdDeCompagnie[]): void {
  const garde = gardeDuLieu(get(), lieu);
  if (!garde || !camps.includes(garde.id)) return;
  ecrireLEffectif(get, set, lieu, (e) => troupesDe(garde.effectif).reduce((reste, { nombre, ...homme }) => avecLesHommes(reste, homme, -nombre), e));
  set((s: Jeu) => ({ compagnies: [...s.compagnies, garde] }));
}

/** Les hommes en nombre des compagnies `ids` de `s`, un combattant de chaque profil et combien il en vaut. */
export const hommesEnNombre = (s: Pick<Jeu, 'compagnies'>, ids: readonly IdDeCompagnie[], cat: Catalogue): { homme: Combatant; nombre: number }[] =>
  ids.flatMap((id) => troupesDe(compagnieParId(s, id)?.effectif)).map(({ id: ref, nombre }) => ({ homme: spawnEnemy({ ref }, ref, undefined, undefined, cat), nombre }));

/** Engage en fiches, au siège du monde, les hommes en nombre de chaque compagnie de `camps`, si aucun des deux camps ne passe
 *  `HOMMES_AU_PLATEAU` ; un homme que le recrutement refuse y reste en nombre. */
export function engagerAuPlateau(get: Get, set: Set, camps: readonly (readonly IdDeCompagnie[])[]): void {
  if (camps.some((camp) => camp.reduce((n, id) => n + hommesDebout(get(), id), 0) > HOMMES_AU_PLATEAU)) return;
  for (const id of camps.flat()) {
    for (const { nombre, ...homme } of troupesDe(compagnieParId(get(), id)?.effectif)) {
      for (let i = 0; i < nombre; i++) {
        const avant = nombreDeMembres(get(), id);
        const refus = jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => actions.recruterLeHeros({ fiche: { ref: homme.id } }, id));
        if (refus !== null || nombreDeMembres(get(), id) === avant) continue;
        set((s: Jeu) => ({
          compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({
            ...c, effectif: avecLesHommes(c.effectif!, homme, -1), reserve: c.reserve.map((m, rang) => (rang === avant ? { ...m, homme } : m)),
          })),
        }));
      }
    }
  }
}
const nombreDeMembres = (s: Pick<Jeu, 'compagnies'>, id: IdDeCompagnie): number => compagnieParId(s, id)?.reserve.length ?? 0;

/** Les hommes de l'effectif d'un lieu que garde la compagnie `c` : ceux en nombre, et ses membres vivants qui en viennent
 *  (`MembreDeLaReserve.homme`). PUR. */
const hommesDuLieu = (c: Compagnie): EffectifDuLieu =>
  c.reserve.reduce((e, { heros, homme }) => (homme && !heros.dead ? avecLesHommes(e, homme, 1) : e), c.effectif ?? {});

/** Les hommes `hommes` de la faction `faction`, partis de `depuis`, rejoignent le plus proche par les routes, `depuis`
 *  compris (`lieuxParDistance`), des lieux où elle compte les siens (`postesDeLaFaction`), chacun à son poste s'il y est, sinon au
 *  premier ; rend ce lieu, `undefined` : aucun, ils se dispersent. Valeur maison : la route ne se joue pas. */
export function rejoindreUnLieu(get: Get, set: Set, faction: Id<'faction'> | undefined, depuis: IdDeLieu, hommes: EffectifDuLieu): IdDeLieu | undefined {
  const s = get();
  const carte = garanti(s.worldMap, 'worldMap', 'carte du repli');
  const lieu = faction === undefined ? undefined : lieuxParDistance(carte, depuis).find((l) => postesDeLaFaction(s, faction, l).length > 0);
  if (lieu === undefined) return undefined;
  const postes = postesDeLaFaction(s, faction, lieu);
  ecrireLEffectif(get, set, lieu, (e) => troupesDe(hommes).reduce((x, { poste, id, nombre }) => avecLesHommes(x, { poste: postes.includes(poste) ? poste : postes[0], id }, nombre), e));
  return lieu;
}

/** La garde `id` d'un lieu quitte la partie, sa rencontre finie : le lieu gardé, tous ses hommes y rentrent ; le lieu passé à
 *  une autre faction, la milice et le Guet y restent, au service de qui le tient, et la garnison rejoint un lieu de sa faction
 *  (`rejoindreUnLieu`). Rend la garnison chassée et son refuge, s'il y en a. */
export function rendreLaGarde(get: Get, set: Set, id: IdDeCompagnie): { hommes: number; refuge: IdDeLieu | undefined } | undefined {
  const garde = garanti(compagnieParId(get(), id), id, 'garde du lieu');
  const { lieu } = garanti(garde.position, id, 'lieu de la garde');
  const hommes = hommesDuLieu(garde);
  const membres = new Set<string>(garde.reserve.map((m) => m.heros.id));
  set((s: Jeu) => ({ compagnies: s.compagnies.filter((c) => c.id !== id), possessions: s.possessions.filter((p) => !membres.has(p.ownerId)) }));
  const garnison = nombreDHommes(hommes, 'garnison');
  if (factionDuTenant(get(), lieu) === garde.faction || garnison === 0) {
    ecrireLEffectif(get, set, lieu, (e) => reunis(e, hommes));
    return undefined;
  }
  ecrireLEffectif(get, set, lieu, (e) => reunis(e, auxPostes(hommes, ['guet', 'milice'])));
  return { hommes: garnison, refuge: rejoindreUnLieu(get, set, garde.faction, lieu, { garnison: hommes.garnison }) };
}

/** Les hommes de la compagnie `c`, qui se dissout, rentrent à un lieu de sa faction (`rejoindreUnLieu`), de sa position ou
 *  du bout `vers` de sa route. */
export function rentrerAuLieu(get: Get, set: Set, c: Compagnie, vers: IdDeLieu | undefined): void {
  const hommes = hommesDuLieu(c);
  const depuis = c.position?.lieu ?? vers;
  if (depuis !== undefined && nombreDHommes(hommes) > 0) rejoindreUnLieu(get, set, c.faction, depuis, hommes);
}

/** Les hommes où la compagnie `c` prend les siens : ceux de sa faction au lieu où elle se tient (`postesDeLaFaction`) ;
 *  `undefined` : ce lieu ne les compte pas. PUR. */
function effectifAMobiliser(s: EtatDesGardes, c: Pick<Compagnie, 'faction' | 'position'>): EffectifDuLieu | undefined {
  if (!c.position || !s.worldMap) return undefined;
  const postes = postesDeLaFaction(s, c.faction, c.position.lieu);
  return postes.length ? auxPostes(placeById(s.worldMap, c.position.lieu)!.effectif!, postes) : undefined;
}

/** Le nombre d'hommes que le lieu où se tient la compagnie `c` peut encore lui donner ; `Infinity` : ce lieu ne compte
 *  pas les siens. PUR. */
export function hommesAMobiliser(s: EtatDesGardes, c: Pick<Compagnie, 'faction' | 'position'>): number {
  const e = effectifAMobiliser(s, c);
  return e ? nombreDHommes(e) : Infinity;
}

/** La dernière recrue de la compagnie `id`, qu'elle vient d'engager, est un homme de son lieu, qui en compte un de
 *  moins ; rien où le lieu ne compte pas les siens. */
export function mobiliser(get: Get, set: Set, id: IdDeCompagnie): void {
  const c = garanti(compagnieParId(get(), id), id, 'compagnie de la recrue');
  const e = effectifAMobiliser(get(), c);
  if (!e) return;
  const { poste, id: profil } = garanti(troupesDe(e)[0], id, 'homme du lieu');
  const homme = { poste, id: profil };
  ecrireLEffectif(get, set, c.position!.lieu, (x) => avecLesHommes(x, homme, -1));
  set((s: Jeu) => ({ compagnies: avecLaReserve(s.compagnies, id, (reserve) => reserve.map((m, rang): MembreDeLaReserve => (rang === reserve.length - 1 ? { ...m, homme } : m))) }));
}

/** Mobilise en nombre, dans la compagnie `id`, jusqu'à `troupe` soldats de la garnison de son lieu, qui en garde au moins
 *  autant qu'elle en donne ; rien où ce lieu ne compte pas les siens. */
export function mobiliserLaTroupe(get: Get, set: Set, id: IdDeCompagnie, troupe: number): void {
  const c = garanti(compagnieParId(get(), id), id, 'compagnie de la troupe');
  const garnison = auxPostes(effectifAMobiliser(get(), c) ?? {}, ['garnison']);
  let reste = Math.min(troupe, Math.floor(nombreDHommes(garnison) / 2));
  for (const { nombre, ...homme } of troupesDe(garnison)) {
    const pris = Math.min(reste, nombre);
    if (pris === 0) break;
    reste -= pris;
    deplacerDesHommes(get, set, id, { lieu: c.position!.lieu, homme }, { homme }, pris);
  }
}

/** Où des hommes se comptent : au poste `homme.poste` du lieu `lieu`, ou, sans lui, dans les rangs d'une compagnie, où leur
 *  poste est celui qu'ils retrouveront. */
interface Rang { readonly lieu?: IdDeLieu; readonly homme: HommeDuLieu }

/** Écrit que `nombre` hommes passent de `de` à `vers`, un rang sans lieu étant celui de la compagnie `id`. */
function deplacerDesHommes(get: Get, set: Set, id: IdDeCompagnie, de: Rang, vers: Rang, nombre: number): void {
  for (const [{ lieu, homme }, n] of [[de, -nombre], [vers, nombre]] as const) {
    if (lieu !== undefined) ecrireLEffectif(get, set, lieu, (e) => avecLesHommes(e, homme, n));
    else set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, effectif: avecLesHommes(c.effectif ?? {}, homme, n) })) }));
  }
}

/** L'affectation que donne une compagnie : `nombre` hommes du profil `profil`, du poste `de` au poste `vers`, chacun au lieu
 *  qu'il nomme, ou, sans lieu, dans ses propres rangs. */
export interface Affectation {
  readonly profil: HommeDuLieu['id'];
  readonly nombre: number;
  readonly de: { readonly lieu?: IdDeLieu; readonly poste: PosteDuLieu };
  readonly vers: { readonly lieu?: IdDeLieu; readonly poste: PosteDuLieu };
}

/** Ce qui refuse l'affectation `a` à la compagnie `id` : en combat, sous une rencontre révélée, inconnue, en route ou hors carte ; un lieu hors de la
 *  ville où elle se tient, ou dont elle n'est pas le tenant, elle ou l'un des siens ; la milice menée hors de son lieu, ou
 *  hors de ses saisons (`effectifEnArmes`) ; un Guet que le lieu n'a pas, ou d'une autre faction ; plus d'hommes que le poste
 *  n'en a ; `null` : elle les affecte. PUR. MSRC 13 l.276-278 ; Middenheim 01 l.752 */
export function refusDAffecter(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, a: Affectation): RaisonDuRefus | null {
  if (s.battle) return { motif: 'tourApresLeCombat' };
  if (s.tourDeCampagne?.rencontres.length) return { motif: 'tourRevele' };
  const c = compagnieParId(s, id);
  if (!c) return { motif: 'compagnieHorsDeLaPartie' };
  const compagnie = dataLabel(c.label);
  if (!c.position || !s.worldMap) return { motif: 'compagnieHorsCarte', compagnie };
  const { monde } = conditionCtxDe(s);
  const lieux = [a.de.lieu, a.vers.lieu].filter((l) => l !== undefined);
  for (const lieu of lieux) {
    if (!memeVille(monde!, lieu, c.position.lieu) || !tenantEnPersonne(s, lieu, c)) return { motif: 'lieuNonCommande', compagnie };
  }
  if (!lieux.length || !Number.isInteger(a.nombre) || a.nombre < 1) return { motif: 'affectationVide' };
  if (a.vers.poste === 'milice' ? a.de.poste === 'garnison' : a.de.poste === 'milice' && a.vers.poste === 'garnison') return { motif: 'miliceAuLieu' };
  if ([a.de, a.vers].some((x) => x.poste === 'milice') && a.de.lieu !== a.vers.lieu) return { motif: 'miliceAuLieu' };
  for (const { lieu, poste } of [a.de, a.vers]) {
    const guet = lieu !== undefined && poste === 'guet' ? placeById(s.worldMap, lieu)?.guet : undefined;
    if (lieu !== undefined && poste === 'guet' && (!guet || (guet.faction && guet.faction.id !== c.faction))) return { motif: 'guetNonCommande' };
  }
  const source = a.de.lieu === undefined ? c.effectif : placeById(s.worldMap, a.de.lieu)?.effectif;
  const enArmes = effectifEnArmes(source ?? {}, currentSeason(s.gameTime, catalogueDu(s)));
  const hommes = troupesDe(enArmes).find((t) => t.poste === a.de.poste && t.id === a.profil)?.nombre ?? 0;
  return hommes < a.nombre ? { motif: 'hommesManquants', hommes } : null;
}

/** Le tenant du lieu `lieu` est-il la compagnie `c` elle-même, ou un de ses héros : elle commande ses hommes. PUR. */
const tenantEnPersonne = (s: EtatDesGardes, lieu: IdDeLieu, c: Compagnie): boolean => {
  const tenant = tenantDe(s, { lieu });
  return tenant !== null && !('faction' in tenant) && tenantDeLaCompagnie(s, tenant, c);
};

/** La compagnie `c` peut-elle rejoindre les hommes du lieu où elle se tient et s'y dissoudre : un lieu où sa faction compte
 *  les siens (`postesDeLaFaction`), qu'elle ne tient pas en propre ; ni le groupe, ni une compagnie cachée. PUR. */
export const peutRejoindreSonLieu = (s: EtatDesGardes, c: Compagnie): boolean =>
  c.id !== s.compagnieDuGroupe && !c.cachee && c.position !== null
  && postesDeLaFaction(s, c.faction, c.position.lieu).length > 0 && !tenantEnPersonne(s, c.position.lieu, c);

/** Le poste où entre la compagnie `c` au lieu où elle se tient manque-t-il d'hommes : il en a moins qu'elle. PUR. */
export function comblerait(s: EtatDesGardes, c: Compagnie): boolean {
  if (!peutRejoindreSonLieu(s, c)) return false;
  const { lieu } = c.position!;
  return nombreDHommes(placeById(s.worldMap!, lieu)!.effectif, postesDeLaFaction(s, c.faction, lieu)[0]) < hommesDebout(s, c.id);
}

/** Les hommes vivants de la compagnie `c` entrent à l'effectif du lieu où elle se tient, où sa faction compte les siens ; un
 *  membre qui ne vient d'aucun effectif y prend le profil de la première troupe de son poste, ou se disperse faute de troupe ;
 *  rend leur nombre. */
export function rejoindreSonLieu(get: Get, set: Set, c: Compagnie): number {
  const s = get();
  const { lieu } = garanti(c.position, c.id, 'lieu de la compagnie qui rejoint');
  const [poste] = postesDeLaFaction(s, c.faction, lieu);
  const profil = placeById(s.worldMap!, lieu)!.effectif![poste]?.[0]?.id;
  const sansPoste = c.reserve.filter((m) => !m.homme && !m.heros.dead).length;
  const venus = hommesDuLieu(c);
  const hommes = profil !== undefined && sansPoste > 0 ? avecLesHommes(venus, { poste, id: profil }, sansPoste) : venus;
  if (nombreDHommes(hommes) > 0) rejoindreUnLieu(get, set, c.faction, lieu, hommes);
  return nombreDHommes(hommes);
}

/** Le Guet d'une ville se porte où l'on y commet des délits : parmi les lieux d'une même ville dont le Guet est d'une même
 *  faction, un homme passe du plus calme, qui garde au moins la moitié de son complet, à celui où l'on en a commis le plus,
 *  que son Guet n'y passe pas une fois et demie son complet ; sans écart de délits, d'un poste au-dessus de son complet au moins fourni de
 *  ceux qui sont en dessous. Un homme par ville et par tour. Valeur maison. DSLF 084 l.19 ; MyEdO/game#7672 */
export function redeployerLesGuets(get: Get, set: Set, delits: (lieu: IdDeLieu) => number): void {
  const s = get();
  const { monde } = conditionCtxDe(s);
  if (!s.worldMap || !monde) return;
  const groupes = new Map<string, { lieu: IdDeLieu; hommes: number; complet: number; delits: number }[]>();
  for (const { id: lieu, guet, effectif } of s.worldMap.places) {
    const faction = guet && (guet.faction?.id ?? factionDuTenant(s, lieu));
    const ville = monde.villeDuLieu(lieu);
    if (!guet || faction === undefined || ville === undefined) continue;
    const cle = `${ville}/${faction}`;
    groupes.set(cle, [...groupes.get(cle) ?? [], { lieu, hommes: nombreDHommes(effectif, 'guet'), complet: guet.complet, delits: delits(lieu) }]);
  }
  for (const postes of groupes.values()) {
    const part = (p: { hommes: number; complet: number }) => p.hommes / p.complet;
    const presse = [...postes].filter((p) => p.hommes + 1 <= p.complet * 3 / 2).sort((a, b) => b.delits - a.delits || part(a) - part(b))[0];
    const calme = [...postes].filter((p) => p.hommes - 1 >= p.complet / 2).sort((a, b) => a.delits - b.delits || part(b) - part(a))[0];
    if (!presse || !calme || presse.lieu === calme.lieu) continue;
    if (presse.delits === calme.delits && !(calme.hommes > calme.complet && presse.hommes < presse.complet)) continue;
    const { id } = garanti(placeById(s.worldMap, calme.lieu)!.effectif!.guet![0], calme.lieu, 'homme du Guet');
    const homme = { poste: 'guet' as const, id };
    ecrireLEffectif(get, set, calme.lieu, (e) => avecLesHommes(e, homme, -1));
    ecrireLEffectif(get, set, presse.lieu, (e) => avecLesHommes(e, homme, 1));
  }
}

/** Les verbes des hommes d'un lieu. */
export function creerActionsDeLaGarde(get: Get, set: Set) {
  return {
    affecterDesHommes: (compagnie: IdDeCompagnie, a: Affectation) => {
      const refus = refusDAffecter(get(), compagnie, a);
      if (refus) return void refuserGeste(get, set, refus);
      const [de, vers] = [a.de, a.vers].map(({ lieu, poste }): Rang => ({ ...(lieu === undefined ? {} : { lieu }), homme: { poste, id: a.profil } }));
      deplacerDesHommes(get, set, compagnie, de, vers, a.nombre);
    },
  } satisfies FabriqueDuNoyau;
}

/** Retire `pertes` hommes en nombre aux compagnies `ids`, chacune dans leur ordre à concurrence des siens
 *  (`apresLesPertes`) ; rend ce que chacune a perdu. */
export function perdreDesHommes(get: Get, set: Set, ids: readonly IdDeCompagnie[], pertes: number): { compagnie: IdDeCompagnie; hommes: number }[] {
  let reste = pertes;
  return ids.flatMap((compagnie) => {
    const hommes = Math.min(reste, nombreDHommes(compagnieParId(get(), compagnie)?.effectif));
    if (hommes === 0) return [];
    reste -= hommes;
    set((s: Jeu) => ({ compagnies: avecLaCompagnie(s.compagnies, compagnie, (c) => ({ ...c, effectif: apresLesPertes(c.effectif!, hommes) })) }));
    return [{ compagnie, hommes }];
  });
}
