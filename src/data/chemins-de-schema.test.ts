/**
 * CHEMINS DE SCHÉMA (`scripts/guards/lib/cheminsDeSchema.mts`) : le nom d'un document, la clé d'un nœud, les points
 * conjoints et l'état d'un chemin, que lit le plancher `FEUILLES_D_ID` de la porte des comptes.
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { enfantsDe } from './schemas/grammaire/descente';
import { refDEtatSchema } from './schemas/grammaire/mecanique/valeursDOp';
import { idDe, ref } from './schemas/grammaire/ref';
import type { SchemaDef } from './schemas/types';
import { FEUILLES_D_ID } from '../../scripts/guards/lib/occurrencesStock.mjs';
import { cheminsDeDocument, cheminsDeSchema, nomDeBranche, pointsConjoints, schemasNommes } from '../../scripts/guards/lib/cheminsDeSchema.mts';

/** Les options d'une union, dans leur ordre (`enfantsDe`). */
const options = (union: unknown) => enfantsDe(union).filter((e) => e.segment.startsWith('|')).map((e) => e.noeud);
const def = (file: string, schema: z.ZodType, famille: SchemaDef['famille'] = 'config'): SchemaDef => ({ file, root: 'src/data', famille, schema });
/** Un document `x` au seul champ `v`. */
const documentDe = (v: z.ZodType) => [def('x.json', z.strictObject({ type: z.literal('x'), v }))];

