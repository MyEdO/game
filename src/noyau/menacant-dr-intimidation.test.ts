/**
 * Menaçant — LDB 10 l.783. Le +DR par niveau passe par la règle UNIVERSELLE `niveauxAuDR`
 * (`TalentData.test.matches`, `src/engine/magic.ts`), consommée par la porte des
 * jets (`drDuPorteur`, `apportsDeLaFiche.ts`) et l'incantation (`castTestTalentDR`).
 *
 * Ces sites SOMMENT `niveauxAuDR` ET `skillDRBonus` : une seconde source pour le MÊME talent
 * (un `passive: skillDRBonus` posé sur `menacant`) le compterait DEUX fois. Le contrat ci-dessous
 * verrouille les deux versants : le bonus RÉEL par le canal canonique, et l'absence de doublon.
 */
import { describe, it, expect } from 'vitest';
import { talentsFromBook } from './monde/variantesDuProfil';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import { skillDRBonus, talentTestSLBonus } from '../engine/drDuPorteur.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

const caledair = entreeDe('creatures', 'caledair-la-faux-de-feu', catalogueDuProcessus());

/** Combattant minimal porteur des Talents AUTHORÉS de la créature (chemin réel `talentsFromBook`). */
const withTalents = (talents: ReturnType<typeof talentsFromBook>): Combatant =>
  (combattantDeTest({ id: 't', label: 'test', skills: [], talents, traits: [] }));

describe('Menaçant : +Niveaux de DR aux Tests d’Intimidation (LDB 10 l.783)', () => {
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
