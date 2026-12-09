/** Les sujets de la Condition `compare` que porte la vue d'acteur (`buildActorView`) : la valeur d'une Compétence, la
 *  meilleure sur ses spécialisations, et l'Indice d'un Trait, le plus haut de ses instances ; un sujet absent vaut ce que
 *  le jeu lui donne, jamais `false`. LDB 09 l.25, l.30 ; MyEdO/game#6552 */
import { describe, expect, it } from 'vitest';
import { buildActorView } from './actorView';
import { evalCondition, type CompareOp } from './flowCore';
import { combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LOCALISATIONS_DE_COUP, type Combatant } from './types';
import { tableTotale } from '../lib/tableTotale';
import type { Condition } from '../data/schemas/grammaire/mecanique';

const source = { book: 'livre-de-test', page: 1 };
type CompetenceDeTest = NonNullable<LivreDeTest['skills.json']>[number];
const competence = (id: string, characteristic: CompetenceDeTest['characteristic'], acces: CompetenceDeTest['acces']): CompetenceDeTest =>
  ({ id, type: 'skills', label: `Compétence ${id}`, characteristic, acces, specs: [], source });
const cat = catalogueDeTest({ 'skills.json': [
  competence('melee-de-test', 'capacite-de-combat', 'avancee'), competence('tir-de-test', 'capacite-de-tir', 'avancee'),
  competence('esquive-de-test', 'agilite', 'base'),
] });
const MELEE = idDeFixtureSousCatalogue('skill', 'melee-de-test', undefined, cat);
const TIR = idDeFixtureSousCatalogue('skill', 'tir-de-test', undefined, cat);
const ESQUIVE = idDeFixtureSousCatalogue('skill', 'esquive-de-test', undefined, cat);
const TRAIT = idDeFixtureSousCatalogue('trait', 'trait-de-test', undefined, cat);
const ARMURE = idDeFixtureSousCatalogue('trait', 'armure-de-test', undefined, cat);

/** La Condition `compare` sur la cible `c`. */
const vaut = (c: Combatant, subject: Extract<Condition, { kind: 'compare' }>['subject'], op: CompareOp, value: number): boolean =>
  evalCondition({ kind: 'compare', subject, op, value }, { flags: {}, gameTime: 0, target: buildActorView(c, cat) }, cat);

describe('compare — valeur d’une Compétence', () => {
  const escrimeur = combattantDeTest({
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 42, agilite: 37 },
    skills: [
      { id: 'melee-de-test', spec: 'a', characteristic: 'capacite-de-combat', advances: 5 },
      { id: 'melee-de-test', spec: 'b', characteristic: 'capacite-de-combat', advances: 25 },
    ],
  });

  it('la meilleure de ses spécialisations', () => {
    expect(vaut(escrimeur, { who: 'target', skill: { id: MELEE } }, '==', 55)).toBe(true);
  });

  it('de Base sans instance, sa Caractéristique ; Avancée non possédée, 0 (LDB 09 l.25, l.30)', () => {
    expect(vaut(escrimeur, { who: 'target', skill: { id: ESQUIVE } }, '==', 37)).toBe(true);
    expect(vaut(escrimeur, { who: 'target', skill: { id: TIR } }, '==', 0)).toBe(true);
  });
});

describe('compare — Indice d’un Trait', () => {
  it('le plus haut de ses instances, l’armure par Localisation comprise', () => {
    const c = combattantDeTest({ traits: [
      { id: 'trait-de-test', value: 8 }, { id: 'trait-de-test', value: 3 },
      { id: 'armure-de-test', value: 1, parLocalisation: tableTotale(LOCALISATIONS_DE_COUP, (l) => (l === 'corps' ? 4 : 0)) },
    ] });
    expect(vaut(c, { who: 'target', trait: { id: TRAIT } }, '==', 8)).toBe(true);
    expect(vaut(c, { who: 'target', trait: { id: ARMURE } }, '==', 4)).toBe(true);
  });

  it('l’arme qu’un objet concrétise compte à l’objet, pas au Trait', () => {
    const c = combattantDeTest({ traits: [{ id: 'arme', value: 6 }, { id: 'arme', value: 10, src: { kind: 'objet', id: 'arme-de-fiche:o1' } }] });
    expect(vaut(c, { who: 'target', trait: { id: 'arme' } }, '==', 6)).toBe(true);
  });

  it('un Trait absent vaut 0', () => {
    expect(vaut(combattantDeTest(), { who: 'target', trait: { id: TRAIT } }, '==', 0)).toBe(true);
  });
});

describe('compare — sorts connus', () => {
  it('compte les sorts de l’acteur', () => {
    expect(vaut(combattantDeTest({ spells: ['sort-a', 'sort-b'] }), { who: 'target', field: 'sortsConnus' }, '==', 2)).toBe(true);
    expect(vaut(combattantDeTest(), { who: 'target', field: 'sortsConnus' }, '==', 0)).toBe(true);
  });
});
