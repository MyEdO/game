/**
 * Tenue d'un porteur de dé par un siège, lue sur `s.net` (#1426).
 */
import type { Compagnie, Jeu, NetState, EtatObserve } from './etat';
import type { Intention } from './partie';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Combatant } from '../engine/types';
import { isOutOfAction } from '../engine/poseDesEtats';
import { effetAgissant } from '../engine/suspension';
import { catalogueDu } from '../engine/catalogueDu';
import type { IdDeCompagnie } from './designations';
import { estMembreHorsGroupe, inBattleId, porteurParId, possessionEnJeu } from './monde/combatants';
import { adverseAuGroupe, campOf } from '../engine/relations';
import {
  avecLaCompagnie,
  compagnieDeTenue,
  compagnieParId,
  compagnieTenante,
  detachesDeLaCompagnie,
  effectifDeLaCompagnie,
  placeDuHeros,
  refusDeLaTenue,
  avecLesDrapeauxDeLaPartie,
  compagniesDuParticipant,
  participantDeLaCompagnie,
  placeDuPorteur,
} from './compagnies';
import { estAuMonde } from './pendings/cascade';
import {
  inscrireLeNouveauParticipant,
  PARTICIPANT_LOCAL,
  participantDuSiege,
  participantsConnus,
  sansParticipantDuSiege,
  siegeDuParticipant,
  type IdParticipantDeCampagne,
} from './participantsDeCampagne';
import { t } from '../i18n';
import type { NomDeDonnee } from '../i18n/playerText';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { dataLabel } from '../data/schemas/dataLabel';

/**
 * Le réseau après la FERMETURE définitive d'un siège : ses héros et ses emplacements reviennent à l'hôte
 * (siège 0), chaque héros à son rang (`net.rangs`), son participant quitte la table, ses compagnies avec lui (`siegeDeLaCompagnie`), et s'il
 * portait le rôle MJ, le rôle tombe — `gmSeat` ne désigne jamais un siège absent,
 * sans quoi `pilotedByHuman` rendrait les ennemis à personne. Tout hôte coop l'applique au départ d'un siège.
 */
export function fermerLeSiege(net: NetState, seat: number): NetState {
  const seatNames = { ...net.seatNames };
  delete seatNames[seat];
  const presence = { ...net.presence };
  delete presence[seat];
  const ownership = Object.fromEntries(Object.entries(net.ownership).map(([h, s]) => [h, s === seat ? 0 : s]));
  return {
    ...sansParticipantDuSiege(net, seat), seatNames, presence, ownership,
    slots: net.slots.map((s) => (s === seat ? 0 : s)), gmSeat: net.gmSeat === seat ? undefined : net.gmSeat,
  };
}

/** Le nom d'un siège de coop : celui que le joueur a donné, sinon « Hôte » (siège 0) ou « Joueur n » (#1906) —
 *  SOURCE UNIQUE, jamais « L'hôte » pour un invité. Minteur de `NomDeDonnee` (#6853). */
export function nomDuSiege(net: Pick<NetState, 'seatNames'>, seat: number): NomDeDonnee {
  const donne = net.seatNames[seat];
  if (donne !== undefined) return dataLabel(donne);
  // eslint-disable-next-line murs/marques -- #6853 : minteur de `NomDeDonnee` — le nom par défaut du siège tient la place du nom donné.
  return (seat === 0 ? t('party.seat.host') : t('party.seat.player', { n: seat + 1 })) as NomDeDonnee;
}

/** Un siège de la table tel qu'il se montre : son nom, s'il est le siège local, s'il se reconnecte. */
export interface SiegeDeLaTable {
  seat: number;
  nom: NomDeDonnee;
  moi: boolean;
  absent: boolean;
}

/** Les sièges de la table, dans l'ordre de leur numéro : les sièges nommés, et l'hôte (siège 0) TOUJOURS, nommé ou
 *  non (en solo, `seatNames` est vide, `initialNet`). Seuls ces sièges reçoivent un héros, un emplacement ou le rôle MJ. */
export function siegesDeLaTable(net: Pick<NetState, 'seatNames' | 'mySeat' | 'presence'>): SiegeDeLaTable[] {
  const seats = [...new Set([0, ...Object.keys(net.seatNames).map(Number)])].sort((a, b) => a - b);
  return seats.map((seat) => ({ seat, nom: nomDuSiege(net, seat), moi: seat === net.mySeat, absent: net.presence[seat] === 'absent' }));
}

/** Le siège attribué à ce héros (`net.ownership`), celui de son patron s'il est un Homme de main, l'hôte (siège 0)
 *  s'il n'en a aucun. LDB 75 l.11, CRB 101 l.17 */
export function siegeDuHeros(net: Pick<NetState, 'ownership'>, heros: Pick<Combatant, 'id' | 'patron'>): number {
  return net.ownership[heros.patron ?? heros.id] ?? 0;
}

/** Un EMPLACEMENT de l'écran d'équipe : son rang (0 à `tailleDuGroupe` − 1), le siège qui le remplit (`net.slots`), le héros
 *  qui l'occupe et le siège de ce héros (`siegeDuHeros`), qui peut différer de celui de l'emplacement après une
 *  réattribution. */
export interface Emplacement {
  rang: number;
  siege: number;
  heroId: string | null;
  proprietaire: number | null;
}

/** Ce que lisent les emplacements : le groupe, sa taille engagée, et le réseau qui porte les rangs, les sièges des
 *  emplacements et des héros. */
export interface GroupeAssis {
  net: Pick<NetState, 'rangs' | 'slots' | 'ownership'>;
  party: readonly Pick<Combatant, 'id' | 'patron'>[];
  tailleDuGroupe: number;
}

