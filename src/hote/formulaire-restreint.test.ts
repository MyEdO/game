import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { champsDuFormulaire, type FormeDuFormulaire } from '../noyau/edition/formulaire';
import { dessine, elementsDuFormulaireTire, type EcrivainDuFormulaire } from './formulaire';

const noeud = z.strictObject({
  objet: z.strictObject({ nom: z.string(), rang: z.number().int().optional() }).optional(),
  record: z.record(z.enum(['a', 'b']), z.array(z.number().int())).optional(),
  ouvert: z.record(z.string(), z.number().int()).optional(),
  liste: z.array(z.strictObject({ nom: z.string(), note: z.string().optional() })),
  union: z.discriminatedUnion('kind', [
    z.strictObject({ kind: z.literal('un'), x: z.number().int() }),
    z.strictObject({ kind: z.literal('deux'), y: z.string(), z: z.array(z.string()) }),
  ]).optional(),
});
const donnee = {
  objet: { nom: 'o', rang: 2 },
  record: { a: [1, 2] },
  ouvert: { k: 3 },
  liste: [{ nom: 'premier' }, { nom: 'second', note: 'n' }, { nom: 'troisieme' }],
  union: { kind: 'deux', y: 'y', z: ['p', 'q'] },
};
const forme: FormeDuFormulaire = { noeud, champs: [['objet'], ['record'], ['ouvert'], ['liste'], ['union']], retraits: [] };
const champs = champsDuFormulaire(forme, donnee, () => undefined, { manifeste: null, chapitres: {} }, catalogueDeTest({}));
const ecrivain: EcrivainDuFormulaire<string> = {
  porteur: 'fixture',
  emballe: (geste) => ({ type: geste.geste, args: [geste.porteur, geste.chemin, 'valeur' in geste ? geste.valeur : undefined] }),
};
const elements = (branches?: readonly string[]) => elementsDuFormulaireTire({ ...ecrivain, ...(branches ? { branches } : {}) }, champs, donnee, () => false, []);

describe('le dessin restreint d’un formulaire tiré du schéma (`EcrivainDuFormulaire.branches`)', () => {
  it('rend, sous toute branche, exactement les éléments entiers qu’il dessine (`dessine`), dans leur ordre', () => {
    const entiers = elements();
    const branches = [...new Set(entiers.flatMap((e) => [e.id, `${e.id}/`, e.id.slice(0, e.id.lastIndexOf('/') + 1)]))];
    expect(entiers.map((e) => e.id)).toEqual(expect.arrayContaining(['valeur/objet/nom', 'valeur/record/a/0', 'valeur/ouvert/k', 'valeur/liste/1/note', 'valeur/union/kind', 'valeur/union/z/1']));
    for (const branche of branches) expect(elements([branche]), branche).toEqual(entiers.filter((e) => dessine([branche], e.id)));
  });
});
