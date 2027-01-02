/**
 * Deltas d'incantation des Vents de Magie sous l'option `magie-vdm-incantation` :
 * Surincantation révisée (`VDM 10 l.194-215`), Focalisation Critique, malepierre.
 *
 * Chaque cas est mesuré OPTION OFF puis ON sur le MÊME appel : le volet OFF est la garde de
 * non-régression du Livre de base, le volet ON rougit si le point de lecture est débranché.
 */
import { describe, it, expect } from 'vitest';
import {
  focusCriticalDR,
  dispelOwnSpellDR,
  malepierreDR,
  malepierreCharge,
  malepierreReserveOf,
  consumeMalepierre,
} from './magic';
import type { Combatant } from './types';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import {
  overcastStepCost,
  extraTargetCapacity,
  overcastDurationParts,
  effectiveRangeMetres,
  multiplicateurDeZone,
  missileOvercastDamageBonus,
} from './overcast';
import { combattantDeTest } from './combattantDeTest.testkit';

const RULE = 'magie-vdm-incantation';

const OFF = catalogueDeTest(LIVRE_D_INCANTATION);
const ON = catalogueDeTest({ ...LIVRE_D_INCANTATION, regles: { [RULE]: true } });

describe('Surincantation révisée — `VDM 10 l.194-215`', () => {
  it('pas : option OFF = +2 DR (LDB 47) ; ON = DR par DR', () => {
    expect(overcastStepCost('arcane', OFF)).toBe(2);
    expect(overcastStepCost('arcane', ON)).toBe(1);
  });

  it('Bénédictions et Miracles restent au barème du Livre de base sous l’option', () => {
    expect(overcastStepCost('blessing', ON)).toBe(2);
    expect(overcastStepCost('miracle', ON)).toBe(2);
  });

  it('option OFF : le barème du Livre de base est intact (×initial par pas)', () => {
    expect(extraTargetCapacity('arcane', 2, 3, OFF)).toBe(6);
    expect(effectiveRangeMetres('arcane', 10, 2, OFF)).toBe(30);
    expect(multiplicateurDeZone('arcane', 2, OFF)).toBe(3);
    expect(overcastDurationParts('arcane', 2, OFF)).toEqual({ mult: 3, bonusRounds: 0 });
    expect(missileOvercastDamageBonus('arcane', 2, OFF)).toBeNull();
  });

  it('0 DR dépensé sur une colonne : aucun effet, quelle que soit l’option', () => {
    expect(extraTargetCapacity('arcane', 0, 3, ON)).toBe(0);
    expect(effectiveRangeMetres('arcane', 10, 0, ON)).toBe(10);
    expect(multiplicateurDeZone('arcane', 0, ON)).toBe(1);
    expect(overcastDurationParts('arcane', 0, ON)).toEqual({ mult: 1, bonusRounds: 0 });
    expect(missileOvercastDamageBonus('arcane', 0, ON)).toBe(0);
  });
});

describe('Focalisation Critique — `VDM 10 l.145`', () => {
  const caster = (fm: number): Combatant => (combattantDeTest({ characteristics: { 'force-mentale': fm } }));

  it('option OFF : le sort devient lançable au NI, quel que soit le DR déjà accumulé (LDB 46 l.139)', () => {
    expect(focusCriticalDR(caster(30), 1, 8, OFF)).toBe(8);
    expect(focusCriticalDR(caster(30), 12, 8, OFF)).toBe(12); // déjà au-delà du NI : inchangé
  });

  it('option ON : un DR bonus = Bonus de Force Mentale s’ajoute, SANS compléter au NI', () => {
    expect(focusCriticalDR(caster(35), 1, 8, ON)).toBe(1 + 3); // BFM 3, loin sous le NI 8
    expect(focusCriticalDR(caster(30), 12, 8, ON)).toBe(12 + 3); // s'ajoute aussi au-delà du NI
  });
});

