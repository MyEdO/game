// Après npm run chroniques:construire et npm run ubersreik:construire, jouer les deux pages livrées avec leur vrai fil de fond.
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { lancerLeNavigateurEpingle } from './navigateur.mjs'

const navigateur = await lancerLeNavigateurEpingle({ args: ['--allow-file-access-from-files'] })
try {
  for (const [projet, titre] of [['ubersreik', 'Ubersreik'], ['chroniques', 'Le Reikland']]) {
    const dossier = new URL(`../../dist/${projet}/`, import.meta.url)
    const page = await navigateur.newPage({ viewport: { width: 1280, height: 720 } })
    page.setDefaultTimeout(60000)
    const erreurs = []
    page.on('pageerror', (e) => erreurs.push(e.message))
    page.on('requestfailed', (r) => erreurs.push(r.url()))
    const capturer = async (nom) => {
      await page.mouse.move(2, 2)
      await page.screenshot({ path: fileURLToPath(new URL(`campagne-${nom}.jpg`, dossier)), quality: 90, animations: 'disabled' })
    }
    const jouer = async (tour) => {
      await page.locator('[data-tour]').click()
      await page.waitForFunction((numero) => document.querySelector('.hud .cartouche .etiquette')?.textContent === `Tour ${numero}`, tour)
    }
    await page.goto(new URL('recette.html', dossier).href)
    const cartouche = page.locator('.hud .cartouche')
    await cartouche.waitFor()
    assert.ok((await cartouche.textContent()).includes(titre))
    assert.equal(page.workers().length, 1, projet)
    await jouer(2)
    await page.locator('[data-panneau=chronique]').click()
    await page.locator('.tour-de-la-chronique li').first().waitFor()
    await page.evaluate(() => document.fonts.ready)
    await capturer('bureau')
    await page.setViewportSize({ width: 390, height: 820 })
    await capturer('chronique')
    await page.locator('[data-lacher]').click()
    for (const [width, height] of [[320, 568], [568, 320], [844, 390], [390, 820]]) {
      await page.setViewportSize({ width, height })
      for (const cible of ['[data-tour]', '[data-panneau=chronique]', '[data-panneau=rencontres]', '[data-zoom="1"]']) {
        const cadre = await page.locator(cible).boundingBox()
        assert.ok(cadre && cadre.x >= 0 && cadre.x + cadre.width <= width && cadre.y >= 0 && cadre.y + cadre.height <= height,
          `${projet} ${width} × ${height} — ${cible} hors écran`)
      }
    }
    await capturer('mobile')
    await page.locator('[data-zoom="1"]').click()
    await page.locator('[data-panneau=chronique]').click()
    await jouer(3)
    assert.equal(await page.locator('.tour-de-la-chronique').count(), 2)
    assert.deepEqual(erreurs, [], projet)
    await page.close()
    console.log(`${titre} — 2 tours joués, chronique à jour, commandes accessibles sur mobile`)
  }
} finally {
  await navigateur.close()
}
