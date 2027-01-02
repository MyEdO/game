// LES POSES DES OBJETS RANGÉS D'UNE TENUE (#4351), pour l'évaluateur (`evaluer.mjs --preset`) et pour le rendu de
// contrôle (`scripts/personnage-3d/rendu.py --preset`) : la tenue du preset (`tenue.ts`) sur les manifestes voisins des GLB
// donnés, hors dépôt compris, et la transformation de chaque mesh rangé à chaque instant demandé (`posesDeLaTenue`,
// `evaluateur/ranger.ts`).
// La tenue d'un preset se résout aussi en GLB (`tenueDesGlb`, #4338), pour `evaluer.mjs --tenue` et `rendu.py --tenue`.
// En ligne de commande, l'entrée standard porte
// `{ base, manifeste, elements?, preset, tenue?, locales?, facteurs?, silhouettes?, clip?, t? }` (`tenue` : la tenue du
// preset avant les `elements`, `locales` les paires de `--local` ; `facteurs` : ceux du gabarit, les autres aux
// `FACTEURS_NEUTRES` ; `silhouettes` : celles de `--silhouettes`) et la sortie standard
// `{ elements, palettes, sans, silhouettes, palette, glbs }` pour ce seul instant (`posesALInstant`), le repos sans `clip`,
// `silhouettes` étant celles que l'instant pose (`silhouettesSousLePreset`), `palette` la couleur `#rrggbb` de chaque
// emplacement que le preset colore (la `palette` de sa portée), `palettes` celle de la teinte de chaque GLB posé
// (`montageDesElements`), qui la complète pour lui, et `glbs` les GLB posés, dans l'ordre
// d'`elements` ; sans élément, aucun mesh rangé ne se pose :
//   node hotes/godot/asset/posesDesRanges.mjs < demande.json
import { existsSync, readFileSync } from 'node:fs'
import { basename, dirname, join, resolve } from 'node:path'
import { text } from 'node:stream/consumers'
import { tableTotale } from '../../../src/lib/tableTotale.ts'
import { listage } from '../listage.mjs'
import { chargerAssets, chargerEvaluateur } from './charger.mjs'

/** Le manifeste d'élément voisin du GLB `glb` (`<id>.element.json` d'un dossier de production, `<id>.manifeste.json`
 *  d'un import), ou `undefined`. */
export const manifesteVoisin = (glb) => [glb.replace(/\.glb$/, '.element.json'), glb.replace(/\.glb$/, '.manifeste.json')].find(existsSync)

let assetsCharges = null
const assets = () => (assetsCharges ??= chargerAssets([
  "export { baseMontee, monterSurLaBase, porteeDuPreset, tenueDeLaPortee } from '/hotes/godot/asset/tenue.ts';",
  "export { fichiersDuModele } from '/hotes/godot/asset/modeles.ts';",
  "export { osDesRigides, verdictsDuDossier } from '/hotes/godot/asset/release.ts';",
  "export { poseDuGabarit } from '/hotes/godot/asset/gabarit.ts';",
  "export { FACTEURS_NEUTRES } from '/hotes/godot/asset/facteursDuGabarit.ts';",
]))

/** La portée du preset de personnage `preset` (`porteeDuPreset`, `tenue.ts`). */
export const porteeDuPreset = async (preset) => (await assets()).porteeDuPreset(preset)

/** Les GLB locaux de `--local <id>=<glb>` (répétable, la syntaxe de `element/construire.py --local`) : `{ id: chemin }`,
 *  chaque id une fois, chaque GLB nommé `<id>.glb` à côté de son manifeste d'élément (`manifesteVoisin`). Lève sinon. */
export function lireLocales(paires = []) {
  const locales = {}
  for (const paire of paires) {
    const [id, glb, ...reste] = paire.split('=')
    if (!id || !glb || reste.length || Object.hasOwn(locales, id)) throw new Error(`--local « ${paire} » : attendu <id>=<glb>, une fois par id`)
    if (basename(glb, '.glb') !== id || !existsSync(glb) || !manifesteVoisin(glb)) throw new Error(`--local « ${paire} » : attendu ${id}.glb à côté de ${id}.element.json ou ${id}.manifeste.json`)
    locales[id] = resolve(glb)
  }
  return locales
}