/** Les `tailleDuGroupe` emplacements du groupe, en solo comme en coop : chaque héros à son rang (`net.rangs`), un héros
 *  sans rang valide ou au rang déjà pris aux rangs vides, dans l'ordre de `party`. Un rang libéré reste vide. */
export function emplacementsDuGroupe(s: GroupeAssis): Emplacement[] {
  const occupants: (GroupeAssis['party'][number] | null)[] = Array.from({ length: s.tailleDuGroupe }, () => null);
  const sansRang: GroupeAssis['party'][number][] = [];
  for (const h of s.party) {
    const rang = s.net.rangs[h.id];
    if (rang !== undefined && rang >= 0 && rang < s.tailleDuGroupe && occupants[rang] === null) occupants[rang] = h;
    else sansRang.push(h);
  }
  for (const h of sansRang) {
    const vide = occupants.indexOf(null);
    if (vide >= 0) occupants[vide] = h;
  }
  return occupants.map((h, rang) => ({
    rang,
    siege: s.net.slots[rang] ?? 0,
    heroId: h?.id ?? null,
    proprietaire: h === null ? null : siegeDuHeros(s.net, h),
  }));
}

/** Le rang de chaque héros du groupe, tel que `emplacementsDuGroupe` le projette : ce qu'écrit tout geste de composition. */
export function rangsDuGroupe(s: GroupeAssis): Record<string, number> {
  return Object.fromEntries(emplacementsDuGroupe(s).flatMap((e) => (e.heroId === null ? [] : [[e.heroId, e.rang]])));
}

/** Le rang que reçoit un héros ajouté par `seat` : le premier emplacement vide de ce siège, sinon le premier vide ;
 *  `null` si le groupe est complet. */
export function rangDAjout(s: GroupeAssis, seat: number): number | null {
  const vides = emplacementsDuGroupe(s).filter((e) => e.heroId === null);
  return (vides.find((e) => e.siege === seat) ?? vides[0])?.rang ?? null;
}

/** Le refus de `siege` comme destinataire d'une attribution : un siège absent de la table (`siegesDeLaTable`). */
function refusDuSiegeInconnu(net: NetState, siege: number): RaisonDuRefus | null {
  return siegesDeLaTable(net).some((x) => x.seat === siege) ? null : { motif: 'siegeHorsDeLaTable' };
}

/** Le refus de `siege` comme place d'un participant : un siège absent de la table, ou en cours de reconnexion. */
const refusDuSiegeInconnuOuAbsent = (net: NetState, siege: number): RaisonDuRefus | null =>
  refusDuSiegeInconnu(net, siege) ?? (net.presence[siege] === 'absent' ? { motif: 'siegeEnReconnexion' } : null);

/** Le refus d'attribuer le héros `heroId` au siège `siege` : un héros hors du groupe, un Homme de main (le siège de son
 *  patron le tient, `siegeDuHeros`), un siège hors de la table ; `null` s'il s'attribue. */
export function refusDAttribuerLeHeros(net: NetState, party: GroupeAssis['party'], heroId: string, siege: number): RaisonDuRefus | null {
  const heros = party.find((h) => h.id === heroId);
  if (!heros) return { motif: 'herosAbsentDuGroupe' };
  if (heros.patron !== undefined) return { motif: 'hommeDeMainSuitSonPatron' };
  return refusDuSiegeInconnu(net, siege);
}

/** Le refus de poser le rôle MJ au siège `siege` (`null` : l'IA, toujours permise) : un siège hors de la table. */
export function refusDuSiegeMJ(net: NetState, siege: number | null): RaisonDuRefus | null {
  return siege === null ? null : refusDuSiegeInconnu(net, siege);
}

/** Le groupe assis d'une table : son réseau entier, dont la table de ses sièges (`siegesDeLaTable`). */
type GroupeALaTable = GroupeAssis & { net: NetState };

/** Le refus d'attribuer l'emplacement `rang` au siège `siege` : un rang hors des emplacements, un emplacement occupé
 *  (`emplacementsDuGroupe`), un siège hors de la table ; `null` s'il s'attribue. */
export function refusDAttribuerLEmplacement(s: GroupeALaTable, rang: number, siege: number): RaisonDuRefus | null {
  if (!Number.isInteger(rang) || rang < 0 || rang >= s.tailleDuGroupe) return { motif: 'emplacementInconnu' };
  if (emplacementsDuGroupe(s)[rang]?.heroId) return { motif: 'emplacementOccupe' };
  return refusDuSiegeInconnu(s.net, siege);
}

/** Le réseau après l'attribution du héros `heroId` au siège `seat` (lobby) : décidée par l'hôte seul, refusée par
 *  `refusDAttribuerLeHeros`, sinon `net` inchangé. */
export function attribuerLeHeros(net: NetState, party: GroupeAssis['party'], heroId: string, seat: number): NetState {
  if (net.mode !== 'hote' || refusDAttribuerLeHeros(net, party, heroId, seat)) return net;
  return { ...net, ownership: { ...net.ownership, [heroId]: seat } };
}

/** Ce que lit l'attribution d'une compagnie : le réseau et ses participants, les compagnies et ce que tient l'IA (`compagnieTenante`). */
type CompagniesALaTable = Pick<Jeu, 'net' | 'flags' | 'participantsDeCampagne' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'>;

/** La bande d'un joueur : son participant, son siège (celui du monde s'il n'est pas à la table) et sa compagnie en jeu, celle
 *  du groupe, sinon la première qu'il tient (`compagniesDuParticipant`). */
export interface BandeDUnJoueur { participant: IdParticipantDeCampagne; siege: number; compagnie: IdDeCompagnie }

