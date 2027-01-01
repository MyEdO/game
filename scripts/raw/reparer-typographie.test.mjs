import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { sitesComposeSoude, sitesEspaceDeTrop, sitesEspacePonctuation, variantesDe } from '../guards/lib/typographie.mjs'
import { nomPdf } from '../guards/lib/pdfHorsCouture.mjs'
import { livreExtraitDe } from './_lib.mjs'
import {
  ancreDeLigne,
  attestationsDe,
  coupuresSansAttestation,
  ecartDuSite,
  fluxDesLignes,
  formeImprimee,
  gesteDe,
  infidelite,
  lignesIntrouvables,
  localiser,
  pageDuSite,
  reecrire,
  refusDe,
  sansMajoritaire,
  trancher,
  verdictCompose,
  verdictEspace,
} from './reparer-typographie.mjs'

/** Le verdict d'un composé cherché par ses lettres dans des lignes PDF factices. */
function composeDans(lignes, jeton, attestees = new Map()) {
  const f = fluxDesLignes(lignes)
  const debut = f.flux.indexOf(jeton)
  return verdictCompose({ lignes, pos: f.pos, debut, n: jeton.length, attestees })
}

test('composé : trait d’union en milieu de ligne, parties contiguës, coupure tranchée par l’attestation', () => {
  assert.deepEqual(
    [composeDans(['il est peut-être là'], 'peutêtre').verdict, composeDans(['il est peut-être là'], 'peutêtre').imprime],
    ['trait-milieu', 'peut-être'],
  )
  assert.equal(composeDans(['le Doublevue voit'], 'doublevue').verdict, 'soude')
  const coupe = ['il est peut-', 'être là']
  assert.equal(composeDans(coupe, 'peutêtre').verdict, 'indecis')
  const une = composeDans(coupe, 'peutêtre', new Map([['peut-être', 3]]))
  assert.deepEqual([une.verdict, une.imprime], ['coupure-attestee', 'peut-être'])
  const deux = composeDans(coupe, 'peutêtre', new Map([['peut-être', 3], ['peutêtre', 1]]))
  assert.equal(deux.verdict, 'indecis')
  assert.equal(composeDans(['peut être là'], 'peutêtre').verdict, 'indecis')
})

test('attestation : un jeton coupé en fin de ligne ou sa queue n’attestent rien', () => {
  const a = attestationsDe(['un sac-', 'rée chose sacrée', 'la sacrée'])
  assert.equal(a.get('sacrée'), 2)
  assert.equal(a.get('rée'), undefined)
  assert.equal(a.get('sac'), undefined)
})

test('espace : glyphe ou écart large espacé, écart serré collé, entre-deux et bord de ligne indécis', () => {
  assert.equal(verdictEspace({ espace: true, ecart: 0.2 }, 9), 'espace')
  assert.equal(verdictEspace({ espace: false, ecart: 0.9 }, 9), 'espace')
  assert.equal(verdictEspace({ espace: false, ecart: 0.3 }, 9), 'colle')
  assert.equal(verdictEspace({ espace: false, ecart: 0.45 }, 9), 'indecis')
  assert.equal(verdictEspace(null, 9), 'indecis')
})

test('réécriture d’une ligne : insertion d’espace et trait d’union, de droite à gauche', () => {
  const ligne = 'Il est peutêtre là!'
  const gestes = [
    gesteDe({ famille: 'compose-soude', verdict: 'trait-milieu', jeton: 'peutêtre', colonne: 7, imprime: formeImprimee('peutêtre', 'peut-être') }),
    gesteDe({ famille: 'espace-ponctuation', verdict: 'espace', jeton: 'à!', colonne: 18, texte: ligne }),
  ]
  assert.equal(reecrire(ligne, gestes), 'Il est peut-être là !')
  assert.equal(reecrire('Il est sac-rée', [gesteDe({ famille: 'compose-soude', verdict: 'coupure-attestee', jeton: 'sac-rée', colonne: 7, imprime: formeImprimee('sac-rée', 'sacrée') })]), 'Il est sacrée')
  assert.equal(reecrire('autre', [{ col: 0, ancien: 'xx', nouveau: 'x-x' }]), null)
  assert.equal(gesteDe({ famille: 'espace-ponctuation', verdict: 'colle', jeton: 'à!', colonne: 18 }), null)
  assert.equal(formeImprimee('Êtesvous', 'êtes-vous'), 'Êtes-vous')
  assert.deepEqual(ecartDuSite({ jeton: '«L', colonne: 4, texte: 'dit «Lors' }), { cote: 'droite', insere: 5 })
  assert.deepEqual(ecartDuSite({ jeton: ':«', colonne: 3, texte: 'dit:«' }), { cote: 'droite', insere: 4 })
  assert.equal(reecrire('Il est là!', [gesteDe({ famille: 'espace-ponctuation', verdict: 'espace', jeton: 'à!', colonne: 8, texte: 'Il est là!' })]), null)
  const guillemet = [
    gesteDe({ famille: 'espace-ponctuation', verdict: 'espace', jeton: '«p', colonne: 0, texte: '«peutêtre»' }),
    gesteDe({ famille: 'compose-soude', verdict: 'soude', jeton: 'peutêtre', colonne: 1, imprime: 'peut-être' }),
  ]
  assert.equal(reecrire('«peutêtre»', guillemet), '« peut-être»')
  assert.equal(infidelite('a b-c', 'a  bc', { espaces: 1, traits: -1 }), null)
  assert.notEqual(infidelite('a b-c', 'a  bd', { espaces: 1, traits: -1 }), null)
})

