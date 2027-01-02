// Exécuter npm run malepierre:construire puis npm run malepierre:recette. MyEdO/game#5742, MyEdO/game#5215
// Une campagne jouée à la souris sur la page construite, sans serveur : la faction, le chef et ses recrues, l'entrée dans
// la cité, la reprise, une bataille et le tour suivant ; une partie d'une version antérieure publiée, reprise ; les écrans d'ouverture et
// la table en ligne à chaque taille de fenêtre, bandes de un à vingt et noms les plus longs (`etats-de-malepierre.ts`) ;
// enfin la partie en ligne de trois joueurs, chacun son navigateur, sur le relay local (`server/` installé) : trois
// fondations de front, un rechargement au milieu d'une semaine, une bataille contre l'IA jouée chez son joueur, un départ
// au milieu d’une autre, puis la campagne rouverte un autre soir par une invitée ; et deux joueurs qui se
// disputent un quartier et s'y battent, chacun sur son écran, l'invitée rechargeant sa page au milieu. Les écrans en ligne
// sont photographiés sous `dist/recette-malepierre/`. MyEdO/game#5325, MyEdO/game#6359, MyEdO/game#6358
import assert from 'node:assert/strict'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliDecompressSync } from 'node:zlib'
import { construireUnePage } from '../web/construire-une-page.mjs'
import {
  lancerSousLesPolices,
  pageServie,
  jouerLaRecette,
} from './navigateur.mjs'
import { leRelayLocal } from './relayLocal.mjs'

const racine = dirname(fileURLToPath(new URL('../../dist/malepierre/index.html', import.meta.url)))
/** La page des états montrés, et les écrans photographiés. */
const ETATS = fileURLToPath(new URL('../../dist/recette-malepierre', import.meta.url))
const origine = 'http://malepierre.recette'
/** La faction jouée, et le quartier gardé voisin de son départ. */
const FACTION = 'clan-eshin'
const QUARTIER = 'La Fosse'
/** La graine des parties hors ligne : la bande de trois y survit à sa bataille. */
const GRAINE = 7919
/** Où une recette rouge laisse le signalement de sa page. */
const SIGNALEMENTS = fileURLToPath(new URL('../../dist/malepierre-recette', import.meta.url))

/** L'écran du joueur que la page montre. */
const JOUEUR = '.joueur-de-campagne:not([hidden])'
const LANCER = `${JOUEUR} [data-id="commencer"]`
/** La scène où vit la bande, son geste qui ouvre la carte de sa semaine, et cette carte. */
const SCENE = `${JOUEUR} .grande-scene:not([hidden])`
const ORDRES = `${SCENE} .gs-carte[data-ouvrir="carte"]:not([data-quartier]):visible`
const CITE = `${SCENE} .gs-cite`
/** Fait sortir la bande de `page`, de son camp, dans le quartier `quartier`, sinon dans celui où se voit la moins nombreuse des autres bandes. */
async function partir(page, quartier) {
  await page.locator(ORDRES).click()
  const offerts = page.locator(`${SCENE} .gs-quartier.offert > .gs-plaque`)
  await offerts.first().waitFor()
  const vus = await offerts.evaluateAll((plaques) => plaques.map((p) => Number(/\d+/.exec(p.querySelector('.gs-ecus')?.textContent ?? '')?.[0] ?? Infinity)))
  await (quartier ? offerts.filter({ hasText: quartier }).first() : offerts.nth(vus.indexOf(Math.min(...vus)))).click()
  await page.locator(`${CITE} [data-id="sortir"]`).click()
  await page.locator(CITE).waitFor({ state: 'hidden' })
}
/** Le siège de la page à la table en ligne, sa bande sans survivant ou sa campagne finie. */
const FINI = `${JOUEUR} .gs-sieges > [aria-current]:has-text("Campagne finie"):visible`
/** Le siège de la page quand une autre bande de joueur tient la semaine du lieu. */
const ENSUITE = `${JOUEUR} .gs-sieges > [aria-current]:has-text("Attend son tour"):visible`
/** Le geste mis en avant de la fenêtre qui tient la main au combat, sa ligne armée quand elle n'a pas d'appel, et les lignes d'un choix
 *  qu'elle laisse à trancher : une ligne déjà choisie sous un appel ne se represse pas. */
const GESTE_ARME = '.main .gs-devant .gs-appel[data-jeu], .main .gs-fenetre:not(:has(.gs-appel[data-jeu])) .gs-ligne.tenu[data-jeu]'
const CARTE_A_CHOISIR = '.main .gs-fenetre .gs-ligne[data-jeu]'
/** Le rond qui saute à la fin de ce qui se déroule, redessiné à chaque pas du combat. */
const PASSER = `${JOUEUR} .combat :is(.chrome-du-combat, .attente-du-tour) #fin [data-jeu]`
/** Les gestes qui mènent une fenêtre du groupe hors combat ; une bande croisée s'attaque ; une carte déjà retenue ne se represse pas. */
const SUITE = [`${JOUEUR} .vue [data-jeu*='"attaquer"']:not(.armee):visible`, `${JOUEUR} .vue :is([data-zone], [data-place]) .plaque.armee:not(.carte)[data-jeu]:not([data-jeu*='"jetRegler"']):enabled:visible`,
  ...['jetValider', 'jetLancer', 'fenetreValider'].map((v) => `${JOUEUR} .vue [data-jeu*="${v}"]:enabled:visible`)].join(', ')

/** La ligne qui poursuit la sortie de la bande, quand un quartier à elle, autre que `quartier`, est envahi pendant sa semaine. */
const poursuivreVers = (quartier) => `${JOUEUR} .vue .gs-fenetre:not(:has-text("Défendre ${quartier}")) .gs-ligne[data-jeu*='"continuer"']:visible`

/** Une ligne du choix que la fenêtre du groupe laisse à trancher, quand rien d'autre ne la mène. */
const CARTE = `${JOUEUR} .vue .gs-fenetre .gs-ligne[data-jeu]:visible`

