// Construit la planche avant/après des pions et des décors (`../avantApres.ts`) pour le navigateur, sous
// `dist/pions-avant-apres/` à la racine du dépôt (ignoré par git), par la construction commune d'une page
// (`scripts/web/construire-une-page.mjs`), avec la capture d'avant (`avant/`) à côté d'elle. #6428
// Usage : node hotes/pions/avant-apres/construire.mjs
import { cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePlanche } from '../../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));

if (import.meta.main) {
  const sortie = join(ici, '../../../dist/pions-avant-apres');
  await construireUnePlanche({ racine: ici, sortie, entree: '../avantApres.ts', feuilles: ['../../kit/page.css', 'avant-apres.css'] });
  cpSync(join(ici, 'avant'), join(sortie, 'avant'), { recursive: true, filter: (f) => !f.endsWith('.json') });
}
