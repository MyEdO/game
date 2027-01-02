import { describe, it, expect } from 'vitest';
import { brouillonAuxJets } from './remplir.testkit';
import { carrieresOffertes, especesQuiOffrent, newDraft, withCareer, withCoastalSwap, withSpecies } from './tiragesDuBrouillon';
import {
  choixDeSortsDuBrouillon,
  withCareerTalent,
  withSortChoisi,
  caracteristiquesTirees,
  refusDuTalentDeCarriere,
  speciesTalentChoiceEntries,
  withSpeciesTalentChoice,
} from './brouillon';
import { validateStep, stepIds } from './choixDuBrouillon';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { rangee } from '../../data/schemas/defs/personnages/carrieres-aleatoires';
import { jugerSousCatalogue } from '../../data/schemas/catalogue/references';
import { verdictDEngagement } from './engagement';
import { catalogueDuBanc, ouvrirLeBanc } from '../banc.testkit';
import { enTexte } from '../../lib/enTexte';

const livre = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(livre);
const careers = collectionDuCatalogue('careers', cat);

describe('remplirJusquAuTirage (#518 — recette DEV)', () => {
  it('produit un brouillon VALIDE à chaque étape ≤ upto, pour chaque étape de stepIds()', () => {
    const etapes = stepIds(newDraft(4242, cat), cat);
    for (const upto of etapes) {
      const d = brouillonAuxJets(newDraft(4242, cat), upto, cat);
      for (const s of etapes) {
        if (etapes.indexOf(s) > etapes.indexOf(upto)) continue;
        expect(validateStep(d, s, cat), `étape « ${s} » (upto « ${upto} »)`).toBeNull();
      }
    }
  });

  it('avec la règle optionnelle "creation-signes-astraux" active — même invariant, étape star comprise', () => {
    const cat = catalogueDeTest({ ...livre, regles: { 'creation-signes-astraux': true } });
    const etapes = stepIds(newDraft(777, cat), cat);
    expect(etapes).toContain('star');
    for (const upto of etapes) {
      const d = brouillonAuxJets(newDraft(777, cat), upto, cat);
      for (const s of etapes) {
        if (etapes.indexOf(s) > etapes.indexOf(upto)) continue;
        expect(validateStep(d, s, cat), `étape « ${s} » (upto « ${upto} »)`).toBeNull();
      }
    }
  });

  it('est IDEMPOTENT : ré-appliquer sur un brouillon déjà rempli ne casse pas la validité', () => {
    const once = brouillonAuxJets(newDraft(99, cat), 'presentation', cat);
    const twice = brouillonAuxJets(once, 'presentation', cat);
    for (const s of stepIds(twice, cat)) expect(validateStep(twice, s, cat)).toBeNull();
  });

  it('un Talent de carrière qu’un Talent d’espèce tiré après lui porte au Maxi cède à la première option libre ; sous le Maxi, il reste (LDB 10 l.18)', () => {
    const d = withCareerTalent(brouillonAuxJets(withCareer(withSpecies(newDraft(1, cat), 'humains-reiklander'), 'erudit'), 'skills', cat), { id: 'perspicace' });
    const [option] = speciesTalentChoiceEntries(d, cat);
    const auChoix = (id: 'perspicace' | 'affable') => brouillonAuxJets(withSpeciesTalentChoice(d, option.adresse, { id }), 'presentation', cat);
    expect(refusDuTalentDeCarriere(withSpeciesTalentChoice(d, option.adresse, { id: 'perspicace' }), cat), 'témoin').toEqual({ motif: 'maxiAtteint', talent: { id: 'perspicace' } });
    const cede = auChoix('perspicace');
    expect([cede.careerTalent?.id === 'perspicace', validateStep(cede, 'skills', cat)]).toEqual([false, null]);
    expect(auChoix('affable').careerTalent).toEqual({ id: 'perspicace' });
  });

  it('ne pré-tire rien au-delà de `upto` (étape "career" laisse chars non tiré)', () => {
    const d = brouillonAuxJets(newDraft(55, cat), 'career', cat);
    expect(caracteristiquesTirees(d)).toBe(false);
  });
});

