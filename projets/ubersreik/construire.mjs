// Ubersreik sur le thème campagne du kit commun. MyEdO/game#5236
// Usage : npm run ubersreik:construire
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage, deposerLesRessourcesDImmersion, villesDImmersion } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction. */
const SORTIE = join(ici, '../../dist/ubersreik');

if (import.meta.main) {
  const villes = villesDImmersion(ici);
  await construireUnePage({
    racine: ici,
    sortie: SORTIE,
    facade: 'partie.ts',
    entree: 'page.ts',
    titre: 'Ubersreik',
    theme: 'campagne',
  });
  await deposerLesRessourcesDImmersion(SORTIE, villes);
}
