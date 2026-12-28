import { describe, expect, it } from 'vitest';
import { resoudreFlowTest, type ContexteDuTest } from './decisionDuTest';
import type { Condition, FlowTest } from './flowCore';
import { buildActorView } from './actorView';
import { easeDifficulty } from './tests';
import { DIFFICULTE_PAR_DEFAUT, type Combatant, type Difficulty } from './types';
import { combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { TAILLES_DOSEES } from './tailles.testkit';
import { immunityTypes } from './traits/dispatch';
import type { SizeCategory } from './size';

/** #1874 — la décision d'un `FlowTest` : table de vérité `when × difficultyBy × easierIf × défaut`, puis la
 *  voie (subi / volontaire), les Groupes et la Difficulté déclarée d'un Test opposé. */

const VRAI: Condition = { kind: 'flag', expr: 'oui' };
const FAUX: Condition = { kind: 'flag', expr: 'non' };
const cc = { flags: { oui: true }, gameTime: 0 };
const source = { book: 'livre-du-banc', page: 1 } as const;
const catalogue = catalogueDeTest({
  'traits.json': [{ id: 'immunite', type: 'traits', label: 'Immunité de test', desc: 'Trait de la fixture.', source, capabilities: { damageImmunityByArg: true } }],
  'talents.json': [{ id: 'beni', type: 'talents', label: 'Talent de test', source, max: 1, test: null }],
  'groups.json': [{ id: 'tous-de-test', type: 'groups', label: 'Tous de test', matchesAll: true }],
  'trappings.json': [{ id: 'dose-de-test', type: 'trappings', label: 'Dose de test', accord: 'feminin', categorie: 'trapping', subType: null, qualities: [], availability: null, price: null, source }],
});
const TOUS = idDeFixtureSousCatalogue('groupe', 'tous-de-test', undefined, catalogue);
const DOSE = idDeFixtureSousCatalogue('trapping', 'dose-de-test', undefined, catalogue);
const PERCEPTION = { id: 'perception' };
const artificier = combattantDeTest({ id: 'a', skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 5 }] });
const profane = combattantDeTest({ id: 'p' });
const PROJECTILES = { hasSkill: { id: 'projectiles', spec: 'poudre-noire' } };

describe('resoudreFlowTest — table de vérité when × difficultyBy × easierIf × défaut', () => {
  const axes: {
    gate: (Condition | undefined)[]; difficultyBy: FlowTest['difficultyBy'][]; easierIf: FlowTest['easierIf'][];
    difficulty: (Difficulty | undefined)[]; allegeur: Combatant[];
  } = {
    gate: [undefined, VRAI, FAUX],
    difficultyBy: [undefined, [{ when: VRAI, difficulty: 'accessible' }], [{ when: FAUX, difficulty: 'accessible' }]],
    easierIf: [undefined, PROJECTILES],
    difficulty: [undefined, 'difficile'],
    allegeur: [artificier, profane],
  };
  const cas = axes.gate.flatMap((gate) => axes.difficultyBy.flatMap((difficultyBy) => axes.easierIf.flatMap((easierIf) =>
    axes.difficulty.flatMap((difficulty) => axes.allegeur.map((allegeur) => ({ gate, difficultyBy, easierIf, difficulty, allegeur }))))));

  it.each(cas)('%#', ({ gate, difficultyBy, easierIf, difficulty, allegeur }) => {
    const ft: FlowTest = { skill: PERCEPTION, ...(gate ? { when: gate } : {}), ...(difficultyBy ? { difficultyBy } : {}), ...(easierIf ? { easierIf } : {}), ...(difficulty ? { difficulty } : {}) };
    const d = resoudreFlowTest(ft, { cc, catalogue, sujet: allegeur });
    const declaree = difficulty ?? DIFFICULTE_PAR_DEFAUT;
    const dynamique = difficultyBy?.[0].when === VRAI ? 'accessible' : declaree;
    const allege = !!easierIf && allegeur === artificier;
    expect(d.joue).toBe(gate !== FAUX);
    expect(d.declaree).toBe(declaree);
    expect(d.difficulty).toBe(allege ? easeDifficulty(dynamique, 1) : dynamique);
    expect(d.allegePar).toEqual(allege ? { skill: PROJECTILES.hasSkill } : undefined);
    expect(d.sujet).toEqual({ skill: PERCEPTION });
  });

  it('`difficultyBy` : la PREMIÈRE Condition vraie impose sa Difficulté (LDB 16 l.54)', () => {
    const ft: FlowTest = { skill: { id: 'calme' }, difficultyBy: [{ when: FAUX, difficulty: 'facile' }, { when: VRAI, difficulty: 'tresDifficile' }, { when: VRAI, difficulty: 'accessible' }] };
    expect(resoudreFlowTest(ft, { cc, catalogue }).difficulty).toBe('tresDifficile');
  });
});

