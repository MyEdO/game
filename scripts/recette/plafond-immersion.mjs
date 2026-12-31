// LE PLAFOND D'UNE IMAGE : la visite d'Ubersreik ouverte aux lieux les plus chargés de la ville, chaque ordre de dessin que reçoit
// la carte graphique compté, et refusé au-delà de `PLAFOND`. MyEdO/game#7374
// Usage : npm run immersion:plafond, sur `dist/immersion/`, que construisent `hotes/pions/immersion/construire.mjs` puis
// `scripts/web/releves-du-bati.mjs dist/immersion projets/ubersreik`.
import { fileURLToPath } from 'node:url'
import { servir } from '../../hotes/godot/servir.mjs'
import { lancerLeNavigateurEpingle, pageServie } from './navigateur.mjs'

/** Ce qu'une image dessine au plus, ombres gardées et reflet du fleuve compris ; et l'image qui refait ses ombres. */
const PLAFOND = Object.freeze({ image: { appels: 2400, triangles: 7_400_000 }, ombres: { appels: 2750, triangles: 12_400_000 } })
/** Les lieux jugés, au repère du relevé (m), et ce que l'œil y regarde (degrés). */
const LIEUX = {
  Marktplatz: { x: 930, z: 854, lacet: 42, tangage: 6 },
  'rue des marchands': { x: 1064, z: 862.8, lacet: 0, tangage: 11 },
  quais: { x: 885, z: 577, lacet: -120, tangage: 2 },
}
/** Ce que la ville met au plus (ms) à s'ouvrir sans carte graphique. */
const OUVERTURE_MS = 300_000
/** Le temps (ms) laissé aux quartiers, aux meubles et aux habitants d'un lieu pour paraître, et les images où les murs répondent. */
const ARRIVEE_MS = 15_000, IMAGES = 14

/** Compte dans la page ce que chaque dessin demande ; `muet`, il ne se fait pas : sans carte graphique, une image prend des secondes. */
function compterLesDessins() {
  const p = WebGL2RenderingContext.prototype, compte = { muet: true, appels: 0, triangles: 0 }
  const noter = (gl, mode, sommets) => { compte.appels++; if (mode === gl.TRIANGLES) compte.triangles += sommets / 3 }
  const suivre = (cible, nom, sommets) => {
    const vrai = cible[nom]
    cible[nom] = function (...a) { noter(WebGL2RenderingContext, a[0], sommets(a)); if (!compte.muet) vrai.apply(this, a) }
  }
  suivre(p, 'drawElements', ([, n]) => n)
  suivre(p, 'drawArrays', ([, , n]) => n)
  suivre(p, 'drawElementsInstanced', ([, n, , , fois]) => n * fois)
  suivre(p, 'drawArraysInstanced', ([, , n, fois]) => n * fois)
  const { getExtension, getQueryParameter } = p
  const suivies = new WeakSet()
  p.getExtension = function (nom) {
    const extension = getExtension.call(this, nom)
    if (nom === 'WEBGL_multi_draw' && extension && !suivies.has(extension)) {
      suivies.add(extension)
      suivre(extension, 'multiDrawElementsWEBGL', ([, nombres, , , , , n]) => nombres.subarray(0, n).reduce((s, x) => s + x, 0))
    }
    return extension
  }
  p.getQueryParameter = function (question, quoi) { return compte.muet && quoi === this.QUERY_RESULT ? 1 : getQueryParameter.call(this, question, quoi) }
  Object.assign(globalThis, { compte })
}

/** Mène l'œil au `lieu`, et compte l'image où les murs ont tous répondu, puis la même qui refait ses ombres. */
async function mesurer({ lieu, arriveeMs, images }) {
  const { compte, immersion: { scene, rendu, poserAdresse } } = globalThis
  const image = async (avant) => {
    await new Promise(requestAnimationFrame)
    Object.assign(compte, { appels: 0, triangles: 0 })
    avant?.()
    await new Promise(requestAnimationFrame)
    return { appels: compte.appels, triangles: Math.round(compte.triangles) }
  }
  compte.muet = true
  poserAdresse(lieu)
  await new Promise((fait) => { setTimeout(fait, arriveeMs) })
  compte.muet = false
  for (let i = 0; i < images; i++) await image()
  return {
    image: await image(),
    ombres: await image(() => {
      rendu.shadowMap.needsUpdate = true
      scene.traverse((o) => { if (o.isLight && o.shadow) o.shadow.needsUpdate = true })
    }),
  }
}

if (import.meta.main) {
  const { url, fermer } = await servir({ web: fileURLToPath(new URL('../../dist/immersion', import.meta.url)) })
  const navigateur = await lancerLeNavigateurEpingle({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] }), erreurs = []
  try {
    const page = await pageServie(navigateur, {
      origine: url, erreurs, chemin: '?scenario=rue-du-48',
      avant(contexte) { contexte.setDefaultTimeout(OUVERTURE_MS); return contexte.addInitScript(compterLesDessins) },
    }, [960, 540], {}, 'body[data-pret] canvas')
    for (const [nom, lieu] of Object.entries(LIEUX)) {
      const mesures = await page.evaluate(mesurer, { lieu, arriveeMs: ARRIVEE_MS, images: IMAGES })
      for (const [quoi, plafond] of Object.entries(PLAFOND)) for (const [de, auPlus] of Object.entries(plafond)) {
        const mesure = mesures[quoi][de]
        console.log(`${mesure <= auPlus ? '✓' : '✗'} ${nom}, ${quoi} : ${mesure} ${de}, ${auPlus} au plus`)
        if (mesure > auPlus) erreurs.push(`${nom}, ${quoi} : ${mesure} ${de}`)
      }
    }
  } finally {
    await navigateur.close()
    fermer()
  }
  if (erreurs.length) { console.error(erreurs.join('\n')); process.exitCode = 1 }
}