describe('la carrière du brouillon : celles qu’il offre au choix, sous l’un ou l’autre remplacement (LDB 05 l.208 ; MDG 39 l.9)', () => {
  const humain = (swap: boolean) => withCoastalSwap(withSpecies(newDraft(1, cat), 'humains-reiklander'), swap);

  it('la validation admet une carrière de la portion avec ou sans le remplacement, refuse une carrière fermée à l’espèce', () => {
    for (const swap of [false, true]) expect(validateStep(withCareer(humain(swap), 'officier'), 'career', cat), `swap=${swap}`).toBeNull();
    expect(validateStep(withCareer(humain(false), 'tueur'), 'career', cat)).toEqual({ motif: 'carriereHorsEspece' });
  });

  it('le défaut de recette choisit une carrière offerte, que la validation admet, sous l’un ou l’autre remplacement', () => {
    // Colonne `humain` éditée au Codex : chaque rangée désigne une carrière rangée après les Côtiers dans `careers.json`.
    const imprimes = collectionDuCatalogue('carrieresAleatoires', cat);
    const tardive = careers.slice(careers.findIndex((c) => c.class.id === 'cotiers')).find((c) => c.class.id !== 'cotiers')!.id;
    const colonnePrivee = catalogueDeTest({
      ...livre,
      'carrieres-aleatoires.json': imprimes.map((d) => (d.id === 'humain'
        ? { ...d, entries: d.entries.map((r) => jugerSousCatalogue(cat, () => rangee.parse({ ...r, id: tardive }))) }
        : d)),
    });
    for (const swap of [false, true]) {
      const d = brouillonAuxJets(humain(swap), 'career', colonnePrivee);
      expect(carrieresOffertes(d, colonnePrivee).map((c) => c.id), `swap=${swap}`).toContain(d.careerId);
      expect(validateStep(d, 'career', colonnePrivee), `swap=${swap}`).toBeNull();
    }
  });
});

describe('le brouillon complété par les défauts s’engage, pour chaque carrière offerte (MyEdO/game#5214)', () => {
  it.each(['4e', '5e'] as const)('procédure %s : toute carrière qu’une espèce offre, brouillon admis par `verdictDEngagement`', (procedure) => {
    const s = ouvrirLeBanc({ catalogue: cat }).getState();
    const refus = careers.flatMap((c) => {
      const d = { ...newDraft(4242, cat), procedure };
      const [espece] = especesQuiOffrent(d, c.id, cat);
      if (!espece) return [];
      const verdict = verdictDEngagement(s, { brouillon: brouillonAuxJets(withCareer(withSpecies(d, espece.id), c.id), 'presentation', cat) });
      return 'refus' in verdict ? [`${c.id} (${espece.id}) : ${enTexte(verdict.refus)}`] : [];
    });
    expect(refus).toEqual([]);
  });
});

describe('les sorts de Magie mineure du brouillon complété (LDB 10 l.711)', () => {
  it('un sort choisi hors des premiers ouverts se garde, le quota se complète des premiers ouverts', () => {
    const sorcier = withCareerTalent(withCareer(withSpecies(newDraft(4242, cat), 'humains-reiklander'), 'sorcier'), { id: 'magie-mineure' });
    const ouverts = choixDeSortsDuBrouillon(sorcier, cat)[0].offerts;
    const choisi = ouverts[ouverts.length - 1];
    const d = brouillonAuxJets(withSortChoisi(sorcier, choisi, cat), 'presentation', cat);
    const quota = choixDeSortsDuBrouillon(d, cat)[0].quota;
    expect(quota).toBeGreaterThan(1);
    expect(d.sortsChoisis).toEqual([choisi, ...ouverts.slice(0, quota - 1)]);
  });
});
