// Construit la page des plateaux de combat des projets (`../plateaux.ts`) pour le navigateur, sous `dist/plateaux/` à la
// racine du dépôt (ignoré par git), par la construction commune d'une page (`scripts/web/construire-une-page.mjs`) : la
// page, ses feuilles (celles du kit dans une page, `page.css`, `piecesDeScene.css` et `plancheDeScene.css`, puis celle des plateaux), et `paquets.json`, les paquets de
// projet lus sur disque (`lireLesPaquets`). #6458
// Usage : node hotes/pions/plateaux/construire.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireLesPaquets } from '../../../scripts/source/projetLivre.mjs';
import { construireUnePlanche } from '../../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));

if (import.meta.main) {
  const sortie = join(ici, '../../../dist/plateaux');
  await construireUnePlanche({ racine: ici, sortie, entree: '../plateaux.ts', feuilles: ['../../kit/page.css', '../../kit/piecesDeScene.css', '../../kit/plancheDeScene.css', 'plateaux.css'] });
  writeFileSync(join(sortie, 'paquets.json'), JSON.stringify(lireLesPaquets()));
}
