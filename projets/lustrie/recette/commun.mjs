// La recette de la page de Lustrie : la page construite (`npm run lustrie:construire`, sous `SORTIE`), servie à chaque
// contexte du navigateur épinglé par l'interception de ses requêtes (`pageServie`, scripts/recette/navigateur.mjs), sans
// serveur ni port ; un contexte neuf est un stockage vide. Chaque script reçoit en argument le dossier des captures.
// Usage : npm run lustrie:recette, ou node projets/lustrie/recette/<script>.mjs <dossier-des-captures>
import { lancerSousLesPolices as lancer, pageServie, polices } from '../../../scripts/recette/navigateur.mjs';
import { SORTIE } from '../construire.mjs';

/** L'origine sous laquelle la page se charge. */
const BASE = 'http://lustrie.recette';
const CAPTURES = process.argv[2] ?? '.';
/** Les erreurs de page de toutes les pages du script. */
const erreurs = [];

/** Une page de la recette dans un contexte neuf (`pageServie`), sur le stockage `entrees`, prête quand `attendre` paraît. */
const page = (navigateur, taille, entrees, attendre) => pageServie(navigateur, { sortie: SORTIE, origine: BASE, erreurs }, taille, entrees, attendre);

export { CAPTURES, erreurs, lancer, page, polices };