/** Le geste qui passe la semaine, celui qui ferme le bilan, la fouille ou le moment lus, ou ramène au camp la bande entrée dans le quartier pris, et celui d'une fenêtre qui n'attend que d'être fermée. */
const SEMAINE = `${SCENE} [data-semaine-passer]:not([aria-disabled="true"]):visible`
const LUE = `${SCENE} :is([data-bilan-lu], [data-fouille-lue], [data-moment-lu], .gs-de-la-semaine [data-jeu*="passerChezSoi"]):visible`
const FERMER = `${JOUEUR} .vue [data-jeu*="fenetreFermer"]:enabled:visible`

/** Les vues où les écrans d'ouverture tiennent entiers : celle de référence, les deux d'un téléphone, une large. */
const VUES = [[1280, 720], [1920, 1080], [390, 820], [568, 320], [320, 568]]

const erreurs = []
const navigateur = await lancerSousLesPolices()

/** Ce qui déborde de l'écran entier affiché, sa page de scène comprise : une page qui défile, un texte coupé, hors de son cadre ou de la
 *  vue, deux textes l'un sur l'autre. */
const debordements = (page) => page.evaluate(() => {
  const fixe = document.querySelector('.scene-fixe.entiere')
  const scene = fixe ?? [...document.querySelectorAll('.gs-ecran, .gs-cite')].findLast((e) => e.getClientRects().length)
  if (!scene) return ['aucun écran entier']
  const k = fixe ? scene.getBoundingClientRect().width / 1280 : 1, jeu = 1.5
  const maux = []
  const { scrollWidth, scrollHeight } = document.documentElement
  if (scrollWidth > innerWidth || scrollHeight > innerHeight) maux.push(`la page défile : ${scrollWidth}×${scrollHeight}`)
  const textes = []
  // Une liste, ou la page au téléphone, qui défile coupe le texte au-delà de sa fenêtre : seul s'y mesure ce qui s'y montre. Une rangée ne défile qu'en largeur.
  const horsDeSaFenetre = (e, r) => {
    for (let p = e; p !== scene.parentElement; p = p.parentElement) {
      const { overflowX, overflowY } = getComputedStyle(p), f = p.getBoundingClientRect()
      if (/auto|scroll/.test(overflowY)) return r.top < f.top || r.bottom > f.bottom
      if (/auto|scroll/.test(overflowX)) return r.left < f.left || r.right > f.right
    }
    return false
  }
  for (const cadre of scene.querySelectorAll(fixe ? ':scope > [data-rect]' : ':scope > *')) {
    const c = cadre.getBoundingClientRect()
    const marche = document.createTreeWalker(cadre, NodeFilter.SHOW_TEXT)
    for (let n = marche.nextNode(); n; n = marche.nextNode()) {
      const e = n.parentElement
      if (!n.data.trim() || e.closest('svg, .piece > i') || !e.checkVisibility({ opacityProperty: true })) continue
      const etendue = document.createRange()
      etendue.selectNodeContents(n)
      if (!etendue.getClientRects().length) continue
      // La boîte d'une ligne porte les blancs de sa police : on n'en mesure que le corps des lettres.
      const boite = etendue.getBoundingClientRect(), dit = n.data.trim().slice(0, 40)
      const blanc = Math.max(0, etendue.getClientRects()[0].height - parseFloat(getComputedStyle(e).fontSize) * k) / 2
      const r = { left: boite.left, right: boite.right, top: boite.top + blanc, bottom: boite.bottom - blanc }
      if (horsDeSaFenetre(e, r)) continue
      if (r.left < -jeu || r.top < -jeu || r.right > innerWidth + jeu || r.bottom > innerHeight + jeu) maux.push(`« ${dit} » hors de la vue`)
      if (r.left < c.left - jeu * k || r.right > c.right + jeu * k || r.top < c.top - jeu * k || r.bottom > c.bottom + jeu * k) maux.push(`« ${dit} » hors de son cadre`)
      for (let p = e; p !== cadre; p = p.parentElement) if (/hidden|clip/.test(getComputedStyle(p).overflowX) && p.scrollWidth > p.clientWidth + 1) maux.push(`« ${dit} » coupé`)
      textes.push({ dit, r, e: n.parentElement })
    }
  }
  const mordre = 3 * k
  textes.forEach((a, i) => textes.slice(i + 1).forEach((b) => {
    const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top)
    if (x > mordre && y > mordre && !a.e.contains(b.e) && !b.e.contains(a.e)) maux.push(`« ${a.dit} » sur « ${b.dit} »`)
  }))
  return maux
})

/** L'écran entier affiché ne déborde à aucune des `VUES`. */
async function toutTient(page, quoi) {
  for (const [width, height] of VUES) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => new Promise((pose) => { requestAnimationFrame(() => requestAnimationFrame(pose)) }))
    await page.evaluate(() => document.fonts.ready)
    assert.deepEqual(await debordements(page), [], `${quoi} à ${width}×${height}`)
  }
  await page.setViewportSize({ width: 1280, height: 720 })
}

/** Tire l'entropie des pages de `contexte` (`src/hote/entropie.ts`) d'une suite à la graine `graine` : la même partie à
 *  chaque passage. */
const tirerSous = (contexte, graine) => contexte.addInitScript((g) => { let n = g; Math.random = () => (n = n * 16807 % 2147483647) / 2147483647 }, graine)

/** Retient dans `requetesSynchrones` ce que les pages de `contexte` demandent en se figeant (`complement/completer.ts`). */
const compterLesSynchrones = (contexte) => contexte.addInitScript(() => {
  window.requetesSynchrones = []
  const ouvrir = XMLHttpRequest.prototype.open
  XMLHttpRequest.prototype.open = function (...demande) {
    if (demande[2] === false) window.requetesSynchrones.push(String(demande[1]))
    return ouvrir.apply(this, demande)
  }
})

/** La page, son stockage tenant `garde`, que `jouer` mène ; aucune erreur de page. Neuve, elle pose son écran titre sans aucune requête
 *  synchrone (MyEdO/game#7977). */
