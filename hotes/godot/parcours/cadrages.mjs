// LES PARCOURS QUI CADRENT ET CAPTURENT : un véhicule, une route à bord, des vues nommées, une planche.
import {
  CRANS_DE_PIVOT,
  PIVOT,
  capturer,
  cliquerBouton,
  cliquerCase,
  cliquerPoint,
  enHauteDefinition,
  fermerLesFenetres,
  prendreLaCapture,
} from '../pilotage/gestes.mjs'
import {
  PUBLICATION_MS,
  attendreLaVue,
  ecran,
  evaluate,
  lire,
  marquer,
  molette,
  noter,
  nouvelEcran,
  o,
  realKey,
  sansRendu,
  session,
  vue,
  waitFor,
} from '../pilotage/seance.mjs'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { FIL_DE_LA_PAGE_MS } from '../servir.mjs'
import { attendreLeMonde, cadrer, prendreLeRegard } from '../pilotage/monde.mjs'
import { SONDER_LA_PAGE } from '../pilotage/atelier.mjs'

/** Les crans de molette qui rapprochent la caméra tactique du véhicule actif. */
const CRANS_DU_GROS_PLAN = 6
/**
 * Le parcours `vehicule` (`--scenario caraque`, #2987) : la page rechargée à deviceScaleFactor 2 ; en tactique, chaque véhicule de
 * la vue posé à l'écran (`wfrpEcran.corps`) : son élément, l'emblème de sa donnée sur ses surfaces `blason`, la pièce de
 * chacun de ses postes et de chacune de ses Améliorations, dans l'ordre de la vue ; les fenêtres fermées à l'Entrée, une
 * capture d'ensemble, puis Origine et la molette rapprochent la caméra du véhicule actif, capturé à chaque cran de pivot (Q).
 */
export async function parcoursVehicule() {
  await enHauteDefinition()
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000 })
  const v = await vue()
  const attendus = Object.entries(v.corps.vehicules).map(([id, x]) => ({
    id, vehicule: x.element, embleme: x.embleme?.id ?? null, postes: x.postes.map((p) => p.element), ameliorations: x.ameliorations.map((a) => a.element),
  }))
  assert.ok(attendus.some((a) => a.postes.length && a.ameliorations.length && a.embleme), `un véhicule servi porte des postes, des Améliorations et un emblème : ${JSON.stringify(attendus)}`)
  await waitFor(session, `(() => { const c = globalThis.wfrpEcran?.corps; return !!c && ${JSON.stringify(attendus)}.every((a) => c[a.id]?.vehicule === a.vehicule
    && c[a.id].embleme_du_vehicule === a.embleme && JSON.stringify(c[a.id].postes) === JSON.stringify(a.postes)
    && JSON.stringify(c[a.id].ameliorations) === JSON.stringify(a.ameliorations)) })()`, { timeoutMs: 180000 })
  for (const a of attendus) noter(`${a.id} : « ${a.vehicule} », emblème « ${a.embleme} », ${a.postes.length} pièces de poste, ${a.ameliorations.length} pièces d’Amélioration`)
  await fermerLesFenetres()
  await capturer('2987-caraque-tactique')
  if (!sansRendu) await marquer()
  await realKey(session, { key: 'Home', code: 'Home', windowsVirtualKeyCode: 36 })
  for (let i = 0; i < CRANS_DU_GROS_PLAN; i++) await molette(session, { surface: 'canvas', x: 640, y: 400 }, -100)
  if (!sansRendu) await nouvelEcran(PUBLICATION_MS)
  await capturer('2987-caraque-gros-plan-0')
  for (let cran = 1; cran < CRANS_DE_PIVOT; cran++) {
    if (!sansRendu) await marquer()
    await realKey(session, PIVOT)
    if (!sansRendu) await nouvelEcran(PUBLICATION_MS)
    await capturer(`2987-caraque-gros-plan-${cran}`)
  }
}

/** Les vues nommées du fichier `fichier` : un tableau non vide d'objets, chacun un `nom` de fichier unique et le
 *  cadrage que `wfrpCadrer` lit. */
