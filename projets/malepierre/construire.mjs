// Malepierre sur le thème campagne du kit commun. MyEdO/game#5236
// Usage : npm run malepierre:construire ; `WFRP_FILMS=<dossier>` y joint les films de `reglages.json`
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction. */
const SORTIE = join(ici, '../../dist/malepierre');

const { films: FILMS } = JSON.parse(readFileSync(join(ici, 'reglages.json'), 'utf8'));

if (import.meta.main) {
  await construireUnePage({
    racine: ici,
    sortie: SORTIE,
    facade: 'partie.ts',
    entree: 'page.ts',
    titre: 'Malepierre',
    theme: 'campagne',
    films: process.env.WFRP_FILMS ? { dossier: process.env.WFRP_FILMS, ids: [FILMS.ouverture, ...Object.values(FILMS.factions)] } : undefined,
  });
}
