import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { Characteristics, Combatant, ItemInstance } from './types';
import { encumbrancePenalties, effectiveMovement } from './encumbrance';
import { charModLines, effectiveChar, malusDAgiliteDEncombrement } from './characteristics';
import { refDeRegle } from './reglesChiffrees';
import { poserLEtat } from './poseDesEtats';
import { stacks } from './pionsDEtat';
import { projeterLesEtats } from './conditions';
import { applyTravelFatigue } from './travel';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe, composer } from '../data/schemas/catalogue/catalogue';
import { poserLInventaire } from './items/pose';

const source = { book: 'livre-de-base' };
/** Les quatre paliers déclarés par la suite (LDB 61 l.35-40), aux valeurs du témoin, le palier 2 à variante de cœur 5e
 *  qui pose un plancher d'Agilité (CRB 085 l.42) et aucun Exténué supplémentaire ; l'État qui réduit le Mouvement de
 *  moitié, et l'Exténué. */
const CAT = catalogueDeTest({
  'encumbranceTiers.json': [
    { id: 'palier-0', type: 'encumbranceTiers', label: 'Palier 0', tier: 0, movePenalty: 0, moveFloor: 0, agilityPenalty: 0, agilityFloor: null, travelFatigue: 0, extenueSupplementaire: 0, immobile: false, source },
    { id: 'palier-1', type: 'encumbranceTiers', label: 'Palier 1', tier: 1, movePenalty: 1, moveFloor: 3, agilityPenalty: -15, agilityFloor: null, travelFatigue: 4, extenueSupplementaire: 2, immobile: false, source },
    {
      id: 'palier-2', type: 'encumbranceTiers', label: 'Palier 2', tier: 2, movePenalty: 2, moveFloor: 2, agilityPenalty: -25, agilityFloor: null, travelFatigue: 5, extenueSupplementaire: 1, immobile: false, source,
      variants: [{ when: { coeur: '5e' }, tier: 2, movePenalty: 2, moveFloor: 2, agilityPenalty: -25, agilityFloor: 12, travelFatigue: 5, extenueSupplementaire: 0, immobile: false }],
    },
    { id: 'palier-3', type: 'encumbranceTiers', label: 'Palier 3', tier: 3, movePenalty: null, moveFloor: 0, agilityPenalty: 0, agilityFloor: null, travelFatigue: 0, extenueSupplementaire: 1, immobile: true, source },
  ],
  'regles.json': [{ id: 'encombrement', type: 'regles', label: 'Encombrement', source, desc: 'Encombrement du témoin.' }],
  'etats.json': [
    { id: 'sonne', type: 'etats', label: 'Sonné', marqueCouleur: '#6a6a90', source, gating: { movement: 'half' } },
    { id: 'extenue', type: 'etats', label: 'Exténué', marqueCouleur: '#8a7a5a', source },
  ],
  'qualities.json': [{
    id: 'volumineux', type: 'qualities', label: 'Volumineux', polarite: 'defaut', subType: 'objet', source,
    capabilities: { encDelta: 1, encPorteeUn: true, fatigueDuVoyageDoublee: true },
    variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 299 }, capabilities: { encDelta: 1, encPorteeUn: true } }],
  }],
});
const CAT_5E = composer(bibliothequeDe(CAT), { regles: livreDe(CAT).regles ?? {}, coeur: '5e' });

// F=30,E=30 → BF+BE = 3+3 = 6 → capacité d'Encombrement = 6 (LDB 61 l.5).
const chars = (F = 30, E = 30): Characteristics => ({
  'capacite-de-combat': 30, 'capacite-de-tir': 30, force: F, endurance: E, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30,
});

function combatant(opts: { force?: number; endurance?: number; movement?: number; enc?: number; agilite?: number }): Combatant {
  const enc = opts.enc ?? 0;
  const items: ItemInstance[] = enc > 0 ? [{ uid: 'x', label: 'charge', kind: 'misc', qualities: [], enc, equipped: false }] : [];
  return blessuresSurLeProfil({
    id: 'c', label: 'Test', camp: 'groupe',
    characteristics: { ...chars(opts.force, opts.endurance), agilite: opts.agilite ?? 30 },
    wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items, skills: [], talents: [], movement: opts.movement ?? 4,
  });
}

