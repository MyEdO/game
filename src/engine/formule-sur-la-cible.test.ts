/**
 * Le sujet d'un terme de Formule : `surLaCible` lit la cible de l'op, le terme nu lit le lanceur ; `corruption`,
 * `paPortes` et `skillOf` sont des termes du référent. #6215 ; ISS 09 l.49 ; AU2 05 l.203 ; Lustria 53 l.73 ; CRB 070 l.527
 */
import { describe, it, expect } from 'vitest';
import { formulaExpectation, type Formula } from './ops/formules';
import { resolveFormula } from './formule';
import { makeRNG } from './dice';
import { idsDeTest } from './idsDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { formulaSchema, formuleSansTirageSchema } from '../data/schemas/grammaire/valeurs/formules';
import { tableTotale } from '../lib/tableTotale';
import { LOCALISATIONS_DE_COUP } from './types';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { opsAuxDes } from './opsAuxDes.testkit';

const rng = makeRNG(1);
const lanceur = () => combattantDeTest({ id: 'lanceur', corruption: 0, characteristics: { 'force-mentale': 42 } });
const cible = () => combattantDeTest({ id: 'cible', corruption: 3 });
const CORRUPTION_DE_LA_CIBLE: Formula = { surLaCible: { corruption: true } };

describe('surLaCible — la Formule lue sur la cible de l’op', () => {
  it('wounds {surLaCible:{corruption}} retire la Corruption de la cible', () => {
    const c = cible();
    const avant = c.wounds.current;
    opsAuxDes(c, [{ op: 'wounds', amount: CORRUPTION_DE_LA_CIBLE }], { idNeuf: idsDeTest, auteurId: 'lanceur', caster: lanceur() }, rng);
    expect(avant - c.wounds.current).toBe(3);
  });

  it('le terme nu lit le lanceur', () => {
    const c = cible();
    const avant = c.wounds.current;
    opsAuxDes(c, [{ op: 'wounds', amount: { corruption: true } }], { idNeuf: idsDeTest, auteurId: 'lanceur', caster: lanceur() }, rng);
    expect(c.wounds.current).toBe(avant);
  });

  it('évalué sans cible, il lève une erreur nommée', () => {
    expect(() => resolveFormula(CORRUPTION_DE_LA_CIBLE, lanceur())).toThrow(/#6215/);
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
    opsAuxDes(l, [{ op: 'corruption', amount: { bonusOf: 'force-mentale' } }], { idNeuf: idsDeTest, auteurId: 'lanceur', caster: l }, rng);
    expect(l.corruption).toBe(4);
  });
});

describe('cransSousLaTaille — les crans de Taille du référent sous une autre (Lustria 83 l.114)', () => {
  it.each([['moyenne', 3], ['petite', 4], ['monstrueuse', 0]] as const)('%s sous Monstrueuse : %i crans ; au-dessus de Minuscule, 0', (size, crans) => {
    const c = combattantDeTest({ id: 'cible', size });
    expect(resolveFormula({ cransSousLaTaille: 'monstrueuse' }, c)).toBe(crans);
    expect(resolveFormula({ cransSousLaTaille: 'minuscule' }, c)).toBe(0);
  });
});

describe('paPortes — les PA portés sommés sur les Localisations', () => {
  it('3 PA sur six Localisations : 18 PA, 9 tranches de 2', () => {
    const c = combattantDeTest({ id: 'cible', armour: tableTotale(LOCALISATIONS_DE_COUP, () => 3) });
    expect(resolveFormula({ parTranche: 2, of: { paPortes: true } }, c)).toBe(9);
  });
});

describe('skillOf — la valeur d’une Compétence du référent (CRB 070 l.527)', () => {
  const PERCEPTION: Formula = { skillOf: { id: 'perception' } };
  const guetteur = (advances: number) => combattantDeTest({ id: 'guetteur', characteristics: { initiative: 37 }, skills: [{ id: 'perception', characteristic: 'initiative', advances }] });
  it('compte la Caractéristique et les Augmentations', () => {
    expect([resolveFormula(PERCEPTION, guetteur(15)), resolveFormula(PERCEPTION, guetteur(0))]).toEqual([52, 37]);
  });
  it('l’Indice d’un Trait octroyé la lit chez le lanceur', () => {
    const c = cible();
    opsAuxDes(c, [{ op: 'grantTrait', trait: { id: 'vol', value: PERCEPTION } }], { idNeuf: idsDeTest, auteurId: 'guetteur', caster: guetteur(15), defaultDurationRounds: 3 }, rng);
    expect(c.traits?.map((t) => [t.id, t.value])).toEqual([['vol', 52]]);
  });
  it('la grammaire l’admet, et refuse une Compétence hors du registre', () => {
    const juge = (id: string) => parserSousCatalogue(formulaSchema, { skillOf: { id } }, catalogueDuProcessus()).success;
    expect([juge('perception'), juge('perception-inconnue')]).toEqual([true, false]);
  });
});
