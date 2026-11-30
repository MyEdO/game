// RÉPARATION des TITRES DE NIVEAU DE CARRIÈRE d'un livre extrait (#5341) : réécrit chaque site que
// le prédicat relève (`lib/titres-de-niveau.mjs#sitesDeTitresDeNiveau`) à sa forme canonique,
// `#### **<titre>**` ou `#### h **<titre>**`, sur tous les `.md` du dossier du livre. Elle ne relève
// rien elle-même.
//
// Règle utilisateur, verbatim (2026-09-20) : « Il est interdit de réécrire le texte. On peut réparer
// le texte s'il est tronqué/mélangé car l'extraction n'est pas parfaite. »
//  — titre seul : la ligne devient la forme canonique, ancres gardées en tête du texte ;
//  — titre SOUDÉ (`**T Compétences :** …`) : la ligne devient trois lignes, le titre canonique, une
//    ligne vide, `**Compétences :** …`.
// REFUS D'ÉCRIRE : le MULTI-ENSEMBLE DES MOTS de chaque fichier, avant contre après, ne perd que les
// `sup` du glyphe `<sup>h</sup>` rendu nu et n'en gagne aucun ; toute ligne hors site reste à l'identique.
//
// Usage : node scripts/raw/reparer-titres-de-niveau.mjs <id du livre> [--apply]
// Sans `--apply`, rend ce qu'il ferait. Idempotent : rejoué sur un livre réparé, il n'écrit rien.
import { writeFileSync } from 'node:fs'
import { livreExtraitDe } from './_lib.mjs'
import { lireDossier } from './check-source-format.mjs'
import { sitesDeTitresDeNiveau } from './lib/titres-de-niveau.mjs'
import { ecartDeMots, motsDe } from './reparer-mobilier.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

/** Le texte réparé d'UN fichier, et ses sites. PUR. */
export function reparer(texte) {
  const sites = sitesDeTitresDeNiveau(texte)
  const parLigne = new Map(sites.map((s) => [s.ligne, s]))
  const out = texte.split('\n').flatMap((l, i) => parLigne.get(i + 1)?.canonique ?? [l])
  return { texte: out.join('\n'), sites }
}

/** Le verdict de fidélité d'un fichier réparé : `null`, ou ce qui cloche. PURE.
 *  Mots : seuls partent les `sup` des glyphes `<sup>h</sup>` des sites (deux par glyphe), aucun ne
 *  s'ajoute. Lignes : hors sites, l'après est l'avant, ligne pour ligne. */
export function infidelite(avant, apres, sites) {
  const { retires, ajoutes } = ecartDeMots(motsDe(avant), motsDe(apres))
  const sups = 2 * sites.filter((s) => s.texte.includes('<sup>h</sup>')).length
  const dit = (m) => [...m].sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)).map(([k, n]) => `${k}×${n}`).join(' ') || '∅'
  if (ajoutes.size) return `mots AJOUTÉS : ${dit(ajoutes)}`
  if (dit(retires) !== dit(new Map(sups ? [['sup', sups]] : []))) return `mots retirés ${dit(retires)} ≠ sup×${sups}`
  const parLigne = new Map(sites.map((s) => [s.ligne, s]))
  const a = avant.split('\n')
  const b = apres.split('\n')
  let j = 0
  for (let i = 0; i < a.length; i += 1) {
    const s = parLigne.get(i + 1)
    if (s) { j += s.canonique.length; continue }
    if (b[j] !== a[i]) return `l.${i + 1} hors site changée : « ${a[i].slice(0, 60)} »`
    j += 1
  }
  return j === b.length ? null : `${b.length - j} ligne(s) de trop après réparation`
}

function main() {
  const [id, ...args] = process.argv.slice(2)
  if (!id) { console.error('usage : node scripts/raw/reparer-titres-de-niveau.mjs <id du livre> [--apply]'); process.exitCode = 2; return }
  const livre = livreExtraitDe(id)
  if (!livre) { console.error(`reparer-titres-de-niveau : aucun livre extrait d'id « ${id} » au registre`); process.exitCode = 2; return }
  const dir = String(livre.dir).split('\\').join('/').replace(/\/$/, '')
  const apply = args.includes('--apply')
  const ecrits = []
  let total = 0
  let bloque = false
  for (const { nom, texte: avant } of lireDossier(dir)) {
    const { texte, sites } = reparer(avant)
    if (!sites.length) continue
    const fichier = `${dir}/${nom}`
    const faute = infidelite(avant, texte, sites)
    if (faute) { console.log(`REFUS ${fichier} : ${faute}`); bloque = true; continue }
    for (const s of sites) console.log(`${fichier}:${s.ligne} ${s.texte.trim().slice(0, 70)} → ${s.canonique.join(' / ').slice(0, 90)}`)
    total += sites.length
    ecrits.push([fichier, texte])
  }
  if (bloque) { console.log('rien n’est écrit : un refus au moins.'); process.exitCode = 1; return }
  if (!apply) { console.log(`${ecrits.length} fichier(s) à réparer, ${total} site(s) — --apply pour écrire`); return }
  for (const [f, t] of ecrits) writeFileSync(f, t)
  console.log(`${ecrits.length} fichier(s) réparé(s), ${total} site(s)`)
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
