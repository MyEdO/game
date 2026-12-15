// Le lot de recettes de Lustrie sur la construction (`npm run lustrie:construire`) : chaque recette de `RECETTES` jouée
// dans son processus, ses captures sous `dist/lustrie-recette/` (ignoré par git). Rend 1 si une recette échoue.
// Usage : npm run lustrie:recette
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ici = fileURLToPath(new URL('.', import.meta.url));
const CAPTURES = join(ici, '../../../dist/lustrie-recette');
/** Les recettes du lot. */
const RECETTES = ['lustrie', 'commerce'];

mkdirSync(CAPTURES, { recursive: true });
const echecs = RECETTES.filter((nom) => {
  const debut = Date.now();
  console.log(`— ${nom}`);
  const { status } = spawnSync(process.execPath, [join(ici, `${nom}.mjs`), CAPTURES], { stdio: 'inherit' });
  console.log(`— ${nom} : ${status === 0 ? 'vert' : `rouge (${status})`}, ${Math.round((Date.now() - debut) / 1000)} s`);
  return status !== 0;
});
console.log(echecs.length ? `recettes rouges : ${echecs.join(', ')}` : `${RECETTES.length} recettes vertes`, `· captures : ${CAPTURES}`);
process.exit(echecs.length ? 1 : 0);