function lireLesVues(fichier) {
  const vues = JSON.parse(readFileSync(fichier, 'utf8'))
  assert.ok(Array.isArray(vues) && vues.length > 0, `${fichier} : un tableau de vues attendu`)
  for (const v of vues) assert.ok(v && typeof v === 'object' && /^[\w-]+$/.test(v.nom ?? ''), `${fichier} : chaque vue porte un nom de fichier : ${JSON.stringify(v)}`)
  const noms = vues.map((v) => v.nom)
  assert.equal(new Set(noms).size, noms.length, `${fichier} : noms uniques`)
  return vues
}

/**
 * Le parcours `bord` (`--scenario a-bord-de-la-caraque --route <route.json>`) : les fenêtres closes, le monde posé, le regard
 * `plateau` pris à la touche V, chaque case de la route atteinte au clic (`cliquerCase`) et chaque échelle franchie
 * par son geste (« Escalader », « Descendre en escalade »), une capture par couche atteinte ; un clic raté écrit au
 * journal la dernière ligne que Godot a reçue pour son journal (`SONDER_LA_PAGE`, `recetteJournal`), le refus montré.
 */
export async function parcoursBord() {
  const { etapes } = JSON.parse(readFileSync(o.route, 'utf8'))
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000, evaluerMs: FIL_DE_LA_PAGE_MS })
  await fermerLesFenetres()
  await attendreLeMonde()
  await evaluate(session, SONDER_LA_PAGE)
  await prendreLeRegard('plateau')
  const ou = async () => { const x = (await vue()).projection.exploration; return { x: x.groupe[0], y: x.groupe[1], z: x.etage ?? 0 } }
  const cleDe = (c) => `${c.x},${c.y},${c.z}`
  const fautes = []
  const couches = new Set()
  let atteintes = 0
  let total = 0
  async function arriver(c) {
    try { await attendreLaVue(`(() => { const x = v.projection.exploration; return x.groupe[0] === ${c.x} && x.groupe[1] === ${c.y} && (x.etage ?? 0) === ${c.z} })()`, 12000); return true } catch { return false }
  }
  async function aller(c) {
    if (cleDe(await ou()) === cleDe(c)) return true
    await cliquerCase(c)
    const ok = await arriver(c)
    const v = await vue()
    noter(`clic ${cleDe(c)} : ${ok ? 'atteinte' : 'groupe en ' + cleDe(await ou()) + ' ; fenêtre ' + JSON.stringify(v.projection.fenetre?.genre ?? v.projection.fenetre ?? null).slice(0, 120) + ' ; journal ' + JSON.stringify(await evaluate(session, 'globalThis.recetteJournal.at(-1) ?? null'))}`)
    return ok
  }
  async function noterLaCouche(z) { if (!couches.has(z)) { couches.add(z); await capturer(`bord-couche-${z}`) } }
  let i = 0
  while (i < etapes.length) {
    const lot = []
    while (i < etapes.length && etapes[i].aller) lot.push(etapes[i++].aller)
    const pied = etapes[i]?.escalade ? lot.pop() : null
    total += lot.length + (pied ? 1 : 0)
    let restants = lot
    for (let passe = 0; passe < 2 && restants.length; passe++) {
      const ratees = []
      while (restants.length) {
        const g = await ou()
        restants.sort((p, q) => (p.z !== g.z) - (q.z !== g.z) || Math.hypot(p.x - g.x, p.y - g.y) - Math.hypot(q.x - g.x, q.y - g.y))
        const c = restants.shift()
        if (await aller(c)) { atteintes++; await noterLaCouche(c.z) } else ratees.push(c)
      }
      restants = ratees
    }
    for (const c of restants) { fautes.push(`case ${cleDe(c)} jamais atteinte au clic`); }
    if (restants.length) { await prendreLaCapture(`bord-faute-${fautes.length}`) }
    if (!pied) continue
    if (await aller(pied)) atteintes++
    else { fautes.push(`pied d’échelle ${cleDe(pied)} jamais atteint (groupe en ${cleDe(await ou())})`); await prendreLaCapture(`bord-faute-${fautes.length}`) }
    const e = etapes[i++]
    total++
    const libelle = e.escalade === 'monter' ? 'Escalader' : 'Descendre en escalade'
    const { boutons } = await ecran()
    const candidats = boutons.filter((b) => b.texte === libelle)
    if (candidats.length !== 1) { fautes.push(`« ${libelle} » ×${candidats.length} en ${cleDe(await ou())} ; boutons : ${boutons.map((b) => b.texte).join(' | ')}`); await prendreLaCapture(`bord-faute-${fautes.length}`); continue }
    await cliquerPoint(candidats[0].x, candidats[0].y)
    if (await arriver(e.vers)) { atteintes++; await noterLaCouche(e.vers.z) }
    else { fautes.push(`${libelle} vers ${cleDe(e.vers)} : le groupe reste en ${cleDe(await ou())}`); await prendreLaCapture(`bord-faute-${fautes.length}`) }
    noter(`étape ${i}/${etapes.length} : ${atteintes}/${total} atteintes, groupe en ${cleDe(await ou())}`)
  }
  noter(`bord : ${atteintes}/${total} étapes atteintes ; fautes : ${fautes.length ? '\n' + fautes.join('\n') : 'aucune'}`)
  assert.deepEqual(fautes, [], 'chaque case des ponts atteinte au clic, chaque échelle franchie par son geste')
}

