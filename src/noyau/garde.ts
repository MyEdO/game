/**
 * LA GARDE D'UN LIEU (MyEdO/game#7672) : les hommes en armes que le lieu compte (`MapPlace.effectif`) le défendent au nom de
 * son tenant, sans compagnie permanente. Une rencontre du tour de campagne qui les engage les met sur pied en une
 * compagnie de défense (`Compagnie.garde`), que son issue rend au lieu. Une levée ou une recrue de la faction tenante prend
 * un homme à la garnison (`MembreDeLaReserve.homme`), qui y rentre quand sa compagnie se dissout.
 */
import { lieuxParDistance } from './mesureDesRoutes';
import type { Combatant } from '../engine/types';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { ChefDePoste, LotDePrisonniers, MembreDeLaReserve } from './etatDesCompagnies';
import type { Compagnie, Jeu } from './etat';
import { enceinteDuLieu } from './constructionsDuLieu';
import { refusDuTravailAuLieu } from './recoltes';
import type { Get, Set } from './flowTypes';
import type { IdDeCompagnie } from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Id } from '../data/schemas/grammaire/ref';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import type { GabaritApplique } from '../data/schemas/grammaire/gabaritDeCreature';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import {
  apresLesPertes,
  auxPostes,
  avecLesHommes,
  effectifEnArmes,
  manquantsEntre,
  nombreDHommes,
  POSTES_DU_LIEU,
  reunis,
  troupesDe,
  type HommeDuLieu,
  type PosteDuLieu,
  valeursDeLEscarmouche,
  paliersDuGuet,
} from '../engine/effectifs';
import { apresLesMontees, montees, recrueDe, type Montee } from '../engine/metierDesHommes';
import { soldeDuRole } from '../engine/crewMorale';
import { estRival } from '../engine/vieDeChef';
import { passifsDesJauges } from '../engine/jauges';
import { memeVille, tenantDe } from '../engine/factions';
import { dataLabel } from '../data/schemas/dataLabel';
import { conditionCtxDe } from './bourseFlow';
import { refuserGeste } from './refusVisible';
import { catalogueDu } from '../engine/catalogueDu';
import { currentSeason } from '../engine/saisons';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import { garanti } from '../lib/garanti';
import { t } from '../i18n';
import {
  changerLaCompagnie,
  avecLaReserve,
  compagnieDeLaPlace,
  compagnieAuLieu,
  compagnieParId,
  aDesCaptifs,
  effectifDeLaCompagnie,
  herosDuGroupeEmployes,
  hommesDebout,
  membresDebout,
  navireAmarreAilleurs,
  placeDuHeros,
  tenantDeLaCompagnie,
  type EtatDesCompagniesEtPlaces,
} from './compagnies';
import { jouerPourLIA } from './piloteDeCascade';
import { WORLD_STEP_OWNER } from './pendings/cascade';
import { ecrireActeur } from './monde/combatants';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { designeLeLieu, ecrireLaCarte, placeById, type MapPlace } from './worldMap';
import { ecrireAuLieu, estEnferme } from './etatsDesLieux';
import { applyVesselCrewLoss } from './shipCrew';
import { postesRecrutables } from './carriers';
import type { GestesDe } from './classesDesActions';

/** Ce que lit la garde d'un lieu. */
type EtatDesGardes = EtatDesCompagniesEtPlaces & Pick<Jeu, 'worldMap' | 'tenants' | 'gameTime' | 'postesDesLieux'> & Partial<CatalogueDeLaPartie>;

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
export function postesDeLaFaction(s: EtatDesGardes, faction: Id<'faction'> | undefined, lieu: IdDeLieu): PosteDuLieu[] {
  const place = s.worldMap ? placeById(s.worldMap, lieu) : undefined;
  if (faction === undefined || !place?.effectif) return [];
  const tenant = factionDuTenant(s, lieu) === faction;
  const { garnison, milice } = place.effectif;
  return [
    ...(tenant && (garnison ?? milice) !== undefined ? ['garnison' as const] : []),
    ...(place.guet && (place.guet.faction ? place.guet.faction.id === faction : tenant) ? ['guet' as const] : []),
  ];
}

/** Les équipes des travaux de défense du lieu `lieu` (`EtatDesPostes.travaux`), réunies. PUR. */
export const equipesDuLieu = (s: Pick<Jeu, 'postesDesLieux'>, lieu: IdDeLieu): EffectifDuLieu =>
  Object.values(s.postesDesLieux[lieu]?.travaux ?? {}).reduce<EffectifDuLieu>((e, chantier) => reunis(e, chantier.equipe), {});

/** Tous les hommes du lieu `lieu` : ceux de ses postes, et ceux qu'ils ont mis aux travaux ; `undefined` : il n'en compte pas. PUR. */
export function hommesDuLieuEntier(s: Pick<Jeu, 'worldMap' | 'postesDesLieux'>, lieu: IdDeLieu): EffectifDuLieu | undefined {
  const effectif = s.worldMap ? placeById(s.worldMap, lieu)?.effectif : undefined;
  return effectif && reunis(effectif, equipesDuLieu(s, lieu));
}

/** Les postes du lieu `lieu` dont les hommes refusent de servir, au palier que tiennent ses jauges (op `refusDeServir`). PUR. EERC 104 l.7-9 */
export const postesRefuses = (s: Pick<Jeu, 'postesDesLieux'> & Partial<CatalogueDeLaPartie>, lieu: IdDeLieu): PosteDuLieu[] =>
  passifsDesJauges('lieu', s.postesDesLieux[lieu]?.jauges, catalogueDu(s)).flatMap((op) => (op.op === 'refusDeServir' ? op.postes : []));

/** Sous quelle enseigne se battraient les hommes du lieu `lieu` : une compagnie sans eux, de la faction de son tenant (`factionDuTenant`), ou au service de la
 *  compagnie qui le tient en personne ; `undefined` : il n'en compte pas, ou personne ne les commande. PUR. */
export function enseigneDeLaGarde(s: EtatDesGardes, lieu: IdDeLieu): Compagnie | undefined {
  const place = s.worldMap ? placeById(s.worldMap, lieu) : undefined;
  if (!place?.effectif) return undefined;
  const faction = factionDuTenant(s, lieu);
  const sert = s.compagnies.find((c) => tenantEnPersonne(s, lieu, c))?.id;
  return faction === undefined && sert === undefined ? undefined
    : { id: `garde-${lieu}`, label: t('tour.garde', { lieu: place.label }), reserve: [], position: { lieu }, richesseVersee: true, garde: true, ...(sert === undefined ? {} : { sert }), ...(faction === undefined ? {} : { faction }) };
}

/** Les postes comptés du lieu `place` qui servent sous l'enseigne `enseigne` (`enseigneDeLaGarde`), hors de sa milice. PUR. */
export const postesSousLEnseigne = (s: EtatDesGardes, { id: lieu, guet }: MapPlace, { faction, sert }: Compagnie): PosteDuLieu[] =>
  (faction === undefined && sert !== undefined ? ['garnison', ...(guet?.faction ? [] : ['guet' as const])] : postesDeLaFaction(s, faction, lieu));