/** Les bandes des joueurs de `s`, une par participant qui tient une compagnie, celle du groupe comprise, dans l'ordre des
 *  participants. PUR. MyEdO/game#5325 */
export function bandesDesJoueurs(s: Pick<Jeu, 'net' | 'compagnies' | 'compagnieDuGroupe'>): BandeDUnJoueur[] {
  const duGroupe = participantDeLaCompagnie(s, s.compagnieDuGroupe);
  const participants = new Set([duGroupe, ...s.compagnies.flatMap((c) => (c.participant === undefined ? [] : [c.participant])), PARTICIPANT_LOCAL]);
  return [...participants].sort((a, b) => a - b).flatMap((participant) => {
    const compagnie = participant === duGroupe ? s.compagnieDuGroupe : compagniesDuParticipant(s, participant)[0]?.id;
    return compagnie === undefined ? [] : [{ participant, siege: siegeDuParticipant(s.net, participant) ?? worldSeat(s), compagnie }];
  });
}

/** Les drapeaux de la bande de compagnie `compagnie` : ceux de la partie si elle est au groupe, sinon les siens. PUR. */
export const drapeauxDeLaBande = (s: Pick<Jeu, 'flags' | 'compagnies' | 'compagnieDuGroupe'>, compagnie: IdDeCompagnie): Jeu['flags'] =>
  (compagnie === s.compagnieDuGroupe ? s.flags : compagnieParId(s, compagnie)?.flags ?? {});

/** Le refus d'attribuer la compagnie `id` au siège `siege` (`null` : la rendre au siège du monde) : une compagnie
 *  inconnue, celle du groupe (chacun de ses héros a son siège, `siegeDuHeros`), une compagnie tenue par l'IA
 *  (`compagnieTenante`), le siège du monde (`worldSeat`, que `null` désigne), un siège hors de la table ou en
 *  reconnexion ; `null` si elle s'attribue. MyEdO/game#5221 */
export function refusDAttribuerLaCompagnie(s: CompagniesALaTable, id: IdDeCompagnie, siege: number | null): RaisonDuRefus | null {
  if (!compagnieParId(s, id)) return { motif: 'compagnieHorsDeLaPartie' };
  if (id === s.compagnieDuGroupe) return { motif: 'compagnieDuGroupe' };
  const tenue = refusDeLaTenue(compagnieTenante(s, id));
  if (tenue || siege === null) return tenue;
  if (siege === worldSeat(s)) return { motif: 'siegeDuMonde' };
  return refusDuSiegeInconnuOuAbsent(s.net, siege);
}

/** Le patch de l'attribution de la compagnie `id` au participant du siège `siege`, inscrit à la campagne s'il n'en porte
 *  aucun (`inscrireLeNouveauParticipant`), ou de son retour au siège du monde (`null`) ; la première compagnie d'un
 *  joueur hérite des drapeaux de la bande qu'elle quitte (`avecLesDrapeauxDeLaPartie`) : décidée par l'hôte seul, refusée par `refusDAttribuerLaCompagnie`, sinon vide. MyEdO/game#5221 ; MyEdO/game#6355 ;
 *  MyEdO/game#5325 */
export function attribuerLaCompagnie(s: CompagniesALaTable, id: IdDeCompagnie, siege: number | null): Partial<Pick<Jeu, 'net' | 'participantsDeCampagne' | 'compagnies'>> {
  if (s.net.mode !== 'hote' || refusDAttribuerLaCompagnie(s, id, siege)) return {};
  const inscription = siege === null ? undefined : inscrireLeNouveauParticipant(s, siege);
  const participant = siege === null ? undefined : inscription?.participantId ?? participantDuSiege(s, siege);
  const premiere = participant !== undefined && s.compagnies.every((c) => c.participant !== participant);
  const ancien = participantDeLaCompagnie(s, id);
  const quittee = premiere ? bandesDesJoueurs(s).find((b) => b.participant === ancien) : undefined;
  return {
    ...inscription?.patch,
    compagnies: avecLaCompagnie(s.compagnies, id, ({ participant: _ancien, ...c }) => {
      const tenue = { ...c, ...(participant === undefined ? {} : { participant }) };
      return quittee ? avecLesDrapeauxDeLaPartie(tenue, drapeauxDeLaBande(s, quittee.compagnie)) : tenue;
    }),
  };
}

/** Le siège du participant (`Compagnie.participant`) qui tient la compagnie `id`, présent ou en reconnexion
 *  (`siegeDuParticipant`) ; `undefined` : aucun ne la tient à la table. MyEdO/game#6355 */
function siegeDuTenant(s: Pick<Jeu, 'net' | 'compagnies'>, id: IdDeCompagnie): number | undefined {
  const participant = compagnieParId(s, id)?.participant;
  return participant === undefined ? undefined : siegeDuParticipant(s.net, participant);
}

/** Le siège qui tient la compagnie `id` : celui de son participant (`siegeDuTenant`), sinon le siège du monde
 *  (`worldSeat`). MyEdO/game#5221 ; MyEdO/game#6355 */
export const siegeDeLaCompagnie = (s: Pick<Jeu, 'net' | 'compagnies'>, id: IdDeCompagnie): number => siegeDuTenant(s, id) ?? worldSeat(s);

/** La compagnie `id` est-elle tenue par un siège : celle du groupe, ou celle d'un participant à la table
 *  (`siegeDuTenant`). MyEdO/game#5221, plan du lot B § « Choix de G2 » */
export const estTenueParUnSiege = (s: Pick<Jeu, 'net' | 'compagnies' | 'compagnieDuGroupe'>, id: IdDeCompagnie): boolean =>
  id === s.compagnieDuGroupe || siegeDuTenant(s, id) !== undefined;

