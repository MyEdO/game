/** Les mesures de Lustrie jouées chacune dans son propre fil : une partie ouverte tient un état de module. MyEdO/game#7007 */
import { availableParallelism } from 'node:os';
import { Worker } from 'node:worker_threads';

/** Le relevé de chaque tâche de `taches`, dans leur ordre, chacune remise par `workerData` à un fil sur le fichier `mesure`,
 *  `availableParallelism()` à la fois. Rejette à l'erreur de la première qui lève. */
export async function enFils<Tache, Releve>(mesure: string, taches: readonly Tache[]): Promise<Releve[]> {
  const releves: Releve[] = [];
  let suivante = 0;
  const fil = async () => {
    for (let i = suivante++; i < taches.length; i = suivante++) {
      releves[i] = await new Promise<Releve>((resolve, reject) => {
        const w = new Worker(new URL(mesure), { workerData: taches[i] });
        w.once('message', resolve);
        w.once('error', reject);
        w.once('exit', (code) => reject(new Error(`${JSON.stringify(taches[i])} : fil sorti (code ${code}) sans relevé`)));
      });
    }
  };
  await Promise.all(Array.from({ length: Math.min(availableParallelism(), taches.length) }, fil));
  return releves;
}
