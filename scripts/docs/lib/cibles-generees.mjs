import { correspondGlob } from '../../guards/lib/lister.mjs'
import { MOTIF_CATALOGUES } from '../../raw/motif-catalogues.mjs'
import {
  SORTIES as SORTIES_DU_REGISTRE,
  SORTIE_FORMATS as SORTIE_DES_FORMATS,
  SORTIE_VERBES as SORTIE_DES_VERBES,
  SORTIE_NOMS_DE_PARAMETRE,
  SORTIE_COMBATTANTS_DE_L_ETAT,
  SORTIE_ETATS_A_AUTEUR,
  SORTIE_NOYAU_GODOT,
} from './cibles-registres.mjs'

/** Les cibles LITTÉRALES (sans joker) de `cibles` : celles dont la présence se mesure sur le disque. PURE. */
export const ciblesLitterales = (cibles) => cibles.filter((cible) => !cible.includes('*'))

/** Les dossiers hors de `src/` que le vérificateur de types résout pour un générateur : `scripts/gen-noyau-godot.mjs`
 *  lit `hotes/godot/pont/pont.ts`, qui importe `hotes/godot/asset`. `scripts/gen-formats.mjs` lit le `format.ts` de chaque projet
 *  et résout leurs imports de types. Un export qui rejoue `GENERATORS` les porte. */
export const LUS_PAR_LES_GENERATEURS = Object.freeze(['hotes/godot/pont', 'hotes/godot/asset', 'projets'])

/** La forme fermée d'une déclaration de générateur, commune au registre et au lanceur. */
export function validerDeclaration(g) {
  const { runner, script, targets, ...autres } = g
  const inconnues = Object.keys(autres)
  if (inconnues.length) throw new Error(`${script} : champs inconnus dans la déclaration : ${inconnues.join(', ')}`)
  if ((runner !== 'node' && runner !== 'tsx') || typeof script !== 'string' || !script
      || !Array.isArray(targets) || targets.some((motif) => typeof motif !== 'string' || !motif)) {
    throw new Error(`${script} : déclaration attendue { runner, script, targets }`)
  }
}

/** `{ runner, script, targets }` — `runner` = 'node' | 'tsx' ; `targets` = fichiers ÉCRITS
 *  EN ENTIER (glob toléré), jamais commités (`ciblesPures`).
 *  Un générateur exporte `rendre()` (cible → texte) et `produire()` (les rendus et leurs messages).
 *  Le lanceur écrit les rendus dans `targets` ou les compare en `--check`.
 *  Un lecteur du texte d'une cible passe par `rendreCible`.
 *  Ordre = ordre d'exécution. Gelée à sa déclaration (`Object.freeze` du tableau et de chaque générateur, que Node
 *  nu évalue : les hooks lisent ce module) : `chargerGenerateur` y lit le module qu'il charge, et le mur de clôture le
 *  suit (`valeursDAcquisition`). */
