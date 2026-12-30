import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer } from '../data/schemas/catalogue/catalogue';
import { ciblePsy } from './psych/ciblage';
import { combattantDeTest } from './combattantDeTest.testkit';
import { cesserDeCraindre, enReprise, influenceOuverte, noterLInfluence, passerLeRoundDesInfluences, perdueCeRound, sensibleAuCharme } from './influence';
import { entreeEnRencontre } from './persistence';
import { membreAuTest } from './skills';
import type { Combatant } from './types';

const CAT = composer(BIBLIOTHEQUE, { regles: {}, coeur: '4e' });
type Sur = Parameters<typeof combattantDeTest>[0];
const orateur = (sur: Sur = {}) => combattantDeTest({ id: 'orateur', camp: 'groupe', groups: ['nain'], ...sur });
const cible = (sur: Sur = {}) => combattantDeTest({ id: 'cible', camp: 'ennemis', groups: ['humain'], ...sur });
const sensible = (o: Sur, c: Sur, cat = CAT) => sensibleAuCharme(orateur(o), cible(c), cat);
const haine = (g: string, sur = {}) => ({ type: 'haine', cible: ciblePsy.groupe(g), ...sur });

describe('qui est sensible au Charme en combat (LDB 09 l.103)', () => {
  it('un adversaire doué de raison, au cœur 4e, la règle active', () => {
    expect(sensible({}, {})).toBe(true);
    expect(sensible({}, { camp: 'groupe' }), 'un allié').toBe(false);
    expect(sensible({}, {}, composer(BIBLIOTHEQUE, { regles: { 'combat-charme': false }, coeur: '4e' }))).toBe(false);
    expect(sensible({}, {}, composer(BIBLIOTHEQUE, { regles: {}, coeur: '5e' }))).toBe(false);
  });

  it('le Groupe insensible : peau-verte, démon, animal, créature sans raison ; ni homme-bête, ni skaven, ni mort-vivant (LDB 85 l.59)', () => {
    const groupes = ['peau-verte', 'demon', 'animaux-domestiques', 'sans-raison', 'homme-bete', 'skaven', 'mort-vivant'];
    expect(groupes.map((g) => sensible({}, { groups: [g] }))).toEqual([false, false, false, false, true, true, true]);
    expect(sensible({}, { traits: [{ id: 'bestial' }] })).toBe(false);
  });

  it('aucun Charme d’un orateur Bestial, sauf Dompté (LDB 85 l.59, l.106)', () => {
    expect(sensible({ traits: [{ id: 'bestial' }] }, {})).toBe(false);
    expect(sensible({ traits: [{ id: 'bestial' }, { id: 'dresse-dompte' }] }, {})).toBe(true);
  });

  it('ni Fabriqué, ni en Frénésie, ni hors d’état (LDB 85 l.142 ; LDB 21 l.33)', () => {
    expect(sensible({}, { traits: [{ id: 'fabrique' }] })).toBe(false);
    expect(sensible({}, { psychState: [{ type: 'frenesie' }] as never })).toBe(false);
    expect(sensible({}, { dead: true })).toBe(false);
  });

  it('la Haine de l’un ou de l’autre, l’Animosité active de la cible (LDB 21 l.21, l.39)', () => {
    expect([sensible({}, { psychTraits: [haine('nain')] as never }), sensible({}, { psychTraits: [haine('humain')] as never })]).toEqual([false, true]);
    expect([sensible({ psychTraits: [haine('humain')] as never }, {}), sensible({ psychTraits: [haine('nain')] as never }, {})]).toEqual([false, true]);
    expect(sensible({}, { psychState: [{ type: 'animosite', cible: ciblePsy.groupe('nain'), active: true }] as never })).toBe(false);
  });

  it('un orateur sans voix, ou sous l’aura qui étouffe le son (ZI 13 l.904 ; VDM 08 l.301-303)', () => {
    expect(sensible({ activeEffects: [{ label: 'Muet', bonus: 0, duration: { scale: 'rounds', left: 2 }, sansVoix: true }] }, {})).toBe(false);
    const sous = (sens: 'interieur' | 'entree'): Partial<Combatant> => ({ passifsProjetes: [{ op: { op: 'sonEtouffe', sens }, de: 'aura' }] });
    expect([sensible(sous('interieur'), {}), sensible({}, sous('entree'))]).toEqual([false, false]);
  });
});

