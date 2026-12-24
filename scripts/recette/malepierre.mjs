// Exécuter npm run malepierre:construire puis npm run malepierre:recette. MyEdO/game#5742
// Trois parties reproductibles sur la page construite, sans serveur. La façade publiée prépare seulement l'état initial.
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { jouerLaRecette, lancerSousLesPolices, pageServie, presserSilEst } from './navigateur.mjs'

const dossier = new URL('../../dist/malepierre/', import.meta.url)
const facade = new URL('noyau.js', dossier)
const racine = dirname(fileURLToPath(facade))
const { ouvrir, leverLesCandidats, leverLaBande, garder, MEMBRES_POUR_LIVRER } = await import(facade.href)
const origine = 'http://malepierre.recette'
/** Où une recette rouge laisse le signalement de sa page. */
const SIGNALEMENTS = fileURLToPath(new URL('../../dist/malepierre-recette', import.meta.url))

function sauvegarde(graine, preparer) {
  const o = ouvrir(graine)
  const cles = new Map()
  try {
    preparer(o)
    const stockage = { getItem: (k) => cles.get(k) ?? null, setItem: (k, v) => cles.set(k, v), removeItem: (k) => cles.delete(k) }
    assert.ok(garder(o, stockage, '2026-01-01T00:00:00.000Z'))
    return Object.fromEntries(cles)
  } finally {
    o.partie.fermer()
  }
}

const erreurs = []
const navigateur = await lancerSousLesPolices()
/** Quitte l'écran titre : « Continuer » sur la sauvegarde du stockage, sinon « Jouer ». */
async function entrer(page) {
  await page.locator('[data-piece="entrees"]').waitFor()
  await page.locator('[data-piece="entrees"] :is([data-id="continuer"], [data-id="jouer"])').first().click()
}
async function partie(graine, preparer, jouer) {
  const page = await pageServie(navigateur, { sortie: racine, origine, erreurs }, [1280, 720], sauvegarde(graine, preparer), '[data-piece="entrees"]')
  page.setDefaultTimeout(15000)
  await entrer(page)
  const cliquer = async (selecteur) => {
    await page.locator(selecteur).first().click()
    assert.equal(await page.locator('.refus').count(), 0, 'un geste a été refusé')
  }
  await jouer(page, cliquer)
  assert.deepEqual(erreurs, [])
  await page.context().close()
}

/** Le geste mis en avant de la fenêtre qui tient la main au combat, et les cartes d'un choix qu'elle laisse à trancher. */
const GESTE_ARME = '.main [data-zone="fenetre.gestes"] .plaque.armee[data-jeu]'
const CARTE_A_CHOISIR = '.main #jet [data-place^="fenetre/carte-"] [data-jeu]'

async function largeurDeLaVue(page, commande) {
  for (const [width, height] of [[320, 568], [390, 820], [568, 320], [1280, 720]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => document.fonts.ready)
    const cadre = await page.locator(commande).first().boundingBox()
    assert.ok(cadre && cadre.x >= 0 && cadre.x + cadre.width <= width, commande + ' hors écran à ' + width)
    const largeur = await page.evaluate(() => document.documentElement.scrollWidth)
    assert.equal(largeur, width, 'débordement horizontal de la page à ' + width)
  }
}

async function fondation(page, clic) {
  const membres = '.vue [data-element="entite"][data-id^="heros/"]'
  await largeurDeLaVue(page, '[data-geste="bataille"]')
  await largeurDeLaVue(page, '.affiche-de-campagne [data-geste="composer"]')
  await clic('[data-geste="composer"]')
  assert.equal(await page.locator(membres).count(), MEMBRES_POUR_LIVRER)
  await page.setViewportSize({ width: 320, height: 568 })
  await page.locator('.affiche-de-campagne [data-geste="bataille"]').click({ trial: true })
  assert.equal(await page.locator('.pause').isVisible(), false)
  await clic('.vue [data-geste="menu"]')
  await clic('.pause [data-id="sauvegardes"]')
  await largeurDeLaVue(page, '[data-id="sauvegarder/2"]')
  await clic('[data-id="sauvegarder/2"]')
  assert.match(await page.getByRole('status').innerText(), /sauvegardée/)
  await clic('[data-id="fermer"]')
  await clic('.vue [data-id^="renvoyer/"]')
  assert.equal(await page.locator(membres).count(), MEMBRES_POUR_LIVRER - 1)
  await page.reload()
  await entrer(page)
  await clic('.vue [data-geste="menu"]')
  await clic('.pause [data-id="sauvegardes"]')
  await clic('[data-id="charger/2"]')
  await largeurDeLaVue(page, '[data-id="recruter"]')
  assert.equal(await page.locator('main > .tete, .vue > .gestes').count(), 0)
  await largeurDeLaVue(page, '.preparation [data-geste="bataille"]')
  assert.equal(await page.locator('.preparation .cadence').count(), 0)
  await clic('.vue [data-geste="menu"]')
  await clic('.pause [data-id="reglages"]')
  await clic('.vue [data-id="preference/combat-cadence/auto"]')
  await clic('.vue [data-piece="fermer"]')
  await clic('[data-geste="bataille"]')
  const effectif = (camp) => page.locator('.combat .pion.camp-' + camp).count()
  const adversaires = await effectif('ennemi')
  assert.ok(adversaires)
  // Une coupure en pleine bataille reprend avant la levée de la compagnie adverse.
  await page.reload()
  await entrer(page)
  await clic('[data-geste="bataille"]')
  assert.equal(await effectif('heros'), MEMBRES_POUR_LIVRER)
  assert.equal(await effectif('ennemi'), adversaires)
  const fin = '.main .ecran-plein :is(#fin, [data-piece="issue"]) [data-jeu]'
  for (let n = 0; n < 20 && await page.locator('.combat').isVisible(); n++) {
    await presserSilEst(page, '.combat :is(.chrome-du-combat, .attente-du-tour) #fin [data-jeu]')
    if (await page.locator('.combat').isVisible()) await clic(await page.locator(GESTE_ARME + ', ' + fin).count() ? GESTE_ARME + ', ' + fin : CARTE_A_CHOISIR)
  }
  assert.equal(await page.locator('.combat').isVisible(), false, 'la bataille reste ouverte')
  await clic('[data-a="onglet"][data-k="bande"]')
  assert.ok(await page.locator('.membre').count())
  await clic('.membre')
  await largeurDeLaVue(page, '.vue [data-piece="fermer"]')
  await clic('.vue [data-piece="fermer"]')
  await clic('[data-a="onglet"][data-k="bande"]')
  await clic('[data-id="recruter"]')
  await largeurDeLaVue(page, '.vue [data-piece="etapes"]')
}

