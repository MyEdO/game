/**
 * La quantité d'une dotation (`countSpecSchema`) s'édite au formulaire tiré du schéma par des saisies de nombre
 * entier de 1 : `count/fixed`, ou le dé de tirage `count/roll/n` et `count/roll/sides`, jamais par un texte ni par
 * un multiplicateur ou un ajout (#4056, #841). LDB 08 l.240, l.985, l.1701
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { dotationDeCatalogueSchema } from '../data/schemas/grammaire/reference';
import { champsOfferts } from '../noyau/codex/editFields';
import { avecLaValeur } from '../noyau/edition/formulaire';
import { elementsDuFormulaireTire, valeurDuFormulaire, type EcrivainDuFormulaire } from './formulaire';
import type { GesteDuCompendium } from '../noyau/index';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Le catalogue sous lequel le formulaire juge chaque parse. */
const CAT = catalogueDuProcessus();

const fixe = { id: 'carreau', count: { fixed: 10 } };
const tire = { id: 'carreau', count: { roll: { n: 2, sides: 10 } } };
const ecrivain: EcrivainDuFormulaire<string> = { porteur: 'dotation', emballe: ({ porteur: _, ...g }) => ({ compendium: g as GesteDuCompendium }) };
const elements = (d: Record<string, unknown>, schema: z.ZodType = dotationDeCatalogueSchema) => elementsDuFormulaireTire(ecrivain, champsOfferts(schema, d), d, () => false, []);

/** Les saisies des éléments du formulaire de la dotation, par chemin écrit. */
function saisiesParChemin(d: Record<string, unknown>, schema?: z.ZodType): Map<string, { type: string; min?: number; pas?: number }> {
  const lues = new Map<string, { type: string; min?: number; pas?: number }>();
  for (const e of elements(d, schema)) {
    if (e.type !== 'formulaire' || e.verbe !== 'valeur') continue;
    const [, chemin, valeur] = e.champs;
    if (chemin.type === 'fixe') lues.set((chemin.valeur as string[]).join('/'), valeur as { type: string; min?: number; pas?: number });
  }
  return lues;
}

describe('quantité d’une dotation au formulaire (`count`)', () => {
  it('`count/fixed`, `count/roll/n` et `count/roll/sides` sont des saisies de nombre entier de 1', () => {
    expect(saisiesParChemin(fixe).get('count/fixed')).toMatchObject({ type: 'saisieNombre', min: 1, pas: 1 });
    const duJet = saisiesParChemin(tire);
    for (const chemin of ['count/roll/n', 'count/roll/sides']) expect(duJet.get(chemin), chemin).toMatchObject({ type: 'saisieNombre', min: 1, pas: 1 });
    expect([...duJet.keys()].filter((c) => c.startsWith('count/roll/') && !['count/roll/n', 'count/roll/sides'].includes(c))).toEqual([]);
  });

  it('le choix de la variante pose `{fixed: 1}` ou `{roll: {n: 1, sides: 1}}`', () => {
    const choix = elements(fixe).find((e) => e.type === 'choix' && e.id === 'valeur/count/forme');
    expect(choix?.type === 'choix' ? choix.valeurs.map((b) => b.libelle) : null).toEqual(['fixé', 'jet']);
    expect(avecLaValeur(dotationDeCatalogueSchema, tire, ['count'], { fixed: 1 }, () => undefined, CAT)).toMatchObject({ ok: true, valeur: { count: { fixed: 1 } } });
    expect(avecLaValeur(dotationDeCatalogueSchema, fixe, ['count'], { roll: { n: 1, sides: 1 } }, () => undefined, CAT)).toMatchObject({ ok: true, valeur: { count: { roll: { n: 1, sides: 1 } } } });
    expect(avecLaValeur(dotationDeCatalogueSchema, tire, ['count'], { fixed: 0 }, () => undefined, CAT)).toMatchObject({ ok: false });
    expect(avecLaValeur(dotationDeCatalogueSchema, fixe, ['count'], { roll: { n: 0, sides: 0 } }, () => undefined, CAT)).toMatchObject({ ok: false });
  });

  it('écrit une quantité entière de 1 ; refuse zéro, le négatif, le fractionnaire et l’ajout', () => {
    expect(avecLaValeur(dotationDeCatalogueSchema, fixe, ['count', 'fixed'], 1000, () => undefined, CAT)).toMatchObject({ ok: true, valeur: { count: { fixed: 1000 } } });
    for (const v of [0, -3, 1.5]) expect(avecLaValeur(dotationDeCatalogueSchema, fixe, ['count', 'fixed'], v, () => undefined, CAT), `fixed=${v}`).toMatchObject({ ok: false });
    expect(avecLaValeur(dotationDeCatalogueSchema, tire, ['count', 'roll', 'n'], 8, () => undefined, CAT)).toMatchObject({ ok: true, valeur: { count: { roll: { n: 8, sides: 10 } } } });
    expect(avecLaValeur(dotationDeCatalogueSchema, tire, ['count', 'roll', 'n'], 0, () => undefined, CAT)).toMatchObject({ ok: false });
    expect(avecLaValeur(dotationDeCatalogueSchema, tire, ['count', 'roll', 'sides'], 2.5, () => undefined, CAT)).toMatchObject({ ok: false });
    expect(avecLaValeur(dotationDeCatalogueSchema, tire, ['count', 'roll', 'plus'], 3, () => undefined, CAT)).toMatchObject({ ok: false });
  });
});

it('un nombre absent s’ouvre dans ses bornes', () => {
  const schema = z.strictObject({ diviseur: z.number().int().min(2).optional(), malus: z.number().int().max(-1).optional(), ajout: z.number().int().optional() });
  const saisies = saisiesParChemin({ diviseur: undefined, malus: undefined, ajout: undefined }, schema);
  expect(['diviseur', 'malus', 'ajout'].map((c) => saisies.get(c))).toMatchObject([{ valeur: 2 }, { valeur: -1 }, { valeur: 0 }]);
});

it('un geste `valeur` ne se lit qu’au porteur et au chemin d’une saisie offerte, ou s’il est celui d’un choix', () => {
  const offerts = elements(fixe), joue = (...args: unknown[]) => valeurDuFormulaire(offerts, { type: 'valeur', args });
  expect(joue('dotation', ['count', 'fixed'], 3)).toEqual({ geste: 'valeur', porteur: 'dotation', chemin: ['count', 'fixed'], valeur: 3 });
  expect(joue('dotation', ['count'], { roll: { n: 1, sides: 1 } })).toMatchObject({ geste: 'valeur', chemin: ['count'] });
  expect([joue('autre', ['count', 'fixed'], 3), joue('dotation', ['count', 'roll', 'n'], 3), joue('dotation', ['count'], { roll: { n: 2, sides: 1 } }), joue('dotation', 'count', 3)]).toEqual([undefined, undefined, undefined, undefined]);
});
