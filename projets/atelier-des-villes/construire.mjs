// L'Atelier des villes, sa façade du noyau et ses villes, sous `dist/atelier-des-villes/`. Le plan du relevé n'y entre
// que par `--plan-local=<png>`, jamais dans une construction publiée.
// Usage : npm run atelier-des-villes:construire [-- --plan-local=<png>]
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePage, deposerLesRessourcesDImmersion, villesDImmersion } from '../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));
/** Le dossier de la construction. */
const SORTIE = join(ici, '../../dist/atelier-des-villes');

if (import.meta.main) {
  const plan = process.argv.find((arg) => arg.startsWith('--plan-local='))?.slice('--plan-local='.length);
  await construireUnePage({
    racine: ici,
    sortie: SORTIE,
    facade: 'atelier.ts',
    entree: 'page.ts',
    titre: 'Atelier des villes',
    theme: 'atelier-de-ville',
  });
  await deposerLesRessourcesDImmersion(SORTIE, villesDImmersion(), plan);
}
