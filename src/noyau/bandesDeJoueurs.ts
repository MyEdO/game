/**
 * LES BANDES DES JOUEURS (`bandesDesJoueurs`) : une par participant de la campagne, dont une au groupe. Le monde que chacune
 * lit, ses minuteries, et son départ de la partie. MyEdO/game#5325 ; MyEdO/game#6355
 */
import type { Get, Set } from './flowTypes';
import { etatInitialDuJeu, type EtatDeJeu, type Jeu, type Objective } from './etat';
import type { IdDeCompagnie } from './designations';
import { avecLaCompagnie, compagnieParId, compagniesDuParticipant, effectifDeLaCompagnie, participantDeLaCompagnie, positionDuGroupe } from './compagnies';
import { cleDuContrat, contratsOuverts, lieuxDesContrats } from './lieuFlow';
import { memoireDuGroupe } from './partDesCles';
import { patchDeLaMiseEnReserve } from './partyFlow';
import type { IdParticipantDeCampagne } from './participantsDeCampagne';
import { bandesDesJoueurs, type BandeDUnJoueur } from './sieges';
import { premierJeuDuGroupe } from './succession';
import { retirerLaCompagnie } from './tourDeCampagne';
import { dayIndex } from '../engine/clock';
import { marquesDuMonde } from './monde/usable';
import type { AvantLEcheance, ScheduledEffect } from './pendings';
import { garanti } from '../lib/garanti';

/** `s` tel que la bande de compagnie `compagnie` le lit : inchangé si elle est au groupe, sinon le groupe rentré
 *  (`groupeRentre`) et elle engagée (`groupeEngage`). PUR. MyEdO/game#5325 */
export const vuDeLaBande = (s: Jeu, compagnie: IdDeCompagnie): Jeu =>
  (compagnie === s.compagnieDuGroupe ? s : groupeEngage(groupeRentre(s), compagnie));

/** Le patch qui programme `effet` (`EtatDeJeu.scheduledEffects`), parmi plusieurs bandes au participant de la compagnie
 *  `compagnie` qui le pose, ou de celle du groupe si aucun joueur ne la tient. PUR. MyEdO/game#5325 */
export function avecLaMinuterie(s: Jeu, effet: Omit<ScheduledEffect, 'participant'>, compagnie: IdDeCompagnie = s.compagnieDuGroupe): Pick<Jeu, 'scheduledEffects'> {
  const tenant = participantDeLaCompagnie(s, compagnie);
  const aUnJoueur = compagniesDuParticipant(s, tenant).some((c) => c.id === compagnie);
  const participant = aUnJoueur ? tenant : participantDeLaCompagnie(s, s.compagnieDuGroupe);
  return { scheduledEffects: [...s.scheduledEffects, bandesDesJoueurs(s).length > 1 ? { ...effet, participant } : effet] };
}

/** La bande pour qui joue la minuterie `effet`, celle du groupe pour une commune ; `undefined` : son joueur ne tient aucune
 *  bande, ou une bande sans membre. PUR. MyEdO/game#5325 */
export const bandeDeLaMinuterie = (s: Jeu, { participant }: ScheduledEffect): BandeDUnJoueur | undefined =>
  bandesDesJoueurs(s).find((b) => (b.compagnie === s.compagnieDuGroupe ? participant === undefined || participant === b.participant
    : participant === b.participant && effectifDeLaCompagnie(s, b.compagnie).length > 0));

/** Le héros qui porte un Flow de la bande `bande` : son premier membre vivant, sinon le premier ; absent, le groupe le porte.
 *  PUR. MyEdO/game#5325 */
export function porteurDeLaBande(s: Jeu, { compagnie }: BandeDUnJoueur): string | undefined {
  if (compagnie === s.compagnieDuGroupe) return undefined;
  const membres = effectifDeLaCompagnie(s, compagnie);
  return (membres.find((h) => !h.dead) ?? membres[0])?.id;
}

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

type CleDObjectif = 'objectives' | 'objectifsSoldes' | 'etapesFranchies' | 'ambitionsPrises' | 'placesDAmbition';
/** La pile, l'archive et les étapes d'objectifs de `s`, et ses Ambitions prises et leurs places, chaque porteur passé par `changer`. */
function objectifsPortes(s: Jeu, changer: (porteur: Objective['porteur']) => Objective['porteur']): Pick<Jeu, CleDObjectif> {
  const porte = <O extends Pick<Objective, 'porteur'>>({ porteur: ancien, ...o }: O) => {
    const porteur = changer(ancien);
    return { ...o, ...(porteur ? { porteur } : {}) } as O;
  };
  return { objectives: s.objectives.map(porte), objectifsSoldes: s.objectifsSoldes.map(porte), etapesFranchies: s.etapesFranchies.map(porte), ambitionsPrises: s.ambitionsPrises.map(porte), placesDAmbition: s.placesDAmbition.map(porte) };
}

/** `s`, le groupe engagé rentré à la réserve de sa compagnie, qui reprend les drapeaux, la mémoire
 *  (`Compagnie.memoire`) et les objectifs de la partie. PUR. */
function groupeRentre(s: Jeu): Jeu {
  const sortante = s.compagnieDuGroupe;
  const { net, party, compagnies } = patchDeLaMiseEnReserve(s, s.party.map((h) => h.id));
  return {
    ...s, net, party,
    ...objectifsPortes(s, (porteur) => porteur ?? { compagnie: sortante }),
    compagnies: avecLaCompagnie(compagnies, sortante, (c) => ({ ...c, flags: s.flags, memoire: memoireDuGroupe(s) })),
  };
}

