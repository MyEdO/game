/**
 * Garde de `regles.json` — catalogue des procédures / options de jeu (#392), prose du livre ADRESSÉE
 * au `Source/` (`descRef`, #1887) ; aucune n'est inline (`regles` hors du stock `PROSE_INLINE_TOLEREE`). Le parse (`schema-contract.test.ts`) refuse déjà un `id`, un `label`,
 * une prose (`desc` ou `descRef`) ou une `source.page` absents ; `book-source-integrity.test.ts`, un
 * `source.book` hors `books.json`. Reste ce que l'enveloppe laisse passer : une prose faite de blancs.
 * Le schéma de la famille n'admet que des fragments `blocs` (`fragmentsAdmis`, `schemas/defs/regles.ts`).
 */
import { describe, it, expect } from 'vitest';
import { books, regles } from './index';
import { schema } from './schemas/defs/regles';
import { readFileSync } from 'node:fs';
import { jugerSousCatalogue, parserSousCatalogue } from './schemas/catalogue/references';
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
});
