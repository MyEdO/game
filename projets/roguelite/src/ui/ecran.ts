/** Les choix de Grisefosse pour le socle de la compagnie et les cartons de salle. MyEdO/game#5236 */
import * as J from '../jeu';
import type { Visee } from '../noyau';
import { aventure } from '../../../../hotes/pions/compositionDAventure';
import { HAUTEURS_DE_VUE, reglageDeTaille, type SocleDAventure } from '../../../../hotes/pions/ecranDAventure';
import { carteDeHeros } from './pieces';

/** Les héros disponibles d'abord, puis les hors de combat, puis ceux qui séjournent à un bâtiment. LDB 12 l.195 */
export type Socle = SocleDAventure<J.Heros, Visee>;
export const { ecran, lieuDAventure } = aventure<J.Heros, Visee>({
  priorite: (h) => (h.sejour ? 2 : J.valide(h) ? 0 : 1),
  carte: carteDeHeros,
});

export const TAILLES = HAUTEURS_DE_VUE;
export type Taille = keyof typeof TAILLES;
export const { tailleChoisie, choisirLaTaille, hauteurDeVue } = reglageDeTaille('grisefosse-taille');
