// LA PLANCHE D'UNE SCÈNE ANIMÉE (`hotes/kit/animation/scene.ts`) : ses images aux instants donnés, côte à côte sur un PNG,
// ou la même part de chacune en gros plan. C'est l'œil de qui anime : chaque défaut d'une scène s'y voit avant le film.
// MyEdO/game#7981
// Usage : node scripts/recette/planche-de-scene.mjs <module de la scène> <secondes,…> [--taille 480x270] [--colonnes 4]
//           [--loupe x,y,part] [--sortie planche.png]
//   --loupe : le milieu et la largeur de ce qu'elle grossit, en parts de l'image : 0.5,0.6,0.3
import { existsSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { rolldown } from 'rolldown'

/** Le Chromium d'un conteneur du nuage ; ailleurs, celui de Playwright. L'image se regarde, elle ne se compare pas au pixel. */
const DU_NUAGE = '/opt/pw-browsers/chromium'

const { values: options, positionals: [module, instants] } = parseArgs({
  allowPositionals: true,
  options: { taille: { type: 'string', default: '480x270' }, colonnes: { type: 'string', default: '4' }, loupe: { type: 'string', default: '0.5,0.5,1' }, sortie: { type: 'string', default: 'planche.png' } },
})
if (!module || !instants) throw new Error('Usage : node scripts/recette/planche-de-scene.mjs <module de la scène> <secondes,…>')

const paquet = await rolldown({ input: resolve(module), platform: 'browser', moduleTypes: { '.svg': 'text', '.md': 'text' }, logLevel: 'silent' })
const { output: [{ code }] } = await paquet.generate({ format: 'iife', name: 'module', minify: false })
const navigateur = await chromium.launch(existsSync(DU_NUAGE) ? { executablePath: DU_NUAGE, args: ['--no-sandbox'] } : {})
try {
  const page = await navigateur.newPage()
  await page.addScriptTag({ content: `${code};globalThis.lesScenes = Object.values(module).filter((v) => typeof v?.peindre === 'function')` })
  const url = await page.evaluate(({ instants, taille: [l, h], colonnes, loupe: [cx, cy, part] }) => {
    const [scene] = globalThis.lesScenes, toile = document.createElement('canvas')
    toile.width = colonnes * l
    toile.height = Math.ceil(instants.length / colonnes) * h
    const ctx = toile.getContext('2d')
    instants.forEach((s, i) => {
      ctx.save()
      ctx.translate((i % colonnes) * l, Math.floor(i / colonnes) * h)
      ctx.beginPath(); ctx.rect(0, 0, l, h); ctx.clip()
      ctx.scale(1 / part, 1 / part); ctx.translate(-(cx - part / 2) * l, -(cy - part / 2) * h)
      scene.peindre(ctx, s * 1000, { largeur: l, hauteur: h })
      ctx.restore()
      ctx.fillStyle = '#fff'; ctx.font = '14px sans-serif'
      ctx.fillText(`${s} s`, (i % colonnes) * l + 6, Math.floor(i / colonnes) * h + 17)
    })
    return toile.toDataURL('image/png')
  }, { instants: instants.split(',').map(Number), taille: options.taille.split('x').map(Number), colonnes: Number(options.colonnes), loupe: options.loupe.split(',').map(Number) })
  writeFileSync(options.sortie, Buffer.from(url.split(',')[1], 'base64'))
  console.log(options.sortie)
} finally {
  await navigateur.close()
}
