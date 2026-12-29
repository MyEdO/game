// Exécuter node scripts/recette/impression-atelier.mjs.
// La fiche imprimée en Georgia sur son papier clair, quel que soit le thème de l'écran. MyEdO/game#5236, #5817, #7945
import assert from 'node:assert/strict'
import { nomPdf } from '../guards/lib/pdfHorsCouture.mjs'
import { construireUnePage } from '../web/construire-une-page.mjs'
import { fileURLToPath } from 'node:url'
import { lancerLeNavigateurEpingle } from './navigateur.mjs'

const sortie = new URL('../../dist/impression-atelier/', import.meta.url)

const navigateur = await lancerLeNavigateurEpingle({ args: ['--allow-file-access-from-files'] })
/** Les réglages de chaque base, tous les personnages, leur sélection et les dialogues, sur le document de la recette
 *  d’impression. MyEdO/game#7507, MyEdO/game#7945 */
async function parcourir(page) {
  const clic = (a, k) => page.locator(`[data-a="${a}"]${k ? `[data-k="${k}"]` : ''}`).click()
  const ongletOuvert = async () => (await page.locator('.gs-saisie .gs-corps').getAttribute('data-cle')).split(' ')[1]
  const dialogue = page.locator('[role="dialog"]')
  /** Va à l'onglet `onglet` des réglages, qui n'est un bouton que fermé. */
  const aller = async (onglet) => {
    if (await ongletOuvert() !== onglet) await clic('onglet', onglet)
    assert.equal(await ongletOuvert(), onglet)
  }
  const verifier = async (nom) => {
    const ecarts = await page.evaluate(() => {
      const excedent = (el) => el ? el.scrollWidth - el.clientWidth : 0
      return { page: excedent(document.documentElement), corps: Math.max(...[...document.querySelectorAll('.vue .gs-ecran, .vue .gs-corps')].filter((el) => getComputedStyle(el).overflowX !== 'visible').map(excedent), 0), dialogue: excedent(document.querySelector('[role="dialog"] > .corps')) }
    })
    assert.deepEqual(ecarts, { page: 0, corps: 0, dialogue: 0 }, `${nom} ${JSON.stringify(ecarts)}`)
  }
  await clic('garder')
  for (const width of [1280, 950, 390, 320]) {
    await page.setViewportSize({ width, height: 820 })
    await verifier(`${width} fiche`)
    await clic('modifier')
    assert.ok(await page.locator('.vue .en-reglage').isVisible())
    for (const mode of ['profil', 'carriere', 'heros', 'statbloc']) {
      await aller('origine')
      await clic('mode', mode)
      assert.equal(await page.locator('[data-a="mode"][aria-pressed="true"]').getAttribute('data-k'), mode)
      for (const onglet of ['identite', 'caracteristiques', 'talents', 'equipement', 'magie', 'origine']) {
        await aller(onglet)
        assert.ok(await page.locator('.gs-saisie .gs-corps .bloc').first().isVisible())
        await verifier(`${width} ${mode} ${onglet}`)
      }
    }
    await clic('terminer')
    await clic('sortirLaFiche')
    await verifier(`${width} imprimer ou copier`)
    await page.keyboard.press('Escape')
    await clic('troupe')
    assert.ok(await page.locator('.vue.atelier').evaluate((el) => el.inert))
    await verifier(`${width} troupe`)
    await page.keyboard.press('Escape')
    assert.equal(await dialogue.count(), 0)
    await clic('liste')
    await clic('fichiersEtTheme')
    await verifier(`${width} fichiers et thème`)
    await page.keyboard.press('Escape')
    await clic('choisirPlusieurs')
    await clic('toutChoisir')
    await verifier(`${width} sélection`)
    await clic('supprimerLaSelection')
    await verifier(`${width} confirmation`)
    await page.keyboard.press('Escape')
    assert.equal(await dialogue.count(), 0)
    await clic('finirDeChoisir')
    await clic('lieu', 'rencontres')
    assert.match(await page.locator('.rencontres-en-scene').innerText(), /Aucune rencontre/)
    await verifier(`${width} rencontres`)
    await clic('lieu', 'personnages')
    await page.locator('.gs-galerie [data-a="ouvrir"]').click()
    assert.ok(await page.locator('.vue .gs-fiche').isVisible())
  }
  console.log(`4 bases, 6 onglets, liste, dialogues et impression vérifiés`)
}

