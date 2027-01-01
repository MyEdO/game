/**
 * L'espérance de l'IA compte la part de Taille du coup qu'elle porterait, et l'Indice d'une créature agrandie suit sa Force.
 * LDB 85 l.35, l.340, l.361 ; CRB 115 l.218-226, l.294-300
 */
import { describe, it, expect } from 'vitest';
import { expectedDamage } from './aiSpellValue';
import { creatureToCombatant } from './spawn';
import { armeDeMainPrincipale } from '../../engine/combat';
import { drFixe, verdictFixe } from '../../engine/tests.testkit';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { sousLesTaillesDuCoup } from '../../engine/tailles.testkit';
import { bonusDeForce } from '../../engine/characteristics';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { CHAR_KEYS, type Combatant, type Weapon } from '../../engine/types';
import { tableTotale } from '../../lib/tableTotale';
import type { SizeCategory } from '../../engine/size';
import { sourceDeLaGraine } from '../rollSeam';
import { resolveMeleePassive } from '../../engine/attaqueSansOpposition';

const ARAIGNEE = 'araignee-du-banc';
const CREATURE = {
  id: ARAIGNEE, type: 'creatures', label: 'Araignée du banc', titre: null, folder: null, source: { book: 'livre-de-base', page: 1 }, appearance: { species: 'humain' },
  char: { M: 5, ...tableTotale(CHAR_KEYS, () => 30), force: 15, endurance: 25, B: 2 },
  traits: [{ id: 'arme', value: 3, natural: true }, { id: 'taille', arg: 'petite' }], optionals: [{ id: 'taille', arg: 'grande' }],
  skills: [], talents: [], trappings: [], spells: [],
};
const banc = catalogueAvec({ 'creatures.json': [CREATURE] } as never);
const LDB = sousLesTaillesDuCoup(banc);
const CRB = sousLesTaillesDuCoup(banc, '5e');
const LAME: Weapon = { label: 'Lame de test', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], sizeless: true };
const frappeur = (size: SizeCategory, over: Partial<Combatant> = {}) => combattantDeTest({ id: 'a', size, characteristics: { force: 40, 'capacite-de-combat': 50 }, ...over } as never);
const cible = combattantDeTest({ id: 'c', size: 'moyenne', characteristics: { endurance: 30 } } as never);
/** La cible livrée au coup : la touche y est acquise. LDB 12 l.160 */
const livree: Combatant = { ...cible, conditions: [{ id: 'inconscient', value: 1 }] };
/** Les Blessures d'un coup qui touche, telles que l'IA les espère. */
const touche = (cat: typeof CRB, a: Combatant, gratuite?: true) => expectedDamage(a, livree, LAME, { kind: 'melee', gratuite }, cat);
/** Les Blessures d'un coup joué, au DR moyen de l'IA près : l'écart entre deux Tailles est celui de la part de Taille. */
const joue = (cat: typeof CRB, a: Combatant, gratuite?: true) => resolveMeleePassive(a, cible, LAME, { roll: 30, target: 50, success: verdictFixe(true), sl: drFixe(2), isDouble: false }, { catalogue: cat }, 'corps', [], gratuite && { gratuite }).woundsLost!;

describe('L’IA espère le nombre du coup', () => {
  it('5e : le Bonus de Force de la Taille à l’attaque normale, rien à la gratuite', () => {
    for (const taille of ['grande', 'enorme', 'monstrueuse'] as const) {
      const a = frappeur(taille);
      expect(touche(CRB, a) - touche(CRB, a, true)).toBeCloseTo(joue(CRB, a) - joue(CRB, a, true));
      expect(joue(CRB, a) - joue(CRB, a, true)).toBe(bonusDeForce(a, CRB) * (taille === 'monstrueuse' ? 2 : 1));
    }
  });

  it('4e : le multiplicateur de l’écart, à la gratuite comme à l’attaque normale', () => {
    const encaisse = 3; // Bonus d'Endurance de la cible, sans PA
    const moyen = touche(LDB, frappeur('moyenne')) + encaisse;
    expect([touche(LDB, frappeur('enorme')), touche(LDB, frappeur('enorme'), true), touche(LDB, frappeur('monstrueuse'))].map((b) => (b + encaisse) / moyen)).toEqual([2, 2, 3].map((n) => expect.closeTo(n)));
  });

  it('une Nuée n’espère rien de sa Taille', () => {
    for (const cat of [LDB, CRB]) expect(touche(cat, frappeur('monstrueuse', { swarm: true }))).toBeCloseTo(touche(cat, frappeur('moyenne', { swarm: true })));
  });
});

describe('La créature agrandie d’un Trait Taille facultatif', () => {
  const nee = (cat: typeof CRB, optionals?: { id: string; arg: string }[]) => creatureToCombatant(entreeDe('creatures', ARAIGNEE, cat)!, 'e1', sourceDeLaGraine, undefined, optionals && { optionals } as never, cat);
  const indice = (c: Combatant) => armeDeMainPrincipale(c)!.damage;
  const donne = (flat: number) => ({ plusBF: false, flat, bfInclus: true });

  it('son Indice de Dégâts gagne le Bonus de Force gagné, puis la part de Taille au coup normal du 5e', () => {
    const imprimee = nee(CRB);
    const agrandie = nee(CRB, [{ id: 'taille', arg: 'grande' }]);
    expect([indice(imprimee), indice(agrandie), agrandie.characteristics.force]).toEqual([donne(3), donne(5), 35]);
    const arme = armeDeMainPrincipale(agrandie)!;
    const degats = (gratuite?: true) => resolveMeleePassive(agrandie, cible, arme, { roll: 30, target: 50, success: verdictFixe(true), sl: drFixe(0), isDouble: false }, { catalogue: CRB }, 'corps', [], gratuite && { gratuite }).damage;
    expect([degats(), degats(true)]).toEqual([8, 5]);
  });

  it('la même Taille que l’imprimée ne change pas l’Indice', () => {
    expect(indice(nee(CRB, [{ id: 'taille', arg: 'petite' }]))).toEqual(donne(3));
  });
});
