// Exécuter node scripts/recette/impression-atelier.mjs.
// Deux chartes, aperçu Alegreya et impression Georgia. MyEdO/game#5236, #5817
import assert from 'node:assert/strict'
import { nomPdf } from '../guards/lib/pdfHorsCouture.mjs'
import { construireUnePage } from '../web/construire-une-page.mjs'
import { fileURLToPath } from 'node:url'
import { lancerLeNavigateurEpingle } from './navigateur.mjs'

const sortie = new URL('../../dist/impression-atelier/', import.meta.url)

const navigateur = await lancerLeNavigateurEpingle({ args: ['--allow-file-access-from-files'] })
/** Les réglages de chaque base, la liste, sa sélection, les menus et les dialogues, sur le document de la recette
 *  d’impression. MyEdO/game#7507 */
async function parcourir(page, theme) {
  const clic = (a, k) => page.locator(`[data-a="${a}"]${k ? `[data-k="${k}"]` : ''}`).click()
  const menu = (zone) => page.locator(`${zone} .autres-gestes > summary`).click()
  const vue = () => page.locator('.vue.atelier').getAttribute('data-vue')
  const corps = page.locator('.atelier-corps')
  const dialogue = page.locator('[role="dialog"]')
  /** Va à l'onglet `onglet` des réglages, qui n'est un bouton que fermé. */
  const aller = async (onglet) => {
    if (await corps.getAttribute('data-onglet') !== onglet) await clic('onglet', onglet)
    assert.equal(await corps.getAttribute('data-onglet'), onglet)
  }
  const verifier = async (nom) => {
    const ecarts = await page.evaluate(() => {
      const excedent = (el) => el ? el.scrollWidth - el.clientWidth : 0
      return { page: excedent(document.documentElement), dialogue: excedent(document.querySelector('[role="dialog"] > .corps')) }
    })
    assert.deepEqual(ecarts, { page: 0, dialogue: 0 }, `${theme} ${nom} ${JSON.stringify(ecarts)}`)
  }
  await clic('terminer')
  await clic('garder')
  for (const width of [1280, 950, 390, 320]) {
    const uneColonne = width < 900
    await page.setViewportSize({ width, height: 820 })
    assert.equal(await page.locator('.mes-personnages').isVisible(), !uneColonne)
    await verifier(`${width} fiche`)
    await clic('modifier')
    assert.equal(await page.locator('.vue .fiche').isVisible(), !uneColonne)
    for (const mode of ['profil', 'carriere', 'heros', 'statbloc']) {
      await aller('origine')
      await clic('mode', mode)
      assert.equal(await page.locator('[data-a="mode"][aria-pressed="true"]').getAttribute('data-k'), mode)
      for (const onglet of ['identite', 'caracteristiques', 'talents', 'equipement', 'magie', 'origine']) {
        await aller(onglet)
        assert.ok(await page.locator('.saisie .bloc').first().isVisible())
        await verifier(`${width} ${mode} ${onglet}`)
      }
    }
    await clic('terminer')
    await menu('.encadre')
    await verifier(`${width} menu de la fiche`)
    await clic('troupe')
    assert.ok(await page.locator('.vue.atelier').evaluate((el) => el.inert))
    await verifier(`${width} troupe`)
    const rencontre = dialogue.locator('[role="combobox"]')
    await rencontre.click()
    assert.equal(await rencontre.getAttribute('aria-expanded'), 'true')
    await page.keyboard.press('Escape')
    assert.equal(await rencontre.getAttribute('aria-expanded'), 'false')
    await page.keyboard.press('Escape')
    assert.equal(await dialogue.count(), 0)
    if (uneColonne) await clic('liste')
    await clic('choisirPlusieurs')
    await clic('toutChoisir')
    await menu('.colonne-de-saisie')
    await verifier(`${width} sélection`)
    await clic('supprimerLaSelection')
    await verifier(`${width} confirmation`)
    await page.keyboard.press('Escape')
    assert.equal(await dialogue.count(), 0)
    await clic('finirDeChoisir')
    await clic('lieu', 'rencontres')
    assert.match(await page.locator('.vue.atelier').innerText(), /Aucune rencontre/)
    await verifier(`${width} rencontres`)
    await clic('lieu', 'personnages')
    await page.locator('.mes-personnages [data-a="ouvrir"]').click()
    assert.equal(await vue(), 'fiche')
  }
  console.log(`${theme} — 4 bases, 6 onglets, liste, dialogues et impression vérifiés`)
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
  await page.goto(new URL('index.html', dossier).href)
  await page.locator('[data-a="partirDeRien"]').click()
  await page.locator('[data-a="onglet"][data-k="origine"]').click()
  await page.locator('[data-a="mode"][data-k="profil"]').click()
  await page.locator('[data-a="onglet"][data-k="identite"]').click()
  await page.locator('[data-a="nom"]').fill('Greta Holzmann')
  await page.locator('[data-a="description"]').fill('Une ratière qui connaît les égouts du quartier des docks.')
  const fiche = page.locator('.vue.atelier .fiche')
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
    assert.equal(await page.locator('.vue.atelier').isVisible(), false)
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
  await page.locator('[data-a="terminer"]').click()
  await page.locator('.encadre .autres-gestes > summary').click()
  await page.locator('[data-a="imprimer"]').click()
  await verifier(false)
  await page.locator('[data-a="modifier"]').click()
  await page.locator('[data-a="notes"]').fill('Elle reconnaît les passages entre les quais et la place du marché. '.repeat(60))
  await page.locator('.options-de-la-fiche > summary').click()
  await page.locator('label:has([data-a="notesDansLEncadre"])').click()
  await page.evaluate(() => window.dispatchEvent(new Event('beforeprint')))
  await verifier(true)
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
