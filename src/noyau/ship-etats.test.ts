import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { fireConditionEffects } from './declenchement';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';
import { vehicleCombatant } from '../engine/vehicle';
import { avarieDeLaPropulsion, malusDeBarreDesEtats } from '../engine/shipCritical';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { entreeDe } from '../data/schemas/catalogue/catalogue';

// Stub `get` (hors combat) comme outOfCombatUpkeep — les États navals tickent par le MÊME pipeline
// data-driven (`fireConditionEffects` → onRoundEnd) que Empoisonné / En flammes / Hémorragique.
const GET = (() => ({ battle: undefined })) as never;
const tick = (c: any) => fireConditionEffects(GET, c, 'onRoundEnd', {});
/** Coque de Diligence (E45 / B50) — un Combattant comme un autre (le navire suivra le même patron). */
const ship = () => vehicleCombatant(entreeDe('vehicles', 'diligence', catalogueDuProcessus())!)!;

describe('États navals — data-driven, tickés par fireConditionEffects (MDG 59-70)', () => {
  it('En flammes (navire) : 1 Blessure par Round et par pion, à plat', () => {
    const c = ship(); // 50 PB, BE 4
    poserLEtat(c, 'en-flammes-navire', 3, catalogueDuProcessus(), { auteur: null });
    tick(c);
    expect(c.wounds.current).toBe(47); // −3 (ignore le Bonus d'Endurance, ≠ 1d10+ humain)
  });

  it("Voie d'eau : chaque Round, l'Indice grossit le cumul d'Inondation", () => {
    const c = ship();
    poserLEtat(c, 'voie-d-eau', 4, catalogueDuProcessus(), { auteur: null });
    tick(c);
    expect(stacks(c, 'inondation')).toBe(4);
    tick(c);
    expect(stacks(c, 'inondation')).toBe(8); // +4 chaque Round
  });

  it("Inondation ≥ moitié de l'Endurance → Alourdi (seuil relatif à une Caractéristique)", () => {
    const c = ship(); // E 45 → moitié 22,5
    poserLEtat(c, 'inondation', 23, catalogueDuProcessus(), { auteur: null });
    tick(c);
    expect(stacks(c, 'alourdi')).toBe(1);
    expect(stacks(c, 'naufrage')).toBe(0); // 23 < 45
    tick(c);
    expect(stacks(c, 'alourdi')).toBe(1); // idempotent (garde « alourdi == 0 »)
  });

  it("Inondation ≥ Endurance → le navire COULE (Naufrage)", () => {
    const c = ship();
    poserLEtat(c, 'inondation', 45, catalogueDuProcessus(), { auteur: null }); // = Endurance
    tick(c);
    expect(stacks(c, 'naufrage')).toBe(1);
    expect(stacks(c, 'alourdi')).toBe(1);
  });

  it('Coque percée (MSRC 29 l.59) : un pion par Round, et le bateau sombre au bout d’autant de minutes que son Endurance', () => {
    const c = ship(); // E 45 → 450 Rounds
    poserLEtat(c, 'coque-percee', 448, catalogueDuProcessus(), { auteur: null });
    tick(c);
    expect([stacks(c, 'coque-percee'), stacks(c, 'naufrage')]).toEqual([449, 0]);
    tick(c);
    expect([stacks(c, 'coque-percee'), stacks(c, 'naufrage')]).toEqual([450, 1]);
  });

  it('Coque percée (MSRC 29 l.61) : −10 cumulatif à la barre et 1 % de vitesse par Round', () => {
    const cat = catalogueDuProcessus();
    const percee = (value: number) => ({ conditions: [{ id: 'coque-percee', value }] });
    expect([1, 3].map((n) => malusDeBarreDesEtats(percee(n), cat).map((l) => l.value))).toEqual([[-10], [-30]]);
    const [voiles] = propulsionsDuNavire('barge-fluviale', undefined, 'fluvial', cat);
    expect(avarieDeLaPropulsion(voiles.propulsion, percee(3), cat).facteur).toBeCloseTo(0.99 ** 3, 9);
  });
});
