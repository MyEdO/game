// Construit la page des plateaux de combat des projets (`../plateaux.ts`) pour le navigateur, sous `dist/plateaux/` à la
// racine du dépôt (ignoré par git), par la construction commune d'une page (`scripts/web/construire-une-page.mjs`) : la
// page, sa feuille (celle du kit dans une page, `page.css`, puis celle des plateaux), et `paquets.json`, les paquets de
// projet lus sur disque (`PAQUETS_LUS`, `scripts/source/paquetsLus.mjs`). #6458
// Usage : node hotes/pions/plateaux/construire.mjs
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chargerAssets } from '../../godot/asset/charger.mjs';
import { construireUnePlanche } from '../../../scripts/web/construire-une-page.mjs';

const ici = dirname(fileURLToPath(import.meta.url));

if (import.meta.main) {
  const sortie = join(ici, '../../../dist/plateaux');
  await construireUnePlanche({ racine: ici, sortie, entree: '../plateaux.ts', feuilles: ['../../kit/page.css', 'plateaux.css'] });
  const { PAQUETS_LUS } = await chargerAssets(["export { PAQUETS_LUS } from '/scripts/source/paquetsLus.mjs';"]);
  writeFileSync(join(sortie, 'paquets.json'), JSON.stringify(PAQUETS_LUS));
}
