// La page de Lustrie sur le thème gestion du kit commun, et à côté d'elle, sous `skeggi/`, la page de campagne de Skeggi
// et Pahuax. MyEdO/game#6497, MyEdO/game#7006, MyEdO/game#7024
// Usage : npm run lustrie:construire
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction, que la recette sert. */
export const SORTIE = join(ici, '../../dist/lustrie');

if (import.meta.main) {
  await construireUnePage({
    racine: ici, sortie: SORTIE, facade: 'partie.ts', entree: 'page.ts', titre: 'Lustrie · La colonie', theme: 'gestion',
  });
  await construireUnePage({
    racine: ici, sortie: join(SORTIE, 'skeggi'), facade: 'skeggi.ts', entree: 'skeggi-page.ts', titre: 'Lustrie · Skeggi et Pahuax', theme: 'campagne',
  });
}