describe('Dissiper son propre Sort — `VDM 10 l.186`', () => {
  it('option OFF : aucun bonus, propre Sort ou non (absent du Livre de base, LDB 46 l.157-165)', () => {
    expect(dispelOwnSpellDR(true, OFF)).toBe(0);
    expect(dispelOwnSpellDR(false, OFF)).toBe(0);
  });

  it('option ON : +1 DR seulement quand le lanceur dissipe son PROPRE Sort', () => {
    expect(dispelOwnSpellDR(true, ON)).toBe(1);
    expect(dispelOwnSpellDR(false, ON)).toBe(0);
  });
});

describe('Malepierre — `LDB 46 l.176`, règle INCONDITIONNELLE du Livre de base', () => {
  it('le doublement du DR ne dépend JAMAIS de l’option — actif dès qu’une réserve existe', () => {
    expect(malepierreDR(3, 20)).toBe(3); // bonus à AJOUTER : DR 3 → 6
    expect(malepierreDR(5, 1)).toBe(5); // un reliquat suffit à déclencher le plein doublement
  });

  it('réserve à 0 : plus de doublement, quelle que soit l’option', () => {
    expect(malepierreDR(4, 0)).toBe(0);
  });

  it('la réserve se décrémente du bonus qu’elle vient d’accorder, plancher à 0', () => {
    expect(malepierreCharge(20, 6)).toBe(14);
    expect(malepierreCharge(4, 6)).toBe(0); // le bonus (6) dépasse la réserve : plancher, jamais négatif
  });

  it('DR NÉGATIF (jet raté ajusté par la pénalité d’armure) : aucun doublement, la réserve NE CROÎT JAMAIS', () => {
    expect(malepierreDR(-2, 20)).toBe(0);
    expect(malepierreCharge(20, malepierreDR(-2, 20))).toBe(20); // réserve INTACTE, jamais un gain
  });
});

describe('Malepierre — réserve FINIE de NI (`VDM 10 l.165`, seul apport de l’option)', () => {
  const caster = (niReserve: number | undefined): Combatant => (combattantDeTest({
    items: [{ uid: 'u1', kind: 'misc', label: 'Malepierre témoin', niPerGram: 20, niReserve, qualities: [], enc: 0, equipped: false }],
  }));

  it('option OFF : réserve `Infinity` tant qu’un objet est porté — ARBITRAGE MAISON (`data/trappings.json` `maison`), `LDB 46 l.176` ne dit RIEN sur un épuisement', () => {
    expect(malepierreReserveOf(caster(undefined), OFF)).toBe(Infinity);
    expect(malepierreReserveOf(caster(1), OFF)).toBe(Infinity); // même à 1 NI restant : cf. `trappings.json` `malepierre-brute` (champ `maison`)
  });

  it('option ON : réserve RÉELLEMENT finie (`niPerGram`/`niReserve`)', () => {
    expect(malepierreReserveOf(caster(undefined), ON)).toBe(20); // réserve de naissance encore INTACTE
    expect(malepierreReserveOf(caster(6), ON)).toBe(6);
  });

  it('option OFF : `consumeMalepierre` ne décrémente RIEN (réserve `Infinity`, aucune finitude à consommer)', () => {
    const c = caster(20);
    consumeMalepierre(c, 6, OFF);
    expect(c.items![0].niReserve).toBe(20);
  });

  it('option ON : `consumeMalepierre` décrémente la réserve réelle', () => {
    const c = caster(20);
    consumeMalepierre(c, 6, ON);
    expect(c.items![0].niReserve).toBe(14);
  });

  it('pas d’objet porté : réserve 0, `consumeMalepierre` no-op', () => {
    const c = combattantDeTest({ items: [] });
    expect(malepierreReserveOf(c, ON)).toBe(0);
    consumeMalepierre(c, 6, ON); // ne doit pas jeter
  });
});
