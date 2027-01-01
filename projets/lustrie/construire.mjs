// La page de campagne de Lustrie. MyEdO/game#7006, MyEdO/game#7024, MyEdO/game#7026
// Usage : npm run lustrie:construire
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));

if (import.meta.main) {
  await construireUnePage({
    racine: ici, sortie: join(ici, '../../dist/lustrie'), facade: 'skeggi.ts', entree: 'skeggi-page.ts', titre: 'Lustrie · Skeggi et Pahuax', theme: 'campagne',
  });
}
