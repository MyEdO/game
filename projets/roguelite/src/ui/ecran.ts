/** Les choix de Grisefosse pour le socle de la compagnie et les cartons de salle. MyEdO/game#5236 */
import * as J from '../jeu';
import type { Visee } from '../noyau';
import { aventure, preferencesDAventure, type SocleDAventure } from '../../../../hotes/ancien/compositionDAventure';
import { carteDeHeros } from './pieces';

/** Les héros disponibles d'abord, puis les hors de combat, puis ceux qui séjournent à un bâtiment. LDB 12 l.195 */
export type Socle = SocleDAventure<J.Heros, Visee>;
/** Le socle et les lieux sous le catalogue de la partie `cat`, que lit la carte de chaque héros (`carteDeHeros`). */
const sousLeCatalogue = (cat: J.Catalogue) => aventure<J.Heros, Visee>({
  priorite: (h) => (h.sejour ? 2 : J.valide(h) ? 0 : 1),
  carte: (h, ...reste) => carteDeHeros(h, cat, ...reste),
});
export const ecran = (cat: J.Catalogue, o: Parameters<ReturnType<typeof sousLeCatalogue>['ecran']>[0]) => sousLeCatalogue(cat).ecran(o);
/** Un lieu montré avant toute partie, son socle vide. #7810 */
export const lieuSansPartie = aventure<never, never>({ priorite: (h) => h, carte: (h) => h }).lieuDAventure;
export const lieuDAventure = (cat: J.Catalogue, o: Parameters<ReturnType<typeof sousLeCatalogue>['lieuDAventure']>[0]) => sousLeCatalogue(cat).lieuDAventure(o);

export const { taille } = preferencesDAventure('grisefosse-taille');
