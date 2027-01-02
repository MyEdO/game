/** L'entrée de la page de l'éditeur de campagne (`hotes/ancien/editeur`) : l'hôte n'importe aucun projet, elle lui donne leurs jeux. MyEdO/game#8123 */
import { ouvrirLEditeur } from '../../hotes/ancien/editeur/page';
import { JEUX_DES_PROJETS } from './jeuxDesProjets';

await ouvrirLEditeur(JEUX_DES_PROJETS);
