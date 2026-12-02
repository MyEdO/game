import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  attestationsDe,
  ecartDuSite,
  fluxDesLignes,
  formeImprimee,
  gesteDe,
  infidelite,
  localiser,
  pageDuSite,
  reecrire,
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
    gesteDe({ famille: 'espace-ponctuation', verdict: 'espace', jeton: 'à!', colonne: 18 }),
  ]
  assert.equal(reecrire(ligne, gestes), 'Il est peut-être là !')
  assert.equal(reecrire('Il est sac-rée', [gesteDe({ famille: 'compose-soude', verdict: 'coupure-attestee', jeton: 'sac-rée', colonne: 7, imprime: formeImprimee('sac-rée', 'sacrée') })]), 'Il est sacrée')
  assert.equal(reecrire('autre', [{ col: 0, ancien: 'xx', nouveau: 'x-x' }]), null)
  assert.equal(gesteDe({ famille: 'espace-ponctuation', verdict: 'colle', jeton: 'à!', colonne: 18 }), null)
  assert.equal(formeImprimee('Êtesvous', 'êtes-vous'), 'Êtes-vous')
  assert.deepEqual(ecartDuSite({ jeton: '«L', colonne: 4 }), { cote: 'droite', insere: 5 })
  assert.deepEqual(ecartDuSite({ jeton: ':«', colonne: 3 }), { cote: 'droite', insere: 4 })
  assert.deepEqual(ecartDuSite({ jeton: 'e**:', colonne: 6 }), { cote: 'gauche', insere: 6 })
  assert.equal(reecrire('Il est là!', [gesteDe({ famille: 'espace-ponctuation', verdict: 'espace', jeton: 'à!', colonne: 8 })]), null)
  const guillemet = [
    gesteDe({ famille: 'espace-ponctuation', verdict: 'espace', jeton: '«p', colonne: 0 }),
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