async function partie(jouer, garde) {
  const avant = async (contexte) => {
    await tirerSous(contexte, GRAINE)
    await compterLesSynchrones(contexte)
    await contexte.addInitScript((g) => { for (const [cle, texte] of Object.entries(g)) if (localStorage.getItem(cle) === null) localStorage.setItem(cle, texte) }, garde ?? {})
  }
  const page = await pageServie(navigateur, { sortie: racine, origine, erreurs, avant }, [1280, 720], {}, '.gs-au-menu')
  if (!garde) assert.deepEqual(await page.evaluate(() => window.requetesSynchrones), [], 'l’écran titre attend des compléments')
  page.setDefaultTimeout(60_000)
  const clic = async (selecteur) => {
    await page.locator(selecteur).first().click()
    assert.equal(await page.locator(`${JOUEUR} .refus`).count(), 0, `un geste a été refusé : ${selecteur}`)
  }
  await jouer(page, clic)
  assert.deepEqual(erreurs, [])
  await page.context().close()
}

/** Joue la bataille ouverte jusqu'à ce que son écran se ferme. */
async function jouerLaBataille(page) {
  const combat = page.locator(`${JOUEUR} .combat`)
  // Entre deux pas du combat, aucun geste ne s'offre : le suivant s'attend.
  for (const limite = Date.now() + 600_000; Date.now() < limite && await combat.isVisible();) {
    if (await page.evaluate((s) => { const b = document.querySelector(s); b?.click(); return b !== null }, PASSER)) continue
    const main = page.locator(await page.locator(GESTE_ARME).count() ? GESTE_ARME : CARTE_A_CHOISIR).first()
    if (await main.count()) await main.click({ timeout: 2_000 }).catch(() => {})
    else await page.waitForTimeout(100)
    assert.equal(await page.locator(`${JOUEUR} .refus`).count(), 0, 'un geste de la bataille a été refusé')
  }
  assert.equal(await combat.isVisible(), false, 'la bataille reste ouverte')
}

/** Presse le premier geste que la page demande au joueur hors des ordres de sa semaine et de sa bataille : sa page à passer, une fenêtre du groupe,
 *  sa fouille ou son bilan à lire. */
async function avancer(page) {
  const gestes = [SEMAINE, SUITE, CARTE, LUE, FERMER]
  for (const geste of gestes) {
    const bouton = await page.locator(geste).first().elementHandle({ timeout: 100 }).catch(() => null)
    if (!bouton) continue
    // Un geste joué chez l'hôte ne redessine la page qu'à sa réponse.
    await bouton.click({ timeout: 2_000 }).then(() => page.waitForFunction((b) => !b.isConnected, bouton, { timeout: 5_000 })).catch(() => {})
    assert.deepEqual(await page.locator(`${JOUEUR} .refus`).allTextContents(), [], `un geste a été refusé : ${geste}`)
    break
  }
}

/** Joue la bataille entière que montre la page, sinon le geste qu'elle demande (`avancer`) ; vrai pour une bataille. */
async function repondre(page) {
  if (!await page.locator(`${JOUEUR} .combat`).isVisible()) return avancer(page).then(() => false)
  await jouerLaBataille(page)
  return true
}

/** Répond à la page jusqu'à la scène de sa bande, ou que sa bande n'ait plus de semaine à jouer (`rendu`) ; rend
 *  les batailles jouées. */
async function menerALaScene(page, rendu = `${ORDRES}, ${FINI}`) {
  const combat = `${JOUEUR} .combat:visible`
  let batailles = 0
  for (let n = 0; n < 300; n++) {
    await page.locator(`${rendu}, ${SEMAINE}, ${SUITE}, ${CARTE}, ${LUE}, ${FERMER}, ${combat}`).first().waitFor()
    if (!await page.locator(combat).count() && await page.locator(rendu).count()) return batailles
    if (await repondre(page)) batailles++
  }
  throw new Error('le tour ne se clôt pas')
}

/** L'effectif que compte l'écran de la fondation. */
const effectif = async (page) => Number(/(\d+) sur/.exec(await page.locator(`${JOUEUR} .gs-devise`).innerText())[1])

/** Les recrues de l'écran de la fondation, la moins chère d'abord. */
const parPrix = (page) => page.evaluate((sel) => {
  const prix = (b) => {
    const [, co = 0, pistoles = 0, sous = 0] = /^(?:(\d+) CO ?)?(?:(\d+)\/(\d+|–))?$/.exec(b.querySelector(':scope > span:last-of-type').textContent.trim()) ?? []
    return Number(co) * 240 + Number(pistoles) * 12 + (Number(sous) || 0)
  }
  return [...document.querySelectorAll(sel)].map((b) => [prix(b), b.dataset.regarde]).sort(([a], [b]) => a - b).map(([, id]) => id)
}, `${JOUEUR} .gs-compagnon[data-regarde^="recrue/"]`)

/** Engage les recrues les moins chères jusqu'à `n` membres, ou jusqu'où la bourse les paie : celle qui part avec son avance se remplace, sa fuite dite. AA 74 l.201 */
async function engagerJusqua(page, n) {
  const engager = page.locator(`${JOUEUR} [data-id^="engager/"]:not([aria-disabled="true"])`)
  /** Regarde la recrue la moins chère que la bourse paie ; faux : aucune. */
  const regarder = async () => {
    for (const recrue of await parPrix(page)) {
      await page.locator(`${JOUEUR} .gs-compagnon[data-regarde="${recrue}"]`).click()
      if (await engager.count()) return true
    }
    return false
  }
  for (let avant; (avant = await effectif(page)) < n && await regarder();) {
    await engager.click()
    if (await effectif(page) === avant) assert.match(await page.locator(`${JOUEUR} .gs-refus`).innerText(), /a disparu avec l’argent reçu/)
  }
}

/** Règle à l'écran titre la cadence de combat à `cadence`, chaque geste pressé par `clic`. */
async function reglerLaCadence(clic, cadence) {
  await clic('.gs-accueil [data-id="reglages"]')
  await clic('[data-geste="section/combat"]')
  await clic(`[data-id="preference/combat-cadence/${cadence}"]`)
  await clic('[data-pause="fermer"]')
}