/** La garde du lieu `lieu`, telle qu'elle se mettrait sur pied sous son enseigne (`enseigneDeLaGarde`) : ses hommes en armes à cette saison (`effectifEnArmes`), ceux de ses
 *  travaux compris, à la solde où on les tient (`EtatDesPostes.solde`), hors de la milice d'un lieu pris à la compagnie qui le tenait en personne (`Compagnie.lieuxPerdus`), valeur maison, hors d'un Guet d'une autre faction et d'un poste qui refuse de servir (`postesRefuses`) ; `undefined` : il n'a personne en armes, ou
 *  personne ne les commande. PUR. */
export function gardeDuLieu(s: EtatDesGardes, lieu: IdDeLieu): Compagnie | undefined {
  const place = s.worldMap ? placeById(s.worldMap, lieu) : undefined;
  const hommes = hommesDuLieuEntier(s, lieu);
  const enseigne = enseigneDeLaGarde(s, lieu);
  if (!place || !enseigne || !hommes || nombreDHommes(hommes) === 0) return undefined;
  const refusent = [...postesRefuses(s, lieu), ...(s.compagnies.some((c) => c.lieuxPerdus?.includes(lieu)) ? ['milice' as const] : [])];
  const effectif = auxPostes(effectifEnArmes(hommes, currentSeason(s.gameTime, catalogueDu(s)), catalogueDu(s)), [...postesSousLEnseigne(s, place, enseigne), 'milice' as const].filter((p) => !refusent.includes(p)));
  const { solde } = s.postesDesLieux[lieu] ?? {};
  return nombreDHommes(effectif) === 0 ? undefined : { ...enseigne, effectif, ...(solde ? { solde } : {}) };
}

/** Le chef de la garnison du lieu `lieu`, en fiche : le héros qui la commande, `joue`, ou un homme du profil de son chef, sinon des rangs de `garde`. PUR. */
export function capitaine(s: EtatDesGardes, { lieu, garde }: { readonly lieu: IdDeLieu; readonly garde: Pick<Compagnie, 'effectif'> }): { heros: Combatant; joue: boolean } {
  const chef = chefDuPoste(s, lieu, 'garnison');
  const heros = chef?.heros && s.compagnies.filter((c) => c.position?.lieu === lieu).flatMap((c) => membresDebout(s, c.id)).find((h) => h.id === chef.heros!.id);
  if (heros) return { heros, joue: true };
  const ref = chef && !chef.heros && chef.vacantDepuis === undefined ? chef.id : garanti(troupesDe(auxPostes(garde.effectif!, ['garnison']))[0] ?? troupesDe(garde.effectif)[0], lieu, 'homme de la garde').id;
  return { heros: spawnEnemy({ ref }, `capitaine-${lieu}`, undefined, sourceDeLaGraine, undefined, catalogueDu(s)), joue: false };
}

/** Écrit les hommes que compte le lieu `lieu` (`MapPlace.effectif`). */
export const ecrireLEffectif = (get: Get, set: Set, lieu: IdDeLieu, f: (e: EffectifDuLieu) => EffectifDuLieu): void =>
  ecrireLaCarte(get, set, (carte) => ({ ...carte, places: carte.places.map((p) => (p.id === lieu ? { ...p, effectif: f(p.effectif ?? {}) } : p)) }));

/** Le chef du poste `poste` du lieu `lieu` : celui que la partie y a mis (`EtatDeJeu.postesDesLieux`), sinon celui de la carte ; `undefined` : le
 *  poste n'en a jamais. PUR. */
export const chefDuPoste = (s: Pick<Jeu, 'worldMap' | 'postesDesLieux'>, lieu: IdDeLieu, poste: PosteDuLieu): ChefDePoste | undefined =>
  s.postesDesLieux[lieu]?.chefs?.[poste] ?? (s.worldMap ? placeById(s.worldMap, lieu)?.chefs?.[poste] : undefined);

/** Écrit le chef `chef` du poste `poste` du lieu `lieu`. */
export const nommerLeChef = (get: Get, set: Set, lieu: IdDeLieu, poste: PosteDuLieu, chef: ChefDePoste): void =>
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => ({ ...e, chefs: { ...e?.chefs, [poste]: chef } }));

/** Écrit les hommes morts au service du lieu `lieu`, à remplacer. */
export const ecrireLesManquants = (get: Get, set: Set, lieu: IdDeLieu, f: (morts: EffectifDuLieu) => EffectifDuLieu): void =>
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => ({ ...e, manquants: f(e?.manquants ?? {}) }));

/** Écrit les prisonniers en nombre gardés au lieu `lieu` : SEUL écrivain de `EtatDesPostes.prisonniers`. */
export const ecrireLesPrisonniers = (get: Get, set: Set, lieu: IdDeLieu, f: (lots: readonly LotDePrisonniers[]) => readonly LotDePrisonniers[]): void =>
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => {
    const { prisonniers = [], ...reste } = e ?? {};
    const apres = f(prisonniers);
    return apres.length ? { ...reste, prisonniers: apres } : reste;
  });

/** Écrit l'équipe du travail `travail` du lieu `lieu` : SEUL écrivain de `ChantierDuLieu.equipe` ; vide, elle s'efface. */
export const ecrireLEquipe = (get: Get, set: Set, lieu: IdDeLieu, travail: string, f: (e: EffectifDuLieu) => EffectifDuLieu): void =>
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => {
    const { equipe = {}, journees = 0 } = e?.travaux?.[travail] ?? {};
    const apres = f(equipe);
    return { ...e, travaux: { ...e?.travaux, [travail]: { journees, ...(nombreDHommes(apres) > 0 ? { equipe: apres } : {}) } } };
  });

/** Fait passer `nombre` hommes du rôle `homme` de leur poste du lieu `lieu` au travail `travail`. */
export function mettreAuTravail(get: Get, set: Set, lieu: IdDeLieu, travail: string, homme: HommeDuLieu, nombre: number): void {
  ecrireLEffectif(get, set, lieu, (e) => avecLesHommes(e, homme, -nombre));
  ecrireLEquipe(get, set, lieu, travail, (e) => avecLesHommes(e, homme, nombre));
}

/** Les hommes des postes `postes` quittent les travaux du lieu `lieu`, ou le seul `travail`, et y reprennent leur poste. */
export function rappelerLesEquipes(get: Get, set: Set, lieu: IdDeLieu, postes: readonly PosteDuLieu[] = POSTES_DU_LIEU, travail?: string): void {
  for (const [id, chantier] of Object.entries(get().postesDesLieux[lieu]?.travaux ?? {})) {
    if (travail !== undefined && id !== travail) continue;
    const rentres = auxPostes(chantier.equipe ?? {}, postes);
    if (nombreDHommes(rentres) === 0) continue;
    ecrireLEquipe(get, set, lieu, id, (e) => manquantsEntre(e, rentres));
    ecrireLEffectif(get, set, lieu, (e) => reunis(e, rentres));
  }
}

/** Le chef du poste `poste` du lieu `lieu`, `mort` ou parti, ne le tient plus, fait `poste-vacant` au journal du tour ; rien où le poste n'a
 *  pas de chef, ou l'a déjà perdu. */
