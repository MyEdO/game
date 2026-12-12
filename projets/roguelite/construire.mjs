// Grisefosse sur le thème aventure du kit commun. MyEdO/game#5236
// Usage : npm run roguelite:construire
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction, que la recette sert. */
export const SORTIE = join(ici, '../../dist/roguelite');

if (import.meta.main) {
  await construireUnePage({
    racine: ici,
    sortie: SORTIE,
    facade: 'src/noyau/index.ts',
    entree: 'src/main.ts',
    titre: 'Grisefosse',
    theme: 'aventure',
  });
}