test('page d’un site : la dernière ancre au plus tard à sa position', () => {
  const texte = ['<span id="page-4-0"></span>a', 'b <span id="page-5-0"></span>c', 'd'].join('\n')
  assert.equal(pageDuSite(texte, 1, 30), 4)
  assert.equal(pageDuSite(texte, 2, 0), 4)
  assert.equal(pageDuSite(texte, 2, 29), 5)
  assert.equal(pageDuSite(texte, 3, 0), 5)
  assert.equal(pageDuSite('sans ancre', 1, 3), null)
})

test('localisation : la page, puis ±1, puis tout le PDF ; un contexte multiple non résolu est introuvable', () => {
  const flux = new Map([[3, fluxDesLignes(['abc peutêtre def'])], [5, fluxDesLignes(['xyz peutêtre uvw'])]])
  assert.deepEqual(localiser({ gauche: 'xyz', jeton: 'peutêtre', droite: 'uvw' }, flux, 4), { page: 5, debut: 3 })
  assert.deepEqual(localiser({ gauche: 'abc', jeton: 'peutêtre', droite: 'def' }, flux, 9), { page: 3, debut: 3 })
  assert.equal(localiser({ gauche: '', jeton: 'peutêtre', droite: '' }, flux, null), null)
  const ambigu = new Map([
    [4, fluxDesLignes(['zzzzzzzzzzzzaaaaaaaaaaaa peutêtre b', 'aaaaaaaaaaaa peutêtre b'])],
    [5, fluxDesLignes(['yyyyyyyyyyyyaaaaaaaaaaaa peutêtre b'])],
  ])
  assert.equal(localiser({ gauche: 'yyyyyyyyyyyyaaaaaaaaaaaa', jeton: 'peutêtre', droite: 'b' }, ambigu, 4), null)
})

/** La ligne réparée d'un site `espace-ponctuation` prouvé espacé, relevé par son jeton dans la ligne ;
 *  `avant` : l'espace manque avant le signe, qui clôt le jeton. */
function espaceDans(texte, jeton, avant = false) {
  const colonne = texte.indexOf(jeton) + (avant ? jeton.length - 1 : 0)
  return reecrire(texte, [gesteDe({ famille: 'espace-ponctuation', verdict: 'espace', jeton, colonne, texte })])
}

test('espace après un signe suivi d’emphase : la part qui ferme reste au signe, celle qui ouvre passe après l’espace', () => {
  assert.equal(espaceDans('**Compétences :***Chevaucher (Cheval)*, Corps à Corps (Base)', ':***C'), '**Compétences :** *Chevaucher (Cheval)*, Corps à Corps (Base)')
  assert.equal(espaceDans('**Domaine du Feu :***Aqshy* est difficile à invoquer en mer.', ':***A'), '**Domaine du Feu :** *Aqshy* est difficile à invoquer en mer.')
  assert.equal(espaceDans('**Compétences :***Corps à corps (Base)*, Escalade', ':***C'), '**Compétences :** *Corps à corps (Base)*, Escalade')
  assert.equal(
    espaceDans('<span id="page-24-0" data-folio="21"></span>**Exemple :***Astrid, Gottri et Benni se dirigent*', ':***A'),
    '<span id="page-24-0" data-folio="21"></span>**Exemple :** *Astrid, Gottri et Benni se dirigent*',
  )
  assert.equal(espaceDans("— «*T'es qu'un*", '«*T'), "— « *T'es qu'un*")
})

test('espace avant un signe précédé d’emphase : la part qui ferme reste au mot', () => {
  assert.equal(espaceDans('**Talent de ville**: Chance', 'e**:', true), '**Talent de ville** : Chance')
  assert.deepEqual(ecartDuSite({ jeton: 'e**:', colonne: 9, texte: '**Range**:' }), { cote: 'gauche', insere: 9 })
})

