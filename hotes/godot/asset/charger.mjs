import { posix } from 'node:path'
import { fileURLToPath } from 'node:url'

/** Le module `id` chargé par le module runner de Vite à la racine du dépôt, servi par `greffons`. */
async function importer(id, greffons) {
  const { runnerImport } = await import('vite')
  const { module } = await runnerImport(id, {
    root: fileURLToPath(new URL('../../..', import.meta.url)),
    configFile: false,
    logLevel: 'silent',
    plugins: greffons,
    server: { fs: { strict: false } },
  })
  return module
}

async function importerDHote(nom, exports) {
  const { entreeDHote } = await import('../../../scripts/entree-d-hote.mjs')
  const { id, greffons } = entreeDHote(nom, exports)
  return importer(id, greffons)
}

/** Les modèles 3D dans le graphe de l’hôte : catalogue gelé, noyau et sources de prose. */
export function chargerAssets(exportsSupplementaires = []) {
  return importerDHote('godot-assets', [
    "export { importerPersonnage } from '/hotes/godot/asset/importer.ts';",
    "export { DOSSIER_DES_MODELES, enCacheOuTire, recupererModeles, verifierSomme, publierAssets, PREFIXE_DES_RELEASES } from '/hotes/godot/asset/release.ts';",
    ...exportsSupplementaires,
  ])
}

let assetsDuListageCharges = null
/** Les fonctions de validation du listage. */
export const assetsDuListage = () => (assetsDuListageCharges ??= importerDHote('godot-listage', [
  "export { estBase, fichiersDuModele } from '/hotes/godot/asset/modeles.ts';",
  "export { verdictsDuDossier } from '/hotes/godot/asset/release.ts';",
]))

const MODULE_PAR_DEFAUT = 'evaluer.ts'
const DOSSIER_DE_L_EVALUATEUR = '/hotes/godot/asset/evaluateur'
/** Chaque module qu'il charge, à son chemin depuis la racine : la clôture des zones les suit (MyEdO/game#5195). */
const MODULES_DE_L_EVALUATEUR = new Set([
  '/hotes/godot/asset/evaluateur/evaluer.ts',
  '/hotes/godot/asset/evaluateur/candidatsDAppui.ts',
  '/hotes/godot/asset/evaluateur/chargement.ts',
  '/hotes/godot/asset/evaluateur/echantillonnage.ts',
  '/hotes/godot/asset/evaluateur/gabarit.ts',
  '/hotes/godot/asset/evaluateur/gardes/etirement.ts',
  '/hotes/godot/asset/evaluateur/gardes/poids.ts',
  '/hotes/godot/asset/evaluateur/gardes/silhouettes.ts',
  '/hotes/godot/asset/evaluateur/glbFabrique.testkit.ts',
  '/hotes/godot/asset/evaluateur/grilleDesAppuis.ts',
  '/hotes/godot/asset/evaluateur/ranger.ts',
  '/hotes/godot/asset/evaluateur/temoin.ts',
  '/hotes/godot/asset/couches.ts',
  '/hotes/godot/asset/etatsDuGabarit.ts',
  '/hotes/godot/asset/gabarit.ts',
  '/hotes/godot/asset/manifesteDeBase.ts',
  '/hotes/godot/asset/silhouettes.ts',
  '/scripts/personnage-3d/base/gabarit.ts',
  '/scripts/personnage-3d/base/sources.ts',
  '/src/data/schemas/props.types.ts',
  '/src/lib/formesDeTete.ts',
  '/src/lib/tableTotale.ts',
  '/src/data/schemas/piecesDArete.ts',
  '/src/noyau/monde/relief.ts',
])

/** Charge une entrée déclarée de l'évaluateur d'assets dans un module runner Vite sans entrée virtuelle de l'hôte. */
export async function chargerEvaluateur(module = MODULE_PAR_DEFAUT) {
  const chemin = typeof module === 'string' ? posix.join(DOSSIER_DE_L_EVALUATEUR, module) : ''
  if (!MODULES_DE_L_EVALUATEUR.has(chemin)) {
    const selecteur = typeof module === 'string' ? module : typeof module
    throw new TypeError(`[godot-assets] sélecteur d'évaluateur inconnu : ${selecteur}`)
  }
  return importer(fileURLToPath(new URL(`../../..${chemin}`, import.meta.url)), [])
}
