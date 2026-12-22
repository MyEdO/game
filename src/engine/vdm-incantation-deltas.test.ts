/**
 * Deltas d'incantation des Vents de Magie sous l'option `magie-vdm-incantation` :
 * Influences malveillantes (`VDM 02 l.157-159`) et Surincantation révisée (`VDM 02 l.194-215`).
 *
 * Chaque cas est mesuré OPTION OFF puis ON sur le MÊME appel : le volet OFF est la garde de
 * non-régression du Livre de base, le volet ON rougit si le point de lecture est débranché.
 */
import { describe, it, expect } from 'vitest';
import {
  malevolentInfluenceSeverity,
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
  overcastBudget,
  extraTargetCapacity,
  overcastDurationParts,
  effectiveRangeMetres,
  multiplicateurDeZone,
  missileOvercastDamageBonus,
} from './overcast';

const RULE = 'magie-vdm-incantation';
const LANCEUR = { characteristics: { intelligence: 40, 'force-mentale': 40 } } as unknown as Combatant;

const OFF = catalogueDeTest(LIVRE_D_INCANTATION);
const ON = catalogueDeTest({ ...LIVRE_D_INCANTATION, regles: { [RULE]: true } });

describe('Influences malveillantes — `VDM 02 l.157-159`', () => {
  it('option OFF : seul le dé des unités à 8 déclenche (LDB 46 l.89)', () => {
    expect(malevolentInfluenceSeverity(37, false, true, false, OFF)).toBeNull();
    expect(malevolentInfluenceSeverity(38, false, true, false, OFF)).toBe('mineure');
  });

  it('option ON : TOUT lancer raté près d’une Corruption déclenche une Mineure', () => {
    expect(malevolentInfluenceSeverity(37, false, true, false, ON)).toBe('mineure');
  });

  it('option ON : un lancer RÉUSSI ne déclenche plus rien, même en 8', () => {
    expect(malevolentInfluenceSeverity(38, true, true, false, ON)).toBeNull();
  });

  it('option ON : escalade en Majeure si une Mineure est déjà due au même Test', () => {
    expect(malevolentInfluenceSeverity(37, false, true, true, ON)).toBe('majeure');
  });

  it('hors proximité d’une Corruption : rien, quelle que soit l’option', () => {
    expect(malevolentInfluenceSeverity(38, false, false, false, OFF)).toBeNull();
    expect(malevolentInfluenceSeverity(37, false, false, false, ON)).toBeNull();
  });
});

describe('Surincantation révisée — `VDM 02 l.194-215`', () => {
  it('budget : option OFF = +2 DR par pas (LDB 47) ; ON = le surplus DR par DR', () => {
    expect(overcastBudget('arcane', 12, 4, LANCEUR, OFF)).toBe(4);
    expect(overcastBudget('arcane', 12, 4, LANCEUR, ON)).toBe(8);
  });

  it('Bénédictions et Miracles restent au barème du Livre de base sous l’option', () => {
    expect(overcastBudget('blessing', 12, 0, LANCEUR, ON)).toBe(6);
    expect(overcastBudget('miracle', 12, 0, LANCEUR, ON)).toBe(6);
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

describe('Focalisation Critique — `VDM 02 l.145`', () => {
  const caster = (fm: number): Combatant => ({ characteristics: { 'force-mentale': fm } } as unknown as Combatant);

  it('option OFF : le sort devient lançable au NI, quel que soit le DR déjà accumulé (LDB 46 l.136)', () => {
    expect(focusCriticalDR(caster(30), 1, 8, OFF)).toBe(8);
    expect(focusCriticalDR(caster(30), 12, 8, OFF)).toBe(12); // déjà au-delà du NI : inchangé
  });

  it('option ON : un DR bonus = Bonus de Force Mentale s’ajoute, SANS compléter au NI', () => {
    expect(focusCriticalDR(caster(35), 1, 8, ON)).toBe(1 + 3); // BFM 3, loin sous le NI 8
    expect(focusCriticalDR(caster(30), 12, 8, ON)).toBe(12 + 3); // s'ajoute aussi au-delà du NI
  });
});

describe('Dissiper son propre Sort — `VDM 02 l.186`', () => {
  it('option OFF : aucun bonus, propre Sort ou non (absent du Livre de base, LDB 46 l.154-162)', () => {
    expect(dispelOwnSpellDR(true, OFF)).toBe(0);
    expect(dispelOwnSpellDR(false, OFF)).toBe(0);
  });

  it('option ON : +1 DR seulement quand le lanceur dissipe son PROPRE Sort', () => {
    expect(dispelOwnSpellDR(true, ON)).toBe(1);
    expect(dispelOwnSpellDR(false, ON)).toBe(0);
  });
});

describe('Malepierre — `LDB 46 l.173`, règle INCONDITIONNELLE du Livre de base', () => {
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

describe('Malepierre — réserve FINIE de NI (`VDM 02 l.165`, seul apport de l’option)', () => {
  const caster = (niReserve: number | undefined): Combatant => ({
    items: [{ uid: 'u1', kind: 'misc', label: 'Malepierre témoin', niPerGram: 20, niReserve, qualities: [], enc: 0 }],
  } as unknown as Combatant);

  it('option OFF : réserve `Infinity` tant qu’un objet est porté — ARBITRAGE MAISON (`data/trappings.json` `maison`), `LDB 46 l.173` ne dit RIEN sur un épuisement', () => {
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
    const c = { items: [] } as unknown as Combatant;
    expect(malepierreReserveOf(c, ON)).toBe(0);
    consumeMalepierre(c, 6, ON); // ne doit pas jeter
  });
});