/** Les sièges présents (`net.presence`), autres que celui du monde (`worldSeat`), qui tiennent une des compagnies
 *  `compagnies` d'une affaire de `s` (`siegeDeLaCompagnie`) ou un de leurs membres détachés (`detachesDeLaCompagnie`,
 *  `siegeDe`), dans l'ordre de leur numéro. PUR. MyEdO/game#5221 ; MyEdO/game#7015 */
export function siegesDeLaRencontre(s: Jeu, compagnies: readonly IdDeCompagnie[]): number[] {
  const detaches = compagnies.flatMap((id) => detachesDeLaCompagnie(s, id));
  const sieges = new Set([...compagnies.map((id) => siegeDeLaCompagnie(s, id)), ...detaches.map((h) => siegeDe(s, h.id))]);
  return [...sieges].filter((siege) => siege !== worldSeat(s) && s.net.presence[siege] !== 'absent').sort((a, b) => a - b);
}

/** Le réseau après la pose du RÔLE MJ au siège `seat` (`null` : IA) — UNIQUE, le désigner le retire à tout
 *  autre siège. Décidé par l'hôte, ou en solo pour le siège unique, refusé par `refusDuSiegeMJ` ; chez un invité,
 *  `net` inchangé. */
export function poserLeSiegeMJ(net: NetState, seat: number | null): NetState {
  if (net.mode === 'invite' || refusDuSiegeMJ(net, seat)) return net;
  return { ...net, gmSeat: seat ?? undefined };
}

/** Le réseau après l'attribution de l'EMPLACEMENT `slot` de l'écran d'équipe au siège `seat`, que son
 *  joueur remplira : décidée par l'hôte seul, refusée par `refusDAttribuerLEmplacement`, sinon `net` inchangé. */
export function attribuerLEmplacement(s: GroupeALaTable, slot: number, seat: number): NetState {
  const { net } = s;
  if (net.mode !== 'hote' || refusDAttribuerLEmplacement(s, slot, seat)) return net;
  const slots = Array.from({ length: Math.max(net.slots.length, slot + 1) }, (_, rang) => net.slots[rang] ?? 0);
  slots[slot] = seat;
  return { ...net, slots };
}

type ParticipantsAssis = Pick<Jeu, 'net' | 'participantsDeCampagne'>;

/** Le refus de rattacher le participant `id` au siège `siege` : un participant local ou inconnu, le siège 0, un siège hors
 *  de la table ou en reconnexion ; `null` s'il se rattache. */
export function refusDeRattacherUnParticipant(s: ParticipantsAssis, id: IdParticipantDeCampagne, siege: number): RaisonDuRefus | null {
  if (id === 0 || !participantsConnus(s).some((p) => p.id === id)) return { motif: 'participantInconnu' };
  if (siege === 0) return { motif: 'siegeHorsDeLaTable' };
  return refusDuSiegeInconnuOuAbsent(s.net, siege);
}

/** CRB 021 l.203 */
export function rattacherLeParticipant(s: ParticipantsAssis, id: IdParticipantDeCampagne, siege: number): NetState {
  const { net } = s;
  if (net.mode !== 'hote' || refusDeRattacherUnParticipant(s, id, siege) || participantDuSiege(s, siege) === id) return net;
  const participantParSiege = Object.fromEntries(Object.entries(net.participantParSiege).filter(([, participant]) => participant !== id));
  return { ...net, participantParSiege: { ...participantParSiege, [siege]: id } };
}

/** Un siège de la table, ou personne (`siege: null` : l'IA du rôle MJ, le siège du monde d'une compagnie), tel qu'une
 *  offre le propose : son nom (`null` : l'IA du rôle MJ), s'il tient déjà la chose offerte, et l'intention qui la lui attribue. */
export interface ChoixDeSiege {
  siege: number | null;
  nom: NomDeDonnee | null;
  tenu: boolean;
  intention: Intention;
}

/** Ce qui s'attribue à un siège : un héros du groupe ou une compagnie, son nom ; un emplacement vide, son rang ; un
 *  participant de la campagne ; le rôle MJ. */
export type ObjetDeSiege =
  | { sorte: 'heros' | 'compagnie'; nom: string }
  | { sorte: 'emplacement'; rang: number }
  | { sorte: 'participant'; participant: IdParticipantDeCampagne; nom: string }
  | { sorte: 'mj' };

/** L'attribution offerte de `objet` : un choix par siège de la table (`siegesDeLaTable`), l'IA pour le rôle MJ, le siège
 *  du monde pour une compagnie. */
export interface SiegeOffert {
  id: `heros/${string}` | `emplacement/${number}` | `participant/${number}` | 'mj' | `compagnie/${IdDeCompagnie}`;
  objet: ObjetDeSiege;
  choix: ChoixDeSiege[];
}

/** Ce que lisent les attributions de siège offertes (`siegesOfferts`) : le groupe assis et ses compagnies. */
export type TableDesSieges = Pick<Jeu, 'net' | 'party' | 'tailleDuGroupe' | 'participantsDeCampagne'> & CompagniesALaTable;

/** Le rôle MJ, à l'IA ou à chaque siège de la table (`siegesDeLaTable`) : offert à l'hôte d'une session
 *  (`siegesOfferts`) comme à la page d'une partie solo ; sans choix chez un invité, qui ne le pose pas
 *  (`poserLeSiegeMJ`). #3009, #6563 */
export function offreDuRoleDeMJ(net: NetState): SiegeOffert {
  const choix = (siege: number | null, nom: NomDeDonnee | null): ChoixDeSiege =>
    ({ siege, nom, tenu: net.gmSeat === (siege ?? undefined), intention: { type: 'affecterLeSiegeMJ', args: [siege] } });
  return {
    id: 'mj',
    objet: { sorte: 'mj' },
    choix: net.mode === 'invite' ? [] : [choix(null, null), ...siegesDeLaTable(net).map(({ seat, nom }) => choix(seat, nom))],
  };
}

