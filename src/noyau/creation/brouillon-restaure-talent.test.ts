import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { brouillonAuxJets } from './remplir.testkit';
import { newDraft, type CreatorDraft } from './tiragesDuBrouillon';
import { validateStep, stepIds, refusDuSousEcran, buildHero } from './choixDuBrouillon';

/** Brouillon complet d'un Prêtre (Niveau 1 : « Béni (Au choix) »), valide à toutes les étapes. */
function pretreComplet(): CreatorDraft {
  return brouillonAuxJets({ ...newDraft(4242, cat), speciesId: 'humains-reiklander', careerId: 'pretre' }, 'presentation', cat);
}
/** Première étape que l'assistant refuse de franchir — `Suivant`/`Engager` suivent `validateStep`. */
const premierRefus = (d: CreatorDraft) => stepIds(d, cat).map((s) => ({ s, err: validateStep(d, s, cat) })).find((x) => x.err);
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
describe('brouillon restauré : Talent de carrière joker sans spécialisation', () => {
  it('témoin : le brouillon complet du Prêtre franchit toutes les étapes et construit un héros', () => {
    const d = pretreComplet();
    expect(d.careerId).toBe('pretre');
    expect(premierRefus(d)).toBeUndefined();
    expect(() => buildHero(d, idsDeTest, undefined, cat)).not.toThrow();
  });

  it('« Béni » nu : refusé à l’étape des Talents, avant toute construction, refus rendu', () => {
    const d: CreatorDraft = { ...pretreComplet(), careerTalent: { id: 'beni' } };
    expect(premierRefus(d)).toEqual({ s: 'skills', err: { motif: 'talentCarriereSansSpec', talent: { id: 'beni' } } });
    expect(refusDuSousEcran(d, 'talents', cat)).toEqual({ motif: 'talentCarriereSansSpec', talent: { id: 'beni' } });
  });

  it('Talent absent du Niveau 1 : refusé de même', () => {
    const d: CreatorDraft = { ...pretreComplet(), careerTalent: { id: 'tres-fort' } };
    expect(premierRefus(d)).toEqual({ s: 'skills', err: { motif: 'talentCarriereAbsent', talent: { id: 'tres-fort' } } });
  });
});
