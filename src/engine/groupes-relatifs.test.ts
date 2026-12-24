/**
 * Groupes relatifs (#1463, #3045) : chacun se lit par rapport au PORTEUR du Trait psy qui le vise (`vise`).
 * Engagés (LDB 85 l.282 ; Q12 B), Étrangers (Q15 A), autres Races (LDB 19 l.152 ; EDOC 12 l.219), alliés (CRB 074 l.91).
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { targetedTrigger, vise, sourceCombattant } from './psychology';
import { ciblePsy } from './psych/ciblage';
import { attacherLaMutation } from './items';
import type { Relatif } from '../data/schemas/defs/groups';
import { catalogueDeTest, MAINS_NUES_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { mutationById } from '../data/schemas/catalogue/mutations';
import { LIVRE_DE_LA_PSYCHOLOGIE as livre } from './psychologieDeTest.testkit';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

const mk = (id: string, kind: Combatant['kind'], o: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id, label: id, kind, advantage: elanFixe(0), conditions: [], characteristics: {} as never, psychState: [], psychTraits: [],
  groups: [], weapons: [], armour: {} as never, skills: [], talents: [], movement: 4, wounds: blessuresDeBase(10), ...o,
}) as Combatant);

const relatifs = {
  engagesAvecPorteur: { id: 'engages-du-test', type: 'groups', label: 'Engagés du test', relatif: 'engagesAvecPorteur' },
  etrangersAuPorteur: { id: 'etrangers-du-test', type: 'groups', label: 'Étrangers du test', relatif: 'etrangersAuPorteur' },
  autresRacesQueLePorteur: { id: 'autres-races-du-test', type: 'groups', label: 'Autres Races du test', relatif: 'autresRacesQueLePorteur' },
  alliesDuPorteur: { id: 'allies-du-test', type: 'groups', label: 'Alliés du test', relatif: 'alliesDuPorteur' },
} as const;
const raceA = 'race-souterraine-du-test';
const raceB = 'race-des-plaines-du-test';
const sansRace = 'campement-du-test';
const lien = 'camaraderie';
const mutationId = 'rancune-de-test';

const cat = catalogueDeTest({
  ...livre,
  'trappings.json': [MAINS_NUES_DE_TEST],
  'groups.json': [
    ...Object.values(relatifs),
    { id: raceA, type: 'groups', label: 'Race souterraine du test', race: true },
    { id: raceB, type: 'groups', label: 'Race des plaines du test', race: true },
    { id: sansRace, type: 'groups', label: 'Campement du test' },
  ],
  'mutations.json': [{
    id: mutationId, type: 'mutations', label: 'Rancune du test', desc: '', kind: 'mentale',
    passive: [{ op: 'grantPsychTrait', psychType: { id: 'haine' }, cible: { id: relatifs.autresRacesQueLePorteur.id } }],
  }],
});
const pulsions = mutationById(mutationId, cat)!;
const cibleRelative = (r: Relatif) => ciblePsy.groupe(relatifs[r].id);

describe('Engagés avec le porteur (LDB 85 l.282 ; Q12 B)', () => {
  const cible = () => cibleRelative('engagesAvecPorteur');

  it('vise tout combattant Engagé avec le porteur, de tout camp, et lui seul', () => {
    const porteur = mk('p', 'ennemi', { engagedWith: ['a', 'b'] });
    expect(vise(cible(), sourceCombattant(mk('a', 'heros')), 'appartenance', porteur, cat)).toBe(true);
    expect(vise(cible(), sourceCombattant(mk('b', 'ennemi')), 'percu', porteur, cat)).toBe(true);
    expect(vise(cible(), sourceCombattant(mk('c', 'heros')), 'appartenance', porteur, cat)).toBe(false);
  });

  it('un interlocuteur n’est jamais Engagé', () => {
    expect(vise(cible(), { genre: 'interlocuteur', groups: [] }, 'percu', mk('p', 'ennemi'), cat)).toBe(false);
  });
});

describe('Alliés du porteur (CRB 074 l.91)', () => {
  it.each([
    ['un combattant de son camp', mk('a', 'ennemi'), true],
    ['un adversaire', mk('h', 'heros'), false],
    ['lui-même', mk('p', 'ennemi'), false],
  ] as const)('%s', (_cas, vu, attendu) => {
    expect(vise(cibleRelative('alliesDuPorteur'), sourceCombattant(vu), 'percu', mk('p', 'ennemi'), cat)).toBe(attendu);
  });
});

describe('Étrangers au porteur (Q15 A)', () => {
  const cible = () => cibleRelative('etrangersAuPorteur');

  it('vise un combattant d’un autre camp, jamais un compagnon ni le porteur', () => {
    const porteur = mk('p', 'heros');
    expect(vise(cible(), sourceCombattant(mk('e', 'ennemi')), 'percu', porteur, cat)).toBe(true);
    expect(vise(cible(), sourceCombattant(mk('n', 'pnj')), 'percu', porteur, cat)).toBe(true);
    expect(vise(cible(), sourceCombattant(mk('h', 'heros')), 'percu', porteur, cat)).toBe(false);
    expect(vise(cible(), sourceCombattant(porteur), 'percu', porteur, cat)).toBe(false);
  });

  it('le camp d’un PNJ est son groupe', () => {
    const porteur = mk('p', 'ennemi');
    expect(vise(cible(), sourceCombattant(mk('e', 'ennemi')), 'percu', porteur, cat)).toBe(false);
    expect(vise(cible(), sourceCombattant(mk('h', 'heros')), 'percu', porteur, cat)).toBe(true);
  });

  it('ni l’individu ni le Groupe que vise un lien du porteur (Amour, Camaraderie) n’est étranger', () => {
    const parIndividu = mk('p', 'heros', { psychTraits: [{ type: lien, cible: ciblePsy.individu('e') }] });
    expect(vise(cible(), sourceCombattant(mk('e', 'ennemi')), 'percu', parIndividu, cat)).toBe(false);
    expect(vise(cible(), sourceCombattant(mk('f', 'ennemi')), 'percu', parIndividu, cat)).toBe(true);
    const parGroupe = mk('p', 'heros', { psychTraits: [{ type: lien, cible: ciblePsy.groupe(sansRace) }] });
    expect(vise(cible(), sourceCombattant(mk('e', 'ennemi', { groups: [sansRace] })), 'percu', parGroupe, cat)).toBe(false);
  });

  it('un interlocuteur est étranger, sauf si ses Groupes sont visés par un lien du porteur', () => {
    const porteur = mk('p', 'heros', { psychTraits: [{ type: lien, cible: ciblePsy.groupe(sansRace) }] });
    expect(vise(cible(), { genre: 'interlocuteur', groups: [] }, 'percu', porteur, cat)).toBe(true);
    expect(vise(cible(), { genre: 'interlocuteur', groups: [sansRace] }, 'percu', porteur, cat)).toBe(false);
  });

  it('un lien à Cible relative ne retire personne des étrangers', () => {
    const porteur = mk('p', 'heros', { psychTraits: [{ type: lien, cible: cible() }] });
    expect(vise(cible(), sourceCombattant(mk('e', 'ennemi')), 'percu', porteur, cat)).toBe(true);
  });
});

describe('Autres Races que le porteur (LDB 19 l.152 ; EDOC 12 l.219)', () => {
  const cible = () => cibleRelative('autresRacesQueLePorteur');
  const porteur = () => mk('p', 'heros', { groups: [raceA] });

  it('vise une source d’une autre Race, jamais une source de la sienne ni le porteur', () => {
    expect(vise(cible(), sourceCombattant(mk('b', 'ennemi', { groups: [raceB] })), 'percu', porteur(), cat)).toBe(true);
    expect(vise(cible(), sourceCombattant(mk('a', 'ennemi', { groups: [raceA] })), 'percu', porteur(), cat)).toBe(false);
    const p = porteur();
    expect(vise(cible(), sourceCombattant(p), 'percu', p, cat)).toBe(false);
  });

  it('une source sans Race n’est pas de la Race du porteur : elle est visée', () => {
    expect(vise(cible(), sourceCombattant(mk('s', 'ennemi', { groups: [sansRace] })), 'percu', porteur(), cat)).toBe(true);
    expect(vise(cible(), { genre: 'interlocuteur', groups: [] }, 'percu', porteur(), cat)).toBe(true);
  });

  it('seul un Groupe marqué Race compte : partager un Groupe sans Race n’est pas être de la même Race', () => {
    const p = mk('p', 'heros', { groups: [raceA, sansRace] });
    expect(vise(cible(), sourceCombattant(mk('b', 'ennemi', { groups: [raceB, sansRace] })), 'percu', p, cat)).toBe(true);
  });

  it('un porteur sans Race ne se vise jamais lui-même', () => {
    const p = mk('p', 'heros', { groups: [sansRace] });
    expect(vise(cible(), sourceCombattant(p), 'percu', p, cat)).toBe(false);
    expect(vise(cible(), sourceCombattant(mk('b', 'ennemi', { groups: [raceB] })), 'percu', p, cat)).toBe(true);
  });

  it('un porteur de deux Races ne vise aucune source de l’une ou de l’autre', () => {
    const metis = mk('p', 'heros', { groups: [raceA, raceB] });
    expect(vise(cible(), sourceCombattant(mk('b', 'ennemi', { groups: [raceB] })), 'percu', metis, cat)).toBe(false);
  });
});

describe('Pulsions de haine (LDB 19 l.152 ; EDOC 12 l.219)', () => {
  const cible = () => cibleRelative('autresRacesQueLePorteur');

  it('la mutation pose un Trait qui se déclenche devant une autre Race, pas devant la sienne', () => {
    const mutant = mk('m', 'heros', { groups: [raceA], pos: { x: 0, y: 0 } });
    attacherLaMutation(mutant, pulsions, [], [], cat);
    expect(mutant.psychTraits?.some((t) => t.cible === cible())).toBe(true);
    expect(targetedTrigger(mutant, [sourceCombattant(mk('a', 'ennemi', { groups: [raceA] }))], cat)).toBeNull();
    expect(targetedTrigger(mutant, [sourceCombattant(mk('b', 'ennemi', { groups: [raceB] }))], cat)?.cible).toBe(cible());
  });

  it('un mutant ne vise pas un allié de sa Race et vise une créature d’une autre Race', () => {
    const mutant = mk('m', 'ennemi', { groups: [raceA], pos: { x: 0, y: 0 } });
    attacherLaMutation(mutant, pulsions, [], [], cat);
    expect(targetedTrigger(mutant, [sourceCombattant(mk('allie', 'ennemi', { groups: [raceA] }))], cat)).toBeNull();
    expect(targetedTrigger(mutant, [sourceCombattant(mk('h', 'heros', { groups: [raceB] }))], cat)?.cible).toBe(cible());
  });
});
