/** Aucun schéma de document ne réécrit une forme de la grammaire. MyEdO/game#1463 */
import { describe, expect, it } from 'vitest';
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { scannerRedeclarations } from '../../scripts/docs/lib/redeclarations.mjs';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));

describe('redéclarations : les schémas des documents composent la grammaire', () => {
  it('les defs composent les formes de la grammaire', () => {
    expect(
      scannerRedeclarations(ROOT),
      'Une forme partagée se déclare dans la grammaire (src/data/schemas/grammaire) et se compose dans les defs.',
    ).toEqual([]);
  });

  /**
   * SPREADS : la grammaire les résout pour signer ses communs (`jetSchema` = `characteristic,difficulty,skill`) ; un
   * littéral de def ne s'apparie que sur ses clés PROPRES. Grammaire réelle copiée ; seul le module de def est posé.
   */
  it('redéclarations : un commun de la grammaire se signe spreads résolus, un littéral de def sur ses seules clés propres', () => {
    const dossier = mkdtempSync(join(tmpdir(), 'structures-spread-'));
    try {
      cpSync(join(ROOT, 'src/data/schemas/grammaire'), join(dossier, 'src/data/schemas/grammaire'), { recursive: true });
      mkdirSync(join(dossier, 'src/data/schemas/defs'), { recursive: true });
      writeFileSync(
        join(dossier, 'src/data/schemas/defs/fixture.ts'),
        [
          'const jet = z.strictObject({ skill: s, characteristic: c, difficulty: d });',
          'const evasion = z.strictObject({ difficulty: d, ...plageSchema.shape });',
          'const rangee = z.strictObject({ ...plageSchema.shape, extra: z.number() });',
          'const recompose = z.strictObject({ ...sujetDuJetSchema.shape, difficulty: d });',
        ].join('\n'),
      );
      expect(
        scannerRedeclarations(dossier).filter((r) => r.def === 'fixture.ts').map((r) => `${r.def}:${r.ligne} | ${r.signature} | ${r.commun}`),
        'le jet re-tapé redéclare `jetSchema` ; `{ difficulty, ...X.shape }` et `{ ...plage, extra }` composent ; le re-tapage réparti est l’angle mort déclaré.',
      ).toEqual(['fixture.ts:1 | characteristic,difficulty,skill | jetSchema']);
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  it('redéclarations : le commun possède la même forme et un kind compatible', () => {
    const dossier = mkdtempSync(join(tmpdir(), 'structures-etiquette-'));
    try {
      mkdirSync(join(dossier, 'src/data/schemas/grammaire'), { recursive: true });
      mkdirSync(join(dossier, 'src/data/schemas/defs'), { recursive: true });
      writeFileSync(
        join(dossier, 'src/data/schemas/grammaire/fixture.ts'),
        [
          'export const conditionSchema = z.lazy(() => z.union([',
          "  z.strictObject({ kind: z.literal('always') }),",
          "  z.strictObject({ kind: z.literal('woundsDealt'), op: compareOpSchema, value: z.number() }),",
          ']));',
          'export const crewTargetSchema = z.union([z.strictObject({ poste: z.literal(true) }), z.strictObject({ role: z.string() })]);',
          "export const scoreSchema = z.strictObject({ kind: z.literal('score'), op: compareOpSchema, value: z.number() });",
          "export const niveauSchema = z.strictObject({ kind: NIVEAU, limit: z.number() });",
        ].join('\n'),
      );
      writeFileSync(
        join(dossier, 'src/data/schemas/defs/fixture.ts'),
        [
          "const doc = document('fixture', famille, { kind: enumNomme(KINDS) }, {}, {});",
          "const portee = z.discriminatedUnion('kind', [z.strictObject({ kind: z.literal('self') })]);",
          "const seuil = z.strictObject({ kind: z.literal('woundsDealt'), op: z.string(), value: z.number() });",
          'const equipage = z.strictObject({ poste: z.literal(true) });',
          'const toujours = z.strictObject({ kind: z.literal(`always`) });',
          'const score = z.strictObject({ kind: z.literal(`score`), op: z.string(), value: z.number() });',
          "const autreMesure = z.strictObject({ kind: z.literal('temperature'), op: z.string(), value: z.number() });",
          'const mesureInconnue = z.strictObject({ kind: z.literal(MESURE), op: z.string(), value: z.number() });',
          'const mesureOuverte = z.strictObject({ kind: z.string(), op: z.string(), value: z.number() });',
          "const niveau = z.strictObject({ kind: z.literal('niveau'), limit: z.number() });",
          "const masque = z.strictObject({ kind: z.literal('temperature'), op: z.string(), value: z.number(), ...charge });",
          "const explicite = z.strictObject({ ...charge, kind: z.literal('temperature'), op: z.string(), value: z.number() });",
          "const calcule = z.strictObject({ kind: z.literal('temperature'), op: z.string(), value: z.number(), [CLE]: z.string() });",
        ].join('\n'),
      );
      expect(
        scannerRedeclarations(dossier).map((r) => `${r.def}:${r.ligne} | ${r.signature} | ${r.commun}`),
        'Un kind inconnu ou susceptible d’être écrasé conserve la correspondance de forme. Deux kinds littéraux distincts définissent deux variantes.',
      ).toEqual([
        'fixture.ts:3 | kind,op,value | conditionSchema',
        'fixture.ts:4 | poste | crewTargetSchema',
        'fixture.ts:5 | kind | conditionSchema',
        'fixture.ts:6 | kind,op,value | scoreSchema',
        'fixture.ts:8 | kind,op,value | conditionSchema',
        'fixture.ts:9 | kind,op,value | conditionSchema',
        'fixture.ts:10 | kind,limit | niveauSchema',
        'fixture.ts:11 | kind,op,value | conditionSchema',
        'fixture.ts:13 | kind,op,value | conditionSchema',
      ]);
    } finally {
      rmSync(dossier, { recursive: true, force: true });
    }
  });

  /**
   * La borne lit `defs-scenes/` (#3012 S4b), et une ÉTIQUETTE nomme une variante : un littéral n'entre dans un
   * concept POSÉ que si chacune de ses étiquettes est admise par un nœud posé du concept ; un concept SANS pose
   * n'est redéclaré que s'il est déclaré plus d'une fois. Contre-épreuves du design, dans `defs-scenes/`.
   */
  it('redéclarations dans `defs-scenes/` : une étiquette nomme une variante, un concept sans pose déclaré une fois est sa définition', () => {
    const NARRATIF = 'z.strictObject({ affaires: x, documents: x, etats: x, indices: x, objets: x, presetsPnj: x })';
    const mesurer = (lignesDuModule: readonly string[]) => {
      const dossier = mkdtempSync(join(tmpdir(), 'structures-scenes-'));
      try {
        cpSync(join(ROOT, 'src/data/schemas/grammaire'), join(dossier, 'src/data/schemas/grammaire'), { recursive: true });
        mkdirSync(join(dossier, 'src/data/schemas/defs-scenes'), { recursive: true });
        writeFileSync(join(dossier, 'src/data/schemas/defs-scenes/fixture.ts'), lignesDuModule.join('\n'));
        return scannerRedeclarations(dossier).map((r) => `${r.def}:${r.ligne} | ${r.concept} | ${r.signature} | ${r.commun}`);
      } finally {
        rmSync(dossier, { recursive: true, force: true });
      }
    };
    expect(
      mesurer([
        'const point = z.strictObject({ x: z.number(), y: z.number() });',
        "const typee = z.strictObject({ id: idDe('skill'), type: z.literal('skill') });",
        "const revele = z.strictObject({ type: z.literal('revealClue'), indiceId: z.string() });",
        "const discredite = z.strictObject({ type: z.literal('discreditClue'), indiceId: z.string() });",
        "const son = z.strictObject({ type: z.literal('playSfx'), id: z.string() });",
        "const sort = z.strictObject({ id: idDe('spell'), type: z.literal('spell') });",
        `const narratifUn = ${NARRATIF};`,
        `const narratifDeux = ${NARRATIF};`,
      ]),
      'un littéral de `defs-scenes/` est vu, `skill` et `revealClue` sont admis par un nœud posé, `spell` par la fabrique `refTypee`, `discreditClue` et `playSfx` ne le sont pas, et deux `formeNarratif` se redéclarent l’un l’autre.',
    ).toEqual([
      'fixture.ts:1 |  | x,y | cell2Schema',
      'fixture.ts:2 | reference | id,type | ',
      'fixture.ts:3 | effet-narratif | indiceId,type | ',
      'fixture.ts:6 | reference | id,type | ',
      'fixture.ts:7 | narratif | affaires,documents,etats,indices,objets,presetsPnj | ',
      'fixture.ts:8 | narratif | affaires,documents,etats,indices,objets,presetsPnj | ',
    ]);
    expect(mesurer([`const narratif = ${NARRATIF};`]), 'le littéral UNIQUE d’un concept sans pose est sa définition, pas une redéclaration.').toEqual([]);
  });
});
