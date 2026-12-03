/**
 * La fiche de héros d'un brouillon de création (MyEdO/game#5744) : `heroDeLaFiche` de la fiche rend le héros que le
 * brouillon assemble, au Niveau 1, au Niveau 2 de sa carrière, puis au Niveau 2 d'une carrière suivante.
 */
import { describe, expect, it } from 'vitest';
import {
  buildHero, careersForSpecies, especesOffertes, fabriqueLocale, ficheDeHerosDuBrouillon, fillDraftDefaults, newDraft, porterAuNiveau,
  withCareer, withSpecies, type Combatant, type CreatorDraft,
} from '../index';
import { buildAdvancementView } from '../monde/advancement';
import { HORS_COMBAT } from '../monde/planDuNiveau';
import { heroDeLaFiche } from '../../data/pregens';
import { refusDeLaFiche } from '../../engine/heroDeFiche';
import { refKey } from '../../engine/careerSlots';
import { partDeLaFiche } from '../../data/schemas/grammaire/ficheDeHeros';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';

const cat = catalogueDuProcessus();
const vierge = newDraft(4242);
const espece = especesOffertes(vierge)[0];
const [premiere, suivante] = careersForSpecies(espece, false, cat).map((c) => c.id);

/** Le brouillon complet de l'espèce offerte en tête, à la première carrière qu'elle ouvre. */
const brouillon: CreatorDraft = fillDraftDefaults(withCareer(withSpecies(vierge, espece.id), premiere), 'presentation');

/** Ce que la fiche doit rendre d'un héros : Caractéristiques, Compétences, Talents, sorts et carrière. */
const mecanique = (c: Combatant) => ({
  characteristics: c.characteristics,
  skills: c.skills.map((s) => [refKey(s.id, s.spec), s.advances]).sort(),
  talents: c.talents.map((t) => [refKey(t.talentId, t.spec), t.times]).sort(),
  spells: [...(c.spells ?? [])].sort(),
  career: [c.career, c.careerLevel, c.careerHistory ?? [c.career]],
});

const heroDeLaFicheDuBrouillon = (carrieres?: Record<string, number>): Combatant => {
  const fiche = ficheDeHerosDuBrouillon(brouillon, carrieres);
  expect(refusDeLaFiche(partDeLaFiche(fiche))).toBeUndefined();
  return heroDeLaFiche(fiche, { id: 'fiche', label: 'Fiche' }, fabriqueLocale('fiche'));
};

describe('fiche de héros d’un brouillon de création', () => {
  it('au Niveau 1, la fiche rend le héros que le brouillon assemble', () => {
    expect(mecanique(heroDeLaFicheDuBrouillon())).toEqual(mecanique(buildHero(brouillon, fabriqueLocale('b'))));
  });

  it('au Niveau 2, la fiche rend le héros que le brouillon assemble porté à ce Niveau (`porterAuNiveau`)', () => {
    const porte = porterAuNiveau(buildHero(brouillon, fabriqueLocale('b')), 2, fabriqueLocale('p'));
    expect(porte.careerLevel).toBe(2);
    expect(mecanique(heroDeLaFicheDuBrouillon({ [premiere]: 2 }))).toEqual(mecanique(porte));
  });

  it('au Niveau 2 d’une carrière suivante, la fiche porte le parcours et le Niveau 1 de la suivante validé, et garde ce que le Niveau 2 de la première a acquis', () => {
    const h = heroDeLaFicheDuBrouillon({ [premiere]: 2, [suivante]: 2 });
    expect(mecanique(h).career).toEqual([suivante, 2, [premiere, suivante]]);
    expect(buildAdvancementView(HORS_COMBAT, { ...h, careerLevel: 1 }).completed).toBe(true);
    const niveau2 = mecanique(porterAuNiveau(buildHero(brouillon, fabriqueLocale('b')), 2, fabriqueLocale('p')));
    expect(mecanique(h).talents).toEqual(expect.arrayContaining(niveau2.talents));
  });

  it('un parcours qui ne commence pas par la carrière du brouillon lève', () => {
    expect(() => ficheDeHerosDuBrouillon(brouillon, { [suivante]: 1 })).toThrow(/parcours/);
  });
});
