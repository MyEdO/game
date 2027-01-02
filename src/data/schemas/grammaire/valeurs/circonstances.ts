/** Les circonstances du monde que lisent les Vents de magie (`domains.json › windModifiers`), que déclarent un temps, un milieu ou un lieu. VDM 22-27 ; VDM 11 */
import { enumNomme } from './enums';

/** VDM 22-27 ; VDM 11. */
export const domainCircumstanceSchema = enumNomme({
  'feu-proche': 'Proche d’un feu',
  'volcan-actif': 'Volcan actif',
  'ville-en-flammes': 'Ville en flammes',
  charnier: 'Charnier',
  'lieu-de-massacre': 'Lieu de massacre',
  'lieu-sans-mort': 'Lieu sans mort',
  'eau-abondante': 'Eau abondante',
  'milieu-sec': 'Milieu sec',
  'mois-sommerzeit': 'Mois de Sommerzeit',
  'mois-vorgeheim': 'Mois de Vorgeheim',
  'mois-ulriczeit': 'Mois d’Ulriczeit',
  'mois-vorhexen': 'Mois de Vorhexen',
  tour: 'Au sommet d’une tour',
  'colline-elevee': 'Colline élevée',
  'sommet-de-montagne': 'Sommet de montagne',
  'en-vol': 'En vol',
  'voyage-vers-equateur': 'Voyage vers l’équateur',
  'metaux-abondants': 'Métaux abondants',
  'temps-orageux': 'Temps orageux',
  'temps-brumeux': 'Temps brumeux',
  'temps-ensoleille': 'Temps ensoleillé',
  'brise-legere': 'Brise légère',
  ville: 'Ville',
  cite: 'Cité',
  'pleine-nature': 'Pleine nature',
  'region-reculee': 'Région reculée',
  middenheim: 'Middenheim',
  'assistance-chantee': 'Assistance chantée d’un tiers',
});

/** La circonstance que porte un mois, un temps, un vent, une visibilité ou un milieu : son champ et son libellé. */
export const circonstanceDuVentSchema = domainCircumstanceSchema.optional();
export const META_DE_LA_CIRCONSTANCE = { label: 'Circonstance des Vents', hint: 'Ce que les Vents de magie y trouvent ; absente, rien' };
