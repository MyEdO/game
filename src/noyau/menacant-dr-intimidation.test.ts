/**
 * Menaçant — LDB 10 l.787. Le +DR par niveau passe par la règle UNIVERSELLE `talentTestSLBonus`
 * (`TalentData.test.matches`, `src/engine/magic.ts`), consommée par le Test de compétence
 * générique (`drDeReussiteDuTest`, `rollFlowSpecs.ts`), l'incantation (`castTestTalentDR`) et le
 * moral d'équipage (`crewTalentDR`, `crewMorale.ts`).
 *
 * Ces sites SOMMENT `talentTestSLBonus` ET `skillDRBonus` : une seconde source pour le MÊME talent
 * (un `passive: skillDRBonus` posé sur `menacant`) le compterait DEUX fois. Le contrat ci-dessous
 * verrouille les deux versants : le bonus RÉEL par le canal canonique, et l'absence de doublon.
 */
import { describe, it, expect } from 'vitest';
import { talentTestSLBonus } from '../engine/talentsPossedes';
import { skillDRBonus } from '../engine/ops';
import { talentsFromBook } from './monde/spawn';
import { findCreatureById } from '../data/index';
import type { Combatant } from '../engine/types';

const caledair = findCreatureById('caledair-la-faux-de-feu');

/** Combattant minimal porteur des Talents AUTHORÉS de la créature (chemin réel `talentsFromBook`). */
const withTalents = (talents: ReturnType<typeof talentsFromBook>): Combatant =>
  ({ id: 't', label: 'test', skills: [], talents, traits: [] } as unknown as Combatant);

describe('Menaçant : +Niveaux de DR aux Tests d’Intimidation (LDB 10 l.787)', () => {
  it('donnée RÉELLE — Caledair porte Menaçant ×3 et gagne +3 DR d’Intimidation', () => {
    expect(caledair).toBeTruthy();
    const talents = talentsFromBook(caledair!.talents);
    expect(talents.find((t) => t.talentId === 'menacant')?.times).toBe(3);
    const c = withTalents(talents);
    expect(talentTestSLBonus(c, { skill: { id: 'intimidation' } })).toBe(3);
    expect(talentTestSLBonus(c, { skill: { id: 'charme' } })).toBe(0);
  });

  it('une SEULE source — `skillDRBonus` ne recompte pas le talent (les sites somment les deux)', () => {
    const c = withTalents(talentsFromBook(caledair!.talents));
    expect(skillDRBonus(c, { id: 'intimidation' })).toBe(0);
  });
});
