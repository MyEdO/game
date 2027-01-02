import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'
import { construireUnePage } from '../web/construire-une-page.mjs'
import {
  FACTION, JOUEUR, LANCER, SCENE, ORDRES, SUITE, CARTE, SEMAINE, LUE, FERMER,
  tirerSous, reglerLaCadence, entrer, fonderLaBande,
} from './gestes-malepierre.mjs'
import { pageServie } from './navigateur.mjs'
import { sondeIA } from './sonde-ia.mjs'

const sortie = fileURLToPath(new URL('../../dist/mesure-ia-malepierre', import.meta.url))
const racine = fileURLToPath(new URL('../../projets/malepierre', import.meta.url))

/** Une seule horloge, celle du document. La semaine d'un combat est celle du dernier clic de passage à son envoi. */
function observer(joueur) {
  const semaines = [], combats = [], erreurs = []
  window.mesuresIA = { semaines, combats, erreurs }
  let semaine, clic, occupe = false
  document.addEventListener('click', ({ target }) => {
    clic = performance.now()
    if (target.closest('[data-semaine-passer]')) {
      semaine = { debut: clic, fin: null, attenteMs: 0 }
      semaines.push(semaine)
    }
    if (target.closest('[data-bilan-lu]')) semaine = null
  }, true)
  new MutationObserver((changements) => {
    for (const { target } of changements) {
      if (!semaine || !target.matches(joueur)) continue
      const calcul = target.getAttribute('aria-busy') === 'true'
      if (occupe && !calcul) {
        semaine.fin = performance.now()
        semaine.attenteMs += semaine.fin - clic
        clic = semaine.fin
      }
      occupe = calcul
    }
  }).observe(document, { subtree: true, attributes: true, attributeFilter: ['aria-busy'] })

  const poster = Worker.prototype.postMessage, fils = new WeakMap()
  let numero = 0
  Worker.prototype.postMessage = function (...args) {
    if (args[0]?.enFond?.bataille) {
      if (!fils.has(this)) {
        const fil = ++numero, enCours = []
        fils.set(this, { fil, enCours })
        this.addEventListener('message', ({ data }) => {
          if (!data?.enFond || !('rapport' in data.enFond)) return
          const combat = enCours.shift()
          if (!combat || !data.enFond.mesure) {
            erreurs.push(`Fil ${fil} : rapport sans ${combat ? 'mesure IA' : 'envoi'}`)
            return
          }
          combat.fin = performance.now()
          combat.mesure = data.enFond.mesure
        }, true)
      }
      const { fil, enCours } = fils.get(this)
      const combat = { debut: performance.now(), fil, semaine: semaines.length }
      enCours.push(combat)
      combats.push(combat)
    }
    return poster.apply(this, args)
  }
}

async function installerLaBande(page) {
  const clic = (s) => page.locator(s).first().click({ timeout: 10_000 })
  await reglerLaCadence(clic, 'auto')
  await entrer(page, clic, 'jouer')
  await fonderLaBande(clic, FACTION, true)
  await clic(`${JOUEUR} [data-id^="recruter/chef-pret/"]:enabled`)
  for (const id of ['rat-geant', 'sorcier-eshin', 'rat-ogre', 'coureur-nocturne']) {
    await clic(`${JOUEUR} .gs-compagnon[data-regarde^="recrue/${id}/"]`)
    await clic(`${JOUEUR} [data-id^="engager/"]:not([aria-disabled="true"])`)
  }
  await clic(`${LANCER}:not([aria-disabled="true"])`)
  await page.locator(ORDRES).first().waitFor()
}

async function passerLaSemaine(page, numero) {
  const rester = page.locator(`${SCENE} [data-interlude]:visible`).first()
  if (!await rester.count()) await page.locator(ORDRES).first().click()
  await rester.click()
  await page.locator(SEMAINE).first().waitFor()
  const combat = `${JOUEUR} .combat:visible`
  const gestes = [SEMAINE, SUITE, CARTE, LUE, FERMER, ORDRES, combat]
  let bilanLu = false
  for (let i = 0; i < 20; i++) {
    await page.locator(gestes.join(', ')).first().waitFor()
    const rang = (await Promise.all(gestes.map((s) => page.locator(s).count()))).findIndex(Boolean)
    const geste = gestes[rang]
    if (!geste) continue
    assert.notEqual(geste, combat, `Semaine ${numero} : combat du joueur inattendu`)
    if (geste === ORDRES) {
      assert.ok(bilanLu, `Semaine ${numero} : retour au camp sans bilan`)
      return
    }
    assert.equal(geste === SEMAINE, i === 0, `Semaine ${numero} : passage inattendu`)
    const bouton = await page.locator(geste).first().elementHandle()
    if (await bouton.evaluate((b) => b.hasAttribute('data-bilan-lu'))) bilanLu = true
    await bouton.click({ timeout: 4_000 })
    await page.waitForFunction(([b, joueur]) => !b.isConnected && document.querySelector(joueur)?.getAttribute('aria-busy') !== 'true', [bouton, JOUEUR])
    assert.deepEqual(await page.locator(`${JOUEUR} .refus`).allTextContents(), [], `Semaine ${numero} : geste refusé (${geste})`)
  }
  throw new Error(`Semaine ${numero} : camp introuvable après 20 gestes`)
}

export async function mesurerSemaines({ semaines, graine }) {
  assert.ok([1, 2, 3].includes(semaines), 'Il faut mesurer une à trois semaines')
  await construireUnePage({ racine, sortie, facade: 'partie.ts', entree: 'page.ts', titre: 'Malepierre', theme: 'campagne', greffons: [sondeIA()] })
  const navigateur = await chromium.launch()
  try {
    const erreurs = []
    const avant = async (contexte) => {
      await tirerSous(contexte, graine)
      await contexte.addInitScript(observer, JOUEUR)
    }
    const page = await pageServie(navigateur, { sortie, origine: 'http://malepierre.recette', erreurs, avant }, [1440, 810], {}, '.gs-au-menu')
    page.on('framenavigated', (f) => { if (f === page.mainFrame()) erreurs.push(`Navigation inattendue : ${f.url()}`) })
    page.setDefaultTimeout(75_000)
    await installerLaBande(page)
    for (let n = 1; n <= semaines; n++) await passerLaSemaine(page, n)
    // Les prévisions envoyées après le dernier retour au camp sortent de la mesure.
    const nombre = await page.evaluate(() => window.mesuresIA.combats.length)
    assert.ok(nombre, 'Aucun combat envoyé à un fil de fond. Impossible de mesurer les batailles de ce départ.')
    await page.waitForFunction((n) => window.mesuresIA.erreurs.length || window.mesuresIA.combats.slice(0, n).every((c) => c.mesure), nombre)
    const mesures = await page.evaluate((n) => {
      const { semaines, combats, erreurs } = window.mesuresIA
      return { semaines, erreurs, combats: combats.slice(0, n).map(({ mesure, ...c }) => ({
        ...mesure, ...c, horsPassage: c.semaine === 0 || c.debut > semaines[c.semaine - 1].fin,
      })) }
    }, nombre)
    assert.deepEqual([...erreurs, ...mesures.erreurs], [])
    assert.equal(mesures.semaines.length, semaines, 'Nombre de passages de semaine inattendu')
    assert.ok(mesures.semaines.every((s) => s.fin > s.debut && s.attenteMs > 0), 'Résolution de semaine non observée')
    return { graine, semaines: mesures.semaines, combats: mesures.combats }
  } finally {
    await navigateur.close()
  }
}
