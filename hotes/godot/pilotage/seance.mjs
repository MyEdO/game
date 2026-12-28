// LA SÉANCE D'UNE RECETTE (`recette.mjs`) : ses options, son dépôt jetable, le lieu où elle se joue, choisi une fois, et ce qu'elle y lit, la vue du pont et
// l'écran publié. Son import ouvre le lieu.
import { parseArgs } from 'node:util'
import { poserLEntree } from '../construire.mjs'
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { SORTIES_DES_ESPACES } from '../../../scripts/docs/lib/cibles-registres.mjs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { dossierDesProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs'
import { fileURLToPath } from 'node:url'
import { VUE_DE_BASE } from '../planches.mjs'
import { FIL_DE_LA_PAGE_MS } from '../servir.mjs'

export const chaine = { type: 'string' }
export const { values: o } = parseArgs({
  options: { parcours: { type: 'string', default: 'combat' }, web: chaine, captures: chaine, scenario: { type: 'string', default: 'dome' }, graine: { type: 'string', default: '7' }, modeles: chaine, base: chaine, element: chaine, reexport: chaine, piece: chaine, vues: chaine, route: chaine, preset: chaine, planche: chaine, clip: { type: 'string', default: 'Sword_Attack' }, instant: chaine, statique: { type: 'boolean' }, natif: { type: 'boolean' }, rendu: chaine, entree: chaine, campagne: chaine, 'preparation-native': chaine },
})
const preparation = o['preparation-native']
if (preparation !== undefined && (!o.natif || !preparation)) throw new Error('--preparation-native attend le dossier de préparation d’un lot natif')
if (o.entree !== undefined && (!o.natif || preparation !== undefined)) throw new Error('--entree <module> nomme l’entrée du jeu du pont natif qu’aucun lot n’a préparé : l’export porte la sienne, la préparation du lot aussi')
poserLEntree(o.entree)
if (o.statique && o.modeles) throw new Error('--statique sert les modèles déposés dans l’export : --modeles hors de propos')
if (!o.web === !o.natif || !o.captures || (o.rendu && !o.natif)) throw new Error('usage : node hotes/godot/recette.mjs (--web <dossier de l’export> | --natif [--rendu <méthode>]) --captures <dossier> [--parcours <nom>] ; les parcours : `hotes/godot/parcours/`')
if (o.parcours === 'atelier' && o.modeles && !(o.base && o.element && o.reexport)) throw new Error('--parcours atelier avec --modeles <dossier neuf> attend --base, --element et --reexport <dossier de production>')
if (o.campagne !== undefined && !['campagne', 'carte'].includes(o.parcours)) throw new Error('--campagne <id> nomme la campagne que lancent les parcours campagne et carte, et eux seuls')
if (o.parcours === 'cadrages' && !o.vues) throw new Error('--parcours cadrages attend --vues <fichier JSON des vues nommées>')
if (o.parcours === 'bord' && !o.route) throw new Error('--parcours bord attend --route <route.json> (`hotes/godot/recettes/route-a-bord.hors-store.test.ts`)')
if (o.parcours === 'composition' && !(o.modeles && o.base && o.piece)) throw new Error('--parcours composition attend --modeles <dossier neuf>, --base et --piece <production skinnée>')
if (o.parcours === 'preset' && !o.preset) throw new Error('--parcours preset attend --preset <id d’un preset de personnage>')
if (o.instant !== undefined && (o.parcours !== 'preset' || !Number.isFinite(Number(o.instant)) || Number(o.instant) < 0)) throw new Error('--instant <secondes> va avec --parcours preset, qui pose le clip --clip à cet instant')
if ((o.parcours === 'planche') !== !!o.planche) throw new Error('--parcours planche va avec --planche <nom d’une planche>, et --planche avec lui seul')
if (o.planche && !o.natif) throw new Error('--planche se joue en natif (--natif) : à la page, une planche se montre au banc des étalons (etalons.mjs)')
if (o.parcours === 'combat' && !o.modeles !== !o.element) throw new Error('--parcours combat attend --modeles <dossier neuf> et --element <production> ensemble, ou aucun des deux')
if (['atelier', 'composition', 'combat'].includes(o.parcours) && o.modeles && existsSync(o.modeles)) throw new Error(`--modeles ${o.modeles} existe : le parcours importe dans un dossier neuf`)

