/** Les choix de Grisefosse pour le socle de la compagnie et les cartons de salle. MyEdO/game#5236 */
import * as J from '../jeu';
import type { Visee } from '../noyau';
import { vignetteDeSalle, type Vignette } from '../../../../hotes/pions/vignettesDAventure';
import {
  cartonDAventure, ecranDAventure, HAUTEURS_DE_VUE, reglageDeTaille,
  type CartonDAventure, type EcranDAventure, type SocleDAventure,
} from '../../../../hotes/pions/ecranDAventure';
import { carteDeHeros } from './pieces';

export type Carton = CartonDAventure<Vignette>;
export const carton = (o: Carton): string => cartonDAventure(o, vignetteDeSalle);

/** Les héros disponibles d'abord, puis les hors de combat, puis ceux qui séjournent à un bâtiment. LDB 12 l.195 */
export type Socle = SocleDAventure<J.Heros, Visee>;
export const ecran = (o: EcranDAventure<J.Heros, Visee>): string => ecranDAventure(o, {
  priorite: (h) => (h.sejour ? 2 : J.valide(h) ? 0 : 1),
  carte: carteDeHeros,
});

export const TAILLES = HAUTEURS_DE_VUE;
export type Taille = keyof typeof TAILLES;
export const { tailleChoisie, choisirLaTaille, hauteurDeVue } = reglageDeTaille('grisefosse-taille');
