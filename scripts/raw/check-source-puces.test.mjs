// Banc de la garde `check-source-puces` (node --test, joué par `npm run test:raw`). Le détecteur est
// PUR au grain du chapitre : il MORD sur des chapitres SYNTHÉTIQUES, et la CONTRE-ÉPREUVE — une
// liste réellement numérotée `0`, `1`, `2` — ne mord pas. Le corpus entier est sans site.
// Aucun livre n'est nommé ici : le corpus se prend au REGISTRE (`BOOKS`), jamais par un dossier écrit.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sitesDuChapitre, scanAllBooks, scanBookDir, jetonDeLigne, refDeSuite } from './check-source-puces.mjs'
import { BOOKS } from './_lib.mjs'
import { avecLivresForges } from './lib/livreForge.testkit.mjs'
import { violationsDuLecteur } from '../source/porteDuSource.mjs'

const FICHIER = 'Source/Livre/01 - Fixture.md'
const refs = (lignes) => sitesDuChapitre(lignes.join('\n'), FICHIER).map((s) => s.ref)

test('MORSURE : deux items consécutifs ouverts par le MÊME jeton sont UN site', () => {
  assert.deepEqual(refs(['- 0 Act with honour.', '- 0 Obey all orders.']), ['« 0 » :: act with honour.'])
})

test('MORSURE : le marqueur `- ` est facultatif — l’extraction le perd aussi', () => {
  assert.deepEqual(refs(['0 Act with honour.', '0 Obey all orders.']), ['« 0 » :: act with honour.'])
  // Marqué et non marqué dans la MÊME suite : c'est le jeton qui fait la suite, pas le marqueur.
  assert.deepEqual(refs(['- 0 Act with honour.', '', '0 Obey all orders.']), ['« 0 » :: act with honour.'])
})

test('MORSURE : le jeton n’est écrit nulle part — une puce lue `O`, `Q` ou `•` entre par la même porte', () => {
  for (const jeton of ['O', 'Q', '•', 'h', '0']) {
    assert.deepEqual(
      refs([`- ${jeton} Act with honour.`, `- ${jeton} Obey all orders.`]),
      [`« ${jeton} » :: act with honour.`],
      jeton,
    )
  }
})

test('MORSURE : l’item s’ouvre aussi par une citation, une incise ou un nombre signé', () => {
  for (const contenu of ['« Halte », dit-il.', '(Facultatif) Obey.', '+10 par niveau.']) {
    assert.equal(refs([`- 0 ${contenu}`, `- 0 ${contenu}`]).length, 1, contenu)
  }
})

test('CONTRE-ÉPREUVE : une liste réellement NUMÉROTÉE `0`, `1`, `2` ne mord pas', () => {
  assert.deepEqual(refs(['- 0 Act with honour.', '- 1 Obey all orders.', '- 2 Preserve the weak.']), [])
})

test('CONTRE-ÉPREUVE : un item ISOLÉ ne mord pas — la RÉPÉTITION est le signal', () => {
  assert.deepEqual(refs(['- 0 Act with honour.', 'Un paragraphe.', '- 0 Obey all orders.']), [])
})

test('CONTRE-ÉPREUVE : une liste Markdown NORMALE et une TABLE ne mordent pas', () => {
  assert.deepEqual(refs(['- Act with honour.', '- Obey all orders.']), [])
  assert.deepEqual(refs(['| 0 | Acid |', '| 0 | Cold |']), [])
  assert.deepEqual(refs(['# Titre', '# Titre']), [])
  assert.deepEqual(refs(['> Citation une', '> Citation deux']), [])
})

test('CONTRE-ÉPREUVE : la PROSE dont le premier mot fait une lettre ne mord pas', () => {
  // `A travelling tutor…` / `A caravan of dwarfs…` : le jeton serait `A`, mais ce qui suit est la
  // suite de la PHRASE, pas l'ouverture d'un item.
  assert.deepEqual(refs(['A travelling tutor sets up shop.', 'A caravan of dwarfs stops off.']), [])
  assert.deepEqual(refs(['- A dry river begins to flow.', '- A polluted well becomes clean.']), [])
  assert.deepEqual(refs(['A Dwarf may be oathsworn.', 'A Karak Ranger may not.']), [], 'article devant un nom à majuscule')
})

test('CONTRE-ÉPREUVE : un NOMBRE devant l’abréviation de son unité ne mord pas, devant un mot il mord', () => {
  assert.deepEqual(refs(['- 5 PX pour avoir trouvé le crâne.', '- 5 PX pour chaque Personnage.']), [])
  assert.equal(refs(['- 0 Wounds', '- 0 Wounds']).length, 1)
})

test('BORNE : un jeton de PONCTUATION OUVRANTE (`Pi`/`Ps`) ouvre une CITATION, pas un item', () => {
  // La page IMPRIME ce signe : le dialogue français en est plein, et il ne se soldera jamais.
  for (const ouvrant of ['«', '“', '‹', '(', '[', '{']) {
    assert.deepEqual(
      refs([`- ${ouvrant} Où vas-tu ? , demandai-je doucement.`, `- ${ouvrant} Ah , dit-il, voilà qui est mieux.`]),
      [],
      ouvrant,
    )
    assert.equal(jetonDeLigne(`- ${ouvrant} Où vas-tu ?`), null, ouvrant)
  }
})