/** Chaque attribution de siège que l'hôte d'une session peut jouer (#3009) : chaque héros du groupe sauf un Homme de main
 *  (`refusDAttribuerLeHeros`), chaque emplacement vide (`emplacementsDuGroupe`), le rôle MJ (`offreDuRoleDeMJ`), les participants de
 *  la campagne et chaque compagnie qui s'attribue (`refusDAttribuerLaCompagnie`), au siège du monde ou à un autre siège ;
 *  aucune hors du mode `hote`. */
export function siegesOfferts(s: TableDesSieges): SiegeOffert[] {
  if (s.net.mode !== 'hote') return [];
  const table = siegesDeLaTable(s.net);
  const monde = worldSeat(s);
  const parSiege = (tient: (seat: number) => boolean, intention: (seat: number) => Intention): ChoixDeSiege[] =>
    table.map(({ seat, nom }) => ({ siege: seat, nom, tenu: tient(seat), intention: intention(seat) }));
  return [
    ...s.party.filter((h) => h.patron === undefined).map((h): SiegeOffert => ({
      id: `heros/${h.id}`,
      objet: { sorte: 'heros', nom: h.label },
      choix: parSiege((seat) => siegeDuHeros(s.net, h) === seat, (seat) => ({ type: 'affecterLeHerosAuSiege', args: [h.id, seat] })),
    })),
    ...emplacementsDuGroupe(s).flatMap((e): SiegeOffert[] => (e.heroId !== null ? [] : [{
      id: `emplacement/${e.rang}`,
      objet: { sorte: 'emplacement', rang: e.rang },
      choix: parSiege((seat) => e.siege === seat, (seat) => ({ type: 'affecterLEmplacementAuSiege', args: [e.rang, seat] })),
    }])),
    offreDuRoleDeMJ(s.net),
    ...participantsConnus(s).flatMap((p): SiegeOffert[] => {
      const choix: ChoixDeSiege[] = table.filter(({ seat }) => refusDeRattacherUnParticipant(s, p.id, seat) === null).map(({ seat: siege, nom }) => ({
        siege,
        nom,
        tenu: participantDuSiege(s, siege) === p.id,
        intention: { type: 'affecterLeParticipantAuSiege', args: [p.id, siege] },
      }));
      return choix.length ? [{ id: `participant/${p.id}`, objet: { sorte: 'participant', participant: p.id, nom: p.nom }, choix }] : [];
    }),
    ...s.compagnies.filter((c) => refusDAttribuerLaCompagnie(s, c.id, null) === null).map((c): SiegeOffert => ({
      id: `compagnie/${c.id}`,
      objet: { sorte: 'compagnie', nom: c.label },
      choix: [
        { siege: null, nom: nomDuSiege(s.net, monde), tenu: siegeDeLaCompagnie(s, c.id) === monde, intention: { type: 'affecterLaCompagnieAuSiege', args: [c.id, null] } },
        ...parSiege((seat) => siegeDeLaCompagnie(s, c.id) === seat, (seat) => ({ type: 'affecterLaCompagnieAuSiege', args: [c.id, seat] }))
          .filter((choix) => choix.siege !== monde),
      ],
    })),
  ];
}

/**
 * LE SIÈGE DU MONDE — celui qui tient l'environnement (météo, périls, marché, désertion) : le siège
 * MJ quand il existe (bac-à-sable) ; dans la bataille des seules bandes d'autres joueurs, le premier siège présent qui s'y bat
 * (`joueursDeLaRencontre`, MyEdO/game#6358) ; l'hôte (siège 0) sinon. Il existe TOUJOURS, et il est humain :
 * c'est ce qui rend un jet de monde surfaçable au même titre que celui d'un héros (`surfaceDesJets.surfaceOf`).
 */
export function worldSeat(s: Pick<Jeu, 'net'> & Partial<Pick<Jeu, 'battle' | EtatDeLaRencontre>>): number {
  if (s.net.gmSeat !== undefined && s.net.gmSeat !== null) return s.net.gmSeat;
  return (s.battle ? joueursDeLaRencontre(s)[0] : undefined) ?? 0;
}

type EtatDeLaRencontre = 'compagnies' | 'compagnieDuGroupe' | 'tourDeCampagne';

/** Les compagnies de la première rencontre du tour, dans l'ordre des camps, ni de l'IA, ni candidates. */
function compagniesTenuesDeLaRencontre({ compagnies, tourDeCampagne }: Partial<Pick<Jeu, EtatDeLaRencontre>>): IdDeCompagnie[] {
  const rencontre = tourDeCampagne?.rencontres[0];
  if (!compagnies || !rencontre || 'visite' in rencontre) return [];
  return rencontre.camps.flat().filter((id) => {
    const c = compagnieParId({ compagnies }, id);
    return !c?.pilotage && !c?.candidats;
  });
}

/** La bataille met-elle aux prises les bandes de plusieurs joueurs, à la table ou non. PUR. MyEdO/game#6358 */
export const batailleEntreJoueurs = (s: Pick<Jeu, 'battle' | EtatDeLaRencontre>): boolean =>
  !!s.battle && new Set(compagniesTenuesDeLaRencontre(s).map((id) => participantDeLaCompagnie(s, id))).size > 1;

/** Les bandes de la première rencontre du tour que mène un joueur à la table, présent ou en reconnexion, et son siège, dans
 *  l'ordre des camps : celui du participant qui tient la compagnie (`siegeDuTenant`), le siège 0 pour celle du groupe
 *  qu'aucun ne tient ; ni compagnie de l'IA, ni candidats, vivantes ou non. PUR. MyEdO/game#6358 */