/** `s`, sans groupe engagé, la compagnie `entrante` au groupe : ses membres sans logement, les vivants s'il en reste, dans
 *  la taille du groupe ; ses drapeaux, sa mémoire et ses objectifs, à la partie ; les marques d'épuisement du monde (`marquesDuMonde`),
 *  communes à toutes les bandes ; et les contrats qui lui sont ouverts. PUR. */
function groupeEngage(s: Jeu, entrante: IdDeCompagnie): Jeu {
  const { reserve, flags, memoire = memoireDuGroupe(etatInitialDuJeu(s.gameTime)) } = garanti(compagnieParId(s, entrante), entrante, 'compagnie qui prend le groupe');
  const presents = reserve.filter((m) => m.lieu === null).map((m) => m.heros);
  const vivants = presents.filter((h) => !h.dead);
  const party = (vivants.length ? vivants : presents).slice(0, s.tailleDuGroupe);
  const ids = new Set(party.map((h) => h.id));
  const engagee: Jeu = {
    ...s, party, flags: { ...flags, ...marquesDuMonde(s.flags) }, compagnieDuGroupe: entrante, ...memoire, travelDayHours: { day: dayIndex(s.gameTime), foot: 0, mount: 0, marched: false },
    ...objectifsPortes(s, (porteur) => (porteur && 'compagnie' in porteur && porteur.compagnie === entrante ? undefined : porteur)),
    compagnies: avecLaCompagnie(s.compagnies, entrante, ({ flags: _siens, memoire: _sienne, ...c }) => ({ ...c, reserve: c.reserve.filter((m) => !ids.has(m.heros.id)) })),
  };
  return { ...engagee, contratsOffertsAuGroupe: lieuxDesContrats(engagee).flatMap((lieu) => contratsOuverts(engagee, lieu)).map(cleDuContrat) };
}

/** Le groupe rentre à sa compagnie (`groupeRentre`), celle de la bande `bande` devient la compagnie du groupe
 *  (`groupeEngage`), ses héros et les emplacements au siège de `bande`, hors de toute scène, l'écran du lieu ouvert où elle
 *  se tient ; celle qui a joué chez elle y reprend son journal. MyEdO/game#5325 */
function donnerLeGroupe(get: Get, set: Set, { compagnie, siege }: BandeDUnJoueur): void {
  const { memoire } = garanti(compagnieParId(get(), compagnie), compagnie, 'compagnie qui prend le groupe');
  if (memoire) get().reprendreLeJournal(memoire);
  const { party: engages, flags, objectives, objectifsSoldes, etapesFranchies, ambitionsPrises, placesDAmbition, compagnies, compagnieDuGroupe, contratsOffertsAuGroupe, travelDayHours, meneurChoisi, explored, personnesVues, clues, dialogueHistory, abattus, combatsRapportes, ambitionsSoldees, net: laisse, tailleDuGroupe } = groupeEngage(groupeRentre(get()), compagnie);
  const net = {
    ...laisse, slots: Array.from({ length: tailleDuGroupe }, () => siege),
    ownership: { ...laisse.ownership, ...Object.fromEntries(engages.map((h) => [h.id, siege])) },
  };
  const groupe = get().campaignSceneId === null ? { net, party: engages } : premierJeuDuGroupe({ ...get(), net }, engages);
  set({
    ...groupe, flags, objectives, objectifsSoldes, etapesFranchies, ambitionsPrises, placesDAmbition, compagnies, compagnieDuGroupe, contratsOffertsAuGroupe, travelDayHours, meneurChoisi, explored, personnesVues, clues, dialogueHistory, abattus, combatsRapportes, ambitionsSoldees, enSceneDepuis: null,
    lieuOuvert: positionDuGroupe({ compagnies, compagnieDuGroupe }) !== null,
  });
}

/** La bande `bande` quitte la partie, que d'autres continuent : celle du groupe le laisse à la suivante (`donnerLeGroupe`), ses
 *  compagnies sortent de l'état (`retirerLaCompagnie`), ses minuteries et sa part des fins avec elles. Son siège reste à la
 *  table, sans compagnie. MyEdO/game#5325 */
export function quitterLaPartie(get: Get, set: Set, { participant, compagnie }: BandeDUnJoueur): void {
  const siennes = compagniesDuParticipant(get(), participant).map((c) => c.id);
  if (compagnie === get().compagnieDuGroupe) {
    const bandes = bandesDesJoueurs(get());
    donnerLeGroupe(get, set, bandes[(bandes.findIndex((b) => b.participant === participant) + 1) % bandes.length]);
  }
  for (const id of siennes) retirerLaCompagnie(get, set, id, 'quittee');
  const sans = <V,>(parts: Record<IdParticipantDeCampagne, V>): Record<IdParticipantDeCampagne, V> =>
    Object.fromEntries(Object.entries(parts).filter(([id]) => Number(id) !== participant));
  set((etat: EtatDeJeu) => ({
    finsTenues: sans(etat.finsTenues), finsAtteintes: sans(etat.finsAtteintes),
    scheduledEffects: etat.scheduledEffects.filter((effet) => effet.participant !== participant),
  }));
}