/** Le centre du premier élément de `locator` touche-t-il cet élément au pointeur, une fois amené dans la vue de la page
 *  (`amener`), ou là où il est ? */
async function sousLePointeur(locator, amener = true) {
  if (amener) await locator.scrollIntoViewIfNeeded()
  return locator.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2))
  })
}

// À 1280 × 720, à la souris : chaque échoppe du bourg s'ouvre de sa plaque, chaque héros de la répartition se presse,
// et la répartition reste fermée par sa raison tant qu'aucune ration n'est choisie. MyEdO/game#5742
async function echoppeALaSouris(page, clic) {
  await clic('[data-geste="bourg"]')
  const echoppes = page.locator('.etapes button').filter({ hasText: /Commercer/ })
  assert.ok(await echoppes.count() >= 2)
  for (const b of await echoppes.all()) {
    assert.ok(await sousLePointeur(b), await b.innerText() + ' sous un autre panneau')
    assert.ok(await b.evaluate((el) => {
      const [r, c] = [el, el.closest('.cadre')].map((e) => e.getBoundingClientRect())
      return r.top >= c.top && r.bottom <= c.bottom
    }), await b.innerText() + ' hors de son panneau')
  }
  await echoppes.last().click()
  await page.getByRole('button', { name: /^Ajouter · Vivres, 1 jour/ }).click()
  await clic('[data-element="bouton"][data-id="payer"]')
  const repartir = page.locator('.compte form [data-a="formulaire"]')
  assert.equal(await repartir.isDisabled(), true)
  assert.ok(await repartir.getAttribute('data-bulle'))
  const heros = page.locator('.compte [data-nom="pid"] button')
  assert.ok(await heros.count() >= MEMBRES_POUR_LIVRER)
  for (const h of await heros.all()) assert.ok(await sousLePointeur(h, false), await h.innerText() + ' hors de son panneau')
  await page.locator('.compte [data-nom="valeur"] button').first().click()
  await heros.last().click()
  assert.equal(await repartir.isDisabled(), false)
  await clic('.compte form [data-a="formulaire"]')
}

async function interlude(page, clic) {
  await clic('[data-geste="bourg"]')
  await clic('[data-geste="interlude"]')
  const avancer = '.vue [data-id="fenetreValider@interlude"]'
  for (let n = 0; n < 40 && !await page.locator(avancer).count(); n++) {
    await clic('.vue [data-zone="fenetre.gestes"] .plaque.armee, .vue [data-zone="fenetre.corps"] .plaque.armee')
  }
  await clic('[data-id^="repit/achats/"]')
  await clic('.vue [data-id^="fenetreFermer"]')
  await clic(avancer)
  await page.locator('.case-du-heros[data-membre-du-lieu]').first().click()
  await clic('[data-service="banque"]')
  const depot = await page.locator('form[data-id^="depot/"]').getAttribute('data-id')
  await clic('.case-du-heros.choisi')
  await clic('.vue [data-piece="fermer"]')
  assert.equal(await page.locator('form[data-id^="depot/"]').getAttribute('data-id'), depot)
  await clic('.habitant')
  await clic('[data-service="port"]')
  await clic('button.activite:not(:disabled)')
  const prise = '.activite.prise .nom-propre'
  const nomDeLaPrise = await page.locator(prise).innerText()
  await page.reload()
  await entrer(page)
  assert.equal(await page.locator(prise).innerText(), nomDeLaPrise)
  assert.equal(await page.locator('.perte').count(), 0)
  for (const [width, height] of [[1280, 720], [1707, 780], [390, 820]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => document.fonts.ready)
    assert.equal(await page.locator('.interlude .lieu').evaluate((el) => el.scrollWidth - el.clientWidth), 0, 'débordement du lieu à ' + width)
  }
  await clic(avancer)
  await page.getByText('perdues à la clôture').waitFor()
  await clic(avancer)
  await page.locator('.etapes [data-geste="interlude"]').waitFor()
}

