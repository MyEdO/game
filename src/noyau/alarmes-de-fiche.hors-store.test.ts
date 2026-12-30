import { describe, it, expect } from 'vitest';
import { sheetAlarms, alarmsFingerprint, atterritSurEtat, empreinteDeFiche } from './alarmesDeFiche';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant, Trauma, ItemInstance } from '../engine/types';
import type { Disease } from '../engine/disease';
import { ciblePsy } from '../engine/psych/ciblage';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLInventaire } from '../engine/items/pose';

const MALADIE = 'maladie-de-fiche';
const PSY = 'affliction-de-fiche';
const GROUPE = 'groupe-de-fiche';
const source = { book: 'livre-du-banc', page: 1 } as const;
const duree = { dice: { n: 1, sides: 2 }, unite: 'days' } as const;

const maladie = {
  id: MALADIE, type: 'maladies', desc: 'Maladie de la fiche du banc', contractDifficulty: 'intermediaire',
  incubation: duree, duration: duree, source,
} as const;

const catalogueA = catalogueDeTest({
  'maladies.json': [{ ...maladie, label: 'Maladie A', symptoms: [] }],
  'psychology.json': [{ id: PSY, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: 'Affliction A', targets: ['groupe', 'individu'], source }],
  'groups.json': [{ id: GROUPE, type: 'groups', label: 'Groupe A' }],
});

const catalogueB = catalogueDeTest({ 'maladies.json': [{ ...maladie, label: 'Maladie B', symptoms: [] }] });
const catalogueVide = catalogueDeTest({});

const mkHero = (mut?: (c: Combatant) => void): Combatant => {
  const c = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', items: [] });
  mut?.(c);
  return c;
};

const mkDisease = (id: string): Disease => ({
  id,
  symptoms: [],
  phase: 'active',
  minutesLeft: 100,
  durationMinutes: 100,
});

const mkItem = (uid: string, enc: number): ItemInstance => ({ uid, kind: 'misc', enc, qualities: [] } as unknown as ItemInstance);

/** `sheetAlarms` sert la règle d'atterrissage (ouverture de la fiche sur l'onglet État à l'apparition
 *  d'une affliction NOUVELLE). Contrat : détecter les afflictions par `key` d'identité + `label` porteur
 *  du compte/degré (les deux seuls champs lus par `alarmsFingerprint`). */
