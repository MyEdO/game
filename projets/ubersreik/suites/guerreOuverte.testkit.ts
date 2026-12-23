/** La guerre ouverte dans les rues d'Ubersreik : chaque relation hostile de la bibliothèque portée à `guerre`, le cran où
 *  deux compagnies se battent même en ville (`seBattent`). Rend l'annulation. MyEdO/game#7195 */
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../../../src/hote/catalogue';

export function guerreOuverte(): () => void {
  const avant = bibliothequeDeLHote();
  const factions = avant['factions.json'] as readonly { relations?: readonly { attitude: string }[] }[];
  const enGuerre = factions.map((f) => ({ ...f, relations: f.relations?.map((r) => ({ ...r, attitude: r.attitude === 'hostile' ? 'guerre' : r.attitude })) }));
  remplacerLaBibliotheque({ ...avant, 'factions.json': enGuerre });
  return () => remplacerLaBibliotheque(avant);
}