/** Quitte l'écran titre par son entrée `par` ; la partie s'ouvre sous le voile. */
async function entrer(page, clic, par) {
  await clic(`.gs-au-menu [data-id="${par}"]`)
  await page.locator('.gs-au-menu').waitFor({ state: 'hidden' })
}

/** Fonde la bande de la faction `faction` : sa semaine 0 passée si elle est `due`, au niveau conseillé, les bulles du guide tues. MyEdO/game#5215 */
async function fonderLaBande(page, clic, faction, due) {
  await clic(`${JOUEUR} .gs-offres [data-regarde="faction/${faction}"]`)
  await clic(`${JOUEUR} .gs-faction [data-id="choisir/${faction}"]`)
  if (due) await clic('.gs-guide [data-guide="passer"]')
  await toutTient(page, 'le choix du niveau')
  await clic(`${JOUEUR} [data-geste="jouer-au-niveau"]`)
  await clic('.gs-guide [data-guide="passer"]')
}

async function campagne(page, clic) {
  await reglerLaCadence(clic, 'auto')
  await entrer(page, clic, 'jouer')
  const ecus = page.locator(`${JOUEUR} .gs-offres button`)
  await ecus.first().waitFor()
  assert.equal(await ecus.count(), 8, 'les huit factions')
  for (let i = 0; i < 8; i++) {
    await ecus.nth(i).click()
    await toutTient(page, `la faction ${i + 1}`)
  }
  await clic(`${JOUEUR} .gs-offres [data-regarde="faction/bande-de-mordheim"]`)
  await clic(`${JOUEUR} .gs-faction [data-id="choisir/bande-de-mordheim"]`)
  await page.locator('.gs-guide [data-guide="passer"]').waitFor()
  await toutTient(page, 'la carte de la semaine 0')
  await clic('.gs-guide [data-guide="passer"]')
  await page.locator(`${JOUEUR} [data-geste="jouer-au-niveau"]`).waitFor()
  await page.keyboard.press('Escape')
  await fonderLaBande(page, clic, FACTION, false)
  assert.equal(await page.locator(LANCER).count(), 0, 'sans chef, la cité ne s’offre pas')
  await toutTient(page, 'les chefs')
  await clic(`${JOUEUR} [data-id^="recruter/chef-pret/"]:enabled`)
  assert.equal(await page.locator(`${LANCER}:not([aria-disabled="true"])`).count(), 1, 'le chef engagé, la cité s’offre')
  await engagerJusqua(page, 2)
  await page.reload()
  await entrer(page, clic, 'continuer')
  assert.equal(await effectif(page), 2, 'la fondation reprise')
  await engagerJusqua(page, 3)
  await toutTient(page, 'la bande de trois')
  await clic(`${LANCER}:not([aria-disabled="true"])`)
  await page.reload()
  await entrer(page, clic, 'continuer')
  await partir(page, QUARTIER)
  assert.ok(await menerALaScene(page) > 0, `aucune bataille à ${QUARTIER}`)
}

/** Ce qui se couvre au pied de la scène de `page`, un portrait, un geste, une sortie, ou sort de la fenêtre. */
const chevauchements = (page) => page.evaluate(() => {
  const boites = ['.gs-membre', '.gs-lieu h1', '.gs-lieu p', '.gs-lieu .gs-icone', '.gs-sortie'].flatMap((sel) => [...document.querySelectorAll(`.grande-scene:not([hidden]) ${sel}`)])
    .map((e) => ({ dit: e.textContent.trim(), r: e.getBoundingClientRect() }))
  const mord = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 && Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1
  return boites.flatMap((a, i) => [
    ...(a.r.left < 0 || a.r.top < 0 || a.r.right > innerWidth || a.r.bottom > innerHeight ? [`« ${a.dit} » hors de la fenêtre`] : []),
    ...boites.slice(i + 1).filter((b) => mord(a.r, b.r)).map((b) => `« ${a.dit} » sur « ${b.dit} »`),
  ])
})

/** Une bande de quinze puis de vingt membres dans sa scène : ni ses portraits, ni les gestes du lieu, ni les sorties ne se
 *  couvrent. MyEdO/game#7875 */
async function frise(page, clic) {
  await entrer(page, clic, 'jouer')
  await fonderLaBande(page, clic, FACTION, true)
  await clic(`${JOUEUR} [data-id^="recruter/chef-pret/"]:enabled`)
  await engagerJusqua(page, 15)
  await clic(`${LANCER}:not([aria-disabled="true"])`)
  await page.locator(ORDRES).waitFor()
  for (const n of [15, 20]) {
    // Quinze membres coûtent plus que la bourse d'une fondation : les portraits se répètent.
    await page.evaluate((n) => {
      const frise = document.querySelector('.grande-scene:not([hidden]) .gs-equipe')
      for (let i = 0; frise.children.length < n; i++) frise.append(frise.children[i].cloneNode(true))
    }, n)
    for (const [width, height] of [[1150, 960], [1280, 720], [1920, 1080]]) {
      await page.setViewportSize({ width, height })
      // Les sorties glissent à leur place (`grandeScene.css`).
      await page.waitForTimeout(700)
      assert.deepEqual(await chevauchements(page), [], `la frise de ${n} membres à ${width}×${height}`)
      await page.screenshot({ path: `${ETATS}/frise-${n}-${width}x${height}.png` })
    }
  }
}

/** Une partie qu'une version antérieure publiée a écrite : l'écran titre l'offre à « Continuer », sa bande prend la cité et joue sa semaine. MyEdO/game#7875 */
const PUBLIEE = new URL('../../projets/malepierre/suites/parties-publiees/2027-01-01-fondation.json.br', import.meta.url)
async function versionPrecedente(page, clic) {
  await reglerLaCadence(clic, 'auto')
  await entrer(page, clic, 'continuer')
  assert.equal(await effectif(page), 5, 'la bande de la version précédente')
  await clic(`${LANCER}:not([aria-disabled="true"])`)
  await partir(page)
  await menerALaScene(page, `${ORDRES}, ${JOUEUR} :text("Le groupe a péri"):visible`)
}

