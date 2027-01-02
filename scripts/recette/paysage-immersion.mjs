// Planche construite et relevés comme pour immersion:plafond. MyEdO/game#7374
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { chromium } from 'playwright'
import { servir } from '../../hotes/godot/servir.mjs'
import { quantile } from '../ops/cachePromptAnalyses.mjs'
import { lancerLeNavigateurEpingle, pageServie } from './navigateur.mjs'

const USAGE = 'node scripts/recette/paysage-immersion.mjs <dossier des captures> [--web dist/immersion] [--format 1440x900] [--chrome] [--sans-occultation]'
const SCENARIO = 'rue-du-48'
const OUVERTURE_MS = 300_000, STABILISATION_MS = 3000, GESTE_MS = 30_000

/** Sondes de la planche, installées avant le premier script de la page. */
function observer(sansOccultation) {
  performance.setResourceTimingBufferSize(12_000)
  document.addEventListener('DOMContentLoaded', () => {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'icon', href: 'data:,' }))
  })
  const gl = WebGL2RenderingContext.prototype
  if (sansOccultation) {
    const { beginQuery, getQueryParameter } = gl, occultations = new WeakSet()
    gl.beginQuery = function (cible, question) {
      if (cible === this.ANY_SAMPLES_PASSED_CONSERVATIVE) occultations.add(question)
      return beginQuery.call(this, cible, question)
    }
    gl.getQueryParameter = function (question, champ) {
      return champ === this.QUERY_RESULT && occultations.has(question) ? true : getQueryParameter.call(this, question, champ)
    }
  }

  const tampons = {}, taches = [], tailles = [], gestes = {}
  function compter(operation, octets) {
    const cumul = tampons[operation] ??= { appels: 0, octets: 0 }
    cumul.appels++
    cumul.octets += octets
  }
  function taille(source, debut = 0, longueur = 0) {
    const pas = source.BYTES_PER_ELEMENT ?? 1
    return longueur ? longueur * pas : source.byteLength - debut * pas
  }
  const { bufferData, bufferSubData, copyBufferSubData } = gl
  gl.bufferData = function (...args) {
    const [, source, , debut, longueur] = args
    if (typeof source === 'number') compter('allocation', source)
    else if (source) compter('allocationAvecCopie', taille(source, debut, longueur))
    return bufferData.apply(this, args)
  }
  gl.bufferSubData = function (...args) {
    compter('copie', taille(args[2], args[3], args[4]))
    return bufferSubData.apply(this, args)
  }
  gl.copyBufferSubData = function (...args) {
    compter('entreTampons', args[4])
    return copyBufferSubData.apply(this, args)
  }
  new PerformanceObserver((liste) => {
    for (const { startTime, duration } of liste.getEntries()) if (duration > 200) taches.push({ debutMs: startTime, dureeMs: duration })
  }).observe({ type: 'longtask', buffered: true })

  let geste
  const pose = () => {
    const { position, rotation } = globalThis.immersion.camera
    return [position.x, position.y, position.z, rotation.y]
  }
  addEventListener('keydown', ({ code, repeat }) => {
    if (!repeat && ['ArrowRight', 'ArrowUp'].includes(code)) {
      geste = gestes[code] = { debutMs: performance.now(), depart: pose(), images: [], changees: 0 }
    }
  }, true)
  addEventListener('keyup', ({ code }) => {
    if (geste && gestes[code] === geste) {
      geste.finMs = performance.now()
      geste = undefined
    }
  }, true)

  const mesures = globalThis.mesures = { tampons, taches, tailles, gestes }
  let precedente
  function suivre(t) {
    const ville = globalThis.immersion
    if (ville) {
      const toile = ville.rendu.domElement, derniere = tailles.at(-1)
      if (derniere?.largeur !== toile.width || derniere.hauteur !== toile.height) {
        tailles.push({ debutMs: t, largeur: toile.width, hauteur: toile.height })
      }
      if (geste) {
        const ici = pose()
        if (ici.some((v, i) => v !== (precedente ?? geste.depart)[i])) {
          geste.changees++
          geste.reactionMs ??= performance.now() - geste.debutMs
        }
        precedente = ici
        geste.images.push(t)
      } else precedente = undefined
    }
    requestAnimationFrame(suivre)
  }
  const pret = new MutationObserver(() => {
    if (!document.body?.dataset.pret) return
    pret.disconnect()
    mesures.commandesMs = performance.now()
    requestAnimationFrame(suivre)
    const { rendu } = globalThis.immersion, { render } = rendu
    // La dernière passe d’optique peint la toile. Le deuxième rappel après les commandes est mesuré séparément.
    rendu.render = function (...args) {
      const toile = this.getRenderTarget() === null
      render.apply(this, args)
      if (toile) {
        mesures.premierDessinMs = performance.now()
        this.render = render
      }
    }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      mesures.deuxRafMs = performance.now()
      mesures.tamponsOuverture = structuredClone(tampons)
    }))
  })
  pret.observe(document, { subtree: true, attributes: true, attributeFilter: ['data-pret'] })
}

