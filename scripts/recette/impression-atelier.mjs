// Exécuter node scripts/recette/impression-atelier.mjs.
// Deux chartes, aperçu Alegreya et impression Georgia. MyEdO/game#5236, #5817
import assert from 'node:assert/strict'
import { nomPdf } from '../guards/lib/pdfHorsCouture.mjs'
import { construireUnePage } from '../web/construire-une-page.mjs'
import { fileURLToPath } from 'node:url'
import { lancerLeNavigateurEpingle } from './navigateur.mjs'

const sortie = new URL('../../dist/impression-atelier/', import.meta.url)

const navigateur = await lancerLeNavigateurEpingle({ args: ['--allow-file-access-from-files'] })
/** Les onglets de chaque base et les dialogues de gestion, sur le document de la recette d’impression. */
async function parcourir(page, theme) {
  const clic = (a, k) => page.locator(`[data-a="${a}"]${k ? `[data-k="${k}"]` : ''}`).click()
  const corps = page.locator('.atelier-corps')
  const dialogue = page.locator('[role="dialog"]')
  const verifier = async (nom) => {
    const ecarts = await page.evaluate(() => {
      const excedent = (el) => el ? el.scrollWidth - el.clientWidth : 0
      return {
        page: excedent(document.documentElement),
        onglets: excedent(document.querySelector('.saisie > .onglets')),
        dialogue: excedent(document.querySelector('[role="dialog"] > .corps')),
      }
    })
    assert.deepEqual(ecarts, { page: 0, onglets: 0, dialogue: 0 }, `${theme} ${nom} ${JSON.stringify(ecarts)}`)
  }
  await clic('garder')
  await clic('nouveau')
  for (const width of [1280, 950, 390, 320]) {
    await page.setViewportSize({ width, height: 820 })
    for (const mode of ['profil', 'carriere', 'heros', 'statbloc']) {
      if (await corps.getAttribute('data-onglet') !== 'base') await clic('onglet', 'base')
      await clic('mode', mode)
      assert.equal(await page.locator('[data-a="mode"][aria-pressed="true"]').getAttribute('data-k'), mode)
      const onglets = ['base', 'identite', 'caracteristiques', 'talents', 'equipement', 'magie']
      if (width <= 900) onglets.push('encadre')
      for (const onglet of onglets) {
        if (onglet !== 'base') await clic('onglet', onglet)
        assert.equal(await corps.getAttribute('data-onglet'), onglet)
        assert.ok(await page.locator(onglet === 'encadre' ? '.vue .fiche' : '.saisie .bloc').first().isVisible())
        await verifier(`${width} ${mode} ${onglet}`)
      }
    }
    await clic('voirMesPnj')
    assert.ok(await page.locator('.vue').evaluate((el) => el.inert))
    await clic('toutChoisir')
    await clic('supprimer')
    await verifier(`${width} confirmation`)
    await clic('annulerSuppression')
    await page.keyboard.press('Escape')
    assert.equal(await dialogue.count(), 0)
    assert.equal(await page.evaluate(() => document.activeElement?.dataset.a), 'voirMesPnj')
    await clic('voirRencontres')
    assert.match(await dialogue.innerText(), /Aucune rencontre/)
    await verifier(`${width} rencontres`)
    await clic('fermerDialogue')
    await page.locator('.autres-gestes summary').click()
    await clic('troupe')
    await verifier(`${width} troupe`)
    const rencontre = dialogue.locator('[role="combobox"]')
    await rencontre.click()
    assert.equal(await rencontre.getAttribute('aria-expanded'), 'true')
    await page.keyboard.press('Escape')
    assert.equal(await rencontre.getAttribute('aria-expanded'), 'false')
    await page.keyboard.press('Escape')
    assert.equal(await dialogue.count(), 0)
  }
  console.log(`${theme} — 4 bases, 7 onglets, dialogues et impression vérifiés`)
}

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
  const verifier = async (paysage) => {
    const nom = nomPdf(paysage ? 'fiche-longue' : 'fiche')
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
    const profil = ['M', 'CC', 'CT', 'F', 'E', 'I', 'Ag', 'Dex', 'Int', 'FM', 'Soc', 'B']
    assert.deepEqual(await imprime.locator('th').allTextContents(), profil)
    assert.equal(await imprime.locator('td').count(), profil.length)
    const encadre = imprime.locator(':scope > div')
    assert.match(await encadre.evaluate((el) => getComputedStyle(el).backgroundImage), /^linear-gradient.*linear-gradient/)
    assert.equal(await encadre.evaluate((el) => getComputedStyle(el).maskImage), 'none')
    assert.equal(await encadre.evaluate((el) => el.scrollWidth - el.clientWidth), 0)
    assert.equal(await imprime.locator('h3').textContent(), 'Greta Holzmann')
    assert.deepEqual(await imprime.locator('td').allTextContents(), await fiche.locator('td').allTextContents())
    assert.equal(await imprime.locator('[data-apercu], button, input').count(), 0)
    empreintes.push(await imprime.evaluate((el) => el.outerHTML))
    await page.pdf({ path: fileURLToPath(new URL(nom, dossier)), format: 'A4', preferCSSPageSize: true })
    await page.emulateMedia({ media: 'screen' })
  }
  await page.locator('.autres-gestes summary').click()
  await page.locator('[data-a="imprimer"]').click()
  await verifier(false)
  await page.locator('[data-a="notes"]').fill('Elle reconnaît les passages entre les quais et la place du marché. '.repeat(60))
  await page.locator('label:has([data-a="notesDansLEncadre"])').click()
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  await verifier(true)
  const reference = 'Quai' + 'x'.repeat(250)
  await page.locator('[data-a="notes"]').fill(reference + ' Elle reconnaît les passages entre les quais et la place du marché.'.repeat(60))
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  await page.emulateMedia({ media: 'print' })
  const note = page.locator('.impression article.deux-colonnes p').filter({ hasText: reference })
  assert.equal(await note.evaluate((el) => el.scrollWidth - el.clientWidth), 0)
  await page.emulateMedia({ media: 'screen' })
  await parcourir(page, theme)
  assert.deepEqual(erreurs, [])
  await page.close()
  return empreintes
}

try {
  assert.deepEqual(await controler('atelier'), await controler('atelier-classique'))
} finally {
  await navigateur.close()
}