/**
 * Le parcours `cadrages` (`--vues <fichier>`, #3686) : la page rechargée à deviceScaleFactor 2 ; l'entrée de la scène poursuivie à
 * l'Entrée, le monde posé (`attendreLeMonde`) ; puis chaque vue nommée du fichier, un tableau de
 * `{ nom, regard, case: { x, y }, etage?, lacet, tangage }` en immersion ou `{ nom, regard, case, etage?, lacet, zoom }`
 * en tactique et au plateau (`Plateau.cadrer` : lacet et tangage en degrés, lacet 90 à l'est, tangage dans
 * ±`MiseEnPage.TANGAGE_DE_L_OEIL` radians ; zoom en mètres, de `Monde.DISTANCE_MIN` à `DISTANCE_MAX`) : son regard
 * pris à la touche V, la caméra posée par `wfrpCadrer` (`pont/CONTRAT.md`, section « Écran publié ») regarde depuis
 * la case et la couche demandées, à l'azimut demandé, le plan de sa couche (`plan` du pont, l'œil marqué) s'écrit au
 * journal, et la vue se capture sous son nom.
 */
export async function parcoursCadrages() {
  const vues = lireLesVues(o.vues)
  await enHauteDefinition()
  await cliquerBouton('Combat')
  await waitFor(session, '!!globalThis.wfrpEcran?.cases && wfrpEcran.boutons.length > 0', { timeoutMs: 120000, evaluerMs: FIL_DE_LA_PAGE_MS })
  await fermerLesFenetres()
  await attendreLeMonde()
  for (const { nom, ...cadrage } of vues) {
    await prendreLeRegard(cadrage.regard)
    const camera = await cadrer(cadrage, nom)
    const plan = { z: cadrage.etage ?? 0, ...(camera.case && { oeil: { case: camera.case, lacet: camera.lacet } }) }
    noter(`${nom} : plan de la couche ${plan.z}\n${JSON.parse(await lire(`wfrpPont.appeler('plan', ${JSON.stringify(JSON.stringify(plan))})`)).plan}`)
    assert.deepEqual(camera.case, [cadrage.case.x, cadrage.case.y, cadrage.etage ?? 0], `${nom} : la caméra regarde depuis la case demandée (${JSON.stringify(camera)})`)
    assert.ok(Math.abs(((camera.lacet - cadrage.lacet) % 360 + 540) % 360 - 180) < 0.01, `${nom} : la caméra regarde à l'azimut ${cadrage.lacet} (${JSON.stringify(camera)})`)
    noter(`${nom} : ${JSON.stringify(camera)}`)
    await capturer(nom)
  }
}

/** Le plus long temps d'une planche jusqu'à montrée : la page de `etalons.mjs` l'attend autant. */
const PLANCHE_MONTREE_MS = 180000
/**
 * Le parcours `planche` (`--planche <nom>`, `--natif` seulement, #3935) : le jeu s'ouvre sur cette planche
 * (`projet/scripts/pont_de_planche.gd`) à la vue de référence, sans menu d'entrée ; une fois montrée (`wfrpPlancheMontree`), elle se capture sous son nom, sans autre geste.
 */
export async function parcoursPlanche() {
  await waitFor(session, `globalThis.wfrpPlancheMontree === ${JSON.stringify(o.planche)}`, { timeoutMs: PLANCHE_MONTREE_MS })
  await capturer(o.planche)
}
