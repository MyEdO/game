// Construit la planche du kit (`planche.ts`, montée par son point d'entrée `hotes/pions/plancheDuKit.ts`) pour le
// navigateur, sous `dist/kit/` à la racine du dépôt (ignoré par git), par la construction commune d'une page
// (`scripts/web/construire-une-page.mjs`) : la page, sa feuille (celle du kit dans
// une page, `page.css`, celles des pièces en scène, puis celle de la planche). #5971
// Usage : node hotes/kit/construire.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePlanche } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));

if (import.meta.main) {
  await construireUnePlanche({ racine: ici, sortie: join(ici, '../../dist/kit'), entree: '../pions/plancheDuKit.ts', feuilles: ['page.css', 'piecesDeScene.css', 'grandeScene.css', 'accueilDeScene.css', 'vitrineDeScene.css', 'plancheDeScene.css', 'planche.css'] });
}