export function bandesDeLaRencontre({ net, compagnies, compagnieDuGroupe, tourDeCampagne }: Partial<Pick<Jeu, 'net' | EtatDeLaRencontre>>): { compagnie: IdDeCompagnie; siege: number }[] {
  if (!net || !compagnies) return [];
  return compagniesTenuesDeLaRencontre({ compagnies, tourDeCampagne }).flatMap((compagnie) => {
    const siege = siegeDuTenant({ net, compagnies }, compagnie) ?? (compagnie === compagnieDuGroupe ? 0 : undefined);
    return siege === undefined ? [] : [{ compagnie, siege }];
  });
}

/** Les sièges présents qui mènent une bande de la première rencontre du tour (`bandesDeLaRencontre`), dans leur ordre. PUR.
 *  MyEdO/game#6358 */
export const joueursDeLaRencontre = (s: Partial<Pick<Jeu, 'net' | EtatDeLaRencontre>>): number[] =>
  [...new Set(bandesDeLaRencontre(s).map((b) => b.siege).filter((siege) => s.net!.presence[siege] !== 'absent'))].sort((a, b) => a - b);

/** La bataille attend-elle un de ses joueurs : aucun n'est présent, et l'un, en reconnexion, tient encore son siège ? Fermé
 *  (`fermerLeSiege`), l'ordinateur joue sa bande. PUR. MyEdO/game#6358 */
export const enAttenteDUnRetour = (s: Partial<Pick<Jeu, 'net' | 'battle' | EtatDeLaRencontre>>): boolean =>
  !!s.battle && bandesDeLaRencontre(s).length > 0 && joueursDeLaRencontre(s).length === 0;

/** Le siège local tient-il le rôle MJ ? */
export const estLeMJ = ({ net }: Pick<Jeu, 'net'>): boolean => net.gmSeat !== undefined && net.gmSeat === net.mySeat;

/**
 * LE PORTEUR EST-IL CONDUIT PAR LE SIÈGE DU MONDE ? (#1479) — les deux routes que `seatOwns`
 * distingue depuis toujours, NOMMÉES : un porteur de l'ENVIRONNEMENT (sentinelle `WORLD_STEP_OWNER` :
 * désertion, Moral, météo ; ou la compagnie qu'une étape de monde nomme, `cascade.porteurDe`, MyEdO/game#7138) et un
 * ennemi du bac-à-sable MJ, que la bande d'un joueur présent ne tient pas (`bandeDuCombattant`), reviennent au `worldSeat` ; tout autre
 * porteur est ATTRIBUÉ à un siège par `net.ownership` (réservé aux héros ; une possession en jeu suit son
 * propriétaire, `siegeDe`).
 *
 * Un seul site pour cette route : `seatOwns` la consomme pour dire QUI possède, `rollSeam` pour dire
 * qui VOIT (un héros dont le siège est aussi le siège MJ — hôte-MJ solo — reste tenu par SON joueur,
 * il n'est pas « conduit par le monde »).
 */
export function conduitParLeSiegeDuMonde(s: TenueDesCombattants, combatantId: string | undefined): boolean {
  if (!combatantId) return false;
  if (estAuMonde(combatantId) || compagnieParId(s, combatantId)) return true;
  const c = inBattleId(s.battle, combatantId);
  return !!c && adverseAuGroupe(c.camp) && s.net.gmSeat != null && !bandeDuCombattant(s, c);
}

/** Ce que lit la tenue d'un combattant par un siège (`siegeDe`). */
type TenueDesCombattants = Pick<Jeu, 'battle' | 'net' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions'> & Partial<Pick<Jeu, 'tourDeCampagne'>>;

/** La compagnie du combattant `c` : celle qui tient sa place (`compagnieDeTenue`), celle de son propriétaire, ou celle de qui
 *  l'a invoqué (`Combatant.summon`) ; `undefined` sans elle. PUR. */
export function compagnieDuCombattant(s: Omit<TenueDesCombattants, 'tourDeCampagne'>, c: Pick<Combatant, 'id' | 'summon'>): Compagnie | undefined {
  const porteur = c.summon?.byId ?? c.id;
  const place = placeDuHeros(s, possessionEnJeu(s, porteur)?.ownerId ?? porteur);
  return place && compagnieParId(s, compagnieDeTenue(s, place));
}

/** La bande du combattant `c` que tient un joueur, à la table ou non (`Compagnie.participant`) ; aucune sans elle. PUR. MyEdO/game#6358 */
export function bandeTenue(s: TenueDesCombattants, c: Combatant): Compagnie | undefined {
  const compagnie = compagnieDuCombattant(s, c);
  return compagnie?.participant === undefined ? undefined : compagnie;
}

/** La bande du combattant `c` qu'un joueur présent (`tenantPresent`) mène hors du camp du groupe ou de sa compagnie : une autre
 *  compagnie, ou celle du groupe à l'autre camp, la bataille vue par ce joueur (`partieVueDuSiege`) ; aucune hors
 *  d'un tour de campagne. PUR. MyEdO/game#6358 */
export function bandeDuCombattant(s: Omit<TenueDesCombattants, 'tourDeCampagne'> & Partial<Pick<EtatObserve, 'tourDeCampagne'>>, c: Combatant): Compagnie | undefined {
  if (!s.tourDeCampagne) return undefined;
  const compagnie = compagnieDuCombattant(s, c);
  return compagnie && tenantPresent(s, compagnie.id) && (compagnie.id !== s.compagnieDuGroupe || adverseAuGroupe(c.camp)) ? compagnie : undefined;
}

