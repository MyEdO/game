import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import type { CharKey } from './types';
import type { PosteDeRecompense } from './modeleDeProgression';

/** Ce qu'une donnée d'auteur porte de fautif, en données : ses champs citent les ids et les valeurs écrits, sans libellé
 *  à résoudre, si bien qu'un schéma la dit sans catalogue (`texteDeLaFaute`). #6853 */
export type FauteDeDonnee =
  | { motif: 'parcoursVide' }
  | { motif: 'parcoursNiveauInconnu'; carriere: string; niveau: number }
  | { motif: 'parcoursCarriereAProlonger'; carriere: string; prolongee: string; niveau: number }
  | { motif: 'parcoursTalentsHorsParcours' | 'parcoursCompetencesHorsParcours'; carriere: string }
  | { motif: 'parcoursTalentNonOffert'; ref: string; carriere: string }
  | { motif: 'parcoursCompetenceSansEmplacement'; competence: string; carriere: string }
  | { motif: 'parcoursDotationSansEmplacement'; adresse: string; carriere: string; niveau: number }
  | { motif: 'parcoursDotationHorsValeurs'; valeur: string | number; adresse: string }
  | { motif: 'ficheEspeceInconnue'; espece: string }
  | { motif: 'ficheVarianteNonOfferte'; variante: string }
  | { motif: 'ficheOptionNonOfferte'; option: string }
  | { motif: 'ficheCaracteristiqueInexistante'; ref: CharKey }
  | { motif: 'ficheTalentAuDelaDuMaxi' | 'ficheTalentInterditALEspece' | 'ficheTalentIncompatible'; ref: string }
  | { motif: 'baremePosteFixe'; poste: PosteDeRecompense; px: number }
  | { motif: 'baremeHorsFourchette'; poste: PosteDeRecompense; min: number; max: number };

/** La phrase d'une faute de donnée, adressée à l'auteur. */
export const texteDeLaFaute = (faute: FauteDeDonnee): PlayerText => t(`refus.${faute.motif}`, faute);
