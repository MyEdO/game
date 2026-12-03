/** La façade du noyau de l'Atelier des PNJ (`construire.mjs`) : ce que sa page lit du noyau, par sa porte et
 *  `src/hote`, sous le catalogue de la bibliothèque de l'hôte sans règle maison. Un outil sans partie : son état durable
 *  est son document. MyEdO/game#5705 */
import { bibliothequeDeLHote, composerLeJeu } from '../../src/hote/catalogue';
import {
  categoryByKey,
  emptyNarratif,
  fautesDeLEntite,
  ficheDuCombattant,
  ficheEditee,
  type CodexItem,
  type Faute,
  type FicheDuPorteur,
  type SceneEntity,
} from '../../src/noyau';

export { cheminLisible, weaponStatParts, type CodexItem, type Faute, type FicheDuPorteur } from '../../src/noyau';

/** Le catalogue de l'atelier. */
const CATALOGUE = composerLeJeu({ regles: {} });
/** L'atelier n'a aucun narratif de projet. */
const NARRATIF = emptyNarratif();

/** Les profils du bestiaire, tels que le Compendium les liste. */
export const profilsDuBestiaire = (): readonly CodexItem[] => categoryByKey('creatures', bibliothequeDeLHote(), CATALOGUE)!.items;

/** Le personnage du profil `id` du bestiaire. */
export const personnageDuProfil = (id: string): SceneEntity => ({ id: 'pnj', kind: 'personnage', pos: { x: 0, y: 0 }, creature: { id } });

/** La fiche du personnage `ent` (`ficheEditee`, puis `ficheDuCombattant`), ou ses fautes (`fautesDeLEntite`) s'il est
 *  refusé. */
export function ficheDuPersonnage(ent: SceneEntity): { fiche: FicheDuPorteur } | { fautes: readonly Faute[] } {
  const c = ficheEditee(ent, NARRATIF, CATALOGUE);
  return c ? { fiche: ficheDuCombattant(c, () => undefined)! } : { fautes: fautesDeLEntite(ent, CATALOGUE) };
}
