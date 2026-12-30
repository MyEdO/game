/** Le nom d'un camp à l'écran et au journal. MyEdO/game#5210 */
import { t } from '../i18n';
import { campDesigne, campsDuBloc, campsPresents, type CampDesigne, type Jeu } from '../noyau/index';

/** Le nom que la rencontre donne au camp, sinon celui de son rang. */
export const nomDuCamp = ({ camp, nom }: CampDesigne): string => nom ?? t(`ecran.camp.${camp}`);

/** Les noms des camps alliés du bloc `bloc` présents à la bataille `battle`. */
export function nomDuBloc(battle: NonNullable<Jeu['battle']>, bloc: CampDesigne['camp']): string {
  const presents = campsPresents(battle), camps = campsDuBloc(battle, bloc).filter((c) => presents.includes(c));
  return camps.map((c) => nomDuCamp(campDesigne(battle, c))).join(' + ');
}
