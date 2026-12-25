/**
 * La substitution sociale en combat d'une Compétence (`combatSubstitute`) se lit sur son entrée effective : la
 * variante du cœur 5e la retire, le cœur 4e la garde. LDB 09 l.287 ; CRB 020 l.143-145 ; #1816
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { combatSubstitute } from './skillCombatApps';
import { combattantDeTest } from './combattantDeTest.testkit';
import type { Coeur } from './modeleDeProgression';

const MENACE = {
  id: 'menace-de-test', type: 'skills', label: 'Menace de test', characteristic: 'force', acces: 'base', specs: [], desc: 'fixture',
  source: sourceDuCoeur('4e'), combatSubstitute: { role: 'lesDeux', gate: 'peur' },
  variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), combatSubstitute: null }],
};

const substitution = (coeur: Coeur) => {
  const cat = catalogueAvec({ 'skills.json': [MENACE] } as never, { regles: {}, coeur });
  const moi = combattantDeTest({ id: 'moi', skills: [{ id: MENACE.id, advances: 20 }] } as never);
  const lui = combattantDeTest({ id: 'lui', psychState: [{ type: 'peur', indice: 1, sourceId: 'moi', calmeDR: 0 }] } as never);
  return combatSubstitute(moi, lui, 'attaque', cat).filter((s) => s.skillId === MENACE.id);
};

describe('Substitution sociale en combat par cœur (LDB 09 l.287 ; CRB 020 l.143-145)', () => {
  it('4e : la Compétence remplace le Corps à corps contre qui a peur du porteur', () => {
    expect(substitution('4e')).toEqual([{ skillId: MENACE.id, gate: 'peur' }]);
  });
  it('5e : la variante la retire', () => {
    expect(substitution('5e')).toEqual([]);
  });
});

describe('Substitution sociale par une Compétence employée à sa place face au porteur du Sort (LDB 09 l.287 ; HEPG 37 l.101)', () => {
  const [apprise, tenue] = ['menace-apprise', 'charme-tenu'].map((id) => ({ ...MENACE, id, label: id, acces: 'avancee' }));
  const cat = catalogueAvec({ 'skills.json': [apprise, { ...tenue, combatSubstitute: undefined }] } as never, { regles: {}, coeur: '4e' });
  it.each([['son auteur', 'moi', [{ skillId: apprise.id, gate: 'peur' }]], ['un autre', 'tiers', []]])('le Sort de %s l’ouvre à lui seul', (_nom, casterId, attendu) => {
    const moi = combattantDeTest({ id: 'moi', skills: [{ id: tenue.id, advances: 20 }] } as never);
    const passive = [{ op: 'competenceALaPlace', skill: { id: tenue.id }, contreLePorteur: true, tests: [{ skill: { id: apprise.id } }] }];
    const lui = combattantDeTest({
      id: 'lui', psychState: [{ type: 'peur', indice: 1, sourceId: 'moi', calmeDR: 0 }],
      activeEffects: [{ id: 'e', effectId: 'e', label: 'Sort', duration: { scale: 'rounds', left: 3 }, spell: { spellId: 's', casterId }, passive }],
    } as never);
    expect(combatSubstitute(moi, lui, 'attaque', cat).filter((s) => s.skillId === apprise.id)).toEqual(attendu);
  });
});
