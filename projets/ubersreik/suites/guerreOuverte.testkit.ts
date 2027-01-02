/** La guerre ouverte dans les rues d'Ubersreik : chaque relation hostile de la bibliothèque portée à `guerre`, le cran où
 *  deux compagnies se battent même en ville (`seBattent`). Rend l'annulation. MyEdO/game#7195 */
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../../../src/hote/catalogue';
import { jeuDuMondeOuvert } from '../../../src/hote/mondeOuvert';
import { campagneDuPaquet } from '../../../src/noyau';
import { contenu } from '../contenu';
import reglages from '../reglages.json';
import troupes from '../troupes.json';
import ubersreikProjet from '../ubersreik-projet.json';

const { worldMap } = ubersreikProjet;
const places = worldMap.places.map(({ compagnies = [], ...lieu }) => ({
  ...lieu, compagnies: compagnies.filter((c) => !c.faction || ['guet-d-ubersreik', 'doigts-crochus'].includes(c.faction.id)),
}));

/** La partie du projet, ses compagnies de faction au départ réduites au guet et aux Doigts crochus. */
export const { partie: enPetit } = jeuDuMondeOuvert({
  ...contenu, reglages, troupes, campagne: campagneDuPaquet({ ...ubersreikProjet, worldMap: { ...worldMap, places } }, 'ubersreik-projet.json'),
});

export function guerreOuverte(): () => void {
  const avant = bibliothequeDeLHote();
  const factions = avant['factions.json'] as readonly { relations?: readonly { attitude: string }[] }[];
  const enGuerre = factions.map((f) => ({ ...f, relations: f.relations?.map((r) => ({ ...r, attitude: r.attitude === 'hostile' ? 'guerre' : r.attitude })) }));
  remplacerLaBibliotheque({ ...avant, 'factions.json': enGuerre });
  return () => remplacerLaBibliotheque(avant);
}
