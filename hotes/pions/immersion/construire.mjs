// Construit la planche autonome sous `dist/immersion/`.
// Usage : node hotes/pions/immersion/construire.mjs
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { construireUnePlanche, deposerLesRessourcesDImmersion, villesDImmersion } from '../../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));

if (import.meta.main) {
  const villes = villesDImmersion();
  const sortie = join(ici, '../../../dist/immersion');
  await construireUnePlanche({ racine: ici, sortie, entree: '../immersion.ts', feuilles: ['../../kit/page.css', 'immersion.css', '../../kit/piecesDeScene.css', '../../kit/devantLaScene.css', '../../kit/guideDeVille.css'] });
  await deposerLesRessourcesDImmersion(sortie, villes);
}