test('du site relevé au geste : chaque ligne du rapport rend son geste, l’espace prouvée au PDF insérée au `.md`', () => {
  const md = ['<span id="page-3-0"></span>Le garde dort là! Il ronfle.', 'Le **Veilleur**: il veille ;tard.'].join('\n')
  const sites = sitesEspacePonctuation(md).map((s) => ({ ...s, fichier: 'livre/01 - Garde.md', famille: 'espace-ponctuation', garde: true, texteFichier: md }))
  const colle = { voisin: 'x', espace: false, ecart: 0 }
  const espace = { voisin: 'x', espace: true, ecart: 2 }
  const ligneDuPdf = (y0, texte, cotes) => ({ page: 4, y0, texte, signes: Object.entries(cotes).map(([signe, c]) => ({ i: texte.indexOf(signe), signe, corps: 9, ...c })) })
  const ecarts = [
    ligneDuPdf(500, 'Le garde dort là ! Il ronfle.', { '!': { gauche: espace, droite: espace } }),
    ligneDuPdf(480, 'Le Veilleur : il veille ;tard.', { ':': { gauche: espace, droite: espace }, ';': { gauche: espace, droite: colle } }),
  ]
  const rapport = trancher('livre', null, { sites, pagesL: new Map([[3, ecarts]]), ecartsDe: () => ecarts })
  assert.deepEqual(rapport.map((s) => [s.ligne, s.jeton, s.page, s.verdict]), [[1, 'à!', 4, 'espace'], [2, 'r**:', 4, 'espace'], [2, ';t', 4, 'colle']])
  const lignes = md.split('\n')
  for (const s of rapport) {
    const geste = gesteDe(s)
    if (geste) lignes[s.ligne - 1] = reecrire(lignes[s.ligne - 1], [geste])
  }
  assert.equal(lignes.join('\n'), ['<span id="page-3-0"></span>Le garde dort là ! Il ronfle.', 'Le **Veilleur** : il veille ;tard.'].join('\n'))
})

test('espace de trop : ôtée si le PDF n’en imprime pas ou coupe la ligne là, gardée s’il l’imprime, indécise si ses signes diffèrent', () => {
  const md = ['<span id="page-3-0"></span>**Le garde** , dit-il, dort là.', "La nuit de l' homme (celle ) passe.", 'Le veilleur , las, attend enfin.'].join('\n')
  const sites = sitesEspaceDeTrop(md).map((s) => ({ ...s, fichier: 'livre/01 - Garde.md', famille: 'espace-de-trop', garde: true, texteFichier: md }))
  const ligneDuPdf = (y0, texte, signes = []) => ({ page: 4, y0, texte, signes: signes.map(([i, signe, cotes]) => ({ i, signe, corps: 10, gauche: null, droite: null, ...cotes })) })
  const pdf = [
    ligneDuPdf(500, 'Le garde, dit-il, dort là.', [[8, ',', { gauche: { voisin: 'e', espace: false, ecart: 1.3 } }]]),
    ligneDuPdf(480, 'La nuit de l’'),
    ligneDuPdf(460, 'homme (celle ) passe.', [[13, ')', { gauche: { voisin: 'e', espace: true, ecart: 1.5 } }]]),
    ligneDuPdf(440, 'Le veilleur ; las, attend enfin.'),
  ]
  const rapport = trancher('livre', null, { sites, pagesL: new Map([[3, pdf]]), ecartsDe: () => pdf })
  assert.deepEqual(rapport.map((s) => [s.ligne, s.page, s.verdict]), [[1, 4, 'colle'], [2, 4, 'colle'], [2, 4, 'espace'], [3, 4, 'indecis']])
  const lignes = md.split('\n')
  for (const s of rapport) if (gesteDe(s)) lignes[s.ligne - 1] = reecrire(lignes[s.ligne - 1], [gesteDe(s)])
  assert.deepEqual(lignes.slice(0, 2), ['<span id="page-3-0"></span>**Le garde**, dit-il, dort là.', "La nuit de l'homme (celle ) passe."])
  assert.equal(infidelite(md, lignes.join('\n'), { espaces: -2, traits: 0 }), null)
})

test('ancre d’une ligne de table : les suites d’espaces s’écrivent ` {n}` et l’ancre ne désigne qu’elle', () => {
  const lignes = [
    '| Compétence                    | Talent         |',
    "| Gérer l'inattendu16         | Sang-froid     |",
    "| Gérer l'inattendu17         | Sang-froid     |",
  ]
  const ancre = ancreDeLigne(lignes, 1)
  assert.doesNotMatch(ancre, / {2}/)
  const re = new RegExp(ancre.slice(1, -1))
  assert.deepEqual(lignes.filter((l) => re.test(l)), [lignes[1]])
})

