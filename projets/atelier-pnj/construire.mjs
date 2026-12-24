// Atelier des PNJ sur le thème atelier du kit commun. MyEdO/game#5236
// Usage : npm run atelier-pnj:construire
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage, deposerLesPaquets } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction. */
const SORTIE = join(ici, '../../dist/atelier-pnj');

if (import.meta.main) {
  await construireUnePage({
    racine: ici,
    sortie: SORTIE,
    facade: 'atelier.ts',
    entree: 'page.ts',
    titre: 'Atelier des PNJ',
    theme: 'atelier',
  });
  await deposerLesPaquets(SORTIE);
}
