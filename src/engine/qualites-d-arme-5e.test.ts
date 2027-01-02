/**
 * Les qualités d'arme du CRB sous le cœur 5e, déclarées par la suite au patron de leur variante : Défensive (un seul bonus,
 * Déséquilibrée l'emporte), Perforante (2 PA ignorés), Inoffensive (PA doublés, sans minimum de Blessure, aux deux cœurs),
 * Pistolet (au contact de la cible, sans modificateur de portée ; tenu de la main secondaire), et la visée de la Tête
 * qu'un Talent lève pour les qualités qu'il nomme ; À explosion (Dégâts sans DR, sans opposition). CRB 086 l.212, l.220, l.250, l.254, l.304 ;
 * LDB 62 l.325 ; LDB 10 ; #6968
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { attackModifiers } from './modificateursDAttaque';
import { rangedDefenseModes } from './toucheResolue';
import { combattantDeTest } from './combattantDeTest.testkit';
import { isOffHandEligible } from './items/maniement';
import { bonusDOpposition, qualityDamageStep } from './qualities/dispatch';
import { sommeDesModificateursDR, type Combatant, type ItemInstance, type ModificateursDuTest, type Weapon } from './types';
import { woundsFromHit } from './woundsCalc';

const DEFENSIVE = 'defensive-de-fixture';
const DESEQUILIBREE = 'desequilibree-de-fixture';
const PERFORANTE = 'perforante-de-fixture';
const INOFFENSIVE = 'inoffensive-de-fixture';
const PISTOLET = 'pistolet-de-fixture';
const ASSOMMANTE = 'assommante-de-fixture';
const FRAPPE = 'frappe-a-la-tete-de-fixture';
const EXPLOSION = 'a-explosion-de-fixture';
const DEVASTATRICE = 'devastatrice-de-fixture';

type Qualite = NonNullable<LivreDeTest['qualities.json']>[number];
const qualite = (id: string, mecanique: Partial<Qualite>, variante5e: Partial<Qualite> = {}): Qualite => ({
  id, type: 'qualities', label: id, polarite: 'atout', subType: 'arme', desc: 'Qualité de fixture.', source: sourceDuCoeur('4e'), ...mecanique,
  variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), ...variante5e }],
} as Qualite);

const FIXTURES: Omit<LivreDeTest, 'regles'> = {
  'qualities.json': [
    qualite(DEFENSIVE, { capabilities: { bonusDOpposition: 1 } }),
    qualite(DESEQUILIBREE, { passive: [{ op: 'weaponRollMod', phase: 'paradeDuDefenseur', drMod: -1 }] }, { capabilities: { beats: [idDeFixture('quality', DEFENSIVE)] } }),
    qualite(PERFORANTE, { passive: [{ op: 'armourPierce', amount: 1, bypass: 'nonMetal' }] }, { passive: [{ op: 'armourPierce', amount: 2 }] }),
    qualite(INOFFENSIVE, { passive: [{ op: 'weaponDamageMod', negateAtouts: true, armureDoublee: true, sansMinimumDeBlessure: true }] }),
    qualite(PISTOLET, { capabilities: { canFireWhileEngaged: true } }, { capabilities: { canFireWhileEngaged: true, sansModificateurDePorteeAuContact: true } }),
    qualite(ASSOMMANTE, {}),
    qualite(EXPLOSION, { capabilities: { explosion: 'radius' } }, { capabilities: { explosion: 'diameter', sansOpposition: true }, passive: [{ op: 'weaponDamageMod', sansDR: true }] }),
    qualite(DEVASTATRICE, { passive: [{ op: 'weaponDamageMod', mode: 'maxUnits' }] }),
  ],
  'talents.json': [{
    id: FRAPPE, type: 'talents', label: FRAPPE, max: 1, desc: 'Talent de fixture.', specs: [], source: sourceDuCoeur('4e'),
    combat: { ignoreCalledShotHead: [idDeFixture('quality', ASSOMMANTE)] },
  }],
};
const CAT: Record<'4e' | '5e', Catalogue> = {
  '4e': catalogueAvec(FIXTURES, { regles: {}, coeur: '4e' }),
  '5e': catalogueAvec(FIXTURES, { regles: {}, coeur: '5e' }),
};

const arme = (uid: string, qualites: string[], over: Partial<Weapon> = {}): Weapon =>
  ({ uid, label: uid, type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: qualites.map((id) => ({ id })), hand: 'main', hands: 1, ...over });
const ARMURE_DU_CORPS = { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 };
/** Endurance 30 : Bonus d'Endurance 3. */
const cible = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id: 'cible', armour: ARMURE_DU_CORPS, ...over });
const blessures = (w: Weapon, degats: number, coeur: '4e' | '5e'): number => woundsFromHit(w, cible(), 'corps', degats, 0, 1, undefined, CAT[coeur]);
const lignesDeRegle = (m: ModificateursDuTest, regle: string): unknown[] =>
  [...m.mods, ...m.modsDR].filter((l) => l.ref && 'category' in l.ref && l.ref.category === 'regles' && l.ref.id === regle);