/** Mène au relay local `url` ce que la page demande au relay du jeu en ligne : une room, et sa socket. */
async function brancherLeRelay(contexte, url) {
  const local = (demandee) => { const { pathname, search } = new URL(demandee); return url + pathname + search }
  await contexte.route(/\/rooms$/, async (r) => {
    const reponse = await fetch(local(r.request().url()), { method: r.request().method() })
    await r.fulfill({ status: reponse.status, headers: Object.fromEntries(reponse.headers), body: await reponse.text() })
  })
  await contexte.routeWebSocket(/\/room\//, (dePage) => {
    const duRelay = new WebSocket(local(dePage.url()).replace(/^http/, 'ws'))
    const ouvert = new Promise((pret) => { duRelay.onopen = pret })
    dePage.onMessage((m) => { void ouvert.then(() => duRelay.send(m)) })
    dePage.onClose((code, reason) => duRelay.close(code === 1005 || code === 1001 ? 1000 : code, reason))
    duRelay.onmessage = ({ data }) => dePage.send(data)
    duRelay.onclose = ({ code, reason }) => { void dePage.close({ code: code === 1006 || code === 1005 ? 1000 : code, reason }) }
  })
}

/** Répond vide aux sons, que le site publié pose à côté de la page (`scripts/web/construire-le-site.mjs`). */
const taireLesSons = (contexte) => contexte.route(`${origine}/sons/**`, (r) => r.fulfill({ status: 204 }))

/** Aucune des `erreurs` relevées, sauf l'envoi d'une page qui se recharge ou se ferme : la socket simulée de Playwright le
 *  refuse, celle d'un navigateur l'ignore. */
const sansErreur = (erreurs) => assert.deepEqual(erreurs.filter((e) => !e.endsWith('WebSocket is already in CLOSING or CLOSED state.')), [])

/** La page de `nom` au relay local `relay`, à la cadence de combat `cadence`, son navigateur gardant `garde` d'un soir précédent, et ses
 *  gestes. */
async function ouvrirLeJoueur(nom, relay, erreurs, { cadence, garde = {} }) {
  const page = await pageServie(navigateur, { sortie: racine, origine, erreurs, echecs: erreurs, avant: async (contexte) => { await tirerSous(contexte, nom.length * 7919); await brancherLeRelay(contexte, relay.url); await taireLesSons(contexte) } }, [1280, 720], { 'wfrp4.prefs': '{"tutoriel":false}', ...garde }, '.gs-au-menu')
  // Un joueur attend la bataille entière d'un autre.
  page.setDefaultTimeout(600_000)
  const clic = async (selecteur) => {
    await page.locator(selecteur).first().click()
    assert.deepEqual(await page.locator(`${JOUEUR} .refus`).allTextContents(), [], `${nom} : un geste a été refusé : ${selecteur}`)
  }
  await reglerLaCadence(clic, cadence)
  const ecrire = (id, texte) => page.locator(`[data-id="${id}"] input`).fill(texte)
  const photo = async (ecran) => {
    await page.locator('.gs-voile:visible').waitFor({ state: 'hidden' })
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: `${ETATS}/en-ligne-${ecran}.png`, animations: 'disabled' })
  }
  return {
    nom, page, clic, photo,
    /** Ouvre le salon ; `reponse` à la question de l'écran titre quand une campagne en ligne y est gardée. */
    salon: async (reponse) => {
      await clic('.gs-au-menu [data-id="salon"]')
      if (reponse) await clic(`[data-en-ligne="${reponse}"]`)
    },
    /** Héberge ; rend le code de la partie. */
    heberger: async () => {
      await ecrire('heberger/nom', nom)
      await clic('[data-verbe="heberger"] [data-a="formulaire"]')
      return page.locator('.gs-code-de-la-table .gs-code').innerText()
    },
    rejoindre: async (code) => {
      await ecrire('rejoindre/code', code)
      await ecrire('rejoindre/nom', nom)
      await clic('[data-verbe="rejoindre"] [data-a="formulaire"]')
    },
    presser: (libelle) => page.locator(`${JOUEUR} .gs-table > footer`).getByRole('button', { name: libelle }).click(),
    choisir: async (faction) => {
      await clic(`${JOUEUR} .gs-offres [data-regarde="faction/${faction}"]`)
      await clic(`${JOUEUR} .gs-faction [data-id="choisir/${faction}"]:not([aria-disabled="true"])`)
    },
    fonder: async (membres) => {
      await clic(`${JOUEUR} [data-id^="recruter/chef-pret/"]:enabled`)
      await engagerJusqua(page, membres)
      await clic(`${JOUEUR} .gs-modes [data-regarde^="membre/"]`)
      return page.locator(`${JOUEUR} .gs-compagnon[data-regarde^="membre/"] > b`).allTextContents()
    },
    attendre: (texte) => page.locator(`${JOUEUR} .gs-table`).filter({ hasText: texte }).waitFor({ state: 'attached' }),
    /** L'écran entier `ecran`, qui ne déborde pas, photographié. */
    ecran: async (ecran) => {
      await page.evaluate(() => document.fonts.ready)
      assert.deepEqual(await debordements(page), [], `${nom} : ${ecran}`)
      await photo(ecran)
    },
    /** Sort dans `quartier` (`partir`). */
    partir: async (quartier) => {
      await menerALaScene(page)
      await partir(page, quartier)
    },
    ordonner: async () => {
      await menerALaScene(page)
      if (!await page.locator(ORDRES).count()) return
      await clic(ORDRES)
      await clic(`${CITE} [data-interlude]`)
      await menerALaScene(page, `${ORDRES}, ${FINI}, ${ENSUITE}, ${JOUEUR} .gs-sieges > li:visible`)
    },
    dit: () => page.locator('body').textContent(),
    /** Ce que garde le navigateur. */
    garde: () => page.evaluate(() => ({ ...localStorage })),
    fermer: () => page.context().close(),
  }
}

/** Aucun des `joueurs` (`[joueur, sa bande]`) ne lit la bande d'un autre. */
async function chacunLaSienne(joueurs) {
  for (const [j] of joueurs) {
    const dit = await j.dit()
    for (const [autre, bande] of joueurs) if (autre !== j) assert.deepEqual(bande.filter((nom) => dit.includes(nom)), [], `${j.nom} lit la bande de ${autre.nom}`)
  }
}

