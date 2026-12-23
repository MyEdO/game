// La recette de la page de Lustrie : la page construite (`npm run lustrie:construire`, sous `SORTIE`), servie à chaque
// contexte du navigateur épinglé par l'interception de ses requêtes (`pageServie`, scripts/recette/navigateur.mjs), sans
// serveur ni port ; un contexte neuf est un stockage vide. Chaque script reçoit en argument le dossier des captures.
// Usage : npm run lustrie:recette, ou node projets/lustrie/recette/<script>.mjs <dossier-des-captures>
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { lancerSousLesPolices, pageServie, polices } from '../../../scripts/recette/navigateur.mjs';
import { SORTIE } from '../construire.mjs';

/** L'origine sous laquelle la page se charge. */
const BASE = 'http://lustrie.recette';
const CAPTURES = process.argv[2] ?? '.';
/** Les erreurs de page de toutes les pages du script. */
const erreurs = [];

/** Ce que le script `nom` du dossier, joué au pilote dans Node, écrit de la partie en JSON. */
const joueAuPilote = (nom) => JSON.parse(execFileSync(process.execPath,
  ['--import', 'tsx', fileURLToPath(new URL(`./${nom}.ts`, import.meta.url))], { encoding: 'utf8', maxBuffer: Infinity }));

/** Le navigateur de la recette, ses barres de défilement visibles comme chez le joueur. */
const lancer = () => lancerSousLesPolices({ ignoreDefaultArgs: ['--hide-scrollbars'] });

/** Quitte l'écran titre de la page `p` : « Continuer » sur la sauvegarde du stockage, sinon « Jouer ». */
const entrer = async (p) => {
  await p.locator('[data-piece="entrees"]').waitFor();
  await p.locator('[data-piece="entrees"] :is([data-id="continuer"], [data-id="jouer"])').first().click();
};

/** Une page de la recette dans un contexte neuf (`pageServie`), sur le stockage `entrees` : ouverte sur son écran titre,
 *  quitté (`entrer`), prête quand `attendre` paraît. */
const page = async (navigateur, taille, entrees, attendre) => {
  const p = await pageServie(navigateur, { sortie: SORTIE, origine: BASE, erreurs }, taille, entrees, '[data-piece="entrees"]');
  await entrer(p);
  await p.waitForSelector(attendre);
  return p;
};

/** Le lieu `lieu` choisi sur la carte de la partie de la page `p`, sans partir : la carte ouverte, puis, s'il est au plan
 *  d'une région, ce plan ouvert par le symbole de la région sur la carte du monde. MyEdO/game#7024 */
const choisirSurLaCarte = async (p, lieu) => {
  const clic = (s) => p.locator(s + ':visible').first().click();
  if (await p.locator('.itineraire:not([open]) summary:visible').count()) await clic('.itineraire summary');
  if (!await p.locator('.carte-de-la-partie:visible').count()) await clic('[data-colonie=carte]');
  if (!await p.locator(`.carte-de-la-partie .lieux [data-lieu="${lieu}"]`).count()) await clic('.carte-de-la-partie .lieux [data-jeu] .prise');
  await clic(`.carte-de-la-partie .lieux [data-lieu="${lieu}"] .prise`);
};

export { CAPTURES, choisirSurLaCarte, entrer, erreurs, joueAuPilote, lancer, page, polices };
