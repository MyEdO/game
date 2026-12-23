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
    // Chaque partie neuve à la graine 1 (`graineDEntropie`, `src/hote/entropie.ts`).
    await page.addInitScript(() => { Math.random = () => 1.5 / 0x10000 })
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
    await page.goto(new URL('index.html', dossier).href)
    await page.locator('[data-piece="entrees"] [data-id="observer"]').click()
    const cartouche = page.locator('.hud .cartouche')
    await cartouche.waitFor()
    assert.ok((await cartouche.textContent()).includes(titre))
    assert.equal(page.workers().length, 1, projet)
    const lieu = projet === 'ubersreik' ? 'Roche Noire' : 'Altdorf'
    for (const [registre, nom] of [['lieux', lieu], ['etablissements', lieu]]) {
      await page.locator(`[data-panneau="${registre}"]`).click()
      const filtre = page.locator('[data-recherche-domaine]')
      await filtre.fill('sans-résultat-000')
      await page.locator('[data-aucun-domaine]').waitFor()
      await filtre.fill(nom)
      await page.locator('[data-resultats] [data-domaine]:visible').first().click()
      await page.locator('[data-fiche-domaine]').waitFor()
      await capturer(registre)
      if (registre === 'lieux') {
        const fil = page.workers()[0]
        const joueur = page.locator('.joueur-de-campagne')
        const clic = (sel) => joueur.locator(sel).first().click()
        await page.locator('[data-jouer-ici]').click()
        assert.ok(await page.locator('.monde').isHidden())
        await clic('[data-jeu*="recruterLeHeros"]:enabled')
        await capturer('groupe')
        await clic('[data-geste=commencer]:enabled')
        await clic('[data-jeu*="fenetreFermer"]')
        await clic('[data-interlude]')
        for (let n = 0; n < 10 && !await joueur.locator('[data-service=activites]').count(); n++) {
          const activites = '.interlude [data-id="fenetreValider@interlude"]'
          if (await joueur.locator(activites).count()) {
            await clic(activites)
            continue
          }
          const valider = '[data-jeu*="jetValider"]:enabled'
          await clic(await joueur.locator(valider).count() ? valider : '[data-jeu*="jetLancer"]:enabled')
        }
        await clic('[data-service=activites]')
        assert.match(await joueur.locator('.services').innerText(), /Fonder une Entreprise/)
        await capturer('activites')
        await clic('[data-observer]')
        assert.equal(page.workers()[0], fil)
        assert.match(await cartouche.innerText(), /Tour 1/)
        await page.locator('[data-jouer-ici]').click()
        await clic('[data-reprendre]')
        await joueur.locator('[data-service=activites]').waitFor()
        await clic('[data-observer]')
      }
      await page.locator('[data-registre]').click()
      assert.equal(await filtre.inputValue(), nom)
      await page.locator('[data-resultats] [data-domaine]:visible').first().click()
      await page.locator('[data-fiche-domaine] [data-choisir-lieu]').click()
      assert.ok((await page.locator('.panneau-de-la-carte').innerText()).includes(lieu))
    }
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
      for (const cible of ['[data-tour]', '[data-panneau=lieux]', '[data-panneau=etablissements]', '[data-panneau=chronique]', '[data-panneau=rencontres]', '[data-zoom="1"]']) {
        const cadre = await page.locator(cible).boundingBox()
        assert.ok(cadre && cadre.x >= 0 && cadre.x + cadre.width <= width && cadre.y >= 0 && cadre.y + cadre.height <= height,
          `${projet} ${width} × ${height} — ${cible} hors écran`)
      }
    }
    await capturer('mobile')
    await page.locator('[data-panneau=etablissements]').click()
    await page.locator('[data-recherche-domaine]').fill(lieu)
    await page.locator('[data-resultats] [data-domaine]:visible').first().click()
    const fiche = page.locator('[data-fiche-domaine]')
    assert.ok(await fiche.evaluate((el) => el.scrollWidth <= el.clientWidth))
    await capturer('entreprise-mobile')
    await page.locator('[data-lacher]').click()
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
