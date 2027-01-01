/** Les clés que les documents déclarent, et celles que la donnée porte. MyEdO/game#1463 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { clesDeLEntree, clesJamaisPortees } from '../../scripts/docs/lib/entrees-des-documents.mjs';
import { defsDeDocument } from '../../scripts/docs/lib/slots-registre.mjs';
import { document, type DeclarationExposition } from './schemas/grammaire/document';

describe('clés portées : l’entrée PARTIELLE embarquée d’un document porte ses clés', () => {
  const expositionDeSonde: DeclarationExposition = { codex: { keys: ['sondes'] }, edit: { dataset: 'sonde.json' } };
  const a = document(
    'a',
    'entite',
    { cible: z.number().optional(), autre: z.string().optional(), sous: z.strictObject({ cible: z.number() }).optional() },
    { cible: { label: 'Cible' }, autre: { label: 'Autre' }, sous: { label: 'Sous' } },
    expositionDeSonde,
  );
  const b = z.strictObject({
    pnjs: z.array(z.strictObject({ id: z.string(), profil: a.entreePartielle.optional() })).optional(),
    leurre: z.strictObject({ cible: z.number() }).optional(),
    union: z.union([a.entreePartielle, z.strictObject({ cible: z.number(), etranger: z.string() })]).optional(),
  });
  const defs = [
    { file: 'a.json', schema: a.schema },
    { file: 'b.json', schema: b },
  ];
  /** Les clés de A que rien ne porte quand B est `brutB`. */
  const jamais = (brutB: unknown) =>
    clesJamaisPortees(defs, [['a.json', [{ id: 'x' }]], ['b.json', brutB]]).find((d) => d.file === 'a.json')!.cles;

  it('une clé que seule porte l’entrée partielle embarquée est portée', () => {
    expect(jamais({ pnjs: [{ id: 'p', profil: { cible: 3 } }] })).toEqual(['autre', 'sous']);
    expect(jamais({ pnjs: [{ id: 'p', profil: { autre: 'z' } }] })).toEqual(['cible', 'sous']);
  });

  it('une clé de même nom hors de l’entrée partielle, ou sous elle, ne compte pas', () => {
    expect(jamais({ leurre: { cible: 1 }, pnjs: [{ id: 'p' }] })).toEqual(['autre', 'cible', 'sous']);
    expect(jamais({ pnjs: [{ id: 'p', profil: { sous: { cible: 1 } } }] })).toEqual(['autre', 'cible']);
  });

  it('union simple : seule la valeur qui est une entrée partielle porte ses clés', () => {
    expect(jamais({ union: { cible: 1, etranger: 'x' } })).toEqual(['autre', 'cible', 'sous']);
    expect(jamais({ union: { cible: 1 } })).toEqual(['autre', 'sous']);
  });

  it('une variante porte les clés de son entrée', () => {
    const v = z.array(z.strictObject({ id: z.string(), prix: z.number().optional(), poids: z.number().optional(), variants: z.array(z.strictObject({ prix: z.number() })).optional() }));
    expect(clesJamaisPortees([{ file: 'v.json', schema: v }], [['v.json', [{ id: 'x', variants: [{ prix: 1 }] }]]])).toEqual([{ file: 'v.json', cles: ['poids'] }]);
  });
});

describe('clés déclarées d’une entrée', () => {
  it('un document scellé par `document()` déclare ses clés', () => {
    expect(defsDeDocument().filter((d) => !clesDeLEntree(d.schema).length).map((d) => d.file)).toEqual([]);
    const cles = (file: string) => clesDeLEntree(defsDeDocument().find((d) => d.file === file)!.schema);
    expect(cles('crew-morale.json')).toEqual(expect.arrayContaining(['circonstances', 'jauge', 'paies']));
    expect(cles('sizes.json')).not.toContain('entries');
  });

  it('termine sur un schéma récursif sans objet', () => {
    const boucle: z.ZodType = z.lazy(() => z.union([z.literal('feuille'), z.array(boucle)]));
    expect(clesDeLEntree(boucle)).toEqual([]);
  });
});