export function viderLePoste(get: Get, set: Set, lieu: IdDeLieu, poste: PosteDuLieu, mort = false): void {
  const s = get();
  const chef = chefDuPoste(s, lieu, poste);
  if (!chef || chef.vacantDepuis !== undefined) return;
  const tenu = chef.heros ? placeDuHeros(s, chef.heros.id)?.heros.label : chef.nom;
  nommerLeChef(get, set, lieu, poste, { id: chef.id, vacantDepuis: s.gameTime, ...(mort ? { mort } : chef.vie ? { vie: chef.vie } : {}) });
  if (s.tourDeCampagne) s.ecrireAuJournal({ sorte: 'tour', fait: { genre: 'poste-vacant', numero: s.tourDeCampagne.numero, lieu: designeLeLieu(s.worldMap, lieu), poste, ...(tenu === undefined ? {} : { chef: tenu }) } });
}

/** Met sur pied la garde du lieu `lieu` (`gardeDuLieu`), si les compagnies `camps` d'une rencontre la désignent : ses travaux s'arrêtent, elle retient qui y était (`Compagnie.travaux`), ses hommes
 *  passent du lieu à elle, ses postes y restent comptés, et le chef de chaque poste en armes les mène en fiche, hors d'un
 *  héros, qui se bat avec sa compagnie. */
export function mettreSurPied(get: Get, set: Set, lieu: IdDeLieu, camps: readonly IdDeCompagnie[]): void {
  const garde = gardeDuLieu(get(), lieu);
  if (!garde || !camps.includes(garde.id)) return;
  const travaux = Object.fromEntries(Object.entries(get().postesDesLieux[lieu]?.travaux ?? {}).flatMap(([id, { equipe }]) => (equipe ? [[id, equipe] as const] : [])));
  rappelerLesEquipes(get, set, lieu);
  ecrireLEffectif(get, set, lieu, (e) => troupesDe(garde.effectif).reduce((reste, { nombre, ...homme }) => avecLesHommes(reste, homme, -nombre), e));
  set((s: Jeu) => ({ compagnies: [...s.compagnies, { ...garde, ...(Object.keys(travaux).length ? { travaux } : {}) }] }));
  for (const poste of POSTES_DU_LIEU) {
    const chef = chefDuPoste(get(), lieu, poste);
    if (!chef || chef.heros || chef.vacantDepuis !== undefined || !nombreDHommes(garde.effectif, poste)) continue;
    engagerEnFiche(get, set, garde.id, chef.id, { ...(chef.nom === undefined ? {} : { nom: chef.nom }), chef: poste });
  }
}

/** Engage en fiche, au siège du monde, un combattant du profil `ref`, sous les gabarits `gabarits`, dans la compagnie `id`, sous le nom `nom`, absent : le sien, et, dans sa réserve, d'où il vient (`homme`) ou le poste
 *  qu'il commande (`chef`) ; rend faux si le recrutement le refuse. */
export function engagerEnFiche(get: Get, set: Set, id: IdDeCompagnie, ref: HommeDuLieu['id'], { nom, gabarits, ...marque }: { nom?: string; gabarits?: GabaritApplique[] } & Pick<MembreDeLaReserve, 'homme' | 'chef'>): boolean {
  const avant = new Set(effectifDeLaCompagnie(get(), id).map((h) => h.id));
  const refus = jouerPourLIA(get, WORLD_STEP_OWNER, (actions) => actions.recruterLeHeros({ fiche: { ref, ...(gabarits && { gabarits }) } }, id));
  const recrue = effectifDeLaCompagnie(get(), id).find((h) => !avant.has(h.id));
  if (refus !== null || !recrue) return false;
  if (nom !== undefined) set((s: Jeu) => ecrireActeur(s, [recrue.id], (h) => ({ ...h, label: nom })));
  set((s: Jeu) => ({ compagnies: avecLaReserve(s.compagnies, id, (reserve) => reserve.map((m) => (m.heros.id === recrue.id ? { ...m, ...marque } : m))) }));
  return true;
}

/** Les hommes en nombre des compagnies `ids` de `s`, un combattant de chaque profil aux faces de sa graine, et combien il en vaut. */
export const hommesEnNombre = (s: Pick<Jeu, 'compagnies'>, ids: readonly IdDeCompagnie[], cat: Catalogue): { homme: Combatant; nombre: number }[] =>
  ids.flatMap((id) => troupesDe(compagnieParId(s, id)?.effectif)).map(({ id: ref, nombre }) => ({ homme: spawnEnemy({ ref }, ref, undefined, sourceDeLaGraine, undefined, cat), nombre }));

/** Le plateau tient-il chaque homme des camps `camps` : aucun ne passe `hommesAuPlateau`, au-delà de quoi la rencontre se résout en Puissance, ni n'est celui du groupe à la tête
 *  d'hommes en nombre, qui n'ont pas de place parmi ses héros. PUR. */
const tiennentAuPlateau = (s: Jeu & Partial<CatalogueDeLaPartie>, camps: readonly (readonly Compagnie[])[]): boolean => {
  const { hommesAuPlateau } = valeursDeLEscarmouche(catalogueDu(s));
  return camps.every((camp) => camp.reduce((n, c) => n + nombreDHommes(c.effectif) + membresDebout(s, c.id).length, 0) <= hommesAuPlateau)
    && !camps.flat().some((c) => c.id === s.compagnieDuGroupe && nombreDHommes(c.effectif) > 0);
};

/** Engage en fiches, au siège du monde, les hommes en nombre de chaque compagnie de `camps`, si le plateau les tient (`tiennentAuPlateau`) ; un homme que le recrutement refuse y reste en nombre. */
export function engagerAuPlateau(get: Get, set: Set, camps: readonly (readonly IdDeCompagnie[])[]): void {
  if (!tiennentAuPlateau(get(), camps.map((camp) => camp.flatMap((id) => compagnieParId(get(), id) ?? [])))) return;
  for (const id of camps.flat()) {
    for (const { nombre, ...homme } of troupesDe(compagnieParId(get(), id)?.effectif)) {
      for (let i = 0; i < nombre; i++) {
        if (!engagerEnFiche(get, set, id, homme.id, { homme })) continue;
        changerLaCompagnie(set, id, (c) => ({ ...c, effectif: avecLesHommes(c.effectif!, homme, -1) }));
      }
    }
  }
}

/** Les hommes de l'effectif d'un lieu que garde la compagnie `c` : ceux en nombre, et ses membres vivants qui en viennent
 *  (`MembreDeLaReserve.homme`). PUR. */
const hommesDuLieu = (c: Compagnie): EffectifDuLieu =>
  c.reserve.reduce((e, { heros, homme }) => (homme && !heros.dead ? avecLesHommes(e, homme, 1) : e), c.effectif ?? {});

/** La faction `faction` compte-t-elle des hommes à un lieu de la carte (`postesDeLaFaction`). PUR. */
export const compteLesSiens = (s: EtatDesGardes, faction: Id<'faction'> | undefined): boolean =>
  !!s.worldMap?.places.some((p) => postesDeLaFaction(s, faction, p.id).length > 0);

