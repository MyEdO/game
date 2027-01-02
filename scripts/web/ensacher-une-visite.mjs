// Une page de visite 3D construite, rangée en quelques dizaines de sacs qu'un Artifact accepte : au plus `SAC_MO` par sac, nommé de
// son contenu, pour qu'une mise à jour n'envoie que les sacs changés. `sac.js`, lu avant la page, rend chaque
// fichier depuis son sac, lu par blocs quand le serveur le permet. MyEdO/game#7949
// Tout s'y comprime en LZMA (`xz` requis), que `lzma.js` déplie, sauf le bâti de l'ouverture et les gens, qui gardent la compression que le navigateur
// déplie seul ; les modèles y perdent les décimales que l'œil ne voit pas.
// Une image déposée en pièce de l'Artifact (`upload_asset`) ne pèse plus dans sa version : `<images>`, un JSON de leur adresse par empreinte
// sha256 (ce que rend `list_assets`), dit celles qui le sont ; les autres vont aux sacs.
// Ce qui passe `ARTEFACT_O` reste dehors : les dessins de près des maisons les plus éloignées de la première vue du scénario, que la page laisse alors
// dans leur dessin de loin. Usage : node scripts/web/ensacher-une-visite.mjs dist/<page> <sortie> <scénario> <titre> <images>
import { execFile } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { availableParallelism, tmpdir } from 'node:os'
import { extname, join, relative, resolve, sep } from 'node:path'
import { promisify } from 'node:util'
import { gunzipSync } from 'node:zlib'
import { echappe } from '../docs/guide/html.mjs'

const SAC_MO = 12
/** Ce qu'une version d'Artifact porte au plus, en octets, moins de quoi écrire sa page. */
const ARTEFACT_O = 256 * 1024 ** 2 - 2e6
/** L'en-tête d'un sac : sans lui, un sac qui commence par une image passe pour elle, et l'Artifact le refuse. */
const ENTETE = Buffer.from('sac-de-visite\n')
/** Ce que la visite d'une ville n'ouvre jamais : la partie jouée d'un scénario (`hotes/pions/immersion.ts`). */
const estHorsDeLaVisite = (chemin) => /^partieDeScenario-[^/]*\.js$/.test(chemin)
/** Ce que la page lit sans `fetch`, image ni demande : les fichiers du navigateur. */
const estNu = (chemin) => ['.js', '.css', '.html', '.ttf', '.woff2', '.map'].includes(extname(chemin))

/** Ce que la page déplie elle-même (`hotes/immersion/depliage.ts`). */
const estPlie = (chemin) => chemin.includes('/releve/') && chemin.endsWith('.bin')
const estImage = (chemin) => ['.jpg', '.png', '.webp'].includes(extname(chemin))
const empreinte = (octets) => createHash('sha256').update(octets).digest('hex')

const CACHE = join(tmpdir(), 'visite-ensachee')
/** Le pas d'une normale, et les pas de la plus grande dimension d'une forme : un huitième de millimètre sur un mètre. */
const PAS_D_UNE_NORMALE = 1 / 128, PAS_D_UNE_FORME = 8192
/** `glb`, ses places et ses normales arrondies à leur pas, en puissances de deux : leurs décimales tues se compriment. */
export function arrondirLeModele(glb) {
  const octets = Buffer.from(glb), tete = octets.readUInt32LE(12), { meshes = [], accessors, bufferViews } = JSON.parse(octets.subarray(20, 20 + tete)), faits = new Set()
  for (const { attributes } of meshes.flatMap((m) => m.primitives)) for (const [nom, pas] of [['POSITION'], ['NORMAL', PAS_D_UNE_NORMALE]]) {
    const rang = attributes[nom], { bufferView, byteOffset = 0, componentType, count } = accessors[rang] ?? {}, vue = bufferViews[bufferView]
    if (!vue || componentType !== 5126 || vue.byteStride || faits.has(rang)) continue
    faits.add(rang)
    const debut = 28 + tete + (vue.byteOffset ?? 0) + byteOffset, valeurs = Array.from({ length: 3 * count }, (_, i) => octets.readFloatLE(debut + 4 * i))
    const etendue = (c) => {
      const siennes = valeurs.filter((_, i) => i % 3 === c)
      return siennes.reduce((a, b) => Math.max(a, b)) - siennes.reduce((a, b) => Math.min(a, b))
    }
    const sien = pas ?? 2 ** Math.floor(Math.log2(Math.max(etendue(0), etendue(1), etendue(2), 1e-3) / PAS_D_UNE_FORME))
    valeurs.forEach((v, i) => octets.writeFloatLE(Math.round(v / sien) * sien, debut + 4 * i))
  }
  return octets
}

