/**
 * LES BANDES DES JOUEURS (`bandesDesJoueurs`) : une par participant de la campagne, dont une au groupe. Le monde que chacune
 * lit, ses minuteries, et son départ de la partie. MyEdO/game#5325 ; MyEdO/game#6355
 */
import type { Get, Set } from './flowTypes';
import type { EtatDeJeu, Jeu } from './etat';
import type { Objective } from './etatDeBataille';
import type { IdDeCompagnie } from './designations';
import {
  avecLaCompagnie,
  compagnieParId,
  compagniesDuParticipant,
  drapeauxALaBascule,
  effectifDeLaCompagnie,
  groupeSansBande,
  ID_DE_LA_COMPAGNIE_SANS_BANDE,
  participantDeLaCompagnie,
} from './compagnies';
import { cleDuContrat, contratsOuverts, lieuxDesContrats } from './lieuFlow';
import { memoireDeLaCompagnie, memoireDuGroupe, minuteriesNeuves } from './partDesCles';
import { patchDeLaMiseEnReserve } from './compositionDuGroupe';
import type { IdParticipantDeCampagne } from './participantsDeCampagne';
import { bandesDesJoueurs, type BandeDUnJoueur } from './sieges';
import { retirerLaCompagnie } from './tourDeCampagne/compagnies';
import { dayIndex } from '../engine/clock';
import type { AvantLEcheance, ScheduledEffect } from './pendings/echeances';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** `s` tel que la bande de compagnie `compagnie` le lit : inchangé si elle est au groupe, sinon le groupe rentré
 *  (`groupeRentre`) et elle engagée (`groupeEngage`). PUR. MyEdO/game#5325 */
export const vuDeLaBande = (s: Jeu, compagnie: IdDeCompagnie, cat: Catalogue = catalogueDuProcessus()): Jeu =>
  (compagnie === s.compagnieDuGroupe ? s : groupeEngage(groupeRentre(s), compagnie, cat));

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
 *  autre bande (`bandesDesJoueurs`), et les minuteries (`minuteriesNeuves`), sans participant. MyEdO/game#5325 */
