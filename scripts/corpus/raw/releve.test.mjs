// Banc du RELEVÉ et du PAQUET (#1887, lot 7) sur le CRB RÉEL : des INVARIANTS (les comptes
// s'impriment) et le RAPPEL de `releve-rappel.json` ; les livres FIXTURE : `scripts/raw/releve.test.mjs`.
// Le CRB se lit dans la porte du Source (`violationsDuLecteur`, `porteDuSource.mjs`) : chaque invariant reçoit le livre
// au relevé, lu à son lecteur, et ne rend que ses écarts.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { ORIGINES, cleDAdresse, livreDuReleve, releve, sortDeLEntree } from '../../raw/releve.mjs'
import { estForte, paquet, passagesDe, releveDesTermes, sectionsDuPaquet, taillesDuPaquet, texteReduit } from '../../raw/paquet.mjs'
import { violationsDuLecteur } from '../../source/porteDuSource.mjs'
import { estErreur, graphieDuFichier, resoudreAdresse } from '../../../src/data/schemas/source/decoupe/chapitre.ts'
import { estSeparateur } from '../../../src/data/schemas/source/decoupe/table.ts'
import { tableTotale } from '../../../src/lib/tableTotale.ts'

const CRB = 'core-rulebook-5e'

/** Les écarts que rend `juger` au CRB prêt au relevé, lu dans la porte du Source. */
const ecartsAuCrb = (juger) => violationsDuLecteur((lecteur) => juger(livreDuReleve(CRB, lecteur)), { cites: [{ book: CRB }] })

const COMPARTIMENTS = ['regle', 'entite', 'ambigus', 'introuvables']

test('#1887 : CRB — chaque page d’entrée d’index tombe dans UN compartiment connu', (t) => {
  const ecarts = ecartsAuCrb((crb) => {
    const fautes = []
    const sorts = {}
    let paires = 0
    for (const e of crb.index) for (const p of e.pages) {
      paires++
      const s = sortDeLEntree(crb, e, p)
      sorts[s.sort] = (sorts[s.sort] ?? 0) + 1
      if (!COMPARTIMENTS.includes(s.sort)) fautes.push(`${e.terme} p.${p} : sort ${s.sort}`)
      if (s.sort === 'ambigus' && s.candidats.length === 0) fautes.push(`${e.terme} p.${p} : un ambigu nomme ses candidats`)
    }
    if (paires === 0) fautes.push('aucune page d’entrée d’index : sonde inerte')
    t.diagnostic(`${crb.index.length} entrées, ${paires} pages : ${JSON.stringify(sorts)}`)
    return fautes
  })
  assert.deepEqual(ecarts, [], ecarts.join('\n'))
})

test('#1887 : CRB — relevé de « poison », « ranged », « advantage » : origines connues, réf à la ligne, jamais `horsRegle`', (t) => {
  const ecarts = ecartsAuCrb((crb) => ['poison', 'ranged', 'advantage'].flatMap((terme) => {
    const r = releve(crb, terme)
    const fautes = [...r.regle, ...r.entite].flatMap((it) => {
      const [f] = it.adresse.parts
      const rang = crb.indexe.chapitres.get(it.fichier).sections.findIndex((s) => s.slug === f.sec && s.occ === f.secOcc)
      return [
        ...(it.origines.length > 0 && it.origines.every((o) => ORIGINES.includes(o)) ? [] : [`${it.ref} : origines ${it.origines}`]),
        ...(it.ref === `${it.adresse.ch} l.${it.ligne}` ? [] : [`${it.ref} : réf hors de sa ligne ${it.ligne}`]),
        ...(crb.natures.get(it.fichier)[rang] === 'horsRegle' ? [`${it.ref} : section horsRegle relevée`] : []),
      ]
    })
    const par = (liste) => tableTotale(ORIGINES, (o) => liste.filter((it) => it.origines.includes(o)).length)
    t.diagnostic(`« ${terme} » : regle ${r.regle.length} ${JSON.stringify(par(r.regle))}, entite ${r.entite.length}, ambigus ${r.ambigus.length}, introuvables ${r.introuvables.length}`)
    return fautes
  }))
  assert.deepEqual(ecarts, [], ecarts.join('\n'))
})

