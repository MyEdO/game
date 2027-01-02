import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { maxWounds, effectiveMaxWounds, blessuresReconciliees, blessuresPosees, poserLesBlessures } from './characteristics';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';
import { Characteristics, Combatant } from './types';

const source = { book: 'livre-de-base', page: 339 } as const;
const CAT = catalogueDeTest({
  'traits.json': [
    { id: 'fabrique', type: 'traits', label: 'Fabriqué', source, capabilities: { woundsUseForce: true } },
    { id: 'endurant', type: 'traits', label: 'Endurant', source, capabilities: { bonusWoundsBE: true } },
    { id: 'lien', type: 'traits', label: 'Lien', source, capabilities: { bonusWoundsBFM: true } },
    { id: 'nuee', type: 'traits', label: 'Nuée', source, capabilities: { swarm: true, constructionDeNuee: { blessures: 5, capaciteDeCombat: 10 } } },
  ],
});

describe('maxWounds par catégorie de Taille (LDB 85 l.393-401)', () => {
  const chars = { force: 35, endurance: 40, 'force-mentale': 30 } as Characteristics; // BF3, BE4, BFM3 → Moyenne 14
  it('Moyenne = formule (défaut)', () => expect(maxWounds(chars, 'moyenne', undefined, CAT)).toBe(14));
  it('Petite = 2BE+BFM', () => expect(maxWounds(chars, 'petite', undefined, CAT)).toBe(11));
  it('Grande = ×2', () => expect(maxWounds(chars, 'grande', undefined, CAT)).toBe(28));
  it('Énorme = ×4', () => expect(maxWounds(chars, 'enorme', undefined, CAT)).toBe(56));
});

describe('maxWounds — Fabriqué substitue le Bonus de Force au Bonus de Force Mentale (LDB 85 l.142)', () => {
  // Fabriqué : FM = 0 (« – » du profil, pas de Caractéristique) → BFM=0 sans substitution.
  const chars = { force: 35, endurance: 40, 'force-mentale': 0 } as Characteristics; // BF3, BE4, BFM0
  const fabrique = [{ id: 'fabrique' }] as never;
  it('sans le trait : BFM (0) → Moyenne = 3+8+0 = 11', () => expect(maxWounds(chars, 'moyenne', undefined, CAT)).toBe(11));
  it('avec Fabriqué : BF (3) remplace BFM → Moyenne = 3+8+3 = 14', () => expect(maxWounds(chars, 'moyenne', fabrique, CAT)).toBe(14));
  it('avec Fabriqué, Taille Grande : delta ×2 (28)', () => expect(maxWounds(chars, 'grande', fabrique, CAT)).toBe(28));
});

describe('maxWounds — Endurant ajoute le BE avant tout modificateur de Taille (LDB 85 l.130)', () => {
  const chars = { force: 35, endurance: 40, 'force-mentale': 30 } as Characteristics; // BF3, BE4, BFM3
  const endurant = [{ id: 'endurant' }] as never;
  it('Moyenne : 14 + BE 4 = 18', () => expect(maxWounds(chars, 'moyenne', endurant, CAT)).toBe(18));
  it('Grande : (14 + 4) × 2 = 36, jamais 28 + 4', () => expect(maxWounds(chars, 'grande', endurant, CAT)).toBe(36));
});

describe('maxWounds — `bonusWoundsBFM` ajoute le BFM aux Tailles dont les Blessures n’en comptent pas (ADE3 68 l.9, l.35, l.37)', () => {
  const chars = { force: 35, endurance: 40, 'force-mentale': 30 } as Characteristics; // BF3, BE4, BFM3
  it.each([
    ['tresPetite', ['lien'], 7], ['tresPetite', ['lien', 'endurant'], 11], ['petite', ['lien'], 11], ['petite', ['lien', 'endurant'], 15],
    ['moyenne', ['lien'], 14], ['minuscule', ['lien'], 1],
  ] as const)('%s avec %j : %i', (taille, traits, attendu) => {
    expect(maxWounds(chars, taille, traits.map((id) => ({ id })) as never, CAT)).toBe(attendu);
  });
});

