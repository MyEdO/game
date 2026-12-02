import { catalogueDuProcessus } from './catalogueDuProcessus';
import { describe, expect, it } from 'vitest';
import { deFixe } from '../engine/dice.testkit';
import type { RNG } from '../engine/dice';
import { miscastTableRows, rollMiscast } from '../engine/miscast';
import { deDeLaTableTiree, facesDuDe } from '../engine/tables';
import { collectionDuCatalogue, entreeDe } from './schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from './schemas/catalogue/catalogueDeTest.testkit';

const cataloguePour = (vdm: boolean) => {
  const livre = livreDe(catalogueDuProcessus());
  return catalogueDeTest({ ...livre, regles: { ...livre.regles, 'magie-vdm-incantation': vdm } });
};

describe('Tableaux des Incantations Imparfaites — `VDM 02 l.218-263`', () => {
  it('20 rangées par table, fourchettes contiguës de 01 à 00', () => {
    const cat = cataloguePour(true);
    for (const tableId of ['miscast-mineure-vdm', 'miscast-majeure-vdm']) {
      const rows = miscastTableRows(tableId, cat);
      expect(rows).toHaveLength(20);
      expect(rows[0].min).toBe(1);
      expect(rows[rows.length - 1].max).toBe(100);
      rows.forEach((r, i) => { if (i > 0) expect(r.min).toBe(rows[i - 1].max + 1); });
    }
  });

  /** Jet figé sur 88 : la rangée 86-90 de la table Mineure VDM (« Marqué par la Magie »). */
  const rngOn88 = (): RNG => (deFixe(88));

  it('option OFF : 88 tire « Double problème » (table du Livre de base)', () => {
    expect(rollMiscast('mineure', rngOn88(), 0, undefined, undefined, cataloguePour(false)).label).toBe('Double problème');
  });

  it('option ON : 88 tire « Marqué par la Magie »', () => {
    expect(rollMiscast('mineure', rngOn88(), 0, 'feu', undefined, cataloguePour(true)).label).toBe('Marqué par la Magie');
  });

  it('option ON, lanceur d’un Domaine de Couleur : la rangée tire sur la table de MARQUES de SON Vent (VDM 02 l.238)', () => {
    const cat = cataloguePour(true);
    const domains = collectionDuCatalogue('domains', cat);
    for (const [d, arcaneMark] of domains.flatMap((x) => (x.tables?.arcaneMark ? [[x, x.tables.arcaneMark] as const] : []))) {
      const ops = rollMiscast('mineure', rngOn88(), 0, d.id, undefined, cat).ops;
      expect(ops, `${d.id} : aucune op de tirage`).toContainEqual({ op: 'rollTable', table: { id: arcaneMark } });
      const marques = entreeDe('effectTables', arcaneMark, cat)!;
      expect(marques.entries).toHaveLength(facesDuDe(deDeLaTableTiree(marques)));
    }
  });

  it('option ON, tradition sans table de Marques : nouveau lancer sur le Tableau Majeur (`VDM 02 l.238`)', () => {
    const vdm = cataloguePour(true);
    const domains = collectionDuCatalogue('domains', vdm).map((d) => d.id === 'feu' ? { ...d, tables: undefined } : d);
    const cat = catalogueDeTest({ ...livreDe(vdm), 'domains.json': domains });
    // Jet figé sur 88 : la rangée « Marqué par la Magie », puis 88 sur le Majeur (« Puanteur infernale »).
    const sansTable = rollMiscast('mineure', rngOn88(), 0, 'feu', undefined, cat);
    expect(sansTable.label).toBe('Marqué par la Magie → Puanteur infernale');
    expect(sansTable.rolls).toEqual([88, 88]);
    expect(rollMiscast('mineure', rngOn88(), 0, undefined, undefined, cat).label).toBe('Marqué par la Magie → Puanteur infernale');
  });

  it('option ON : AUCUN Domaine sans table de Marques ne reste sans conséquence', () => {
    const cat = cataloguePour(true);
    const sansMarque = collectionDuCatalogue('domains', cat).filter((d) => !d.tables?.arcaneMark);
    expect(sansMarque.length).toBeGreaterThan(0);
    for (const d of sansMarque) {
      expect(rollMiscast('mineure', rngOn88(), 0, d.id, undefined, cat).label, d.id).toMatch(/^Marqué par la Magie → /);
    }
  });
});
