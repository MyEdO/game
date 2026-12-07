import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { echoirLesEffets, echuAHorloge, endOfRound, pendingPlusExtensions, prolongationDue, resolvePlusExtension, spellDurationPlusSource } from './conditions';
import { applyActiveEffect } from './effetsActifs';
import type { ActiveEffect, Combatant } from './types';
import { desDuTest } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { texteDe } from './journal.testkit';
import { sortDeTest } from './grimoireCatalogue.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

/**
 * Durée « + » de fin de Round (LDB 47 l.311, #543) : « tous les Sorts marqués d'un « + » à la fin de
 * leur Durée […] lorsque le Sort doit prendre fin, vous pouvez effectuer un Test de Force Mentale pour
 * prolonger la Durée pour +1 Round. »
 */
const dummy = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', label: 'X', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 35, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

const plusEffect = (left: number): ActiveEffect => ({
  label: 'Arme aethyrique', bonus: 0, duration: { scale: 'rounds', left }, sourceSpellId: 'arme-aethyrique',
});
/** Effet posé par l'incantation d'arme-aethyrique (LDB 47 l.319) par `casterId`, marqué `spell` (sort, lanceur). */
const sortDe = (casterId: string, characteristic: ActiveEffect['characteristic']): ActiveEffect => ({
  label: 'Arme aethyrique', characteristic, bonus: 5, duration: { scale: 'rounds', left: 1 },
  sourceSpellId: 'arme-aethyrique', spell: { spellId: 'arme-aethyrique', ni: 4, casterId, label: 'Arme aethyrique' },
});
const noPlusEffect = (left: number): ActiveEffect => ({
  label: 'Perturbant', bonus: 0, duration: { scale: 'rounds', left }, sourceSpellId: 'perturbant',
});
const catalogueDesDurees = catalogueDeTest({
  'spells.json': [
    { ...sortDeTest('arme-aethyrique'), duration: { kind: 'rounds', value: 1, plus: true } },
    { ...sortDeTest('bruits'), id: 'perturbant', duration: { kind: 'rounds', value: 1 } },
    { ...sortDeTest('bruits'), id: 'souillure-de-test', duration: { kind: 'clock', value: { bonusOf: 'force-mentale' }, unit: 'minutes', plus: true } },
    { ...sortDeTest('bruits'), id: 'veille-de-test', duration: { kind: 'clock', value: { bonusOf: 'force-mentale' }, unit: 'minutes' } },
  ],
});
/** Effet d'un sort à Durée d'horloge (`until`, minute de jeu), marqué « + » (LRCC 23 l.311) ou non. */
const aHorloge = (sourceSpellId: string, until: number): ActiveEffect => ({
  label: sourceSpellId, bonus: 0, duration: { scale: 'clock', until }, sourceSpellId,
});

describe('spellDurationPlusSource — LDB 47 l.311, #543', () => {
  it('sort source portant `duration.plus` → true (arme-aethyrique, LDB 47 l.319)', () => {
    expect(spellDurationPlusSource(plusEffect(1), catalogueDesDurees)).toBe(true);
  });
  it('sort source SANS marqueur → false (perturbant, LDB 47 l.459)', () => {
    expect(spellDurationPlusSource(noPlusEffect(1), catalogueDesDurees)).toBe(false);
  });
  it('effet sans sort source (non-magique) → false', () => {
    expect(spellDurationPlusSource({ label: 'X', bonus: 0, duration: { scale: 'rounds', left: 1 } }, catalogueDesDurees)).toBe(false);
  });
});

