// L'audit d'éditabilité d'une racine (`preparerLAudit`, `crediterLAudit`, `scripts/guards/lib/editabiliteDesChamps.mjs`)
// dans un fil `worker_threads` : il bâtit son programme et prépare l'audit dès son démarrage, pendant que le fil
// appelant joue le banc des écritures, puis crédite chaque lot de chemins reçu (#6574). Le programme, sa session tsgo et
// l'état préparé vivent dans `servir`, le temps du fil ; `fermer` libère la session et termine le fil.
import { isMainThread, parentPort, Worker, workerData } from 'node:worker_threads';
import { libererSessions } from './tsProgram.mjs';
import { crediterLAudit, preparerLAudit, programmeDuPerimetre, RACINES } from './editabiliteDesChamps.mjs';

const FERMER = 'fermer';

/**
 * La tâche d'audit de la `racine` du dépôt `root`, démarrée à l'appel. `crediter` rend les lignes de l'audit créditées
 * des chemins reçus (`cheminsCreditesJoues`), chaque appel sur l'audit préparé ; `fermer` libère la session du fil et
 * attend sa fin.
 * @param {string} root
 * @param {import('./editabiliteDesChamps.mjs').Racine} racine
 */
export function tacheDAuditDEditabilite(root, racine) {
  const fil = new Worker(new URL(import.meta.url), { workerData: { auditDEditabilite: { root, racine } } });
  const fin = new Promise((resoudre) => fil.once('exit', () => resoudre(undefined)));
  return {
    /** @param {ReturnType<typeof import('./editabiliteDesChamps.mjs').cheminsCreditesJoues>} credites */
    crediter: (credites) => {
      const lignes = new Promise((resoudre, rejeter) => {
        const repondre = (rows) => { fil.off('error', echouer); resoudre(rows); };
        const echouer = (erreur) => { fil.off('message', repondre); rejeter(erreur); };
        fil.once('message', repondre);
        fil.once('error', echouer);
      });
      fil.postMessage(credites);
      return lignes;
    },
    fermer: () => {
      fil.postMessage(FERMER);
      return fin;
    },
  };
}

function servir({ root, racine }) {
  const session = programmeDuPerimetre(root, Object.values(RACINES));
  let etat;
  try { etat = preparerLAudit(root, session, racine); }
  catch (erreur) { libererSessions([session], [erreur]); }
  parentPort.on('message', (message) => {
    if (message !== FERMER) return parentPort.postMessage(crediterLAudit(etat, message));
    parentPort.close();
    libererSessions([session]);
  });
}

if (!isMainThread && workerData?.auditDEditabilite) servir(workerData.auditDEditabilite);