describe('ce qu’il reste d’une influence (LDB 09 l.108, l.219)', () => {
  const etats = (...gestes: ((c: Combatant) => void)[]) => {
    const c = orateur();
    return gestes.map((g) => { g(c); return [c.influencesDeRencontre?.charmer, influenceOuverte(c, 'charmer')]; });
  };
  const essai = (issue: 'gagne' | 'perdu' | 'statuQuo') => (c: Combatant) => noterLInfluence(c, 'charmer', issue);

  it('essayée chaque Round, elle tient ; un Round entier sans essai la finit', () => {
    expect(etats(essai('gagne'), passerLeRoundDesInfluences, essai('gagne'), passerLeRoundDesInfluences, passerLeRoundDesInfluences)).toEqual([
      ['ceRound', true], ['roundPasse', true], ['ceRound', true], ['roundPasse', true], ['sansIncidence', false],
    ]);
  });

  it('perdue, elle finit, et nul essai ne la rouvre ; celle d’une autre action demeure', () => {
    expect(etats(essai('perdu'), passerLeRoundDesInfluences, essai('statuQuo'))).toEqual(Array(3).fill(['sansIncidence', false]));
    const c = orateur();
    noterLInfluence(c, 'charmer', 'perdu');
    expect(influenceOuverte(c, 'emprise-sur-les-animaux')).toBe(true);
  });

  it('qui cesse de craindre se retente à un prochain Round, en reprise jusqu’à la fin de la rencontre ; un autre reste intact (LDB 09 l.287)', () => {
    const [auteur, cible, autre] = [orateur(), orateur(), orateur()];
    const lu = () => [cible, autre].map((c) => [perdueCeRound(c, auteur, 'intimider'), enReprise(c, auteur, 'intimider')]);
    cesserDeCraindre(cible, auteur, 'intimider');
    const suite = [lu()];
    for (let round = 0; round < 2; round++) { passerLeRoundDesInfluences(cible); suite.push(lu()); }
    expect(suite).toEqual([[[true, true], [false, false]], [[false, true], [false, false]], [[false, true], [false, false]]]);
  });

  it('la rencontre suivante rouvre l’influence finie, pour qui la porterait encore', () => {
    const c = orateur();
    noterLInfluence(c, 'charmer', 'perdu');
    expect(influenceOuverte(entreeEnRencontre(c, [], CAT), 'charmer')).toBe(true);
  });

  it('l’égalité parfaite tient l’influence commencée, et n’en commence aucune (LDB 12 l.160)', () => {
    expect(etats(essai('statuQuo'), passerLeRoundDesInfluences)).toEqual([[undefined, true], [undefined, true]]);
    expect(etats(essai('gagne'), passerLeRoundDesInfluences, essai('statuQuo'))[2]).toEqual(['ceRound', true]);
  });
});

it('l’opposant moyen : la valeur la plus proche de la moyenne, le premier à égalité (LDB 09 l.91)', () => {
  const groupe = (...fm: number[]) => fm.map((v, i) => cible({ id: `c${i}`, characteristics: { 'force-mentale': v } }));
  const moyen = (...fm: number[]) => membreAuTest(groupe(...fm), { characteristic: 'force-mentale' }, 'moyen', CAT)?.id;
  expect([moyen(20, 38, 60), moyen(20, 25, 60), moyen(20, 40), moyen()]).toEqual(['c1', 'c1', 'c0', undefined]);
});
