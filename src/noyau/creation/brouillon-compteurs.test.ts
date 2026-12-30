/**
 * Les valeurs et verdicts de l'assistant que lisent l'écran ET le geste (#3059) : compteurs d'allocation (LDB 06 l.25,
 * LDB 06 l.110, l.143, l.219), PX offerts (LDB 04 l.91, LDB 05 l.210-212, LDB 06 l.21-25), rang d'étape, sous-écran soldé, palier
 * d'espèce d'une Compétence désignée (LDB 06 l.168).
 */
import { describe, it, expect } from 'vitest';
import { newDraft, withSpecies, withCareer, avecLeJetDeCarriere, gainDuProchainJet, careerCharKeys } from './tiragesDuBrouillon';
import { caracteristiquesARelancer, gainDeLaMethode, speciesSkillTier, speciesSkillRefs, withSpeciesSkillTier, careerSkillEntries } from './brouillon';
import { repartition, bornesDuCompteur, withCompteur, valeurDuCompteur, etapeDeRang, stepIds, validateStep, refusDuSousEcran } from './choixDuBrouillon';
import { memeSpecialisation } from '../../data/schemas/grammaire/ref';
import { avecLesFaces, brouillonAuxJets } from './remplir.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const pret = () => withCareer(withSpecies(newDraft(7, cat), 'humains-reiklander'), 'soldat');

describe('compteurs d’allocation de l’assistant', () => {
  it('100 Points : bornes 4 et 18 par Caractéristique, total sur 100 ; hors bornes, le brouillon est inchangé', () => {
    const d = pret();
    expect(bornesDuCompteur(d, { genre: 'points', k: 'capacite-de-combat' }, cat)).toEqual({ min: 4, max: 18 });
    expect(repartition(d, 'points', cat)).toEqual({ total: 100, quota: 100 });
    expect(withCompteur(d, { genre: 'points', k: 'capacite-de-combat' }, 19, cat)).toBe(d);
    expect(withCompteur(d, { genre: 'points', k: 'capacite-de-combat' }, 3, cat)).toBe(d);
    expect(valeurDuCompteur(withCompteur(d, { genre: 'points', k: 'capacite-de-combat' }, 18, cat), { genre: 'points', k: 'capacite-de-combat' })).toBe(18);
  });

  it('5 Augmentations de carrière : le plafond d’une Caractéristique suit ce qui reste à répartir', () => {
    const [k1, k2] = careerCharKeys(pret(), cat);
    let d = withCompteur(pret(), { genre: 'augmentation', k: k1 }, 3, cat);
    expect(repartition(d, 'augmentation', cat)).toEqual({ total: 3, quota: 5 });
    expect(bornesDuCompteur(d, { genre: 'augmentation', k: k2 }, cat)).toEqual({ min: 0, max: 2 });
    expect(withCompteur(d, { genre: 'augmentation', k: k2 }, 3, cat)).toBe(d);
    d = withCompteur(d, { genre: 'augmentation', k: k2 }, 2, cat);
    expect(repartition(d, 'augmentation', cat)).toEqual({ total: 5, quota: 5 });
    expect(bornesDuCompteur(d, { genre: 'augmentation', k: k1 }, cat)).toEqual({ min: 0, max: 3 });
  });

  it('Destin et Résilience : les Points supplémentaires de l’espèce (Humain : 3) se partagent', () => {
    const d = withCompteur(pret(), { genre: 'destin', k: 'fate' }, 2, cat);
    expect(repartition(d, 'destin', cat)).toEqual({ total: 2, quota: 3 });
    expect(bornesDuCompteur(d, { genre: 'destin', k: 'resilience' }, cat)).toEqual({ min: 0, max: 1 });
    expect(withCompteur(d, { genre: 'destin', k: 'resilience' }, 2, cat)).toBe(d);
  });

  it('40 Augmentations de Compétences de carrière, 10 au plus par Compétence', () => {
    const d = pret();
    const [c] = careerSkillEntries(d, cat);
    expect(repartition(d, 'competence', cat)).toEqual({ total: 0, quota: 40 });
    expect(bornesDuCompteur(d, { genre: 'competence', cle: c.cle }, cat)).toEqual({ min: 0, max: 10 });
    expect(withCompteur(d, { genre: 'competence', cle: c.cle }, 11, cat)).toBe(d);
  });

  it('la validation de l’étape Caractéristiques lit les mêmes répartitions', () => {
    const d = avecLesFaces(pret());
    expect(validateStep(d, 'chars', cat)).toEqual({ motif: 'augmentationsDeCaracteristiques', n: 5, actuel: 0 });
  });
});

describe('PX offerts par les gestes de l’assistant', () => {
  it('carrière : 50 au 1ᵉʳ jet, 25 aux deux de plus, puis 0 à la relance libre', () => {
    let d = withSpecies(newDraft(7, cat), 'humains-reiklander');
    expect(gainDuProchainJet(d)).toEqual({ px: 50 });
    d = avecLeJetDeCarriere(d, 1, cat);
    expect(gainDuProchainJet(d)).toEqual({ px: 25 });
    d = avecLeJetDeCarriere(avecLeJetDeCarriere(d, 2, cat), 3, cat);
    expect(gainDuProchainJet(d)).toEqual({});
  });

  it('caractéristiques : 50 garder, 25 réassigner, 0 en répartition de points ou après relance', () => {
    const d = pret();
    expect(gainDeLaMethode(d, 'tire', cat)).toEqual({ px: 50 });
    expect(gainDeLaMethode(d, 'reassigne', cat)).toEqual({ px: 25 });
    expect(gainDeLaMethode(d, 'repartition', cat)).toEqual({});
    expect(gainDeLaMethode(caracteristiquesARelancer(d), 'tire', cat)).toEqual({});
  });
});

describe('état de l’assistant', () => {
  it('le rang d’étape au-delà de la dernière rend la dernière', () => {
    const d = newDraft(1, cat);
    expect(etapeDeRang(d, 0, cat)).toBe('species');
    expect(etapeDeRang(d, 99, cat)).toBe('presentation');
    expect(etapeDeRang(d, stepIds(d, cat).length - 1, cat)).toBe('presentation');
  });

  it('sous-écran de l’étape 5 soldé', () => {
    const d = { ...brouillonAuxJets(newDraft(4242, cat), 'skills', cat), skillAdvances: {} };
    expect(refusDuSousEcran(d, 'race', cat)).toBeNull();
    expect(refusDuSousEcran(d, 'career', cat)).toEqual({ motif: 'augmentationsDeCarriere', n: 40, actuel: 0 });
    expect(refusDuSousEcran(pret(), 'race', cat)).toEqual({ motif: 'competencesDEspece', plus5: 3, plus3: 3 });
  });

  it('palier d’espèce d’une Compétence de carrière désignée', () => {
    const d0 = pret();
    const ref = speciesSkillRefs(d0, cat).find((r) => r.choix == null && careerSkillEntries(d0, cat).some((c) => c.designee?.id === r.id && memeSpecialisation(c.designee.spec, r.spec)));
    if (!ref) throw new Error('le soldat humain partage une Compétence avec son espèce');
    const d = withSpeciesSkillTier(d0, ref, 5, cat);
    const designee = careerSkillEntries(d, cat).find((c) => c.designee?.id === ref.id)?.designee;
    if (!designee) throw new Error('désignée');
    expect(speciesSkillTier(d, designee, cat)).toBe(5);
  });
});
