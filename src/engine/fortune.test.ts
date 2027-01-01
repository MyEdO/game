import { elanFixe } from './elan.testkit';
import { BLESSURES_DU_BANC } from './tailles.testkit';
import { describe, it, expect } from 'vitest';
import { fateSaveOptions, survivreParLeDestin } from './fortune';
import { varierLIndice } from './talentEffects';
import { evaluateTest, cibleDuTest } from './tests';
import { rederiveCastSL, type SortNomme } from './testDeMagie';
import type { Combatant, Weapon } from './types';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { drFixe } from './tests.testkit';
import { faitsDe, type Applique } from './faits';
import { getTestPolicy } from './testPolicy';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { RANGEES_DE_REGLE } from './ruleRefs';
import { depense, reserve } from '../data/catalogueAvec.testkit';
import { COND } from './etatsNommes';
import { rederivePassiveAttack } from './attaqueSansOpposition';

const neutre = { minuscule: 0, tresPetite: 0, petite: 0, moyenne: 0, grande: 0, enorme: 0, monstrueuse: 0 };
const CAT = catalogueDeTest({
  ...LIVRE_D_INCANTATION,
  'sizes.json': { id: 'sizes', type: 'sizes', value: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles du tir', blessures: BLESSURES_DU_BANC, cranCRB: neutre, compteAuSurnombre: neutre, shipboardEnc: neutre, vehicleEnc: neutre, footprintSide: { ...neutre, moyenne: 1 } },
  'regles.json': [...LIVRE_D_INCANTATION['regles.json'], {
    id: 'taille-cible-au-tir', type: 'regles', label: 'Taille de la cible au tir', desc: '', source: { book: 'livre-de-base', page: 162 },
    rangees: RANGEES_DE_REGLE['taille-cible-au-tir'].map((id) => ({ id, label: id, value: 0, famille: 'circonstance' as const })),
  }],
  'reglesOptionnelles.json': [
    ...LIVRE_D_INCANTATION['reglesOptionnelles.json'],
    { id: 'combat-plafond-bonus-difficulte', type: 'reglesOptionnelles', label: 'Plafond des bonus de Difficulté',
      citation: 'LDB 14 l.93', group: 'Combat', kind: 'param', default: 60, min: 0, max: 100 },
    { id: 'combat-plafond-malus-difficulte', type: 'reglesOptionnelles', label: 'Plafond des malus de Difficulté',
      citation: 'LDB 14 l.93', group: 'Combat', kind: 'param', default: 30, min: 0, max: 100 },
  ],
});

const ranger = (CT = 50): Combatant =>
  (blessuresSurLeProfil({
    name: 'Tir',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': CT, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    advantage: elanFixe(0), conditions: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    wounds: blessuresDeBase(10), skills: [],
  })) as unknown as Combatant;
const cible = (E = 30): Combatant =>
  (blessuresSurLeProfil({
    name: 'Cible',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: E, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    advantage: elanFixe(0), conditions: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    wounds: blessuresDeBase(10), skills: [],
  })) as unknown as Combatant;
const bow: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [] };

describe('fateSaveOptions — options offertes du sacrifice de Destin (LDB 17 l.29-32)', () => {
  const MORTS = ['hit', 'slow', 'immediate'] as const;
  const DESTIN = catalogueDeTest({
    'characteristics.json': [reserve('destin', [depense('survivre', '4e', { moments: [...MORTS] }), depense('eviter', '4e', { moments: ['hit'] })])],
  });
  it('sur le coup qui porte : « Meurs un autre jour » puis « Comment ça a pu rater ? », ordre du livre', () => {
    expect(fateSaveOptions('hit', DESTIN)).toEqual(['survivre', 'eviter']);
  });
  it('sur une mort lente : « Meurs un autre jour » seul (lecture de LDB 17 l.32)', () => {
    expect(fateSaveOptions('slow', DESTIN)).toEqual(['survivre']);
  });
});