function cadence({ images, ...geste }) {
  const ms = images.slice(1).map((t, i) => t - images[i])
  return {
    ...geste, images: images.length,
    intervallesMs: { p50: quantile(ms, 0.5), p95: quantile(ms, 0.95), p99: quantile(ms, 0.99), max: quantile(ms, 1) },
  }
}

async function parcourir(page, vues, dossier, rapport) {
  await page.waitForFunction(() => globalThis.mesures.premierDessinMs && globalThis.mesures.deuxRafMs, undefined, { timeout: OUVERTURE_MS })
  Object.assign(rapport, await page.evaluate(() => {
    const { rendu, place } = globalThis.immersion, gl = rendu.getContext()
    const info = gl.getExtension('WEBGL_debug_renderer_info')
    return {
      version: document.querySelector('meta[name=version]')?.content, depart: place(),
      appareil: info && gl.getParameter(info.UNMASKED_RENDERER_WEBGL),
    }
  }))
  const b = 14 * Math.PI / 180
  const fenetre = {
    id: 'fenetre-nord', nom: 'Fenêtre nord de Magnus', a: 0, b, r: 1, rayonMin: 1, rayonMax: 1, inclinaisonMin: 0, adapter: 'champ',
    centre: [877.7, 56.9 - Math.sin(b), 352.82 - Math.cos(b)], pres: 0.065, champ: 60, rapport: 1.6,
  }
  for (const vue of [fenetre, ...vues, null]) {
    const nom = vue?.id ?? 'retour'
    await page.evaluate((v) => {
      globalThis.immersion.survoler(v)
      globalThis.immersion.dessiner()
    }, vue)
    await page.waitForTimeout(STABILISATION_MS)
    const cadre = await page.evaluate(() => {
      const { camera, rendu } = globalThis.immersion
      return { position: camera.position.toArray(), angles: camera.rotation.toArray(), largeur: rendu.domElement.width, hauteur: rendu.domElement.height }
    })
    await page.screenshot({ path: join(dossier, nom + '.png') })
    rapport.captures[nom] = cadre
  }
  for (const touche of ['ArrowRight', 'ArrowUp']) {
    await page.keyboard.down(touche)
    try { await page.waitForTimeout(GESTE_MS) } finally { await page.keyboard.up(touche) }
  }
  const mesures = await page.evaluate(() => {
    const ressources = performance.getEntriesByType('resource')
    return {
      ...globalThis.mesures, arrivee: globalThis.immersion.place(), requetes: ressources.length,
      octetsTransferes: ressources.reduce((n, r) => n + r.transferSize, 0),
    }
  })
  for (const touche of ['ArrowRight', 'ArrowUp']) {
    const geste = mesures.gestes[touche]
    if (!geste?.changees) rapport.erreurs.push(`Caméra immobile pendant ${touche}`)
    if (geste) mesures.gestes[touche] = cadence(geste)
  }
  Object.assign(rapport, mesures)
}

async function mesurer(dossier, { web, format, chrome, 'sans-occultation': sansOccultation }) {
  const [largeur, hauteur] = format.split('x').map(Number)
  const { base } = JSON.parse(readFileSync(join(web, 'vues/villes.json'), 'utf8'))[SCENARIO]
  const vues = JSON.parse(readFileSync(join(web, base, 'panoramas.json'), 'utf8'))
  const erreurs = [], rapport = { largeur, hauteur, sansOccultation, erreurs, captures: {} }
  mkdirSync(dossier, { recursive: true })
  const { url, fermer } = await servir({ web })
  let navigateur
  try {
    const args = ['--enable-gpu']
    navigateur = chrome ? await chromium.launch({ channel: 'chrome', args }) : await lancerLeNavigateurEpingle({ args })
    rapport.navigateur = navigateur.version()
    const page = await pageServie(navigateur, {
      origine: url, chemin: '?scenario=' + SCENARIO, erreurs, echecs: erreurs,
      avant(contexte) {
        contexte.setDefaultTimeout(OUVERTURE_MS)
        return contexte.addInitScript(observer, sansOccultation)
      },
    }, [largeur, hauteur], {}, 'body[data-pret] canvas')
    await parcourir(page, vues, dossier, rapport)
  } catch (e) {
    erreurs.push(e.message)
  } finally {
    await navigateur?.close()
    fermer()
    writeFileSync(join(dossier, 'rapport.json'), JSON.stringify(rapport, null, 2) + '\n')
  }
  if (erreurs.length) throw new Error(erreurs.join('\n'))
}

if (import.meta.main) {
  const { values, positionals } = parseArgs({ allowPositionals: true, options: {
    web: { type: 'string', default: fileURLToPath(new URL('../../dist/immersion', import.meta.url)) },
    format: { type: 'string', default: '1440x900' }, chrome: { type: 'boolean' },
    'sans-occultation': { type: 'boolean', default: false }, help: { type: 'boolean' },
  } })
  if (values.help) console.log(USAGE)
  else {
    if (positionals.length !== 1 || !/^[1-9]\d*x[1-9]\d*$/.test(values.format)) throw new Error(USAGE)
    await mesurer(resolve(positionals[0]), values)
  }
}
