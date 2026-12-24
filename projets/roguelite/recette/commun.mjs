// La recette de l'interface : le jeu construit (`npm run roguelite:construire`, sous `SORTIE`), servi à chaque contexte
// du navigateur par l'interception de ses requêtes (`pageServie`, scripts/recette/navigateur.mjs), sans serveur ni port. Le stockage de la
// page se pose et se lit par l'état du contexte (`newContext({ storageState })`, `storageState()`) : un contexte neuf
// est un stockage vide. Chaque script reçoit en premier argument le dossier des captures, en second le fichier de la
// partie fixe (`partie-fixe.json`, que `lot.mjs` pose sous `dist/roguelite-recette/`).
// Usage : npm run roguelite:recette, ou node projets/roguelite/recette/<script>.mjs <dossier-des-captures> <partie-fixe.json> [...]
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { jouerLaRecette, lancerSousLesPolices, pageServie, polices, presserSilEst } from '../../../scripts/recette/navigateur.mjs';
import { SORTIE } from '../construire.mjs';

/** L'origine sous laquelle la page se charge, servie par `route`. */
const BASE = 'http://roguelite.recette';
const CAPTURES = process.argv[2] ?? '.';
/** La clé publique et le document que pose la partie fixe. */
const lireLaPartieFixe = () => JSON.parse(readFileSync(process.argv[3], 'utf8'));
const cleDeLaPartieFixe = () => lireLaPartieFixe().cle;
const contenu = (save) => save.data.contenuDuProjet.donnees;
const reserve = (save) => save.data.compagnies.find((c) => c.id === save.data.compagnieDuGroupe).reserve;
const membres = (save) => [...save.data.party, ...reserve(save).map((m) => m.heros)];
/** Pose le niveau `niveau` de chaque établissement du hameau de la save (`PlaceService.niveau`, absent au niveau 0). */
const poserLesNiveaux = (save, niveaux) => {
  for (const sv of save.data.worldMap.places[0].services) if (sv.id in niveaux) { if (niveaux[sv.id]) sv.niveau = niveaux[sv.id]; else delete sv.niveau; }
};
/** Les erreurs de page de toutes les pages du script. */
const erreurs = [];

/** Le stockage local de la page `p`, entrée par entrée (`{ clé: valeur }`). */
async function stockage(p) {
  const { origins } = await p.context().storageState();
  return Object.fromEntries((origins.find((o) => o.origin === BASE)?.localStorage ?? []).map(({ name, value }) => [name, value]));
}

/** La sauvegarde de la partie de la page `p`, lue. */
const sauvegarde = async (p) => JSON.parse((await stockage(p))[cleDeLaPartieFixe()]);

/** Sur la sauvegarde `e`, la compagnie porte `co` CO : la bourse du premier héros les tient, les autres sont vides. */
function poserLaBourse(e, co) {
  for (const [i, h] of membres(e).entries()) h.items.find((o) => o.trappingId === 'bourse').money = { gold: i ? 0 : co, silver: 0, brass: 0 };
}

/** La partie fixe donne déjà des Trophées à son premier engagé. */
function poserLesTrophees(save, n) {
  const porteur = membres(save)[0];
  const trophees = porteur.items.filter((o) => o.trappingId === 'trophee');
  porteur.items = porteur.items.filter((o) => o.trappingId !== 'trophee');
  if (n) porteur.items.push({ ...trophees[0], qty: n });
}

/** Une somme écrite comme le jeu l'écrit (`formatMoney` : « 38 CO 10/– », « 6/8 », « 240 sc »), en sous de cuivre. */
function enSous(texte) {
  const co = /(\d+)\sCO/.exec(texte), pistoles = /(\d+)\/(\d+|–)/.exec(texte), sous = /(\d+)\ssc/.exec(texte);
  return (co ? Number(co[1]) * 240 : 0) + (pistoles ? Number(pistoles[1]) * 12 + (Number(pistoles[2]) || 0) : 0) + (sous ? Number(sous[1]) : 0);
}

/** Le stockage d'une page sur la partie fixe (`partie-fixe.ts`, fichier du second argument), que `regler` modifie en
 *  place ou remplace. */
function surLaPartieFixe(regler = () => {}) {
  const { cle, save } = lireLaPartieFixe();
  return { [cle]: JSON.stringify(regler(save) ?? save) };
}

/** Joue la recette du script, `jouer(navigateur, constater)` (`jouerLaRecette`), et rend ses échecs ; un échec la rend
 *  rouge. */
async function recette(jouer) {
  const navigateur = await lancerSousLesPolices();
  const echecs = await jouerLaRecette(navigateur, { nom: basename(process.argv[1], '.mjs'), dossier: CAPTURES, jeu: 'projets/roguelite/src/noyau/partie.ts JEU_DU_ROGUELITE', erreurs },
    (constater) => jouer(navigateur, constater));
  console.log(echecs.length ? `échecs :\n  ${echecs.join('\n  ')}` : 'aucun échec');
  if (echecs.length) process.exitCode = 1;
  return echecs;
}

