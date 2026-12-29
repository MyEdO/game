/**
 * Garde « la page déclarée porte la LIGNE citée » (#1318, #6140).
 *
 * QUESTION : chaque `source: {book, page}` de `src/data/*.json` (A) nomme-t-elle ce qui prouve sa page (B), et cette
 * preuve tombe-t-elle sous le folio déclaré (C) ? Une entrée se cite deux fois, par sa page imprimée et par une ligne de
 * l'extraction (`source.note`, le champ `ref` frère, la `note` de chaque item `alsoIn[i]`) ; l'ancre `data-folio` qui
 * gouverne la ligne citée EST la page. Sans ancre dans tout le chapitre, la page se juge à la plage de pages du PDF que
 * dit sa première ligne.
 *
 * PRIMITIVE : `auditDataDir` (`scripts/guards/lib/folioLineAlign.mjs`), jouée dans la porte du Source
 * (`violationsDuLecteur`).
 *
 * PÉRIMÈTRE : toutes les entrées sourcées, sans stock ni plafond. Une entrée d'un livre extrait se prouve par sa ligne,
 * par l'illustration de sa page (`l’illustration p.N`) ou par sa prose, que juge `book-source-integrity.test.ts`.
 *
 * ANGLES MORTS : un livre sans extraction (sans `dir` à `books.json`) n'a aucune ligne à citer ; un volume cité par son
 * dossier et une illustration sont nommés, pas mesurés ; la garde ne lit pas le texte de la ligne citée.
 */
import { describe, it, expect } from 'vitest';
import { auditAlignment, auditDataDir, citedEntries, entreesSansPreuve } from '../../scripts/guards/lib/folioLineAlign.mjs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';

describe('la page déclarée porte la ligne citée (#1318)', () => {
  const [{ violations, ignored, sansPreuve }] = violationsDuLecteur((lecteur) => [auditDataDir(__dirname, lecteur)]);

  it('aucune page déclarée ne contredit la ligne citée', () => {
    expect(
      violations.map((v) => `${v.key} : « ${v.cite} » tombe sous le folio ${v.folio}, la page déclarée est ${v.page}`),
      'Relever le passage au `Source/` et corriger celle des deux qui ment',
    ).toEqual([]);
  });

  it('toute ligne citée du livre déclaré est jugeable', () => {
    expect(
      ignored.filter((i) => i.reason !== 'hors-forme').map((i) => `${i.key} : « ${i.cite} », ${i.reason}`),
      'Citer une ligne que ses ancres encadrent, ou poser l’ancre qui manque au chapitre',
    ).toEqual([]);
  });

  it('toute entrée d’un livre extrait nomme ce qui prouve sa page', () => {
    expect(
      sansPreuve.map((e) => `${e.key} (${e.book} p.${e.page})`),
      'Citer la ligne du livre dans `source.note` (`<SIGLE> <chapitre> l.<ligne>`)',
    ).toEqual([]);
  });
});

/** Registre FIXTURE à livres inventés : le chapitre 8 de ALF met sa ligne 3 sous le folio 102, sa ligne 6 sous le 104 ;
 *  le chapitre 16 de BTA, ses lignes 2 et 3 sous le 157. */
const chapitres: Record<string, string[]> = {
  'ALF|8': ['', '<span data-folio="102"></span>', 'Infectée', '<span data-folio="103"></span>', '<span data-folio="104"></span>', 'Infectée (suite)', '<span data-folio="105"></span>'],
  'BTA|16': ['<span data-folio="157"></span>', 'Malepierre', 'Malepierre (suite)', '<span data-folio="158"></span>'],
};
const abbrOf = (book: string) => ({ 'livre-alpha': 'ALF', 'livre-beta': 'BTA' })[book];
/** Réf de FIXTURE construite, jamais écrite en graphie canonique (patron `fixtureRef` de `src/raw-ref-integrity.test.ts`). */
const fixtureRef = (abbr: string, ch: string, line: number): string => [abbr, ch, `l.${line}`].join(' ');

describe('les items `alsoIn[]` cités à la ligne entrent dans la même mesure (#5330)', () => {
  const mesure = (data: unknown) =>
    auditAlignment(citedEntries(data, 'qualities.json'), abbrOf, (abbr, ch) => chapitres[`${abbr}|${ch}`] ?? null);

  it('un item `alsoIn` à folio faux est nommé à son site `<id>.alsoIn[i]`, avec la citation et les deux folios', () => {
    const { violations } = mesure([{
      id: 'infecte',
      alsoIn: [{ book: 'livre-alpha', page: 102, note: fixtureRef('ALF', '08', 3) }, { book: 'livre-alpha', page: 102, note: fixtureRef('ALF', '08', 6) }],
    }]);
    expect(violations).toEqual([{
      key: 'qualities.json#infecte.alsoIn[1]', file: 'qualities.json', id: 'infecte.alsoIn[1]',
      cite: fixtureRef('ALF', '08', 6), page: 102, folio: 104,
    }]);
  });

  it('une note à DEUX réfs donne deux citations jugées, alignées sur le folio de l’item', () => {
    const { scanned, violations, ignored } = mesure([{
      id: 'malepierre',
      alsoIn: [{ book: 'livre-beta', page: 157, note: `${fixtureRef('BTA', '16', 2)} ; ${fixtureRef('BTA', '16', 3)}` }],
    }]);
    expect({ scanned, violations, ignored }).toEqual({ scanned: 2, violations: [], ignored: [] });
  });
});

describe('une entrée d’un livre extrait nomme ce qui prouve sa page (#6140)', () => {
  const sansPreuve = (entree: Record<string, unknown>) =>
    entreesSansPreuve([{ id: 'sonde', ...entree }], 'forge.json', abbrOf).map((e) => e.key);
  const source = (note?: string, book = 'livre-alpha') => ({ source: { book, page: 102, ...(note ? { note } : {}) } });

  it.each([
    ['sans note', source()],
    ['la ligne d’un autre livre', source(fixtureRef('BTA', '16', 2))],
    ['une section sans ligne', source('ch.8 « Infectée »')],
    ['l’illustration d’une autre page', source('d’après l’illustration p.103')],
  ])('%s ne prouve rien', (_, entree) => {
    expect(sansPreuve(entree)).toEqual(['forge.json#sonde']);
  });

  it.each([
    ['la ligne de son livre', source(`« Infectée » ; ${fixtureRef('ALF', '08', 3)}`)],
    ['la ligne d’un autre volume de son livre, par son dossier', source(fixtureRef('LIVRES_ALF_Annexe', '03', 12))],
    ['l’illustration de sa page', source('d’après l’illustration p.102')],
    ['le champ `ref` frère', { ...source(), ref: fixtureRef('ALF', '08', 3) }],
    ['sa prose, jugée à part', { ...source(), desc: 'Une prose.' }],
    ['un livre sans extraction', source(undefined, 'livre-sans-extraction')],
  ])('%s suffit', (_, entree) => {
    expect(sansPreuve(entree)).toEqual([]);
  });
});