test('refus : un PDF déclaré dont le fichier manque refuse avant tout travail, par le message de pdfRequisDe ; un livre non découpé aussi', () => {
  const racine = mkdtempSync(join(tmpdir(), 'reparer-typographie-refus-'))
  const registre = [{ id: 'livre', abbr: 'LV', dir: join(racine, 'livre'), pdf: nomPdf('Livre') }]
  try {
    const options = { registre, source: () => racine }
    assert.match(refusDe('livre', options), /PDF du livre « livre » introuvable/)
    writeFileSync(join(racine, nomPdf('Livre')), 'PDF factice')
    assert.match(refusDe('livre', options) ?? '(aucun refus)', /livre non découpé/)
    mkdirSync(join(racine, 'livre'))
    writeFileSync(join(racine, 'livre', '01 - Forge.md'), '# Forge')
    assert.equal(refusDe('livre', options), null)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('#7482 : hors du français, la graphie soudée majoritaire au `.md` est candidate, et la coupure attestée la rétablit', () => {
  const md = '<span id="page-3-0"></span>The cartborne guard waits.\n\nA cartborne witch sleeps.\n\nOne cart-borne rider.'
  const variantes = variantesDe([md])
  const jetons = (v) => sitesComposeSoude(md, v).map((s) => s.jeton)
  assert.deepEqual([jetons(variantes), jetons(sansMajoritaire(variantes))], [['cart-borne'], ['cartborne', 'cartborne', 'cart-borne']])
  const pagesL = new Map([[3, ['The cart-', 'borne guard waits.', 'A cart-', 'borne witch sleeps.', 'One cart-borne rider.'].map((texte, i) => ({ texte, y0: 500 - 10 * i }))]])
  const sites = sitesComposeSoude(md, sansMajoritaire(variantes)).map((s) => ({ ...s, fichier: 'x', famille: 'compose-soude', garde: false, texteFichier: md }))
  const rapport = trancher('livre', null, { sites, pagesL })
  assert.deepEqual(rapport.map((s) => [s.verdict, gesteDe(s)?.nouveau ?? null]), [['coupure-attestee', 'cart-borne'], ['coupure-attestee', 'cart-borne'], ['trait-milieu', null]])
})

test('#7482 : une coupure soudée au `.md` se liste si le livre n’atteste aucune de ses variantes', () => {
  const page = (...textes) => textes.map((texte, i) => ({ texte, y0: 500 - 10 * i }))
  const md = ['A nearsilent guard, a cartborne witch and an important rider.']
  const coupees = page('A near-', 'silent guard, a cart-', 'borne witch and an impor-', 'tant rider, un-', 'seen.')
  assert.deepEqual(coupuresSansAttestation(new Map([[6, coupees], [7, page('One cart-borne rider, most important.')]]), md), [{ page: 7, imprime: 'near-silent' }])
})

test('#7482 : une coupure dont une moitié porte déjà un trait d’union ou un chiffre se liste, sauf attestée', () => {
  const page = (...textes) => new Map([[0, textes.map((texte, i) => ({ texte, y0: 500 - 10 * i }))]])
  const md = ['The second-incommand of a 20thcentury guard, sideby-side.']
  const coupees = ['The second-in-', 'command of a 20th-', 'century guard, side-', 'by-side.']
  const listees = (...suite) => coupuresSansAttestation(page(...coupees, ...suite), md).map((c) => c.imprime)
  assert.deepEqual(listees(), ['second-in-command', '20th-century', 'side-by-side'])
  assert.deepEqual(listees('One second-in-command, one 20th-century rider.'), ['side-by-side'])
})

test('#7482 : un site introuvable au PDF est nommé à l’écran', () => {
  const racine = mkdtempSync(join(tmpdir(), 'reparer-typographie-ecran-'))
  try {
    const cle = join(racine, 'livre.json')
    mkdirSync(join(racine, 'livre'))
    writeFileSync(join(racine, 'livre', '01 - Forge.md'), 'A cartborne guard.\n\nOne cart-borne rider.\n')
    writeFileSync(cle, JSON.stringify({ id: 'forge', titre: 'Forge', pdf: nomPdf('factice'), marker: 'marker', decoupe: 'liste.json', dir: 'livre' }))
    const vues = lignesIntrouvables(trancher(cle, livreExtraitDe(cle), { pagesL: new Map([[0, []]]) }))
    assert.equal(vues.length, 2)
    assert.match(vues.join('\n'), /introuvable au PDF : \S*01 - Forge\.md:1 « cartborne »\n.*Forge\.md:3 « cart-borne »/)
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})
