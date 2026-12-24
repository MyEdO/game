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
import { apresLesPertes, avecLesHommes, effectifEnArmes, hommeAMobiliser, nombreDHommes, reunis, troupesDe } from '../engine/effectifs';
import { tenantDe } from '../engine/factions';
import { catalogueDu } from '../engine/catalogueDu';
import { currentSeason } from '../engine/travelStages';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import { avecLaCompagnie, avecLaReserve, compagnieDeLaPlace, compagnieParId, hommesDebout, placeDuHeros, type EtatDesCompagniesEtPlaces } from './compagnies';
import { jouerPourLIA } from './cascade';
import { WORLD_STEP_OWNER } from './pendings';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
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

/** La garde du lieu `lieu`, telle qu'elle se mettrait sur pied : une compagnie de ses hommes en armes à cette saison (`effectifEnArmes`), sous la faction
 *  de son tenant (`factionDuTenant`) ; `undefined` : il n'a personne en armes, ou nulle faction ne les commande. PUR. */
export function gardeDuLieu(s: EtatDesGardes, lieu: IdDeLieu): Compagnie | undefined {
  const place = s.worldMap ? placeById(s.worldMap, lieu) : undefined;
  if (!place?.effectif || nombreDHommes(place.effectif) === 0) return undefined;
  const effectif = effectifEnArmes(place.effectif, currentSeason(s.gameTime, catalogueDu(s)));
  const faction = factionDuTenant(s, lieu);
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

/** Les hommes en nombre des compagnies `ids` de `s`, un combattant de chaque profil aux faces de sa graine, et combien il en vaut. */
export const hommesEnNombre = (s: Pick<Jeu, 'compagnies'>, ids: readonly IdDeCompagnie[], cat: Catalogue): { homme: Combatant; nombre: number }[] =>
  ids.flatMap((id) => troupesDe(compagnieParId(s, id)?.effectif)).map(({ id: ref, nombre }) => ({ homme: spawnEnemy({ ref }, ref, undefined, sourceDeLaGraine, undefined, cat), nombre }));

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
 *  compris (`lieuxParDistance`), des lieux qu'elle tient et qui comptent les leurs (`MapPlace.effectif`) ; rend ce lieu,
 *  `undefined` : aucun, ils se dispersent. Valeur maison : la route ne se joue pas. */
export function rejoindreUnLieu(get: Get, set: Set, faction: Id<'faction'> | undefined, depuis: IdDeLieu, hommes: EffectifDuLieu): IdDeLieu | undefined {
  const s = get();
  const carte = garanti(s.worldMap, 'worldMap', 'carte du repli');
  const lieu = faction === undefined ? undefined : lieuxParDistance(carte, depuis).find((l) => placeById(carte, l)?.effectif && factionDuTenant(s, l) === faction);
  if (lieu !== undefined) ecrireLEffectif(get, set, lieu, (e) => reunis(e, hommes));
  return lieu;
}

/** La garde `id` d'un lieu quitte la partie, sa rencontre finie : le lieu gardé, tous ses hommes y rentrent ; le lieu passé à
 *  une autre faction, la milice y reste et la garnison rejoint un lieu de sa faction (`rejoindreUnLieu`). Rend la garnison
 *  chassée et son refuge, s'il y en a. */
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
  ecrireLEffectif(get, set, lieu, (e) => reunis(e, { milice: hommes.milice }));
  return { hommes: garnison, refuge: rejoindreUnLieu(get, set, garde.faction, lieu, { garnison: hommes.garnison }) };
}

/** Les hommes de la compagnie `c`, qui se dissout, rentrent à un lieu de sa faction (`rejoindreUnLieu`), de sa position ou
 *  du bout `vers` de sa route. */
export function rentrerAuLieu(get: Get, set: Set, c: Compagnie, vers: IdDeLieu | undefined): void {
  const hommes = hommesDuLieu(c);
  const depuis = c.position?.lieu ?? vers;
  if (depuis !== undefined && nombreDHommes(hommes) > 0) rejoindreUnLieu(get, set, c.faction, depuis, hommes);
}

/** L'effectif où la compagnie `c` prend ses hommes : celui du lieu où elle se tient, que sa faction tient ; `undefined` : ce
 *  lieu ne compte pas les siens. PUR. */
const effectifAMobiliser = (s: EtatDesGardes, c: Pick<Compagnie, 'faction' | 'position'>): EffectifDuLieu | undefined =>
  (c.position && s.worldMap && c.faction !== undefined && factionDuTenant(s, c.position.lieu) === c.faction ? placeById(s.worldMap, c.position.lieu)?.effectif : undefined);

/** Le nombre d'hommes que la garnison d'un lieu de la compagnie `c` peut encore lui donner ; `Infinity` : ce lieu ne compte
 *  pas les siens. PUR. */
export function hommesAMobiliser(s: EtatDesGardes, c: Pick<Compagnie, 'faction' | 'position'>): number {
  const e = effectifAMobiliser(s, c);
  return e ? nombreDHommes(e, 'garnison') : Infinity;
}

/** La dernière recrue de la compagnie `id`, qu'elle vient d'engager, est un homme de la garnison de son lieu, qui en compte un de
 *  moins ; rien où le lieu ne compte pas les siens. */
export function mobiliser(get: Get, set: Set, id: IdDeCompagnie): void {
  const c = garanti(compagnieParId(get(), id), id, 'compagnie de la recrue');
  const e = effectifAMobiliser(get(), c);
  if (!e) return;
  const { poste, id: profil } = garanti(hommeAMobiliser(e), id, 'homme de la garnison');
  const homme = { poste, id: profil };
  ecrireLEffectif(get, set, c.position!.lieu, (x) => avecLesHommes(x, homme, -1));
  set((s: Jeu) => ({ compagnies: avecLaReserve(s.compagnies, id, (reserve) => reserve.map((m, rang): MembreDeLaReserve => (rang === reserve.length - 1 ? { ...m, homme } : m))) }));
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
