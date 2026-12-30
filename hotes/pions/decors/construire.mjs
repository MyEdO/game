// Construit la galerie des décors (`../galerieDesDecors.ts`) pour le navigateur, sous `dist/decors/` à la racine du dépôt
// (ignoré par git), par la construction commune d'une page (`scripts/web/construire-une-page.mjs`) : la page, ses feuilles
// (celles du kit dans une page, `page.css`, `piecesDeScene.css` et `plancheDeScene.css`, puis celle de la galerie). #6457
// Usage : node hotes/pions/decors/construire.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePlanche } from '../../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));

if (import.meta.main) {
  await construireUnePlanche({ racine: ici, sortie: join(ici, '../../../dist/decors'), entree: '../galerieDesDecors.ts', feuilles: ['../../kit/page.css', '../../kit/piecesDeScene.css', '../../kit/plancheDeScene.css', 'decors.css'] });
}
