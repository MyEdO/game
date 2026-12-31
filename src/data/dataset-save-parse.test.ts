/**
 * LA FORME DISQUE D'UN DATASET : ce que le Compendium enregistre (`serializeDataset(versDisque(racine))`,
 * `src/data/atelierDuCodex.ts`) d'une racine chargée redonne son fichier à l'octet, et une prose matérialisée au
 * chargement n'y repart pas.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { RACINES_VIVANTES } from './_racines-vivantes.generated';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { resetData } from './overrides';
import { SCHEMA_DEFS } from './schemas/_registry.generated';
import { versDisque } from './schemas/grammaire/prose';
import { serializeDataset } from './schemas/serialize';
import { validateDataset } from './schemas/validate';

describe('la forme disque d’un dataset', () => {
  it('chaque document chargé s’écrit à l’octet comme il a été lu', () => {
    resetData();
    const lus = SCHEMA_DEFS.filter((d) => Reflect.get(RACINES_VIVANTES, d.file) !== undefined);
    expect(lus.length).toBeGreaterThan(0);
    expect(lus.filter((d) => serializeDataset(versDisque(Reflect.get(RACINES_VIVANTES, d.file))) !== readFileSync(join(__dirname, d.file), 'utf8')).map((d) => d.file)).toEqual([]);
  });

  it('le `desc` matérialisé d’une entrée adressée reste hors du disque, où le schéma le refuse', () => {
    const chargee = [{
      id: 'terreur', type: 'psychology', label: 'Terreur', marqueCouleur: '#6a4aa0',
      desc: 'prose matérialisée au chargement du module',
      descRef: { book: 'livre-de-base', ch: '21', parts: [{ kind: 'blocs', sec: 'terreur', secOcc: 1, b0: 0, b1: 0, sum: '0'.repeat(16) }] },
      source: { book: 'livre-de-base', page: 190 },
      rendu: null,
    }];
    const disque = versDisque(chargee) as Record<string, unknown>[];
    expect([!!disque[0].descRef, 'desc' in disque[0], chargee[0].desc]).toEqual([true, false, 'prose matérialisée au chargement du module']);
    expect(validateDataset('psychology.json', disque, catalogueDuProcessus())).toBeNull();
    expect(validateDataset('psychology.json', chargee, catalogueDuProcessus())).toMatch(/texte en double/);
  });
});
