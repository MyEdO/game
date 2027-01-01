/**
 * Le pool des États par unité : par État, pions × `perStack` ; entre États, le pire de chaque unité ; le gagnant en
 * pourcentage, en DR et en Désavantage chacun dans sa colonne, chaque op lue contre la portée du Test.
 * LDB 16 l.11, l.13 ; CRB 042 l.11, l.13, l.47 ; CRB 024 l.54
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { combatTestPenalty, desavantageDesEtats, drDesEtats, testStatePenalty } from './porteeDUnTest';
import { poserLEtat } from './poseDesEtats';
import { combattantDeTest } from './combattantDeTest.testkit';
import type { Coeur } from './modeleDeProgression';
import { avantageDuTest } from './reverseToken';
import { attackModifiers, defenseModifiers } from './modificateursDAttaque';
import { getTestPolicy } from './testPolicy';
import { cibleDuTest } from './tests';
import type { Combatant, ReverseQuery, Weapon } from './types';

const etat = (id: string, passive: object[], champs: object = {}) => ({ id, type: 'etats' as const, label: id, desc: id, marqueCouleur: '#606060', passive, ...champs });
const sous = (coeur: Coeur): Catalogue => catalogueAvec({ 'etats.json': [
  etat('mal-vu', [{ op: 'testMod', amount: -10, characteristic: 'sociabilite' }]),
  etat('fourbu', [{ op: 'testMod', amount: -1, unite: 'dr' }], { perStack: true }),
  etat('etourdi', [{ op: 'testMod', amount: -1, unite: 'dr' }], { perStack: true }),
  etat('couche', [{ op: 'testMod', amount: -1, unite: 'dr', attaque: 'melee' }]),
  etat('souille', [{ op: 'testMod', amount: -1, unite: 'desavantage', characteristic: 'sociabilite' }], { nonCumulable: true }),
  etat('crotte', [{ op: 'testMod', amount: -1, unite: 'desavantage', characteristic: 'sociabilite' }], { nonCumulable: true }),
].map((e) => ({ ...e, source: sourceDuCoeur(coeur) })) } as never, { regles: {}, coeur });

function porteur(cat: Catalogue, ...etats: [string, number][]): Combatant {
  const c = combattantDeTest();
  for (const [id, n] of etats) poserLEtat(c, id, n, cat, { auteur: null });
  return c;
}

describe('portée par Caractéristique', () => {
  const cat = sous('5e');
  it('un modificateur de Sociabilité ne pèse pas sur un Test de Corps à corps, il pèse sur le Charme', () => {
    const c = porteur(cat, ['mal-vu', 1]);
    expect(combatTestPenalty(c, { skill: { id: 'corps-a-corps' }, characteristic: 'capacite-de-combat' }, cat)).toBe(0);
    expect(testStatePenalty(c, { id: 'charme' }, {}, cat)).toBe(-10);
  });
});

describe('portée par attaque', () => {
  const cat = sous('5e');
  const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] } as unknown as Weapon;
  it('un État à −1 DR aux attaques de mêlée pèse sur l’attaque, pas sur la parade', () => {
    const c = porteur(cat, ['couche', 1]);
    expect(attackModifiers(c, null, epee, { kind: 'melee' }, cat).modsDR.map((l) => [l.ref?.id, l.dr])).toEqual([['couche', -1]]);
    expect(defenseModifiers(c, 'parade', undefined, epee, cat).modsDR).toEqual([]);
  });
});

describe('le pire par unité', () => {
  const cat = sous('5e');
  it('deux États à −1 DR donnent −1 DR, pas −2', () => {
    expect(drDesEtats(porteur(cat, ['fourbu', 1], ['etourdi', 1]), {}, cat).map((l) => l.dr)).toEqual([-1]);
  });
  it('par État, les pions comptent : deux pions de l’un l’emportent sur un pion de l’autre', () => {
    expect(drDesEtats(porteur(cat, ['fourbu', 2], ['etourdi', 1]), {}, cat).map((l) => [l.ref?.id, l.dr])).toEqual([['fourbu', -2]]);
  });
  it('deux États à Désavantage donnent une source', () => {
    expect(desavantageDesEtats(porteur(cat, ['souille', 1], ['crotte', 1]), { characteristic: 'sociabilite' }, cat)).toHaveLength(1);
  });
});

describe.each(['4e', '5e'] as const)('un État à Désavantage de Sociabilité, au cœur %s', (coeur) => {
  const cat = sous(coeur);
  const c = porteur(cat, ['souille', 1], ['crotte', 1]);
  const solde = (q: ReverseQuery) => avantageDuTest(c, q, 19, cibleDuTest(30, undefined, 0, getTestPolicy(cat)), cat)?.solde ?? 0;
  it('pèse une fois sur les Tests de Sociabilité, Compétences comprises, et sur eux seuls', () => {
    expect(solde({ characteristic: 'sociabilite' })).toBe(-1);
    expect(solde({ skill: { id: 'charme' } })).toBe(-1);
    expect(solde({ characteristic: 'agilite' })).toBe(0);
  });
});
