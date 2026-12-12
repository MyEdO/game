// Le roguelite ouvre sur la côte. L'ancien hameau garde sa propre page. MyEdO/game#6497
// Usage : npm run roguelite:construire
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction, que la recette sert. */
export const SORTIE = join(ici, '../../dist/roguelite');

if (import.meta.main) {
  const projet = { racine: ici, facade: 'src/noyau/index.ts' };
  await construireUnePage({
    ...projet, sortie: SORTIE, entree: 'src/lustrie.ts', titre: 'Lustrie · La colonie', theme: 'gestion',
  });
  await construireUnePage({
    ...projet, sortie: join(SORTIE, 'grisefosse'), entree: 'src/main.ts', titre: 'Grisefosse', theme: 'aventure', sousPage: true,
  });
}
