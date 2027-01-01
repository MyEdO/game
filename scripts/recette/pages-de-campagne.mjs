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
    // Le site publié pose les sons à côté de la page (`scripts/web/construire-le-site.mjs`).
    await page.route('**/dist/sons/**', (r) => r.fulfill({ status: 204 }))
    page.on('pageerror', (e) => erreurs.push(e.message))
    page.on('requestfailed', (r) => erreurs.push(r.url()))
    const capturer = async (nom) => {
      await page.mouse.move(2, 2)
      await page.screenshot({ path: fileURLToPath(new URL(`campagne-${nom}.jpg`, dossier)), quality: 90, animations: 'disabled' })
    }
    /** Le panneau `nom` ouvert par son rond, s'il ne l'est pas déjà. */
    const ouvrir = async (nom) => {
      const geste = page.locator(`[data-panneau="${nom}"][aria-pressed]`)
      if (await geste.getAttribute('aria-pressed') === 'false') await geste.click()
    }
    /** Le panneau `nom` fermé par son geste de la barre. */
    const fermer = async (nom) => {
      const geste = page.locator(`[data-panneau="${nom}"][aria-pressed]`)
      if (await geste.getAttribute('aria-pressed') === 'true') await geste.click()
    }
    const jouer = async (tour) => {
      await page.locator('[data-tour]').click()
      await page.waitForFunction((numero) => document.querySelector('.gs-carte-vive .gs-lieu p > b')?.textContent === `Tour ${numero}`, tour)
    }
    await page.goto(new URL('index.html?jeu', dossier).href)
    await page.locator('.gs-au-menu [data-id="observer"]').click()
    const ici = page.locator('.gs-carte-vive .gs-lieu')
    await ici.waitFor()
    assert.ok((await ici.textContent()).includes(titre))
    assert.equal(page.workers().length, 1, projet)
    const lieu = projet === 'ubersreik' ? 'Roche Noire' : 'Altdorf'
    for (const [registre, nom] of [['lieux', lieu], ['etablissements', lieu]]) {
      await ouvrir(registre)
      // Le registre des lieux se tient à gauche ; celui qu'on ouvre après lui, à droite, le suit.
      const filtre = page.locator('[data-recherche-domaine]').last()
      const resultats = page.locator('[data-resultats]').last()
      await filtre.fill('sans-résultat-000')
      await page.locator('[data-aucun-domaine]:visible').last().waitFor()
      await filtre.fill(nom)
      await resultats.locator('[data-domaine]:visible').first().click()
      await page.locator('.panneau-de-la-carte [data-registre]').waitFor()
      await capturer(registre)
      if (registre === 'lieux') {
        const fil = page.workers()[0]
        const joueur = page.locator('.joueur-de-campagne')
        const clic = (sel) => joueur.locator(sel).filter({ visible: true }).first().click()
        await page.locator('[data-jouer-ici]').click()
        assert.ok(await page.locator('.monde').isHidden())
        await capturer('voyageurs')
        await clic('.gs-panneau [data-jeu*="recruterLeHeros"]')
        // Les dés de l'équipement d'un engagé tiennent la main avant le départ (#7589).
        const des = joueur.locator('.gs-appel[data-jeu*="cascade"]:enabled').filter({ visible: true })
        await des.first().waitFor()
        while (await des.count()) {
          await des.first().click({ timeout: 2_000 }).catch(() => {})
          await page.waitForTimeout(300)
        }
        await capturer('groupe')
        await clic('[data-geste=commencer]')
        const scene = '.gs-chrome:not(.gs-ecran) '
        await joueur.locator(scene + '[data-interlude]').waitFor()
        await joueur.locator('.gs-voile').waitFor({ state: 'hidden' })
        await capturer('lieu')
        await page.setViewportSize({ width: 390, height: 820 })
        await capturer('lieu-mobile')
        for (const cible of ['[data-interlude]', '[data-ouvrir="carte"]', '.gs-tiroir > summary']) {
          const cadre = await joueur.locator(scene + cible).first().boundingBox()
          assert.ok(cadre && cadre.x >= 0 && cadre.x + cadre.width <= 390 && cadre.y >= 0 && cadre.y + cadre.height <= 820, `${projet} — ${cible} hors écran au téléphone`)
        }
        await page.setViewportSize({ width: 1280, height: 720 })
        await clic('[data-interlude]')
        await joueur.locator('.gs-semaine summary', { hasText: 'Autres occupations' }).click()
        assert.match(await joueur.locator('.gs-semaine').innerText(), /Fonder une Entreprise/)
        await capturer('semaine')
        await clic('[data-semaine-rester]')
        const quitter = async () => {
          await joueur.locator(scene + '.gs-tiroir > summary', { hasText: 'Menu' }).click()
          await clic(scene + '[data-geste=menu]')
          await clic('.gs-pause [data-jeu*="quitter"]')
        }
        await quitter()
        assert.equal(page.workers()[0], fil)
        assert.match(await ici.innerText(), /Tour 1/)
        await page.locator('[data-jouer-ici]').click()
        await capturer('annonce')
        await clic('[data-reprendre]')
        await joueur.locator(scene + '[data-interlude]').waitFor()
        await quitter()
      }
      await page.locator('[data-registre]').click()
      assert.equal(await filtre.inputValue(), nom)
      await resultats.locator('[data-domaine]:visible').first().click()
      await page.locator('.panneau-de-la-carte [data-choisir-lieu]').click()
      assert.ok((await page.locator('.panneau-de-la-carte').innerText()).includes(lieu))
    }
    await jouer(2)
    await ouvrir('chronique')
    await page.locator('.panneau-de-la-carte h3 + p').first().waitFor()
    await page.evaluate(() => document.fonts.ready)
    await capturer('bureau')
    await page.setViewportSize({ width: 390, height: 820 })
    await capturer('chronique')
    await page.locator('[data-lacher]').click()
    await fermer('lieux')
    for (const [width, height] of [[320, 568], [568, 320], [844, 390], [390, 820]]) {
      await page.setViewportSize({ width, height })
      for (const cible of ['[data-tour]', '[data-panneau=lieux][aria-pressed]', '[data-panneau=etablissements][aria-pressed]', '[data-panneau=chronique][aria-pressed]', '[data-panneau=rencontres][aria-pressed]']) {
        const cadre = await page.locator(cible).boundingBox()
        assert.ok(cadre && cadre.x >= 0 && cadre.x + cadre.width <= width && cadre.y >= 0 && cadre.y + cadre.height <= height,
          `${projet} ${width} × ${height} — ${cible} hors écran`)
      }
    }
    await capturer('mobile')
    await ouvrir('etablissements')
    await page.locator('[data-recherche-domaine]:visible').last().fill(lieu)
    await page.locator('[data-resultats]:visible').last().locator('[data-domaine]:visible').first().click()
    const fiche = page.locator('.panneau-de-la-carte .gs-corps')
    assert.ok(await fiche.evaluate((el) => el.scrollWidth <= el.clientWidth))
    await capturer('entreprise-mobile')
    await page.locator('[data-lacher]').click()
    await fermer('etablissements')
    // Le doigt zoome en pinçant : les gestes du zoom ne se montrent qu'au large.
    await page.setViewportSize({ width: 1280, height: 720 })
    await page.locator('[data-zoom="1"]').click()
    await ouvrir('chronique')
    await jouer(3)
    assert.equal(await page.locator('.panneau-de-la-carte h3').count(), 2)
    assert.deepEqual(erreurs, [], projet)
    await page.close()
    console.log(`${titre} — 2 tours joués, chronique à jour, commandes accessibles sur mobile`)
  }
} finally {
  await navigateur.close()
}
