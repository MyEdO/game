// Le Compendium seul, sous `dist/compendium/` : consulté tel quel, écrit quand `npm run compendium:ouvrir` le sert sur le dépôt. MyEdO/game#5004
// Usage : npm run compendium:construire
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage } from '../../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));

if (import.meta.main) {
  await construireUnePage({ racine: ici, sortie: join(ici, '../../../dist/compendium'), entree: 'page.ts', titre: 'Le Compendium', theme: 'compendium' });
}
