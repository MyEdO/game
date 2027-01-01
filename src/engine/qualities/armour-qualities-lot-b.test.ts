import { elanFixe } from '../elan.testkit';
import { describe, it, expect } from 'vitest';
import * as armure from '../items/armure';
import { recomputeLoadout } from '../items/armesDuPorteur';
import { itemFromTrappingById } from '../items/gabarit';
import { critiqueIgnore } from '../toucheResolue';
import type { Combatant, HitLocation, ItemInstance } from '../types';
import { blessuresDeBase, blessuresSurLeProfil } from '../combattantDeTest.testkit';
import { idsDeTest } from '../idsDeTest.testkit';
import { wardSaves } from '../traits/dispatch';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';

/**
 * Lot B — Atouts/Défauts d'armure intrinsèques (LDB 63, Qualités des armures) :
 * Flexible (superposition), Impénétrable (Critiques impairs ignorés),
 * Partielle (PA ignorés sur pair/Critique, sur pair seul au cœur 5e), Points faibles (PA ignorés sur Critique Empaleuse).
 */
const source = { book: 'livre-de-base', page: 299 } as const;
const CAT = catalogueDeTest({
  'weaponGroups.json': [{ id: 'cuir-souple', type: 'weaponGroups', label: 'Cuir souple', kind: 'armour', matiere: 'leather', couche: 0, rangDePort: 'souple', source }],
  'qualities.json': [
    { id: 'flexible', type: 'qualities', label: 'Flexible', polarite: 'atout', subType: 'armure', source, capabilities: { layerable: true } },
    { id: 'impenetrable', type: 'qualities', label: 'Impénétrable', polarite: 'atout', subType: 'armure', source, capabilities: { critiquesIgnores: 'jetImpair' } },
    {
      id: 'partielle', type: 'qualities', label: 'Partielle', polarite: 'defaut', subType: 'armure', source,
      capabilities: { apIgnoredOnEven: true, apIgnoredOnCrit: true },
      variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 306 }, capabilities: { apIgnoredOnEvenLocation: true } }],
    },
    { id: 'points-faibles', type: 'qualities', label: 'Points faibles', polarite: 'defaut', subType: 'armure', source, capabilities: { apIgnoredOnImpaleCrit: true } },
  ],
});
const CAT_5E = catalogueDeTest({ ...livreDe(CAT), coeur: '5e' });
const wornArmourPoints = (pieces: readonly ItemInstance[]) => armure.wornArmourPoints(pieces, undefined, CAT);
const ignoredArmourAP = (c: Combatant, loc: Parameters<typeof armure.ignoredArmourAP>[1], hit: Parameters<typeof armure.ignoredArmourAP>[2]) =>
  armure.ignoredArmourAP(c, loc, hit, CAT);
const impairIgnore = (c: Combatant, loc: HitLocation) => critiqueIgnore({ origine: 'coup-critique', relance: true }, 33, c, loc, CAT);

let uidSeq = 0;
const piece = (name: string, pa: number, locs: ItemInstance['locs'], qualities: string[] = []): ItemInstance =>
  ({ uid: `it-${uidSeq++}`, label: name, kind: 'armor', equipped: true, pa, locs, qualities: qualities.map((id) => ({ id })), enc: 1 } as ItemInstance);

function wearer(items: ItemInstance[]): Combatant {
  return blessuresSurLeProfil({
    id: 'w', label: 'W', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, items,
  }) as Combatant;
}

describe('Flexible — superposition (LDB 63 : « les bénéfices des deux »)', () => {
  it('mailles Flexible + plastron rigide au corps → PA cumulés', () => {
    const ap = wornArmourPoints([
      piece('Chemise de mailles', 2, ['corps'], ['flexible']),
      piece('Plastron', 3, ['corps']),
    ]);
    expect(ap.corps).toBe(5);
  });
  it('deux pièces RIGIDES au même endroit → seule la meilleure compte (pas de cumul)', () => {
    const ap = wornArmourPoints([piece('Plastron', 3, ['corps']), piece('Cuir', 1, ['corps'])]);
    expect(ap.corps).toBe(3);
  });
  it('deux pièces Flexibles → pas de cumul entre elles', () => {
    const ap = wornArmourPoints([
      piece('Mailles A', 2, ['corps'], ['flexible']),
      piece('Mailles B', 1, ['corps'], ['flexible']),
    ]);
    expect(ap.corps).toBe(2);
  });
});