test('CONTRE-ÉPREUVE de la borne : seule la ponctuation OUVRANTE sort, et seulement en position de JETON', () => {
  // La ponctuation FERMANTE n'ouvre rien : elle reste un jeton comme un autre.
  assert.deepEqual(refs(['- » Act with honour.', '- » Obey all orders.']), ['« » » :: act with honour.'])
  // `OUVRE_UN_ITEM` admet `[` en position de CONTENU : les deux positions ne se confondent pas.
  assert.deepEqual(jetonDeLigne('- 0 [Ablaze]'), { jeton: '0', contenu: '[Ablaze]' })
})

test('COUVERTURE DITE : l’item ISOLÉ et la puce INTERNE à une ligne restent INVISIBLES', () => {
  // Une liste d'UN SEUL item à jeton : aucun frère, donc aucune répétition — la garde ne la voit pas.
  assert.deepEqual(refs(['Un paragraphe.', '- 0 Act with honour.', 'Un autre paragraphe.']), [])
  assert.deepEqual(refs(['- 0 Act with honour.']), [])
  // Colonnes de la page effondrées par l'extraction : le jeton n'OUVRE pas la ligne.
  assert.deepEqual(refs(['- *Ablaze* 0 *Besmirched*', '- *Bleeding* 0 *Blinded*']), [])
})

test('une ligne VIDE ne rompt pas la suite, toute autre ligne la rompt', () => {
  assert.deepEqual(refs(['- 0 Act with honour.', '', '- 0 Obey all orders.']), ['« 0 » :: act with honour.'])
  assert.deepEqual(refs(['- 0 Act with honour.', '## Titre', '- 0 Obey all orders.']), [])
})

test('jetonDeLigne : le jeton d’UN caractère et son contenu, ou rien', () => {
  assert.deepEqual(jetonDeLigne('- 0 **Gold:** The rulers'), { jeton: '0', contenu: '**Gold:** The rulers' })
  assert.deepEqual(jetonDeLigne('  0 Act'), { jeton: '0', contenu: 'Act' })
  assert.equal(jetonDeLigne('- 0 '), null, 'un jeton sans contenu n’est pas un item')
  assert.equal(jetonDeLigne('- **Gold:** The rulers'), null)
  assert.equal(jetonDeLigne(''), null)
})

test('la RÉF porte du CONTENU, jamais une position — un paragraphe inséré ne la bouge pas', () => {
  const suite = ['- 0 **Gold:** The rulers of society.', '- 0 **Silver:** Skilled professionals.']
  assert.deepEqual(refs(suite), refs(['Un paragraphe de plus.', '', ...suite]))
  // La réf NORMALISE l'habillage : la même ligne dégrassie garde sa clé.
  assert.equal(refDeSuite('0', '**Gold:** The rulers'), refDeSuite('0', 'Gold: The rulers'))
})

// Le livre d'un dossier se lit au REGISTRE : le premier livre de `BOOKS` prête son dossier, les chapitres sont forgés.
const [[, DIR_FORGE], [, DIR_FORGE_2]] = BOOKS
const LISTE_FORGEE = '- O Premier item\n- O Second item\n'

test('scanBookDir : le `fichier` d’un site est le chapitre extrait, en POSIX depuis la racine du dépôt, au livre lu par le lecteur reçu', () => avecLivresForges({
  [DIR_FORGE]: { '00 - Index.md': '# Index\n', '01 - Forge.md': LISTE_FORGEE, 'notes.md': LISTE_FORGEE },
}, (lecteur) => {
  const posix = DIR_FORGE.split('\\').join('/')
  assert.deepEqual(scanBookDir(DIR_FORGE, lecteur).map((s) => s.fichier), [`${posix}/01 - Forge.md`], 'un fichier hors extraction n’est pas jugé')
  assert.deepEqual(scanBookDir('Source/Dossier hors registre', lecteur), [], 'un dossier d’aucun livre ne rend rien')
}))

test('scanAllBooks : agrège les livres de `books`, dans leur ordre, au lecteur reçu', () => avecLivresForges({
  [DIR_FORGE]: { '01 - Forge.md': LISTE_FORGEE },
  [DIR_FORGE_2]: { '02 - Forge.md': LISTE_FORGEE },
}, (lecteur) => {
  const fichiers = (books) => scanAllBooks(books, lecteur).map((s) => s.fichier.slice(s.fichier.lastIndexOf('/') + 1))
  assert.deepEqual(fichiers(BOOKS.slice(0, 2)), ['01 - Forge.md', '02 - Forge.md'])
  assert.deepEqual(fichiers(BOOKS.slice(0, 2).reverse()), ['02 - Forge.md', '01 - Forge.md'])
}))

// Les propriétés de TOUT le corpus se jugent dans la porte du Source (`violationsDuLecteur`, `porteDuSource.mjs`) :
// l'invariant reçoit le lecteur de tous les livres extraits et ne rend que ses écarts.

test('le corpus entier : aucune puce lue comme un jeton', () => {
  assert.deepEqual(violationsDuLecteur((lecteur) => scanAllBooks(BOOKS, lecteur).map((s) => `${s.fichier} — ${s.ref}`)), [])
})
