/**
 * LA TABLE AU MÊME ÉCRAN : plusieurs sièges sur un seul client, sans room (`NetState.mode` `hote`, `roomCode` nul). Le siège
 * qui a la main est le siège local (`net.mySeat`, `siegeDeLHote`), et sa compagnie est celle du groupe. MyEdO/game#5325 ;
 * MyEdO/game#6355
 */
import type { RaisonDuRefus } from '../engine/journal';
import type { Get, Set } from './flowTypes';
import { initialNet, type Compagnie, type EtatDeJeu, type Jeu, type Objective } from './etat';
import type { IdDeCompagnie } from './designations';
import {
  avecLaCompagnie,
  avecLesDrapeauxDeLaPartie,
  compagnieParId,
  effectifDeLaCompagnie,
  positionDuGroupe,
  refusEnRoute,
} from './compagnies';
import { cleDuContrat, contratsOuverts, lieuxDesContrats } from './lieuFlow';
import { surfaceTientLaMain } from './modalArbiter';
import { patchDeLaMiseEnReserve, refusComposition, refusDEntretienDu } from './partyFlow';
import { inscrireLeNouveauParticipant, PARTICIPANT_LOCAL, type IdParticipantDeCampagne } from './participantsDeCampagne';
import { auMemeEcran, bandesDesJoueurs, compagnieEnJeu, compagniesTenues, refusDuSiegeInconnu } from './sieges';
import { premierJeuDuGroupePourLaDestinee } from './successionDeDestinee';
import { compagniesDe, retirerLaCompagnie } from './tourDeCampagne';
import { dayIndex } from '../engine/clock';
import { fireScheduledEffects } from './combatEffects';
import { marquesDuMonde } from './monde/usable';
import type { AvantLEcheance, ScheduledEffect } from './pendings';
import { garanti } from '../lib/garanti';

/** Le refus d'ouvrir une table au même écran aux joueurs `noms` : une session ou une table déjà ouverte, moins de deux
 *  joueurs ou un nom vide, un jeu sans réserve (`tientUneReserve`), où le groupe passe avec la main ; `null` : elle
 *  s'ouvre. */
export function refusDOuvrirLaTable(s: Pick<Jeu, 'net' | 'tientUneReserve'>, noms: readonly string[]): RaisonDuRefus | null {
  if (s.net.mode !== 'local') return { motif: 'tableDejaOuverte' };
  if (noms.length < 2 || noms.some((nom) => !nom.trim())) return { motif: 'nomsDeLaTable' };
  return s.tientUneReserve ? null : { motif: 'sansReserve' };
}

/** Le patch qui ouvre la table au même écran des joueurs `noms` : un siège par nom, la main au siège 0, son nom gardé
 *  (`EtatDeJeu.participantLocal`), chacun des autres au participant de la campagne de même nom qu'aucun siège ne porte,
 *  sinon inscrit (`inscrireLeNouveauParticipant`) ; chaque bande d'une autre faction que celle du groupe, sans participant ni
 *  pilotage, au premier des autres joueurs qui n'en tient aucune, dans l'ordre des compagnies et des sièges
 *  (`poserLesCompagniesDeDepart`, MyEdO/game#5215) ; la compagnie du groupe et chaque compagnie sans joueur assis, hors de
 *  l'IA, au participant du siège 0 ; celle d'un autre joueur assis hérite des drapeaux de la partie
 *  (`avecLesDrapeauxDeLaPartie`). PUR. */
export function tableAuMemeEcran(s: Jeu, noms: readonly string[]): Pick<Jeu, 'net' | 'participantsDeCampagne' | 'participantLocal' | 'participantsDeLaTable' | 'compagnies'> {
  const assise = noms.reduce<Pick<Jeu, 'net' | 'participantsDeCampagne'>>(
    (table, nom, siege) => {
      const assis = Object.values(table.net.participantParSiege);
      const connu = siege === PARTICIPANT_LOCAL ? undefined : table.participantsDeCampagne.find((p) => p.nom === nom && !assis.includes(p.id));
      if (connu) return { ...table, net: { ...table.net, participantParSiege: { ...table.net.participantParSiege, [siege]: connu.id } } };
      return { ...table, ...inscrireLeNouveauParticipant(table, siege)?.patch };
    },
    { participantsDeCampagne: s.participantsDeCampagne, net: { ...initialNet(), mode: 'hote', rangs: s.net.rangs, seatNames: Object.fromEntries(noms.entries()) } },
  );
  const participantsDeLaTable = Object.values(assise.net.participantParSiege).filter((id) => id !== undefined);
  const sienne = compagnieParId(s, s.compagnieDuGroupe)?.faction;
  const sansBande = participantsDeLaTable.filter((id) => !s.compagnies.some((c) => c.participant === id));
  const bandes = s.compagnies.filter((c) => !c.pilotage && c.participant === undefined && c.faction !== undefined && c.faction !== sienne);
  return {
    ...assise, participantLocal: noms[PARTICIPANT_LOCAL], participantsDeLaTable,
    compagnies: s.compagnies.map((c) => {
      if (c.pilotage) return c;
      const participant = c.participant ?? sansBande[bandes.indexOf(c)];
      const autre = c.id !== s.compagnieDuGroupe && participant !== undefined && participantsDeLaTable.includes(participant);
      return autre ? avecLesDrapeauxDeLaPartie({ ...c, participant }, s.flags) : { ...c, participant: PARTICIPANT_LOCAL };
    }),
  };
}

