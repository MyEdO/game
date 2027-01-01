import { randomUUID } from 'node:crypto'
import { existsSync, linkSync, mkdirSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'

async function filmer(film, combat, rapproche) {
  if (!film.endsWith('.webm')) throw new Error('Le film doit porter l’extension .webm.')
  if (existsSync(film)) throw new Error(`Ce fichier existe déjà : ${film}`)
  const { construireUnePage } = await import('../web/construire-une-page.mjs')
  const { pageServie, polices } = await import('./navigateur.mjs')
  const { chromium } = await import('playwright')
  const sortie = fileURLToPath(new URL('../../dist/film-de-bataille', import.meta.url))
  await construireUnePage({
    racine: dirname(fileURLToPath(import.meta.url)), sortie, facade: '../../projets/malepierre/partie.ts',
    entree: 'film-de-bataille.ts', titre: 'Malepierre', theme: 'campagne',
  })
  mkdirSync(dirname(film), { recursive: true })
  const prise = join(dirname(film), `.${randomUUID()}.webm`)
  const navigateur = await chromium.launch()
  try {
    const erreurs = []
    const page = await pageServie(navigateur, { sortie, origine: 'http://malepierre.recette', erreurs }, [1280, 720], {}, 'body')
    await page.waitForFunction(() => window.preparer)
    const bilan = await page.evaluate((args) => window.preparer(...args), combat)
    await polices(page)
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
        await page.waitForSelector('.combat-ecran > :is(.ecran-plein, .gs-recit) [data-jeu]', { timeout: 900_000 })
        await page.waitForTimeout(1000)
      }
      await Promise.race([lecture(), echec])
    } finally {
      await page.screencast.stop()
    }
    if (erreurs.length) throw new Error(erreurs.join('\n'))
    linkSync(prise, film)
    return bilan
  } finally {
    await navigateur.close()
    rmSync(prise, { force: true })
  }
}

const { values, positionals } = parseArgs({
  allowPositionals: true,
  options: {
    liste: { type: 'boolean' }, graine: { type: 'string' }, rang: { type: 'string' },
    essais: { type: 'string' }, film: { type: 'string' }, rapproche: { type: 'boolean' },
  },
})
if (values.liste && !positionals.length && Object.keys(values).length === 1) {
  const { catalogueDesBandes } = await import('./bataille-de-malepierre.ts')
  for (const [bande, recrues] of Object.entries(catalogueDesBandes())) console.log(`${bande}:${recrues.join(',')}`)
} else if (!values.liste && positionals.length === 2 && (values.film === undefined ? !values.rapproche : values.essais === undefined)) {
  const [groupe, ennemis] = positionals
  const rang = values.rang === undefined ? undefined : Number(values.rang)
  if (rang !== undefined && (!Number.isSafeInteger(rang) || rang < 1)) throw new Error('Le rang doit être un entier positif.')
  const graine = Number(values.graine ?? 1)
  if (values.graine?.trim() === '' || !Number.isSafeInteger(graine)) throw new Error('La graine doit être un entier.')
  const essais = Number(values.essais ?? 1)
  if (!Number.isSafeInteger(essais) || essais < 1) throw new Error('Le nombre d’essais doit être un entier positif.')
  if (!Number.isSafeInteger(graine + (essais - 1))) throw new Error('La dernière graine dépasse la plage des entiers sûrs.')
  if (values.film !== undefined) {
    const bilan = await filmer(values.film, [groupe, ennemis, graine, rang], values.rapproche)
    console.log(JSON.stringify({ graine, groupe, ennemis, rang, ...bilan, film: values.film, rapproche: !!values.rapproche }))
  } else {
    const { bilanDeBataille, simulerBataille } = await import('./bataille-de-malepierre.ts')
    for (let i = 0; i < essais; i++) {
      const bilan = bilanDeBataille(simulerBataille(groupe, ennemis, graine + i, rang))
      console.log(JSON.stringify({ graine: graine + i, groupe, ennemis, rang, ...bilan }))
    }
  }
} else {
  throw new Error('Usage : npm run malepierre:bataille -- --liste | <groupe> <ennemis> [--rang N] [--graine 1] [--essais N | --film chemin.webm [--rapproche]]')
}