describe('encumbrancePenalties — paliers du Livre de base (p.295)', () => {
  it('sous ou à la limite (capacité 6) : aucune pénalité', () => {
    for (const enc of [0, 3, 6]) {
      const p = encumbrancePenalties(combatant({ enc }), CAT);
      expect(p).toMatchObject({ tier: 0, movePenalty: 0, agilityPenalty: 0, travelFatigue: 0, immobile: false });
    }
  });

  it('au-delà de la limite jusqu’au double (7→12) : palier 1', () => {
    for (const enc of [7, 12]) {
      const p = encumbrancePenalties(combatant({ enc }), CAT);
      expect(p).toMatchObject({ tier: 1, movePenalty: 1, moveFloor: 3, agilityPenalty: -15, travelFatigue: 4, immobile: false });
    }
  });

  it('au-delà du double jusqu’au triple (13→18) : palier 2', () => {
    for (const enc of [13, 18]) {
      const p = encumbrancePenalties(combatant({ enc }), CAT);
      expect(p).toMatchObject({ tier: 2, movePenalty: 2, moveFloor: 2, agilityPenalty: -25, travelFatigue: 5, immobile: false });
    }
  });

  it('plus de trois fois la limite (≥19) : immobilisé', () => {
    const p = encumbrancePenalties(combatant({ enc: 19 }), CAT);
    expect(p).toMatchObject({ tier: 3, immobile: true });
  });

  it('la capacité dérive bien de BF + BE', () => {
    // F=40,E=20 → 4+2 = 6 ; enc 7 dépasse → palier 1
    expect(encumbrancePenalties(combatant({ force: 40, endurance: 20, enc: 7 }), CAT).tier).toBe(1);
    // F=50,E=50 → 5+5 = 10 ; enc 10 = limite → palier 0
    expect(encumbrancePenalties(combatant({ force: 50, endurance: 50, enc: 10 }), CAT).tier).toBe(0);
  });
});

describe('effectiveMovement', () => {
  it('non surchargé : Mouvement inchangé', () => {
    expect(effectiveMovement(combatant({ movement: 4, enc: 0 }), CAT)).toBe(4);
  });
  it('palier 1 : −1 avec plancher 3 (M4 → 3)', () => {
    expect(effectiveMovement(combatant({ movement: 4, enc: 8 }), CAT)).toBe(3);
  });
  it('palier 2 : −2 avec plancher 2 (M4 → 2)', () => {
    expect(effectiveMovement(combatant({ movement: 4, enc: 14 }), CAT)).toBe(2);
  });
  it('immobilisé : Mouvement 0', () => {
    expect(effectiveMovement(combatant({ movement: 4, enc: 20 }), CAT)).toBe(0);
  });
  it('garde-fou : un Mouvement déjà bas n’est jamais augmenté par le plancher', () => {
    expect(effectiveMovement(combatant({ movement: 2, enc: 8 }), CAT)).toBe(2); // min(2, max(1,3)) = 2
    expect(effectiveMovement(combatant({ movement: 3, enc: 14 }), CAT)).toBe(2); // min(3, max(1,2)) = 2
  });
  it('Sonné : déplacement réduit de moitié, arrondi à l’inférieur (LDB 16 l.125)', () => {
    const c = combatant({ movement: 4, enc: 0 });
    projeterLesEtats(c, [...c.conditions, { id: 'sonne', value: 1 }]);
    expect(effectiveMovement(c, CAT)).toBe(2); // 4 → 2
    const odd = combatant({ movement: 3, enc: 0 });
    projeterLesEtats(odd, [...odd.conditions, { id: 'sonne', value: 1 }]);
    expect(effectiveMovement(odd, CAT)).toBe(1); // floor(3/2) = 1
  });
});

describe('effectiveMovement : la fraction que `moveScale` écrit', () => {
  const sous = (movement: number, ...fractions: [number, number][]): Combatant => ({
    ...combatant({ movement, enc: 0 }),
    activeEffects: fractions.map(([num, den]) => ({ label: `${num}/${den}`, bonus: 0, duration: { scale: 'permanent' as const }, passive: [{ op: 'moveScale' as const, num, den }] })),
  });
  it.each<[string, number, [number, number][], number]>([
    ['la statue ne bouge pas (VDM 28-33)', 4, [[0, 1]], 0],
    ['le Mouvement doublé (Lustria 53 l.116)', 4, [[2, 1]], 8],
    ['la moitié, arrondie à l’inférieur (LDB 18 l.218)', 5, [[1, 2]], 2],
    ['deux moitiés n’en font qu’une (LDB 46 l.122)', 8, [[1, 2], [1, 2]], 4],
    ['deux doublements n’en font qu’un (LDB 46 l.122)', 4, [[2, 1], [2, 1]], 8],
    ['le meilleur bonus et la pire pénalité (LDB 46 l.122)', 4, [[2, 1], [1, 2]], 4],
    ['la statue l’emporte sur la moitié et le double', 4, [[1, 2], [0, 1], [2, 1]], 0],
  ])('%s', (_, movement, fractions, attendu) => {
    expect(effectiveMovement(sous(movement, ...fractions), CAT)).toBe(attendu);
  });
  it('l’État qui réduit de moitié ne se cumule pas avec la séquelle (LDB 16 l.125)', () => {
    const c = sous(8, [1, 2]);
    projeterLesEtats(c, [{ id: 'sonne', value: 1 }]);
    expect(effectiveMovement(c, CAT)).toBe(4);
  });
});