/**
 * Les ids des éléments que monte la portée `portee` (`porteeDuPreset`) sur la base de manifeste `manifeste`
 * (`tenueDeLaPortee`, `tenue.ts`), dans l'ordre de ses lignes, parmi les modèles du dossier de ce manifeste (`listage`),
 * chaque élément de `locales` (`lireLocales`) lu à son GLB local. Lève si le listage du dossier a une erreur (un GLB
 * non récupéré : `node hotes/godot/asset/recuperer-modeles.mjs`).
 */
export async function idsDeLaTenue({ manifeste, portee, locales = {} }) {
  const a = await assets()
  const dossier = dirname(resolve(manifeste))
  const { manifestes, osDesRigides, erreurs } = await listage(dossier, assets)
  if (erreurs.length) throw new Error(`tenue : listage de ${dossier} :\n  ${erreurs.join('\n  ')}`)
  for (const [id, glb] of Object.entries(locales)) {
    manifestes[id] = JSON.parse(readFileSync(manifesteVoisin(glb), 'utf8'))
    osDesRigides[id] = a.osDesRigides(readFileSync(glb))
  }
  return a.tenueDeLaPortee(portee, basename(manifeste, a.fichiersDuModele('').manifeste), manifestes, osDesRigides)
}

/** La tenue de `idsDeLaTenue` en GLB, pris au dossier du manifeste `manifeste`, chaque élément de `locales` à son GLB
 *  local ; un élément local que le preset ne monte pas vient à la fin. */
export async function tenueDesGlb({ manifeste, portee, locales = {} }) {
  const a = await assets()
  const ids = await idsDeLaTenue({ manifeste, portee, locales })
  const glbDe = (id) => locales[id] ?? join(dirname(resolve(manifeste)), a.fichiersDuModele(id).glb)
  return [...ids.map(glbDe), ...Object.keys(locales).filter((id) => !ids.includes(id)).map(glbDe)]
}

/** Les poids de `--silhouettes` sous le preset de personnage `preset` : les formes de la tête du preset
 *  (`formesDeTete` de sa portée), chacune remplacée par le poids que
 *  `silhouettes` lui donne. */
export const silhouettesSousLePreset = async (preset, silhouettes = {}) => ({ ...(await porteeDuPreset(preset)).formesDeTete, ...silhouettes })

/**
 * Le montage de la portée `portee` (`porteeDuPreset`) sur la base `base` (son GLB) de manifeste `manifeste`, réduite aux
 * `elements` (leurs GLB, chacun à côté de son manifeste, hors dépôt compris). Un élément répété monte, à son k-ième GLB,
 * la k-ième ligne qui le monte.
 * @returns `montee` et `montes` (`tenue.ts`), `glbs` (le GLB de chaque élément par id) ; par GLB d'`elements`, sa ligne
 *   de montage (`lignes`, `undefined` sans ligne) et la palette de la teinte de cette ligne (`palettes`, vide sans
 *   teinte) ; `sans`, les lignes d'un élément donné moins de fois que la portée ne le porte.
 */
export async function montageDesElements({ base, manifeste, elements, portee }) {
  const a = await assets()
  const brut = JSON.parse(readFileSync(manifeste, 'utf8'))
  const ids = elements.map((glb) => basename(glb, '.glb'))
  const glbs = new Map()
  const manifestes = { [brut.base]: brut }
  for (const [k, glb] of elements.entries()) {
    if (glbs.has(ids[k]) && glbs.get(ids[k]) !== glb) throw new Error(`montage : ${ids[k]} donné par deux GLB, ${glbs.get(ids[k])} et ${glb}`)
    glbs.set(ids[k], glb)
    manifestes[ids[k]] = JSON.parse(readFileSync(manifesteVoisin(glb), 'utf8'))
  }
  const osDesRigides = Object.fromEntries([[brut.base, base], ...glbs].map(([id, glb]) => [id, a.osDesRigides(readFileSync(glb))]))
  const montee = a.baseMontee(manifestes, osDesRigides, brut.base)
  const montes = a.monterSurLaBase(montee, manifestes, portee)
  const parElement = new Map()
  for (const monte of montes) if (monte.element !== null) parElement.set(monte.element, [...(parElement.get(monte.element) ?? []), monte])
  const donnes = new Map()
  const lus = ids.map((id) => {
    const rang = donnes.get(id) ?? 0
    donnes.set(id, rang + 1)
    return parElement.get(id)?.[rang]
  })
  return {
    montee, montes, glbs,
    lignes: lus.map((m) => m?.ligne),
    palettes: lus.map((m) => m?.palette ?? {}),
    sans: [...parElement].flatMap(([id, lignes]) => lignes.slice(donnes.get(id) ?? 0).map((m) => m.ligne)),
  }
}

