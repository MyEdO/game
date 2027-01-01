import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { applyExposureFailure, exposureCoatMods, drDExposition, exposureTestCount } from './exposure';
import { perteSansCritique } from './conditions';
import { catalogueDExposition, LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { makeRNG } from './dice';
import type { Combatant } from './types';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { faitsDe } from './faits';
import { nomDe } from './nom';
import { t } from '../i18n';

const cat = catalogueDExposition();

/**
 * Exposition CHALEUR (LDB 18 l.328) + peau de phoque au FROID (MDG 76 l.43-45) — le système unique
 * d'`engine/exposure` sert les deux volets (Température en mer, MDG 63 l.43-65).
 */
const dummy = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', label: 'Cobaye', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 25, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 45 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

describe('applyExposureFailure — volet CHALEUR (LDB 18 l.328)', () => {
  it('1er échec : −10 Int/FM, dits par le fait de privation, et le fait de +1 Exténué à la source de l’Exposition', () => {
    const c = dummy({});
    const { log } = applyExposureFailure(c, 1, makeRNG(1).int(1, 10), 'chaleur', 0, cat, perteSansCritique(cat));
    const chars = (c.activeEffects ?? []).map((e) => e.characteristic).sort();
    expect(chars).toEqual(['force-mentale', 'intelligence']);
    expect(log.filter((e) => e.sorte === 'fait' && e.fait.genre === 'privation')).toEqual([
      { sorte: 'fait', fait: { genre: 'privation', cible: c.id, camp: 'groupe', besoin: 'chaleur', valeur: 1 }, nom: nomDe(c) },
    ]);
    expect(log.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat')).toMatchObject([
      { sorte: 'fait', fait: { genre: 'etat', cible: c.id, id: 'extenue', valeur: 1 }, source: { entite: { kind: 'regle', id: 'exposition' }, libelle: t('exp.labelChaleur') } },
    ]);
  });

  it('3e échec : 1d10 Blessures (ignore PA), pas d’Inconscient (spécifique au froid)', () => {
    const c = dummy({ wounds: blessuresDeBase(12, 3) });
    const r = applyExposureFailure(c, 3, makeRNG(1).int(1, 10), 'chaleur', 0, cat, perteSansCritique(cat));
    expect(r.wounds).toBeGreaterThanOrEqual(1);
    expect((c.conditions ?? []).some((x) => x.id === 'inconscient')).toBe(false);
  });

  it.each(['chaleur', 'froid'] as const)('%s, 3e échec : le BE se déduit du 1d10, au moins 1 Blessure (LDB 18 l.328, l.332)', (kind) => {
    for (let graine = 1; graine <= 20; graine++) {
      const coriace = dummy({ characteristics: { ...dummy().characteristics, endurance: 100 }, wounds: blessuresDeBase(12, 12) });
      const r = applyExposureFailure(coriace, 3, makeRNG(graine).int(1, 10), kind, 0, cat, perteSansCritique(cat));
      expect(r.wounds, `graine ${graine}`).toBe(1);
      expect(coriace.wounds.current).toBe(11);
      expect(faitsDe(r.log)).toContainEqual(expect.objectContaining({ genre: 'blessures', valeur: -1, mitigation: { pa: 'ignores', be: 'deduit' } }));
    }
  });

  it('froid, 2e échec : le maximum baissé emporte les derniers PB, et 0 PB rend Inconscient, dit par son seul fait (LDB 18 l.332)', () => {
    const c = dummy({ wounds: blessuresDeBase(12, 1) });
    const r = applyExposureFailure(c, 2, makeRNG(1).int(1, 10), 'froid', 0, cat, perteSansCritique(cat));
    expect(c.wounds.current).toBe(0);
    expect(faitsDe(r.log)).toContainEqual(expect.objectContaining({ genre: 'blessures', valeur: -1 }));
    expect(faitsDe(r.log).filter((f) => f.genre === 'etat' && f.id === 'inconscient')).toMatchObject([{ genre: 'etat', cible: c.id, id: 'inconscient', valeur: 1 }]);
    expect(r.log.filter((e) => e.sorte === 'fait' && e.fait.genre === 'privation')).toEqual([
      { sorte: 'fait', fait: { genre: 'privation', cible: c.id, camp: 'groupe', besoin: 'froid', valeur: 1, aggrave: true }, nom: nomDe(c) },
    ]);
    expect((c.conditions ?? []).some((x) => x.id === 'inconscient')).toBe(true);
  });
});

describe('peau de phoque — +1 DR aux Tests de Résistance contre le froid (MDG 76 l.45)', () => {
  it('la peau de phoque portée donne sa ligne au froid seul ; au paquetage, rien', () => {
    const peau = (equipped: boolean) => dummy({ items: [{ uid: 'p', trappingId: 'peau-de-phoque', label: 'Peau de test', kind: 'misc', qualities: [], equipped, enc: 1, capabilities: { drContreLeFroid: 1 } }] });
    expect(drDExposition(peau(true), 'froid', cat)).toEqual([{ label: 'Peau de test', famille: 'jet', dr: 1, ref: { category: 'trappings', id: 'peau-de-phoque' } }]);
    expect(drDExposition(peau(true), 'chaleur', cat)).toEqual([]);
    expect(drDExposition(peau(false), 'froid', cat)).toEqual([]);
  });
});

describe('valeurs maison de l’Exposition, lues au catalogue reçu (LDB 18 l.326 ; LDB 65 l.44)', () => {
  const parametre = (id: 'exposition-sans-manteau' | 'exposition-tests-nuit-difficile' | 'exposition-tests-nuit-extreme', valeur: number) =>
    ({ id, type: 'reglesOptionnelles' as const, label: id, citation: 'LDB 18 l.326', group: 'Voyage', kind: 'param' as const, default: valeur, min: 0, max: 30 });
  const sous = catalogueDExposition({ 'reglesOptionnelles.json': [
    ...LIVRE_D_EXPOSITION['reglesOptionnelles.json'].filter((r) => r.id !== 'exposition-sans-manteau'),
    parametre('exposition-sans-manteau', 25), parametre('exposition-tests-nuit-difficile', 3), parametre('exposition-tests-nuit-extreme', 7),
  ] });

  it('sans Manteau, la pénalité du catalogue est la ligne du Test de froid, aucune au Test de chaleur', () => {
    expect(exposureCoatMods(dummy({}), 'froid', sous).map((m) => m.value)).toEqual([-25]);
    expect(exposureCoatMods(dummy({}), 'chaleur', sous)).toEqual([]);
  });

  it('le nombre de Tests d’une nuit suit les paramètres du catalogue ; un abri ramène l’extrême au difficile', () => {
    expect(exposureTestCount('difficile', false, sous)).toBe(3);
    expect(exposureTestCount('extreme', false, sous)).toBe(7);
    expect(exposureTestCount('extreme', true, sous)).toBe(3);
    expect(exposureTestCount('difficile', true, sous)).toBe(0);
    expect(exposureTestCount('clement', false, sous)).toBe(0);
  });
});