export function donnerAuxAutresBandes(set: Set, avant: AvantLEcheance): void {
  set((s: Jeu) => {
    const poses = Object.fromEntries(Object.entries(s.flags).filter(([flag, valeur]) => valeur !== avant.flags[flag]));
    const autres = Object.keys(poses).length ? bandesDesJoueurs(s).filter((b) => b.compagnie !== s.compagnieDuGroupe) : [];
    const neuves = new Set(minuteriesNeuves(avant.scheduledEffects, s.scheduledEffects));
    return {
      compagnies: autres.reduce((compagnies, b) => avecLaCompagnie(compagnies, b.compagnie, (c) => ({ ...c, flags: { ...c.flags, ...poses } })), s.compagnies),
      scheduledEffects: s.scheduledEffects.map((effet) => {
        if (!neuves.has(effet)) return effet;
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

/** `s`, le groupe engagé rentré en tête de la réserve de sa compagnie, qui reprend la mémoire
 *  (`Compagnie.memoire`) et les objectifs de la partie, ses drapeaux à la bascule (`drapeauxALaBascule`) ; un groupe sans bande (`groupeSansBande`) sort de l'état. PUR. */
function groupeRentre(s: Jeu): Jeu {
  if (groupeSansBande(s)) {
    const portes = <O extends Pick<Objective, 'porteur'>>(entrees: O[]): O[] => entrees.filter((o) => o.porteur);
    return {
      ...s, compagnies: s.compagnies.filter((c) => c.id !== s.compagnieDuGroupe),
      objectives: portes(s.objectives), objectifsSoldes: portes(s.objectifsSoldes), etapesFranchies: portes(s.etapesFranchies), ambitionsPrises: portes(s.ambitionsPrises), placesDAmbition: portes(s.placesDAmbition),
    };
  }
  const sortante = s.compagnieDuGroupe;
  const { net, party, compagnies } = patchDeLaMiseEnReserve(s, s.party.map((h) => h.id));
  const engages = new Set(s.party.map((h) => h.id));
  return {
    ...s, net, party,
    ...objectifsPortes(s, (porteur) => porteur ?? { compagnie: sortante }),
    compagnies: avecLaCompagnie(compagnies, sortante, (c) => ({
      ...c, reserve: [...c.reserve.filter((m) => engages.has(m.heros.id)), ...c.reserve.filter((m) => !engages.has(m.heros.id))], memoire: memoireDuGroupe(s),
    })),
  };
}

/** `s`, sans groupe engagé, la compagnie `entrante` au groupe : ses membres sans logement, les vivants s'il en reste, dans
 *  la taille du groupe ; ses drapeaux (`drapeauxALaBascule`), sa mémoire et ses objectifs, à la partie ; et les contrats qui lui sont ouverts. PUR. */
function groupeEngage(s: Jeu, entrante: IdDeCompagnie, cat: Catalogue = catalogueDuProcessus()): Jeu {
  const { reserve } = garanti(compagnieParId(s, entrante), entrante, 'compagnie qui prend le groupe');
  const presents = reserve.filter((m) => m.lieu === null).map((m) => m.heros);
  const vivants = presents.filter((h) => !h.dead);
  const party = (vivants.length ? vivants : presents).slice(0, s.tailleDuGroupe);
  const ids = new Set(party.map((h) => h.id));
  const { flags, compagnies } = drapeauxALaBascule(s, entrante);
  const engagee: Jeu = {
    ...s, party, flags, compagnieDuGroupe: entrante, ...memoireDeLaCompagnie(s, entrante, cat), travelDayHours: { day: dayIndex(s.gameTime), foot: 0, mount: 0, marched: false },
    ...objectifsPortes(s, (porteur) => (porteur && 'compagnie' in porteur && porteur.compagnie === entrante ? undefined : porteur)),
    compagnies: avecLaCompagnie(compagnies, entrante, ({ memoire: _sienne, ...c }) => ({ ...c, reserve: c.reserve.filter((m) => !ids.has(m.heros.id)) })),
  };
  return { ...engagee, contratsOffertsAuGroupe: lieuxDesContrats(engagee).flatMap((lieu) => contratsOuverts(engagee, lieu)).map(cleDuContrat) };
}

/** `s` dont le participant local ne tient aucune bande : le groupe rentré (`groupeRentre`), une compagnie sans membre, sans
 *  faction ni place, au groupe (`groupeSansBande`). PUR. MyEdO/game#5325 */
export function sansBandeAuGroupe(s: Jeu, cat: Catalogue = catalogueDuProcessus()): Jeu {
  const rentre = groupeRentre(s);
  return groupeEngage({ ...rentre, compagnies: [...rentre.compagnies, { id: ID_DE_LA_COMPAGNIE_SANS_BANDE, label: t('compagnie.duGroupe'), reserve: [], position: null }] }, ID_DE_LA_COMPAGNIE_SANS_BANDE, cat);
}

/** Le joueur du groupe n'a plus de bande (`sansBandeAuGroupe`), hors de toute scène ; son journal lui reste. MyEdO/game#5325 */
export function laisserLeGroupe(get: Get, set: Set): void {
  const { net, party, flags, objectives, objectifsSoldes, etapesFranchies, ambitionsPrises, placesDAmbition, compagnies, compagnieDuGroupe, contratsOffertsAuGroupe, travelDayHours, meneurChoisi, explored, personnesVues, clues, dialogueHistory, abattus, combatsRapportes, ambitionsSoldees, jauges } = sansBandeAuGroupe(get(), get().catalogue);
  set({
    net, party, flags, objectives, objectifsSoldes, etapesFranchies, ambitionsPrises, placesDAmbition, compagnies, compagnieDuGroupe, contratsOffertsAuGroupe, travelDayHours, meneurChoisi, explored, personnesVues, clues, dialogueHistory, abattus, combatsRapportes, ambitionsSoldees, jauges,
    enSceneDepuis: null, lieuOuvert: false,
  });
}

/** La bande `bande` quitte la partie, que d'autres continuent : celle du groupe le laisse (`laisserLeGroupe`), ses
 *  compagnies sortent de l'état (`retirerLaCompagnie`), ses minuteries et sa part des fins avec
 *  elles. Son joueur reste à la table, sans compagnie. MyEdO/game#5325 */
export function quitterLaPartie(get: Get, set: Set, { participant, compagnie }: BandeDUnJoueur): void {
  const siennes = compagniesDuParticipant(get(), participant).map((c) => c.id);
  if (compagnie === get().compagnieDuGroupe) laisserLeGroupe(get, set);
  for (const id of siennes) retirerLaCompagnie(get, set, id, 'quittee');
  const sans = <V,>(parts: Record<IdParticipantDeCampagne, V>): Record<IdParticipantDeCampagne, V> =>
    Object.fromEntries(Object.entries(parts).filter(([id]) => Number(id) !== participant));
  set((etat: EtatDeJeu) => ({
    finsTenues: sans(etat.finsTenues), finsAtteintes: sans(etat.finsAtteintes),
    scheduledEffects: etat.scheduledEffects.filter((effet) => effet.participant !== participant),
  }));
}
