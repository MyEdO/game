// Les campagnes du jeu de rôle sur l'hôte 2D. MyEdO/game#5004
// Usage : npm run jeu-de-role:construire
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction. */
const SORTIE = join(ici, '../../dist/jeu-de-role');

if (import.meta.main) {
  await construireUnePage({
    racine: ici,
    sortie: SORTIE,
    facade: 'partie.ts',
    entree: 'page.ts',
    titre: 'Le jeu de rôle',
    theme: 'campagne',
  });
}
