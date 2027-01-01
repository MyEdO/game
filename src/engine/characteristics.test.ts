import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDeTest, REGLES_DE_FAIM_ET_SOIF, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bonusDe, charModLines, effectiveArmourAt, effectiveChar, volatileCharLines } from './characteristics';
import { testValue } from './skills';
import { passiveCharSum, avecSequelles, type SequelleNeuve } from './trauma';
import { refDeRegle } from './reglesChiffrees';
import type { Combatant, CharKey, EffectSource } from './types';
import { applyOps } from './ops';
import { woundsFromHit } from './woundsCalc';
import { idsDeTest } from './idsDeTest.testkit';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';

/** Combatant minimal : seuls `characteristics` et `activeEffects` importent ici (pool non-cumul). */
function mk(activeEffects: { characteristic: CharKey; bonus: number; label?: string; source?: EffectSource }[] = [], F = 40, over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'c', label: 'c', camp: 'ennemis', advantage: elanFixe(0), conditions: [],
    characteristics: { force: F, agilite: 30, 'capacite-de-combat': 40 } as never,
    activeEffects: activeEffects.map((e) => ({ label: e.label ?? 'Effet', ...e })) as never,
    psychState: [], psychTraits: [], groups: [], weapons: [], armour: {} as never,
    skills: [], talents: [], movement: 4, wounds: blessuresDeBase(10),
    ...over,
  }) as Combatant;
}

/** Source frappée par tout lancement, Prières comprises (`runCastFlow`, `src/noyau/combat/lancer.ts`) :
 *  le pool se lit à l'id du catalogue, jamais au `kind`. */
const SORT = (id: string): EffectSource => ({ kind: 'sort', id });

const PRIERE = 'priere-du-pool-de-test';
const AUTRE_PRIERE = 'autre-priere-du-pool-de-test';
const CAT = catalogueDeTest({
  'spells.json': [PRIERE, AUTRE_PRIERE].map((id) => ({
    id, type: 'spells', label: id, famille: 'beni', ecole: 'Béni', subType: null,
    cn: null, range: null, target: null, duration: null,
    desc: 'Prière de test.', source: { book: 'livre-de-base', page: 1 },
  })),
});

// LDB 85 l.39
it('compte les PA du trait privé selon le catalogue reçu', () => {
  const trait = {
    id: 'peau-du-banc', type: 'traits', label: 'Peau du banc', source: { book: 'livre-de-base', page: 338 },
  } as const;
  const a = catalogueDeTest({ 'traits.json': [{ ...trait, parLocalisation: true }] });
  const b = catalogueDeTest({ 'traits.json': [trait] });
  const porteur = mk([], 40, { traits: [{ id: trait.id, value: 3 }] });
  expect(effectiveArmourAt(porteur, 'corps', a)).toBe(3);
  expect(effectiveArmourAt(porteur, 'corps', b)).toBe(0);
  expect(effectiveArmourAt(porteur, 'corps', a)).toBe(3);
});

describe('effectiveChar — pools de non-cumul (LDB 46 l.122, LDB 40 l.19) ; le reste se somme (LDB 14 l.93)', () => {
  it('aucun effet actif → valeur de base', () => {
    expect(effectiveChar(mk(), 'force', CAT)).toBe(40);
  });
  it('Sorts : seul le MEILLEUR bonus s’applique (+20, +10 → +20)', () => {
    expect(effectiveChar(mk([{ characteristic: 'force', bonus: 20, source: SORT('a') }, { characteristic: 'force', bonus: 10, source: SORT('b') }]), 'force', CAT)).toBe(60);
  });
  it('Sorts : seule la PIRE pénalité s’applique (−10, −20 → −20)', () => {
    expect(effectiveChar(mk([{ characteristic: 'force', bonus: -10, source: SORT('a') }, { characteristic: 'force', bonus: -20, source: SORT('b') }]), 'force', CAT)).toBe(20);
  });
  it('Sorts : meilleur bonus + pire pénalité (+20, +10, −10 → +10 net)', () => {
    expect(effectiveChar(mk([{ characteristic: 'force', bonus: 20, source: SORT('a') }, { characteristic: 'force', bonus: 10, source: SORT('b') }, { characteristic: 'force', bonus: -10, source: SORT('c') }]), 'force', CAT)).toBe(50);
  });
  it('la MÊME Prière ne se cumule pas ; deux Prières différentes se somment ; Prière + Sort se somment', () => {
    expect(effectiveChar(mk([{ characteristic: 'force', bonus: 10, source: SORT(PRIERE) }, { characteristic: 'force', bonus: 10, source: SORT(PRIERE) }]), 'force', CAT)).toBe(50);
    expect(effectiveChar(mk([{ characteristic: 'force', bonus: 10, source: SORT(PRIERE) }, { characteristic: 'force', bonus: 10, source: SORT(AUTRE_PRIERE) }]), 'force', CAT)).toBe(60);
    expect(effectiveChar(mk([{ characteristic: 'force', bonus: 10, source: SORT(PRIERE) }, { characteristic: 'force', bonus: -20, source: SORT('a') }]), 'force', CAT)).toBe(30);
  });
  it('effets hors pool (non magiques) : sommés', () => {
    expect(effectiveChar(mk([{ characteristic: 'force', bonus: -10 }, { characteristic: 'force', bonus: -20 }]), 'force', CAT)).toBe(10);
  });
  it('effets ciblant une AUTRE caractéristique → ignorés', () => {
    expect(effectiveChar(mk([{ characteristic: 'agilite', bonus: 30 }]), 'force', CAT)).toBe(40);
  });
});

