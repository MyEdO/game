/** LES BANDES DES JOUEURS AU MONDE D'UNE PARTIE EN LIGNE (MyEdO/game#5325) : celle de chaque faction, à son siège, la partie
 *  que le monde lui envoie et celle qu'il en reçoit, la semaine qu'il attend encore, les refus en texte. */
import { coeurDeLaPartie, compagnieParId, humanizeRefus, siegesEnAttente, type Coeur, type SaveGame } from '../noyau/index';
import { garanti } from '../lib/garanti';
import type { PartieAuGroupe } from './partie';

type Monde = PartieAuGroupe['partie'];

/** La bande d'un joueur au monde : sa compagnie, et le participant qui la tient. */
export interface BandeDuMonde { compagnie: string; participant: number }

/** Donne au siège `siege` la bande de la faction `faction` ; celle du siège 0 est déjà à l'hôte. */
export function donnerLaBande(monde: Monde, faction: string, siege: number): BandeDuMonde {
  const compagnie = garanti(monde.etat().compagnies.find((c) => c.faction === faction && !c.candidats), faction, 'bande de la faction').id;
  if (siege !== 0) monde.envoyer({ type: 'affecterLaCompagnieAuSiege', args: [compagnie, siege] });
  return { compagnie, participant: compagnieParId(monde.etat(), compagnie)?.participant ?? 0 };
}

/** Le cœur de règles du monde. */
export const coeurDuMonde = (monde: Monde): Coeur => coeurDeLaPartie(monde.etat().catalogue);

/** La bande `bande` est-elle encore au monde ? */
export const bandeAuMonde = (monde: Monde, bande: BandeDuMonde): boolean => compagnieParId(monde.etat(), bande.compagnie) !== undefined;

/** La partie de la bande `bande`, ou le refus du monde. */
export function partieDeLaBande(monde: Monde, bande: BandeDuMonde): SaveGame | { refus: string } {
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
