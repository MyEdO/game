// L'éditeur de campagne, sous `dist/editeur/` : il s'ouvre sur le dépôt que sert `npm run editeur:ouvrir`. MyEdO/game#5004
// Usage : npm run editeur:ouvrir
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage } from '../../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));

if (import.meta.main) {
  await construireUnePage({ racine: ici, sortie: join(ici, '../../../dist/editeur'), facade: '../../../scripts/web/jeuxDesProjets.ts', entree: '../../../scripts/web/editeur.ts', titre: 'L’éditeur de campagne', theme: 'edition' });
}