describe('volatileCharLines — décomposition étiquetée des contributions retenues (issue #202)', () => {
  it('invariant : Σ(lines.value) = effectiveChar − characteristics − passiveCharSum, pour tout combattant', () => {
    const c = mk([{ characteristic: 'capacite-de-combat', bonus: 20, label: 'Bénédiction de Bataille', source: SORT('a') }, { characteristic: 'capacite-de-combat', bonus: 10, label: 'Autre buff', source: SORT('b') }, { characteristic: 'capacite-de-combat', bonus: -10, label: 'Malédiction' }]);
    const sum = volatileCharLines(c, 'capacite-de-combat', CAT).reduce((s, l) => s + l.value, 0);
    expect(sum).toBe(effectiveChar(c, 'capacite-de-combat', CAT) - c.characteristics['capacite-de-combat'] - passiveCharSum(c, 'capacite-de-combat', CAT));
  });

  it('un seul buff +10 CC → une ligne étiquetée, `famille: jet` (hors table des Difficultés)', () => {
    const buff = { characteristic: 'capacite-de-combat' as const, bonus: 10, label: 'Bénédiction de Bataille' };
    expect(volatileCharLines(mk([buff]), 'capacite-de-combat', CAT)).toEqual([{ label: buff.label, value: 10, famille: 'jet' }]);
  });

  it('Sorts +20/+10/−10 même carac → seules les lignes gagnantes (+20 et −10), le +10 dominé absent', () => {
    const c = mk([
      { characteristic: 'capacite-de-combat', bonus: 20, label: 'Sort A', source: SORT('a') },
      { characteristic: 'capacite-de-combat', bonus: 10, label: 'Sort B', source: SORT('b') },
      { characteristic: 'capacite-de-combat', bonus: -10, label: 'Sort C', source: SORT('c') },
    ]);
    const lines = volatileCharLines(c, 'capacite-de-combat', CAT);
    expect(lines.map((l) => [l.ref, l.value])).toEqual([[{ category: 'spells', id: 'a' }, 20], [{ category: 'spells', id: 'c' }, -10]]);
    expect(lines.reduce((s, l) => s + l.value, 0)).toBe(10);
  });

  /**
   * RÉÉCRIT (#1153) : ce test verrouillait le libellé de FAMILLE « Séquelle ». Une composante se nomme
   * par son OCTROYEUR — la MÊME séquelle disait déjà « Fracture (Majeure) » sur le canal `skillMod`
   * (`skills.testValueParts`) et « Séquelle » sur le canal `charMod` qui alimente la modale d'ATTAQUE.
   * Le nom attendu est celui que le `Trauma` PORTE, et il est le même sur les deux canaux.
   */
  it('séquelle → ligne au NOM de la séquelle, sommée avec la pénalité d’un Sort (hors pool)', () => {
    const trauma: SequelleNeuve = {
      label: 'Fracture de test', location: 'corps',
      ops: [{ op: 'charMod', characteristic: 'force', mod: -30 }],
    };
    const c = mk([], 40, { traumas: avecSequelles([], [trauma]) });
    const lines = volatileCharLines(c, 'force', CAT);
    expect(lines).toEqual([{ label: trauma.label, value: -30, famille: 'jet', ref: undefined }]);
    expect(effectiveChar(c, 'force', CAT)).toBe(40 - 30);
    const maudit = mk([{ characteristic: 'force', bonus: -10, label: 'Sort', source: SORT('a') }], 40, { traumas: avecSequelles([], [trauma]) });
    expect(effectiveChar(maudit, 'force', CAT)).toBe(40 - 30 - 10);
  });
});