/** Répond au tour chez chacun jusqu'à la bataille de `combattant` ; faux si sa semaine s'achève sans elle : la bande qui tenait le lieu en
 *  est partie avant lui. */
async function menerJusquAuCombat(combattant, ...autres) {
  const combat = combattant.page.locator(`${JOUEUR} .combat:visible`)
  const suite = combattant.page.locator(`${SUITE}, ${SCENE} [data-fouille-lue]:visible`)
  for (const limite = Date.now() + 600_000; Date.now() < limite && !await combat.count();) {
    if (await combattant.page.locator(`${SCENE} [data-bilan-lu]:visible`).count()) return false
    for (const { page } of autres) await repondre(page)
    if (await suite.count()) await suite.first().click({ timeout: 2_000 }).catch(() => {})
    await combattant.page.waitForTimeout(250)
  }
  assert.ok(await combat.count(), `${combattant.nom} attend sa bataille`)
  return true
}

/** Répond au tour chez chacun des `joueurs` jusqu'à la bataille de `quartier` qui les réunit, son tenant le défendant et les autres poursuivant leur sortie ; celle qu'un seul a sous les yeux, contre l’ordinateur, se
 *  joue d'abord chez lui. */
async function menerALaMelee(joueurs, quartier) {
  const poursuivre = poursuivreVers(quartier)
  const tours = joueurs.map(() => ({ cle: '', n: 0 }))
  const enBataille = (j) => j.page.locator(`${JOUEUR} .combat:visible`).count()
  for (const limite = Date.now() + 900_000; Date.now() < limite;) {
    if ((await Promise.all(joueurs.map(enBataille))).every(Boolean)) return
    assert.ok(!(await Promise.all(joueurs.map((j) => j.page.locator(ORDRES).count()))).every(Boolean), 'la semaine s’achève sans leur bataille')
    for (const [i, j] of joueurs.entries()) {
      if (await enBataille(j)) tours[i] = await seBattre(j.page, tours[i])
      else if (await j.page.locator(poursuivre).count()) await j.clic(poursuivre)
      else await avancer(j.page)
    }
    await joueurs[0].page.waitForTimeout(250)
  }
  assert.fail('les joueurs ne se rencontrent pas')
}

/** Presse sur l'écran de combat de `page` ce qu'un joueur qui se bat presserait : sa fenêtre, sinon, au tour d'un des siens, un ennemi
 *  à portée, une case qui l'en rapproche, ou du milieu du plateau tant qu'aucun ne se voit, puis la fin de son tour. `tour` retient les gestes de l'actif ; le suivant attend que l'écran ait montré l'effet
 *  du dernier, deux secondes au plus. */
const seBattre = (page, tour) => page.evaluate(({ fenetres, passer, tour }) => {
  const ecran = [...document.querySelectorAll('.combat-ecran')].find((e) => e.getClientRects().length)
  if (!ecran) return tour
  const un = (sel) => ecran.querySelector(sel)
  const fenetre = fenetres.map(un).find(Boolean)
  const actif = un('.pion.actif.camp-groupe'), fin = un('.main [data-id="fin-de-tour"]:enabled')
  if (fenetre || !actif || !fin) {
    (fenetre ?? document.querySelector(passer))?.click()
    return tour
  }
  const cle = `${un('#round')?.textContent}/${actif.dataset.id}`, vue = `${actif.dataset.jeu} ${ecran.textContent}`, maintenant = performance.now()
  if (tour.cle === cle && tour.vue === vue && maintenant - tour.depuis < 2_000) return tour
  const n = tour.cle === cle ? tour.n + 1 : 0
  const cible = un('.pion.ciblable:not(.camp-groupe)[data-jeu]')
  const ou = (e) => {
    if (e.dataset.cle) return e.dataset.cle.split(',').map(Number)
    const { x, y } = JSON.parse(e.dataset.jeu).args[0]
    return [x, y]
  }
  const ennemis = [...ecran.querySelectorAll('.pion:not(.camp-groupe, .gisant, .sorti)[data-jeu]')].map(ou)
  const milieu = (e) => { const r = e.getBoundingClientRect(); return [r.x + r.width / 2, 2 * (r.y + r.height / 2)] }
  const ecart = ([x, y], [a, b]) => Math.hypot(a - x, b - y)
  const loin = (e) => (ennemis.length ? Math.min(...ennemis.map((o) => ecart(ou(e), o))) : ecart(milieu(e), milieu(un('.plateau-sol'))))
  const pas = () => [...ecran.querySelectorAll('.case.jouable[data-jeu]')].map((c) => [c, loin(c)])
    .filter(([, d]) => d < loin(actif)).sort(([, a], [, b]) => a - b)[0]?.[0]
  const geste = n < 4 ? cible ?? (actif.dataset.jeu ? pas() : undefined) ?? fin : fin
  geste.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  return { cle, n, vue, depuis: maintenant }
}, { fenetres: [GESTE_ARME, CARTE_A_CHOISIR], passer: PASSER, tour })

/** Mène la bataille que `joueurs` se livrent, chacun sur son écran, jusqu'à ce que `fini` le dise de chaque page. */
async function seBattreJusqua(joueurs, fini) {
  const tours = joueurs.map(() => ({ cle: '', n: 0 }))
  for (const limite = Date.now() + 900_000; (await Promise.all(joueurs.map((j) => fini(j.page)))).includes(false);) {
    assert.ok(Date.now() < limite, 'la bataille ne finit pas')
    for (const [i, { nom, page }] of joueurs.entries()) {
      tours[i] = await seBattre(page, tours[i])
      assert.deepEqual(await page.locator(`${JOUEUR} .refus`).allTextContents(), [], `${nom} : un geste de la bataille a été refusé`)
    }
    await joueurs[0].page.waitForTimeout(50)
  }
}

