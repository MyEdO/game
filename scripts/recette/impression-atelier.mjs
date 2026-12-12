// Exécuter node scripts/recette/impression-atelier.mjs.
// Deux chartes, aperçu Alegreya et impression Georgia. MyEdO/game#5236, #5817
import assert from 'node:assert/strict'
import { construireUnePage } from '../web/construire-une-page.mjs'
import { fileURLToPath } from 'node:url'
import { lancerLeNavigateurEpingle } from './navigateur.mjs'

const sortie = new URL('../../dist/impression-atelier/', import.meta.url)

const navigateur = await lancerLeNavigateurEpingle({ args: ['--allow-file-access-from-files'] })
async function controler(theme) {
  const dossier = new URL(theme + '/', sortie)
  await construireUnePage({
    racine: fileURLToPath(new URL('../../projets/atelier-pnj', import.meta.url)),
    sortie: fileURLToPath(dossier),
    facade: 'atelier.ts',
    entree: 'page.ts',
    titre: 'Atelier des PNJ',
    theme,
  })
  const empreintes = []
  const page = await navigateur.newPage({ viewport: { width: 1440, height: 980 } })
  const erreurs = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  page.on('requestfailed', (r) => erreurs.push(r.url()))
  await page.addInitScript(() => { window.print = () => window.dispatchEvent(new Event('beforeprint')) })
  await page.goto(new URL('recette.html', dossier).href)
  await page.locator('[data-a="onglet"][data-k="identite"]').click()
  await page.locator('[data-a="nom"]').fill('Greta Holzmann')
  await page.locator('[data-a="description"]').fill('Une ratière qui connaît les égouts du quartier des docks.')
  const fiche = page.locator('.vue .fiche')
  await fiche.waitFor()
  await page.evaluate(() => document.fonts.ready)
  const charte = (element) => element.evaluate((el) => {
    const s = getComputedStyle(el)
    const nom = getComputedStyle(el.querySelector('.nom-propre'))
    const bandeau = getComputedStyle(el.querySelector('section > .rub'))
    const cellule = getComputedStyle(el.querySelector('.profil th'))
    return [s.backgroundColor, s.color, s.borderTop, s.fontSize, nom.fontFamily, nom.fontSize, bandeau.backgroundColor, cellule.borderBottom]
  })
  const attendu = ['rgb(245, 246, 241)', 'rgb(24, 27, 22)', '2px solid rgb(190, 195, 184)', '15px',
    '"Alegreya SC", Alegreya, Georgia, serif', '21px', 'rgb(218, 221, 213)', '1px solid rgb(85, 89, 79)']
  assert.deepEqual(await charte(fiche), attendu)
  const verifier = async (nom, paysage) => {
    await page.emulateMedia({ media: 'print' })
    const imprime = page.locator('.impression article')
    await imprime.waitFor()
    assert.equal(await page.locator('.vue').isVisible(), false)
    const papier = await imprime.evaluate((el) => {
      const boite = getComputedStyle(el.firstElementChild)
      const titre = getComputedStyle(el.querySelector('h3'))
      return [boite.fontFamily, boite.fontSize, boite.backgroundColor, boite.border, titre.fontSize,
        titre.textTransform, el.classList.contains('deux-colonnes'), boite.columnCount]
    })
    assert.deepEqual(papier, ['Georgia, serif', '14px', attendu[0], attendu[2], '20px', 'uppercase', paysage, paysage ? '2' : 'auto'])
    assert.equal(await imprime.locator('h3').textContent(), 'Greta Holzmann')
    assert.deepEqual(await imprime.locator('td').allTextContents(), await fiche.locator('td').allTextContents())
    assert.equal(await imprime.locator('[data-apercu], button, input').count(), 0)
    empreintes.push(await imprime.evaluate((el) => el.outerHTML))
    await page.pdf({ path: fileURLToPath(new URL(nom, dossier)), format: 'A4', preferCSSPageSize: true })
    await page.emulateMedia({ media: 'screen' })
  }
  await page.locator('.autres-gestes summary').click()
  await page.locator('[data-a="imprimer"]').click()
  await verifier('fiche.pdf', false)
  await page.locator('[data-a="notes"]').fill('Elle reconnaît les passages entre les quais et la place du marché. '.repeat(60))
  await page.locator('label:has([data-a="notesDansLEncadre"])').click()
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  await verifier('fiche-longue.pdf', true)
  assert.deepEqual(erreurs, [])
  await page.close()
  return empreintes
}

try {
  assert.deepEqual(await controler('atelier'), await controler('atelier-classique'))
} finally {
  await navigateur.close()
}