describe('resoudreFlowTest — qui allège : le sujet d’un Test subi, le groupe d’un Test volontaire (LDB 12 l.197)', () => {
  const ft = (noSupport?: boolean): FlowTest => ({ skill: PERCEPTION, difficulty: 'complexe', easierIf: PROJECTILES, ...(noSupport !== undefined ? { noSupport } : {}) });
  const ctx = (groupe?: readonly Combatant[]): ContexteDuTest => ({ cc, catalogue, sujet: profane, ...(groupe ? { groupe } : {}) });
  const voies: [string, FlowTest, ContexteDuTest, Difficulty][] = [
    ['subi, le groupe tient la Compétence', ft(true), ctx([profane, artificier]), 'complexe'],
    ['volontaire, le groupe la tient', ft(), ctx([profane, artificier]), 'intermediaire'],
    ['volontaire, son seul porteur est mort', ft(), ctx([profane, { ...artificier, dead: true }]), 'complexe'],
    ['sans groupe, le sujet seul', ft(), ctx(), 'complexe'],
  ];
  it.each(voies)('%s', (_cas, test, contexte, attendue) => {
    expect(resoudreFlowTest(test, contexte).difficulty).toBe(attendue);
  });

  it('un Talent allège et se nomme par son id', () => {
    const beni = combattantDeTest({ id: 'b', talents: [{ talentId: 'beni', times: 1 }] });
    const d = resoudreFlowTest({ skill: PERCEPTION, difficulty: 'difficile', easierIf: { hasTalent: 'beni', steps: 2 } }, { cc, catalogue, sujet: beni });
    expect(d).toMatchObject({ difficulty: 'intermediaire', allegePar: { talent: 'beni' } });
  });
});

describe('resoudreFlowTest — joué ou non', () => {
  it('`onlyGroups` : le Test n’a lieu que pour un membre du Groupe (Épée de justice)', () => {
    const ft: FlowTest = { skill: { id: 'resistance' }, difficulty: 'accessible', onlyGroups: ['criminel'] };
    expect(resoudreFlowTest(ft, { cc, catalogue, sujet: profane }).joue).toBe(false);
    expect(resoudreFlowTest(ft, { cc, catalogue, sujet: combattantDeTest({ groups: ['criminel'] }) }).joue).toBe(true);
    expect(resoudreFlowTest(ft, { cc, catalogue }).joue, 'sans sujet imposé, rien à juger').toBe(true);
  });

  it('`onlyGroups` se lit au catalogue du contexte : un Groupe joker y admet tout sujet', () => {
    const ft: FlowTest = { skill: { id: 'resistance' }, difficulty: 'accessible', onlyGroups: [TOUS] };
    expect(resoudreFlowTest(ft, { cc, catalogue, sujet: profane }).joue).toBe(true);
  });

  it('`when` d’Immunité : une cible Immunisée au poison ne teste pas (LDB 85 l.174)', () => {
    const ft: FlowTest = { skill: { id: 'resistance' }, difficulty: 'complexe', when: { kind: 'not', of: { kind: 'has', who: 'target', what: 'immunity', ref: { id: 'poison' } } } };
    const immunise = combattantDeTest({ traits: [{ id: 'immunite', arg: 'poison' }] });
    expect(resoudreFlowTest(ft, { cc: { ...cc, target: buildActorView(profane, catalogue) }, catalogue, sujet: profane }).joue).toBe(true);
    expect(resoudreFlowTest(ft, { cc: { ...cc, target: buildActorView(immunise, catalogue) }, catalogue, sujet: immunise }).joue).toBe(false);
  });
});

describe('resoudreFlowTest — Test opposé (LDB 12 l.166)', () => {
  it('le défenseur jette la Difficulté résolue, l’attaquant figé la déclarée', () => {
    const ft: FlowTest = { skill: PERCEPTION, difficulty: 'difficile', easierIf: PROJECTILES, opposed: { attacker: 'agilite', attackerSkill: { id: 'discretion' } } };
    expect(resoudreFlowTest(ft, { cc, catalogue, sujet: artificier })).toMatchObject({ difficulty: 'complexe', declaree: 'difficile' });
  });
});

