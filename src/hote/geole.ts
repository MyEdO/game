/** Ce que l'écran dit d'un retenu. Lecteur PUR. */
import { catalogueDu, estDetention, formatJourImperial, formatMoney, fromBrass, libreAuTerme, type Catalogue, type Jeu } from '../noyau/index';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';

/** Où le retenu `d` est gardé, hors du jeu ou en geôle, et ce qui l'en sort : le montant à payer, la rançon d'un captif de guerre, ou son
 *  terme au jour impérial, qui le libère (`libreAuTerme`) ou décide de son sort. MyEdO/game#7658 */
export function texteDeLaGeole(etat: Jeu & { readonly catalogue?: Catalogue }, d: Jeu['detenus'][number]): PlayerText {
  if (!estDetention(d)) return d.terme === undefined ? t('ecran.horsDuMonde') : t('ecran.horsDuMonde.terme', { jour: formatJourImperial(d.terme, catalogueDu(etat)) });
  const { lieu, terme, amende, captif } = d;
  const place = etat.worldMap?.places.find((p) => p.id === lieu.lieu);
  const ou = [place?.services?.find((sv) => sv.id === lieu.etablissement)?.label, place?.label].filter(Boolean).join(', ');
  return amende !== undefined ? t(captif ? 'ecran.geole.rancon' : 'ecran.geole.amende', { ou, montant: formatMoney(fromBrass(amende)) })
    : terme !== undefined ? t(libreAuTerme(etat, d) ? 'ecran.geole.terme' : 'ecran.geole.sort', { ou, jour: formatJourImperial(terme, catalogueDu(etat)) }) : t(captif ? 'ecran.geole.guerre' : 'ecran.geole', { ou });
}