/** Mène chaque joueur jusqu'à sa semaine suivante. */
const finirLeTour = (...joueurs) => Promise.all(joueurs.map((j) => menerALaScene(j.page, `${ORDRES}, ${FINI}, ${ENSUITE}`)))

/** Marc héberge, Anna et Carl le rejoignent ; un autre soir, Anna héberge la campagne reprise et Marc la rejoint. */
async function enLigne() {
  const relay = await leRelayLocal()
  const erreurs = []
  const ouverts = []
  const ouvrir = async (nom, garde) => {
    const j = await ouvrirLeJoueur(nom, relay, erreurs, { cadence: 'auto', garde })
    ouverts.push(j)
    return j
  }
  try {
    assert.deepEqual(relay.erreurs, [])
    const [marc, anna, carl] = [await ouvrir('Marc'), await ouvrir('Anna'), await ouvrir('Carl')]
    await marc.salon()
    await marc.photo('salon')
    const code = await marc.heberger()
    for (const j of [anna, carl]) {
      await j.salon()
      await j.rejoindre(code)
    }
    await marc.presser('Choisir ma faction')
    await marc.clic(`${JOUEUR} [data-jeu*="decouverte"]`)
    await marc.photo('difficulte')
    await marc.choisir('repurgateurs')
    await anna.page.locator(`${JOUEUR} .gs-offres small`).filter({ hasText: 'Marc' }).waitFor()
    await anna.clic(`${JOUEUR} .gs-offres [data-regarde="faction/${FACTION}"]`)
    await anna.ecran('faction')
    await anna.choisir(FACTION)
    await carl.choisir('soeurs-de-sigmar')
    await marc.page.locator(`${JOUEUR} .gs-sieges > [data-ton="reussite"]`).nth(2).waitFor()
    await marc.ecran('table')
    await marc.presser('Fonder les bandes')
    // Sous trois vivants, une bande se défait (`malepierre-projet.json`) : les pertes de deux semaines en laissent assez.
    const [deMarc, dAnna, deCarl] = await Promise.all([marc, anna, carl].map((j) => j.fonder(8)))
    await anna.ecran('fondation')
    await marc.clic(`${JOUEUR} [data-geste="commencer"]:enabled`)
    await marc.attendre('Fonde sa bande')
    await marc.ecran('fondations')
    for (const j of [anna, carl]) await j.clic(`${JOUEUR} [data-geste="commencer"]:enabled`)
    await marc.page.locator(`${JOUEUR} .gs-sieges > [data-ton="reussite"]`).nth(2).waitFor()
    await marc.presser('Entrer dans la cité')

    // Carl recharge au milieu de sa semaine : la table revient, sa partie avec elle.
    await menerALaScene(carl.page)
    await carl.photo('semaine')
    await carl.page.reload()
    await carl.salon('salon')
    await carl.clic('[data-verbe="rejoindre"] [data-a="formulaire"]')
    await carl.ordonner()
    await carl.attendre('A donné ses ordres')
    await carl.ecran('attente')

    // Anna attaque une bande de l'IA : sa bataille se joue chez elle, l'hôte à la table.
    await anna.partir()
    await marc.ordonner()
    assert.ok(await menerJusquAuCombat(anna, marc, carl), 'Anna ne trouve personne')
    await anna.photo('affaire-chez-anna')
    await marc.attendre('Règle une affaire de la semaine')
    await marc.ecran('affaire-vue-de-l-hote')
    await finirLeTour(marc, anna, carl)
    await chacunLaSienne([[marc, deMarc], [anna, dAnna], [carl, deCarl]])
    // La reprise repart d'ici, où chaque bande tient encore : la bataille de Carl peut se faire attendre des semaines, et les défaire.
    const [chezAnna, chezMarc] = [await anna.garde(), await marc.garde()]

    // Carl attaque à son tour, la semaine où il trouve quelqu'un, et part au milieu de sa bataille : le monde la finit.
    for (;;) {
      await carl.partir()
      await anna.ordonner()
      await marc.ordonner()
      if (await menerJusquAuCombat(carl, marc, anna)) break
      await finirLeTour(marc, anna, carl)
    }
    await carl.fermer()
    const confier = 'Confier Carl à l’ordinateur'
    await marc.page.locator(`${JOUEUR} .gs-table > footer`).getByRole('button', { name: confier }).waitFor()
    await marc.ecran('depart-en-pleine-affaire')
    await marc.presser(confier)
    await finirLeTour(marc, anna)
    await anna.fermer()
    await marc.fermer()

    // Un autre soir, Anna rouvre la campagne en hôte ; Marc la rejoint, Carl manque : l'ordinateur joue sa semaine.
    const [hote, invite] = [await ouvrir('Anna', chezAnna), await ouvrir('Marc', chezMarc)]
    await hote.clic('.gs-au-menu [data-id="salon"]')
    await hote.page.locator('[data-en-ligne="reprendre"]').waitFor()
    assert.ok((await hote.dit()).includes('Anna, Marc et Carl, semaine 2'))
    await hote.photo('reprise-au-titre')
    await hote.clic('[data-en-ligne="reprendre"]')
    const nouveau = await hote.heberger()
    await hote.attendre('Semaine 2')
    await hote.ecran('reprise-table')
    await invite.salon('salon')
    await invite.rejoindre(nouveau)
    await invite.choisir('repurgateurs')
    await hote.presser(confier)
    await hote.presser('Jouer ma semaine')
    await hote.ordonner()
    await invite.ordonner()
    await finirLeTour(hote, invite)
    await hote.photo('reprise-semaine-suivante')
    await chacunLaSienne([[hote, dAnna], [invite, deMarc]])
    sansErreur(erreurs)
    await Promise.all(ouverts.map((j) => j.page.context().close()))
  } finally {
    assert.deepEqual(await relay.arreter(), [])
  }
}