describe('nom d’un document', () => {
  const noms = (defs: SchemaDef[]) => schemasNommes(defs).map((s) => s.fichier);
  const a = z.array(z.strictObject({ id: z.string(), type: z.literal('a') }));

  it('un schéma se nomme `‹racine›#‹type›`, quels que soient le nombre et l’ordre de ses documents', () => {
    const projet = z.strictObject({ type: z.literal('sonde') });
    for (const defs of [[def('a.json', projet)], [def('b.json', projet), def('a.json', projet)]]) expect(noms(defs)).toEqual(['src/data#sonde']);
    expect(noms([def('a.json', a, 'entite')]), 'le `type` d’un document `entite` se lit à son entrée').toEqual(['src/data#a']);
  });

  it('un schéma sans `type` unique à son enveloppe, sous deux racines ou deux familles, ou deux schémas d’un même nom LÈVENT', () => {
    const rangee = z.strictObject({ entries: z.array(z.strictObject({ type: z.literal('rangee') })) });
    expect(() => noms([def('a.json', rangee)]), 'le `type` d’une rangée n’est pas celui du document').toThrow(/sans `type` unique/);
    expect(() => noms([def('a.json', z.strictObject({ type: z.enum(['a', 'b']) }))])).toThrow(/sans `type` unique/);
    expect(() => noms([def('a.json', z.array(z.strictObject({ id: z.string() })), 'entite')])).toThrow(/sans `type` unique/);
    expect(() => noms([def('a.json', a, 'entite'), { ...def('a.json', a, 'entite'), root: 'src/scenes' }])).toThrow(/sous plusieurs racines/);
    expect(() => noms([def('a.json', a, 'entite'), def('a2.json', a, 'record')])).toThrow(/sous plusieurs familles/);
    const autreA = z.array(z.strictObject({ id: z.string(), type: z.literal('a') }));
    expect(() => noms([def('a.json', a, 'entite'), def('a2.json', autreA, 'entite')])).toThrow(/src\/data#a nomme deux schémas/);
  });
});

describe('clé d’un nœud', () => {
  it('nom de branche : discriminant, clés déclarées et valeurs littérales, type, option `z.lazy`', () => {
    const disc = z.discriminatedUnion('kind', [z.strictObject({ kind: z.literal('a'), n: z.number() }), z.strictObject({ kind: z.literal('b') })]);
    expect(nomDeBranche(disc, options(disc)[0])).toBe('|kind=a');
    const libre = z.union([z.strictObject({ op: z.literal('>='), value: z.number() }), z.string(), z.record(z.string(), z.number()), z.lazy(() => z.number())]);
    expect(options(libre).map((o) => nomDeBranche(libre, o))).toEqual(['|{op=>=,value}', '|<string>', '|<record>', '|<lazy>']);
  });

  it('une option `z.lazy` garde ses branches sous elle : deux objets de mêmes clés n’y partagent pas leur chemin', () => {
    const v = z.union([z.lazy(() => z.union([z.strictObject({ sum: z.number() }), z.number()])), z.strictObject({ sum: z.string() })]);
    const objets = [...cheminsDeSchema(v)].filter(([n]) => enfantsDe(n).some((e) => e.cle === 'sum')).map(([, { path }]) => path);
    expect(objets.sort()).toEqual(['|<lazy>|{sum}', '|{sum}']);
  });
});

describe('point conjoint', () => {
  /** Les chemins des points que composent au moins deux objets de `v`. */
  const conjoints = (v: z.ZodType) => {
    const chemins = cheminsDeSchema(v);
    const point = pointsConjoints(chemins);
    const objets = [...chemins.keys()].filter((n) => enfantsDe(n).some((e) => e.cle !== undefined));
    return [...new Set(objets.filter((n) => objets.some((m) => m !== n && point(m) === point(n))).map((n) => chemins.get(n)!.path))].sort();
  };

  it('les côtés d’une intersection ou d’un pipe et leurs enfants de même clé sont un point, enveloppes ouvertes', () => {
    const cote = (cle: string) => z.strictObject({ f: z.strictObject({ [cle]: z.number() }).optional() });
    expect(conjoints(cote('a').and(cote('b')))).toEqual(['', '.f']);
    expect(conjoints(cote('a').and(cote('b').optional()).optional())).toEqual(['', '.f']);
    expect(conjoints(cote('a').pipe(cote('a')))).toEqual(['', '.f']);
  });

  it('deux alternatives d’une union ne sont pas un point', () => {
    expect(conjoints(z.union([z.strictObject({ a: z.number() }), z.strictObject({ b: z.number() })]))).toEqual([]);
  });

  it('une référence conjointe à une chaîne reste une référence', () => {
    const etat = (v: z.ZodType) => cheminsDeDocument(documentDe(v)).find((c) => c.ref === '.v.id')?.etat;
    expect(etat(z.strictObject({ id: idDe('skill') }).and(z.looseObject({ id: z.string(), b: z.number() })))).toBe('idDe');
    expect(etat(z.strictObject({ id: z.string() }).pipe(z.strictObject({ id: idDe('skill') })))).toBe('idDe');
  });
});

describe('état d’un chemin de document', () => {
  it('le plancher refuse une référence relâchée dans un record d’une union', () => {
    const mesurer = (valeur: z.ZodType) => cheminsDeDocument(documentDe(z.union([z.string(), z.record(z.string(), valeur)])))
      .map((c) => ({ ...c, occurrences: 1 }));
    const avant = mesurer(ref('skill'));
    const apres = mesurer(z.literal('a'));
    expect(FEUILLES_D_ID.plancher.cede(avant, apres)).toEqual([
      expect.stringMatching(/src\/data#x :: \.v\|<record>\{\} .*RELÂCHÉE/),
    ]);
  });

  it('un objet dont l’`id` est une référence emboîtée la PORTE, il n’en est pas une', () => {
    const porteurs = z.strictObject({
      type: z.literal('x'),
      refs: z.array(ref('talent')),
      rangees: z.array(z.strictObject({ id: ref('talent').shape.id, count: z.number() })),
      miroir: z.array(z.strictObject({ op: z.string(), id: refDEtatSchema.optional() })),
      porteur: z.array(z.strictObject({ op: z.literal('condition'), id: refDEtatSchema })),
      nues: z.array(z.string()),
    });
    const etats = Object.fromEntries(cheminsDeDocument([def('x.json', porteurs)]).filter((c) => /^\.[a-z]+\[\]$/.test(c.ref)).map((c) => [c.ref, c.etat]));
    expect(etats).toEqual({ '.refs[]': 'idDe', '.rangees[]': 'idDe', '.miroir[]': 'libre', '.porteur[]': 'libre', '.nues[]': 'libre' });
  });
});