/** Le lieu où la faction `faction` compte les siens (`postesDeLaFaction`), le plus proche de `depuis` par les routes, lui
 *  compris (`lieuxParDistance`), hors de `sauf` et d'un autre qu'un siège enferme (`estEnferme`) ; `undefined` : aucun. PUR. */
export const refugeDe = (s: EtatDesGardes, faction: Id<'faction'> | undefined, depuis: IdDeLieu, sauf?: IdDeLieu): IdDeLieu | undefined =>
  (faction === undefined || !s.worldMap ? undefined : lieuxParDistance(s.worldMap, depuis).find((l) => l !== sauf && (l === depuis || !estEnferme(s, l)) && postesDeLaFaction(s, faction, l).length > 0));

/** Les hommes `hommes` de la faction `faction`, chacun à son poste au lieu `lieu` si elle l'y compte, sinon au premier des
 *  siens. PUR. */
const aLeurPoste = (s: EtatDesGardes, faction: Id<'faction'> | undefined, lieu: IdDeLieu, hommes: EffectifDuLieu): EffectifDuLieu => {
  const postes = postesDeLaFaction(s, faction, lieu);
  return troupesDe(hommes).reduce<EffectifDuLieu>((x, { poste, id, nombre }) => avecLesHommes(x, { poste: postes.includes(poste) ? poste : postes[0], id }, nombre), {});
};

/** Le lieu de sa faction le plus proche de la compagnie `c` (`refugeDe`) compte ses morts `morts` parmi les hommes à
 *  remplacer (`EtatDesPostes.manquants`), hors de sa milice, que nul ne remplace. */
export function compterLesMorts(get: Get, set: Set, c: Compagnie, morts: EffectifDuLieu): void {
  const s = get();
  const { milice: _milice, ...siens } = morts;
  const depuis = c.position?.lieu ?? s.tourDeCampagne?.trajets[c.id]?.vers.lieu;
  if (depuis === undefined || nombreDHommes(siens) === 0) return;
  const lieu = refugeDe(s, c.faction, depuis);
  if (lieu !== undefined) ecrireLesManquants(get, set, lieu, (morts) => reunis(morts, aLeurPoste(s, c.faction, lieu, siens)));
}

/** Les morts en fiches des membres `membres` d'une compagnie venus de l'effectif d'un lieu. PUR. */
export const mortsEnFiches = (membres: Compagnie['reserve']): EffectifDuLieu =>
  membres.reduce<EffectifDuLieu>((e, { heros, homme }) => (homme && heros.dead ? avecLesHommes(e, homme, 1) : e), {});

/** Les hommes `hommes` de la faction `faction`, partis de `depuis`, rejoignent le plus proche par les routes, `depuis`
 *  compris (`refugeDe`), des lieux où elle compte les siens, hors du fief `sauf`, chacun à son poste (`aLeurPoste`) ; rend ce lieu, `undefined` : aucun, ils se dispersent (`disperser`). Valeur maison : la route ne se joue pas. */
export function rejoindreUnLieu(get: Get, set: Set, faction: Id<'faction'> | undefined, depuis: IdDeLieu, hommes: EffectifDuLieu, sauf?: IdDeLieu): IdDeLieu | undefined {
  const s = get();
  const lieu = refugeDe(s, faction, depuis, sauf);
  if (lieu !== undefined) ecrireLEffectif(get, set, lieu, (e) => reunis(e, aLeurPoste(s, faction, lieu, hommes)));
  else disperser(get, set, faction, depuis, hommes);
  return lieu;
}

/** Les soldats de `hommes`, de la faction `faction`, sont sans maître au lieu `lieu` : notés au tour (`TourDeCampagne.disperses`), ils se feront brigands à sa clôture si les siens
 *  désertent (`ReglageDuTour.deserteurs`), sans faction, ils le font aussi ; sinon, et la milice et le Guet, ils quittent le jeu. AA 09 l.11 ; MyEdO/game#7713 */
export function disperser(get: Get, set: Set, faction: Id<'faction'> | undefined, lieu: IdDeLieu, hommes: EffectifDuLieu): void {
  const { tourDeCampagne: tour, reglageDuTour } = get();
  const soldats = auxPostes(hommes, ['garnison']);
  if (!tour || !regle('pays-qui-souffre', catalogueDu(get())) || !(faction === undefined ? reglageDuTour?.deserteurs : reglageDuTour?.deserteurs?.de.includes(faction)) || nombreDHommes(soldats) === 0) return;
  set({ tourDeCampagne: { ...tour, disperses: [...tour.disperses ?? [], { lieu, hommes: soldats }] } });
}

/** Ce que devient une garnison dont le lieu est tombé : ses hommes repliés, leur refuge, absent : dispersés, et ceux qui sont pris. */
export interface GarnisonChassee { readonly hommes: number; readonly refuge: IdDeLieu | undefined; readonly pris: readonly LotDePrisonniers[] }

/** La garde `id` d'un lieu quitte la partie, sa rencontre finie : le lieu gardé, tous ses hommes y rentrent, ceux des travaux y retournent, moins les morts (`Compagnie.travaux`) ; le lieu passé à
 *  une autre faction, la milice et le Guet y restent, au service de qui le tient, et la garnison rejoint un lieu de sa faction
 *  (`rejoindreUnLieu`), sans faction se disperse et ne se rend pas, son chef avec elle, redevenu un homme. `captifs` : les vainqueurs font des prisonniers ; la garnison d'un lieu clos (`enceinteDuLieu`), ou sans refuge, se rend
 *  avec son chef, et d'un lieu ouvert, ceux qui sont à terre (`LotDePrisonniers`). Le poste d'un chef mort est vacant (`viderLePoste`), ses morts sont à remplacer
 *  (`compterLesMorts`), et les complices qu'on y avait partent avec elle. Rend la garnison chassée, s'il y en a une. ADE II 29 l.15 ; MyEdO/game#7707 */
