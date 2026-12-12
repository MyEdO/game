// La recette de l'interface : le jeu construit (`npm run roguelite:construire`, sous `SORTIE`), servi à chaque contexte
// du navigateur par l'interception de ses requêtes (`BrowserContext.route`), sans serveur ni port. Le stockage de la
// page se pose et se lit par l'état du contexte (`newContext({ storageState })`, `storageState()`) : un contexte neuf
// est un stockage vide. Chaque script reçoit en premier argument le dossier des captures, en second le fichier de la
// partie fixe (`partie-fixe.json`, que `lot.mjs` pose sous `dist/roguelite-recette/`).
// Usage : npm run roguelite:recette, ou node projets/roguelite/recette/<script>.mjs <dossier-des-captures> <partie-fixe.json> [...]
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { lancerLeNavigateurEpingle } from '../../../scripts/recette/navigateur.mjs';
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

/** Le navigateur de la recette : le build épinglé (`lancerLeNavigateurEpingle`), celui de sa référence d'images, sous
 *  les polices système et le rendu de texte de `polices.conf`, ceux de tout poste. */
const lancer = () => lancerLeNavigateurEpingle({ env: { ...process.env, FONTCONFIG_FILE: fileURLToPath(new URL('./polices.conf', import.meta.url)) } });

/** Le stockage local de la page `p`, entrée par entrée (`{ clé: valeur }`). */
export async function stockage(p) {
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
  const co = /(\d+) CO/.exec(texte), pistoles = /(\d+)\/(\d+|–)/.exec(texte), sous = /(\d+) sc/.exec(texte);
  return (co ? Number(co[1]) * 240 : 0) + (pistoles ? Number(pistoles[1]) * 12 + (Number(pistoles[2]) || 0) : 0) + (sous ? Number(sous[1]) : 0);
}

/** Le stockage d'une page sur la partie fixe (`partie-fixe.ts`, fichier du second argument), que `regler` modifie en
 *  place ou remplace. */
function surLaPartieFixe(regler = () => {}) {
  const { cle, save } = lireLaPartieFixe();
  return { [cle]: JSON.stringify(regler(save) ?? save) };
}

/** Une page de la recette dans un contexte neuf, à la vue `[largeur, hauteur]`, sur le stockage `entrees`
 *  (`{ clé: valeur }`, vide par défaut : une partie neuve), prête quand `attendre` paraît. */
async function page(navigateur, [width, height], entrees = {}, attendre = '.enseigne', chemin = 'grisefosse/recette.html') {
  const contexte = await navigateur.newContext({
    viewport: { width, height },
    storageState: { cookies: [], origins: [{ origin: BASE, localStorage: Object.entries(entrees).map(([name, value]) => ({ name, value })) }] },
  });
  await contexte.route(`${BASE}/**`, (r) => {
    const fichier = join(SORTIE, new URL(r.request().url()).pathname);
    return existsSync(fichier) ? r.fulfill({ path: fichier }) : r.fulfill({ status: 404 });
  });
  const p = await contexte.newPage();
  p.on('pageerror', (e) => erreurs.push(e.message));
  await p.goto(`${BASE}/${chemin}`);
  await p.waitForSelector(attendre);
  return p;
}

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

/** Attend les polices de la page `p` : une face que l'écran emploie pour la première fois se charge à son premier
 *  usage, et une mesure prise avant porte les métriques de la police de repli. La lecture de `offsetHeight` force la
 *  mise en page qui déclenche ce chargement, que `document.fonts.ready` attend. */
const polices = (p) => p.evaluate(async () => { void document.body.offsetHeight; await document.fonts.ready; });

/** Clique un bouton par son geste (`data-a`) et son id, sans viser une enseigne du panorama ni un groupe SVG. */
const geste = (p, a, id) => p.evaluate(([x, i]) => document.querySelector(`button[data-a="${x}"]${i ? `[data-id="${i}"]` : ''}`).click(), [a, id]);

/** Le geste qui ferme le récit de la fin du combat (`GABARITS.recit` du kit), figé ou vivant : le rond de la fin, ou la
 *  plaque sous la bannière d'issue. */
const GESTE_DU_RECIT = '#combat .ecran-plein :is(#fin, [data-piece="issue"]) [data-jeu]';

/** La plaque armée d'une fenêtre que la main du combat montre (la pause du premier Round), le geste qui ferme le récit
 *  de la fin (`GESTE_DU_RECIT`), sinon le premier geste de la fenêtre ; `null` sans fenêtre. */
const fenetreDuCombat = async (p) => await p.$(`#combat .main [data-zone^="fenetre."] .plaque.armee[data-jeu]:not([disabled]), ${GESTE_DU_RECIT}:not([disabled])`)
  ?? p.$('#combat .main [data-zone="fenetre.gestes"] [data-jeu]:not([disabled])');

const menuDuCombat = '#combat [popovertarget="menu-du-combat"]:not([popovertargetaction])';

async function automatiser(p, vitesse) {
  await p.click(menuDuCombat);
  const auto = '#menu-du-combat [data-id="preference/combat-cadence/auto"]';
  if (await p.$(`${auto}[aria-pressed="false"]`)) await p.click(auto);
  if (vitesse) await p.click(`#menu-du-combat [data-v="${vitesse}"]`);
  await p.click('#menu-du-combat [popovertargetaction="hide"]');
}

async function passer(p) {
  await p.click(menuDuCombat);
  await p.click('#menu-du-combat [data-v="0"]');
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
  erreurs,
  fenetreDuCombat,
  GESTE_DU_RECIT,
  geste,
  jouerLeCombat,
  lancer,
  membres,
  page,
  polices,
  poserLaBourse,
  poserLesNiveaux,
  poserLesTrophees,
  recharger,
  reserve,
  sauvegarde,
  surLaPartieFixe,
};
