// RÉPARATION des PROFILS À PLAT d'un livre extrait (#7482) : un bloc de statistiques dont l'extraction a
// soudé la rangée d'en-têtes (`M WS BS S T I Ag Dex Int WP Fel W`, `M CC CT F E I Ag Dex Int FM Soc B`) et les douze valeurs en une suite de mots,
// sur une ligne ou deux, le nom du porteur devant et ses rubriques derrière. Chaque profil redevient :
//  — le nom du porteur en titre (son niveau s'il en a un, `####` sinon), rien s'il n'est pas sur la ligne ;
//    un texte soudé devant le gras qui porte ce nom reste un paragraphe, avant le titre ;
//  — sa table, en-têtes tels qu'imprimés (`AG DEX INT` compris) et valeurs telles quelles ;
//  — la suite de la ligne, gras compris.
// Règle utilisateur, verbatim (2026-09-20) : « Il est interdit de réécrire le texte. On peut réparer
// le texte s'il est tronqué/mélangé car l'extraction n'est pas parfaite. »
// REFUS, profil par profil, en le nommant : un compte de valeurs autre que douze (une case vide au PDF n'a
// laissé aucune trace, sa colonne est inconnue), un texte qui n'est pas un nom devant les en-têtes. Le
// profil refusé reste tel quel, les autres s'écrivent, et l'outil sort en 1. REFUS D'ÉCRIRE un fichier dont
// le MULTI-ENSEMBLE DE MOTS change.
//
// Usage : node scripts/raw/reparer-profils.mjs <clé du livre> [--apply]
// Sans `--apply`, rend ce qu'il ferait. Idempotent : une table n'est plus un profil à plat.
import { writeFileSync } from 'node:fs'
import { livreExtraitDe } from './_lib.mjs'
import { cheminDe, lireDossier } from './check-source-format.mjs'
import { ecartDeMots, motsDe } from './reparer-mobilier.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'
import { EN_TETES_DE_SCHEMA, lignesDeSchema } from './lib/schema-de-progression.mjs'
import { estLigneDeTable } from '../../src/data/schemas/source/decoupe/bloc.ts'

const COLONNES = 12
const ANCRES = /<span[^>]*>\s*<\/span>/g
/** Les douze en-têtes à plat, casse indifférente : `M`, les dix d'un schéma de progression, `W` ou `B`. */
const EN_TETE = new RegExp(`(?<![\\p{L}\\p{N}])(?:${EN_TETES_DE_SCHEMA.map((e) => ['M', ...e, e[0] === 'WS' ? 'W' : 'B'].join('\\s+')).join('|')})(?![\\p{L}\\p{N}])`, 'iu')
/** Une valeur imprimée : nombre, signe, fraction, parenthèse et appel de note admis (`-1/2`, `1(50)`, `0\*`), ou tiret seul. */
const VALEUR = '(?:[+–−-]?\\d{1,3}(?:/\\d+|\\(\\d+\\))?(?:\\\\\\*|\\*(?!\\*))?(?![\\p{L}\\p{N}])|[–—−-](?=\\s|\\*|$))'
const VALEURS = new RegExp(`^${VALEUR}(?:\\s+${VALEUR})*`, 'u')
/** Un NOM de porteur : un seul run, sans gras intérieur, d'une longueur de titre. */
const NOM = /^[^*|]{1,120}$/

/**
 * Le texte réparé d'UN fichier — PUR.
 * @param {string} texte
 * @returns {{ texte: string, sites: { ligne: number, nom: string }[], refus: string[] }}
 */
