import { describe, it, expect } from 'vitest';
import { isFrenzyCapable, targetedTrigger, sourceCombattant } from '../psychology';
import { parsePsychTraits } from '../psych/registry';
import { castBlockedBy, hasTalent } from '../magic';
import { careerTalentAdditions, talentsOctroyes, effectiveTalents } from '../talentEffects';
import { groupesDe, hiddenGroupsOf } from '../groups';
import type { Combatant } from '../types';
import { ciblePsy } from '../psych/ciblage';

/** Câblage du Trait « Marque de Khorne » (MDG 34 l.56-58, #516) — chaque canal RAW prouvé isolément.
 *  `psychTraits` est ici dérivé EXPLICITEMENT (`parsePsychTraits`, la même dérivation que `spawn.ts` au
 *  spawn d'une créature) — `effectivePsychTraits` ne fait que LIRE le champ déjà posé. */

const bearer = (): Combatant => {
  const traits = [{ id: 'marque-de-khorne' }];
  return {
    conditions: [], skills: [], id: 'bearer', name: 'Porteur', camp: 'ennemis',
    traits, talents: [],
    ...parsePsychTraits(traits),
  } as unknown as Combatant;
};

describe('Marque de Khorne — câblage (#516)', () => {
  it('Frénésie : le porteur peut entrer en Frénésie (capabilities.frenzyCapable, même canal que le Trait « Frénésie »)', () => {
    expect(isFrenzyCapable(bearer())).toBe(true);
  });

  it('Savoir-vivre (Suivants de Khorne) : octroyé structurellement par le passif du Trait', () => {
    expect(talentsOctroyes(bearer())).toEqual([{ id: 'savoir-vivre', spec: 'suivants-de-khorne' }]);
  });

  it('Savoir-vivre : POSSESSION effective et REQUÊTABLE (#516, réfutation 1) — sur la fiche (`effectiveTalents`) et par `hasTalent`', () => {
    const talents = effectiveTalents(bearer());
    expect(talents).toContainEqual({ talentId: 'savoir-vivre', spec: 'suivants-de-khorne', times: 1 });
    expect(hasTalent(bearer(), 'savoir-vivre')).toBe(true);
  });

  it('Savoir-vivre : pas de double-comptage si le porteur possède AUSSI le talent en PROPRE (#516)', () => {
    const withOwn = { ...bearer(), talents: [{ talentId: 'savoir-vivre', spec: 'suivants-de-khorne', times: 2 }] } as Combatant;
    const talents = effectiveTalents(withOwn);
    expect(talents.filter((t) => t.talentId === 'savoir-vivre')).toHaveLength(1);
    expect(talents.find((t) => t.talentId === 'savoir-vivre')!.times).toBe(2); // l'entrée STRUCTURELLE (times réel) prime
  });

  it('Animosité (Slaanesh) : Cible FIXE dérivée du Trait (capabilities.psychCible), pas d’instance à authorer', () => {
    expect(bearer().psychTraits).toEqual([{ type: 'animosite', cible: ciblePsy.groupe('slaanesh') }]);
  });

  it('Animosité (Slaanesh) : se déclenche au contact d’un suivant de Slaanesh visible (targetedTrigger)', () => {
    const slaaneshFollower = { conditions: [], skills: [], id: 'foe', name: 'Suivant', camp: 'groupe', groups: ['slaanesh'] } as unknown as Combatant;
    const trig = targetedTrigger(bearer(), [sourceCombattant(slaaneshFollower)]);
    expect(trig).toEqual({ type: 'animosite', cible: ciblePsy.groupe('slaanesh'), sourceId: 'foe', indice: undefined });
  });

  it('Interdits Langue (Magick)/Focalisation : bloqués en PERMANENCE (jamais purgés)', () => {
    expect(castBlockedBy(bearer(), 'langue')).toBe('Marque de Khorne');
    expect(castBlockedBy(bearer(), 'focalisation')).toBe('Marque de Khorne');
    expect(castBlockedBy(bearer(), 'priere')).toBeNull(); // scope RAW : Langue/Focalisation seules
  });

  // Exemption dissipation (MDG 34 l.56) : STRUCTURELLE — `dissiperLeSort` ne
  // consulte jamais `castBlockedBy` (`src/engine/magic.ts`) ; rien à poser en donnée, rien à tester ici.

  it('Groupe « khorne » : `capabilities.grantGroups` expose le porteur au ciblage (#516, réfutation 2a)', () => {
    expect(groupesDe({ traits: [{ id: 'marque-de-khorne' }] })).toContain('khorne');
  });

  it('Réciproque (MDG 34 l.56) : un suivant de Slaanesh éprouve Animosité envers le porteur VISIBLE (#516, réfutation 2b/2c)', () => {
    // Statbloc Slaanesh (Démonette, ouvertement suivante) portant l'Animosité réciproque en donnée.
    const slaaneshFollower = {
      conditions: [], skills: [], id: 'slaanesh-1', name: 'Démonette', camp: 'ennemis', groups: [],
      psychTraits: [{ type: 'animosite' as const, cible: ciblePsy.groupe('khorne') }],
    } as unknown as Combatant;
    const marked = { conditions: [], skills: [], id: 'khorne-1', name: 'Porteur', camp: 'groupe', groups: [], traits: [{ id: 'marque-de-khorne' }] } as unknown as Combatant;
    const trig = targetedTrigger(slaaneshFollower, [sourceCombattant(marked)]);
    expect(trig).toEqual({ type: 'animosite', cible: ciblePsy.groupe('khorne'), sourceId: 'khorne-1', indice: undefined });
  });

  it('Réciproque : COUPÉE si la Marque est dissimulée (`hidden`, arbitrage maison MDG 34 l.56)', () => {
    const slaaneshFollower = {
      conditions: [], skills: [], id: 'slaanesh-1', name: 'Démonette', camp: 'ennemis', groups: [],
      psychTraits: [{ type: 'animosite' as const, cible: ciblePsy.groupe('khorne') }],
    } as unknown as Combatant;
    const hiddenTraits = [{ id: 'marque-de-khorne', hidden: true }];
    const marked = { conditions: [], skills: [], id: 'khorne-1', name: 'Porteur', camp: 'groupe', groups: [], traits: hiddenTraits } as unknown as Combatant;
    expect(hiddenGroupsOf(marked)).toEqual(['khorne']);
    expect(targetedTrigger(slaaneshFollower, [sourceCombattant(marked)])).toBeNull();
  });

  it('Les 10 Talents achetables hors-Carrière au tarif normal (grantCareerTalent, étendu aux Traits)', () => {
    expect(careerTalentAdditions(bearer())).toEqual([
      { id: 'assaut-feroce', spec: undefined },
      { id: 'charge-berserk', spec: undefined },
      { id: 'combat-instinctif', spec: undefined },
      { id: 'coup-puissant', spec: undefined },
      { id: 'determine', spec: undefined },
      { id: 'endurci', spec: undefined },
      { id: 'guerrier-ne', spec: undefined },
      { id: 'resistance', spec: 'magie' },
      { id: 'resistance-a-la-magie', spec: undefined },
      { id: 'vigilance', spec: undefined },
    ]);
  });
});