/**
 * Les poses des objets que le preset de personnage `preset` range, sur la base `base` (son GLB) de manifeste
 * `manifeste`, parmi les `elements` (leurs GLB, chacun à côté de son manifeste), sur `corps` à chacun des `instants`
 * (`CorpsDeRangement`, `InstantDeRangement`, `tenue.ts`), sur leur montage (`montageDesElements`).
 * @returns `elements`, par GLB de `elements`, `null` s'il n'a aucun mesh rangé, sinon `{ ligne, meshes, offrants, os }` : sa
 *   ligne de montage ; par nom de nœud, la transformation du mesh dans le repère de la base à chaque instant, en 16
 *   nombres colonne par colonne, `null` s'il n'y est pas rangé ; les rangs dans `elements` de l'élément
 *   qui offre son emplacement, aucun si la base l'offre, et l'os de cet emplacement ; `palettes` et `sans` du montage.
 */
export async function posesDesRanges({ base, manifeste, elements, preset, corps, instants }) {
  const { montee, montes, glbs, lignes, palettes, sans } = await montageDesElements({ base, manifeste, elements, portee: await porteeDuPreset(preset) })
  const { posesDeLaTenue } = await chargerEvaluateur('ranger.ts')
  const { pieces, poses } = await posesDeLaTenue({
    base: readFileSync(base), elements: new Map([...glbs].map(([id, glb]) => [id, readFileSync(glb)])),
    appuis: JSON.parse(readFileSync(manifeste, 'utf8')).appuis, montee, montes,
  }, corps, instants)
  const ids = elements.map((glb) => basename(glb, '.glb'))
  return {
    elements: lignes.map((ligne) => {
      const meshes = Object.fromEntries(pieces.flatMap((p, k) => (p.ligne === ligne ? [[p.mesh, poses.map((instant) => instant[k])]] : [])))
      const { offrant, os } = pieces.find((p) => p.ligne === ligne) ?? {}
      return Object.keys(meshes).length ? { ligne, meshes, offrants: ids.flatMap((autre, k) => (autre === offrant ? [k] : [])), os } : null
    }),
    palettes,
    sans,
  }
}

/** Les poses des objets que le preset `preset` range parmi les `elements` (`posesDesRanges`) à un seul instant : au repos
 *  sans `clip`, sinon à l'instant `t` de ce clip, sous les `facteurs` du gabarit (les autres aux `FACTEURS_NEUTRES`) et
 *  les poids `silhouettes` sous le preset (`silhouettesSousLePreset`) ; `elements` porte, par GLB, `null` ou
 *  `{ ligne, meshes }`, chaque mesh à sa seule transformation ; `palettes` et `sans` du montage (`montageDesElements`) ;
 *  `silhouettes`, les poids que l'instant pose. */
export async function posesALInstant({ base, manifeste, elements, preset, facteurs = {}, silhouettes: explicites, clip = '', t = 0 }) {
  const a = await assets()
  const silhouettes = await silhouettesSousLePreset(preset, explicites)
  if (!elements.length) return { elements: [], palettes: [], sans: [], silhouettes }
  const brut = JSON.parse(readFileSync(manifeste, 'utf8'))
  const morphes = { ...tableTotale(brut.silhouettes ?? [], () => 0), ...silhouettes }
  const gabarit = brut.gabarit ? { gabarit: a.poseDuGabarit(brut, { ...a.FACTEURS_NEUTRES, ...facteurs }, morphes) } : {}
  const poses = await posesDesRanges({ base, manifeste, elements, preset, corps: { ...gabarit, morphes }, instants: [{ clip, t }] })
  return {
    elements: poses.elements.map((e) => e && { ligne: e.ligne, meshes: Object.fromEntries(Object.entries(e.meshes).map(([nom, [pose]]) => [nom, pose])) }),
    palettes: poses.palettes,
    sans: poses.sans,
    silhouettes,
  }
}

if (import.meta.main) {
  console.log = console.error
  const { tenue = false, locales, elements = [], ...demande } = JSON.parse(await text(process.stdin))
  const glbs = tenue ? [...await tenueDesGlb({ manifeste: demande.manifeste, portee: await porteeDuPreset(demande.preset), locales: lireLocales(locales) }), ...elements] : elements
  const palette = (await porteeDuPreset(demande.preset)).palette ?? {}
  process.stdout.write(JSON.stringify({ ...await posesALInstant({ ...demande, elements: glbs }), palette, glbs }))
}
