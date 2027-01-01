/** Un Test au choix (`TestAuChoix`) : ses voies, et la même retenue par la porte du groupe et par le poste d'une Activité (#6643). */
import { candidatsDuTest } from './jetDeGroupe';
import { groupeDUnSeul } from './jetDeGroupe';
import { travelActivitySpecs, voiesDeclarees } from '../engine/equipageDEtape';
import { describe, expect, it } from 'vitest';
import { testDeclare } from '../engine/resolutionDActivite';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { activityById } from '../engine/activities';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { garanti } from '../lib/garanti';
import type { Combatant } from '../engine/types';
import { voiesDuTestAuChoix } from '../engine/voiesDuTest';
import { cleDuTeste } from '../engine/skills';

const activite = (id: string) => garanti(activityById(id), id, 'Activité');
const characteristics = { sociabilite: 40, intelligence: 40, dexterite: 40 };
const heros = (skills: { id: string; spec?: string; advances: number }[] = []): Combatant =>
  combattantDeTest({ id: 'h', camp: 'groupe', characteristics, skills: skills as Combatant['skills'] });

describe('voiesDuTestAuChoix (LDB 12 l.195)', () => {
  it('une voie sans Difficulté prend celle du Test, une voie qui en déclare une garde la sienne', () => {
    expect(voiesDuTestAuChoix({
      skill: { id: 'metier', spec: 'cartographe' }, difficulty: 'complexe',
      ou: [{ skill: { id: 'art', spec: 'dessin' } }, { characteristic: 'dexterite', difficulty: 'facile' }],
    })).toEqual([
      { test: { skill: { id: 'metier', spec: 'cartographe' } }, difficulty: 'complexe' },
      { test: { skill: { id: 'art', spec: 'dessin' } }, difficulty: 'complexe' },
      { test: { characteristic: 'dexterite' }, difficulty: 'facile' },
    ]);
  });
});

describe('le poste d’une Activité et la porte du groupe retiennent la même voie (LDB 12 l.195)', () => {
  it.each([
    ['etablir-cartes', heros(), { skill: { id: 'art', spec: 'dessin' } }],
    ['etablir-cartes', heros([{ id: 'metier', spec: 'cartographe', advances: 10 }]), { skill: { id: 'metier', spec: 'cartographe' } }],
    // Cartographe Intermédiaire contre Dessin Complexe : la Difficulté de la voie compte
    ['cartographier-sous-terre', heros([{ id: 'metier', spec: 'cartographe', advances: 5 }, { id: 'art', spec: 'dessin', advances: 5 }]), { skill: { id: 'metier', spec: 'cartographe' } }],
    ['cartographier-sous-terre', heros([{ id: 'metier', spec: 'cartographe', advances: 5 }, { id: 'art', spec: 'dessin', advances: 30 }]), { skill: { id: 'art', spec: 'dessin' } }],
    // Cuisinier Accessible contre Survie Intermédiaire
    ['cuisiner', heros(), { skill: { id: 'survie-en-exterieur' } }],
    ['cuisiner', heros([{ id: 'metier', spec: 'cuisinier', advances: 5 }]), { skill: { id: 'metier', spec: 'cuisinier' } }],
  ])('%s', (id, h, attendue) => {
    const def = activite(id), cat = catalogueDuProcessus();
    const [poste] = travelActivitySpecs(h, def, {}, cat);
    const groupe = garanti(candidatsDuTest(groupeDUnSeul(h), voiesDeclarees(def), { difficulty: testDeclare(def)!.difficulty }, cat), id, 'candidats du Test');
    expect('test' in poste && poste.test).toEqual(attendue);
    expect(groupe.voie ?? cleDuTeste(garanti(groupe.propose.teste, id, 'sujet'))).toBe(cleDuTeste(attendue));
  });
});