describe('Durée d’horloge « + » — LDB 47 l.311 ; LRCC 23 l.107', () => {
  it('le marqueur « + » d’une Durée d’horloge est lu comme celui d’une Durée en Rounds', () => {
    expect([aHorloge('souillure-de-test', 5), aHorloge('veille-de-test', 5)].map((e) => spellDurationPlusSource(e, catalogueDesDurees))).toEqual([true, false]);
  });

  it('à l’échéance d’horloge, l’effet « + » est GELÉ et l’autre retiré', () => {
    const c = dummy({ activeEffects: [aHorloge('souillure-de-test', 5), aHorloge('veille-de-test', 5), aHorloge('veille-de-test', 9)] });
    const { echus, geles } = echoirLesEffets(c, echuAHorloge(5), undefined, catalogueDesDurees);
    expect(echus.map((e) => [e.sourceSpellId, e.duration])).toEqual([['veille-de-test', { scale: 'clock', until: 5 }]]);
    expect(geles.map((e) => e.sourceSpellId)).toEqual(['souillure-de-test']);
    expect(c.activeEffects!.map((e) => [e.sourceSpellId, e.awaitingExtension])).toEqual([['souillure-de-test', true], ['veille-de-test', undefined]]);
  });

  it('l’offre d’horloge n’est due qu’à partir de son échéance ; celle d’un effet en Rounds l’est toujours', () => {
    const horloge = dummy({ activeEffects: [aHorloge('souillure-de-test', 5)] });
    echoirLesEffets(horloge, echuAHorloge(10), undefined, catalogueDesDurees);
    const [offre] = pendingPlusExtensions(horloge);
    const rounds = dummy({ activeEffects: [plusEffect(1)] });
    endOfRound(rounds, desDuTest, idsDeTest, undefined, catalogueDesDurees);
    expect([4, 5, 6].map((a) => prolongationDue(offre!, a))).toEqual([false, true, true]);
    expect(prolongationDue(pendingPlusExtensions(rounds)[0]!, 0)).toBe(true);
  });

  it('une prolongation réussie donne +1 Round, regelé au Round suivant', () => {
    const c = dummy({ activeEffects: [aHorloge('souillure-de-test', 5)] });
    echoirLesEffets(c, echuAHorloge(5), undefined, catalogueDesDurees);
    resolvePlusExtension(c, pendingPlusExtensions(c)[0]!, true, catalogueDesDurees);
    expect(c.activeEffects!.map((e) => [e.awaitingExtension, e.duration])).toEqual([[undefined, { scale: 'rounds', left: 1 }]]);
    endOfRound(c, desDuTest, idsDeTest, undefined, catalogueDesDurees);
    expect(pendingPlusExtensions(c).map((o) => o.sourceSpellId)).toEqual(['souillure-de-test']);
  });
});

describe('tickDurations/endOfRound — gel à l’expiration au lieu du retrait (#543)', () => {
  it('un sort privé est prolongé selon le catalogue reçu au round', () => {
    const sort = { ...sortDeTest('arme-aethyrique'), id: 'sort-prive-de-prolongation' };
    const avecPlus = catalogueDeTest({
      'spells.json': [{ ...sort, duration: { kind: 'rounds', value: 1, plus: true } }],
    });
    const sansPlus = catalogueDeTest({
      'spells.json': [{ ...sort, duration: { kind: 'rounds', value: 1 } }],
    });
    const rejouer = (catalogue: typeof avecPlus) => {
      const c = dummy({ activeEffects: [{ ...plusEffect(1), sourceSpellId: sort.id }] });
      endOfRound(c, desDuTest, idsDeTest, undefined, catalogue);
      return pendingPlusExtensions(c).map((offre) => offre.sourceSpellId);
    };
    expect([rejouer(avecPlus), rejouer(sansPlus), rejouer(avecPlus)]).toEqual([[sort.id], [], [sort.id]]);
  });

  it('un effet plus-éligible à 0 Round est GELÉ (awaitingExtension), pas retiré', () => {
    const c = dummy({ activeEffects: [plusEffect(1)] });
    endOfRound(c, desDuTest, idsDeTest, undefined, catalogueDesDurees);
    expect(c.activeEffects).toHaveLength(1); // toujours présent
    expect(c.activeEffects![0].awaitingExtension).toBe(true);
    expect(pendingPlusExtensions(c)).toHaveLength(1);
  });

  it('un effet SANS marqueur expire NORMALEMENT (régression, retrait direct)', () => {
    const c = dummy({ activeEffects: [noPlusEffect(1)] });
    const log = endOfRound(c, desDuTest, idsDeTest, undefined, catalogueDesDurees).journal;
    expect(c.activeEffects ?? []).toHaveLength(0);
    expect(log.map((e) => texteDe(e)).join('\n')).toMatch(/se dissipe/);
    expect(pendingPlusExtensions(c)).toHaveLength(0);
  });
});

