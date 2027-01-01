// scripts/gen-etats-a-auteur.mjs — LES ÉTATS À AUTEUR (#5347), dérivés de `src/data/etats.json` : les États qui mettent
// hors de combat (`ETATS_HORS_DE_COMBAT`, src/engine/etatsHorsDeCombat.ts), puis, jusqu'au point fixe, chaque État dont
// un effet joue une op `wounds` ou `kill`, ou pose (`condition`) un État déjà retenu. Une cible de CODE de `GENERATORS`
// (scripts/docs/lib/cibles-generees.mjs), `src/engine/etatsAAuteur.generated.ts`, jamais commitée : la pose d'un de
// ces États nomme son auteur (`poserLEtat`, src/engine/poseDesEtats.ts).
//
//   node scripts/gen-etats-a-auteur.mjs            écrit la cible
//   node scripts/gen-etats-a-auteur.mjs --check    compare sans écrire
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { SORTIE_ETATS_A_AUTEUR as SORTIE } from './docs/lib/cibles-registres.mjs'
import { lancerDepuisCLI } from './docs/lib/ecriture-derives.mjs'
import { ETATS_HORS_DE_COMBAT } from '../src/engine/etatsHorsDeCombat.ts'

const RACINE_DU_DEPOT = path.resolve(fileURLToPath(new URL('..', import.meta.url)))
const OPS_QUI_BLESSENT = new Set(['wounds', 'kill'])

/** Les ops de jeu d'une valeur JSON, à toute profondeur. PURE. */
function* opsDe(valeur) {
  if (Array.isArray(valeur)) for (const v of valeur) yield* opsDe(v)
  else if (valeur && typeof valeur === 'object') {
    if (typeof valeur.op === 'string') yield valeur
    for (const v of Object.values(valeur)) yield* opsDe(v)
  }
}

/** Les ids des États à auteur de la liste `etats`, dans l'ordre de la donnée. PURE. */
export function etatsAAuteur(etats, horsDeCombat = Object.values(ETATS_HORS_DE_COMBAT).flat()) {
  const retenus = new Set(horsDeCombat)
  for (let change = true; change;) {
    change = false
    for (const e of etats) {
      if (retenus.has(e.id)) continue
      const mene = [...opsDe(e.effects ?? [])].some((o) => OPS_QUI_BLESSENT.has(o.op) || (o.op === 'condition' && retenus.has(o.id?.id)))
      if (mene) { retenus.add(e.id); change = true }
    }
  }
  return etats.map((e) => e.id).filter((id) => retenus.has(id))
}

const lireEtats = (racine = RACINE_DU_DEPOT) => JSON.parse(readFileSync(path.join(racine, 'src/data/etats.json'), 'utf8'))

/** Le texte de la cible. */
const texteDeSortie = (ids) =>
  `// GÉNÉRÉ par scripts/gen-etats-a-auteur.mjs (#5347) — jamais édité, jamais commité.\n`
  + `import type { IdsParEspace } from '../data/schemas/_ids.generated';\n\n`
  + `/** Les États dont la pose, ou les ops qu'ils jouent sur leur porteur, peuvent le mettre hors de combat. */\n`
  + `export const ETATS_A_AUTEUR = [${ids.map((id) => JSON.stringify(id)).join(', ')}] as const satisfies readonly IdsParEspace['etats.json'][];\n`

/** Contrat `rendre()` de `GENERATORS` : cible → texte, sans écrire. */
export function rendre() {
  return new Map([[SORTIE, texteDeSortie(etatsAAuteur(lireEtats()))]])
}

export function* produire() {
  const ids = etatsAAuteur(lireEtats())
  console.log(`gen-etats-a-auteur — ${ids.length} États`)
  yield {
    out: texteDeSortie(ids),
    path: SORTIE,
    staleMsg: `gen-etats-a-auteur — ${SORTIE} est PÉRIMÉ (diverge de src/data/etats.json).`,
    rerunMsg: '  → relancer `npm run gen`.',
  }
}

if (import.meta.main) await lancerDepuisCLI(import.meta, produire)
