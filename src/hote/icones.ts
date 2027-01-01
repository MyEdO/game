/**
 * LE DESSIN D'UNE ICÔNE pour les hôtes web (#3935) : celui que l'hôte dessine pour une `Icone` ou un bouton qui la cite
 * (`./elements`), lu au registre des icônes (`src/data/schemas/icons`), sans la façade du noyau, pour qu'une page qui
 * ne joue pas de partie (la planche du kit) ne la charge pas.
 */
import { ICON_DEFS, type DessinDIcone, type IconId } from '../data/schemas/icons';

/** Le dessin de l'icône `id` du registre des icônes : un tracé nu, que la primitive qui l'affiche peint à son trait, ou
 *  une pièce peinte (`DessinDIcone`) ; d'une arme nommée à sa forme (`iconeDeLObjet`), son icône. */
export const dessinDeLIcone = (id: string): DessinDIcone => ICON_DEFS[id.replace(/^arme\/[^/]+\//, '')];

/** Ce qui montre l'icône `icone` du registre : une commande de l'hôte ne peut en nommer une qui n'y est pas. */
export interface AIcone { icone?: IconId }
