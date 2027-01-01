/** Les fonctions PowerShell d'une ligne : leurs paramètres et ce qu'un appel leur lie. */
import { jetonNu } from './enrobeursDeCommande.mjs'

/** Ouverture de substitution `$(` non refermée dans un texte : son solde de parenthèses. */
export const soldeParentheses = (texte) => (texte.match(/\(/g)?.length ?? 0) - (texte.match(/\)/g)?.length ?? 0)

/** Un argument PowerShell CONSTANT : quoté simple, ou sans variable, substitution, splatting, tableau, bloc ni nom de
 *  paramètre (about_Parsing, about_Splatting). */
const constantPowerShell = (j) => j.quote === 'simple' || (!j.substitutions?.length && !/[$@(,{]/.test(j.text) && !j.text.startsWith('-'))
/** Les noms d'un bloc `param(…)` PowerShell, en minuscules, dans l'ordre, ou `null` quand la liaison positionnelle n'est
 *  pas certaine (attribut autre qu'un type, entrée illisible) (about_Functions, about_Functions_Advanced_Parameters). */
function nomsDeParametres(texte) {
  const ouvrante = texte.indexOf('(')
  const fermante = texte.lastIndexOf(')')
  if (ouvrante === -1 || fermante < ouvrante) return null
  const interieur = texte.slice(ouvrante + 1, fermante)
  const entrees = []
  let profondeur = 0
  let courante = ''
  for (const ch of interieur) {
    if ('([{'.includes(ch)) profondeur += 1
    else if (')]}'.includes(ch)) profondeur -= 1
    if (ch === ',' && profondeur === 0) { entrees.push(courante); courante = '' } else courante += ch
  }
  if (courante.trim() !== '') entrees.push(courante)
  const noms = entrees.map((e) => /^\s*(?:\[[\w.]+(?:\[\])?\]\s*)*\$([A-Za-z_]\w*)\s*(?:=.*)?$/s.exec(e)?.[1]?.toLowerCase() ?? null)
  return noms.includes(null) ? null : noms
}
/** Le corps PowerShell `execute` (jetons relus) sans ses attributs ni son bloc `param(…)` de tête, qui n'exécutent rien :
 *  `{ flux, parametres }`, `parametres` = `{ noms, avancee }` (`nomsDeParametres` de l'en-tête `enTete` ou du bloc ;
 *  `avancee` quand un attribut le précède, `$args` n'y étant pas lié), ou `null` si la liaison n'est pas certaine
 *  (about_Functions, about_Functions_CmdletBindingAttribute). */
export function entreeDuCorpsPowerShell(execute, enTete) {
  let k = 0
  const passeSeparateurs = () => { while (execute[k]?.separateur !== undefined) k += 1 }
  passeSeparateurs()
  let avancee = false
  while (execute[k] && jetonNu(execute[k]) && execute[k].text.startsWith('[')) {
    avancee = true
    let solde = 0
    do {
      const t = execute[k].text
      solde += (t.match(/\[/g)?.length ?? 0) - (t.match(/\]/g)?.length ?? 0)
      k += 1
    } while (solde > 0 && k < execute.length)
    passeSeparateurs()
  }
  let texte = enTete
  if (execute[k] && jetonNu(execute[k]) && /^param(?:\(|$)/i.test(execute[k].text)) {
    texte = execute[k].text
    let solde = soldeParentheses(texte)
    k += 1
    if (solde === 0 && execute[k] && /^\(/.test(execute[k].text)) {
      texte += execute[k].text
      solde = soldeParentheses(execute[k].text)
      k += 1
    }
    while (solde > 0 && k < execute.length) {
      texte += ' ' + execute[k].text
      solde += soldeParentheses(execute[k].text)
      k += 1
    }
  }
  const noms = texte ? nomsDeParametres(texte) : []
  return { flux: execute.slice(k), parametres: noms === null ? null : { noms, avancee } }
}
/** Le corps de la `fonction` PowerShell, ses paramètres et `$args` liés aux `args` de l'appel quand c'est CERTAIN : un
 *  jeton entier `$nom`, `"$nom"`, `$args[n]`, `$args` (un seul argument restant : plusieurs font un tableau), `@args` (les
 *  arguments restants, un par mot) et `@PSBoundParameters` (`-nom valeur` par paramètre lié) ; les trois derniers hors
 *  bloc imbriqué, qui a les siens. Tous les arguments constants (`constantPowerShell`), le nom jamais réaffecté dans le
 *  corps. Sinon le corps tel quel (about_Functions, about_Automatic_Variables, about_Splatting). PUR. */
export function lierArgumentsPowerShell({ flux, parametres }, args) {
  if (parametres === null || args.length === 0 || !args.every(constantPowerShell)) return flux
  const valeurs = new Map()
  const lies = parametres.noms.flatMap((nom, k) => (args[k] === undefined ? [] : [[nom, args[k]]]))
  for (const [nom, valeur] of lies) valeurs.set('$' + nom, { jetons: [valeur], profond: true })
  valeurs.set('@psboundparameters', { jetons: lies.flatMap(([nom, valeur]) => [{ text: '-' + nom, raw: '-' + nom, op: null }, valeur]), profond: false, nu: true })
  if (!parametres.avancee) {
    const restants = args.slice(parametres.noms.length)
    restants.forEach((a, k) => valeurs.set('$args[' + k + ']', { jetons: [a], profond: false }))
    if (restants.length === 1) valeurs.set('$args', { jetons: restants, profond: false })
    valeurs.set('@args', { jetons: restants, profond: false, nu: true })
  }
  flux.forEach((j, k) => {
    const affecte = /^\(?(\$[A-Za-z_]\w*)\s*(?:[-+*/]?=.*)?$/.exec(j.text)
    const suivant = flux[k + 1]?.text ?? ''
    if (affecte && (j.text.includes('=') || /^[-+*/]?=/.test(suivant) || /^in$/i.test(suivant))) valeurs.delete(affecte[1].toLowerCase())
  })
  let profondeur = 0
  return flux.flatMap((j) => {
    if (j.op === undefined || j.op === null) {
      if (jetonNu(j) && j.text === '{') profondeur += 1
      else if (jetonNu(j) && j.text === '}') profondeur -= 1
    }
    const lie = (j.quote === undefined || j.quote === 'double') && !j.substitutions?.length ? valeurs.get(j.text.toLowerCase()) : undefined
    if (lie === undefined || (!lie.profond && profondeur > 0) || (lie.nu && j.quote !== undefined)) return [j]
    return lie.jetons.map((v) => ({ ...v, substitutions: [], quote: j.quote === 'double' ? 'double' : v.quote }))
  })
}
