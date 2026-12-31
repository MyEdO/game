// Exécuter node scripts/recette/gestion-domaines.mjs. MyEdO/game#5236, #5481, #6503
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { construireUnePage } from '../web/construire-une-page.mjs'
import { lancerLeNavigateurEpingle } from './navigateur.mjs'

const dossier = new URL('../../dist/recette-domaines/', import.meta.url)
await construireUnePage({
  racine: fileURLToPath(new URL('.', import.meta.url)), sortie: fileURLToPath(dossier),
  facade: '../../src/noyau/index.ts', entree: 'gestion-domaines.ts',
  titre: 'Colonie de Lustrie', theme: 'gestion',
})

const navigateur = await lancerLeNavigateurEpingle({ args: ['--allow-file-access-from-files'] })
try {
  const page = await navigateur.newPage({ viewport: { width: 1280, height: 720 } })
  page.setDefaultTimeout(60000)
  const erreurs = []
  page.on('pageerror', (e) => erreurs.push(e.message))
  page.on('requestfailed', (r) => erreurs.push(r.url()))
  await page.goto(new URL('index.html', dossier).href)
  const clic = (cible) => page.locator(cible).first().click()
  const colonie = () => page.evaluate(() => window.lireLesDomaines().find((d) => d.ici))
  const services = page.locator('.interlude .services')
  async function capturer(nom) {
    await page.mouse.move(2, 2)
    await page.evaluate(() => document.fonts.ready)
    const chevauchements = await page.locator('.interlude .enseigne').evaluateAll((boutons) => {
      const boites = boutons.map((x) => x.getBoundingClientRect())
      return boites.filter((a, i) => boites.some((b, j) => i < j &&
        a.x < b.right && b.x < a.right && a.y < b.bottom && b.y < a.bottom)).length
    })
    assert.equal(chevauchements, 0, nom)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, nom)
    const debordements = await services.locator('[data-id^="domaine/"] .etiquette').evaluateAll((etiquettes) =>
      etiquettes.filter((e) => {
        const cadre = e.closest('.fond').getBoundingClientRect()
        const b = e.getBoundingClientRect()
        return b.left < cadre.left || b.right > cadre.right || e.scrollWidth > e.clientWidth + 1 || e.scrollHeight > e.clientHeight + 1
      }).map((e) => e.innerText))
    assert.deepEqual(debordements, [], nom)
    assert.deepEqual(erreurs, [], nom)
    await page.screenshot({ path: fileURLToPath(new URL(nom + '.jpg', dossier)), quality: 90, animations: 'disabled' })
  }

  await clic('[data-id="jetLancer@cascade*"]')
  for (let i = 0; i < 20 && !await page.locator('.interlude').count(); i++) {
    await clic('.vue [data-zone="fenetre.gestes"] .plaque.armee,.vue [data-zone="fenetre.corps"] .plaque.armee')
  }
  assert.equal((await colonie()).colonie, true)
  assert.equal((await colonie()).faits.some((f) => f.libelle === 'Bois'), false)
  await clic('[data-id="repit/achats/port/importer-du-bois"]')
  await page.locator('button', { hasText: 'Acheter à 10' }).click()
  await clic('[data-id="jetValider@cascade"]')
  assert.ok((await colonie()).faits.some((f) => f.libelle === 'Bois' && f.valeur === '10 Enc.'))
  await clic('[data-service="domaines"]')
  assert.match(await services.innerText(), /Bois/)
  await capturer('colonie')
  await clic('[data-id="fenetreValider@interlude"]')
  await clic('[data-service="activites"]')
  const choisir = (texte) => services.locator('button:visible:not(:disabled)').filter({ hasText: texte }).first().click()
  await choisir('Fonder une Entreprise')
  await choisir('Service de coursiers')
  await services.locator('form[data-id^="apport/"] input').fill('240')
  await clic('form[data-id^="apport/"] button')
  await clic('.services [data-id="creancier/0"]')
  await capturer('financement')
  await clic('.services [data-id="pratiquer"]')
  // Le véhicule du service puis son territoire : à chaque décision, la première offre.
  for (let i = 0; i < 6 && !await page.locator('.interlude').count(); i++) {
    const armee = page.locator('.vue [data-zone="fenetre.gestes"] .plaque.armee')
    await (await armee.count() ? armee : page.locator('.vue [data-id^="jetRegler@cascade#choix/"]')).first().click()
  }
  const entreprise = (await colonie()).etablissements.find((e) => e.entreprise)
  assert.equal(entreprise.sorte, 'Service de coursiers')
  assert.ok(entreprise.faits.some((f) => f.libelle === 'Dette' && f.valeur === '9 CO'))
  await clic('[data-service="domaines"]')
  const fiche = services.locator('[data-id="etablissement/' + entreprise.id + '"]')
  assert.match(await fiche.innerText(), /Livraisons à pied/)
  const creancier = entreprise.faits.find((f) => f.libelle === 'Créancier').valeur
  await fiche.locator('.etiquette').filter({ hasText: creancier }).waitFor({ state: 'visible' })
  await fiche.scrollIntoViewIfNeeded()
  await capturer('entreprise')
  await page.setViewportSize({ width: 390, height: 820 })
  await fiche.scrollIntoViewIfNeeded()
  await capturer('entreprise-mobile')
  console.log('Colonie de Lustrie — import de 10 Bois et fondation à crédit du Service de coursiers vérifiés')
} finally {
  await navigateur.close()
}