/** Le combattant `c` est-il de la bande d'un joueur qui n'est pas à la table (`tenantPresent`), aucun siège MJ ne menant
 *  l'adverse : l'IA le conduit, et nul autre siège ne tient ses gestes (`seatOwns`). PUR. MyEdO/game#6358 */
export function sansSonJoueur(s: TenueDesCombattants, c: Combatant): boolean {
  const compagnie = bandeTenue(s, c);
  if (!compagnie || tenantPresent(s, compagnie.id)) return false;
  return adverseAuGroupe(c.camp) ? s.net.gmSeat == null : compagnie.id !== s.compagnieDuGroupe;
}

/** Le combattant `c` suit-il les choix qu'un joueur a en combat : il est du camp du groupe, ou de la bande d'un joueur présent
 *  (`bandeDuCombattant`). PUR. MyEdO/game#6358 */
export const agitEnHeros = (s: TenueDesCombattants, c: Combatant): boolean => campOf(c) === 'groupe' || bandeDuCombattant(s, c) !== undefined;

/** LE SIÈGE DONT LE JOUEUR MÈNE le combattant `c` et tient ses jets, quel que soit son camp de nature (`Combatant.camp`) ; `null` :
 *  aucun, il est à l'IA. Celui de la bande
 *  d'un joueur présent (`bandeDuCombattant`) ; sinon le siège MJ (`gmSeat`) pour un hostile ; sinon le sien (`siegeDe`), hors
 *  d'un neutre, d'un allié `aiControlled`, d'une compagnie qu'aucun siège ne mène ou dont le joueur n'est pas là, et d'un membre
 *  hors du groupe (`estMembreHorsGroupe`) que nul n'a sous les yeux (`estVueDUnSiege`). Qui n'a pas de siège à soi et qu'un héros
 *  en action conduit (`ActiveEffect.allegeance`) est au siège de ce héros. PUR. MyEdO/game#6358 */
export function siegeDuCombattant(s: TenueDesCombattants & Partial<CatalogueDeLaPartie>, c: Combatant): number | null {
  if (bandeDuCombattant(s, c)) return siegeDe(s, c.id);
  const camp = c.camp;
  if (c.aiControlled || camp === 'neutre' || (adverseAuGroupe(camp) && s.net.gmSeat == null)) {
    const conducteur = conducteurDe(s, c);
    return conducteur ? siegeDuCombattant(s, conducteur) : null;
  }
  const compagnie = compagnieDuCombattant(s, c);
  if (compagnie?.pilotage || compagnie?.candidats) return null;
  if (adverseAuGroupe(camp)) return s.net.gmSeat!;
  if (sansSonJoueur(s, c) || (estMembreHorsGroupe(s, c.id) && !estVueDUnSiege(s, compagnie!.id))) return null;
  return siegeDe(s, c.id);
}

/** Le héros en action qui conduit `c` en combat (`ActiveEffect.allegeance`), s'il y en a un. TT 11 l.136 */
function conducteurDe(s: TenueDesCombattants & Partial<CatalogueDeLaPartie>, c: Combatant): Combatant | undefined {
  const conducteur = inBattleId(s.battle, effetAgissant(c, 'allegeance')?.allegeance?.conducteur);
  return conducteur && conducteur.id !== c.id && conducteur.camp === 'groupe' && !isOutOfAction(conducteur, catalogueDu(s)) ? conducteur : undefined;
}

/** Le siège qui possède ce combattant : une possession en jeu (`possessionEnJeu`) est au siège de son propriétaire
 *  (LDB 75 l.11) ; un héros placé (`placeDuPorteur`) que tient la compagnie du groupe (`compagnieDeTenue`) au sien
 *  (`siegeDuHeros`), que tient une autre compagnie au siège de celle-ci (`siegeDeLaCompagnie`, MyEdO/game#5221,
 *  MyEdO/game#7015) ; une invocation au siège de la compagnie de qui l'a invoquée ; un combattant que personne ne possède et
 *  qu'un héros conduit (`ActiveEffect.allegeance`) au siège de ce héros ; personne, ou ce que personne ne possède ni ne
 *  conduit (PNJ, équipage), au siège du monde (#5287). */
export function siegeDe(s: TenueDesCombattants, combatantId: string | undefined): number {
  if (!combatantId || conduitParLeSiegeDuMonde(s, combatantId)) return worldSeat(s);
  const enCombat = inBattleId(s.battle, combatantId);
  const conducteur = enCombat && conducteurDe(s, enCombat);
  const sienne = placeDuPorteur(s, combatantId);
  const place = conducteur && (!sienne || enCombat.aiControlled) ? placeDuHeros(s, conducteur.id) : sienne;
  if (!place) {
    const c = inBattleId(s.battle, combatantId);
    const invocatrice = c?.summon && compagnieDuCombattant(s, c);
    return s.net.ownership[possessionEnJeu(s, combatantId)?.ownerId ?? combatantId] ?? (invocatrice ? siegeDeLaCompagnie(s, invocatrice.id) : worldSeat(s));
  }
  const compagnie = compagnieDeTenue(s, place);
  return compagnie === s.compagnieDuGroupe ? siegeDuHeros(s.net, place.heros) : siegeDeLaCompagnie(s, compagnie);
}

/** L'id que nomme un argument d'intention ; `undefined` : il n'en nomme pas. */
export const idArg = (argument: unknown): string | undefined => (typeof argument === 'string' ? argument : undefined);

/** Le siège possède-t-il ce combattant ? Aucun, en bataille, celui d'un joueur parti (`sansSonJoueur`). */
export function seatOwns(s: TenueDesCombattants, seat: number, combatantId: string | undefined): boolean {
  const c = s.tourDeCampagne && combatantId ? inBattleId(s.battle, combatantId) : undefined;
  return siegeDe(s, combatantId) === seat && !(c && sansSonJoueur(s, c));
}

