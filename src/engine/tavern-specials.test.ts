/** NADJ 60 l.19, NADJ 63 l.7 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import {
  difficulteDuJoueur, fastTavernGame, resolveTavernRound, specialsApplicables, type TavernSpecial,
} from './tavernGame';
import type { TestResult } from './tests';
import { drFixe, verdictFixe } from './tests.testkit';

const sourceNadj = { book: 'nuits-agitees-et-dures-journees', page: 93 } as const;
const cran = (crans: number): TavernSpecial => ({ effet: 'cran', hasTalent: 'tireur-d-elite', steps: crans, source: sourceNadj });
const catalogue = catalogueDeTest({
  'tavernGames.json': [
    { id: 'arene', type: 'tavernGames', label: 'Arène', mode: 'oppose', specials: [cran(1)], source: sourceNadj },
    { id: 'dominos', type: 'tavernGames', label: 'Dominos', mode: 'oppose', tieBreak: 'units-lowest', source: sourceNadj },
  ],
});
const arene = entreeDe('tavernGames', 'arene', catalogue)!;
const dominos = entreeDe('tavernGames', 'dominos', catalogue)!;

function heros(tireur: boolean) {
  return combattantDeTest({ talents: tireur ? [{ talentId: 'tireur-d-elite', times: 1 }] : [] });
}

describe('difficulteDuJoueur — NADJ 60 l.19', () => {
  it('« un cran plus facile » : Accessible devient Facile', () => {
    expect(difficulteDuJoueur('accessible', [cran(1)])).toBe('facile');
  });
  it('sans Spécial, la Difficulté de base reste', () => {
    expect(difficulteDuJoueur('accessible', [])).toBe('accessible');
  });
  it('les Spéciaux s’appliquent dans leur ordre de déclaration', () => {
    const impose: TavernSpecial = { effet: 'difficulte', hasTalent: 'tireur-d-elite', difficulty: 'difficile', source: sourceNadj };
    expect(difficulteDuJoueur('accessible', [impose])).toBe('difficile');
    expect(difficulteDuJoueur('accessible', [impose, cran(1)])).toBe('complexe');
    expect(difficulteDuJoueur('accessible', [cran(1), impose])).toBe('difficile');
  });
});

describe('specialsApplicables — « si vous avez le Talent » (NADJ 60 l.19)', () => {
  it('le porteur du Talent reçoit le Spécial de l’Arène', () => {
    expect(specialsApplicables(arene, heros(true), catalogue)).toEqual(arene.specials);
    expect(arene.specials?.length).toBe(1);
  });
  it('sans le Talent, ou sans fiche, aucun', () => {
    expect(specialsApplicables(arene, heros(false), catalogue)).toEqual([]);
    expect(specialsApplicables(arene, undefined, catalogue)).toEqual([]);
  });
  it('résout le Talent conféré par un Trait dans le catalogue reçu', () => {
    const id = 'trait-prive-de-taverne';
    const catalogueAvecTrait = catalogueDeTest({
      ...livreDe(catalogue),
      'traits.json': [{
        id, type: 'traits', label: 'Trait de la fixture',
        passive: [{ op: 'grantTalent', talent: { id: 'tireur-d-elite' } }],
        source: sourceNadj,
      }],
    });
    const porteur = combattantDeTest({ traits: [{ id }] });

    expect(specialsApplicables(arene, porteur, catalogueAvecTrait)).toEqual(arene.specials);
    expect(specialsApplicables(arene, porteur, catalogue)).toEqual([]);
    expect(specialsApplicables(arene, porteur, catalogueAvecTrait)).toEqual(arene.specials);
  });
});

describe('fastTavernGame — le régime RAPIDE (NADJ 54 l.11) ne joue aucun Spécial', () => {
  it('la projection n’emporte pas `specials`', () => {
    expect(arene.specials?.length).toBe(1);
    expect(fastTavernGame(arene)).not.toHaveProperty('specials');
  });
});

describe('resolveTavernRound — la clause d’égalité DÉCLARÉE remplace le départage général', () => {
  const jet = (base: number, sl: number): TestResult => ({ roll: 30, target: base + 20, base, sl: drFixe(sl), success: verdictFixe(true), isDouble: false });
  it('Dominos (`tieBreak` déclaré) : à DR égal, la valeur ne départage pas', () => {
    expect(resolveTavernRound(dominos, jet(30, 2), jet(60, 2)).winner).toBe('egalite');
  });
  it('sans clause (régime rapide), la valeur la plus haute l’emporte (LDB 12 l.160)', () => {
    expect(resolveTavernRound(fastTavernGame(dominos), jet(30, 2), jet(60, 2)).winner).toBe('adversaire');
  });
  it('avec clause, le DR décide toujours d’abord', () => {
    expect(resolveTavernRound(dominos, jet(30, 3), jet(60, 2)).winner).toBe('joueur');
  });
});
