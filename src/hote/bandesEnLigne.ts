/** LES BANDES DES JOUEURS AU MONDE D'UNE PARTIE EN LIGNE (MyEdO/game#5325) : celle de chaque faction, à son siège, la partie
 *  que le monde lui envoie et celle qu'il en reçoit, la semaine qu'il attend encore, les refus en texte. */
import {
  bandesDesJoueurs,
  coeurDeLaPartie,
  compagnieParId,
  fenetreDeLaBande,
  humanizeRefus,
  mondeOuvertPar,
  partieDeLAffaire,
  siegesEnAttente,
  type Coeur,
  type SaveGame,
} from '../noyau/index';
import type { SorteDePartie } from './coop/protocol';
import { garanti } from '../lib/garanti';
import type { PartieAuGroupe } from './partie';
import type { PartieDeCampagne } from './partieDeCampagne';
import { sauvegardable } from './sauvegardes';
import { NOM_DE_VERBE } from './verbes.generated';

type Monde = PartieAuGroupe['partie'];

/** La bande d'un joueur au monde : sa compagnie, et le participant qui la tient. */
export interface BandeDuMonde { compagnie: string; participant: number }

/** Donne au siège `siege` la bande de la faction `faction` ; celle du siège 0 est déjà à l'hôte. */
export function donnerLaBande(monde: Monde, faction: string, siege: number): BandeDuMonde {
  const compagnie = garanti(monde.etat().compagnies.find((c) => c.faction === faction && !c.candidats), faction, 'bande de la faction').id;
  if (siege !== 0) monde.envoyer({ type: NOM_DE_VERBE.affecterLaCompagnieAuSiege, args: [compagnie, siege] });
  return { compagnie, participant: compagnieParId(monde.etat(), compagnie)?.participant ?? 0 };
}

/** Le cœur de règles du monde. */
export const coeurDuMonde = (monde: Monde): Coeur => coeurDeLaPartie(monde.etat().catalogue);

/** La bande `bande` est-elle encore au monde ? */
export const bandeAuMonde = (monde: Monde, bande: BandeDuMonde): boolean => compagnieParId(monde.etat(), bande.compagnie) !== undefined;

/** Les bandes des joueurs d'un monde repris, par faction. */
export const bandesReprises = (monde: Monde): Map<string, BandeDuMonde> => new Map(bandesDesJoueurs(monde.etat())
  .flatMap(({ compagnie, participant }) => { const { faction } = compagnieParId(monde.etat(), compagnie)!; return faction === undefined ? [] : [[faction, { compagnie, participant }]]; }));

/** Le monde au repos, entre deux semaines : rien ne s'y joue, et il se sauve. */
export function mondeAuRepos(monde: Monde): boolean {
  const s = monde.etat();
  return sauvegardable(s) && !s.pendingCascade && !s.suspendedCascades.length && !s.tourDeCampagne?.rencontres.length && !Object.keys(s.tourDeCampagne?.ordres ?? {}).length;
}

/** La sauvegarde `save` d'un monde de la campagne `campagne`, rouverte par son participant `participant` (`mondeOuvertPar`). */
export function mondeDuParticipant(campagne: PartieDeCampagne, save: SaveGame, participant: number): SaveGame {
  if (participant === 0) return save;
  const { partie } = campagne.recharger(save);
  try {
    return mondeOuvertPar(partie.etat(), participant, save.savedAt);
  } finally {
    partie.fermer();
  }
}

/** La partie `sorte` de la bande `bande`, ou le refus du monde. */
export function partieDeLaBande(monde: Monde, bande: BandeDuMonde, sorte: SorteDePartie): SaveGame | { refus: string } {
  if (sorte === 'affaire') return partieDeLAffaire(monde.etat(), bande.compagnie);
  if (sorte === 'jet') return fenetreDeLaBande(monde.etat(), bande.compagnie);
  const r = monde.envoyerLaBande(bande.compagnie);
  return r.partie ?? { refus: humanizeRefus(garanti(r.refus, 'refus', 'bande non envoyée'), monde.etat().catalogue) };
}

/** Rend au monde la partie `save` d'une bande, ou dit son refus. */
export function refusDeRendre(monde: Monde, save: SaveGame): string | null {
  const { refus } = monde.rendreLaBande(save);
  return refus ? humanizeRefus(refus, monde.etat().catalogue) : null;
}

/** Les sièges des autres joueurs dont le monde attend encore les ordres de la semaine. */
export const siegesAttendus = (monde: Monde): readonly number[] => siegesEnAttente(monde.etat());
