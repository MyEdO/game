// node scripts/recette/editeur-campagne.mjs — captures et contrôles sur La Diligence. MyEdO/game#6789
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { lireProjetLivre } from '../source/projetLivre.mjs'
import { construireUnePage } from '../web/construire-une-page.mjs'
import { lancerLeNavigateurEpingle } from './navigateur.mjs'

const dossier = new URL('../../dist/recette-editeur/', import.meta.url)
await construireUnePage({
  racine: fileURLToPath(new URL('.', import.meta.url)), sortie: fileURLToPath(dossier),
  facade: '../../src/noyau/index.ts', entree: 'editeur-campagne.ts',
  titre: 'Éditeur de campagne — La Diligence', theme: 'edition',
})
writeFileSync(new URL('diligence.json', dossier), JSON.stringify(lireProjetLivre('jeu-de-role/campagnes/diligence/diligence-projet.json')))

const navigateur = await lancerLeNavigateurEpingle({ args: ['--allow-file-access-from-files'] })
try {
  const page = await navigateur.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(20000)
  const erreurs = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  page.on('requestfailed', (r) => erreurs.push(r.url()))
  await page.goto(new URL('recette.html', dossier).href)
  assert.deepEqual(erreurs, [])
  await page.waitForFunction(() => window.lireLEdition !== undefined)
  await page.evaluate(() => document.fonts.ready)
  const etat = () => page.evaluate(() => window.lireLEdition())
  const cliquer = (id) => page.locator(`[data-id="${id}"]`).first().click()
  const volet = async (cle) => {
    await page.locator(`.volets-d-edition [data-k="${cle}"]`).click()
    await page.locator(`[data-volet="${cle}"]`).waitFor()
    assert.equal(await page.locator('[data-volet]:visible').count(), 1)
  }

  async function capturer(nom) {
    if (nom !== 'tile') await page.mouse.move(2, 2)
    const dimensions = await page.evaluate(() => {
      const surface = (document.querySelector('.document-sans-plan') ?? document.querySelector('.surface-de-l-ecran')).getBoundingClientRect()
      const depasse = [...document.querySelectorAll('.edition-barre-d-outils .fond, .volets-d-edition .fond, .edition-inspecteur .fond')]
        .filter((e) => e.scrollWidth > e.clientWidth + 1).map((e) => e.className)
      return { depasse, largeur: surface.width, hauteur: surface.height, page: document.documentElement.scrollWidth - innerWidth }
    })
    assert.deepEqual(dimensions.depasse, [], nom)
    assert.equal(dimensions.page, 0, nom)
    assert.ok(dimensions.largeur > 0 && dimensions.hauteur > 0, nom)
    await page.screenshot({ path: fileURLToPath(new URL(`edition-${nom}.jpg`, dossier)), quality: 90, animations: 'disabled' })
    assert.deepEqual(erreurs, [], nom)
  }

  assert.equal((await etat()).sel.type, 'wall')
  await capturer('scene')
  const filtre = page.locator('[data-filtre-volet="scenes"]')
  const scenes = page.locator('[data-volet="scenes"] .liste-du-volet > button:visible')
  const total = await scenes.count()
  await filtre.fill('RAYONS sept')
  assert.equal(await scenes.count(), 1)
  await filtre.press('Enter')
  assert.ok(await scenes.first().evaluate((e) => e === document.activeElement))
  await filtre.fill('introuvable')
  assert.equal(await scenes.count(), 0)
  await filtre.press('Escape')
  assert.equal(await scenes.count(), total)
  await volet('outil')
  await cliquer('outil/tile')
  await cliquer('pinceau/3')
  await cliquer('terrain/pave')
  assert.equal((await etat()).outil.terrain, 'pave')
  assert.equal((await etat()).pinceau, 3)
  const champ = page.locator('.champ-de-la-scene')
  const scene = await champ.boundingBox()
  await page.mouse.move(scene.x + scene.width * .29, scene.y + scene.height * .77)
  await capturer('tile')
  const cran = (await etat()).historique
  await page.mouse.down()
  await page.mouse.up()
  assert.equal((await etat()).historique, cran + 1, 'Le trait de terrain forme un cran.')
  await cliquer('annuler')
  assert.equal((await etat()).historique, cran)
  await cliquer('outil/select')
  await volet('scenes')
  const id = 'diligence-cour-palefrenier-2'
  const pion = await page.locator(`[data-repere="${id}"]`).boundingBox()
  await page.mouse.click(pion.x + pion.width / 2, pion.y + pion.height / 2)
  assert.deepEqual((await etat()).sel, { type: 'entity', id })
  await capturer('personnage')

  const plateau = page.locator('.champ-de-la-scene .plateau')
  const avant = await plateau.boundingBox()
  await page.locator('[data-zoom="1"]').click()
  assert.ok((await plateau.boundingBox()).width > avant.width, 'Le rond rapproche le plan.')
  const x = scene.x + scene.width / 2
  const y = scene.y + scene.height / 2
  await page.mouse.move(x, y)
  const depart = await champ.evaluate((e) => e.scrollLeft)
  await page.mouse.down({ button: 'middle' })
  await page.mouse.move(x + 80, y, { steps: 4 })
  await page.mouse.up({ button: 'middle' })
  assert.ok(await champ.evaluate((e) => e.scrollLeft) < depart, 'Le plan suit le glissé.')
  await page.mouse.wheel(0, 100)
  await page.waitForFunction((l) => document.querySelector('.champ-de-la-scene .plateau').getBoundingClientRect().width <= l + 1, avant.width)

  await cliquer('document/carte')
  await volet('route')
  await volet('lieu')
  const symbole = page.locator('svg g[data-id="la-diligence"] .sceau-du-lieu')
  const boite = await symbole.boundingBox()
  await page.mouse.click(boite.x + boite.width / 2, boite.y + boite.height / 2)
  const resultat = await etat()
  assert.equal(resultat.document, 'carte')
  assert.equal(resultat.sel?.id, 'la-diligence')
  assert.equal(resultat.routes, 3)
  assert.equal(resultat.lieux, 4)
  await capturer('carte')
  const nom = page.locator('.edition-inspecteur input').first()
  const texte = await nom.inputValue()
  await nom.fill('Auberge du voyageur')
  await volet('outil')
  await volet('lieu')
  const lieux = page.locator('[data-filtre-volet="lieu"]')
  await lieux.fill('altDORF')
  assert.equal(await page.locator('[data-volet="lieu"] .liste-du-volet > button:visible').count(), 1)
  await capturer('recherche')
  await lieux.press('Escape')
  assert.equal(await nom.inputValue(), 'Auberge du voyageur', 'Changer de volet conserve la saisie en cours.')
  await nom.fill(texte)
  for (const width of [1707, 950, 390]) {
    await page.setViewportSize({ width, height: width === 1707 ? 780 : 820 })
    await page.waitForFunction((l) => innerWidth === l, width)
    await capturer(`carte-${width}`)
  }
  const main = page.getByRole('button', { name: 'Déplacer le plan' })
  await main.click()
  await page.locator('[data-zoom="1"]').click()
  const carte = page.locator('.champ-de-la-carte')
  const origine = await carte.evaluate((e) => e.scrollLeft)
  await page.mouse.move(110, 150)
  await page.mouse.down()
  await page.mouse.move(90, 150, { steps: 4 })
  await page.mouse.up()
  assert.ok(await carte.evaluate((e) => e.scrollLeft) > origine)
  assert.deepEqual((await etat()).sel, resultat.sel)
  await main.click()
  for (const width of [390, 1280]) {
    await page.setViewportSize({ width, height: width === 390 ? 820 : 720 })
    for (const doc of ['narratif', 'projet']) {
      await cliquer('document/' + doc)
      assert.equal((await etat()).document, doc)
      assert.equal(await page.locator('.tour-du-plan').count(), 0)
      assert.ok(await page.locator('.fiche-du-document').isVisible())
      assert.ok(await page.locator('.bilan-du-document [data-id="validation"]').isVisible())
      assert.ok((await page.locator('.edition-barre-d-outils').boundingBox()).y < 50)
      await capturer(`${doc}-${width}`)
      if (doc === 'narratif') {
        const registre = page.locator('.registres details:has(.liste-du-volet)').first()
        await registre.locator('summary').first().click()
        await registre.locator('.liste-du-volet button:enabled').first().click()
        assert.ok((await etat()).sel)
        assert.equal(await registre.locator('button[aria-pressed="true"]').count(), 1)
      }
    }
  }
  await cliquer('document/scene')
  assert.ok(await champ.isVisible())
  console.log(`Éditeur de campagne, 12 captures dans ${fileURLToPath(dossier)}`)
} finally {
  await navigateur.close()
}