/** Le participant qui tient la compagnie `id` est-il présent à la table (`siegeDuTenant`, `net.presence`) ? */
export function tenantPresent(s: Pick<Jeu, 'net' | 'compagnies'>, id: IdDeCompagnie): boolean {
  const siege = siegeDuTenant(s, id);
  return siege !== undefined && s.net.presence[siege] !== 'absent';
}

/** La compagnie `id` a-t-elle un joueur devant ses jets : celle du groupe, ou celle d'un participant présent. */
const estVueDUnSiege = (s: Pick<Jeu, 'net' | 'compagnies' | 'compagnieDuGroupe'>, id: IdDeCompagnie): boolean =>
  id === s.compagnieDuGroupe || tenantPresent(s, id);

/**
 * Le JET de ce combattant doit-il être SURFACÉ (fenêtre influençable) plutôt que roulé en silence ?
 * INVARIANT : un jet se surface dès qu'un siège humain QUELCONQUE possède son porteur — le pilote de
 * l'ADVERSAIRE n'entre pas dans la condition ; un porteur surfacé n'est JAMAIS roulé en silence.
 * SEAT-AGNOSTIQUE (≠ `pilotedByHuman`, qui décide de l'AFFORDANCE LOCALE) : le héros d'un AUTRE siège
 * surface aussi — c'est SON joueur qui roulera. Les gardes RAW restent au site appelant (Défense :
 * portée de mêlée, `rangedDefenseModes` — un tir sans mode de défense RAW reste NON OPPOSÉ,
 * LDB 13 l.125 ; Contre-sort : éligibilité `counterspellCandidates`, LDB 46 l.159).
 * Qui le possède se lit à `siegeDuCombattant` : un membre hors du groupe roule en silence, sauf tenu par la compagnie du
 * groupe (un détaché, MyEdO/game#7015) ou par celle d'un participant présent (MyEdO/game#6356), adversaire compris.
 * Un combattant qu'aucun siège ne tient et qu'un héros en action conduit (`ActiveEffect.allegeance`) surface au siège de ce
 * héros ; un héros retourné garde ses jets.
 * SOURCE UNIQUE du surfaçage RÉACTIF : Défense (#989) ; atteint par id (`tenuParUnHumain`), les étapes de la cascade,
 * déclarations de Contre-sort comprises (#1028).
 */
export function jetSurfaced(s: Jeu & Partial<CatalogueDeLaPartie>, c: Combatant): boolean {
  return siegeDuCombattant(s, c) !== null;
}

/**
 * UN SIÈGE HUMAIN TIENT-IL CE PORTEUR ? (#1426) — LE prédicat de possession HUMAINE, keyé par ID, pour
 * TOUT porteur de dé : héros (en combat COMME hors combat), ennemi, le MONDE (`WORLD_STEP_OWNER`), la compagnie
 * qu'une étape de monde nomme (`cascade.porteurDe`), et le porteur sans fiche de la création en cours (`porteurDeLaCreation`). C'est `jetSurfaced` ci-dessus, atteint par id plutôt que par objet ; le surfaçage d'un jet
 * (`surfaceDesJets.surfaceOf`) n'y ajoute que la cadence.
 *
 * « TENU PAR UN HUMAIN » N'EST PAS « POSSÉDÉ » : sans siège MJ, un ennemi est au siège du monde (`siegeDe`),
 * qui exécute pour l'automate qui le conduit — c'est l'ACTION, pas la TENUE du dé. Un ennemi sans siège MJ, un héros `aiControlled`, un porteur inconnu
 * et hors de la création en cours ne tiennent donc aucune fenêtre : leur étape se résout d'office et se montre au bilan.
 * Le MONDE fait exception par construction : `worldSeat` existe TOUJOURS et est humain — la
 * résolution de ce siège reste ici (`seatOwns` route déjà la sentinelle vers lui), jamais recopiée
 * chez un appelant. Une COMPAGNIE est tenue quand un participant présent la tient (`tenantPresent`), un siège présent
 * autre que celui du monde (`siegesDeLaRencontre`) ou que la compagnie du groupe tient un de ses membres vivants (`compagnieDeTenue`) : l'étape
 * de monde qui la nomme se montre au siège du monde (`conduitParLeSiegeDuMonde`), sinon se joue d'office, comme
 * l'affaire qui la nomme (`rencontreAuxDesDuMonde`). MyEdO/game#7015 ; MyEdO/game#7138
 */
export function tenuParUnHumain(s: Jeu, porteurId: string | undefined): boolean {
  if (!porteurId) return false;
  if (estAuMonde(porteurId)) return seatOwns(s, worldSeat(s), porteurId);
  const c = porteurParId(s, porteurId);
  if (c) return jetSurfaced(s, c);
  if (!compagnieParId(s, porteurId)) return porteurDeLaCreation(s, porteurId);
  return tenantPresent(s, porteurId) || siegesDeLaRencontre(s, [porteurId]).length > 0
    || effectifDeLaCompagnie(s, porteurId).some((h) => !h.dead && compagnieDeTenue(s, placeDuHeros(s, h.id)!) === s.compagnieDuGroupe);
}

/** Le porteur sans fiche `porteurId` est-il celui de la création en cours (`Jeu.creation`, sauvé) ? Il l'est, son siège
 *  (`siegeDe`) le tient ; sinon personne. #6048 */
export function porteurDeLaCreation(s: Pick<Jeu, 'creation'>, porteurId: string): boolean {
  return s.creation?.porteur === porteurId;
}