describe('rederivePassiveAttack — +1 DR (re-dérive un tir figé sans relancer)', () => {
  it('+1 DR augmente les Dégâts d’un tir réussi (BE+PA constants)', () => {
    const a = ranger();
    const d = cible(30); // BE(30) = 3, PA = 0
    const atk = evaluateTest(20, cibleDuTest(50), undefined, getTestPolicy(CAT)); // réussi, DR = 5 - 2 = 3
    const r0 = rederivePassiveAttack(a, d, bow, atk, 'distance', { catalogue: CAT, deFace: false });
    const r1 = rederivePassiveAttack(a, d, bow, { ...atk, sl: drFixe(atk.sl + 1) }, 'distance', { catalogue: CAT, deFace: false });
    expect(r0.hit).toBe(true);
    expect(r1.woundsLost!).toBe(r0.woundsLost! + 1); // +1 DR = +1 dégât = +1 Blessure
  });
  it('+1 DR ne fabrique pas une touche sur un tir raté (succès = d100, inchangé)', () => {
    const atk = evaluateTest(80, cibleDuTest(50), undefined, getTestPolicy(CAT)); // d100 raté
    const r = rederivePassiveAttack(ranger(), cible(), bow, { ...atk, sl: drFixe(atk.sl + 1) }, 'distance', { catalogue: CAT, deFace: false });
    expect(r.hit).toBe(false);
  });
});

const mage = (Int = 30): Combatant =>
  (blessuresSurLeProfil({
    name: 'Mage',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: Int, 'force-mentale': 35, sociabilite: 30 },
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, wounds: blessuresDeBase(10),
    skills: [{ name: 'Langue', spec: 'Magick', characteristic: 'intelligence', advances: 1 }],
  })) as unknown as Combatant;
const dart: SortNomme = { id: 'flechette', label: 'Fléchette', ecole: 'Sort des Arcanes', cn: 3 };

describe('rederiveCastSL — +1 DR sur une incantation figée', () => {
  it('+1 DR fait franchir le seuil NI (DR < NI → cast)', () => {
    // d100 = 28 ≤ cible 31 (Int30+1) → succès ; DR brut = 3 - 2 = 1 < NI 3 → pas lancé.
    const cur = { cast: false, roll: 28, target: 31, sl: drFixe(1), isCritical: false, isFumble: false };
    const r2 = rederiveCastSL(mage(30), mage(30), dart, cur, false, 2, {}, {}, CAT); // +2 DR → DR 3 ≥ NI 3
    expect(r2.cast).toBe(true);
  });

  it('un refus d’incanter (cible nulle, aucun Test) ne se re-dérive pas, quel que soit le bonus (LDB 09 l.17)', () => {
    const refus = { cast: false, roll: 0, target: 0, sl: drFixe(0), isCritical: false, isFumble: false };
    expect(rederiveCastSL(mage(30), mage(30), dart, refus, false, 1, {}, {}, CAT)).toBe(refus);
    expect(rederiveCastSL(mage(30), mage(30), dart, refus, true, 5, {}, {}, CAT)).toBe(refus);
  });
});

