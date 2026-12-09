// Construit la page de l'Atelier des PNJ pour le navigateur, sous `dist/atelier-pnj/` à la racine du dépôt (ignoré par
// git, hors de toute zone), par la construction commune d'une page de projet (`scripts/web/construire-une-page.mjs`) : la
// façade du noyau (`atelier.ts`), la page et ses feuilles (celle du kit dans une page, `hotes/kit/page.css`, son écran,
// où se pose le récit de la fin d'une rencontre, `hotes/kit/ecran.css`, celle des pions, où elle se rejoue, celle des
// plateaux, où se choisit celui d'une rencontre, puis la sienne), et `paquets.json`, les paquets de projet lus sur disque
// (`lireLesPaquets`). MyEdO/game#5706 MyEdO/game#6549
// Usage : npm run atelier-pnj:construire
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireLesPaquets } from '../../scripts/source/projetLivre.mjs';
import { construireUnePage } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction. */
const SORTIE = join(ici, '../../dist/atelier-pnj');

if (import.meta.main) {
  await construireUnePage({
    racine: ici,
    sortie: SORTIE,
    facade: 'atelier.ts',
    entree: 'page.ts',
    feuilles: ['../../hotes/kit/page.css', '../../hotes/kit/ecran.css', '../../hotes/pions/pions.css', '../../hotes/pions/plateaux/plateaux.css', 'atelier.css'],
  });
  writeFileSync(join(SORTIE, 'paquets.json'), JSON.stringify(lireLesPaquets()));
}
