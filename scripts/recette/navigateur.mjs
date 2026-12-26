// LE NAVIGATEUR ÉPINGLÉ DES OUTILS WEB (#4903 L6) : le build de Chromium que Playwright installe (`EPINGLE`), seul
// navigateur des images comparées au pixel (étalons des planches, maquettes, recette d'images du roguelite) et des
// recettes des pages web. `lancerLeNavigateurEpingle` le lance et refuse tout autre build (`refusDuNavigateur`) ;
// `lancerSousLesPolices` le lance sous les polices de `polices.conf`, `pageServie` y ouvre la page construite d'un
// projet servie par interception, `polices` attend ses polices, et `jouerLaRecette` joue la recette, dont chaque page
// ouverte laisse son signalement à l'échec.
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
  chrome: '161.0.8219.4',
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

/** Le navigateur épinglé d'une recette de page (`lancerLeNavigateurEpingle`, ses `options` de `chromium.launch`, dont
 *  les arguments du WebGL logiciel, `WEBGL_LOGICIEL` de `hotes/godot/servir.mjs`), celui de sa référence d'images, sous
 *  les polices système et le rendu de texte de `polices.conf`, ceux de tout poste. */
export const lancerSousLesPolices = (options = {}) =>
  lancerLeNavigateurEpingle({ ...options, env: { ...process.env, FONTCONFIG_FILE: fileURLToPath(new URL('./polices.conf', import.meta.url)) } })

/** La page construite sous `sortie`, chargée sous l'origine `origine` dans un contexte neuf du `navigateur`, servie par
 *  l'interception de ses requêtes (`BrowserContext.route`), sans serveur ni port, ou, sans `sortie`, par le serveur
 *  d'`origine` (`hotes/godot/servir.mjs`) ; ouverte à `chemin` (query comprise, `/index.html` par défaut), à la vue
 *  `[largeur, hauteur]` et à la densité `densite` (`deviceScaleFactor`, 1 par défaut), sur le stockage `entrees`
 *  (`{ clé: valeur }`, vide : une partie neuve), prête quand `attendre` paraît ; ses erreurs de page vont dans
 *  `erreurs`, et, si `echecs` est donné, chaque erreur de console, requête échouée et réponse en erreur (statut 400 ou
 *  plus) dans `echecs`. Sous `sortie`, un chemin de `reponses` (`{ '/chemin': corps JSON }`) répond son corps au lieu
 *  du fichier construit. `avant(contexte)` prépare le contexte avant que la page s'ouvre. */
export async function pageServie(navigateur, { sortie, origine, erreurs, echecs, chemin = '/index.html', densite = 1, reponses = {}, avant }, [width, height], entrees, attendre) {
  const contexte = await navigateur.newContext({
    viewport: { width, height },
    deviceScaleFactor: densite,
    storageState: { cookies: [], origins: [{ origin: origine, localStorage: Object.entries(entrees).map(([name, value]) => ({ name, value })) }] },
  })
  if (sortie) {
    await contexte.route(`${origine}/**`, (r) => {
      const { pathname } = new URL(r.request().url())
      if (Object.hasOwn(reponses, pathname)) return r.fulfill({ body: reponses[pathname], contentType: 'application/json' })
      const fichier = join(sortie, pathname)
      return existsSync(fichier) ? r.fulfill({ path: fichier }) : r.fulfill({ status: 404 })
    })
  }
  await avant?.(contexte)
  const p = await contexte.newPage()
  p.on('pageerror', (e) => erreurs.push(e.message))
  if (echecs) {
    p.on('console', (m) => { if (m.type() === 'error') echecs.push(`console : ${m.text()}`) })
    p.on('requestfailed', (r) => echecs.push(`requête échouée : ${r.url()} (${r.failure()?.errorText})`))
    p.on('response', (r) => { if (r.status() >= 400) echecs.push(`réponse ${r.status()} : ${r.url()}`) })
  }
  await p.goto(`${origine}${chemin}`)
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

/** Enregistre sous `chemin` ce que la page `p` donne à signaler d'elle (« Signaler un problème », hotes/pions/signalement.ts),
 *  `raison` pour message : `<chemin>.txt`, que rejoue `npm run signalement:rejouer`, et l'image `<chemin>.png` ; la page
 *  se retrouve comme elle était. */
async function signalerLaPage(p, chemin, raison) {
  await p.screenshot({ path: `${chemin}.png` })
  await p.evaluate(() => {
    const geste = document.body.appendChild(document.createElement('button'))
    geste.dataset.geste = 'signaler'
    geste.click()
    geste.remove()
  })
  await p.fill('.signalement textarea', raison)
  const [fichier] = await Promise.all([p.waitForEvent('download'), p.click('[data-signalement="enregistrer"]')])
  await fichier.saveAs(`${chemin}.txt`)
  await p.click('[data-signalement="fermer"]')
}

/** Joue sur le `navigateur` la recette `nom`, `jouer(constater)`, puis le ferme : `constater(ok, quoi)` dit un constat, et
 *  un échec n'arrête pas la recette. Au premier échec et à l'erreur qui l'arrête, chaque page ouverte laisse son
 *  signalement dans `dossier` (`signalerLaPage`), que rejoue le `jeu` (`JEUX`, signalement.ts). Rend les échecs, dont les `erreurs` de page. MyEdO/game#7804 */
export async function jouerLaRecette(navigateur, { nom, dossier, jeu, erreurs }, jouer) {
  const echecs = []
  let signalements = 0
  const signaler = async (raison) => {
    for (const p of navigateur.contexts().flatMap((c) => c.pages())) {
      const chemin = join(dossier, `signalement-${nom}-${++signalements}`)
      await signalerLaPage(p, chemin, raison).then(
        () => console.log(`signalement : npm run signalement:rejouer -- ${chemin}.txt ${jeu}`),
        (e) => console.error(`${p.url()} sans signalement : ${e.message}`))
    }
  }
  const constater = async (ok, quoi) => {
    console.log(ok ? '✓' : '✗', quoi)
    if (!ok) echecs.push(quoi)
    if (!signalements && (!ok || erreurs.length)) await signaler(ok ? erreurs.join('\n') : quoi)
  }
  try {
    await jouer(constater)
    if (erreurs.length) await constater(false, `erreurs de page : ${erreurs.join(' ; ')}`)
    return echecs
  } catch (e) {
    await signaler(e.stack ?? String(e))
    throw e
  } finally {
    await navigateur.close()
  }
}