describe('survivreParLeDestin — « Meurs un autre jour » émet chaque mutation en fait (LDB 17 l.31 ; LDB 16 l.105 ; #4574)', () => {
  const heros = (restantes: number, conditions: Combatant['conditions']) =>
    combattantDeTest({ id: 'h', camp: 'groupe', fate: 2, wounds: blessuresDeBase(10, restantes), conditions });
  const survivre = (c: Combatant, enRencontre: boolean) => {
    const a: Applique = [];
    expect(survivreParLeDestin(c, { genre: 'agonie' }, null, enRencontre, a)).toBe(true);
    return faitsDe(a);
  };
  const sacrifice = { genre: 'reserve', cible: 'h', camp: 'groupe', champ: 'fate', valeur: -1, total: 1 };
  const sortieDHemorragie = { genre: 'etat', cible: 'h', camp: 'groupe', id: COND.hemorragique, valeur: -1, tous: true };
  const extenue = { genre: 'etat', cible: 'h', camp: 'groupe', id: COND.extenue, valeur: 1 };
  const blessureRendue = { genre: 'blessures', cible: 'h', camp: 'groupe', valeur: 1 };
  const inconscient = { genre: 'etat', cible: 'h', camp: 'groupe', id: COND.inconscient, valeur: 1 };
  const retrait = { genre: 'presence', cible: 'h', camp: 'groupe', raison: 'destin', valeur: -1 };

  it('changé en pierre, il redevient chair (LDB 85 l.290)', () => {
    const c = heros(8, [{ id: 'petrifie', value: 1 }]);
    survivre(c, false);
    expect(c.conditions.map((e) => e.id)).toEqual([COND.inconscient]);
  });

  it('0 PB, 1 Hémorragique, en rencontre : Destin, Hémorragique et sa sortie (LDB 16 l.109), Blessure, Inconscient, retrait, dans cet ordre', () => {
    const c = heros(0, [{ id: COND.hemorragique, value: 1 }]);
    expect(survivre(c, true)).toEqual([sacrifice, sortieDHemorragie, extenue, blessureRendue, inconscient, retrait]);
    expect(c.wounds.current).toBe(1);
    expect(c.outOfRencontre).toBe(true);
  });

  it('hors rencontre : aucun retrait', () => {
    const c = heros(0, [{ id: COND.hemorragique, value: 1 }]);
    expect(survivre(c, false)).toEqual([sacrifice, sortieDHemorragie, extenue, blessureRendue, inconscient]);
    expect(c.outOfRencontre).toBeFalsy();
  });

  it('PB ≥ 1 : aucune Blessure rendue', () => {
    const c = heros(3, []);
    expect(survivre(c, true)).toEqual([sacrifice, inconscient, retrait]);
    expect(c.wounds.current).toBe(3);
  });

  it('Inconscient déjà porté : aucun Inconscient de plus', () => {
    const c = heros(0, [{ id: COND.hemorragique, value: 1 }, { id: COND.inconscient, value: 1 }]);
    expect(survivre(c, true)).toEqual([sacrifice, sortieDHemorragie, extenue, blessureRendue, retrait]);
  });
});

describe('varierLIndice : un Indice réduit réduit la taille de sa réserve (LDB 17 l.7 ; CRB 116 l.35)', () => {
  const heros = (plus: Partial<Combatant> = {}) => combattantDeTest({ id: 'h', label: 'Cobaye', camp: 'groupe', items: [], fate: 3, fortune: 3, resilience: 2, resolve: 2, ...plus });
  const reserves = (h: Combatant) => [h.fate, h.fortune, h.resilience, h.resolve];

  it.each([
    ['la Résilience emporte la Détermination pleine', 'perteDeResilience', {}, [3, 3, 1, 1], ['resilience', 'resolve']],
    ['le Destin emporte la Chance pleine', 'fate', {}, [2, 2, 2, 2], ['fate', 'fortune']],
    ['une réserve entamée tient dans la nouvelle taille', 'perteDeResilience', { resolve: 1 }, [3, 3, 1, 1], ['resilience']],
    ['un Point de Chance accordé pour un temps reste', 'fate', { fortune: 4, activeEffects: [{ label: 'Don', bonus: 0, duration: { scale: 'permanent' }, grantedFortune: 1 }] }, [2, 3, 2, 2], ['fate', 'fortune']],
    ['sans Indice à réduire, rien ne varie', 'perteDeResilience', { resilience: 0, resolve: 1 }, [3, 3, 0, 1], []],
  ] as const)('%s', (_, indice, plus, attendu, champs) => {
    const h = heros(plus as unknown as Partial<Combatant>);
    const faits = varierLIndice(h, indice, -1);
    expect(reserves(h)).toEqual(attendu);
    expect(faits.map((f) => [f.champ, f.valeur])).toEqual(champs.map((c) => [c, -1]));
  });

  it('en 5e, le Point de Résilience retiré ôte un Point de Chance maximale, le Destin aucun', () => {
    const h = heros({ progression: '5e', fortuneDeBase: 3 });
    expect(varierLIndice(h, 'fate', -1).map((f) => f.champ)).toEqual(['fate']);
    expect(varierLIndice(h, 'perteDeResilience', -1).map((f) => f.champ)).toEqual(['fortuneDeBase', 'fortune']);
    expect([h.fate, h.fortuneDeBase, h.fortune]).toEqual([2, 2, 2]);
  });
});