describe('Défensive (CRB 086 l.220)', () => {
  it('sous 5e : un seul +1 DR, quel que soit le nombre d’armes Défensives tenues', () => {
    const d = combattantDeTest({ weapons: [arme('a', [DEFENSIVE]), arme('b', [DEFENSIVE], { hand: 'secondaire' })] });
    expect(sommeDesModificateursDR(bonusDOpposition(d, 'parade', undefined, 'melee', CAT['5e']))).toBe(1);
  });
  it('sous 5e, Déséquilibrée l’emporte sur Défensive ; sous 4e, l’arme garde son bonus', () => {
    const d = combattantDeTest({ weapons: [arme('a', [DEFENSIVE, DESEQUILIBREE])] });
    expect({ '5e': sommeDesModificateursDR(bonusDOpposition(d, 'parade', undefined, 'melee', CAT['5e'])), '4e': sommeDesModificateursDR(bonusDOpposition(d, 'parade', undefined, 'melee', CAT['4e'])) })
      .toEqual({ '5e': 0, '4e': 1 });
  });
});

describe('Perforante (CRB 086 l.250)', () => {
  it('sous 5e : l’arme ignore 2 PA, pas davantage', () => {
    expect({ sans: blessures(arme('x', []), 10, '5e'), avec: blessures(arme('p', [PERFORANTE]), 10, '5e') }).toEqual({ sans: 4, avec: 6 });
  });
});

describe('Inoffensive : PA doublés, sans minimum de Blessure (CRB 086 l.304 ; LDB 62 l.325)', () => {
  for (const coeur of ['4e', '5e'] as const) {
    it(`sous ${coeur} : les PA comptent double, et une touche peut n’infliger aucune Blessure`, () => {
      expect({ doubles: blessures(arme('i', [INOFFENSIVE]), 12, coeur), plancher: blessures(arme('i', [INOFFENSIVE]), 6, coeur), sansLaQualite: blessures(arme('x', []), 6, coeur) })
        .toEqual({ doubles: 3, plancher: 0, sansLaQualite: 1 });
    });
  }
});

describe('Pistolet (CRB 086 l.254)', () => {
  const tir = (engage: boolean, coeur: '4e' | '5e'): unknown[] => {
    const pistolet = arme('pistolet', [PISTOLET], { type: 'distance', range: 20 });
    const tireur = combattantDeTest({ id: 'tireur', weapons: [pistolet], engagedWith: engage ? ['cible'] : [] });
    const visee = cible({ engagedWith: engage ? ['tireur'] : [] });
    const m = attackModifiers(tireur, visee, pistolet, { kind: 'distance', distanceTiles: 1, metresPerTile: 2, resolveTrapping: () => undefined }, CAT[coeur]);
    return lignesDeRegle(m, 'portee-d-une-arme');
  };
  it('sous 5e, au contact de la cible : aucune ligne de portée ; à distance, sa bande compte', () => {
    expect({ auContact: tir(true, '5e').length, aDistance: tir(false, '5e').length }).toEqual({ auContact: 0, aDistance: 1 });
  });
  it('sous 4e, au contact : la bande compte', () => {
    expect(tir(true, '4e')).toHaveLength(1);
  });
  it('une arme à distance tenue d’une main se tient de la main secondaire par sa qualité de tir au contact', () => {
    const objet = (qualites: string[]) => ({ uid: 'o', kind: 'distance', label: 'o', enc: 0, hands: 1, qualities: qualites.map((id) => ({ id })) }) as unknown as ItemInstance;
    expect({ pistolet: isOffHandEligible(objet([PISTOLET]), CAT['5e']), autre: isOffHandEligible(objet([]), CAT['5e']) }).toEqual({ pistolet: true, autre: false });
  });
});

describe('Visée de la Tête sans pénalité : le Talent nomme ses qualités (LDB 10)', () => {
  const vise = (qualites: string[]): number => {
    const attaquant = combattantDeTest({ id: 'a', talents: [{ talentId: FRAPPE, times: 1 }] });
    const w = arme('m', qualites);
    return lignesDeRegle(attackModifiers(attaquant, cible(), w, { kind: 'melee', location: 'tete' }, CAT['5e']), 'viser-une-localisation').length;
  };
  it('avec une arme de la qualité nommée : aucune pénalité ; sans elle : la pénalité', () => {
    expect({ nommee: vise([ASSOMMANTE]), autre: vise([DEFENSIVE]) }).toEqual({ nommee: 0, autre: 1 });
  });
});

describe('À explosion (CRB 086 l.212 ; LDB 62 l.252)', () => {
  const bombe = (qualites: string[]): Weapon => arme('bombe', qualites, { type: 'distance', range: 20 });
  it('sous 5e : le DR n’entre pas dans les Dégâts ; Dévastatrice garde le dé des unités ; sous 4e, le DR compte', () => {
    const pas = (w: Weapon, coeur: '4e' | '5e') => qualityDamageStep(w, { effDR: 4, units: 7 }, [], CAT[coeur]);
    expect({ '5e': pas(bombe([EXPLOSION]), '5e'), devastatrice: pas(bombe([EXPLOSION, DEVASTATRICE]), '5e'), '4e': pas(bombe([EXPLOSION]), '4e') })
      .toEqual({ '5e': { dmgDR: 0, bonus: 0 }, devastatrice: { dmgDR: 7, bonus: 0 }, '4e': { dmgDR: 4, bonus: 0 } });
  });
  it('sous 5e : l’attaque n’offre aucun mode de défense, même au contact ; sous 4e, la Parade au contact reste', () => {
    const modes = (coeur: '4e' | '5e') => {
      const tireur = combattantDeTest({ id: 'tireur', engagedWith: ['cible'] });
      return rangedDefenseModes(() => undefined, tireur, cible({ engagedWith: ['tireur'] }), bombe([EXPLOSION]), 1, true, 2, undefined, CAT[coeur]);
    };
    expect({ '5e': modes('5e'), '4e': modes('4e').includes('parade') }).toEqual({ '5e': [], '4e': true });
  });
});
