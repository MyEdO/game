// Exécuter npm run malepierre:construire puis npm run malepierre:recette. MyEdO/game#5742, MyEdO/game#5215
// Une campagne jouée à la souris sur la page construite, sans serveur : le choix de la faction, le chef et ses recrues,
// l'entrée dans la cité, la reprise, une bataille et le tour suivant ; puis le monde observé, un tour.
import assert from 'node:assert/strict'
import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { lancerSousLesPolices, pageServie } from './navigateur.mjs'

const racine = dirname(fileURLToPath(new URL('../../dist/malepierre/index.html', import.meta.url)))
const origine = 'http://malepierre.recette'
/** La faction jouée, et le quartier gardé voisin de son départ. */
const FACTION = 'clan-eshin'
const QUARTIER = 'La Fosse'

const JOUEUR = '.joueur-de-campagne'
const LANCER = `${JOUEUR} [data-geste="commencer"]`
const TOUR = `${JOUEUR} [data-tour]:enabled:visible`
/** Le geste mis en avant de la fenêtre qui tient la main au combat, sa fin, et les cartes d'un choix qu'elle laisse à trancher. */
const GESTE_ARME = '.main [data-zone="fenetre.gestes"] .plaque.armee[data-jeu], .main .ecran-plein :is(#fin, [data-piece="issue"]) [data-jeu]'
const CARTE_A_CHOISIR = '.main #jet [data-place^="fenetre/carte-"] [data-jeu]'
/** Le rond qui saute à la fin de ce qui se déroule, redessiné à chaque pas du combat. */
const PASSER = `${JOUEUR} .combat :is(.chrome-du-combat, .attente-du-tour) #fin [data-jeu]`
/** Les gestes qui mènent une fenêtre du groupe hors combat. */
const SUITE = [`${JOUEUR} .vue :is([data-zone], [data-place]) .plaque.armee[data-jeu]:enabled:visible`,
  ...['jetValider', 'jetLancer', 'fenetreValider'].map((v) => `${JOUEUR} .vue [data-jeu*="${v}"]:enabled:visible`)].join(', ')

const navigateur = await lancerSousLesPolices()

/** La commande `commande` tient dans la largeur de chaque vue, et la page n'y déborde pas. */
async function largeurDeLaVue(page, commande) {
  for (const [width, height] of [[320, 568], [390, 820], [568, 320], [1280, 720]]) {
    await page.setViewportSize({ width, height })
    await page.evaluate(() => document.fonts.ready)
    const cadre = await page.locator(commande).first().boundingBox()
    assert.ok(cadre && cadre.x >= 0 && cadre.x + cadre.width <= width, `${commande} hors écran à ${width}`)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width, `débordement horizontal de la page à ${width}`)
  }
}

/** La page neuve, son écran titre posé, que `jouer` mène ; aucune erreur de page. */
async function partie(jouer) {
  const erreurs = []
  const page = await pageServie(navigateur, { sortie: racine, origine, erreurs }, [1280, 720], {}, '[data-piece="entrees"]')
  try {
    page.setDefaultTimeout(60_000)
    const clic = async (selecteur) => {
      await page.locator(selecteur).first().click()
      assert.equal(await page.locator(`${JOUEUR} .refus`).count(), 0, `un geste a été refusé : ${selecteur}`)
    }
    await jouer(page, clic)
    assert.deepEqual(erreurs, [])
  } finally {
    await page.context().close()
  }
}

/** Mène les fenêtres du groupe, et la bataille ouverte, jusqu'à ce que « Tour suivant » se presse ; rend les batailles jouées. */
async function menerAuTourSuivant(page, clic) {
  const combat = page.locator(`${JOUEUR} .combat`)
  let batailles = 0
  for (let n = 0; n < 300; n++) {
    await page.locator(`${TOUR}, ${SUITE}, ${JOUEUR} .combat:visible`).first().waitFor()
    if (await combat.isVisible()) {
      batailles++
      for (let k = 0; k < 200 && await combat.isVisible(); k++) {
        if (await page.evaluate((s) => { const b = document.querySelector(s); b?.click(); return b !== null }, PASSER)) continue
        const main = await page.locator(GESTE_ARME).count() ? GESTE_ARME : CARTE_A_CHOISIR
        if (await combat.isVisible()) await clic(main)
      }
      assert.equal(await combat.isVisible(), false, 'la bataille reste ouverte')
    } else if (await page.locator(TOUR).count()) return batailles
    else await clic(SUITE)
  }
  throw new Error('le tour ne se clôt pas')
}

async function campagne(page, clic) {
  await clic('[data-piece="outils"] [data-id="reglages"]')
  await clic('.vue [data-id="preference/combat-cadence/auto"]')
  await clic('.vue [data-piece="fermer"]')
  await clic('[data-piece="entrees"] [data-id="jouer"]')
  assert.equal(await page.locator(`${JOUEUR} [data-id^="choisir/"]`).count(), 8, 'les huit factions')
  await largeurDeLaVue(page, `${JOUEUR} [data-id="choisir/${FACTION}"]`)
  await clic(`${JOUEUR} [data-id="choisir/bande-de-mordheim"]`)
  await clic('[data-factions]')
  await clic(`${JOUEUR} [data-id="choisir/${FACTION}"]`)
  assert.equal(await page.locator(LANCER).isDisabled(), true, 'sans bande, la cité reste fermée')
  await largeurDeLaVue(page, `${JOUEUR} [data-id^="recruter/chef-pret/"]`)
  await clic(`${JOUEUR} [data-id^="recruter/chef-pret/"]:enabled`)
  for (let n = 0; n < 3; n++) await clic(`${JOUEUR} [data-id^="engager/"]:enabled`)
  assert.equal(await page.locator(LANCER).isDisabled(), true, 'quatre membres ne partent pas')
  await page.reload()
  await clic('[data-piece="entrees"] [data-id="continuer"]')
  assert.equal(await page.locator(`${JOUEUR} .vue [data-entite][data-id^="heros/"]`).count(), 4, 'la fondation reprise')
  await clic(`${JOUEUR} [data-id^="engager/"]:enabled`)
  await largeurDeLaVue(page, LANCER)
  await clic(`${LANCER}:enabled`)
  await page.reload()
  await clic('[data-piece="entrees"] [data-id="continuer"]')
  await page.locator(`${JOUEUR} .lieu-ouvert [data-id^="trajet/"]`).filter({ hasText: QUARTIER }).locator('button:enabled').first().click()
  await clic(TOUR)
  assert.ok(await menerAuTourSuivant(page, clic) > 0, `aucune bataille à ${QUARTIER}`)
}

async function observation(page, clic) {
  await clic('[data-piece="entrees"] [data-id="observer"]')
  const tour = page.locator('.monde .cartouche .etiquette')
  await tour.filter({ hasText: 'Tour 1' }).waitFor()
  await clic('.monde [data-tour]:enabled')
  await tour.filter({ hasText: 'Tour 2' }).waitFor()
}

try {
  await partie(campagne)
  console.log('Faction choisie, bande fondée et reprise, cité ouverte, bataille rendue au monde et tour clos vérifiés.')
  await partie(observation)
  console.log('Monde observé, un tour joué.')
} finally {
  await navigateur.close()
}
