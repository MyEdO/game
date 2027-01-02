import { dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { cadence, enregistrerSansEcraser, filmerACadenceFixe, optionsDeCapture, verifierLaDestination } from './film-a-cadence-fixe.mjs'

const finDuCombat = '.combat-ecran > :is(.ecran-plein, .gs-recit) [data-jeu]'

async function filmer(film, combat, rapproche, cadenceFixe) {
  verifierLaDestination(film)
  const { construireUnePage } = await import('../web/construire-une-page.mjs')
  const { pageServie, polices } = await import('./navigateur.mjs')
  const { chromium } = await import('playwright')
  const sortie = fileURLToPath(new URL('../../dist/film-de-bataille', import.meta.url))
  await construireUnePage({
    racine: dirname(fileURLToPath(import.meta.url)), sortie, facade: '../../projets/malepierre/partie.ts',
    entree: 'film-de-bataille.ts', titre: 'Malepierre', theme: 'campagne',
  })
  const navigateur = await chromium.launch(cadenceFixe ? optionsDeCapture : {})
  try {
    const erreurs = []
    const page = await pageServie(navigateur, { sortie, origine: 'http://malepierre.recette', erreurs }, [1280, 720], {}, 'body')
    await page.waitForFunction(() => window.preparer, undefined, { polling: 30 })
    const bilan = await page.evaluate((args) => window.preparer(...args), combat)
    await polices(page)
    if (cadenceFixe) {
      if (erreurs.length) throw new Error(erreurs.join('\n'))
      const demarrer = () => page.evaluate((zoom) => {
        window.rejouer()
        if (!zoom) return
        const champ = document.querySelector('.champ-de-bataille')
        const { x, y, width, height } = champ.getBoundingClientRect()
        for (let i = 0; i < 2; i++) {
          champ.dispatchEvent(new WheelEvent('wheel', {
            clientX: x + width / 2, clientY: y + height / 2, deltaY: -100, bubbles: true, cancelable: true,
          }))
        }
      }, rapproche)
      const changements = []
      let numero = 0
      let precedent = ''
      await filmerACadenceFixe(page, film, demarrer, async () => {
        numero++
        const [fin, etat] = await page.evaluate((selecteurFin) => {
          const classes = ['en-marche', 'en-bond', 'frappe', 'cible', 'tire', 'esquive', 'couche']
          const pions = document.querySelectorAll(`.pion:is(.${classes.join(',.')})`)
          return [
            !!document.querySelector(selecteurFin)?.getClientRects().length,
            [...pions].map((pion) => [pion.dataset.id, [...pion.classList].filter((c) => classes.includes(c)).join('.')]),
          ]
        }, finDuCombat)
        const signature = JSON.stringify(etat)
        if (signature !== precedent) {
          changements.push([numero, etat])
          precedent = signature
        }
        return fin
      })
      bilan.chronologie = { imagesParSeconde: cadence, images: numero + cadence, changements }
    } else {
      await enregistrerSansEcraser(film, async (prise) => {
        await page.screencast.start({ path: prise, size: page.viewportSize() })
        try {
          const echec = page.waitForEvent('pageerror', { timeout: 0 }).then((erreur) => { throw erreur })
          const lecture = async () => {
            await page.evaluate(() => window.rejouer())
            if (rapproche) {
              await page.locator('.champ-de-bataille').hover()
              await page.mouse.wheel(0, -100)
              await page.mouse.wheel(0, -100)
              await page.mouse.move(1, 1)
            }
            await page.waitForSelector(finDuCombat, { timeout: 900_000 })
            await page.waitForTimeout(1000)
          }
          await Promise.race([lecture(), echec])
        } finally {
          await page.screencast.stop()
        }
        if (erreurs.length) throw new Error(erreurs.join('\n'))
      })
    }
    return bilan
  } finally {
    await navigateur.close()
  }
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    liste: { type: 'boolean' }, graine: { type: 'string' }, rang: { type: 'string' },
    essais: { type: 'string' }, film: { type: 'string' }, rapproche: { type: 'boolean' }, 'cadence-fixe': { type: 'boolean' },
  },
})
if (values.liste && !positionals.length && Object.keys(values).length === 1) {
  const { catalogueDesBandes, catalogueDesMenaces } = await import('./bataille-de-malepierre.ts')
  for (const [id, recrues] of Object.entries({ ...catalogueDesBandes(), ...catalogueDesMenaces() })) console.log(`${id}:${recrues.join(',')}`)
} else if (!values.liste && positionals.length === 2 && (values.film === undefined ? !values.rapproche && !values['cadence-fixe'] : values.essais === undefined)) {
  const [groupe, ennemis] = positionals
  const rang = values.rang === undefined ? undefined : Number(values.rang)
  if (rang !== undefined && (!Number.isSafeInteger(rang) || rang < 1)) throw new Error('Le rang doit être un entier positif.')
  const graine = Number(values.graine ?? 1)
  if (values.graine?.trim() === '' || !Number.isSafeInteger(graine)) throw new Error('La graine doit être un entier.')
  const essais = Number(values.essais ?? 1)
  if (!Number.isSafeInteger(essais) || essais < 1) throw new Error('Le nombre d’essais doit être un entier positif.')
  if (!Number.isSafeInteger(graine + (essais - 1))) throw new Error('La dernière graine dépasse la plage des entiers sûrs.')
  if (values.film !== undefined) {
    const bilan = await filmer(values.film, [groupe, ennemis, graine, rang], values.rapproche, values['cadence-fixe'])
    console.log(JSON.stringify({ graine, groupe, ennemis, rang, ...bilan, film: values.film, rapproche: !!values.rapproche }))
  } else {
    const { bilanDeBataille, simulerBataille } = await import('./bataille-de-malepierre.ts')
    for (let i = 0; i < essais; i++) {
      const bilan = bilanDeBataille(simulerBataille(groupe, ennemis, graine + i, rang))
      console.log(JSON.stringify({ graine: graine + i, groupe, ennemis, rang, ...bilan }))
    }
  }
} else {
  throw new Error('Usage : npm run malepierre:bataille -- --liste | <groupe> <ennemis> [--rang N] [--graine 1] [--essais N | --film chemin.webm [--rapproche] [--cadence-fixe]]')
}