describe('Encombrement : malus de la Caractéristique Agilité (LDB 61 l.38-39 ; CRB 085 l.41-42, l.47)', () => {
  const ligne = (c: Combatant, cat = CAT) => charModLines(c, 'agilite', cat).filter((l) => l.ref?.id === refDeRegle('encombrement').id);

  it('cœur 4e : la Caractéristique porte le malus du palier, en ligne nommée par sa règle, sans plancher', () => {
    expect(effectiveChar(combatant({ enc: 0 }), 'agilite', CAT)).toBe(30);
    expect(effectiveChar(combatant({ enc: 8 }), 'agilite', CAT)).toBe(15);
    expect(effectiveChar(combatant({ enc: 14 }), 'agilite', CAT)).toBe(5);
    expect(effectiveChar(combatant({ enc: 14, agilite: 8 }), 'agilite', CAT)).toBe(-17);
    expect(ligne(combatant({ enc: 14 }))).toMatchObject([{ value: -25, ref: refDeRegle('encombrement') }]);
    expect(ligne(combatant({ enc: 0 }))).toEqual([]);
  });

  it('au palier 0, l’Agilité se lit nue sans que le catalogue déclare de paliers (`palierAtteint`)', () => {
    const sansPaliers = catalogueDeTest({});
    expect(effectiveChar(combatant({ enc: 3 }), 'agilite', sansPaliers)).toBe(30);
    expect(charModLines(combatant({ enc: 3 }), 'agilite', sansPaliers)).toEqual([]);
  });

  it('cœur 5e : le plancher borne le malus sans relever une Agilité déjà en dessous', () => {
    expect(effectiveChar(combatant({ enc: 14, agilite: 30 }), 'agilite', CAT_5E)).toBe(12);
    expect(effectiveChar(combatant({ enc: 14, agilite: 50 }), 'agilite', CAT_5E)).toBe(25);
    expect(effectiveChar(combatant({ enc: 14, agilite: 8 }), 'agilite', CAT_5E)).toBe(8);
    expect(malusDAgiliteDEncombrement(combatant({ enc: 14, agilite: 30 }), CAT_5E)).toBe(-18);
    expect(ligne(combatant({ enc: 14, agilite: 8 }), CAT_5E)).toEqual([]);
  });

  it('cœur 5e : le plancher se mesure sur l’Agilité sans le malus, contributions volatiles comprises', () => {
    const c = combatant({ enc: 14, agilite: 30 });
    c.activeEffects = [{ label: 'Effet de test', characteristic: 'agilite', bonus: -15, duration: { scale: 'rounds', left: 3 } }];
    expect(effectiveChar(c, 'agilite', CAT_5E)).toBe(12);
    expect(malusDAgiliteDEncombrement(c, CAT_5E)).toBe(-3);
  });
});

describe('Encombrement : Exténué supplémentaire d’un gain d’une autre cause (LDB 61 l.33 ; CRB 085 l.34)', () => {
  it('cœur 4e : le porteur Surchargé gagne en plus les pions de son palier, le porteur léger rien de plus', () => {
    const leger = combatant({ enc: 3 });
    poserLEtat(leger, 'extenue', 1, CAT);
    expect(stacks(leger, 'extenue')).toBe(1);
    const palier1 = combatant({ enc: 8 });
    poserLEtat(palier1, 'extenue', 1, CAT);
    expect(stacks(palier1, 'extenue')).toBe(3);
    const palier2 = combatant({ enc: 14 });
    poserLEtat(palier2, 'extenue', 1, CAT);
    expect(stacks(palier2, 'extenue')).toBe(2);
  });

  it('cœur 4e : la fatigue de voyage de la Surcharge elle-même ne pose que son palier', () => {
    const c = combatant({ enc: 8 });
    applyTravelFatigue(c, CAT);
    expect(stacks(c, 'extenue')).toBe(4);
  });

  it('Volumineux porté double la fatigue de voyage au cœur 4e, pas au cœur 5e (LDB 60 l.62 ; CRB 084 l.37-39)', () => {
    const avecVolumineux = (): Combatant => {
      const c = combatant({ enc: 8 });
      poserLInventaire(c, [...c.items!, { uid: 'v', label: 'Pourpoint matelassé', kind: 'armor', qualities: [{ id: 'volumineux' }], enc: 2, equipped: true }]);
      return c;
    };
    const c4 = avecVolumineux();
    applyTravelFatigue(c4, CAT);
    expect(stacks(c4, 'extenue')).toBe(8);
    const c5 = avecVolumineux();
    applyTravelFatigue(c5, CAT_5E);
    expect(stacks(c5, 'extenue')).toBe(4);
  });

  it('cœur 5e : la variante du palier ne pose aucun Exténué de plus', () => {
    const c = combatant({ enc: 14 });
    poserLEtat(c, 'extenue', 1, CAT_5E);
    expect(stacks(c, 'extenue')).toBe(1);
  });
});
