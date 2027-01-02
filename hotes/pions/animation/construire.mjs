// Construit la page d'essai du studio d'animation (`../animation.ts`) pour le navigateur, sous `dist/animation/` à la racine
// du dépôt (ignoré par git), par la construction commune d'une page (`scripts/web/construire-une-page.mjs`) : la page, sa
// feuille (celle du kit dans une page, `page.css`, puis la sienne). MyEdO/game#7981
// Usage : node hotes/pions/animation/construire.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePlanche } from '../../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));

if (import.meta.main) {
  await construireUnePlanche({ racine: ici, sortie: join(ici, '../../../dist/animation'), entree: '../animation.ts', feuilles: ['../../kit/page.css', '../../kit/piecesDeScene.css', '../../kit/plancheDeScene.css', 'animation.css'] });
}