export function rendreLaGarde(get: Get, set: Set, id: IdDeCompagnie, captifs: boolean): GarnisonChassee | undefined {
  const garde = garanti(compagnieParId(get(), id), id, 'garde du lieu');
  const { lieu } = garanti(garde.position, id, 'lieu de la garde');
  const { faction, sert } = garde;
  const rentres = hommesDuLieu(garde);
  const debout = new Set(membresDebout(get(), id).map((h) => h.id));
  const chefs = garde.reserve.flatMap((m) => (m.chef ? [{ poste: m.chef, heros: m.heros }] : []));
  const membres = new Set<string>(garde.reserve.map((m) => m.heros.id));
  set((s: Jeu) => ({ compagnies: s.compagnies.filter((c) => c.id !== id), possessions: s.possessions.filter((p) => !membres.has(p.ownerId)) }));
  for (const { poste, heros } of chefs) if (heros.dead) viderLePoste(get, set, lieu, poste, true);
  compterLesMorts(get, set, garde, mortsEnFiches(garde.reserve));
  const conserve = faction === undefined ? enseigneDeLaGarde(get(), lieu)?.sert === sert : factionDuTenant(get(), lieu) === faction;
  const capitaine = conserve ? undefined : chefs.find((c) => c.poste === 'garnison' && !c.heros.dead)?.heros;
  if (conserve || (!capitaine && nombreDHommes(rentres, 'garnison') === 0)) {
    ecrireLEffectif(get, set, lieu, (e) => reunis(e, rentres));
    if (conserve) for (const [travail, equipe] of Object.entries(garde.travaux ?? {})) for (const { nombre, ...homme } of troupesDe(equipe)) {
      const restent = troupesDe(placeById(get().worldMap!, lieu)?.effectif).find((x) => x.poste === homme.poste && x.id === homme.id)?.nombre ?? 0;
      mettreAuTravail(get, set, lieu, travail, homme, Math.min(nombre, restent));
    }
    return undefined;
  }
  ecrireLEffectif(get, set, lieu, (e) => reunis(e, auxPostes(rentres, ['guet', 'milice'])));
  ecrireAuLieu(get, set, 'postesDesLieux', lieu, (e) => e && (({ complices: _complices, solde: _solde, ...reste }) => reste)(e));
  const garnison = auxPostes(rentres, ['garnison']);
  const seRend = enceinteDuLieu(get(), placeById(get().worldMap!, lieu)) !== undefined || refugeDe(get(), faction, lieu) === undefined;
  const aTerre = garde.reserve.reduce<EffectifDuLieu>((e, { heros, homme }) => (homme?.poste === 'garnison' && !heros.dead && !debout.has(heros.id) ? avecLesHommes(e, homme, 1) : e), {});
  const pris = !captifs || faction === undefined ? {} : seRend ? garnison : aTerre;
  const lot = (hommes: EffectifDuLieu, chef?: LotDePrisonniers['chef']): LotDePrisonniers[] =>
    (faction === undefined || nombreDHommes(hommes) === 0 ? [] : [{ id: get().forgerUnId('prisonniers'), faction: { id: faction }, depuis: get().gameTime, hommes, ...(chef ? { chef } : {}) }]);
  const seul: EffectifDuLieu = capitaine ? avecLesHommes({}, { poste: 'garnison', id: garanti(chefDuPoste(get(), lieu, 'garnison'), lieu, 'chef de la garnison').id }, 1) : {};
  const chefPris = capitaine !== undefined && faction !== undefined && captifs && (seRend || !debout.has(capitaine.id));
  const vie = chefDuPoste(get(), lieu, 'garnison')?.vie;
  const lots = [...(chefPris ? lot(seul, { lieu, poste: 'garnison', nom: capitaine.label, ...(vie ? { vie } : {}) }) : []), ...lot(pris)];
  if (lots.length) ecrireLesPrisonniers(get, set, lieu, (l) => [...l, ...lots]);
  const replies = reunis(manquantsEntre(garnison, pris), chefPris ? {} : seul);
  const hommes = nombreDHommes(replies);
  return { hommes, refuge: hommes > 0 ? rejoindreUnLieu(get, set, faction, lieu, replies) : undefined, pris: lots };
}

/** Le chef `chef`, de la faction `faction`, revient à son poste : si les siens tiennent encore le lieu et qu'un héros ne l'a pas pris, il le reprend, et l'homme qui lui
 *  a succédé rentre dans le rang ; faux : sa place n'est plus à lui. MyEdO/game#7707 */
export function reprendreSonPoste(get: Get, set: Set, faction: Id<'faction'>, { lieu, poste, nom, vie }: NonNullable<LotDePrisonniers['chef']>): boolean {
  const s = get();
  const chef = chefDuPoste(s, lieu, poste);
  if (!chef || chef.heros || factionDuTenant(s, lieu) !== faction) return false;
  nommerLeChef(get, set, lieu, poste, { id: chef.id, nom, ...(vie ? { vie } : {}) });
  if (chef.vacantDepuis === undefined) ecrireLEffectif(get, set, lieu, (e) => avecLesHommes(e, { poste, id: (e[poste]?.[0] ?? chef).id }, 1));
  return true;
}

/** Les hommes de la compagnie `c`, qui se dissout, rentrent à un lieu de sa faction (`rejoindreUnLieu`), de sa position ou
 *  du bout `vers` de sa route ; vaincue, à un autre que celui de sa défaite ; franche, ils se dispersent. */
export function rentrerAuLieu(get: Get, set: Set, c: Compagnie, vers: IdDeLieu | undefined): void {
  compterLesMorts(get, set, c, mortsEnFiches(c.reserve));
  const hommes = hommesDuLieu(c);
  const depuis = c.position?.lieu ?? vers;
  if (depuis !== undefined && nombreDHommes(hommes) > 0) rejoindreUnLieu(get, set, c.franche ? undefined : c.faction, depuis, hommes, c.vaincue ? depuis : undefined);
}

/** Les hommes où la compagnie `c` prend les siens : ceux de sa faction au lieu où elle se tient (`postesDeLaFaction`), hors
 *  d'un poste qui attend un chef, où nul ne donne l'ordre de partir, dont le chef la tient pour rivale (`estRival`), ou qui refuse de servir (`postesRefuses`) ; `undefined` : ce lieu ne les compte pas, ou une compagnie franche, dont les hommes sont à elle. PUR. */
function effectifAMobiliser(s: EtatDesGardes, c: Pick<Compagnie, 'faction' | 'position' | 'franche'> & { readonly id?: IdDeCompagnie }): EffectifDuLieu | undefined {
  if (!c.position || !s.worldMap || c.franche) return undefined;
  const postes = postesDeLaFaction(s, c.faction, c.position.lieu);
  const { lieu } = c.position;
  const refusent = postesRefuses(s, lieu);
  const obeit = (p: PosteDuLieu) => chefDuPoste(s, lieu, p)?.vacantDepuis === undefined && !chefRival(s, lieu, p, c.id) && !refusent.includes(p);
  return postes.length ? auxPostes(placeById(s.worldMap, lieu)!.effectif!, postes.filter(obeit)) : undefined;
}

/** Le chef du poste `poste` du lieu `lieu` tient-il la compagnie `id` pour rivale : ses hommes ne lui obéissent pas. PUR. */
const chefRival = (s: EtatDesGardes, lieu: IdDeLieu, poste: PosteDuLieu, id: IdDeCompagnie | undefined): boolean =>
  id !== undefined && estRival(chefDuPoste(s, lieu, poste)?.vie, id, catalogueDu(s));

/** Le nombre d'hommes que le lieu où se tient la compagnie `c` peut encore lui donner ; `Infinity` : ce lieu ne compte
 *  pas les siens. PUR. */
