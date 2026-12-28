/**
 * Garde de `regles.json` — catalogue des procédures / options de jeu (#392), prose du livre ADRESSÉE
 * au `Source/` (`descRef`, #1887) ; aucune n'est inline (`regles` hors du stock `PROSE_INLINE_TOLEREE`). Le parse (`schema-contract.test.ts`) refuse déjà un `id`, un `label`,
 * une prose (`desc` ou `descRef`) ou une `source.page` absents ; `book-source-integrity.test.ts`, un
 * `source.book` hors `books.json`. Reste ce que l'enveloppe laisse passer : une prose faite de blancs.
 * Le schéma de la famille n'admet que des fragments `blocs` (`fragmentsAdmis`, `schemas/defs/regles/regles.ts`).
 */
import { describe, it, expect } from 'vitest';
import { books, regles } from './index';
import { schema } from './schemas/defs/regles/regles';
import { readFileSync } from 'node:fs';
import { jugerSousCatalogue, parserSousCatalogue } from './schemas/catalogue/references';
import { composer, entreeDe } from './schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX } from './schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from './catalogueDuProcessus';

/** Le fichier tel que sur le disque : l'import JSON le rend matérialisé (`desc` résolue). */
const DISQUE: unknown = JSON.parse(readFileSync(new URL('./regles.json', import.meta.url), 'utf8'));
const LU = jugerSousCatalogue(catalogueDuProcessus(), () => schema.parse(DISQUE));

describe('regles.json — prose non blanche', () => {
  it('chaque entrée rend une prose qui n’est pas faite que de blancs', () => {
    const blanches = regles.filter((r) => (r.desc ?? '').trim().length === 0).map((r) => r.id);
    expect(blanches).toEqual([]);
  });
});

// LDB 18 l.53 ; CRB 038 l.39-53 ; CRB 038 l.72 ; AA 07 l.25-42
describe('Blessures critiques au Codex', () => {
  const fiche = regles.find((r) => r.id === 'blessures-critiques')!;
  function lire(coeur: '4e' | '5e', choix: 'ldb' | 'aa', avecSupplement = true) {
    const cat = composer({
      'regles.json': [fiche], 'reglesOptionnelles.json': REGLES_DES_FLUX,
      ...(avecSupplement ? AUX_ARMES_DE_TEST : {}),
    }, { coeur, regles: { 'combat-aa-blessures': choix } });
    return entreeDe('regles', fiche.id, cat)!;
  }

  it('chaque cœur donne sa procédure et son folio, même si le supplément demandé manque', () => {
    for (const [choix, present] of [['ldb', true], ['aa', false]] as const) {
      const ldb = lire('4e', choix, present);
      expect(ldb.source).toMatchObject({ book: 'livre-de-base', page: 174 });
      expect(ldb.desc).toContain('Lorsque vous subissez une **Blessure Critique**');
      const crb = lire('5e', choix, present);
      expect(crb.source).toMatchObject({ book: 'core-rulebook-5e', page: 171 });
      expect(crb.desc).toContain('inflict two Critical Wounds');
      expect(crb.desc).toContain('Wounds caused in this way do not cause further rolls');
    }
  });

  it('Aux Armes remplace la procédure des deux cœurs quand le supplément est choisi', () => {
    for (const coeur of ['4e', '5e'] as const) {
      const aa = lire(coeur, 'aa');
      expect(aa.source).toMatchObject({ book: 'aux-armes', page: 81 });
      expect(aa.desc).toContain("chaque coup ne peut infliger qu'une seule Blessure Critique");
    }
  });
});

describe('regles.json — adresses à fragments `blocs` seuls', () => {
  const [adressee] = LU.flatMap((e) => (e.descRef === undefined ? [] : [{ ...e, descRef: e.descRef }]));
  const avec = (parts: unknown[]) => [{ ...adressee, descRef: { ...adressee.descRef, parts } }];

  it('le fichier parse, et une entrée adressée par fragment `blocs` aussi', () => {
    expect(parserSousCatalogue(schema, DISQUE, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(schema, avec(adressee.descRef.parts), catalogueDuProcessus()).success).toBe(true);
  });

  it('une entrée dont la prose du livre est recopiée inline (`desc`) est REFUSÉE au parse (V3)', () => {
    const sansAdresse: { descRef?: unknown } = { ...adressee };
    delete sansAdresse.descRef;
    const r = parserSousCatalogue(schema, [{ ...sansAdresse, desc: 'Une prose recopiée du livre.' }], catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toContainEqual(expect.stringMatching(/texte recopié d’un livre extrait/));
  });

  it('une `desc` inline est REFUSÉE au parse même quand le livre cité n’a pas d’extraction (`porteursDeProse`)', () => {
    const sansExtraction = books.find((l) => !l.dir)!;
    const sansAdresse: { descRef?: unknown; source?: object } = { ...adressee };
    delete sansAdresse.descRef;
    const r = parserSousCatalogue(schema, [{ ...sansAdresse, desc: 'Une prose recopiée.', source: { ...sansAdresse.source, book: sansExtraction.id } }], catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message)).toContainEqual(expect.stringMatching(/ce document adresse sa prose au livre, jamais inline/));
  });

  it('une entrée adressée par fragment `cellule` est REFUSÉE au parse, à son `kind`', () => {
    const r = parserSousCatalogue(schema, avec([{ kind: 'cellule', sec: 'difficultes-de-combat', secOcc: 1, row: 'Viser', col: 'Effet', sum: '0123456789abcdef' }]), catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.path.slice(-3).join('.'))).toContain('parts.0.kind');
  });
});

describe('regles.json — un seul libellé par Test nommé', () => {
  const [porteuse] = LU.flatMap((e) => (e.tests?.length ? [{ ...e, tests: e.tests }] : []));

  it('un `test.label` sous une entrée de `tests` est REFUSÉ : le libellé est celui de l’entrée', () => {
    const r = parserSousCatalogue(schema, [{ ...porteuse, tests: porteuse.tests.map((t, i) => (i ? t : { ...t, test: { ...t.test, label: 'Second libellé' } })) }], catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.path.slice(-2).join('.'))).toContain('test.label');
  });

  it('un Test nommé porte la raison d’une valeur que le livre ne nomme pas (`maison`)', () => {
    const maison = 'Difficulté de test : Accessible (+20).';
    const r = parserSousCatalogue(schema, [{ ...porteuse, tests: porteuse.tests.map((t, i) => (i ? t : { ...t, maison })) }], catalogueDuProcessus());
    expect(r.error?.issues ?? []).toEqual([]);
    expect(r.data?.[0]?.tests?.[0]?.maison).toBe(maison);
  });
});
