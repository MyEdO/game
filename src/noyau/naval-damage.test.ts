import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { critiqueLu } from '../engine/shipCritical.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { vehicleCombatant } from '../engine/vehicle';
import { rigDuNavire } from '../engine/shipBuild';
import { applyOps } from '../engine/ops';
import { fireConditionEffects } from './triggeredEffects';
import { stacks } from '../engine/conditions';
import { findVehicleById } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import { findTableEntry } from '../engine/tables';
import { tableDeLocalisationDeNavire, tablesDeLocalisationDeNavire } from './tablesDeLocalisation';
import { makeRNG } from '../engine/dice';
import { desDuTest } from '../engine/dice.testkit';
import { faitsDe } from '../engine/faits';
import { campOf } from '../engine/relations';
import type { EntreeDuJournal } from '../engine/journal';

// Stub `get` (hors combat), comme outOfCombatUpkeep — les États navals tickent par le pipeline data-driven.
const GET = (() => ({ battle: undefined })) as never;
const tick = (c: any) => fireConditionEffects(GET, c, 'onRoundEnd', { rng: makeRNG(1) });

/** La Localisation que le d100 `de` tire sur le navire `vehicleId`, dans la table `table`. MDG 13 l.573-582 ; MSRC 07 l.48-58 */
const localisation = (vehicleId: string, de: number, table = 'navire') => {
  const id = garanti(tableDeLocalisationDeNavire(entreeDe('tablesDeCoque', table, catalogueDuProcessus()), rigDuNavire(findVehicleById(vehicleId)!)), vehicleId, 'table de Localisation');
  return findTableEntry(garanti(tablesDeLocalisationDeNavire(catalogueDuProcessus()).get(id), id, 'table de Localisation').rows, de).id;
};

/**
 * EXEMPLE bout-en-bout du modèle naval (sans `resolveAttack` — branché à la dalle combat) : un coup
 * sur un navire suit la MÊME chaîne qu'un Combattant, du gréement au naufrage.
 *   rig (donnée hull) → tablesDeLocalisationDeNavire (MDG 13) → lireCritiqueDeNavire (data + GameOp) → applyOps
 *   → État data-driven (etats.json) → endOfRound (pipeline commun) → cumul → coule à l'Endurance.
 */
describe('Modèle naval — chaîne complète rig → localisation → Critique → État → naufrage', () => {
  it('Cogue (voile, E45/B50) percée à la Coque (Voie d’eau 4) coule en ~12 Rounds', () => {
    const cogue = findVehicleById('cogue')!; // hull E45/B50, rig 'voile'
    const ship = vehicleCombatant(cogue)!;

    // 1) Localisation du coup d'après le GRÉEMENT (`rigDuNavire`) — d100=50 sur un voilier → Coque.
    const loc = localisation('cogue', 50);
    expect(loc).toBe('coque');

    // 2) Critique de Coque, d10=10 → « Voie d'eau en dessous de la ligne de flottaison » : Voie d'eau 4.
    const crit = critiqueLu('navire', 'coque', 10);
    expect(crit.critique.rangee.id).toBe('voie-d-eau-en-dessous-de-la-ligne-de-flottaison');
    expect(crit.ops).toEqual([{ op: 'condition', id: { id: 'voie-d-eau' }, value: 4 }]);

    // 3) L'appelant applique l'effet (langue unique) → l'État NAVAL data-driven se pose sur le navire.
    applyOps(ship, crit.ops, { auteurId: null, idNeuf: idsDeTest, rng: desDuTest });
    expect(stacks(ship, 'voie-d-eau')).toBe(4);

    // 4) Chaque Round (endOfRound commun), l'Indice grossit le cumul d'Inondation ; aux seuils relatifs à
    //    l'Endurance (45), le navire est alourdi (≥ 22,5) puis COULE (≥ 45).
    let alourdiAt = 0, naufrageAt = 0;
    const journal: EntreeDuJournal[] = [];
    for (let round = 1; round <= 12; round++) {
      journal.push(...tick(ship));
      if (!alourdiAt && stacks(ship, 'alourdi')) alourdiAt = round;
      if (!naufrageAt && stacks(ship, 'naufrage')) naufrageAt = round;
    }
    // Le naufrage de la coque se dit par le fait de son État ; les retraits de son équipage, `resolveShipUnits`.
    expect(faitsDe(journal).filter((f) => f.genre === 'etat' && f.id === 'naufrage')).toEqual([{ genre: 'etat', cible: ship.id, camp: campOf(ship), id: 'naufrage', valeur: 1 }]);
    expect(stacks(ship, 'inondation')).toBe(48); // 4 / Round × 12
    expect(alourdiAt).toBe(6); // 24 ≥ 22,5 (moitié de l'Endurance)
    expect(naufrageAt).toBe(12); // 48 ≥ 45 (Endurance) → naufrage
  });

  it('Langskip (mixte) — un coup à d100=15 touche le Gréement, pas la Coque', () => {
    expect(localisation('langskip', 15)).toBe('greement'); // gréement mixte
    // Critique de Gréement d10=2 « Voiles trouées » : narratif (−1 M Voile), aucun État posé.
    const crit = critiqueLu('navire', 'greement', 2);
    expect(crit.critique.rangee.id).toBe('voiles-trouees');
    expect(crit.ops).toEqual([]);
  });

  it('chaque gréement lit sa colonne, sur la table maritime et sur la fluviale (MDG 13 l.573-582 ; MSRC 07 l.48-58)', () => {
    const colonnes = (table?: string) => (['coracle', 'cogue', 'langskip'] as const).map((v) => [1, 15, 21, 66, 100].map((de) => localisation(v, de, table)));
    expect(colonnes()).toEqual([
      ['equipage', 'avirons', 'coque', 'equipements', 'cargaison'],
      ['equipage', 'greement', 'coque', 'equipements', 'cargaison'],
      ['equipage', 'greement', 'avirons', 'equipements', 'cargaison'],
    ]);
    expect(localisation('barge-fluviale', 55, 'navire-fluvial')).toBe('gouvernail');
    expect(localisation('barge-fluviale', 55)).toBe('coque');
  });
});
