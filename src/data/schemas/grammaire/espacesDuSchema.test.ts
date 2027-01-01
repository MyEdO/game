/**
 * Les ESPACES DE NOMS d'un document lus sur son schéma seul (`espacesDuSchema`, #5256) : un espace adressable par une
 * suite nichée entre au plan et s'y lit (`lectureDeLEspace`) ; un espace que la descente complète retrouve hors de cette
 * région lève, sans donnée.
 */
import { describe, it, expect } from 'vitest';
import { z } from 'zod';
import { espacesDuSchema, lectureDeLEspace, listeCle, marquerCollection, marqueDeListe, marqueDeRecord } from './collection-cle';

const element = z.object({ id: z.string() });
const espace = () => listeCle(element, 'id', { espace: {} });

describe('`espacesDuSchema` — un espace adressable entre au plan et s’y lit', () => {
  it.each([
    ['à la racine', espace(), [{ id: 'x' }], 'f.json'],
    ['sous un champ', z.object({ a: espace() }), { a: [{ id: 'x' }] }, 'f.json#a'],
    ['sous l’élément d’une liste-espace', listeCle(z.object({ id: z.string(), specs: espace() }), 'id', { espace: {} }), [{ id: 'p', specs: [{ id: 'x' }] }], 'f.json#[p].specs'],
  ] as const)('espace %s', (_, schema, racine, cle) => {
    const espaces = espacesDuSchema(schema, 'f.json');
    expect(lectureDeLEspace(cle, () => ({ espaces, racine }))).toEqual({ ids: ['x'] });
  });
});

describe('une suite à pas `[]` : les ids que citent les références de son chemin', () => {
  const racine = [{ id: 'p', groupes: [{ cites: ['b', 'a'] }, { cites: [{ id: 'c' }, 'a'] }, {}] }, { id: 'q', groupes: [{ cites: ['z'] }] }];
  const lire = (cle: string) => lectureDeLEspace(cle, () => ({ espaces: [], racine }));
  it('sans doublon, dans l’ordre de la donnée, sous l’élément nommé seul', () => {
    expect(lire('f.json#[p].groupes[].cites')).toEqual({ ids: ['b', 'a', 'c'] });
    expect(lire('f.json#[].groupes[].cites')).toEqual({ ids: ['b', 'a', 'c', 'z'] });
  });
  it('ne porte ni filtre ni libellé', () => {
    expect([lire('f.json#[p].groupes[].cites?champ'), lire('f.json#[p].groupes[].cites!libellés')]).toEqual([undefined, undefined]);
  });
});

describe('`espacesDuSchema` — un espace hors de la région adressable lève, en nommant le fichier', () => {
  it.each([
    ['sous la valeur d’un record', z.object({ tables: z.record(z.string(), espace()) })],
    ['sous l’élément d’une liste à clé sans espace', listeCle(z.object({ id: z.string(), items: espace() }), 'id')],
    ['sous une clé hors shape', z.object({}).catchall(espace())],
    ['sous un record marqué sans espace', marquerCollection(z.record(z.string(), z.object({ liste: espace() })), marqueDeRecord())],
  ] as const)('espace %s', (_, schema) => {
    expect(() => espacesDuSchema(schema, 'f.json')).toThrow(/^f\.json : l'espace de noms au chemin de schéma « .+ » n'est adressable par aucune suite nichée/);
  });
});

describe('`marqueDeListe` — un espace de noms se lit au champ nommé de ses éléments', () => {
  it('refuse `espace` sur une clé composée', () => {
    expect(() => marqueDeListe<{ a: string; b: string }>({ nom: 'a+b', de: (e) => e.a + e.b }, {})).toThrow(/clé composée « a\+b »/);
  });
});
