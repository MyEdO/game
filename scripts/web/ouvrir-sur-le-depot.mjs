// Construit une page qui écrit au dépôt et la sert sur lui : le Compendium, dont l'atelier écrit les fichiers de `src/data`,
// ou le livre d'un projet, ou l'éditeur, qui écrit les projets manuscrits. MyEdO/game#5004, MyEdO/game#5218
// Usage : npm run compendium:ouvrir [-- <dossier sous projets/>] | npm run editeur:ouvrir
import { execFileSync } from 'node:child_process';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { servir } from '../../hotes/godot/servir.mjs';

const DEPOT = join(dirname(fileURLToPath(import.meta.url)), '../..');

if (import.meta.main) {
  const [page, projet] = process.argv.slice(2);
  execFileSync(process.execPath, [join(DEPOT, page, 'construire.mjs')], { stdio: 'inherit' });
  const { url } = await servir({ web: join(DEPOT, 'dist', basename(page)), depot: DEPOT });
  console.log(`Ouvert sur ${DEPOT} : ${url}?depot${projet ? `&projet=${projet}` : ''}`);
}
