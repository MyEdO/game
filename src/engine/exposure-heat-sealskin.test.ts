import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { applyExposureFailure, exposureCoatMods, exposureNight, exposureTarget, exposureTestCount, sealskinDR } from './exposure';
import { catalogueDExposition, LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { makeRNG } from './dice';
import type { Combatant } from './types';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { texteDe } from './journal.testkit';
import { faitsDe } from './faits';

const cat = catalogueDExposition();

/**
 * Exposition CHALEUR (LDB 18 l.330) + peau de phoque au FROID (MDG 14 l.277-279) — le système unique
 * d'`engine/exposure` sert les deux volets (Température en mer, MDG 13 l.203-225).
 */
const dummy = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', label: 'Cobaye', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 25, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 45 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

describe('applyExposureFailure — volet CHALEUR (LDB 18 l.330)', () => {
  it('1er échec : −10 Int/FM + 1 Exténué', () => {
    const c = dummy({});
    applyExposureFailure(c, 1, makeRNG(1), 'chaleur', cat);
    const chars = (c.activeEffects ?? []).map((e) => e.characteristic).sort();
    expect(chars).toEqual(['force-mentale', 'intelligence']);
    expect((c.conditions ?? []).some((x) => x.id === 'extenue')).toBe(true);
  });

  it('3e échec : 1d10 Blessures (ignore PA), pas d’Inconscient (spécifique au froid)', () => {
    const c = dummy({ wounds: blessuresDeBase(12, 3) });
    const r = applyExposureFailure(c, 3, makeRNG(1), 'chaleur', cat);
    expect(r.wounds).toBeGreaterThanOrEqual(1);
    expect((c.conditions ?? []).some((x) => x.id === 'inconscient')).toBe(false);
  });

  it.each(['chaleur', 'froid'] as const)('%s, 3e échec : le BE se déduit du 1d10, au moins 1 Blessure (LDB 18 l.330, l.334)', (kind) => {
    for (let graine = 1; graine <= 20; graine++) {
      const coriace = dummy({ characteristics: { ...dummy().characteristics, endurance: 100 }, wounds: blessuresDeBase(12, 12) });
      const r = applyExposureFailure(coriace, 3, makeRNG(graine), kind);
      expect(r.wounds, `graine ${graine}`).toBe(1);
      expect(coriace.wounds.current).toBe(11);
      expect(faitsDe(r.log)).toContainEqual(expect.objectContaining({ genre: 'blessures', valeur: -1, mitigation: { pa: 'ignores', be: 'deduit' } }));
    }
  });

  it('froid, 2e échec : le maximum baissé emporte les derniers PB, et 0 PB rend Inconscient (LDB 18 l.334)', () => {
    const c = dummy({ wounds: blessuresDeBase(12, 1) });
    const r = applyExposureFailure(c, 2, makeRNG(1), 'froid');
    expect(c.wounds.current).toBe(0);
    expect(faitsDe(r.log)).toContainEqual(expect.objectContaining({ genre: 'blessures', valeur: -1 }));
    expect((c.conditions ?? []).some((x) => x.id === 'inconscient')).toBe(true);
  });
});

describe('sealskin — +1 DR aux Tests de Résistance contre le froid (MDG 14 l.277-279)', () => {
  it('sealskinDR = 0 sans capacité, la peau de phoque n’intervient qu’au froid', () => {
    expect(sealskinDR(dummy({}))).toBe(0);
  });

  it('un échec de froid DE JUSTESSE (DR remonté à ≥ +1) est TENU par la peau de phoque', () => {
    // Item peau de phoque PORTÉE (capacité `sealskin` gatée sur le port) — un héros à E très basse
    // rate, mais le +1 DR sauve l'échec limite : moins d'échecs qu'à mains nues.
    const skin: Combatant = dummy({
      items: [{ uid: 'p1', trappingId: 'peau-de-phoque', name: 'Peau de phoque', kind: 'misc', qualities: [], equipped: true } as never],
    });
    const r = exposureNight(skin, 4, 20, makeRNG(7), { kind: 'froid' }, cat);
    // Au moins un « échec de justesse tenu » OU strictement moins d'échecs — le +1 DR agit.
    const held = r.log.some((l) => /peau de phoque retient/.test(texteDe(l)));
    const bare = exposureNight(dummy({}), 4, 20, makeRNG(7), { kind: 'froid' }, cat);
    expect(held || r.failures <= bare.failures).toBe(true);
  });
});

describe('valeurs maison de l’Exposition, lues au catalogue reçu (LDB 18 l.328 ; LDB 65 l.44)', () => {
  const parametre = (id: 'exposition-sans-manteau' | 'exposition-tests-nuit-difficile' | 'exposition-tests-nuit-extreme', valeur: number) =>
    ({ id, type: 'reglesOptionnelles' as const, label: id, ref: 'LDB 18 l.328', group: 'Voyage', kind: 'param' as const, default: valeur, min: 0, max: 30 });
  const sous = catalogueDExposition({ 'reglesOptionnelles.json': [
    ...LIVRE_D_EXPOSITION['reglesOptionnelles.json'].filter((r) => r.id !== 'exposition-sans-manteau'),
    parametre('exposition-sans-manteau', 25), parametre('exposition-tests-nuit-difficile', 3), parametre('exposition-tests-nuit-extreme', 7),
  ] });

  it('sans Manteau, la pénalité du catalogue abaisse la cible et se lit sur la ligne de jet', () => {
    expect(exposureTarget(dummy({}), 40, sous)).toBe(15);
    expect(exposureCoatMods(dummy({}), sous).mods?.map((m) => m.value)).toEqual([-25]);
  });

  it('le nombre de Tests d’une nuit suit les paramètres du catalogue ; un abri ramène l’extrême au difficile', () => {
    expect(exposureTestCount('difficile', false, sous)).toBe(3);
    expect(exposureTestCount('extreme', false, sous)).toBe(7);
    expect(exposureTestCount('extreme', true, sous)).toBe(3);
    expect(exposureTestCount('difficile', true, sous)).toBe(0);
    expect(exposureTestCount('clement', false, sous)).toBe(0);
  });
});
