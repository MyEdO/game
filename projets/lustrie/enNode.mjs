/** Charge le module `chemin` du dépôt dans Node par l'entrée d'hôte (`entreeDHote`) : le catalogue y a la prose des livres, que
 *  les fenêtres disent. Rend ses exports `noms`. */
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';
import { entreeDHote } from '../../scripts/entree-d-hote.mjs';

export async function chargerEnNode(chemin, ...noms) {
  const { id, greffons } = entreeDHote('lustrie-en-node', [`export { ${noms.join(', ')} } from '${chemin}';`]);
  const { module } = await runnerImport(id, {
    root: fileURLToPath(new URL('../..', import.meta.url)), configFile: false, logLevel: 'silent', plugins: greffons, server: { fs: { strict: false } },
  });
  return module;
}