describe('sheetAlarms', () => {
  it('héros sain : aucune affliction', () => {
    expect(sheetAlarms(mkHero(), undefined, catalogueVide)).toEqual([]);
  });

  it('héros corrompu + malade + surchargé : afflictions détectées avec leur libellé porteur de degré', () => {
    const hero = mkHero((c) => {
      c.corruption = 3;
      c.diseases = [mkDisease(MALADIE)];
      poserLInventaire(c, [mkItem('x', 999)]);
    });
    const byKey = Object.fromEntries(sheetAlarms(hero, undefined, catalogueA).map((a) => [a.key, a.label]));
    expect(byKey['corruption']).toBe('Corruption 3');
    expect(byKey[`maladie-${MALADIE}`]).toBe('Maladie A');
    expect(byKey['surcharge']).toBe('Surchargé');
  });

  it('garde la clé de maladie quand son libellé dépend du catalogue', () => {
    const hero = mkHero((c) => { c.diseases = [mkDisease(MALADIE)]; });
    const key = `maladie-${MALADIE}`;
    expect(sheetAlarms(hero, undefined, catalogueA)).toEqual([{ key, label: 'Maladie A' }]);
    expect(sheetAlarms(hero, undefined, catalogueB)).toEqual([{ key, label: 'Maladie B' }]);
    expect(() => sheetAlarms(hero, undefined, catalogueVide)).toThrow(`« ${MALADIE} »`);
    const vue = empreinteDeFiche(hero, undefined, catalogueA);
    expect(atterritSurEtat(hero, vue, undefined, catalogueA)).toBe(false);
    expect(atterritSurEtat(hero, vue, undefined, catalogueB)).toBe(true);
  });

  it('Corruption + DAMNÉ : le libellé porte la mention DAMNÉ (affliction distincte pour l’atterrissage)', () => {
    const hero = mkHero((c) => {
      c.corruption = 5;
      c.damned = true;
    });
    const corr = sheetAlarms(hero, undefined, catalogueVide).find((a) => a.key === 'corruption');
    expect(corr?.label).toBe('Corruption 5 — DAMNÉ');
  });

  it('critiques ACTIVES : affliction « Critiques N » (compte décompté au soin, pas l’historique)', () => {
    const hero = mkHero((c) => { c.criticalWounds = 2; });
    expect(sheetAlarms(hero, undefined, catalogueVide).find((a) => a.key === 'critiques')?.label).toBe('Critiques 2');
  });

  it('trauma cosmétique seul (cicatrice) : pas d’affliction Séquelles', () => {
    const hero = mkHero((c) => {
      c.traumas = [{ label: 'Cicatrice', location: 'corps', cosmetic: true } as Trauma];
    });
    expect(sheetAlarms(hero, undefined, catalogueVide).some((a) => a.key === 'traumas')).toBe(false);
  });

  it('trauma NON cosmétique : affliction « Séquelles N »', () => {
    const hero = mkHero((c) => {
      c.traumas = [{ label: 'Bras cassé', location: 'brasG' } as Trauma];
    });
    expect(sheetAlarms(hero, undefined, catalogueVide).find((a) => a.key === 'traumas')?.label).toBe('Séquelles 1');
  });

  it('deux afflictions ciblées de même type, un Groupe et un individu : deux alarmes, chacune nomme sa Cible (#3045)', () => {
    const hero = mkHero((c) => {
      c.psychState = [
        { type: PSY, cible: ciblePsy.groupe(GROUPE), active: true },
        { type: PSY, cible: ciblePsy.individu('pnj'), active: true },
        { type: PSY, cible: ciblePsy.individu('resiste'), active: false },
      ];
    });
    const nom = (id: string) => (id === 'pnj' ? 'Nom du PNJ' : undefined);
    const psy = sheetAlarms(hero, nom, catalogueA).filter((a) => a.key.startsWith('psych-'));
    expect(new Set(psy.map((a) => a.key)).size).toBe(2);
    expect(psy.map((a) => a.label)).toEqual(['Affliction A (Groupe A)', 'Affliction A (Nom du PNJ)']);
    expect(psy.some((a) => a.label.includes('@'))).toBe(false);
    expect(sheetAlarms(hero, nom, catalogueVide)).toEqual([]);
  });

  it('fingerprint : stable pour le même relevé, différent si une affliction s’ajoute', () => {
    const hero = mkHero((c) => { c.corruption = 1; });
    const fp1 = alarmsFingerprint(sheetAlarms(hero, undefined, catalogueVide));
    const fp2 = alarmsFingerprint(sheetAlarms(hero, undefined, catalogueVide));
    expect(fp1).toBe(fp2);
    hero.mutations = [{ id: 'griffes', type: 'mutations', label: 'Griffes', desc: '', kind: 'physique', roll: 1 }];
    const fp3 = alarmsFingerprint(sheetAlarms(hero, undefined, catalogueVide));
    expect(fp3).not.toBe(fp1);
  });

  it('atterrissage : héros sain jamais ; alarme jamais vue oui ; empreinte vue non ; alarme nouvelle oui', () => {
    expect(atterritSurEtat(mkHero(), undefined, undefined, catalogueVide)).toBe(false);
    const hero = mkHero((c) => { c.corruption = 2; });
    expect(empreinteDeFiche(hero, undefined, catalogueVide)).toBe('corruption:Corruption 2');
    expect(atterritSurEtat(hero, undefined, undefined, catalogueVide)).toBe(true);
    expect(atterritSurEtat(hero, 'corruption:Corruption 2', undefined, catalogueVide)).toBe(false);
    hero.corruption = 3;
    expect(atterritSurEtat(hero, 'corruption:Corruption 2', undefined, catalogueVide)).toBe(true);
  });
});