/** Les projets manuscrits du dépôt jetable du parcours `editeur`, chacun par son chemin relatif au corpus
 *  (`dossierDesProjetsLivres`) : le paquet de test du commun (`PAQUET_DE_TEST`), seul. */
export const MANUSCRITS = ['commun/paquet-de-test-projet.json']
/** Le paquet de test du commun, que l'entrée commune remet au pont (`src/scenes/fixtures/contenuDuCommun.ts`), sa scène
 *  de l'éditeur en tête : la scène que l'éditeur ouvre d'abord (`hotes/godot/pont/editeur.hors-store.test.ts`). */
const PAQUET_DE_TEST = (() => {
  const paquet = JSON.parse(readFileSync(new URL('../../../src/scenes/fixtures/paquet-de-test.json', import.meta.url), 'utf8'))
  const deLEditeur = (sc) => sc.id === 'scene-de-l-editeur'
  return { ...paquet, scenes: [...paquet.scenes.filter(deLEditeur), ...paquet.scenes.filter((sc) => !deLEditeur(sc))] }
})()
/** Les fichiers de l'atelier du Compendium, par nom leur chemin relatif au dépôt (phase 2 de `npm run gen`). */
export const FICHIERS_DE_L_ATELIER = JSON.parse(readFileSync(SORTIES_DES_ESPACES.atelier, 'utf8'))
/** Le dépôt que sert le parcours `editeur` ou `compendium` : un dossier neuf qui porte ce que son enregistrement
 *  écrit, le paquet de test du commun en projet manuscrit, ou une copie des fichiers de l'atelier du Compendium et de
 *  leur liste. */
export const depot = ['editeur', 'compendium'].includes(o.parcours) ? mkdtempSync(join(tmpdir(), `recette-${o.parcours}-`)) : null
if (depot && o.parcours === 'editeur') {
  const vers = join(dossierDesProjetsLivres(depot), MANUSCRITS[0])
  mkdirSync(dirname(vers), { recursive: true })
  writeFileSync(vers, `${JSON.stringify(PAQUET_DE_TEST, null, 2)}\n`)
}
for (const rel of depot && o.parcours === 'compendium' ? [SORTIES_DES_ESPACES.atelier, ...Object.values(FICHIERS_DE_L_ATELIER)] : []) {
  mkdirSync(dirname(join(depot, rel)), { recursive: true })
  cpSync(rel, join(depot, rel))
}
/** Le dossier des modèles que lisent les preuves : `--modeles`, sinon celui du projet, que le serveur sert ou dont
 *  l'export servi en `--statique` a fabriqué les scènes. */
export const DOSSIER_SERVI = o.modeles ?? fileURLToPath(new URL('../projet/modeles', import.meta.url))
/** Le lieu où la recette se joue, choisi une fois : la page de l'export (`--web`), ou le jeu lancé sans export
 *  (`--natif`). Les deux portent les mêmes noms. */
export const lieu = o.natif ? await import('./natif.mjs') : await import('./page.mjs')
/** La fenêtre du jeu d'un parcours joué, `[x, y, largeur, hauteur]`, sous les deux lieux : celle que le lanceur passe au
 *  pilote natif (`ouvrir` de `pilotage/natif.mjs`), la page de `pilotage/page.mjs`. C'est la vue de base du projet
 *  (`VUE_DE_BASE`) : l'interface y est à l'échelle 1, et les points que l'écran publie sont ceux où le parcours clique. */
export const FENETRE = [0, 0, VUE_DE_BASE.largeur, VUE_DE_BASE.hauteur]
export const { ATTENTE_ECHUE, clic, evaluate, geste, molette, realKey, realKeyDown, realKeyUp, shot, sleep, waitFor } = lieu
export const sansRendu = o.natif && !o.rendu
export const { session, srv, garde } = await lieu.ouvrir({ web: o.web, modeles: o.modeles, statique: o.statique, depot, scenario: o.scenario, graine: o.graine, rendu: o.rendu, planche: o.planche, fenetre: { largeur: FENETRE[2], hauteur: FENETRE[3] }, preparation: preparation && resolve(preparation) })
export const noter = (t) => console.log('·', t)
export const lire = (expression) => evaluate(session, expression, { timeoutMs: FIL_DE_LA_PAGE_MS })
export const vue = async () => JSON.parse(await lire(`wfrpPont.appeler('vue')`)).vue
/** L'attente la plus longue d'une publication : une vue se publie à l'image qui suit sa mise en page, après que le pont
 *  l'a rendue. */