describe('resoudreFlowTest — doses d’un poison selon la Taille du sujet (CRB 040 l.11, l.15-21)', () => {
  const sous = (coeur: '4e' | '5e') => catalogueDeTest({ coeur, 'sizes.json': TAILLES_DOSEES });
  const poison = (doses?: number): FlowTest => ({ characteristic: 'endurance', skill: { id: 'resistance' }, difficulty: 'intermediaire', menace: 'poison', ...(doses ? { doses } : {}) });
  const decider = (ft: FlowTest, size: SizeCategory, coeur: '4e' | '5e' = '5e') => resoudreFlowTest(ft, { cc, catalogue: sous(coeur), sujet: combattantDeTest({ size }) });
  const cas: [string, FlowTest, SizeCategory, boolean, Difficulty][] = [
    ['Moyenne, une dose : la Difficulté du poison', poison(), 'moyenne', true, 'intermediaire'],
    ['Petite, une dose : quatre doses, trois crans plus dur (table l.17)', poison(), 'tresPetite', true, easeDifficulty('intermediaire', -3)],
    ['Grande, une dose : moins d’une dose, aucun Test', poison(), 'grande', false, 'intermediaire'],
    ['Grande, deux doses : une dose', poison(2), 'grande', true, 'intermediaire'],
    ['Grande, trois doses : une dose entière', poison(3), 'grande', true, 'intermediaire'],
    ['Grande, quatre doses : deux doses, un cran plus dur', poison(4), 'grande', true, easeDifficulty('intermediaire', -1)],
    ['Monstrueuse, dix-neuf doses : aucun Test', poison(19), 'monstrueuse', false, 'intermediaire'],
    ['Moyenne, sept doses : borné à la dernière Difficulté', poison(7), 'moyenne', true, 'impossible'],
  ];
  it.each(cas)('%s', (_cas, ft, size, joue, difficulty) => {
    expect(decider(ft, size)).toMatchObject({ joue, difficulty, declaree: 'intermediaire' });
  });

  it('sous le cœur 4e, les doses ne comptent pas', () => {
    expect(decider(poison(), 'tresPetite', '4e')).toMatchObject({ joue: true, difficulty: 'intermediaire' });
    expect(decider(poison(4), 'moyenne', '4e')).toMatchObject({ joue: true, difficulty: 'intermediaire' });
    expect(decider(poison(), 'grande', '4e').joue).toBe(true);
  });

  it('un Test sans la menace dosée ne compte aucune dose', () => {
    const { menace: _menace, ...sansMenace } = poison(4);
    expect(decider(sansMenace, 'tresPetite')).toMatchObject({ joue: true, difficulty: 'intermediaire' });
  });
});

describe('Immunité d’un Trait au poison (CRB 040 l.23 ; LDB 85 l.174)', () => {
  const MORT_VIVANT: NonNullable<LivreDeTest['traits.json']>[number] = {
    id: 'mort-vivant-de-test', type: 'traits', label: 'Mort-vivant de test', desc: 'Trait de la fixture.', source, capabilities: { undead: true, grantGroups: ['mort-vivant'] },
    variants: [{ when: { coeur: '5e' }, source, capabilities: { undead: true, grantGroups: ['mort-vivant'], damageImmunity: ['poison'] } }],
  };
  const sous = (coeur: '4e' | '5e') => catalogueDeTest({ coeur, 'sizes.json': TAILLES_DOSEES, 'traits.json': [MORT_VIVANT, { id: 'immunite', type: 'traits', label: 'Immunité de test', desc: 'Trait de la fixture.', source, capabilities: { damageImmunityByArg: true } }] });
  const mort = combattantDeTest({ traits: [{ id: MORT_VIVANT.id }] });
  const GATE: Condition = { kind: 'not', of: { kind: 'has', who: 'target', what: 'immunity', ref: { id: 'poison' } } };

  it('le Trait nomme ses Types au cœur de sa variante, l’argument de l’Immunité (Type) reste lu', () => {
    expect(immunityTypes(mort.traits, sous('5e'))).toEqual(['poison']);
    expect(immunityTypes(mort.traits, sous('4e'))).toEqual([]);
    expect(immunityTypes([{ id: 'immunite', arg: 'feu' }, { id: MORT_VIVANT.id }], sous('5e'))).toEqual(['feu', 'poison']);
  });

  it('le poison gardé par l’Immunité épargne le Mort-vivant en 5e ; celui qui le vise, sans cette garde, le teste', () => {
    const cat = sous('5e');
    const contexte = { cc: { ...cc, target: buildActorView(mort, cat) }, catalogue: cat, sujet: mort };
    expect(resoudreFlowTest({ skill: { id: 'resistance' }, difficulty: 'complexe', when: GATE }, contexte).joue).toBe(false);
    expect(resoudreFlowTest({ skill: { id: 'resistance' }, difficulty: 'complexe', onlyGroups: ['mort-vivant'] }, contexte).joue).toBe(true);
  });
});

describe('un Test gardé par l’effet d’un objet (`has what:\'objet\'`)', () => {
  const effet = (id: string, source: 'objet' | 'talent'): NonNullable<Combatant['activeEffects']>[number] => ({ label: id, bonus: 0, duration: { scale: 'permanent' }, source: { kind: source, id } });
  it.each<[string, Combatant, boolean]>([
    ['l’effet de cet objet agit', combattantDeTest({ activeEffects: [effet(DOSE, 'objet')] }), true],
    ['celui d’un autre objet', combattantDeTest({ activeEffects: [effet('autre', 'objet')] }), false],
    ['un effet du même id, d’une autre famille', combattantDeTest({ activeEffects: [effet(DOSE, 'talent')] }), false],
    ['aucun effet', combattantDeTest(), false],
  ])('%s', (_cas, sujet, joue) => {
    const gate: Condition = { kind: 'has', who: 'target', what: 'objet', ref: { id: DOSE } };
    expect(resoudreFlowTest({ skill: PERCEPTION, when: gate }, { cc: { ...cc, target: buildActorView(sujet, catalogue) }, catalogue, sujet }).joue).toBe(joue);
  });
});
