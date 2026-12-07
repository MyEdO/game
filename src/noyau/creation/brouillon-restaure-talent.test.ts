import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { brouillonAuxJets } from './remplir.testkit';
import { newDraft, validateStep, stepIds, talentsDone, skillsSubMessage, buildHero, type CreatorDraft } from './brouillon';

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

  it('« Béni » nu : refusé à l’étape des Talents, avant toute construction, message affiché', () => {
    const d: CreatorDraft = { ...pretreComplet(), careerTalent: { id: 'beni' } };
    expect(premierRefus(d)).toEqual({ s: 'skills', err: 'Choisissez la spécialisation de votre Talent de carrière « Béni ».' });
    expect(talentsDone(d, cat)).toBe(false);
    expect(skillsSubMessage(d, 'talents', cat)).toBe('Choisissez la spécialisation de votre Talent de carrière « Béni ».');
    expect(validateStep(d, 'skills', cat)).not.toMatch(/LDB|l\.\d/);
  });

  it('Talent absent du Niveau 1 : refusé de même', () => {
    const d: CreatorDraft = { ...pretreComplet(), careerTalent: { id: 'tres-fort' } };
    expect(premierRefus(d)?.s).toBe('skills');
    expect(talentsDone(d, cat)).toBe(false);
  });
});