describe('Fièvre : pénalité aux TESTS, jamais une baisse de Caractéristique (LDB 20 l.164, #1827)', () => {
  const donnees: LivreDeTest = {
    'symptoms.json': [{
      type: 'symptoms', id: 'fievre', label: 'Fièvre',
      source: { book: 'livre-de-base', page: 189 },
      passive: [{ op: 'testMod', characteristic: 'force', amount: -10 }],
    }],
  };
  const catalogue = catalogueDeTest({ ...donnees, 'regles.json': REGLES_DE_FAIM_ET_SOIF });
  const fievreux = () => mk([], 40, { diseases: [{ phase: 'active', symptoms: [{ symptom: 'fievre' }] }] as never });
  it('la Force effective (donc BF, dégâts, Blessures) reste intacte', () => {
    expect(effectiveChar(fievreux(), 'force', catalogue)).toBe(40);
  });
  it('le Test de Force porte le −10', () => {
    expect(testValue(fievreux(), { characteristic: 'force' }, undefined, catalogue)).toBe(30);
  });
  it('faim + fièvre : la Force effective porte la Faim seule, le Test de Force la Faim et la Fièvre (LDB 18 l.340, LDB 20 l.164)', () => {
    const affame = mk([], 40, { hunger: { days: 4, tests: 1, failures: 1 }, diseases: [{ phase: 'active', symptoms: [{ symptom: 'fievre' }] }] as never });
    expect(volatileCharLines(affame, 'force', catalogue).map((l) => [l.ref, l.value])).toEqual([[refDeRegle('faim-et-soif'), -10]]);
    expect(effectiveChar(affame, 'force', catalogue)).toBe(30);
    expect(testValue(affame, { characteristic: 'force' }, undefined, catalogue)).toBe(20);
  });
});

describe('ActiveEffect.passive : le pool suit l’entité SOURCE, pas le canal (LDB 46 l.122, LDB 14 l.93)', () => {
  const porteur = (kind: 'sort' | 'objet') => mk([], 40, {
    activeEffects: ['a', 'b'].map((id) => ({ label: id, bonus: 0, duration: { scale: 'rounds', left: 3 }, source: { kind, id }, passive: [{ op: 'charMod', characteristic: 'force', mod: -10 }] })) as never,
  });
  it('deux objets : leurs réductions se somment', () => {
    expect(effectiveChar(porteur('objet'), 'force', CAT)).toBe(20);
  });
  it('deux Sorts : la pire pénalité seule', () => {
    expect(effectiveChar(porteur('sort'), 'force', CAT)).toBe(30);
  });
});

describe('charModLines — tout ce qui porte une Caractéristique au-delà du profil, nommé (MyEdO/game#5815)', () => {
  it('le passif additif d’une mutation puis l’effet volatil, chacun à son nom ; leur Σ fait effectiveChar − profil', () => {
    const mutation = { id: 'mutation-hors-du-catalogue', label: 'Mutation de test', passive: [{ op: 'charMod', characteristic: 'force', mod: 5 }] };
    const c = mk([{ characteristic: 'force', bonus: -10, label: 'Effet de test' }], 40, { mutations: [mutation] as never });
    const lignes = charModLines(c, 'force', CAT);
    expect(lignes.map((l) => [l.label, l.value])).toEqual([['Mutation de test', 5], ['Effet de test', -10]]);
    expect(lignes.reduce((s, l) => s + l.value, 0)).toBe(effectiveChar(c, 'force', CAT) - c.characteristics.force);
  });
});

describe('bonusMod — le Bonus d’une Caractéristique monte, elle non (LDB 48 l.733 ; CRB 071 l.305)', () => {
  const c = mk([], 40, { activeEffects: [{ label: 'Bonus de test', bonus: 0, duration: { scale: 'rounds', left: 3 }, source: SORT('a'), passive: [{ op: 'bonusMod', characteristic: 'agilite', amount: 2 }] }] as never });
  it('la Caractéristique et ses Tests ne bougent pas', () => {
    expect([effectiveChar(c, 'agilite', CAT), testValue(c, { characteristic: 'agilite' }, undefined, CAT)]).toEqual([30, 30]);
  });
  it('le Bonus d’Endurance ainsi monté encaisse, d’un coup comme d’un effet', () => {
    const encaisse = (amount: number) => {
      const c = combattantDeTest({ id: 'cuirasse', characteristics: { endurance: 30 }, wounds: blessuresDeBase(40), activeEffects: [{ label: 'Bonus de test', bonus: 0, duration: { scale: 'rounds', left: 3 }, passive: [{ op: 'bonusMod', characteristic: 'endurance', amount }] }] } as never);
      const avant = c.wounds.current;
      applyOps(c, [{ op: 'wounds', amount: 12, ignoreTB: false, ignoreAP: true }], { catalogue: CAT, auteurId: null, idNeuf: idsDeTest });
      return [avant - c.wounds.current, woundsFromHit(undefined, c, 'corps', 12, 0, 1, undefined, CAT)];
    };
    expect(encaisse(0)).toEqual([9, 9]);
    expect(encaisse(2)).toEqual([7, 7]);
  });
  it('seul le Bonus nommé monte', () => {
    expect([bonusDe(c, 'agilite', undefined, CAT), bonusDe(c, 'force', undefined, CAT)]).toEqual([5, 4]);
  });
});
