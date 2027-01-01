/** La guerre ouverte dans les rues d'Ubersreik : chaque relation hostile de la bibliothèque portée à `guerre`, le cran où
 *  deux compagnies se battent même en ville (`seBattent`). Rend l'annulation. MyEdO/game#7195 */
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../../../src/hote/catalogue';
import { changer } from '../../../src/noyau/bandesDeJoueurs.testkit';
import { partie } from '../partie';

/** La partie du projet, ses compagnies de faction réduites au guet et aux Doigts crochus. */
export const enPetit: typeof partie = {
  ...partie,
  ouvrir: (...entrees) => {
    const o = partie.ouvrir(...entrees);
    changer(o.partie, ({ compagnies }) => ({ compagnies: compagnies.filter((c) => !c.faction || ['guet-d-ubersreik', 'doigts-crochus'].includes(c.faction)) }));
    return o;
  },
};

export function guerreOuverte(): () => void {
  const avant = bibliothequeDeLHote();
  const factions = avant['factions.json'] as readonly { relations?: readonly { attitude: string }[] }[];
  const enGuerre = factions.map((f) => ({ ...f, relations: f.relations?.map((r) => ({ ...r, attitude: r.attitude === 'hostile' ? 'guerre' : r.attitude })) }));
  remplacerLaBibliotheque({ ...avant, 'factions.json': enGuerre });
  return () => remplacerLaBibliotheque(avant);
}