describe('Cuir souple — couche sous toute autre armure (LDB 63 l.58, l.72 ; #4820)', () => {
  const souple = (pa = 1): ItemInstance => ({ ...piece('Justaucorps de cuir', pa, ['corps']), subType: 'cuir-souple' });
  const mailles = (pa = 2): ItemInstance => piece('Chemise de mailles', pa, ['corps'], ['flexible']);
  const plates = (pa = 3): ItemInstance => piece('Plastron', pa, ['corps']);
  it('cuir souple + mailles + plates → PA des trois couches cumulés', () => {
    expect(wornArmourPoints([souple(), mailles(), plates(2)]).corps).toBe(5);
  });
  it('cuir souple + plates → PA cumulés', () => {
    expect(wornArmourPoints([souple(), plates(2)]).corps).toBe(3);
  });
  it('cuir souple + mailles → PA cumulés', () => {
    expect(wornArmourPoints([souple(), mailles()]).corps).toBe(3);
  });
  it('deux pièces de cuir souple → seule la meilleure compte', () => {
    expect(wornArmourPoints([souple(1), souple(2)]).corps).toBe(2);
  });
  it('Partielle sur la couche rigide → seule sa pièce est ignorée, le cuir souple reste', () => {
    const c = wearer([souple(), { ...plates(2), qualities: [{ id: 'partielle' }] }]);
    expect(ignoredArmourAP(c, 'corps', { roll: 44, critical: false, empaleuse: false })).toBe(2);
  });
  it('Points faibles sur le cuir souple → seul son PA est ignoré sur Critique Empaleuse', () => {
    const c = wearer([{ ...souple(), qualities: [{ id: 'points-faibles' }] }, plates()]);
    expect(ignoredArmourAP(c, 'corps', { roll: 44, critical: true, empaleuse: true })).toBe(1);
  });
});

describe('Partielle — PA ignorés sur jet PAIR ou Coup Critique (LDB 63)', () => {
  const c = wearer([piece('Calotte de cuir', 1, ['tete'], ['partielle'])]);
  it('jet pair → PA de la pièce ignorés', () => {
    expect(ignoredArmourAP(c, 'tete', { roll: 44, critical: false, empaleuse: false })).toBe(1);
  });
  it('Coup Critique → PA ignorés même sur un jet impair', () => {
    expect(ignoredArmourAP(c, 'tete', { roll: 33, critical: true, empaleuse: false })).toBe(1);
  });
  it('jet impair sans Critique → PA conservés', () => {
    expect(ignoredArmourAP(c, 'tete', { roll: 33, critical: false, empaleuse: false })).toBe(0);
  });
  it('avec une couche Flexible NON-Partielle dessous, seule la pièce Partielle est ignorée', () => {
    const layered = wearer([
      piece('Coiffe de mailles', 2, ['tete'], ['flexible']),
      piece('Heaume ouvert', 1, ['tete'], ['partielle']),
    ]);
    expect(ignoredArmourAP(layered, 'tete', { roll: 44, critical: false, empaleuse: false })).toBe(1);
  });
});

describe('Partielle au cœur 5e — PA ignorés sur un numéro de Localisation PAIR (CRB 087 l.48 ; CRB 036 l.19)', () => {
  const c = wearer([piece('Calotte de cuir', 1, ['tete'], ['partielle'])]);
  const ignores = (roll: number, critical = false) => armure.ignoredArmourAP(c, 'tete', { roll, critical, empaleuse: false }, CAT_5E);
  it('jet 23, Localisation 32 paire → PA ignorés ; jet 32, Localisation 23 impaire → PA conservés', () => {
    expect([ignores(23), ignores(32)]).toEqual([1, 0]);
  });
  it('un Coup Critique sur une Localisation impaire laisse les PA', () => {
    expect(ignores(32, true)).toBe(0);
  });
});

describe('Points faibles — PA ignorés sur Critique d’une arme Empaleuse (LDB 63)', () => {
  const c = wearer([piece('Plastron de cuir', 2, ['corps'], ['points-faibles'])]);
  it('Critique + Empaleuse → PA ignorés', () => {
    expect(ignoredArmourAP(c, 'corps', { roll: 33, critical: true, empaleuse: true })).toBe(2);
  });
  it('Critique sans Empaleuse / Empaleuse sans Critique → PA conservés', () => {
    expect(ignoredArmourAP(c, 'corps', { roll: 33, critical: true, empaleuse: false })).toBe(0);
    expect(ignoredArmourAP(c, 'corps', { roll: 31, critical: false, empaleuse: true })).toBe(0);
  });
});

describe('Impénétrable — Critiques impairs ignorés (LDB 63)', () => {
  it('pièce Impénétrable avec PA restants à la localisation', () => {
    const c = wearer([piece('Heaume', 2, ['tete'], ['impenetrable', 'points-faibles'])]);
    expect(impairIgnore(c, 'tete')).toBe(true);
    expect(impairIgnore(c, 'corps')).toBe(false);
  });
  it('pièce à 0 PA (LDB 63 l.19) → protège encore ; inutilisable sous 0 (LDB 63 l.21) → ne protège plus', () => {
    const usee = piece('Heaume', 2, ['tete'], ['impenetrable']);
    usee.usure = { tete: 2 };
    expect(impairIgnore(wearer([usee]), 'tete')).toBe(true);
    usee.usure = { tete: 3 };
    expect(impairIgnore(wearer([usee]), 'tete')).toBe(false);
  });
});

describe('Gardée — l’Indice de l’instance passe à la Protection (RM 05 l.235-237)', () => {
  it.each([7, 8, 9])('l’armure portée à l’Indice %i donne Protection %i', (indice) => {
    const plastron = itemFromTrappingById('plastron', idsDeTest)!;
    const c = wearer([{ ...plastron, equipped: true, qualities: [...plastron.qualities, { id: 'gardee', value: indice }] }]);
    recomputeLoadout(c);
    expect(wardSaves({ traits: c.traits ?? [] })).toEqual([indice]);
  });
});
