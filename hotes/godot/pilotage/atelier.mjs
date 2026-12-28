// LE PANNEAU DE L'ATELIER 3D : ses productions importées, son état publié, ses boutons et ses listes amenés à la molette.
import { fileURLToPath } from 'node:url'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clic, ecran, evaluate, geste, marquer, noter, nouvelEcran, o, realKey, session, waitFor } from './seance.mjs'
import { spawnSync } from 'node:child_process'
import { CRANS, cliquerBouton, cran, designerALaListe, trouver } from './gestes.mjs'
import assert from 'node:assert/strict'

const IMPORTER = fileURLToPath(new URL('../importer.mjs', import.meta.url))
/** Le point du panneau de l'atelier où tourne la molette : sur les lignes des points. */
const PANNEAU = { x: 60, y: 400 }
/** Les textes du panneau de l'atelier (`projet/scripts/atelier.gd`, `projet/scenes/Atelier.tscn`) : le choix vide d'une
 *  liste d'emplacement, d'axe ou d'emblème, celui d'une liste de couleur, et deux boutons. */
export const AUCUN = 'Aucun'
export const PAR_DEFAUT = 'Par défaut'
export const RECHARGER = 'Recharger les modèles'
export const COPIER = 'Copier la composition'
export const production = (dossier) => JSON.parse(readFileSync(join(dossier, 'manifest.json'), 'utf8'))
/** Attend que l'atelier publié vérifie `condition` (une expression sur `a`, et `b`, les boutons publiés). */
export const attendreLAtelier = (condition, timeoutMs = 60000) =>
  waitFor(session, `(() => { const a = globalThis.wfrpEcran?.atelier, b = globalThis.wfrpEcran?.boutons; return !!a && !!(${condition}) })()`, { timeoutMs })

/** La production `dossier` importée sous l'id `id` dans `--modeles`, sans rien publier, avec les `options` d'`importer.mjs` ;
 *  le refus de l'import lève, collé. */
export function importer(dossier, id, options = []) {
  const r = spawnSync(process.execPath, [IMPORTER, dossier, id, '--destination', o.modeles, '--sans-publier', ...options], { encoding: 'utf8' })
  if (r.status !== 0) throw new Error(`import de ${dossier} sous ${id} refusé (code ${r.status}) :\n${r.stderr}${r.stdout}`)
  noter(`import de ${id} : ${r.stdout.split('\n')[1].replaceAll(o.modeles, '')}`)
}
/** Le bouton `quoi` amené à l'écran par la molette tournée au point `ou`, vers le bas (`sens` 1) ou le haut (-1). */
export async function amener(quoi, sens, ou = PANNEAU) {
  for (let n = 0; n < CRANS; n++) {
    const b = trouver((await ecran()).boutons, quoi)
    if (b) return b
    if (!(await cran(sens, ou))) break
  }
  const { boutons } = await ecran()
  throw new Error(`bouton ${JSON.stringify(quoi)} hors de l'écran, panneau tourné ${sens > 0 ? 'vers le bas' : 'vers le haut'} ; boutons : ${boutons.map((x) => x.cle ?? x.texte).join(' | ')}`)
}
/** Le panneau tourné à la molette au point `PANNEAU` dans le sens `sens` jusqu'au bout de sa course ; `relever` reçoit
 *  chaque écran publié. */
async function tournerJusquAuBout(sens, relever = () => {}) {
  for (let n = 0; n < CRANS; n++) {
    relever((await ecran()).boutons)
    if (!(await cran(sens, PANNEAU))) return
  }
  throw new Error(`panneau encore en mouvement après ${CRANS} crans de molette`)
}
/** Les articles de chaque liste déroulante de l'onglet courant, par clé, relevés du haut au bas du panneau ; le
 *  panneau revient en haut. */
export async function listesDuPanneau() {
  await tournerJusquAuBout(-1)
  const listes = {}
  await tournerJusquAuBout(1, (boutons) => boutons.forEach((b) => b.cle && b.choix && (listes[b.cle] = b.choix)))
  await tournerJusquAuBout(-1)
  return listes
}
export async function cliquerAmene(quoi, sens, ou) {
  await amener(quoi, sens, ou)
  await cliquerBouton(quoi)
}
/** L'article `article` choisi dans la liste déroulante de clé `cle`, ou dans celle qui l'offre sans clé, amenée à l'écran dans le sens `sens` : son texte,
 *  ou `{ id }`, son id publié (`ids`) ; la liste ouverte au clic, puis l'article désigné au clavier
 *  (`designerALaListe`) et retenu à l'Entrée. */
export async function choisirDansLaListe(cle, article, sens = 1) {
  const quoi = cle === undefined ? { choix: article } : { cle }
  const liste = await amener(quoi, sens)
  const rang = typeof article === 'string' ? liste.choix.indexOf(article) : liste.ids.indexOf(article.id)
  assert.ok(rang >= 0, `« ${typeof article === 'string' ? article : article.id} » offert par la liste ${cle} : ${liste.choix.join(', ')}`)
  await geste(session, { surface: 'canvas', x: liste.x, y: liste.y }, { qui: `liste ${cle ?? article}` }, clic())
  await designerALaListe(quoi, rang)
  await marquer()
  await realKey(session, { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 })
  await nouvelEcran()
}

/** Les appels de Godot au pont, comptés par méthode dans `recetteAppels` de la page, et le texte de chaque ligne que
 *  leurs suites ajoutent à son journal (`zones['journal.lignes']`, `pont/CONTRAT.md`, section « Suite »), dans
 *  `recetteJournal` : `wfrpPont.appelerEnOctets` enveloppé, la porte du transport de la page
 *  (`projet/scripts/transport_de_la_page.gd`), relue sur `globalThis.wfrpPont` à chaque appel ; le tampon des mesures
 *  de ressources élargi pour que chaque requête y entre. */
export const SONDER_LA_PAGE = `(() => {
  performance.setResourceTimingBufferSize(1e6)
  const pont = globalThis.wfrpPont, appelerEnOctets = pont.appelerEnOctets, n = (globalThis.recetteAppels = {}), journal = (globalThis.recetteJournal = [])
  pont.appelerEnOctets = function (methode, ...reste) {
    n[methode] = (n[methode] ?? 0) + 1
    const r = appelerEnOctets.call(this, methode, ...reste)
    if (typeof r === 'string' && r.includes('"journal.lignes":[{')) journal.push(...JSON.parse(r).zones['journal.lignes'].map((l) => l.texte))
    return r
  }
  return true
})()`
/** Le nombre d'appels `methode` de Godot au pont depuis `SONDER_LA_PAGE`. */
export const appels = (methode) => evaluate(session, `globalThis.recetteAppels[${JSON.stringify(methode)}] ?? 0`)
