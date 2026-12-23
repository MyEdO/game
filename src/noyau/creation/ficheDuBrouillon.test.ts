/**
 * La fiche de héros d'un brouillon de création (MyEdO/game#5744) : `heroDeFiche` de la fiche rend le héros que le
 * brouillon assemble, au Niveau 1, au Niveau 2 de sa carrière, puis au Niveau 2 d'une carrière suivante.
 */
import { describe, expect, it } from 'vitest';
import {
  buildHero, careersForSpecies, especesOffertes, fabriqueLocale, ficheDeHerosDuBrouillon, newDraft, porterAuNiveau,
  withCareer, withSpecies, type Combatant, type CreatorDraft,
} from '../index';
import { brouillonAuxJets } from './remplir.testkit';
import { buildAdvancementView } from '../monde/advancement';
import { HORS_COMBAT } from '../monde/planDuNiveau';
import { heroDeFiche, refusDeLaFiche } from '../../engine/heroDeFiche';
import { refKey } from '../../engine/careerSlots';
import { carrieresAtteintes } from '../../engine/advancement';
import { partDeLaFiche } from '../../data/schemas/grammaire/ficheDeHeros';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';
import { sourceDeLaGraine } from '../rollSeam';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const vierge = newDraft(4242, cat);
const espece = especesOffertes(vierge, cat)[0];
const [premiere, suivante] = careersForSpecies(espece, false, cat).map((c) => c.id);

/** Le brouillon complet de l'espèce offerte en tête, à la première carrière qu'elle ouvre. */
const brouillon: CreatorDraft = brouillonAuxJets(withCareer(withSpecies(vierge, espece.id), premiere), 'presentation', cat);

/** Ce que la fiche doit rendre d'un héros : Caractéristiques, Compétences, Talents, sorts et carrière. */
const mecanique = (c: Combatant) => ({
  characteristics: c.characteristics,
  skills: c.skills.map((s) => [refKey(s.id, s.spec), s.advances]).sort(),
  talents: c.talents.map((t) => [refKey(t.talentId, t.spec), t.times]).sort(),
  spells: [...(c.spells ?? [])].sort(),
  career: [c.career, c.careerLevel, carrieresAtteintes(c)],
});

const heroDeLaFicheDuBrouillon = (carrieres?: Record<string, number>): Combatant => {
  const fiche = ficheDeHerosDuBrouillon(brouillon, carrieres, cat);
  expect(refusDeLaFiche(partDeLaFiche(fiche), cat)).toBeUndefined();
  return heroDeFiche({ ...partDeLaFiche(fiche), id: 'fiche', label: 'Fiche' }, fabriqueLocale('fiche'), cat);
};

describe('fiche de héros d’un brouillon de création', () => {
  it('au Niveau 1, la fiche rend le héros que le brouillon assemble', () => {
    expect(mecanique(heroDeLaFicheDuBrouillon())).toEqual(mecanique(buildHero(brouillon, fabriqueLocale('b'), undefined, cat)));
  });

  it('au Niveau 2, la fiche rend le héros que le brouillon assemble porté à ce Niveau (`porterAuNiveau`)', () => {
    const porte = porterAuNiveau(buildHero(brouillon, fabriqueLocale('b'), undefined, cat), 2, fabriqueLocale('p'), sourceDeLaGraine, cat);
    expect(porte.careerLevel).toBe(2);
    expect(mecanique(heroDeLaFicheDuBrouillon({ [premiere]: 2 }))).toEqual(mecanique(porte));
  });

  it('au Niveau 2 d’une carrière suivante, la fiche porte le parcours et le Niveau 1 de la suivante validé, et garde ce que le Niveau 2 de la première a acquis', () => {
    const h = heroDeLaFicheDuBrouillon({ [premiere]: 2, [suivante]: 2 });
    expect(mecanique(h).career).toEqual([suivante, 2, { [premiere]: 2, [suivante]: 2 }]);
    expect(buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, { ...h, careerLevel: 1 }).completed).toBe(true);
    const niveau2 = mecanique(porterAuNiveau(buildHero(brouillon, fabriqueLocale('b'), undefined, cat), 2, fabriqueLocale('p'), sourceDeLaGraine, cat));
    expect(mecanique(h).talents).toEqual(expect.arrayContaining(niveau2.talents));
  });

  it('un parcours qui ne commence pas par la carrière du brouillon lève', () => {
    expect(() => ficheDeHerosDuBrouillon(brouillon, { [suivante]: 1 }, cat)).toThrow(/parcours/);
  });
});
