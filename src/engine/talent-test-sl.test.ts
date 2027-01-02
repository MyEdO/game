import { describe, it, expect } from 'vitest';
import { talents, skills } from '../data';
import type { Combatant } from './types';
import { talentTestSLBonus } from './drDuPorteur.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';

/**
 * Règle LDB 10 (« Tests » : +1 DR par acquisition d'un Talent lié, sur un Test RÉUSSI) appliquée
 * UNIVERSELLEMENT via le matcher STRUCTURÉ `talent.test.matches` (id-based ; jamais un match par libellé).
 * `talentTestSLBonus` est la SOURCE UNIQUE du bonus (Tests de compétence ET incantation). Les contextes
 * `when` (Condition, couche state) sont injectés par `whenHolds` → le moteur reste pur.
 */
const c = (talents: { talentId: string; times: number; spec?: string }[]): Combatant =>
  (combattantDeTest({ id: 't', label: 'T', camp: 'groupe', characteristics: {}, skills: [], talents, traits: [], conditions: [] }));

describe('talentTestSLBonus — règle LDB 10 universelle (matcher structuré test.matches)', () => {
  it('compétence pure : Grimpeur ×2 → +2 DR sur un Test d’Escalade, 0 ailleurs', () => {
    expect(talentTestSLBonus(c([{ talentId: 'grimpeur', times: 2 }]), { skill: { id: 'escalade' } })).toBe(2);
    expect(talentTestSLBonus(c([{ talentId: 'grimpeur', times: 2 }]), { skill: { id: 'natation' } })).toBe(0);
  });

  it('spec FIXE : Diction instinctive ne booste que Langue (Magick), pas (Bretonnien)', () => {
    const d = c([{ talentId: 'diction-instinctive', times: 1 }]);
    expect(talentTestSLBonus(d, { skill: { id: 'langue', spec: 'magick' } })).toBe(1);
    expect(talentTestSLBonus(d, { skill: { id: 'langue', spec: 'bretonnien' } })).toBe(0);
  });

  it('specFromInstance : Maître artisan (Serrurier) booste Métier (Serrurier), pas (Forgeron)', () => {
    const m = c([{ talentId: 'maitre-artisan', times: 1, spec: 'serrurier' }]);
    expect(talentTestSLBonus(m, { skill: { id: 'metier', spec: 'serrurier' } })).toBe(1);
    expect(talentTestSLBonus(m, { skill: { id: 'metier', spec: 'forgeron' } })).toBe(0);
    expect(talentTestSLBonus(m, { skill: { id: 'metier' } })).toBe(0); // une spec d’instance est EXIGÉE
  });

  it('exceptSpec : Linguistique booste les langues de communication, PAS Langue (Magick)', () => {
    const l = c([{ talentId: 'linguistique', times: 3 }]);
    expect(talentTestSLBonus(l, { skill: { id: 'langue', spec: 'bretonnien' } })).toBe(3);
    expect(talentTestSLBonus(l, { skill: { id: 'langue', spec: 'magick' } })).toBe(0); // desc : « ne fonctionne pas avec Langue (Magick) »
  });

  it('hors de son contexte, Haine ne compte pas', () => {
    expect(talentTestSLBonus(c([{ talentId: 'haine', times: 3 }]), { characteristic: 'force-mentale' })).toBe(0);
  });

  it('when : Vigilance ne booste Perception que si le contexte (whenHolds) est vrai', () => {
    const v = c([{ talentId: 'vigilance', times: 1 }]);
    expect(talentTestSLBonus(v, { skill: { id: 'perception' } }, () => true)).toBe(1);
    expect(talentTestSLBonus(v, { skill: { id: 'perception' } }, () => false)).toBe(0);
    expect(talentTestSLBonus(v, { skill: { id: 'perception' } })).toBe(0); // défaut conservateur : when non vérifié → pas appliqué
  });
});

describe('Intégrité des talent.test.matches (garde de curation)', () => {
  const skillIds = new Set<string>(skills.map((s) => s.id));
  const CHARS = new Set(['capacite-de-combat', 'capacite-de-tir', 'force', 'endurance', 'initiative', 'agilite', 'dexterite', 'intelligence', 'force-mentale', 'sociabilite']);
  /** Ce qu'une ligne lève sur tout Test de sa circonstance. MSRC 11 l.9 ; MDG 5 l.9 */
  const LEVE = new Set<unknown>(['sansMalus', 'sansMalusDuTemps']);
  it('chaque match vise sa Compétence ou sa Caractéristique, sinon sa menace, et l’id/la Caractéristique résout', () => {
    const bad: string[] = [];
    for (const t of talents) {
      for (const m of t.test?.matches ?? []) {
        if (m.skill != null && m.characteristic != null) bad.push(`${t.id}: match à la fois sur une Compétence et une Caractéristique`);
        if ([m.skill, m.characteristic, m.menace, m.menaceDeLInstance, LEVE.has(m.donne) ? m.donne : undefined].every((v) => v == null)) bad.push(`${t.id}: match sans Test visé`);
        if (m.skill != null && !skillIds.has(m.skill.id)) bad.push(`${t.id}: skill '${m.skill.id}' inconnu`);
        if (m.characteristic != null && !CHARS.has(m.characteristic)) bad.push(`${t.id}: characteristic '${m.characteristic}' inconnu`);
      }
    }
    expect(bad).toEqual([]);
  });
});
