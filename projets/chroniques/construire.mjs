// Construit la page d'observation du projet chroniques pour le navigateur, sous `dist/chroniques/` à la racine du dépôt
// (ignoré par git, hors de toute zone), par la construction commune d'une page de projet
// (`scripts/web/construire-une-page.mjs`) : la façade du noyau (`partie.ts`), la page et ses feuilles (celle du kit dans
// une page, `hotes/kit/page.css`, celle de ses écrans, `hotes/kit/ecran.css`, celle des pions, puis celle de la page d'un jeu de campagne).
// Usage : npm run chroniques:construire
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction. */
const SORTIE = join(ici, '../../dist/chroniques');

if (import.meta.main) {
  await construireUnePage({
    racine: ici,
    sortie: SORTIE,
    facade: 'partie.ts',
    entree: 'page.ts',
    feuilles: ['../../hotes/kit/page.css', '../../hotes/kit/ecran.css', '../../hotes/pions/pions.css', '../../hotes/pions/pageDeCampagne.css'],
  });
}