/** Marc héberge, à la cadence Auto, Anna et Carl le rejoignent ; ils marchent la même semaine sur un quartier voisin des trois et s'y battent, un camp chacun, jusqu'à l'issue. */
async function melee() {
  const relay = await leRelayLocal()
  const erreurs = []
  const joueurs = [
    await ouvrirLeJoueur('Marc', relay, erreurs, { cadence: 'auto' }),
    await ouvrirLeJoueur('Anna', relay, erreurs, { cadence: 'rapide' }),
    await ouvrirLeJoueur('Carl', relay, erreurs, { cadence: 'rapide' }),
  ]
  const [marc, anna, carl] = joueurs
  try {
    assert.deepEqual(relay.erreurs, [])
    await marc.salon()
    const code = await marc.heberger()
    for (const j of [anna, carl]) {
      await j.salon()
      await j.rejoindre(code)
    }
    await marc.presser('Choisir ma faction')
    // La porte Sud, voisine du clan Eshin et des Morts-Vivants, est aux mercenaires de Mordheim : Marc et Carl y attaquent Anna, que défendre son quartier retient.
    await marc.choisir(FACTION)
    await anna.choisir('bande-de-mordheim')
    await carl.choisir('morts-vivants')
    await marc.page.locator(`${JOUEUR} .gs-sieges > [data-ton="reussite"]`).nth(2).waitFor()
    await marc.presser('Fonder les bandes')
    await Promise.all(joueurs.map((j) => j.fonder(5)))
    for (const j of joueurs) await j.clic(`${JOUEUR} [data-geste="commencer"]:enabled`)
    await marc.page.locator(`${JOUEUR} .gs-sieges > [data-ton="reussite"]`).nth(2).waitFor()
    await marc.presser('Entrer dans la cité')
    await menerALaScene(anna.page)
    await anna.clic(ORDRES)
    await anna.clic(`${CITE} [data-interlude]`)
    for (const j of [marc, carl]) await j.partir('La porte Sud')
    await menerALaMelee(joueurs, 'la porte Sud')
    // Chacun, tôt ou tard, a sous les yeux l'un des siens et un ennemi sous sa bannière, que pose une bataille à plus de deux camps.
    const ontVu = new Set()
    await seBattreJusqua(joueurs, async (page) => {
      if (!ontVu.has(page) && await page.evaluate(() => {
        const ecran = [...document.querySelectorAll('.combat-ecran')].find((e) => e.getClientRects().length)
        if (!ecran) throw new Error('la bataille a fini sans qu’un joueur ait vu les siens face à une bannière adverse')
        const voit = (sel) => [...ecran.querySelectorAll(sel)].some((p) => { const { x, y } = p.getBoundingClientRect(); return x > 0 && x < innerWidth && y > 0 && y < innerHeight })
        return voit('.pion.camp-groupe') && voit('.pion.camp-ennemis[class*=" du-"]')
      })) ontVu.add(page)
      return ontVu.has(page)
    })
    await Promise.all([marc.photo('bataille-hote'), anna.photo('bataille-invite')])

    // Anna recharge au milieu de la bataille : elle la retrouve où elle en est.
    const round = () => anna.page.locator(`${JOUEUR} .combat:visible #round`).textContent()
    const avant = await round()
    await anna.page.reload()
    await anna.salon('salon')
    await anna.clic('[data-verbe="rejoindre"] [data-a="formulaire"]')
    assert.equal(await round(), avant, 'la bataille d’Anna ne reprend pas où elle en est')

    await seBattreJusqua(joueurs, async (page) => !await page.locator(`${JOUEUR} .combat:visible`).count())
    // La semaine reprend, fût-ce pour une bande sans survivant.
    await finirLeTour(...joueurs)
    sansErreur(erreurs)
    await Promise.all(joueurs.map((j) => j.page.context().close()))
  } finally {
    assert.deepEqual(await relay.arreter(), [])
  }
}

/** Les états que la campagne n'atteint pas, montrés par la page `etats-de-malepierre.ts`. */
async function etats() {
  await construireUnePage({
    racine: dirname(fileURLToPath(import.meta.url)), sortie: ETATS, facade: '../../projets/malepierre/partie.ts',
    entree: 'etats-de-malepierre.ts', titre: 'Malepierre', theme: 'campagne',
  })
  const page = await pageServie(navigateur, { sortie: ETATS, origine, erreurs }, [1280, 720], {}, 'body')
  await page.waitForFunction(() => window.montrer)
  const cas = [
    ...[1, 5, 9, 15, 20].flatMap((n) => [4, 7, 10].map((offres) => ['bande', { n, offres }])),
    ['faction', { longue: true }], ['faction', { pressee: 'soeurs-de-sigmar', prises: { repurgateurs: 'Marc', 'peaux-vertes': 'Karl' } }],
    ...['avant', 'semaine', 'longue'].map((quand) => ['table', { quand }]),
  ]
  for (const [ecran, etat] of cas) {
    await page.evaluate(([e, x]) => window.montrer(e, x), [ecran, etat])
    await toutTient(page, `${ecran} ${JSON.stringify(etat)}`)
  }
  assert.deepEqual(erreurs, [])
}

mkdirSync(SIGNALEMENTS, { recursive: true })
await jouerLaRecette(navigateur, { nom: 'malepierre', dossier: SIGNALEMENTS, jeu: 'malepierre', erreurs }, async () => {
  await etats()
  console.log('Écrans d’ouverture et table en ligne : rien ne déborde, de un à vingt membres, aux noms les plus longs.')
  await partie(campagne)
  console.log('Faction choisie, bande fondée et reprise, cité ouverte, bataille rendue au monde et tour clos vérifiés.')
  await partie(versionPrecedente, { 'wfrp4.save.malepierre-joueur.auto': brotliDecompressSync(readFileSync(PUBLIEE)).toString() })
  console.log('Partie d’une version antérieure publiée reprise, sa semaine jouée.')
  await partie(frise)
  console.log('Frise de quinze et de vingt membres, sans rien couvrir, à trois tailles.')
  const debut = performance.now()
  await enLigne()
  console.log(`Partie en ligne de trois joueurs, deux semaines, une bataille chez son joueur, un départ et la reprise par une invitée vérifiés en ${Math.round((performance.now() - debut) / 1000)} s.`)
  await melee()
  console.log('Bataille entre trois joueurs, un camp chacun, chacun sur son écran, jusqu’à l’issue et la semaine suivante vérifiés.')
})
