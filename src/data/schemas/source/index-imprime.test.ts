// Banc de l'index imprimé (#1887, lot 7) : ses règles sur des fixtures forgées, et ses INVARIANTS sur chaque index
// imprimé du corpus, lu par la porte du Source (#5573) ; les comptes s'impriment, jamais assertés.
import { describe, it, expect } from 'vitest';
import { parseChapitre, titreDuFichier } from './decoupe/chapitre.ts';
import { MOTIFS_D_INDEX_IMPRIME, lireIndexImprime, type EntreeDIndexImprime } from './index-imprime.ts';
import { estLivreExtrait } from './livre-extrait.ts';
import { MOTIFS_DE_RENVOI, indexerLivre, resoudreRenvoi, type LivreIndexe } from './renvoi.ts';
import { books } from '../../index.ts';
import { violationsDesLivres } from '../../../../scripts/source/porteDuSource.mjs';

/** Une page d'une entrée résolue comme un renvoi dont la clause et la phrase sont le terme. */
const resoudre = (e: EntreeDIndexImprime, page: number, dans: LivreIndexe) =>
  resoudreRenvoi(dans, { folio: page, fin: null, debut: 0, clause: e.terme, phrase: e.terme });

describe('lireIndexImprime — règles sur fixtures', () => {
  const lire = (lignes: string[]) => lireIndexImprime(lignes.join('\n'), 'VO');

  it('une ligne d’en-tête porte des entrées ; une lettre seule est un en-tête ; un terme replié se ferme par-delà le séparateur', () => {
    expect(lire(['| A | Armour Repels the Winds |', '|---|---|', '| Ablaze (Condition) 185 | (of Magic) 237 |'])).toEqual([
      { terme: 'Ablaze', qualificatif: 'Condition', pages: [185], ligne: 3, fin: 3 },
      { terme: 'Armour Repels the Winds (of Magic)', pages: [237], ligne: 1, fin: 3 },
    ]);
  });

  it('une première cellule vide ne porte rien ; une ancre de folio est retirée ; une page collée au qualificatif est lue', () => {
    expect(lire(['<span id="page-1-0" data-folio="2"></span>| | Halfling (as NPC) 319 |', '| Witness (Miracle)229 | |'])).toEqual([
      { terme: 'Halfling (as NPC)', pages: [319], ligne: 1, fin: 1 },
      { terme: 'Witness', qualificatif: 'Miracle', pages: [229], ligne: 2, fin: 2 },
    ]);
  });

  it('qualificatif nu : « X Skill » sans parenthèses donne `{ terme: X, qualificatif: Skill }` ; une parenthèse finale qualifiante prime', () => {
    expect(lire(['| Art Skill 111 | Using the Heal Skill 170 |', '| Skill 3 | Lore (Skill) 112 |'])).toEqual([
      { terme: 'Art', qualificatif: 'Skill', pages: [111], ligne: 1, fin: 1 },
      { terme: 'Using the Heal', qualificatif: 'Skill', pages: [170], ligne: 1, fin: 1 },
      { terme: 'Skill', pages: [3], ligne: 2, fin: 2 },
      { terme: 'Lore', qualificatif: 'Skill', pages: [112], ligne: 2, fin: 2 },
    ]);
  });

  it('VF : l’article entre parenthèses reste au terme, l’intertitre d’une colonne ne porte rien, une liste à puces se lit comme une table', () => {
    const vf = (lignes: string[]) => lireIndexImprime(lignes.join('\n'), 'VF');
    expect(vf(["| Aile ouest (L')35 | PNJ |", '| | Abbesse Mathild102 |', '| Golthog31, 122 | |'])).toEqual([
      { terme: "Aile ouest (L')", pages: [35], ligne: 1, fin: 1 },
      { terme: 'Abbesse Mathild', pages: [102], ligne: 2, fin: 2 },
      { terme: 'Golthog', pages: [31, 122], ligne: 3, fin: 3 },
    ]);
    expect(vf(['#### A', '', '- Aiguillon 32', '- Armes du Forestier, Aux 109'])).toEqual([
      { terme: 'Aiguillon', pages: [32], ligne: 3, fin: 3 },
      { terme: 'Armes du Forestier, Aux', pages: [109], ligne: 4, fin: 4 },
    ]);
  });

  it('une langue sans motifs, ou un terme replié sans page, est une erreur', () => {
    expect(() => lireIndexImprime('| Abc 1 |', 'XX')).toThrow(/XX/);
    expect(() => lire(['| A | Beacon of |', '|---|---|', '| Abc 1 | |'])).toThrow(/Beacon of/);
  });
});

/** Le domaine : chaque livre extrait dont la LANGUE a des motifs d'index (`MOTIFS_D_INDEX_IMPRIME`) ; hors d'elle,
 *  `lireIndexImprime` lève par construction. */
const LIVRES_A_MOTIFS = books.filter((b) => estLivreExtrait(b) && b.langue != null && MOTIFS_D_INDEX_IMPRIME[b.langue])
  .map((b) => ({ book: b.id, langue: b.langue as string }));

/** Les violations d'`invariant` sur chaque index imprimé des `cites` (le chapitre de titre « Index », `titreDuFichier`),
 *  lu en entrées et joué contre son livre indexé et les folios que ses ancres portent ; `juges` compte les entrées par
 *  livre à index, pour refuser le vert sur le vide. */
