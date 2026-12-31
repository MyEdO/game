/** LE CAMP D'UN COMBATTANT À L'ÉCRAN : sa relation à qui regarde la bataille, et le nom qui le dit quand elle en oppose plus de deux. */
import { bandeDe, blocDuGroupe, campDesigne, campOf, campsPresents, type Camp, type CampDeLaRencontre, type Combatant, type Jeu } from '../noyau';
import { nomDuCamp } from './nomDuCamp';

/** Un camp par les yeux de qui la bataille se voit : le sien et ses alliés (`groupe`), tout camp qui s'y bat contre lui (`ennemis`), ou `neutre`. */
export type CampEnVue = 'groupe' | 'ennemis' | 'neutre';

/** Le camp courant du combattant `c` (`campOf`) par les yeux de qui la bataille se voit (`blocDuGroupe`) : `groupe` s'il en est. MyEdO/game#6358 */
export const campEnVue = (etat: Parameters<typeof blocDuGroupe>[0], c: Parameters<typeof campOf>[0]): CampEnVue => {
  const camp = campOf(c);
  return camp === 'neutre' ? camp : camp === blocDuGroupe(etat) ? 'groupe' : 'ennemis';
};

/** Le camp du personnage `c` de la scène en vue, l'entité `id` : `neutre` s'il n'est l'adversaire d'aucune de ses rencontres. MyEdO/game#7827 */
export const campDuPersonnage = (etat: Parameters<typeof campEnVue>[0] & Pick<Jeu, 'scene'>, c: Parameters<typeof campEnVue>[1], id: string): CampEnVue => {
  const camp = campEnVue(etat, c);
  return camp === 'ennemis' && !etat.scene?.encounters.some((r) => r.members?.some((m) => m.camp !== 'groupe' && m.camp !== 'neutre' && m.entityId.id === id)) ? 'neutre' : camp;
};

/** Un camp et le nom qui le dit à l'écran (`nomDuCamp`). */
export interface Banniere { camp: CampDeLaRencontre; nom: string }
/** La bannière du camp `camp` dans la bataille de `etat` : quand elle oppose plus de deux camps, un seul adversaire ne se dit que
 *  par sa relation. MyEdO/game#5210 */
export function banniereDe({ battle }: Pick<Jeu, 'battle'>, camp: Camp): Banniere | null {
  return battle && camp !== 'neutre' && campsPresents(battle).length > 2 ? { camp, nom: nomDuCamp(campDesigne(battle, camp)) } : null;
}

/** La bannière du camp nommé où compte le combattant `c` (`bandeDe`, `banniereDe`). MyEdO/game#5210 */
export const banniereDuCombattant = (etat: Pick<Jeu, 'battle'>, c: Parameters<typeof bandeDe>[0]): Banniere | null => banniereDe(etat, bandeDe(c));

/** Le rang de carrière où se tient `c`, en chevrons sous chacun de ses portraits, dans un jeu qui range ses bandes (`ReglageDuTour.lieutenants`) ; `undefined` d'un autre jeu et
 *  de qui n'a pas de carrière. MyEdO/game#5215 */
export const chevronsDuCombattant = (etat: Partial<Pick<Jeu, 'reglageDuTour'>>, c: Pick<Combatant, 'career' | 'careerLevel'>): number | undefined =>
  (etat.reglageDuTour?.lieutenants && c.career ? c.careerLevel ?? 1 : undefined);
