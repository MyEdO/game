// LE NAVIGATEUR ÉPINGLÉ DES OUTILS WEB (#4903 L6) : le build de Chromium que Playwright installe (`EPINGLE`), seul
// navigateur des images comparées au pixel (étalons des planches, maquettes, recette d'images du roguelite) et des
// recettes des pages web. `lancerLeNavigateurEpingle` le lance et refuse tout autre build (`refusDuNavigateur`) ;
// `lancerSousLesPolices` le lance sous les polices de `polices.conf`, `pageServie` y ouvre la page construite d'un
// projet servie par interception, et `polices` attend ses polices.
// Installation : `PLAYWRIGHT_BROWSERS_PATH=<dossier> npx -y playwright@<EPINGLE.playwright> install chromium`.
// `scripts/recette/lib.mjs` pilote encore l'export Web Godot par CDP, sans Playwright (#5016) ; ses étalons passent le
// même refus (`hotes/godot/etalons.mjs`).
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

/** Le build du navigateur : la version de Playwright qui l'installe (`devDependencies` de `package.json`), et celle de
 *  Chrome for Testing qu'il installe. Monter l'épingle, c'est reposer tous les étalons et références dans le même commit. */
export const EPINGLE = Object.freeze({
  playwright: JSON.parse(readFileSync(new URL('../../package.json', import.meta.url), 'utf8')).devDependencies.playwright,
  chrome: '153.0.8010.12',
})
/** La plateforme où l'épingle a été mesurée (`process.platform`, `process.arch`). */
const PLATEFORME = Object.freeze({ plateforme: 'linux', architecture: 'x64' })

/** Le refus du navigateur `navigateur` (le `product` de `Browser.getVersion`, `<nom>/<version>`) lancé sur
 *  `plateforme` et `architecture` (`process.platform`, `process.arch`) : ce qu'il a lu, ce qu'il attend et la commande
 *  qui installe le build épinglé ; `null` pour le seul `Chrome/<EPINGLE.chrome>` sous Linux x86-64. PURE. */
export function refusDuNavigateur(navigateur, { plateforme, architecture }) {
  const surLaPlateforme = plateforme === PLATEFORME.plateforme && architecture === PLATEFORME.architecture
  if (surLaPlateforme && navigateur === `Chrome/${EPINGLE.chrome}`) return null
  return `navigateur ${navigateur} sous ${plateforme}-${architecture}, l'outil attend Chrome ${EPINGLE.chrome} sous ` +
    `${PLATEFORME.plateforme}-${PLATEFORME.architecture} ; sur une telle machine : ` +
    `PLAYWRIGHT_BROWSERS_PATH=<dossier> npx -y playwright@${EPINGLE.playwright} install chromium, puis l'outil avec ce même PLAYWRIGHT_BROWSERS_PATH`
}

/** Le navigateur épinglé lancé par Playwright, avec les `options` de `chromium.launch` : le build complet de Chromium
 *  (`channel`), jamais le headless shell ; un autre build est fermé, et son refus levé. */
export async function lancerLeNavigateurEpingle(options = {}) {
  const navigateur = await chromium.launch({ ...options, channel: 'chromium' })
  const { product } = await (await navigateur.newBrowserCDPSession()).send('Browser.getVersion')
  const refus = refusDuNavigateur(product, { plateforme: process.platform, architecture: process.arch })
  if (refus) {
    await navigateur.close()
    throw new Error(refus)
  }
  return navigateur
}

/** Le navigateur épinglé d'une recette de page (`lancerLeNavigateurEpingle`), celui de sa référence d'images, sous les
 *  polices système et le rendu de texte de `polices.conf`, ceux de tout poste ; `options` : celles du lancement. */
export const lancerSousLesPolices = (options = {}) =>
  lancerLeNavigateurEpingle({ ...options, env: { ...process.env, FONTCONFIG_FILE: fileURLToPath(new URL('./polices.conf', import.meta.url)) } })

/** La page construite sous `sortie`, chargée sous l'origine `origine` dans un contexte neuf du `navigateur`, servie par
 *  l'interception de ses requêtes (`BrowserContext.route`), sans serveur ni port, à la vue `[largeur, hauteur]`, sur le
 *  stockage `entrees` (`{ clé: valeur }`, vide : une partie neuve), prête quand `attendre` paraît ; ses erreurs de page
 *  vont dans `erreurs`. */
export async function pageServie(navigateur, { sortie, origine, erreurs }, [width, height], entrees, attendre) {
  const contexte = await navigateur.newContext({
    viewport: { width, height },
    storageState: { cookies: [], origins: [{ origin: origine, localStorage: Object.entries(entrees).map(([name, value]) => ({ name, value })) }] },
  })
  await contexte.route(`${origine}/**`, (r) => {
    const fichier = join(sortie, new URL(r.request().url()).pathname)
    return existsSync(fichier) ? r.fulfill({ path: fichier }) : r.fulfill({ status: 404 })
  })
  const p = await contexte.newPage()
  p.on('pageerror', (e) => erreurs.push(e.message))
  await p.goto(`${origine}/index.html`)
  await p.waitForSelector(attendre)
  return p
}

/** Presse `selecteur` d'un vrai clic s'il est à l'écran de la page `p`, et rend s'il l'a pressé. Ce qui quitte l'écran
 *  avant le clic n'est pas un échec ; ce qui y reste sans prendre le clic (couvert, hors écran, désactivé) en est un. */
export async function presserSilEst(p, selecteur) {
  const cible = p.locator(selecteur).first()
  if (!await cible.isVisible()) return false
  try {
    await cible.click({ timeout: 3000 })
    return true
  } catch (e) {
    if (await cible.isVisible()) throw e
    return false
  }
}

/** Attend les polices de la page `p` : une face que l'écran emploie pour la première fois se charge à son premier
 *  usage, et une mesure prise avant porte les métriques de la police de repli. La lecture de `offsetHeight` force la
 *  mise en page qui déclenche ce chargement, que `document.fonts.ready` attend. */
export const polices = (p) => p.evaluate(async () => { void document.body.offsetHeight; await document.fonts.ready })