/** La compagnie qui devient celle du groupe quand la main passe au siège `siege` : celle de la première affaire du tour en
 *  attente, sinon sa compagnie en jeu (`compagnieEnJeu`) ; `undefined` : il n'en tient aucune. PUR. */
function compagnieDeLaMain(s: Jeu, siege: number): Compagnie | undefined {
  const affaire = s.tourDeCampagne?.rencontres[0];
  const engagees = affaire ? compagniesDe(affaire) : [];
  return compagniesTenues(s, siege).find((c) => engagees.includes(c.id)) ?? compagnieEnJeu(s, siege);
}

/** `s` tel que la bande de compagnie `compagnie` le lit la main à elle : inchangé si elle est au groupe, sinon le groupe
 *  rentré (`groupeRentre`) et elle engagée (`groupeEngage`). PUR. MyEdO/game#5325 */
export const vuDeLaBande = (s: Jeu, compagnie: IdDeCompagnie): Jeu =>
  (compagnie === s.compagnieDuGroupe ? s : groupeEngage(groupeRentre(s), compagnie));

/** Le participant qui a la main à une table au même écran : celui de la compagnie du groupe ; `undefined` hors d'elle. */
const participantDeLaMain = (s: Jeu): IdParticipantDeCampagne | undefined =>
  (auMemeEcran(s) ? compagnieParId(s, s.compagnieDuGroupe)?.participant : undefined);

/** Le patch qui programme `effet` (`EtatDeJeu.scheduledEffects`), au participant qui a la main (`participantDeLaMain`). PUR.
 *  MyEdO/game#5325 */
export function avecLaMinuterie(s: Jeu, effet: Omit<ScheduledEffect, 'participant'>): Pick<Jeu, 'scheduledEffects'> {
  const participant = participantDeLaMain(s);
  return { scheduledEffects: [...s.scheduledEffects, participant === undefined ? effet : { ...effet, participant }] };
}

/** La minuterie `effet` joue-t-elle sous la main présente : commune, ou au participant de la compagnie du groupe, le
 *  participant local si elle n'en a pas. PUR. MyEdO/game#5325 */
export const minuterieDeLaMain = (s: Jeu, { participant }: ScheduledEffect): boolean =>
  participant === undefined || participant === (compagnieParId(s, s.compagnieDuGroupe)?.participant ?? PARTICIPANT_LOCAL);

/** Donne à toute la partie ce qu'une échéance commune a posé depuis `avant` : les drapeaux du groupe, écrits chez chaque
 *  autre bande (`bandesDesJoueurs`), et les minuteries, sans participant. Une minuterie d'`avant` se reconnaît à ce qu'elle
 *  porte : `avant` traverse la save avec sa clôture. MyEdO/game#5325 */
export function donnerAuxAutresBandes(set: Set, avant: AvantLEcheance): void {
  set((s: Jeu) => {
    const poses = Object.fromEntries(Object.entries(s.flags).filter(([flag, valeur]) => valeur !== avant.flags[flag]));
    const autres = Object.keys(poses).length ? bandesDesJoueurs(s).filter((b) => b.compagnie !== s.compagnieDuGroupe) : [];
    const connues = avant.scheduledEffects.map((effet) => JSON.stringify(effet));
    return {
      compagnies: autres.reduce((compagnies, b) => avecLaCompagnie(compagnies, b.compagnie, (c) => ({ ...c, flags: { ...c.flags, ...poses } })), s.compagnies),
      scheduledEffects: s.scheduledEffects.map((effet) => {
        const rang = connues.indexOf(JSON.stringify(effet));
        if (rang >= 0) {
          connues.splice(rang, 1);
          return effet;
        }
        const { participant: _main, ...commune } = effet;
        return commune;
      }),
    };
  });
}