/** Profil à 30 partout (Moyenne : 3 + 2×3 + 3 = 12), sans Blessures : un porteur NÉ s'y pose. */
const profil = (over: Partial<Combatant> = {}): Omit<Combatant, 'wounds'> =>
  ({
    skills: [], conditions: [], characteristics: { force: 30, endurance: 30, 'force-mentale': 30 } as Characteristics,
    size: 'moyenne',
    activeEffects: [],
    ...over,
  }) as unknown as Omit<Combatant, 'wounds'>;
const BUFF_E = [{ label: 'Soin', characteristic: 'endurance' as const, bonus: 10, duration: { scale: 'rounds' as const, left: 3 } }];
const ne = (over: Partial<Combatant> = {}, maximum?: number): Combatant => {
  const p = profil(over);
  return blessuresSurLeProfil({ ...p, wounds: blessuresPosees(p, maximum, undefined, CAT) }) as Combatant;
};

describe('effectiveMaxWounds — formule du profil courant + écart du livre (LDB 06 l.682)', () => {
  it('porteur né à la formule : 12, écart 0', () => {
    const c = ne();
    expect(c.wounds).toEqual({ current: 12, max: 12, ecart: 0 });
    expect(effectiveMaxWounds(c, CAT)).toBe(12);
  });
  it('buff +10 Endurance → +2 Blessures (Moyenne)', () => {
    expect(effectiveMaxWounds({ ...ne(), activeEffects: BUFF_E }, CAT)).toBe(14);
  });
  it('buff +10 E sur un Énorme → 56 (la Taille multiplie le profil courant)', () => {
    expect(effectiveMaxWounds({ ...ne({ size: 'enorme' }), activeEffects: BUFF_E }, CAT)).toBe(56);
  });
  it('Endurance du profil abaissée (Dégâts de Caractéristique) : le maximum suit', () => {
    const c = ne();
    c.characteristics.endurance = 10;
    expect(effectiveMaxWounds(c, CAT)).toBe(8); // 3 + 2×1 + 3
  });
  it('B imprimé (20, statbloc) : écart +8 figé à la naissance, le maximum suit ensuite le profil', () => {
    const c = ne({}, 20);
    expect(c.wounds).toEqual({ current: 20, max: 20, ecart: 8 });
    expect(effectiveMaxWounds(c, CAT)).toBe(20);
    expect(effectiveMaxWounds({ ...c, activeEffects: BUFF_E }, CAT)).toBe(22);
  });
  it('Trait Nuée : cinq fois la créature type, le profil compris (LDB 85 l.253)', () => {
    const c = ne({ traits: [{ id: 'nuee' }] });
    expect(c.wounds.max).toBe(60);
    expect(effectiveMaxWounds({ ...c, activeEffects: BUFF_E }, CAT)).toBe(70);
  });
  it('une Nuée au B imprimé garde un maximum entier (#7800)', () => {
    expect([7, 8, 13, 29].map((b) => effectiveMaxWounds(ne({ traits: [{ id: 'nuee' }] }, b), CAT))).toEqual([7, 8, 13, 29]);
  });
});

describe('effectiveMaxWounds — Fabriqué : le maximum suit le Bonus de Force, pas de Force Mentale', () => {
  const fabrique = () => ne({ skills: [], characteristics: { force: 30, endurance: 30, 'force-mentale': 0 } as Characteristics, traits: [{ id: 'fabrique' }] });

  it('sans buff : 3 + 6 + 3 = 12', () => expect(effectiveMaxWounds(fabrique(), CAT)).toBe(12));
  it('buff +10 Force Mentale → SANS effet (Fabriqué ignore la FM pour les Blessures)', () => {
    expect(effectiveMaxWounds({ ...fabrique(), activeEffects: [{ label: 'Buff', characteristic: 'force-mentale', bonus: 10, duration: { scale: 'rounds', left: 3 } }] }, CAT)).toBe(12);
  });
  it('buff +10 Force → +2 Blessures (terme F ET terme BFM substitué)', () => {
    expect(effectiveMaxWounds({ ...fabrique(), activeEffects: [{ label: 'Buff', characteristic: 'force', bonus: 10, duration: { scale: 'rounds', left: 3 } }] }, CAT)).toBe(14);
  });
});

