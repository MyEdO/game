/**
 * La ligne « Tests » d'un Talent qui donne l'Avantage, et son Maxi : un seul lieu rend les sources du porteur
 * (`sourcesDAvantage`), un seul juge un `match` (`matchApplies`), un seul borne le Niveau (`effectiveTalents`,
 * `caracDeProfil`). CRB 021 l.5, l.13 ; CRB 024 l.50-54 ; LDB 10 l.18-19
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { acquerirTalent, refusDeLaPrise } from './acquisitionTalents';
import { combattantDeTest } from './combattantDeTest.testkit';
import { sourcesDAvantage, type SujetDAvantage } from './porteeDUnTest';
import { drDuPorteur } from './apportsDeLaFiche';
import { caracDeProfil } from './characteristics';
import {
  effectiveTalents,
  ligneTestsEnVigueur,
} from './talentsPossedes';
import { avecSource, cibleDuTest, jeterLeDe } from './tests';
import { probabiliteDeReussite } from './probabilitesDeTest';
import { sommeDesModificateursDR, type Combatant, type LigneDeSource } from './types';
import { talentTestSLBonus } from './drDuPorteur.testkit';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
type Match = NonNullable<Talent['test']>['matches'][number];

const talent = (id: string, matches: Match[], reste: Partial<Talent> = {}): Talent =>
  ({ id, type: 'talents', label: id, source: { book: 'core-rulebook-5e', page: 1 }, max: 1, test: { matches }, ...reste });
const COMPOSITION = { regles: {}, coeur: '5e' as const };
const catalogue = (...talents: Talent[]): Catalogue => catalogueAvec({ 'talents.json': talents }, COMPOSITION);
const porteur = (id: string, spec?: string, times = 1): Combatant => combattantDeTest({ camp: 'groupe', talents: [{ talentId: id, times, ...(spec ? { spec } : {}) }] });

/** Les causes des sources d'Avantage du porteur du seul Talent `match`, à la spécialisation `spec`, au Test `sujet`. */
const causes = (match: Match, sujet: SujetDAvantage, spec?: string, tenue = false): string[] =>
  sourcesDAvantage(porteur('talent-de-test', spec), sujet, () => tenue, catalogue(talent('talent-de-test', [match]))).map((s) => s.cause);
const SOURCE = ['talents/talent-de-test'];

describe('le match d’un Talent qui donne l’Avantage (CRB 021)', () => {
  const HISTOIRE = { id: 'savoir', spec: 'histoire' };
  const HERBES = { id: 'savoir', spec: 'herboristerie' };
  it.each<[string, Match, SujetDAvantage, SujetDAvantage, string?]>([
    ['la Compétence entière', { skill: { id: 'savoir' }, donne: 'avantage' }, { skill: HISTOIRE }, { skill: { id: 'pistage' } }],
    ['une spécialisation', { skill: HISTOIRE, donne: 'avantage' }, { skill: HISTOIRE }, { skill: HERBES }],
    ['la spécialisation de l’instance', { skill: { id: 'savoir' }, specFromInstance: true, donne: 'avantage' }, { skill: HISTOIRE }, { skill: HERBES }, 'histoire'],
    ['toute spécialisation sauf une', { skill: HISTOIRE, sauf: true, donne: 'avantage' }, { skill: HERBES }, { skill: HISTOIRE }],
    ['le contexte', { skill: { id: 'athletisme' }, contexte: 'saut', donne: 'avantage' }, { skill: { id: 'athletisme' }, contexte: 'saut' }, { skill: { id: 'athletisme' }, contexte: 'course' }],
    ['la menace seule', { menace: 'poison', donne: 'avantage' }, { skill: { id: 'resistance' }, menace: 'poison' }, { skill: { id: 'resistance' }, menace: 'maladie' }],
  ])('%s', (_cas, match, vise, autre, spec) => {
    expect(causes(match, vise, spec)).toEqual(SOURCE);
    expect(causes(match, autre, spec)).toEqual([]);
  });

  it.each(['chaos', 'corruption', 'magie', 'maladie', 'mutation', 'poison', 'poisons-ingeres'] as const)('la menace « %s » : elle seule', (menace) => {
    const match: Match = { menace, donne: 'avantage' };
    expect(causes(match, { skill: { id: 'resistance' }, menace })).toEqual(SOURCE);
    expect(causes(match, { skill: { id: 'resistance' } })).toEqual([]);
  });

  it('la Condition : tenue, elle donne la source ; non tenue, rien', () => {
    const match: Match = { skill: { id: 'commandement' }, when: { kind: 'roundDeCombat' }, donne: 'avantage' };
    expect([true, false].map((tenue) => causes(match, { skill: { id: 'commandement' } }, undefined, tenue))).toEqual([SOURCE, []]);
  });

  it('un match manuel ne donne rien', () => {
    expect(causes({ skill: { id: 'charme' }, manual: true, donne: 'avantage' }, { skill: { id: 'charme' } })).toEqual([]);
  });

  it('une source par Talent, quels que soient ses matches et son Niveau ; aucun DR', () => {
    const cat = catalogue(talent('double', [{ skill: { id: 'charme' }, donne: 'avantage' }, { characteristic: 'sociabilite', donne: 'avantage' }], { max: { bonusOf: 'sociabilite' } }));
    const c = porteur('double', undefined, 3);
    const sujet = { skill: { id: 'charme' as const }, characteristic: 'sociabilite' as const };
    expect(sourcesDAvantage(c, sujet, () => false, cat).map((s) => s.cause)).toEqual(['talents/double']);
    expect(talentTestSLBonus(c, sujet, () => false, cat)).toBe(0);
  });

  it('un match à Condition au DR par Niveau : son DR, la Condition tenue seulement (CRB 024 l.61)', () => {
    const cat = catalogue(talent('au-dr', [{ skill: { id: 'chevaucher' }, when: { kind: 'engaged' }, donne: 'drParNiveau' }]));
    const dr = (tenue: boolean) => sommeDesModificateursDR(drDuPorteur(porteur('au-dr'), { teste: { skill: { id: 'chevaucher' } } }, false, { whenHolds: () => tenue }, cat).toute);
    expect([dr(true), dr(false)]).toEqual([1, 0]);
  });

  it.each<[string, '4e' | '5e', Match['donne'], number]>([
    ['un match sans `donne`, au cœur 4e : un DR par Niveau (LDB 10 l.19)', '4e', undefined, 2],
    ['un match sans `donne`, au cœur 5e : aucun (CRB 021 l.5)', '5e', undefined, 0],
    ['le DR que le texte du Talent imprime, au cœur 4e (MDG 39 l.54)', '4e', 'drParNiveau', 2],
    ['le même, au cœur 5e (MDG 39 l.54)', '5e', 'drParNiveau', 2],
  ])('%s, et aucune source', (_cas, coeur, donne, dr) => {
    const def = talent('au-dr', [{ skill: { id: 'charme' }, ...(donne ? { donne } : {}) }], { max: { bonusOf: 'sociabilite' } });
    const cat = catalogueAvec({ 'talents.json': [def] }, { regles: {}, coeur });
    const c = porteur('au-dr', undefined, 2);
    const sujet = { skill: { id: 'charme' as const } };
    expect(sourcesDAvantage(c, sujet, () => false, cat)).toEqual([]);
    const { toute, reussite } = drDuPorteur(c, { teste: sujet }, false, {}, cat);
    expect([talentTestSLBonus(c, sujet, () => false, cat), sommeDesModificateursDR([...toute, ...reussite])]).toEqual([dr, dr]);
    expect(ligneTestsEnVigueur(entreeDe('talents', 'au-dr', cat)!, cat)).toEqual(dr ? def.test : undefined);
  });
});