/** Le refus de donner la main au siège `siege` : hors d'une table au même écran, un siège hors de la table ou sans
 *  compagnie (`compagnieDeLaMain`), en combat, sous une fenêtre autre que l'écran du lieu (`surfaceTientLaMain`), un
 *  entretien dû, le groupe en route, le site du groupe ouvert, ou son groupe vivant en scène, hors de l'écran de son lieu ;
 *  `null` : elle passe. PUR. MyEdO/game#5325 */
export function refusDePasserLaMain(s: Jeu, siege: number): RaisonDuRefus | null {
  if (!auMemeEcran(s)) return { motif: 'sansTableAuMemeEcran' };
  const refus = refusDuSiegeInconnu(s.net, siege) ?? (compagnieDeLaMain(s, siege) ? null : { motif: 'siegeSansCompagnie' as const })
    ?? refusComposition(s) ?? (surfaceTientLaMain(s, 'ecranDuLieu') ? { motif: 'mainTenue' as const } : null)
    ?? refusDEntretienDu(s) ?? refusEnRoute(s) ?? (s.site?.lieu ? { motif: 'siteDejaOuvert' as const } : null);
  if (refus) return refus;
  const enScene = !s.lieuOuvert && (positionDuGroupe(s) !== null || s.enSceneDepuis !== null);
  return enScene && effectifDeLaCompagnie(s, s.compagnieDuGroupe).some((h) => !h.dead) ? { motif: 'groupeEnScene' } : null;
}

/** La pile, l'archive et les étapes d'objectifs de `s`, chaque porteur passé par `changer`. */
function objectifsPortes(s: Jeu, changer: (porteur: Objective['porteur']) => Objective['porteur']): Pick<Jeu, 'objectives' | 'objectifsSoldes' | 'etapesFranchies'> {
  const porte = <O extends Pick<Objective, 'porteur'>>({ porteur: ancien, ...o }: O) => {
    const porteur = changer(ancien);
    return { ...o, ...(porteur ? { porteur } : {}) } as O;
  };
  return { objectives: s.objectives.map(porte), objectifsSoldes: s.objectifsSoldes.map(porte), etapesFranchies: s.etapesFranchies.map(porte) };
}

/** `s`, le groupe engagé rentré à la réserve de sa compagnie, qui reprend les drapeaux et les objectifs de la partie et
 *  garde ce qu'elle retrouvera (`Compagnie.enAttente`), seule des compagnies de son participant. PUR. */
function groupeRentre(s: Jeu): Jeu {
  const sortante = s.compagnieDuGroupe;
  const enAttente = { engages: s.party.map((h) => h.id), contrats: s.contratsOffertsAuGroupe, marche: s.travelDayHours, meneur: s.meneurChoisi };
  const { net, party, compagnies } = patchDeLaMiseEnReserve(s, enAttente.engages);
  const participant = compagnieParId(s, sortante)?.participant;
  return {
    ...s, net, party,
    ...objectifsPortes(s, (porteur) => porteur ?? { compagnie: sortante }),
    compagnies: compagnies.map((c) => {
      if (c.id === sortante) return { ...c, flags: s.flags, enAttente };
      if (c.participant !== participant) return c;
      const { enAttente: _quittee, ...reste } = c;
      return reste;
    }),
  };
}

/** `s`, sans groupe engagé, la compagnie `entrante` au groupe : ses engagés (`Compagnie.enAttente`), sinon ses membres
 *  sans logement, les vivants s'il en reste, dans la taille du groupe, sa marche du jour et son meneur désigné ; les
 *  marques d'épuisement du monde (`marquesDuMonde`), communes à toutes les bandes ; les drapeaux et les objectifs
 *  de la partie, ceux de la compagnie que son participant a quittée en passant la main, sinon les siens ; et les contrats
 *  annoncés, ceux qui lui sont ouverts à sa première main. PUR. */
