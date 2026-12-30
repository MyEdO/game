import type { Vignette } from '../../../hotes/ancien/compositionDAventure';
import type { TypeDeSalle } from './jeu';

/** La gravure d'une salle : la rencontre et le blessé se tiennent au bord du chemin, l'autel et le puits gardent un
 *  butin. */
export const VIGNETTE_DE_SALLE: Record<TypeDeSalle, Vignette> = {
  combat: 'combat', elite: 'elite', camp: 'camp', tresor: 'tresor', rencontre: 'camp', autel: 'tresor', puits: 'tresor', blesse: 'camp', boss: 'boss',
};