export function hommesAMobiliser(s: EtatDesGardes, c: Pick<Compagnie, 'faction' | 'position' | 'franche'> & { readonly id?: IdDeCompagnie }): number {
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

/** Mobilise en nombre, dans la compagnie `id`, jusqu'à `troupe` soldats de la garnison de son lieu, à la part
 *  `garnison-mobilisable-pct` au plus ; rien où ce lieu ne compte pas les siens. */
export function mobiliserLaTroupe(get: Get, set: Set, id: IdDeCompagnie, troupe: number): void {
  const c = garanti(compagnieParId(get(), id), id, 'compagnie de la troupe');
  const garnison = auxPostes(effectifAMobiliser(get(), c) ?? {}, ['garnison']);
  let reste = Math.min(troupe, Math.floor((nombreDHommes(garnison) * regle('garnison-mobilisable-pct', catalogueDu(get()))) / 100));
  for (const { nombre, ...homme } of troupesDe(garnison)) {
    const pris = Math.min(reste, nombre);
    if (pris === 0) break;
    reste -= pris;
    deplacerDesHommes(get, set, id, { lieu: c.position!.lieu, homme }, { homme }, pris);
  }
}

/** Où des hommes se comptent : au poste `homme.poste` du lieu `lieu`, ou au travail `travail` où ce poste les a mis ; ou, sans lieu, dans les rangs d'une compagnie, où leur
 *  poste est celui qu'ils retrouveront ; ou parmi les inscrits du navire de campagne, au rôle `role`. */
type Rang = { readonly lieu?: IdDeLieu; readonly homme: HommeDuLieu; readonly travail?: undefined } | { readonly lieu: IdDeLieu; readonly homme: HommeDuLieu; readonly travail: Id<'travail'> } | { readonly role: Id<'crewRole'> };

/** Écrit que `nombre` hommes passent de `de` à `vers`, un rang sans lieu étant celui de la compagnie `id`. */
function deplacerDesHommes(get: Get, set: Set, id: IdDeCompagnie, de: Rang, vers: Rang, nombre: number): void {
  for (const [rang, n] of [[de, -nombre], [vers, nombre]] as const) {
    if ('role' in rang) {
      get().ecrireAuJournal(applyVesselCrewLoss(get, set, -n, { role: rang.role, registre: 'crew' }, n > 0 ? 'recrue' : 'congedie').applique);
      continue;
    }
    const { lieu, homme } = rang;
    if (rang.travail !== undefined) ecrireLEquipe(get, set, rang.lieu, rang.travail, (e) => avecLesHommes(e, homme, n));
    else if (lieu !== undefined) ecrireLEffectif(get, set, lieu, (e) => avecLesHommes(e, homme, n));
    else changerLaCompagnie(set, id, (c) => ({ ...c, effectif: avecLesHommes(c.effectif ?? {}, homme, n) }));
  }
}

/** Le bout d'une affectation : un poste, au lieu qu'il nomme, ou, sans lieu, dans les rangs de la compagnie ; un travail de défense
 *  de ce lieu, où ce poste met ses hommes ; ou un rôle de l'équipage salarié du navire de campagne. */
type BoutDAffectation =
  | { readonly lieu?: IdDeLieu; readonly poste: PosteDuLieu; readonly travail?: undefined; readonly role?: undefined }
  | { readonly lieu: IdDeLieu; readonly poste: PosteDuLieu; readonly travail: Id<'travail'>; readonly role?: undefined }
  | { readonly role: Id<'crewRole'>; readonly lieu?: undefined; readonly poste?: undefined; readonly travail?: undefined };

/** L'affectation que donne une compagnie : `nombre` hommes du profil `profil`, de `de` à `vers`. */
export interface Affectation {
  readonly profil: HommeDuLieu['id'];
  readonly nombre: number;
  readonly de: BoutDAffectation;
  readonly vers: BoutDAffectation;
}

/** Ce qui refuse à la compagnie `c` l'affectation `a` où un bout est un rôle de l'équipage : le navire n'est pas avec elle ; un rôle
 *  dont ce n'est pas le métier (`CrewRoleData.profil`), ou, à l'embauche, sans solde ; un départ de lieu que le bord ne peut loger
 *  (`postesRecrutables`) ; `null` : le bord les prend et les rend. PUR. MDG 54 l.21 ; MDG 77 l.11-20 */
function refusDuBord(s: Jeu & CatalogueDeLaPartie, c: Compagnie, a: Affectation): RaisonDuRefus | null {
  const roles = [a.de, a.vers].flatMap(({ role }) => (role === undefined ? [] : [garanti(entreeDe('crewRoles', role, s.catalogue), role, 'rôle d’équipage')]));
  if (!roles.length) return null;
  if (c.id !== s.compagnieDuGroupe || !s.vessel || navireAmarreAilleurs(s)) return { motif: 'navireLoinDeLaCompagnie', compagnie: dataLabel(c.label) };
  const etranger = roles.find((r) => r.profil.id !== a.profil);
  if (etranger) return { motif: 'roleHorsDuProfil', role: { id: etranger.id } };
  if (a.vers.role !== undefined && !soldeDuRole(roles[roles.length - 1], s.catalogue)) return { motif: 'roleSansSolde', role: { id: a.vers.role } };
  return a.vers.role !== undefined && a.de.lieu !== undefined && postesRecrutables(s, s.catalogue) < a.nombre ? { motif: 'equipageComplet' } : null;
}

/** Ce qui refuse l'affectation `a` où un bout est un travail : l'autre bout n'est pas le même poste du même lieu ; un travail qui ne s'y fait
 *  pas (`seFaitAuLieu`), ou qui est fini ; plus de bras qu'il n'en occupe par jour ; `null` : les hommes y vont, ou en reviennent. PUR. EERC 103 l.13, l.39 */
function refusDuTravail(s: Jeu & CatalogueDeLaPartie, { de, vers, nombre }: Affectation): RaisonDuRefus | null {
  if (de.travail === undefined && vers.travail === undefined) return null;
  if (de.lieu !== vers.lieu || de.poste !== vers.poste || de.travail === vers.travail) return { motif: 'travailAuLieu' };
  if (vers.travail === undefined) return null;
  const travail = garanti(entreeDe('massBattleTravaux', vers.travail, s.catalogue), vers.travail, 'travail'), { journees, parJour = Infinity } = travail;
  const chantier = s.postesDesLieux[vers.lieu]?.travaux?.[vers.travail];
  const pasIci = refusDuTravailAuLieu(s, vers.lieu, travail);
  if (pasIci) return pasIci;
  if ((chantier?.journees ?? 0) >= journees) return { motif: 'travailFini', travail: { id: vers.travail } };
  const places = parJour - nombreDHommes(chantier?.equipe);
  return places < nombre ? { motif: 'equipeComplete', travail: { id: vers.travail }, places } : null;
}

/** Combien d'hommes du profil `profil` sont en armes au bout `{ lieu, poste, travail }` : au travail où les a mis le poste, au poste du lieu, ou, sans lieu,
 *  dans les rangs de la compagnie `c` ; `aLaRecolte`, où la milice va en toute saison. PUR. MSRC 40 l.267 */
function auPoste(s: Jeu & CatalogueDeLaPartie, c: Compagnie, profil: HommeDuLieu['id'], { lieu, poste, travail }: Exclude<BoutDAffectation, { role: Id<'crewRole'> }>, aLaRecolte: boolean): number {
  if (travail !== undefined) return troupesDe(s.postesDesLieux[lieu]?.travaux?.[travail]?.equipe).find((t) => t.poste === poste && t.id === profil)?.nombre ?? 0;
  const source = (lieu === undefined ? c.effectif : placeById(s.worldMap!, lieu)?.effectif) ?? {};
  return troupesDe(aLaRecolte ? source : effectifEnArmes(source, currentSeason(s.gameTime, catalogueDu(s)), catalogueDu(s))).find((t) => t.poste === poste && t.id === profil)?.nombre ?? 0;
}

/** Ce qui refuse l'affectation `a` à la compagnie `id` : en combat, sous une rencontre révélée, inconnue, en route ou hors carte ; un lieu hors de la
 *  ville où elle se tient, ou dont elle n'est ni le tenant, elle ou l'un des siens, ni le chef du poste (`commandeLePoste`) ; la milice menée hors de son lieu, ou
 *  hors de ses saisons (`effectifEnArmes`) ; un Guet que le lieu n'a pas, ou d'une autre faction ; un poste dont le chef la tient pour rivale (`estRival`) ; un poste qui refuse de servir (`postesRefuses`), sauf à
 *  quitter un travail ; un rôle que le bord refuse (`refusDuBord`), un travail impossible (`refusDuTravail`) ; plus d'hommes que le poste
 *  n'en a ; `null` : elle les affecte. PUR. MSRC 40 l.267-269 ; MCLB 07 l.309 */
export function refusDAffecter(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, a: Affectation): RaisonDuRefus | null {
  const surPlace = compagnieAuLieu(s, id);
  if (surPlace.refus) return surPlace.refus;
  const { c, lieu: ici, carte } = surPlace;
  const compagnie = dataLabel(c.label);
  const { monde } = conditionCtxDe(s);
  const rangs = [a.de, a.vers].flatMap((bout) => (bout.lieu === undefined ? [] : [{ lieu: bout.lieu, poste: bout.poste }]));
  for (const { lieu, poste } of rangs) {
    if (!memeVille(monde!, lieu, ici) || !(tenantEnPersonne(s, lieu, c) || commandeLePoste(s, lieu, poste, c))) return { motif: 'lieuNonCommande', compagnie };
  }
  if ((!rangs.length && a.de.role === undefined && a.vers.role === undefined) || !Number.isInteger(a.nombre) || a.nombre < 1) return { motif: 'affectationVide' };
  if (a.vers.poste === 'milice' ? a.de.poste === 'garnison' : a.de.poste === 'milice' && a.vers.poste === 'garnison') return { motif: 'miliceAuLieu' };
  if ([a.de, a.vers].some((x) => x.poste === 'milice') && a.de.lieu !== a.vers.lieu) return { motif: 'miliceAuLieu' };
  for (const { lieu, poste } of [a.de, a.vers]) {
    const guet = lieu !== undefined && poste === 'guet' ? placeById(carte, lieu)?.guet : undefined;
    if (lieu !== undefined && poste === 'guet' && (!guet || (guet.faction && guet.faction.id !== c.faction))) return { motif: 'guetNonCommande' };
  }
  if (rangs.some(({ lieu, poste }) => chefRival(s, lieu, poste, id))) return { motif: 'chefRival' };
  if (a.de.lieu !== undefined && a.de.travail === undefined && postesRefuses(s, a.de.lieu).includes(a.de.poste)) return { motif: 'posteRefuseDeServir', poste: a.de.poste };
  const aLaRecolte = a.vers.travail !== undefined && entreeDe('massBattleTravaux', a.vers.travail, s.catalogue)?.recolte !== undefined;
  const hommes = a.de.role === undefined ? auPoste(s, c, a.profil, a.de, aLaRecolte) : (s.vessel?.crew ?? []).reduce((n, h) => n + (h.role === a.de.role ? h.count : 0), 0);
  return refusDuBord(s, c, a) ?? refusDuTravail(s, a) ?? (hommes < a.nombre ? { motif: 'hommesManquants', hommes } : null);
}

/** Le tenant du lieu `lieu` est-il la compagnie `c` elle-même, ou un de ses héros : elle commande ses hommes. PUR. */
export const tenantEnPersonne = (s: EtatDesGardes, lieu: IdDeLieu, c: Compagnie): boolean => {
  const tenant = tenantDe(s, { lieu });
  return tenant !== null && !('faction' in tenant) && tenantDeLaCompagnie(s, tenant, c);
};

/** Le chef du poste `poste` du lieu `lieu` est-il un héros de la compagnie `c`. PUR. */
export const commandeLePoste = (s: EtatDesGardes, lieu: IdDeLieu, poste: PosteDuLieu, c: Compagnie): boolean => {
  const chef = chefDuPoste(s, lieu, poste)?.heros;
  return !!chef && effectifDeLaCompagnie(s, c.id).some((h) => h.id === chef.id && !h.dead);
};

/** La compagnie `c` commande-t-elle le lieu `lieu` : elle ou l'un des siens le tient, ou un de ses héros y est le chef d'un poste. PUR. */
export const commandeLeLieu = (s: EtatDesGardes, lieu: IdDeLieu, c: Compagnie): boolean =>
  tenantEnPersonne(s, lieu, c) || POSTES_DU_LIEU.some((p) => commandeLePoste(s, lieu, p, c));

/** La compagnie `c` peut-elle rejoindre les hommes du lieu où elle se tient et s'y dissoudre : un lieu où sa faction compte
 *  les siens (`postesDeLaFaction`), qu'elle ne tient pas en propre ; ni le groupe, ni celle qui emploie l'un de ses héros,
 *  ni une compagnie franche ou cachée, ni celle qui attend un des siens aux mains de l'ennemi. PUR. */
export const peutRejoindreSonLieu = (s: EtatDesGardes, c: Compagnie): boolean =>
  c.id !== s.compagnieDuGroupe && !c.franche && !herosDuGroupeEmployes(s, c.id).length && !c.cachee && c.position !== null && !aDesCaptifs(s, c.id)
  && postesDeLaFaction(s, c.faction, c.position.lieu).length > 0 && !tenantEnPersonne(s, c.position.lieu, c);

/** Le poste où entre la compagnie `c` au lieu où elle se tient manque-t-il d'hommes : il en a moins qu'elle. PUR. */
export function comblerait(s: EtatDesGardes, c: Compagnie): boolean {
  if (!peutRejoindreSonLieu(s, c)) return false;
  const { lieu } = c.position!;
  return nombreDHommes(hommesDuLieuEntier(s, lieu), postesDeLaFaction(s, c.faction, lieu)[0]) < hommesDebout(s, c.id);
}

/** Les hommes vivants de la compagnie `c` entrent à l'effectif du lieu où elle se tient, où sa faction compte les siens ; un
 *  membre qui ne vient d'aucun effectif y est la recrue (`recrueDe`) de la première troupe de son poste, ou de ses morts à remplacer, et se disperse faute des deux ;
 *  rend leur nombre. */
export function rejoindreSonLieu(get: Get, set: Set, c: Compagnie): number {
  const s = get();
  const { lieu } = garanti(c.position, c.id, 'lieu de la compagnie qui rejoint');
  const [poste] = postesDeLaFaction(s, c.faction, lieu);
  const profil = (placeById(s.worldMap!, lieu)!.effectif?.[poste]?.[0] ?? s.postesDesLieux[lieu]?.manquants?.[poste]?.[0])?.id;
  const sansPoste = c.reserve.filter((m) => !m.homme && !m.heros.dead).length;
  const venus = hommesDuLieu(c);
  compterLesMorts(get, set, c, mortsEnFiches(c.reserve));
  const hommes = profil !== undefined && sansPoste > 0 ? avecLesHommes(venus, { poste, id: recrueDe(profil, catalogueDu(s)) }, sansPoste) : venus;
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
  const { renfortPct, creuxPct } = paliersDuGuet(catalogueDu(s));
  for (const postes of groupes.values()) {
    const part = (p: { hommes: number; complet: number }) => p.hommes / p.complet;
    const presse = [...postes].filter((p) => 100 * (p.hommes + 1) <= p.complet * renfortPct).sort((a, b) => b.delits - a.delits || part(a) - part(b))[0];
    const calme = [...postes].filter((p) => 100 * (p.hommes - 1) >= p.complet * creuxPct).sort((a, b) => a.delits - b.delits || part(b) - part(a))[0];
    if (!presse || !calme || presse.lieu === calme.lieu) continue;
    if (presse.delits === calme.delits && !(calme.hommes > calme.complet && presse.hommes < presse.complet)) continue;
    const { id } = garanti(placeById(s.worldMap, calme.lieu)!.effectif!.guet![0], calme.lieu, 'homme du Guet');
    const homme = { poste: 'guet' as const, id };
    ecrireLEffectif(get, set, calme.lieu, (e) => avecLesHommes(e, homme, -1));
    ecrireLEffectif(get, set, presse.lieu, (e) => avecLesHommes(e, homme, 1));
  }
}

/** Les actions que `creerActionsDeLaGarde` joue. */
export interface ActionsDeLaGarde {
  /** Affecte des hommes d'un lieu que la compagnie `compagnie` tient en propre, d'un poste à un autre, à un autre lieu de la
   *  même ville, dans ses rangs ou de ses rangs, et de même entre ces postes et les travaux de défense du lieu, ou les rôles de l'équipage salarié de son navire (`Affectation`, noyau/garde). Refus DIT (`refusDAffecter`). MyEdO/game#7672 */
  affecterDesHommes: (compagnie: IdDeCompagnie, affectation: Affectation) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  affecterDesHommes: { classe: 'invité', qui: 'compagnieArg0' },
} as const satisfies GestesDe<ActionsDeLaGarde>;

/** Les verbes des hommes d'un lieu. */
export function creerActionsDeLaGarde(get: Get, set: Set) {
  return {
    affecterDesHommes: (compagnie: IdDeCompagnie, a: Affectation) => {
      const refus = refusDAffecter(get(), compagnie, a);
      if (refus) return void refuserGeste(get, set, refus);
      const [de, vers] = [a.de, a.vers].map((bout): Rang => {
        if (bout.role !== undefined) return { role: bout.role };
        const homme = { poste: bout.poste, id: a.profil };
        if (bout.travail !== undefined) return { lieu: bout.lieu, homme, travail: bout.travail };
        return bout.lieu === undefined ? { homme } : { lieu: bout.lieu, homme };
      });
      deplacerDesHommes(get, set, compagnie, de, vers, a.nombre);
    },
  } satisfies FabriqueDuNoyau;
}

/** Retire `pertes` hommes en nombre aux compagnies `ids`, chacune dans leur ordre à concurrence des siens
 *  (`apresLesPertes`), morts à remplacer (`compterLesMorts`) ; rend ce que chacune a perdu. */
export function perdreDesHommes(get: Get, set: Set, ids: readonly IdDeCompagnie[], pertes: number): { compagnie: IdDeCompagnie; hommes: number }[] {
  let reste = pertes;
  return ids.flatMap((compagnie) => {
    const c = garanti(compagnieParId(get(), compagnie), compagnie, 'compagnie des pertes');
    const hommes = Math.min(reste, nombreDHommes(c.effectif));
    if (hommes === 0) return [];
    reste -= hommes;
    ecrireLesPertes(get, set, c, apresLesPertes(c.effectif!, hommes));
    return [{ compagnie, hommes }];
  });
}

/** Les hommes venus d'un lieu dans les compagnies `ids`, en nombre ou en fiche, qui sortent d'un combat contre `adverses` hommes : une part `aguerrissement-pct` de chaque
 *  troupe, arrondie au-dessus, monte d'un niveau (`montees`), au plus un homme par adversaire ; rend, par compagnie où il en monte, combien. Valeur maison.
 *  ADE II 27 l.27-28 ; MyEdO/game#7709 */
export function aguerrirLesSurvivants(get: Get, set: Set, ids: readonly IdDeCompagnie[], adverses: number): { compagnie: IdDeCompagnie; hommes: number }[] {
  const cat = catalogueDu(get());
  const part = regle('aguerrissement-pct', cat);
  let reste = adverses;
  return ids.flatMap((compagnie) => {
    const c = garanti(compagnieParId(get(), compagnie), compagnie, 'compagnie au combat');
    const montent = montees(hommesDuLieu(c), ({ nombre }) => Math.ceil((nombre * part) / 100), cat, reste);
    if (!montent.length) return [];
    const hommes = montent.reduce((n, m) => n + m.nombre, 0);
    reste -= hommes;
    changerLaCompagnie(set, compagnie, (x) => montent.reduce(avecLaMontee, x));
    return [{ compagnie, hommes }];
  });
}

/** La compagnie `c` après la montée `m` : ses hommes en nombre d'abord, puis ses membres vivants de ce profil (`MembreDeLaReserve.homme`). PUR. */
function avecLaMontee(c: Compagnie, m: Montee): Compagnie {
  const enNombre = Math.min(m.nombre, troupesDe(c.effectif).find((t) => t.poste === m.poste && t.id === m.id)?.nombre ?? 0);
  let enFiche = m.nombre - enNombre;
  return {
    ...c, ...(enNombre ? { effectif: apresLesMontees(c.effectif!, [{ ...m, nombre: enNombre }]) } : {}),
    reserve: c.reserve.map((x) => (!x.heros.dead && x.homme?.poste === m.poste && x.homme.id === m.id && enFiche-- > 0 ? { ...x, homme: { poste: m.poste, id: m.vers } } : x)),
  };
}

/** Un homme `homme` des rangs de la compagnie `id` meurt, à remplacer (`compterLesMorts`). */
export function perdreUnHomme(get: Get, set: Set, id: IdDeCompagnie, homme: HommeDuLieu): void {
  const c = garanti(compagnieParId(get(), id), id, 'compagnie du mort');
  ecrireLesPertes(get, set, c, avecLesHommes(c.effectif ?? {}, homme, -1));
}

/** Écrit les hommes `effectif` qui restent à la compagnie `c`, les autres morts et à remplacer (`compterLesMorts`). */
function ecrireLesPertes(get: Get, set: Set, c: Compagnie, effectif: EffectifDuLieu): void {
  changerLaCompagnie(set, c.id, (x) => ({ ...x, effectif }));
  compterLesMorts(get, set, c, manquantsEntre(c.effectif!, effectif));
}