function groupeEngage(s: Jeu, entrante: IdDeCompagnie): Jeu {
  const cible = garanti(compagnieParId(s, entrante), entrante, 'compagnie de la main');
  const { enAttente, reserve } = cible;
  const quittee = s.compagnies.find((c) => c.participant === cible.participant && c.enAttente) ?? cible;
  const presents = reserve.filter((m) => m.lieu === null).map((m) => m.heros);
  const vivants = presents.filter((h) => !h.dead);
  const party = (enAttente ? enAttente.engages.flatMap((id) => presents.filter((h) => h.id === id)) : vivants.length ? vivants : presents).slice(0, s.tailleDuGroupe);
  const ids = new Set(party.map((h) => h.id));
  const engagee: Jeu = {
    ...s, party, flags: { ...quittee.flags, ...marquesDuMonde(s.flags) }, compagnieDuGroupe: entrante, meneurChoisi: enAttente?.meneur ?? null, travelDayHours: enAttente?.marche ?? { day: dayIndex(s.gameTime), foot: 0, mount: 0, marched: false },
    ...objectifsPortes(s, (porteur) => (porteur && 'compagnie' in porteur && [entrante, quittee.id].includes(porteur.compagnie) ? undefined : porteur)),
    compagnies: avecLaCompagnie(s.compagnies, entrante, ({ enAttente: _revenue, flags: _siens, ...c }) => ({ ...c, reserve: c.reserve.filter((m) => !ids.has(m.heros.id)) })),
  };
  return { ...engagee, contratsOffertsAuGroupe: enAttente?.contrats ?? lieuxDesContrats(engagee).flatMap((lieu) => contratsOuverts(engagee, lieu)).map(cleDuContrat) };
}

/** Le groupe rentre à sa compagnie (`groupeRentre`), celle du siège `siege` (`compagnieDeLaMain`) devient la compagnie du
 *  groupe (`groupeEngage`), hors de toute scène, l'écran du lieu ouvert où elle se tient. MyEdO/game#5325 */
function donnerLeGroupe(get: Get, set: Set, siege: number): void {
  const entrante = garanti(compagnieDeLaMain(get(), siege), siege, 'compagnie du siège').id;
  const { party: engages, flags, objectives, objectifsSoldes, etapesFranchies, compagnies, compagnieDuGroupe, contratsOffertsAuGroupe, travelDayHours, meneurChoisi, net: laisse } = groupeEngage(groupeRentre(get()), entrante);
  const ids = new Set(engages.map((h) => h.id));
  const net = { ...laisse, mySeat: siege, slots: [], ownership: Object.fromEntries(Object.entries(laisse.ownership).filter(([id]) => !ids.has(id))) };
  const groupe = get().campaignSceneId === null ? { net, party: engages } : premierJeuDuGroupePourLaDestinee({ ...get(), net }, engages);
  set({
    ...groupe, flags, objectives, objectifsSoldes, etapesFranchies, compagnies, compagnieDuGroupe, contratsOffertsAuGroupe, travelDayHours, meneurChoisi, enSceneDepuis: null,
    lieuOuvert: positionDuGroupe({ compagnies, compagnieDuGroupe }) !== null,
  });
}

/** Donne la main au siège `siege` (`donnerLeGroupe`), puis joue ses minuteries échues qui l'attendaient
 *  (`fireScheduledEffects`). MyEdO/game#5325 */
export function passerLaMain(get: Get, set: Set, siege: number): void {
  donnerLeGroupe(get, set, siege);
  fireScheduledEffects(get, set);
}

/** La bande qui a la main quitte la partie, qui continue sans elle : la main passe à la bande du siège suivant
 *  (`passerLaMain`), les compagnies de son participant sortent de l'état (`retirerLaCompagnie`), ses minuteries et sa part
 *  des fins avec elles. Son siège reste à la table, sans compagnie. MyEdO/game#5325 */
export function quitterLaPartie(get: Get, set: Set): void {
  const s = get();
  const bandes = bandesDesJoueurs(s);
  const rang = bandes.findIndex((b) => b.compagnie === s.compagnieDuGroupe);
  const { participant } = bandes[rang];
  const siennes = s.compagnies.filter((c) => c.participant === participant).map((c) => c.id);
  donnerLeGroupe(get, set, bandes[(rang + 1) % bandes.length].siege);
  for (const id of siennes) retirerLaCompagnie(get, set, id, 'quittee');
  const sans = <V,>(parts: Record<IdParticipantDeCampagne, V>): Record<IdParticipantDeCampagne, V> =>
    Object.fromEntries(Object.entries(parts).filter(([id]) => Number(id) !== participant));
  set((etat: EtatDeJeu) => ({
    finsTenues: sans(etat.finsTenues), finsAtteintes: sans(etat.finsAtteintes),
    scheduledEffects: etat.scheduledEffects.filter((effet) => effet.participant !== participant),
  }));
  fireScheduledEffects(get, set);
}