export function reparer(texte) {
  const lignes = texte.split('\n')
  const out = []
  const sites = []
  const refus = []
  for (let i = 0; i < lignes.length; i += 1) {
    const nue = lignes[i].replace(ANCRES, '')
    const m = estLigneDeTable(nue) ? null : EN_TETE.exec(nue)
    if (!m) { out.push(lignes[i]); continue }
    const diese = /^\s*(#{1,6})\s/.exec(nue)?.[1]
    const corps = nue.slice(0, m.index).replace(/^\s*#{1,6}\s/, '').replace(/^\s*-\s+(?=\*\*)/, '')
    // Le gras ouvert sur les en-têtes porte le nom ; ce qui le précède est un autre texte.
    const ouvert = (corps.match(/\*\*/g) ?? []).length % 2 === 1 ? corps.lastIndexOf('**') : 0
    const devant = corps.slice(0, ouvert).trim()
    const nom = corps.slice(ouvert).replace(/^[\s*]+|[\s*]+$/g, '')
    // Les valeurs suivent les en-têtes sur leur ligne, ou ouvrent la première ligne non vide d'après.
    let fin = i
    let avant = nue.slice(0, m.index + m[0].length)
    let suite = nue.slice(avant.length)
    if (/^[\s*]*$/.test(suite)) {
      fin += 1
      while (fin < lignes.length && lignes[fin].trim() === '') fin += 1
      avant = ''
      suite = (lignes[fin] ?? '').replace(ANCRES, '').replace(/^\s*#{1,6}\s/, '')
    }
    const tete = /^[\s*]*/.exec(suite)[0]
    const valeurs = VALEURS.exec(suite.slice(tete.length))?.[0] ?? ''
    const cellules = valeurs.split(/\s+/).filter(Boolean)
    const motif = cellules.length !== COLONNES ? `${cellules.length} valeur(s) pour ${COLONNES} colonnes : ${valeurs || '∅'}`
      : nom && !NOM.test(nom) ? 'le texte devant les en-têtes n’est pas un nom' : null
    if (motif) {
      refus.push(`l.${i + 1} « ${nom.slice(0, 80) || 'sans nom sur sa ligne'} » : ${motif}`)
      out.push(lignes[i])
      continue
    }
    // Un gras ouvert avant la fin des valeurs et non refermé court sur la suite : il s'y rouvre.
    const enGras = ((avant + tete).match(/\*\*/g) ?? []).length % 2 === 1
    const reste = suite.slice(tete.length + valeurs.length).trim()
    const apres = !enGras ? reste : reste.startsWith('**') ? reste.slice(2).trim() : `**${reste}`
    const ancres = lignes.slice(i, fin + 1).flatMap((l) => l.match(ANCRES) ?? []).join('')
    const table = lignesDeSchema({ enTetes: m[0].split(/\s+/), marques: cellules })
    if (out.length && out.at(-1).trim()) out.push('')
    if (devant) out.push(devant, '')
    if (nom) out.push(`${diese ?? '####'} ${ancres}**${nom}**`, '', ...table)
    else out.push(ancres + table[0], ...table.slice(1))
    if (apres) out.push('', apres)
    if (lignes[fin + 1]?.trim()) out.push('')
    sites.push({ ligne: i + 1, nom })
    i = fin
  }
  return { texte: out.join('\n'), sites, refus }
}

function main() {
  const [cle, ...args] = process.argv.slice(2)
  if (!cle) { console.error('usage : node scripts/raw/reparer-profils.mjs <clé du livre> [--apply]'); process.exitCode = 2; return }
  const livre = livreExtraitDe(cle)
  if (!livre) { console.error(`reparer-profils : aucun livre extrait de clé « ${cle} »`); process.exitCode = 2; return }
  const dir = cheminDe(livre.dir)
  let fichiers
  try { fichiers = lireDossier(dir) } catch (e) { console.error(`reparer-profils : ${e.message}`); process.exitCode = 2; return }
  const apply = args.includes('--apply')
  let profils = 0
  let refuses = 0
  const ecrits = []
  for (const { nom, texte } of fichiers) {
    const r = reparer(texte)
    for (const x of r.refus) console.log(`REFUS ${dir}/${nom} ${x}`)
    refuses += r.refus.length
    if (!r.sites.length) continue
    const { retires, ajoutes } = ecartDeMots(motsDe(texte), motsDe(r.texte))
    if (retires.size || ajoutes.size) {
      console.log(`REFUS ${dir}/${nom} : mots retirés ${JSON.stringify([...retires])}, ajoutés ${JSON.stringify([...ajoutes])}`)
      refuses += r.sites.length
      continue
    }
    for (const s of r.sites) console.log(`${dir}/${nom}:${s.ligne} ${s.nom || '(sans nom sur sa ligne)'}`)
    profils += r.sites.length
    ecrits.push([`${dir}/${nom}`, r.texte])
  }
  if (apply) for (const [f, t] of ecrits) writeFileSync(f, t)
  console.log(`${cle} : ${profils} profil(s) ${apply ? 'remis' : 'à remettre'} en table dans ${ecrits.length} fichier(s), ${refuses} refus${apply ? '' : ' — --apply pour écrire'}`)
  if (refuses) process.exitCode = 1
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