describe('blessuresReconciliees — le maximum suit, les Points perdus demeurent (LDB 48 l.23, l.27)', () => {
  /** Porteur né à 12, blessé à `courant`. */
  const blesse = (courant: number): Combatant => {
    const c = ne();
    poserLesBlessures(c, { ...c.wounds, current: courant });
    return c;
  };
  const TRANSFORMATION = [{ label: 'Forme', bonus: 0, attrMods: { wounds: -6 }, duration: { scale: 'rounds' as const, left: 3 } }];

  it('un buff +E monte max ET courant ; l’expiration les redescend', () => {
    const c = blesse(10);
    c.activeEffects = BUFF_E;
    poserLesBlessures(c, blessuresReconciliees(c, CAT));
    expect(c.wounds).toMatchObject({ max: 14, current: 12 });
    c.activeEffects = [];
    poserLesBlessures(c, blessuresReconciliees(c, CAT));
    expect(c.wounds).toMatchObject({ max: 12, current: 10 });
  });

  it('1/12, une transformation ôte 6 : 0/6 ; sa fin rend 1/12, aucune Blessure regagnée sans soin', () => {
    const c = blesse(1);
    c.activeEffects = TRANSFORMATION;
    poserLesBlessures(c, blessuresReconciliees(c, CAT));
    expect(c.wounds).toEqual({ current: 0, max: 6, ecart: 0, perduesSousZero: 5 });
    c.activeEffects = [];
    poserLesBlessures(c, blessuresReconciliees(c, CAT));
    expect(c.wounds).toEqual({ current: 1, max: 12, ecart: 0 });
  });

  it('Points perdus sous la forme : ils demeurent à la fin, plancher 0', () => {
    const c = blesse(12);
    c.activeEffects = TRANSFORMATION;
    poserLesBlessures(c, blessuresReconciliees(c, CAT));
    expect(c.wounds).toMatchObject({ max: 6, current: 6 });
    poserLesBlessures(c, { ...c.wounds, current: 2 });
    c.activeEffects = [];
    poserLesBlessures(c, blessuresReconciliees(c, CAT));
    expect(c.wounds).toEqual({ current: 8, max: 12, ecart: 0 });
  });

  it('lecture recommandée : soigné au-dessus de 0 sous la forme, la part sous 0 est soldée', () => {
    const c = blesse(1);
    c.activeEffects = TRANSFORMATION;
    poserLesBlessures(c, blessuresReconciliees(c, CAT));
    poserLesBlessures(c, { ...c.wounds, current: 2 });
    c.activeEffects = [];
    expect(blessuresReconciliees(c, CAT)).toEqual({ current: 8, max: 12, ecart: 0 });
  });

  it('pure : rien ne bouge → le même objet ; le porteur reçu n’est pas muté', () => {
    const c = blesse(10);
    expect(blessuresReconciliees(c, CAT)).toBe(c.wounds);
    const buffe = { ...blesse(10), activeEffects: BUFF_E };
    const avant = buffe.wounds;
    blessuresReconciliees(buffe, CAT);
    expect(buffe.wounds).toBe(avant);
    expect(avant).toEqual({ current: 10, max: 12, ecart: 0 });
  });

  it('idempotente', () => {
    const c = { ...blesse(10), activeEffects: BUFF_E };
    poserLesBlessures(c, blessuresReconciliees(c, CAT));
    expect(blessuresReconciliees(c, CAT)).toBe(c.wounds);
  });

  it('une fixture (`blessuresDeBase`) naît au maximum posé sur le profil de son porteur, puis le suit', () => {
    const p = profil();
    const c = blessuresSurLeProfil({ ...p, wounds: blessuresDeBase(20, 10, p) }) as Combatant;
    expect(c.wounds).toEqual({ current: 10, max: 20, ecart: 8 });
    c.activeEffects = BUFF_E;
    expect(blessuresReconciliees(c, CAT)).toEqual({ current: 12, max: 22, ecart: 8 });
  });
});