async function controler() {
  await construireUnePage({
    racine: fileURLToPath(new URL('../../projets/atelier-pnj', import.meta.url)),
    sortie: fileURLToPath(sortie),
    facade: 'atelier.ts',
    entree: 'page.ts',
    titre: 'Atelier des PNJ',
    theme: 'atelier',
  })
  const page = await navigateur.newPage({ viewport: { width: 1440, height: 980 } })
  const erreurs = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  page.on('requestfailed', (r) => erreurs.push(r.url()))
  await page.addInitScript(() => { window.print = () => window.dispatchEvent(new Event('beforeprint')) })
  await page.goto(new URL('index.html', sortie).href)
  await page.locator('[data-a="partirDeRien"]').click()
  await page.locator('[data-a="onglet"][data-k="origine"]').click()
  await page.locator('[data-a="mode"][data-k="profil"]').click()
  await page.locator('[data-a="onglet"][data-k="identite"]').click()
  await page.locator('[data-a="nom"]').fill('Greta Holzmann')
  await page.locator('[data-a="description"]').fill('Une ratière qui connaît les égouts du quartier des docks.')
  await page.locator('[data-a="terminer"]').click()
  const profil = await page.locator('.vue .gs-fiche .gs-scores > *').evaluateAll((scores) => scores.map((s) => s.firstChild.textContent))
  assert.equal(profil.length, 11)
  await page.evaluate(() => document.fonts.ready)
  const verifier = async (paysage) => {
    const nom = nomPdf(paysage ? 'fiche-longue' : 'fiche')
    await page.emulateMedia({ media: 'print' })
    const imprime = page.locator('.impression article')
    await imprime.waitFor()
    assert.equal(await page.locator('.vue.atelier').isVisible(), false)
    const papier = await imprime.evaluate((el) => {
      const boite = getComputedStyle(el.firstElementChild)
      const titre = getComputedStyle(el.querySelector('h3'))
      return [boite.fontFamily, boite.fontSize, boite.backgroundColor, boite.border, titre.fontSize,
        titre.textTransform, el.classList.contains('deux-colonnes'), boite.columnCount]
    })
    assert.deepEqual(papier, ['Georgia, serif', '14px', 'rgb(245, 246, 241)', '2px solid rgb(190, 195, 184)', '20px', 'uppercase', paysage, paysage ? '2' : 'auto'])
    assert.equal(await imprime.locator('h3').textContent(), 'Greta Holzmann')
    assert.deepEqual((await imprime.locator('td').allTextContents()).slice(0, -1), profil)
    assert.equal(await imprime.locator('[data-apercu], button, input').count(), 0)
    await page.pdf({ path: fileURLToPath(new URL(nom, sortie)), format: 'A4', preferCSSPageSize: true })
    await page.emulateMedia({ media: 'screen' })
  }
  await page.locator('[data-a="sortirLaFiche"]').click()
  await page.locator('[data-a="imprimer"]').click()
  await verifier(false)
  await page.keyboard.press('Escape')
  await page.locator('[data-a="modifier"]').click()
  await page.locator('[data-a="notes"]').fill('Elle reconnaît les passages entre les quais et la place du marché. '.repeat(60))
  await page.locator('[data-a="terminer"]').click()
  await page.locator('[data-a="sortirLaFiche"]').click()
  await page.locator('label:has([data-a="notesDansLEncadre"])').click()
  await page.keyboard.press('Escape')
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  await verifier(true)
  await parcourir(page)
  assert.deepEqual(erreurs, [])
  await page.close()
}

try {
  await controler()
} finally {
  await navigateur.close()
}
