/** La création et la fiche d'un brouillon dans une carrière à cinq niveaux et dans une carrière qui en prolonge une autre.
 *  LDB 05 l.208 ; LDB 07 l.124, l.144 ; #7492 */
import { describe, expect, it } from 'vitest';
import { buildHero, validateStep } from './choixDuBrouillon';
import { carrieresOffertes, especesQuiOffrent, newDraft, withCareer, withIgnoreRestrictions, withSpecies, type CreatorDraft } from './tiragesDuBrouillon';
import { ficheDeHerosDuBrouillon } from './ficheDuBrouillon';
import { brouillonAuxJets } from './remplir.testkit';
import { porterAuNiveau } from '../monde/planDuNiveau';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { lignesJouablesDeTest } from '../../data/carriereDeTest.testkit';
import { partDeLaFiche } from '../../data/schemas/grammaire/ficheDeHeros';
import { carrieresAtteintes, niveauAcheve } from '../../engine/advancement';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { heroDeFiche, refusDeLaFiche } from '../../engine/heroDeFiche';
import { sourceDeLaGraine } from '../rollSeam';

const { etude, suite, autre, livre } = lignesJouablesDeTest('humain');
const CAT = catalogueAvec(livre);
const vierge = withSpecies(newDraft(4242, CAT), 'humains-reiklander');
const brouillon: CreatorDraft = brouillonAuxJets(withCareer(vierge, etude), 'presentation', CAT);

/** Le héros de la fiche du brouillon au parcours `carrieres`. */
const heros = (carrieres: Record<string, number>) => {
  const fiche = partDeLaFiche(ficheDeHerosDuBrouillon(brouillon, carrieres, CAT));
  expect(refusDeLaFiche(fiche, CAT)).toBeUndefined();
  return heroDeFiche({ ...fiche, id: 'fiche', label: 'Fiche' }, fabriqueLocale('fiche'), CAT);
};

describe('la création', () => {
  it('offre la carrière à cinq niveaux, jamais celle qui en prolonge une autre, restrictions levées ou non', () => {
    for (const d of [vierge, withIgnoreRestrictions(vierge, true)]) {
      const ids = carrieresOffertes(d, CAT).map((c) => c.id);
      expect([etude, autre, suite].map((id) => ids.includes(id))).toEqual([true, true, false]);
    }
    expect(especesQuiOffrent(vierge, suite, CAT)).toEqual([]);
    expect(validateStep({ ...brouillon, careerId: suite }, 'career', CAT)).toEqual({ motif: 'carriereHorsEspece' });
  });

  it('mène la carrière au niveau 5, les quatre premiers achevés', () => {
    const h = porterAuNiveau(buildHero(brouillon, fabriqueLocale('b'), undefined, CAT), 5, fabriqueLocale('p'), sourceDeLaGraine, CAT);
    expect([h.careerLevel, ...[1, 2, 3, 4].map((n) => niveauAcheve(h, etude, n, CAT))]).toEqual([5, true, true, true, true]);
    expect(heros({ [etude]: 5 }).careerLevel).toBe(5);
  });
});

describe('la fiche d’un parcours dans une carrière qui en prolonge une autre', () => {
  it.each<[string, Record<string, number>]>([
    ['à son premier niveau', { [etude]: 2, [suite]: 3 }],
    ['à son dernier niveau', { [etude]: 2, [suite]: 5 }],
    ['après une troisième carrière', { [etude]: 2, [autre]: 1, [suite]: 3 }],
    ['depuis un rang plus haut', { [etude]: 4, [suite]: 3 }],
  ])('%s : le rang exigé est achevé avant d’y entrer', (_cas, parcours) => {
    const h = heros(parcours);
    expect([h.career, h.careerLevel, carrieresAtteintes(h)]).toEqual([suite, parcours[suite], parcours]);
    expect(niveauAcheve(h, etude, 2, CAT)).toBe(true);
  });

  it('se refuse sous le rang exigé', () => {
    expect(() => ficheDeHerosDuBrouillon(brouillon, { [etude]: 1, [suite]: 3 }, CAT)).toThrow(/carriereAProlonger/);
  });
});