export const GENERATORS = Object.freeze([
  { runner: 'node', script: 'scripts/gen-registry.mjs', targets: SORTIES_DU_REGISTRE },
  { runner: 'node', script: 'scripts/gen-formats.mjs', targets: [SORTIE_DES_FORMATS] },
  { runner: 'node', script: 'scripts/gen-verbes.mjs', targets: [SORTIE_DES_VERBES, SORTIE_NOMS_DE_PARAMETRE] },
  { runner: 'node', script: 'scripts/gen-combattants-de-l-etat.mjs', targets: [SORTIE_COMBATTANTS_DE_L_ETAT] },
  { runner: 'node', script: 'scripts/gen-etats-a-auteur.mjs', targets: [SORTIE_ETATS_A_AUTEUR] },
  { runner: 'node', script: 'scripts/gen-noyau-godot.mjs', targets: [SORTIE_NOYAU_GODOT] },
  { runner: 'node', script: 'scripts/raw/build-atlas-index.mjs', targets: ['docs/raw/atlas.generated.md'] },
  { runner: 'node', script: 'scripts/raw/build-catalogs.mjs', targets: [MOTIF_CATALOGUES] },
  { runner: 'node', script: 'scripts/raw/build-implemente.mjs', targets: ['docs/raw/implemente.generated.md'] },
  { runner: 'node', script: 'scripts/docs/build-primitives.mjs', targets: ['docs/primitives.md'] },
  { runner: 'node', script: 'scripts/docs/build-systemes.mjs', targets: ['docs/systemes.md'] },
  { runner: 'node', script: 'scripts/docs/build-donnees.mjs', targets: ['docs/donnees.md'] },
  { runner: 'node', script: 'scripts/docs/build-sources-vf.mjs', targets: ['docs/sources-vf.md'] },
  { runner: 'node', script: 'scripts/docs/build-effects.mjs', targets: ['docs/campagne-effects.md'] },
  { runner: 'tsx', script: 'scripts/docs/build-vocabulaire.mjs', targets: ['docs/vocabulaire-mecanique.md'] },
  { runner: 'node', script: 'scripts/docs/build-index-moteur.mjs', targets: ['docs/index-moteur.md'] },
  { runner: 'node', script: 'scripts/docs/build-registre-jets.mjs', targets: ['docs/registre-jets.md'] },
  { runner: 'node', script: 'scripts/docs/build-test-scenarios.mjs', targets: ['docs/test-scenarios.md', 'docs/projets/*/test-scenarios.md'] },
  { runner: 'node', script: 'scripts/docs/build-reprise.mjs', targets: ['docs/reprise-apres-pause.md'] },
  { runner: 'node', script: 'scripts/docs/build-icones.mjs', targets: ['docs/ajouter-une-icone.md'] },
  { runner: 'node', script: 'scripts/docs/build-codex-relations.mjs', targets: ['docs/codex-relations.md'] },
  { runner: 'node', script: 'scripts/docs/build-map-authoring.mjs', targets: ['docs/map-authoring.md'] },
  { runner: 'node', script: 'scripts/docs/build-passifs.mjs', targets: ['docs/systeme-passifs.md'] },
  { runner: 'node', script: 'scripts/docs/build-flux-de-jet.mjs', targets: ['docs/ajouter-un-flux-de-jet.md'] },
  { runner: 'node', script: 'scripts/docs/build-mecanique.mjs', targets: ['docs/ajouter-une-mecanique.md'] },
  { runner: 'node', script: 'scripts/docs/build-sort.mjs', targets: ['docs/ajouter-un-sort.md'] },
  { runner: 'node', script: 'scripts/docs/build-ajouter-donnee.mjs', targets: ['docs/ajouter-une-donnee.md'] },
  { runner: 'node', script: 'scripts/docs/build-regles-optionnelles.mjs', targets: ['docs/regles-optionnelles.md'] },
  { runner: 'node', script: 'scripts/docs/build-dossiers-de-chapitre.mjs', targets: ['docs/projets/*/dossiers-de-chapitre.md'] },
  { runner: 'node', script: 'scripts/docs/build-hote-texte.mjs', targets: ['docs/hote-texte.md'] },
  { runner: 'node', script: 'scripts/docs/build-contrat-du-pont.mjs', targets: ['hotes/godot/pont/CONTRAT.md'] },
  { runner: 'tsx', script: 'scripts/gen-sorts-doc.mts', targets: ['docs/sorts-implementation.md'] },
  { runner: 'tsx', script: 'scripts/docs/build-field-consumers.mts', targets: ['docs/consommateurs-de-champs.md'] },
  { runner: 'tsx', script: 'scripts/docs/build-structures.mts', targets: ['docs/structures-donnees.md'] },
  { runner: 'node', script: 'scripts/raw/coverage.mjs', targets: ['docs/raw/coverage.md'] },
  { runner: 'node', script: 'scripts/raw/reconcile.mjs', targets: ['docs/raw/reconciliation.md'] },
  { runner: 'node', script: 'scripts/raw/reanchor.mjs', targets: ['docs/raw/reanchor.md'] },
].map(Object.freeze))

GENERATORS.forEach(validerDeclaration)

/** Chemin du dérivé LOCAL qui porte les sets MESURÉS, un par générateur. */
export const SOURCES_LUES = 'docs/.sources-lues.json'

export const estCiblePure = (chemin, generateurs = GENERATORS) =>
  chemin === SOURCES_LUES || generateurs.some((g) => g.targets.some((motif) => correspondGlob(chemin, motif)))
