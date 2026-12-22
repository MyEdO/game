/**
 * Le sujet d'un terme de Formule : `surLaCible` lit la cible de l'op, le terme nu lit le lanceur ; `corruption` et
 * `paPortes` sont des termes du référent. #6215 ; ISS 09 l.49 ; AU2 05 l.205 ; Lustria 53 l.73
 */
import { describe, it, expect } from 'vitest';
import { applyOps, formulaExpectation, type Formula } from './ops';
import { resolveFormula } from './formule';
import { makeRNG } from './dice';
import { idsDeTest } from './idsDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { formulaSchema, formuleSansTirageSchema } from '../data/schemas/grammaire/valeurs';
import { tableTotale } from '../lib/tableTotale';
import { LOCALISATIONS_DE_COUP } from './types';

const rng = makeRNG(1);
const lanceur = () => combattantDeTest({ id: 'lanceur', corruption: 0, characteristics: { 'force-mentale': 42 } });
const cible = () => combattantDeTest({ id: 'cible', corruption: 3 });
const CORRUPTION_DE_LA_CIBLE: Formula = { surLaCible: { corruption: true } };

describe('surLaCible — la Formule lue sur la cible de l’op', () => {
  it('wounds {surLaCible:{corruption}} retire la Corruption de la cible', () => {
    const c = cible();
    const avant = c.wounds.current;
    applyOps(c, [{ op: 'wounds', amount: CORRUPTION_DE_LA_CIBLE }], { rng, idNeuf: idsDeTest, auteurId: 'lanceur', caster: lanceur() });
    expect(avant - c.wounds.current).toBe(3);
  });

  it('le terme nu lit le lanceur', () => {
    const c = cible();
    const avant = c.wounds.current;
    applyOps(c, [{ op: 'wounds', amount: { corruption: true } }], { rng, idNeuf: idsDeTest, auteurId: 'lanceur', caster: lanceur() });
    expect(c.wounds.current).toBe(avant);
  });

  it('évalué sans cible, il lève une erreur nommée', () => {
    expect(() => resolveFormula(CORRUPTION_DE_LA_CIBLE, lanceur(), rng)).toThrow(/#6215/);
  });

  it('l’espérance de l’IA lit la cible candidate', () => {
    expect(formulaExpectation(CORRUPTION_DE_LA_CIBLE, lanceur(), undefined, cible())).toBe(3);
    expect(() => formulaExpectation(CORRUPTION_DE_LA_CIBLE, lanceur())).toThrow(/#6215/);
  });

  it('la grammaire sans tirage le refuse, la grammaire avec jet l’admet', () => {
    expect(formuleSansTirageSchema.safeParse(CORRUPTION_DE_LA_CIBLE).success).toBe(false);
    expect(formulaSchema.safeParse(CORRUPTION_DE_LA_CIBLE).success).toBe(true);
  });
});

describe('op corruption — un montant en Formule', () => {
  it('corruption {bonusOf: force-mentale} sur le lanceur ajoute son Bonus', () => {
    const l = lanceur();
    applyOps(l, [{ op: 'corruption', amount: { bonusOf: 'force-mentale' } }], { rng, idNeuf: idsDeTest, auteurId: 'lanceur', caster: l });
    expect(l.corruption).toBe(4);
  });
});

describe('cransSousLaTaille — les crans de Taille du référent sous une autre (Lustria 83 l.114)', () => {
  it.each([['moyenne', 3], ['petite', 4], ['monstrueuse', 0]] as const)('%s sous Monstrueuse : %i crans ; au-dessus de Minuscule, 0', (size, crans) => {
    const c = combattantDeTest({ id: 'cible', size });
    expect(resolveFormula({ cransSousLaTaille: 'monstrueuse' }, c, rng)).toBe(crans);
    expect(resolveFormula({ cransSousLaTaille: 'minuscule' }, c, rng)).toBe(0);
  });
});

describe('paPortes — les PA portés sommés sur les Localisations', () => {
  it('3 PA sur six Localisations : 18 PA, 9 tranches de 2', () => {
    const c = combattantDeTest({ id: 'cible', armour: tableTotale(LOCALISATIONS_DE_COUP, () => 3) });
    expect(resolveFormula({ parTranche: 2, of: { paPortes: true } }, c, rng)).toBe(9);
  });
});