/** Au tour d'un héros, à la souris : la première case atteignable que le pointeur touche se presse, et l'actif y marche. */
async function marcherALaSouris(page) {
  const point = await page.evaluate(() => {
    for (const c of document.querySelectorAll('.plateau .case.jouable[data-jeu]')) {
      const r = c.getBoundingClientRect(), [x, y] = [r.x + r.width / 2, r.y + r.height / 2]
      if (document.elementFromPoint(x, y) === c) return { x, y }
    }
    return null
  })
  assert.ok(point, 'aucune case atteignable sous le pointeur')
  const ou = () => page.locator('.pion.actif').first().getAttribute('style')
  const avant = await ou()
  await page.mouse.click(point.x, point.y)
  await page.waitForFunction((style) => document.querySelector('.pion.actif')?.getAttribute('style') !== style, avant)
}

// Le groupe laisse venir les adversaires jusqu'au premier jet de défense.
async function defenseEnPaysage(page, clic) {
  const rangs = page.locator('.preparation [data-element="choix"][data-id^="rang/"]')
  await rangs.first().waitFor()
  assert.equal(await page.locator('.preparation .formation summary').count(), 1)
  assert.equal(await rangs.count(), MEMBRES_POUR_LIVRER)
  const devant = rangs.first().locator('[data-id$="/devant"]')
  const derriere = rangs.first().locator('[data-id$="/derriere"]')
  await devant.click()
  assert.equal(await devant.getAttribute('aria-pressed'), 'true')
  await derriere.click()
  assert.equal(await devant.getAttribute('aria-pressed'), 'false')
  assert.equal(await derriere.getAttribute('aria-pressed'), 'true')
  for (const [width, height] of [[390, 820], [1280, 720]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => document.fonts.ready)
    const cadre = await rangs.first().boundingBox()
    assert.ok(cadre && cadre.x >= 0 && cadre.x + cadre.width <= width)
  }
  await devant.click()
  assert.equal(await devant.getAttribute('aria-pressed'), 'true')
  assert.equal(await derriere.getAttribute('aria-pressed'), 'false')
  await clic('.vue [data-geste="menu"]')
  await clic('.pause [data-id="reglages"]')
  await clic('.vue [data-id="preference/combat-cadence/manuel"]')
  await clic('.vue [data-piece="fermer"]')
  await clic('[data-geste="bataille"]')
  const jet = page.locator('.main #jet:has([data-element="jet"][data-id="defense/jet"])')
  // Un round commence par un choix collectif avant les tours individuels.
  const suite = page.locator(GESTE_ARME + ':enabled, .main [data-id="fin-de-tour"]:enabled').first()
  let marche = false
  for (let n = 0; n < 60; n++) {
    await suite.waitFor()
    if (await jet.count()) break
    if (!marche && await page.locator('.main [data-id="fin-de-tour"]:enabled').count()) {
      await marcherALaSouris(page)
      marche = true
      await suite.waitFor()
    }
    await suite.click()
  }
  assert.ok(marche, 'aucun héros n’a pu marcher')
  await jet.waitFor()
  await page.setViewportSize({ width: 667, height: 320 })
  const geste = jet.locator('[data-zone="fenetre.gestes"] .plaque.armee:enabled').first()
  await geste.scrollIntoViewIfNeeded()
  const b = await geste.boundingBox()
  assert.ok(b && b.y >= 0 && b.y + b.height <= 320, 'geste de défense inaccessible en paysage')
  await geste.click({ trial: true })
}

mkdirSync(SIGNALEMENTS, { recursive: true })
await jouerLaRecette(navigateur, { nom: 'malepierre', dossier: SIGNALEMENTS, jeu: 'projets/malepierre/partie.ts JEU', erreurs }, async () => {
  await partie(2, (o) => leverLesCandidats(o, 9), fondation)
  console.log('Fondation, sauvegarde manuelle, reprise, combat et retour à la bande vérifiés.')
  await partie(12, (o) => leverLaBande(o, MEMBRES_POUR_LIVRER), echoppeALaSouris)
  console.log('Échoppes du bourg et répartition à la souris vérifiées.')
  await partie(3, (o) => leverLaBande(o, MEMBRES_POUR_LIVRER), interlude)
  console.log('Bourg, marchand, banque, fiche, activité reprise et clôture vérifiés.')
  await partie(12, (o) => leverLaBande(o, MEMBRES_POUR_LIVRER), defenseEnPaysage)
  console.log('Défense accessible à 667 × 320.')
})
