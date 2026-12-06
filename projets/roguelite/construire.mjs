// Construit l'hôte roguelite pour le navigateur, sous `dist/roguelite/` à la racine du dépôt (ignoré par git, hors de
// toute zone), par la construction commune d'une page de projet (`scripts/web/construire-une-page.mjs`) : la façade du
// noyau du roguelite, l'interface et la boucle de jeu, la page et sa feuille (celle du kit dans une page,
// `hotes/kit/page.css`, celle des pions, puis celle de chaque module de l'interface).
// Usage : npm run roguelite:construire
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction, que la recette sert. */
export const SORTIE = join(ici, '../../dist/roguelite');

if (import.meta.main) {
  await construireUnePage({
    racine: ici,
    sortie: SORTIE,
    facade: 'src/noyau/index.ts',
    entree: 'src/main.ts',
    // La feuille du kit dans une page, celle des pions (le plateau, l'écran de combat et la bande), puis celle de chaque module de
    // l'interface, à côté de lui, dans l'ordre de la cascade, la feuille du gabarit et de la fiche du kit avant celle
    // du module qui les habille.
    feuilles: ['../../hotes/kit/page.css', '../../hotes/pions/pions.css', 'src/ui/base.css', '../../hotes/kit/ecran.css', 'src/ui/ecran.css', 'src/ui/pieces.css', '../../hotes/kit/fiche.css', ...['fiche', 'services', 'lieux', 'combat'].map((f) => `src/ui/${f}.css`)],
  });
}
