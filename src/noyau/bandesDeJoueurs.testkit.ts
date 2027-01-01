/** Ce qu'une suite change aux bandes des joueurs d'une partie ouverte, par sa partie branchée. MyEdO/game#5325 */
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { garanti } from '../lib/garanti';
import { jeuBranche } from './branchement';
import { runFlow } from './effets/effets';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Set } from './flowTypes';
import { ecrireActeur } from './monde/combatants';
import type { Partie } from './partie';
import { bandesDesJoueurs } from './sieges';
import { rapporterLeLieu } from './tourDeCampagne/deroule';
import { idDeLieuSchema } from '../data/schemas/grammaire/lieu';

type EtatLu = Pick<Partie, 'etat'>;
const TUER: Flow = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'kill' }] } };

/** Branche la partie `partie`, où joue la suite. */
function brancher({ etat }: EtatLu) {
  etat().poserLeReseau(etat().net);
  return garanti(jeuBranche(), 'jeu', 'partie branchée');
}
/** Change à la partie `partie` ce que rend `changer`, que son prochain geste relit. */
export const changer = (partie: EtatLu, patch: Parameters<Set>[0]): void => brancher(partie).set(patch);
/** Joue ce que le lieu `lieu` rapporte à qui le tient (`rapporterLeLieu`) à la partie `partie`. */
export const faireRapporter = (partie: EtatLu, lieu: string): void => { const { get, set } = brancher(partie); rapporterLeLieu(get, set, idDeLieuSchema.parse(lieu)); };
/** Réduit les compagnies de la partie `partie` à celle du groupe, celles qui recrutent, celles des factions `factions` et la garde du lieu `garde`,
 *  la faction `rivale` hors de la carte, et retire du tour les ordres et trajets des autres : chaque semaine y jouerait sinon les batailles de toutes les bandes de l'IA. */
export const neGarderQue = (partie: EtatLu, { factions, garde, rivale }: { factions: readonly string[]; garde: string; rivale: string }): void => changer(partie, (s) => {
  const compagnies = s.compagnies.flatMap((c) => (c.faction === rivale ? [{ ...c, position: null }] : c.id === s.compagnieDuGroupe || c.candidats || factions.includes(c.faction ?? '') || c.position?.lieu === garde ? [c] : []));
  const desGardees = <V>(par: Record<string, V>): Record<string, V> => Object.fromEntries(Object.entries(par).filter(([id]) => compagnies.some((c) => c.id === id)));
  const tour = s.tourDeCampagne;
  return { compagnies, tourDeCampagne: tour && { ...tour, ordres: desGardees(tour.ordres), trajets: desGardees(tour.trajets) } };
});
/** Programme, à la bande de joueur de la faction `faction`, chaque Flow de `flows` une heure après le début du prochain tour. */
export const programmer = (partie: EtatLu, faction: string, ...flows: Flow[]): void => changer(partie, (s) => {
  const { participant } = garanti(bandesDesJoueurs(s).find((b) => compagnieParId(s, b.compagnie)!.faction === faction), faction, 'bande de joueur');
  return { scheduledEffects: [...s.scheduledEffects, ...flows.map((flow) => ({ participant, executeAt: s.gameTime + 60, flow }))] };
});
/** Épuise le Destin de chaque membre de la compagnie `compagnie` : nul n'y survit plus à sa mort. */
const sansDestin = (partie: EtatLu, compagnie: IdDeCompagnie): void =>
  changer(partie, (s) => ecrireActeur(s, effectifDeLaCompagnie(s, compagnie).map((h) => h.id), (h) => ({ ...h, fate: 0 })));
/** Tue au prochain tour toute la bande de la faction `faction` (`programmer`). */
export function aneantir(partie: EtatLu, faction: string): void {
  sansDestin(partie, garanti(partie.etat().compagnies.find((c) => c.faction === faction), faction, 'bande de la faction').id);
  programmer(partie, faction, TUER);
}
/** Tue le groupe de la partie `partie`. */
export function aneantirLeGroupe(partie: EtatLu): void {
  sansDestin(partie, partie.etat().compagnieDuGroupe);
  const { get, set } = brancher(partie);
  runFlow(get, set, TUER, 'Mort');
}