describe('resolvePlusExtension — Test de Force Mentale (#543)', () => {
  it('succès → +1 Round, dégelé', () => {
    const c = dummy({ activeEffects: [plusEffect(1)] });
    endOfRound(c, desDuTest, idsDeTest, undefined, catalogueDesDurees);
    const offre = pendingPlusExtensions(c)[0];
    const log = resolvePlusExtension(c, offre, true, catalogueDesDurees).journal;
    expect(c.activeEffects).toHaveLength(1);
    expect(offre.effets[0].awaitingExtension).toBeUndefined();
    expect(offre.effets[0].duration).toEqual({ scale: 'rounds', left: 1 });
    expect(log.map((e) => texteDe(e)).join('\n')).toMatch(/prolongé/);
  });

  it('échec/refus → expiration NORMALE (retrait effectif)', () => {
    const c = dummy({ activeEffects: [plusEffect(1)] });
    endOfRound(c, desDuTest, idsDeTest, undefined, catalogueDesDurees);
    const log = resolvePlusExtension(c, pendingPlusExtensions(c)[0], false, catalogueDesDurees).journal;
    expect(c.activeEffects ?? []).toHaveLength(0);
    expect(log.map((e) => texteDe(e)).join('\n')).toMatch(/se dissipe/);
  });

  it('un Sort = (sort, lanceur) : deux lanceurs du même sort sur un porteur → deux offres, issues indépendantes', () => {
    const c = dummy();
    for (const casterId of ['mage-a', 'mage-b']) applyActiveEffect(c, sortDe(casterId, 'force'), [], catalogueDesDurees);
    endOfRound(c, desDuTest, idsDeTest, undefined, catalogueDesDurees);
    const offres = pendingPlusExtensions(c);
    expect(offres.map((o) => o.casterId)).toEqual(['mage-a', 'mage-b']);
    resolvePlusExtension(c, offres[1]!, false, catalogueDesDurees); // le Sort de mage-b expire
    resolvePlusExtension(c, offres[0]!, true, catalogueDesDurees); // celui de mage-a est prolongé
    expect(c.activeEffects!.map((e) => [e.spell!.casterId, e.awaitingExtension, e.duration])).toEqual([['mage-a', undefined, { scale: 'rounds', left: 1 }]]);
  });

  it('deux effets d’un même (sort, lanceur) → UNE offre qui les règle tous deux', () => {
    const c = dummy();
    applyActiveEffect(c, sortDe('mage-a', 'force'), [], catalogueDesDurees);
    applyActiveEffect(c, sortDe('mage-a', 'agilite'), [], catalogueDesDurees);
    endOfRound(c, desDuTest, idsDeTest, undefined, catalogueDesDurees);
    const offres = pendingPlusExtensions(c);
    expect(offres.map((o) => [o.casterId, o.effets.length])).toEqual([['mage-a', 2]]);
    resolvePlusExtension(c, offres[0]!, false, catalogueDesDurees);
    expect(c.activeEffects ?? []).toEqual([]);
  });

  it('RÉPÉTABLE : une prolongation réussie ré-offre à l’expiration SUIVANTE (pas de compteur dédié)', () => {
    const c = dummy({ activeEffects: [plusEffect(1)] });
    endOfRound(c, desDuTest, idsDeTest, undefined, catalogueDesDurees); // Round 1 : expire → gelé
    resolvePlusExtension(c, pendingPlusExtensions(c)[0], true, catalogueDesDurees); // prolongé +1 Round
    expect(pendingPlusExtensions(c)).toHaveLength(0); // dégelé, actif de nouveau
    endOfRound(c, desDuTest, idsDeTest, undefined, catalogueDesDurees); // Round 2 : le Round prolongé s'écoule → re-propose
    expect(pendingPlusExtensions(c)).toHaveLength(1);
  });
});
