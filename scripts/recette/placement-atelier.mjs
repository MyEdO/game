// Après la construction de l’Atelier, node scripts/recette/placement-atelier.mjs. MyEdO/game#5236
import assert from 'node:assert/strict'
import { mkdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { lancerLeNavigateurEpingle } from './navigateur.mjs'

const dossier = new URL('../../dist/recette-placement/', import.meta.url)
mkdirSync(dossier, { recursive: true })
const navigateur = await lancerLeNavigateurEpingle({ args: ['--allow-file-access-from-files'] })
try {
  for (const [width, height] of [[1280, 720], [390, 844]]) {
    const page = await navigateur.newPage({ viewport: { width, height } })
    const erreurs = []
    page.on('pageerror', (e) => erreurs.push(e.message))
    page.on('requestfailed', (r) => erreurs.push(r.url()))
    await page.goto(new URL('../../dist/atelier-pnj/recette.html', import.meta.url).href)
    const geste = (a) => page.locator(`[data-a="${a}"]`)
    const nom = 'Greta Holzmann'
    await page.locator('[data-a="onglet"][data-k="identite"]').click()
    await geste('nom').fill(nom)
    await geste('rencontre').fill('Le guet des quais')
    await geste('garder').click()
    await geste('voirRencontres').click()
    await geste('ouvrirLaRencontre').click()

    const editeur = page.locator('.editeur-de-la-rencontre')
    const repere = editeur.locator('g[data-repere]').filter({ hasText: nom })
    const plateau = editeur.locator('button[data-id="choisirUnPlateau"]')
    assert.ok(await plateau.isVisible())
    await editeur.locator('button[data-id^="aPoser-"]').filter({ hasText: nom }).click()
    await editeur.locator('.case[data-cle="4,4"]').click()
    const socle = repere.locator('.figurine .socle')
    assert.ok(await socle.isVisible())
    assert.ok(await editeur.locator('g[data-repere] > circle').isVisible())
    assert.ok((await repere.locator('.figurine .corps').boundingBox()).height >= 28)
    assert.equal(await plateau.count(), 0)
    assert.match(await editeur.innerText(), /case 4, 4/)
    await page.evaluate(() => document.fonts.ready)
    await page.screenshot({ path: fileURLToPath(new URL(`placement-${width}.jpg`, dossier)), quality: 90, animations: 'disabled' })

    const voisine = await editeur.locator('.case[data-cle="3,3"]').boundingBox()
    for (const partie of [repere.locator('.figurine .corps'), socle]) {
      await page.mouse.click(voisine.x + voisine.width * 0.82, voisine.y + voisine.height / 2)
      assert.equal(await repere.getAttribute('data-choisi'), null)
      await partie.click({ timeout: 5000 })
      assert.notEqual(await repere.getAttribute('data-choisi'), null)
      assert.match(await editeur.innerText(), /case 4, 4/)
    }
    const ennemi = await socle.getAttribute('stroke')
    await editeur.locator('button[data-id$="/allie"]').click()
    assert.notEqual(await socle.getAttribute('stroke'), ennemi)
    await editeur.locator('button[data-id="entite/supprimer"]').click()
    assert.equal(await repere.count(), 0)
    assert.ok(await plateau.isVisible())
    await editeur.locator('[data-a="fermer-panneau"]').click()
    assert.ok(await geste('voirRencontres').isVisible())
    assert.equal(await editeur.locator('.plateau').count(), 0)
    assert.deepEqual(erreurs, [])
    await page.close()
    console.log(`Atelier à ${width} px — placement, retrait et retour vérifiés`)
  }
} finally {
  await navigateur.close()
}
