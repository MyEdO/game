// Atelier des PNJ sur le thème atelier du kit commun. MyEdO/game#5236
// Usage : npm run atelier-pnj:construire
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lireLesPaquets } from '../../scripts/source/projetLivre.mjs';
import { construireUnePage } from '../../scripts/web/construire-une-page.mjs';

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
    theme: 'atelier-classique',
  });
  writeFileSync(join(SORTIE, 'paquets.json'), JSON.stringify(await lireLesPaquets()));
}
