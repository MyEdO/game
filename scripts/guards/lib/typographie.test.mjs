// Banc des prédicats de TYPOGRAPHIE (`typographie.mjs`, #5526 #5536) : le blanchiment à longueur égale,
// la majorité d'un groupe de variantes de mot composé, et les sept motifs d'espace de ponctuation avec
// leurs exclusions.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { blanchir, cleDuJeton, sitesComposeSoude, sitesEspaceDeTrop, sitesEspacePonctuation, variantesDe } from './typographie.mjs'

const espaces = (texte) => sitesEspacePonctuation(texte).map((s) => [s.colonne, s.jeton])
const composes = (texte, corpus = [texte]) => sitesComposeSoude(texte, variantesDe(corpus)).map((s) => [s.ligne, s.colonne, s.jeton, s.majoritaire])

test('blanchir : ancres, URL, cibles de lien et entités deviennent des espaces, à longueur et lignes égales', () => {
  const texte = '<span id="page-3-0" data-folio="1"></span>Voir https://a.fr/x:y\n[lien](<01 - X.md>) &nbsp;<sup>2</sup>'
  const blanc = blanchir(texte)
  assert.equal(blanc.length, texte.length)
  assert.deepEqual(blanc.split('\n').map((l) => l.split(/ +/).filter(Boolean)), [['Voir'], ['[lien', '<sup>2</sup>']])
})

test('cleDuJeton : sans traits d’union, en minuscules', () => {
  assert.equal(cleDuJeton('Peut-Être'), 'peutêtre')
})

test('variantesDe : seuls les groupes d’au moins deux variantes dont une à trait d’union', () => {
  const v = variantesDe(['lui-même luimême Luimême', 'abc ABC sous-sol', 'mort-vivant mort-vivants'])
  assert.deepEqual([...v], [['luimême', new Map([['lui-même', 1], ['luimême', 2]])]])
})

test('variantesDe : un jeton borné par un chiffre ou un trait d’union n’est pas un mot', () => {
  assert.deepEqual([...variantesDe(['coupde-\ncoup-de coupde 3lui-même lui-même2'])], [['coupde', new Map([['coup-de', 1], ['coupde', 1]])]])
})

test('compose-soude : la majoritaire UNIQUE est la forme juste, chaque autre occurrence est un site', () => {
  assert.deepEqual(composes('lui-même et luimême, puis lui-même'), [[1, 12, 'luimême', 'lui-même']])
})

test('compose-soude : à égalité, toutes les occurrences du groupe sont des sites, sans majoritaire', () => {
  assert.deepEqual(composes('peut-être\nluimême ou lui-même'), [[2, 0, 'luimême', null], [2, 11, 'lui-même', null]])
})

test('compose-soude : l’initiale capitale compte avec sa variante en minuscules, et le site garde la graphie écrite', () => {
  assert.deepEqual(composes('Peutêtre, peut-être et peut-être.'), [[1, 0, 'Peutêtre', 'peut-être']])
})

test('compose-soude : une forme COUPÉE minoritaire est un site, la soudée majoritaire non', () => {
  assert.deepEqual(composes('Une sac-rée affaire, sacrée et sacrée.'), [[1, 4, 'sac-rée', 'sacrée']])
})

test('compose-soude : la majorité se lit au corpus donné, le site au seul texte jugé ; une cible de lien n’est pas un mot', () => {
  assert.deepEqual(composes('luimême [x](<lui-même.md>)', ['lui-même', 'lui-même', 'luimême']), [[1, 0, 'luimême', 'lui-même']])
})

test('espace-ponctuation : manque après « (emphase admise)', () => {
  assert.deepEqual(espaces('«Lors « bien » «*Mot* »'), [[0, '«L'], [15, '«*M']])
})

test('espace-ponctuation : manque avant ? ! ; après une lettre ou un chiffre', () => {
  assert.deepEqual(espaces('l’envers!14 Ah? 3; bien ! ?!'), [[8, 's!'], [14, 'h?'], [17, '3;']])
})

test('espace-ponctuation : manque avant » après une lettre, un chiffre, ! ? ou …', () => {
  assert.deepEqual(espaces('« fin» « 3» « oui !» « non…» « ok »'), [[5, 'n»'], [10, '3»'], [19, '!»'], [27, '…»']])
})

test('espace-ponctuation : manque avant : après une lettre, emphase admise', () => {
  assert.deepEqual(espaces('**Note:** et **Voir** : ici'), [[6, 'e:']])
})

test('espace-ponctuation : manque avant : après un chiffre, sauf chiffre:chiffre (heures, cotes)', () => {
  assert.deepEqual(espaces('page 3: à 12:30, cote 3:1'), [[6, '3:']])
})

test('espace-ponctuation : manque avant : ou ; après »', () => {
  assert.deepEqual(espaces('« oui »: et « non »; enfin « ok » :'), [[7, '»:'], [19, '»;']])
})

test('espace-ponctuation : manque APRÈS : ou ;, emphase admise', () => {
  assert.deepEqual(espaces('**Compétences :***Chevaucher*'), [[14, ':***C']])
  assert.deepEqual(espaces('Ombre :« Pas trop ; ;ainsi'), [[6, ':«'], [20, ';a']])
})

test('espace-ponctuation : ni URL, ni ancre, ni cible de lien, ni entité', () => {
  assert.deepEqual(espaces('https://a.fr/x:y <span id="page-4-0"></span>texte [l](mailto:b) &nbsp; &amp;'), [])
})

test('espace-ponctuation : `:` collé des deux côtés rend deux sites à la même colonne, dans l’ordre des motifs', () => {
  assert.deepEqual(sitesEspacePonctuation('a\nmot:mot').map((s) => [s.ligne, s.colonne, s.jeton]), [[2, 3, 't:'], [2, 3, ':m']])
})

const deTrop = (texte) => sitesEspaceDeTrop(texte).map((s) => [s.colonne, s.jeton])

test('espace-de-trop : devant , . et ), emphase admise', () => {
  assert.deepEqual(deTrop('des parasites , puis **Furtif** ) et la fin .'), [[13, 's ,'], [31, 'f** )'], [43, 'n .']])
})

test('espace-de-trop : après une apostrophe d’élision ou (', () => {
  assert.deepEqual(deTrop('Il s\' agit, qu’ un ogre ( Jade)'), [[5, 's\' a'], [15, 'qu’ u'], [25, '( J']])
})

test('espace-de-trop : d’un seul côté d’un trait d’union entre deux mots', () => {
  assert.deepEqual(deTrop('les hommes -bêtes scrupu- leusement'), [[10, 's -b'], [25, 'u- l']])
})

test('espace-de-trop : ni pointillés, ni incise, ni caractéristique négative, ni espace de part et d’autre', () => {
  assert.deepEqual(deTrop('nom . . . ici ; un mot - une incise ; autant de Rounds que -DR ; l\'ogre (Jade), fin.'), [])
})
