// La recette de la page de Lustrie : la page construite (`npm run lustrie:construire`, sous `SORTIE`), servie à chaque
// contexte du navigateur épinglé par l'interception de ses requêtes (`pageServie`, scripts/recette/navigateur.mjs), sans
// serveur ni port ; un contexte neuf est un stockage vide. Chaque script reçoit en argument le dossier des captures.
// Usage : npm run lustrie:recette, ou node projets/lustrie/recette/<script>.mjs <dossier-des-captures>
import { lancerSousLesPolices, pageServie, polices } from '../../../scripts/recette/navigateur.mjs';
import { SORTIE } from '../construire.mjs';

/** L'origine sous laquelle la page se charge. */
const BASE = 'http://lustrie.recette';
const CAPTURES = process.argv[2] ?? '.';
/** Les erreurs de page de toutes les pages du script. */
const erreurs = [];

/** Le navigateur de la recette, ses barres de défilement visibles comme chez le joueur. */
const lancer = () => lancerSousLesPolices({ ignoreDefaultArgs: ['--hide-scrollbars'] });

/** Une page de la recette dans un contexte neuf (`pageServie`), sur le stockage `entrees`, prête quand `attendre` paraît. */
const page = (navigateur, taille, entrees, attendre) => pageServie(navigateur, { sortie: SORTIE, origine: BASE, erreurs }, taille, entrees, attendre);

/** Le lieu `lieu` choisi sur la carte de la partie de la page `p`, sans partir : la carte ouverte, puis, s'il est au plan
 *  d'une région, ce plan ouvert par le symbole de la région sur la carte du monde. MyEdO/game#7024 */
const choisirSurLaCarte = async (p, lieu) => {
  const clic = (s) => p.locator(s + ':visible').first().click();
  if (await p.locator('.itineraire:not([open]) summary:visible').count()) await clic('.itineraire summary');
  if (!await p.locator('.carte-de-la-partie:visible').count()) await clic('[data-colonie=carte]');
  if (!await p.locator(`.carte-de-la-partie .lieux [data-lieu="${lieu}"]`).count()) await clic('.carte-de-la-partie .lieux [data-jeu] .prise');
  await clic(`.carte-de-la-partie .lieux [data-lieu="${lieu}"] .prise`);
};

export { CAPTURES, choisirSurLaCarte, erreurs, lancer, page, polices };