describe('le Maxi (CRB 021 l.5, l.13 ; LDB 10 l.18)', () => {
  const cat = catalogue(
    talent('par-spec', [], { max: { parSpecialisation: 1 } }),
    talent('unique', [], { max: 1, passive: [{ op: 'charMod', characteristic: 'endurance', mod: 5 }] }),
    talent('par-bonus', [], { max: { bonusOf: 'endurance' }, passive: [{ op: 'charMod', characteristic: 'endurance', mod: 5 }] }),
  );
  it('par spécialisation : deux admises, la même refusée deux fois', () => {
    const c = combattantDeTest({ camp: 'groupe' });
    expect(['vue', 'ouie', 'vue'].map((spec) => acquerirTalent(c, { id: 'par-spec', spec }, cat))).toEqual([true, true, false]);
    expect(c.talents.map((t) => [t.spec, t.times])).toEqual([['vue', 1], ['ouie', 1]]);
    expect(['vue', 'gout'].map((spec) => (refusDeLaPrise(c, { id: 'par-spec', spec }, cat)?.motif ?? null))).toEqual(['talentMax', null]);
  });
  it.each<[string, number, number]>([['unique', 1, 35], ['par-spec', 1, 30], ['par-bonus', 3, 45]])('%s pris trois fois se lit au Niveau %i', (id, niveau, endurance) => {
    const c = porteur(id, id === 'par-spec' ? 'vue' : undefined, 3);
    expect(effectiveTalents(c, cat).map((t) => t.times)).toEqual([niveau]);
    expect(caracDeProfil(c, 'endurance', cat)).toBe(endurance);
  });
});

describe('les chances comptent les sources de la cible comme le dé (CRB 024 l.50-54)', () => {
  const source = (sens: 'avantage' | 'desavantage', cause: string): LigneDeSource => ({ label: cause, famille: 'jet', sens, cause });
  const POUR = source('avantage', 'a');
  const CONTRE = source('desavantage', 'b');
  const cat = catalogue();
  it.each<[string, LigneDeSource[], number]>([
    ['aucune', [], 0], ['Avantage', [POUR], 1], ['Désavantage', [CONTRE], -1], ['annulés', [POUR, CONTRE], 0], ['deux contre un', [POUR, source('avantage', 'c'), CONTRE], 1],
  ])('%s : la fréquence sur les cent dés', (_cas, sources, sens) => {
    const nue = cibleDuTest(43, 'intermediaire', 0);
    const cible = sources.reduce(avecSource, nue);
    const p = probabiliteDeReussite(cible, undefined, cat);
    const mieux = (r: number): number => (r % 10) * 10 + Math.floor(r / 10) || 100;
    const lu = (r: number): boolean => jeterLeDe({ porteur: null, teste: { characteristic: 'force' } }, r, nue, undefined, undefined, cat).success;
    const attendue = Array.from({ length: 100 }, (_, i) => i + 1).filter((r) => (sens > 0 ? lu(r) || lu(mieux(r % 100)) : sens < 0 ? lu(r) && lu(mieux(r % 100)) : lu(r))).length / 100;
    expect(p).toBe(attendue);
    expect(Math.sign(p - probabiliteDeReussite(nue, undefined, cat))).toBe(sens);
  });
});