export const PUBLICATION_MS = 8000
/** Le suivi des publications, posé une fois dans le lieu où vivent `wfrpEcran` et `wfrpPont` : `recetteEcran.perime`
 *  dit la dernière méthode que Godot a appelée au pont depuis la dernière publication (`null` sans elle). La recette
 *  lit la vue au pont, où elle change dès l'appel de Godot ; l'écran, lui, se publie à l'image qui suit sa mise en
 *  page. */
const SUIVRE_LES_PUBLICATIONS = `(() => {
  const pont = globalThis.wfrpPont
  if (globalThis.recetteEcran?.pont === pont) return true
  const suivi = (globalThis.recetteEcran = { pont, perime: null, publie: globalThis.wfrpEcran })
  Object.defineProperty(globalThis, 'wfrpEcran', { configurable: true, get: () => suivi.publie, set: (ecran) => { suivi.publie = ecran; suivi.perime = null } })
  const appelerEnOctets = pont.appelerEnOctets
  pont.appelerEnOctets = function (methode, ...reste) { if (methode !== 'erreursGlobales') suivi.perime = methode; return appelerEnOctets.call(this, methode, ...reste) }
  return true
})()`
/** L'écran publié, attendu à jour (`SUIVRE_LES_PUBLICATIONS`) `PUBLICATION_MS` au plus, et la méthode qui le laisse
 *  périmé au-delà. */
const LIRE_L_ECRAN = `new Promise((rendre) => {
  const debut = performance.now()
  const lire = () => {
    const perime = globalThis.recetteEcran?.perime ?? null
    if (perime === null || performance.now() - debut > ${PUBLICATION_MS}) rendre(JSON.stringify({ ecran: globalThis.wfrpEcran ?? null, perime }))
    else setTimeout(lire, 10)
  }
  lire()
})`
/** L'écran publié, à jour de la vue que Godot a reçue du pont ; resté périmé, la lecture échoue. */
export const ecran = async () => {
  const { ecran, perime } = JSON.parse(await lire(LIRE_L_ECRAN))
  if (perime !== null) throw new Error(`écran périmé : aucune publication ${PUBLICATION_MS} ms après l'appel « ${perime} » de Godot au pont`)
  return ecran
}
/** Le menu d'entrée publié (« Jouer », aucun plateau), le suivi des publications posé (`SUIVRE_LES_PUBLICATIONS`). */
export async function attendreLeMenu() {
  await waitFor(session, '!!globalThis.wfrpPont && !!globalThis.wfrpEcran && !wfrpEcran.cases && wfrpEcran.boutons.some((b) => b.texte === "Jouer")', { timeoutMs: 120000, evaluerMs: FIL_DE_LA_PAGE_MS })
  await lire(SUIVRE_LES_PUBLICATIONS)
}
/** L'expression qui dit si la vue, lue par le pont, vérifie `condition` (une expression sur `v`). */
export const surLaVue = (condition) => `(() => { try { const v = JSON.parse(wfrpPont.appeler('vue')).vue; return !!(${condition}) } catch { return false } })()`
/** Attend que la vue, lue par le pont, vérifie `condition` (une expression sur `v`). */
export const attendreLaVue = (condition, timeoutMs = 30000) => waitFor(session, surLaVue(condition), { timeoutMs, evaluerMs: FIL_DE_LA_PAGE_MS })
/** Le prochain écran publié : l'actuel est marqué vu, le suivant ne l'est pas (chaque publication remplace l'objet). */
export const marquer = () => lire('(globalThis.wfrpEcran && (wfrpEcran.vu = true), true)')
export const nouvelEcran = (timeoutMs = 30000) => waitFor(session, '!!globalThis.wfrpEcran && !wfrpEcran.vu', { timeoutMs, evaluerMs: FIL_DE_LA_PAGE_MS })

export const atelier = async () => (await ecran()).atelier
