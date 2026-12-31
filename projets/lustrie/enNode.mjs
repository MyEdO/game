/** Charge dans Node les modules que nomment les `lignes` d'une entrée d'hôte (`entreeDHote`) : le catalogue y a la prose des
 *  livres, que les fenêtres disent. */
import { fileURLToPath } from 'node:url';
import { runnerImport } from 'vite';
import { entreeDHote } from '../../scripts/entree-d-hote.mjs';

export async function chargerEnNode(lignes) {
  const { id, greffons } = entreeDHote('lustrie-en-node', lignes);
  const { module } = await runnerImport(id, {
    root: fileURLToPath(new URL('../..', import.meta.url)), configFile: false, logLevel: 'silent', plugins: greffons, server: { fs: { strict: false } },
  });
  return module;
}
