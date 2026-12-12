// Chroniques du Reikland sur le thème campagne du kit commun. MyEdO/game#5236
// Usage : npm run chroniques:construire
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction. */
const SORTIE = join(ici, '../../dist/chroniques');

if (import.meta.main) {
  await construireUnePage({
    racine: ici,
    sortie: SORTIE,
    facade: 'partie.ts',
    entree: 'page.ts',
    titre: 'Chroniques du Reikland',
    theme: 'campagne',
  });
}