function violationsDesIndex(invariant: (entrees: EntreeDIndexImprime[], livre: LivreIndexe, folios: ReadonlySet<number>) => string[], cites = LIVRES_A_MOTIFS) {
  const juges: Record<string, number> = {};
  const violations = violationsDesLivres(
    (chapitres, [{ book, langue }]) =>
      chapitres.filter((c) => titreDuFichier(c.fichier) === 'Index').flatMap((c) => {
        const entrees = lireIndexImprime(c.texte, langue);
        juges[book] = entrees.length;
        const folios = new Set(chapitres.flatMap((x) => [...x.texte.matchAll(/data-folio="(\d+)"/g)].map((m) => Number(m[1]))));
        return invariant(entrees, indexerLivre(book, langue, chapitres), folios).map((v) => `${c.fichier} ${v}`);
      }),
    { cites },
  );
  return { violations, juges };
}

describe('lireIndexImprime — invariants de chaque index imprimé du corpus (porte du Source)', () => {
  it('invariants : terme non vide, jamais une lettre seule, ligne ≤ fin, toute page portée par un texte ou par l’ancre d’un titre du livre', () => {
    const { violations, juges } = violationsDesIndex((entrees, livre, folios) => entrees.flatMap((e) => [
      ...(e.terme.trim() === '' ? [`l.${e.ligne} : terme vide`] : []),
      ...(/^\p{Lu}$/u.test(e.terme) ? [`l.${e.ligne} : lettre seule « ${e.terme} »`] : []),
      ...(e.ligne > e.fin ? [`l.${e.ligne} : fin l.${e.fin} avant la ligne (${e.terme})`] : []),
      ...e.pages.filter((p) => !livre.parFolio.has(p) && !folios.has(p)).map((p) => `l.${e.ligne} : ${e.terme} p.${p} sans texte au livre`),
    ]));
    console.log(`INDEX IMPRIMÉS — entrées par livre : ${JSON.stringify(juges)}`);
    const vides = LIVRES_A_MOTIFS.filter((l) => l.langue === 'VF' && juges[l.book] === 0).map((l) => l.book);
    expect(vides, 'un index imprimé VF lu sans aucune entrée').toEqual([]);
    expect(Object.keys(juges).length, 'aucun index imprimé jugé : le domaine est vide').toBeGreaterThan(0);
    expect(violations).toEqual([]);
  });
});

describe('resoudreRenvoi — une entrée d’index EST un renvoi', () => {
  it('invariants, sur chaque index imprimé du corpus : jamais `section-phrase` (phrase = clause) ; une cible ssi le niveau est prouvé', () => {
    const n: Record<string, number> = {};
    const { violations, juges } = violationsDesIndex((entrees, livre) => entrees.flatMap((e) => e.pages.flatMap((p) => {
      const r = resoudre(e, p, livre);
      n[r.niveau] = (n[r.niveau] ?? 0) + 1;
      const prouve = ['table', 'section-adjacente', 'section-englobante'].includes(r.niveau);
      return [
        ...(r.niveau === 'section-phrase' ? [`${e.terme} p.${p} : section-phrase`] : []),
        ...((r.cible != null) !== prouve ? [`${e.terme} p.${p} : niveau ${r.niveau}, cible ${r.cible == null ? 'absente' : 'présente'}`] : []),
      ];
    })), LIVRES_A_MOTIFS.filter((l) => MOTIFS_DE_RENVOI[l.langue]));
    console.log(`INDEX IMPRIMÉS — niveaux des pages d’entrée : ${JSON.stringify(n)}`);
    expect(Object.keys(juges), 'aucun index imprimé jugé : le domaine est vide').not.toEqual([]);
    expect(violations).toEqual([]);
  });

  it('une entrée qualifiée se résout par son TERME seul : section-englobante, au folio partagé comme au folio d’un seul fichier', () => {
    const [stealth, art, heal] = lireIndexImprime('| Stealth (Skill) 114 | Art Skill 111 | Using the Heal Skill 170 |', 'VO');
    const fixture = indexerLivre('fixture', 'VO', [
      { fichier: '01 - Skills.md', parse: parseChapitre([
        '# <span id="page-1-0" data-folio="111"></span>**Art (Dex) basic, grouped**', '', 'Create works of art.', '',
        '# <span id="page-2-0" data-folio="114"></span>**Stealth (Ag) basic, grouped**', '', 'Creep unseen.',
      ].join('\n')) },
      { fichier: '02 - Talents.md', parse: parseChapitre([
        '# <span id="page-3-0" data-folio="114"></span>**Shadow**', '', 'Move unheard.', '',
        '# <span id="page-4-0" data-folio="170"></span>**Using the Heal Skill**', '', 'Bind wounds.',
      ].join('\n')) },
    ]);
    const s = resoudre(stealth, 114, fixture);
    expect([s.niveau, s.candidats]).toEqual(['section-englobante', ['01 - Skills.md § Stealth (Ag) basic, grouped']]);
    const a = resoudre(art, 111, fixture);
    expect([a.niveau, a.cible?.parts[0].sec]).toEqual(['section-englobante', 'art-dex-basic-grouped']);
    expect(resoudre(heal, 170, fixture).cible?.parts[0].sec).toBe('using-the-heal-skill');
  });
});
