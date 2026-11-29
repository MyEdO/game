import { catalogueDuProcessus } from './catalogueDuProcessus';
import { afterEach, describe, expect, it } from 'vitest';
import { deFixe } from '../engine/dice.testkit';
import type { RNG } from '../engine/dice';
import { miscastTableRows, rollMiscast } from '../engine/miscast';
import { resetRule, setRule } from '../engine/policy';
import { deDeLaTableTiree, facesDuDe } from '../engine/tables';
import { domains, findEffectTableById } from './index';

const RULE = 'magie-vdm-incantation';
afterEach(() => resetRule(RULE));

describe('Tableaux des Incantations Imparfaites — `VDM 02 l.218-263`', () => {
  /** Rangées d'un tableau par son id STABLE — FAIL-FAST (`miscastTableRows`) : un id absent rendrait le contrat vide. */
  const rowsOf = miscastTableRows;

  it('20 rangées par table, fourchettes contiguës de 01 à 00', () => {
    for (const rows of [rowsOf('miscast-mineure-vdm'), rowsOf('miscast-majeure-vdm')]) {
      expect(rows).toHaveLength(20);
      expect(rows[0].min).toBe(1);
      expect(rows[rows.length - 1].max).toBe(100);
      rows.forEach((r, i) => { if (i > 0) expect(r.min).toBe(rows[i - 1].max + 1); });
    }
  });

  /** Jet figé sur 88 : la rangée 86-90 de la table Mineure VDM (« Marqué par la Magie »). */
  const rngOn88 = (): RNG => (deFixe(88));

  it('option OFF : 88 tire « Double problème » (table du Livre de base)', () => {
    expect(rollMiscast('mineure', rngOn88(), 0, undefined, undefined, catalogueDuProcessus()).label).toBe('Double problème');
  });

  it('option ON : 88 tire « Marqué par la Magie »', () => {
    setRule(RULE, true);
    expect(rollMiscast('mineure', rngOn88(), 0, 'feu', undefined, catalogueDuProcessus()).label).toBe('Marqué par la Magie');
  });

  it('option ON, lanceur d’un Domaine de Couleur : la rangée tire sur la table de MARQUES de SON Vent (VDM 02 l.238)', () => {
    setRule(RULE, true);
    for (const [d, arcaneMark] of domains.flatMap((x) => (x.tables?.arcaneMark ? [[x, x.tables.arcaneMark] as const] : []))) {
      const ops = rollMiscast('mineure', rngOn88(), 0, d.id, undefined, catalogueDuProcessus()).ops;
      expect(ops, `${d.id} : aucune op de tirage`).toContainEqual({ op: 'rollTable', table: { id: arcaneMark } });
      const marques = findEffectTableById(arcaneMark);
      expect(marques.entries).toHaveLength(facesDuDe(deDeLaTableTiree(marques)));
    }
  });

  it('option ON, tradition sans table de Marques : nouveau lancer sur le Tableau Majeur (`VDM 02 l.238`)', () => {
    setRule(RULE, true);
    // Jet figé sur 88 : la rangée « Marqué par la Magie », puis 88 sur le Majeur (« Puanteur infernale »).
    const sansTable = rollMiscast('mineure', rngOn88(), 0, 'necromancie', undefined, catalogueDuProcessus());
    expect(sansTable.label).toBe('Marqué par la Magie → Puanteur infernale');
    expect(sansTable.rolls).toEqual([88, 88]);
    expect(rollMiscast('mineure', rngOn88(), 0, undefined, undefined, catalogueDuProcessus()).label).toBe('Marqué par la Magie → Puanteur infernale');
  });

  it('option ON : AUCUN Domaine sans table de Marques ne reste sans conséquence', () => {
    setRule(RULE, true);
    const sansMarque = domains.filter((d) => !d.tables?.arcaneMark);
    expect(sansMarque.length).toBeGreaterThan(0);
    for (const d of sansMarque) {
      expect(rollMiscast('mineure', rngOn88(), 0, d.id, undefined, catalogueDuProcessus()).label, d.id).toMatch(/^Marqué par la Magie → /);
    }
  });
});