// RAPPEL : `releve-rappel.json` porte, par système, les adresses ATTENDUES qu'un juge a établies au
// Source sous sa `consigne`, sans lancer le relevé. Ensemble POSITIF : la précision s'imprime.
const RAPPEL = JSON.parse(readFileSync(new URL('../../raw/releve-rappel.json', import.meta.url), 'utf8'))

const chapitreDe = (livre, ch) => livre.indexe.chapitres.get([...livre.indexe.chapitres.keys()].find((f) => graphieDuFichier(f) === ch))

for (const [id, { termes }] of Object.entries(RAPPEL.systemes)) {
  test(`#1887 : CRB, forme \`tri\` de « ${id} » — passages sous-chaînes du texte résolu dans l'ordre, sans séparatrice ; section forte entière ; aucune adresse`, (t) => {
    const ecarts = ecartsAuCrb((crb) => {
      const md = paquet(crb, termes, { forme: 'tri' })
      const fautes = /^## (Entités|Ambigus|Introuvables)/m.test(md) ? ['le paquet `tri` porte une section hors `## Règle`'] : []
      for (const it of sectionsDuPaquet(crb, termes)) {
        const r = resoudreAdresse(chapitreDe(crb, it.adresse.ch), it.adresse)
        if (estErreur(r)) {
          fautes.push(`${it.ref} : l'adresse ne résout pas`)
          continue
        }
        if (md.includes(it.adresse.parts[0].sum)) fautes.push(`${it.ref} : aucune adresse dans le paquet`)
        if (estForte(it)) {
          if (!md.includes(`\n\n${r.md}\n\n`)) fautes.push(`${it.ref} : section forte entière`)
          continue
        }
        const passages = passagesDe(crb, it)
        if (passages.length === 0) fautes.push(`${it.ref} : aucun passage`)
        if (!md.includes(`\n\n${texteReduit(crb, it)}\n\n`)) fautes.push(`${it.ref} : passages rendus`)
        let curseur = 0
        for (const p of passages) {
          if (p.debut < curseur || r.md.slice(p.debut, p.fin) !== p.md) fautes.push(`${it.ref} : le passage [${p.debut}, ${p.fin}[ n'est pas une sous-chaîne du texte résolu, dans l'ordre`)
          curseur = p.fin
          if (p.md.split('\n').some((l) => estSeparateur(l))) fautes.push(`${it.ref} : ligne séparatrice dans un passage`)
        }
      }
      t.diagnostic(JSON.stringify(taillesDuPaquet(crb, termes, { forme: 'tri' })))
      return fautes
    })
    assert.deepEqual(ecarts, [], ecarts.join('\n'))
  })
}

for (const [id, { termes, attendus }] of Object.entries(RAPPEL.systemes)) {
  test(`#1887 : rappel « ${id} » — chaque adresse attendue se résout et le relevé de ses termes la rend sous \`regle\``, (t) => {
    const ecarts = ecartsAuCrb((crb) => {
      const perimees = attendus.filter((a) => estErreur(resoudreAdresse(chapitreDe(crb, a.adresse.ch), a.adresse)))
        .map((a) => `attendu périmé, l'adresse ne se résout plus — le juge la réétablit au Source : ${a.ref} ${a.titre}`)
      const { regle } = releveDesTermes(crb, termes)
      const rendues = new Set(regle.map((it) => cleDAdresse(it.adresse)))
      const manquantes = attendus.filter((a) => !rendues.has(cleDAdresse(a.adresse)))
        .map((a) => `rappel < 100 %, attendue non rendue : ${a.ref} ${a.titre} — « ${a.preuve} »`)
      t.diagnostic(`précision : ${attendus.length} attendues sur ${regle.length} sections de règle relevées`)
      return [...perimees, ...manquantes]
    })
    assert.deepEqual(ecarts, [], ecarts.join('\n'))
  })
}
