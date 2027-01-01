/**
 * La fiche de héros d'un brouillon de création (MyEdO/game#5744) : `heroDeFiche` de la fiche rend le héros que le
 * brouillon assemble, au Niveau 1, au Niveau 2 de sa carrière, puis au Niveau 2 d'une carrière suivante.
 */
import { careersForSpecies } from '../../data/schemas/catalogue/carrieresAleatoires';
import { describe, expect, it } from 'vitest';
import {
  brouillonALaDivinite,
  buildHero,
  divinitesDeLaCarriere,
  diviniteDuTalentDeCarriere,
  especesOffertes,
  fabriqueLocale,
  ficheDeHerosDuBrouillon,
  newDraft,
  porterAuNiveau,
  selectionDeLaDivinite,
  withCareer,
  withSpecies,
  type Combatant,
  type CreatorDraft,
} from '../index';
import { careerTalentOptions, withCareerTalent } from './brouillon';
import { brouillonAuxJets } from './remplir.testkit';
import { buildAdvancementView } from '../monde/advancement';
import { HORS_COMBAT } from '../monde/planDuNiveau';
import { heroDeFiche, refusDeLaFiche } from '../../engine/heroDeFiche';
import { refKey } from '../../engine/careerSlots';
import { carrieresAtteintes } from '../../engine/advancement';
import { partDeLaFiche } from '../../data/schemas/grammaire/ficheDeHeros';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { catalogueDuBanc, catalogueDuJeu5e } from '../banc.testkit';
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

describe.each([['4e', catalogueDuBanc()], ['5e', catalogueDuJeu5e()]] as const)('la divinité d’une fiche en %s, un aspect rattaché à son dieu (`aspectDe`, DSLF 016 l.31, l.37 ; MyEdO/game#7519)', (_edition, c) => {
  const neuf = newDraft(4242, c);
  const auxDieux = especesOffertes(neuf, c).flatMap((sp) => careersForSpecies(sp, false, c).map((k) => ({ espece: sp.id, carriere: k.id })))
    .filter(({ espece, carriere }, i, l) => divinitesDeLaCarriere(carriere, espece, c).length > 0 && l.findIndex((x) => x.carriere === carriere) === i);
  const dieuDe = (id: string) => entreeDe('gods', id, c)?.aspectDe?.id ?? id;

  it('prémisse : des carrières offrent des dieux et des aspects', () => {
    const offertes = auxDieux.flatMap(({ espece, carriere }) => divinitesDeLaCarriere(carriere, espece, c));
    expect(offertes.some((id) => dieuDe(id) !== id)).toBe(true);
    expect(offertes.some((id) => dieuDe(id) === id)).toBe(true);
  });

  it.each(auxDieux.map((x) => [x.carriere, x] as const))('%s : chaque divinité offerte, au Talent de carrière ou à part, donne Béni à son dieu et Invocation à elle-même, à la fiche et parmi l’offre entière', (_c, { espece, carriere }) => {
    const parDefaut = brouillonAuxJets(withCareer(withSpecies(neuf, espece), carriere), 'presentation', c);
    const autre = careerTalentOptions(parDefaut, c).find((o) => !o.choices && o.selected && !o.maxed)!.selected;
    const beni = careerTalentOptions(parDefaut, c).find((o) => o.choices && o.ref.id === 'beni')!.choices![0];
    const ecarts: string[] = [];
    const offertes = divinitesDeLaCarriere(carriere, espece, c);
    for (const dieu of offertes) {
      const retenues = (id: string) => offertes.filter((spec) => selectionDeLaDivinite(dieu, c)({ genre: 'talent', ref: { id, spec } }));
      expect([retenues('beni'), retenues('invocation')], dieu).toEqual([[dieuDe(dieu)], [dieu]]);
    }
    for (const dieu of offertes) for (const [forme, talent] of [['Béni', beni], ['autre', autre]] as const) {
      const { brouillon: d, divinite } = brouillonALaDivinite(withCareerTalent(parDefaut, talent), dieu, c);
      const attendue = forme === 'autre' || dieuDe(dieu) !== dieu ? dieu : undefined;
      if (divinite !== attendue) ecarts.push(`${dieu}, ${forme} : à part ${divinite}`);
      if (forme === 'Béni' && diviniteDuTalentDeCarriere(d, c) !== dieuDe(dieu)) ecarts.push(`${dieu} : Talent de carrière ${diviniteDuTalentDeCarriere(d, c)}`);
      for (const niveau of [1, 2, 3]) {
        const { talents } = ficheDeHerosDuBrouillon(d, { [carriere]: niveau }, c, divinite === undefined ? undefined : selectionDeLaDivinite(divinite, c));
        const specs = (id: string) => talents.flatMap((t) => (t.id === id ? [t.spec] : [])).join();
        const [b, i] = [specs('beni'), specs('invocation')];
        if (b !== dieuDe(dieu) && (b || forme === 'Béni')) ecarts.push(`${dieu}, ${forme}, Niveau ${niveau} : Béni ${b}`);
        if (i && i !== dieu) ecarts.push(`${dieu}, ${forme}, Niveau ${niveau} : Invocation ${i}`);
      }
    }
    expect(ecarts).toEqual([]);
  });
});
