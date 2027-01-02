/**
 * Mesure des TROIS canaux par lesquels une entrée de catalogue porte sa mécanique EN DONNÉE, lus aux schémas des catalogues :
 *  - `passive`  — modificateurs de VALEUR en `GameOp[]`, exécutés par `applyOps(target, ops)` ;
 *  - `effects`  — effets DÉCLENCHÉS en `TriggeredEffect[]`, dispatchés par `fireTriggers` ;
 *  - `drapeaux` — `capabilities` / `combat` : prédicats SANS cible, lus par des dispatchers génériques.
 *
 * Un champ ne compte pour un canal que si ce qu'il admet le porte : `effects` d'un sort est un `Flow`, `combat` d'un Groupe
 * d'armes est une étiquette. C'est le schéma qui tranche, pas le nom.
 */
import * as ts from 'typescript/ast'
import { descendre, enfantsDe } from '../../../src/data/schemas/grammaire/descente.ts'

/** Les trois canaux, dans l'ordre de rendu : les noms acceptés, et ce qu'un objet admis par le champ doit porter pour que le
 *  champ compte. */
const CANAUX = [
  { id: 'passive', champs: ['passive'], porte: (forme) => 'op' in forme },
  { id: 'effects', champs: ['effects'], porte: (forme) => 'trigger' in forme },
  { id: 'drapeaux', champs: ['capabilities', 'combat'], porte: () => true },
]

const plat = (s) => s.replace(/\s+/g, ' ').trim()

/** Les champs de l'objet zod `noeud`, chacun à son schéma. */
const champsDe = (noeud) => Object.fromEntries(enfantsDe(noeud).flatMap((e) => (e.cle === undefined ? [] : [[e.cle, e.noeud]])))

/** Les formes d'objet qu'admet `noeud`, au premier objet de chaque branche. */
function formesDe(noeud) {
  const formes = []
  descendre([noeud], ({ noeud: objet, def }) => {
    if (def.type !== 'object') return undefined
    formes.push(champsDe(objet))
    return 'elaguer'
  })
  return formes
}

/**
 * Les porteurs d'au moins un canal : le catalogue, le chemin de l'objet dans son schéma (`''` à la racine), et par canal son
 * champ et les clés qu'il admet. Une op n'est pas un porteur.
 * @param {readonly { file: string, schema: unknown }[]} defs les catalogues à lire
 * @returns {{ file: string, chemin: string, canaux: Record<string, { champ: string, cles: string[] }> }[]}
 */
export function mesurerCanaux(defs) {
  return defs.flatMap(({ file, schema }) => {
    const porteurs = []
    descendre([schema], ({ noeud, def, path }) => {
      if (def.type !== 'object') return undefined
      const forme = champsDe(noeud)
      if ('op' in forme) return 'elaguer'
      const canaux = {}
      for (const { id, champs, porte } of CANAUX) for (const champ of champs) {
        const formes = champ in forme ? formesDe(forme[champ]).filter(porte) : []
        if (formes.length) canaux[id] = { champ, cles: [...new Set(formes.flatMap(Object.keys))] }
      }
      if (Object.keys(canaux).length) porteurs.push({ file, chemin: path, canaux })
      return undefined
    })
    return porteurs
  })
}

/** Le schéma `S` qu'un alias de type infère (`type X = z.infer<typeof S>` ou `z.output<typeof S>`), ou `null`. */
export function schemaInfere(alias, sf) {
  return /^z\.(?:infer|output)<typeof (\w+)>$/.exec(plat(alias.type.getText(sf)))?.[1] ?? null
}

/** Les champs de l'objet zod (`z.strictObject({…})` ou `z.object({…})`, le premier atteint) que déclare la constante
 *  `nom` de `sf`, ou `null` quand `sf` ne la déclare pas ainsi. */
export function champsDuSchemaObjet(sf, nom) {
  let champs = null
  const objet = (n) => {
    if (champs) return
    if (ts.isCallExpression(n) && /^z\.(strictObject|object)$/.test(n.expression.getText(sf)) && n.arguments[0] && ts.isObjectLiteralExpression(n.arguments[0])) {
      champs = n.arguments[0].properties.flatMap((p) => (p.name ? [p.name.getText(sf)] : []))
      return
    }
    n.forEachChild(objet)
  }
  const visite = (n) => {
    if (champs) return
    if (ts.isVariableDeclaration(n) && ts.isIdentifier(n.name) && n.name.text === nom && n.initializer) objet(n.initializer)
    else n.forEachChild(visite)
  }
  sf.forEachChild(visite)
  return champs
}