/** Les octets de chaque fichier de `chemins`, en LZMA brut s'ils y gagnent et hors `telsQuels`, avec leur taille déplié ; les mêmes ne se compriment pas deux fois. */
async function comprimer(page, chemins, telsQuels) {
  const faits = new Map(), reste = [...chemins]
  mkdirSync(CACHE, { recursive: true })
  await Promise.all(Array.from({ length: availableParallelism() }, async () => {
    for (let chemin; (chemin = reste.pop());) {
      const servi = readFileSync(join(page, chemin))
      if (telsQuels.has(chemin)) {
        faits.set(chemin, { octets: servi, longueur: 0 })
        continue
      }
      const contenu = chemin.endsWith('.glb') ? arrondirLeModele(servi) : estPlie(chemin) ? gunzipSync(servi) : servi
      const garde = join(CACHE, empreinte(contenu))
      if (!existsSync(`${garde}.xz`)) {
        // deux fichiers au même contenu se compriment de front
        const sien = `${garde}-${reste.length}`
        writeFileSync(sien, contenu)
        await promisify(execFile)('xz', ['--force', '--format=raw', '--suffix=.xz', '--lzma1=preset=6,lc=0,lp=0,pb=0', sien])
        renameSync(`${sien}.xz`, `${garde}.xz`)
      }
      const octets = readFileSync(`${garde}.xz`)
      faits.set(chemin, estPlie(chemin) || octets.length < contenu.length * 0.9 ? { octets, longueur: contenu.length } : { octets: contenu, longueur: 0 })
    }
  }))
  return faits
}

