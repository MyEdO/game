// Coupure au chargement sur chaque vraie page, puis reprise par le bouton de l'hôte. MyEdO/game#5236
import assert from 'node:assert/strict'
import { lancerLeNavigateurEpingle } from './navigateur.mjs'

const navigateur = await lancerLeNavigateurEpingle({ args: ['--allow-file-access-from-files'] })
try {
  for (const projet of ['atelier-pnj', 'chroniques', 'ubersreik', 'malepierre', 'roguelite', 'roguelite/grisefosse']) {
    const page = await navigateur.newPage({ viewport: { width: 320, height: 568 } })
    await page.route('**/jeu.js', (route) => route.abort(), { times: 1 })
    await page.goto(new URL(`../../dist/${projet}/recette.html`, import.meta.url).href)
    const reprise = page.getByRole('button', { name: 'Réessayer' })
    await reprise.waitFor()
    assert.ok(await reprise.evaluate((el) => document.activeElement === el && el.getBoundingClientRect().right <= innerWidth))
    await reprise.click()
    await page.waitForFunction(() => !document.querySelector('.echec-du-demarrage') && !document.body.innerText.includes('Le noyau de règles se charge'))
    assert.equal(await page.locator('.echec-du-demarrage').count(), 0)
    await page.close()
  }
} finally {
  await navigateur.close()
}