/** Une page de la recette dans un contexte neuf (`pageServie`), à la vue `[largeur, hauteur]`, sur le stockage `entrees`
 *  (`{ clé: valeur }`, vide par défaut : une partie neuve), prête quand `attendre` paraît. */
const page = (navigateur, taille, entrees = {}, attendre = '.enseigne') =>
  pageServie(navigateur, { sortie: SORTIE, origine: BASE, erreurs }, taille, entrees, attendre);

/** La page `p` rechargée dans un contexte neuf sur son stockage, sa sauvegarde passée par `regler(e, argument)`, qui la
 *  modifie en place ou en rend une autre ; l'ancien contexte est fermé. */
async function recharger(p, regler, attendre = '.enseigne', argument) {
  const entrees = await stockage(p);
  const cle = cleDeLaPartieFixe();
  const e = JSON.parse(entrees[cle]);
  const regle = regler(e, argument) ?? e;
  const navigateur = p.context().browser();
  const { width, height } = p.viewportSize();
  await p.context().close();
  return page(navigateur, [width, height], { ...entrees, [cle]: JSON.stringify(regle) }, attendre);
}

/** Clique un bouton par son geste (`data-a`) et son id, sans viser une enseigne du panorama ni un groupe SVG. */
const geste = (p, a, id) => p.evaluate(([x, i]) => document.querySelector(`button[data-a="${x}"]${i ? `[data-id="${i}"]` : ''}`).click(), [a, id]);

/** Le geste qui ferme le récit de la fin du combat (`GABARITS.recit` du kit), figé ou vivant : le rond de la fin, ou la
 *  plaque sous la bannière d'issue. */
const GESTE_DU_RECIT = '#combat .ecran-plein :is(#fin, [data-piece="issue"]) [data-jeu]';

/** La plaque armée d'une fenêtre que la main du combat montre (la pause du premier Round), le geste qui ferme le récit
 *  de la fin (`GESTE_DU_RECIT`), sinon le premier geste de la fenêtre, sinon la première carte du choix
 *  qu'elle laisse à trancher ; `null` sans fenêtre. */
const fenetreDuCombat = async (p) => await p.$(`#combat .main [data-zone^="fenetre."] .plaque.armee[data-jeu]:not([disabled]), ${GESTE_DU_RECIT}:not([disabled])`)
  ?? await p.$('#combat .main [data-zone="fenetre.gestes"] [data-jeu]:not([disabled])')
  ?? p.$('#combat .main #jet [data-place^="fenetre/carte-"] [data-jeu]:not([disabled])');

/** Règle la cadence `auto` aux options que le menu de la partie ouvre sur le combat, et la vitesse `vitesse` du combat
 *  quand elle est donnée, puis les referme par leur croix. */
async function automatiser(p, vitesse) {
  await p.click('#combat .combat-tete [data-geste="menu"]');
  await p.click('#combat .pause [data-id="reglages"]');
  await p.click('#combat .pause [data-id="preference/combat-cadence/auto"]');
  if (vitesse) await p.click(`#combat .pause [data-id="preference/combat-vitesse/${vitesse}"]`);
  await p.click('#combat .pause [data-piece="fermer"]');
}

/** Presse « Passer », au rond de la fin du tour tant que le combat se déroule. */
async function passer(p) {
  await presserSilEst(p, '#combat :is(.chrome-du-combat, .attente-du-tour) #fin [data-jeu]');
}

/** Joue jusqu'à son issue le combat ouvert dans l'écran vivant des pions (`#combat`) : la cadence `auto` pressée dans
 *  son menu, qui la garde aux préférences du joueur, chaque fenêtre qui rend la main pressée (`fenetreDuCombat`), la
 *  file passée (« Passer »), jusqu'à ce que l'écran se cache et rende la main à la page ; rend s'il s'est caché. */
async function jouerLeCombat(p) {
  await automatiser(p);
  for (let t = 0; t < 600 && await p.isVisible('#combat'); t++) {
    const fenetre = await fenetreDuCombat(p);
    if (fenetre) await fenetre.click();
    else await passer(p);
    await p.waitForTimeout(100);
  }
  return p.isHidden('#combat');
}

export {
  automatiser, passer,
  CAPTURES,
  contenu,
  enSous,
  fenetreDuCombat,
  GESTE_DU_RECIT,
  geste,
  jouerLeCombat,
  membres,
  page,
  polices,
  poserLaBourse,
  poserLesNiveaux,
  poserLesTrophees,
  recette,
  recharger,
  reserve,
  sauvegarde,
  surLaPartieFixe,
};