const fichiersDe = (dossier) => readdirSync(dossier, { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile()).map((f) => relative(dossier, join(f.parentPath, f.name)).split(sep).join('/')).sort()

/** Les fichiers à ensacher, ceux qui se lisent ensemble côte à côte, et ceux du bâti et des gens que l'ouverture lit : l'ouverture d'un téléphone,
 *  dessins de loin compris, ce que la page lit au besoin, les décors que la ville ne pose pas, puis ceux de près, des plus proches du départ aux plus lointains. */
function rangerLesFichiers(page, chemins, scenario) {
  const reste = new Set(chemins), suite = [[], [], [], []]
  for (const releve of chemins.filter((c) => c.endsWith('releve/bati.bin'))) {
    const dossier = releve.slice(0, -'bati.bin'.length)
    const { dessins, morceaux } = JSON.parse(gunzipSync(readFileSync(join(page, releve))).toString())
    const texte = readFileSync(join(page, dossier, '../ville.json'), 'utf8'), { origineDuReleve: o, metresPerTile: m = 2 } = JSON.parse(texte).scene
    const [{ case: oeil }] = JSON.parse(readFileSync(join(page, `vues/${scenario}.json`), 'utf8')), x = o.x + m * oeil.x, z = o.z + m * oeil.y
    // comme la page, par la boîte du morceau (`autourDeLOeil.ts`)
    const loin = ({ portes, batiments }) => {
      const points = [...portes, ...batiments.flatMap((b) => (b.pieces ?? []).flatMap((p) => p.contour))], axe = (a) => points.map((p) => p[a])
      return Math.hypot(...[['x', x], ['z', z]].map(([a, v]) => Math.max(Math.min(...axe(a)) - v, 0, v - Math.max(...axe(a)))))
    }
    const proches = dessins.map((d, i) => [d, loin(morceaux[i])]).sort((a, b) => a[1] - b[1]).map(([d]) => d)
    for (const [parts, groupe] of [[['horizon'], suite[0]], [['ebauche'], suite[0]], [['detail', 'dedans'], suite[1]]]) {
      for (const chemin of proches.flatMap((d) => parts.map((part) => `${dossier}dessins/${d[part]}`))) if (reste.delete(chemin)) groupe.push(chemin)
    }
    for (const chemin of chemins) {
      const decor = /^modeles\/decor--(.+)\.glb$/.exec(chemin)?.[1]
      if (decor && !texte.includes(`"${decor}"`)) {
        reste.delete(chemin)
        suite[2].push(chemin)
      }
    }
  }
  for (const chemin of [...reste].filter((c) => /^complements\/|^textures\/[^/]*$|\/(?:habitants|enseignes)\//.test(c))) {
    reste.delete(chemin)
    suite[3].push(chemin)
  }
  return { groupes: [[...reste, ...suite[0]], suite[3], suite[2], suite[1]], ouverture: new Set([...suite[0], ...chemins.filter((c) => /releve\/(?:bati|gens)\.bin$/.test(c))]) }
}

/** Dépose sous `sortie` la page `page`, ses données en sacs, ses images à leurs adresses `deposees`. Rend le nombre de sacs, le poids de tout, en octets, le nombre de fichiers laissés dehors, et la place qui reste. */
export async function ensacher(page, sortie, scenario, titre, deposees) {
  const chemins = fichiersDe(page).filter((c) => !estHorsDeLaVisite(c)), nus = chemins.filter(estNu), images = {}
  for (const c of chemins.filter(estImage)) {
    const adresse = deposees[empreinte(readFileSync(join(page, c)))]
    if (adresse) images[c] = adresse
  }
  rmSync(sortie, { recursive: true, force: true })
  mkdirSync(join(sortie, 'sacs'), { recursive: true })
  const sacs = [], entrees = {}
  let poids = 0, dehors = 0, ouverts
  for (const c of nus) {
    if (extname(c) === '.map' || c === 'index.html') continue
    cpSync(join(page, c), join(sortie, c))
    poids += statSync(join(page, c)).size
  }
  const aEnsacher = chemins.filter((c) => !nus.includes(c) && !(c in images)), { groupes, ouverture } = rangerLesFichiers(page, aEnsacher, scenario), comprimes = await comprimer(page, aEnsacher, ouverture)
  for (const groupe of groupes) {
    let parts = [ENTETE], taille = ENTETE.length
    const fermer = () => {
      if (parts.length === 1) return
      const octets = Buffer.concat(parts), nom = `${empreinte(octets).slice(0, 12)}.bin`
      writeFileSync(join(sortie, 'sacs', nom), octets)
      sacs.push([nom, octets.length])
      parts = [ENTETE]
      taille = ENTETE.length
    }
    for (const chemin of groupe) {
      const { octets, longueur } = comprimes.get(chemin)
      if (poids + octets.length > ARTEFACT_O) {
        dehors++
        continue
      }
      poids += octets.length
      if (parts.length > 1 && taille + octets.length > SAC_MO * 1e6) fermer()
      entrees[chemin] = [sacs.length, taille, octets.length, longueur]
      parts.push(octets)
      taille += octets.length
    }
    fermer()
    ouverts ??= sacs.length
  }
  for (const f of ['lzma.js', 'filDesSacs.js']) cpSync(new URL(`./${f}`, import.meta.url), join(sortie, f))
  const modele = readFileSync(new URL('./sac.js', import.meta.url), 'utf8')
  writeFileSync(join(sortie, 'sac.js'), modele.replace('/* SACS */ []', JSON.stringify(sacs)).replace('/* OUVERTURE */ 0', ouverts).replace('/* ENTREES */ {}', JSON.stringify(entrees)).replace('/* IMAGES */ {}', JSON.stringify(images)))
  const accueil = readFileSync(new URL('./visite-ensachee.html', import.meta.url), 'utf8')
  writeFileSync(join(sortie, 'index.html'), accueil.replaceAll('{{titre}}', echappe(titre)).replaceAll('{{scenario}}', encodeURIComponent(scenario)))
  return { sacs: sacs.length, poids, dehors, reste: ARTEFACT_O - poids }
}

if (import.meta.main) {
  const [page, sortie, scenario, titre, images] = process.argv.slice(2)
  if (!images || !existsSync(join(page, 'index.html'))) throw new Error('Usage : node scripts/web/ensacher-une-visite.mjs dist/<page> <sortie> <scénario> <titre> <images>')
  const { sacs, poids, dehors, reste } = await ensacher(resolve(page), resolve(sortie), scenario, titre, JSON.parse(readFileSync(images, 'utf8')))
  console.log(`${sacs} sacs, ${Math.round(poids / 1e6)} Mo, ${dehors} fichiers laissés dehors, ${Math.floor(reste / 1e6)} Mo de place`)
}
