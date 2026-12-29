// Construit la page des cinématiques (`../cinematiques.ts`) pour le navigateur, sous `dist/cinematiques/` à la racine
// du dépôt (ignoré par git), par la construction commune d'une page (`scripts/web/construire-une-page.mjs`) : la page, sa
// feuille (celle du kit dans une page, `page.css`, celle d’une scène, puis la sienne). MyEdO/game#7981
// Usage : node hotes/pions/cinematiques/construire.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePlanche } from '../../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));

if (import.meta.main) {
  await construireUnePlanche({ racine: ici, sortie: join(ici, '../../../dist/cinematiques'), entree: '../cinematiques.ts', feuilles: ['../../kit/page.css', '../../kit/piecesDeScene.css', '../../kit/devantLaScene.css', '../../kit/animation/scene.css', 'cinematiques.css'] });
}
