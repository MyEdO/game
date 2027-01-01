import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { gainDeStatut } from '../../engine/money';
import { describe, it, expect } from 'vitest';
import {
  newDraft,
  withSpecies,
  withCareer,
  avecLeJetDEspece,
  avecLeJetDeCarriere,
  avecLeSecondLancer,
  speciesXp,
  careerXp,
  draftSpecies,
  draftLevel,
  careerCharKeys,
  coastalSwapAvailable,
  carrieresOffertes,
  withCoastalSwap,
  especesOffertes,
  recrueDeLaCarriere,
  rangeesDuTirageDEspece,
} from './tiragesDuBrouillon';
import {
  refusDuSousEcran,
  careerAdvTotal,
  validateStep,
  stepIds,
  buildHero,
  withTrappingChoice,
  withSexe,
  desDuPhysique,
  refusDesJets,
  refusDuBrouillon,
} from './choixDuBrouillon';
import {
  caracteristiquesARelancer,
  avecLaFaceDeCaracteristique,
  avecLeJetDuTalent,
  tiragesDeTalentAFaire,
  speciesTalentsAcquis,
  charsXp,
  xpTotal,
  charRollPairs,
  draftChars,
  speciesTalentRandomDrawn,
  careerSkillEntries,
  evenCareerSkillAdvances,
  starXp,
  avecLeJetDuSigne,
  avecLeJetDeLAstre,
  astrologieTiree,
  draftWealth,
  draftStatus,
  speciesTalentChoiceEntries,
  unresolvedTrappingSlots,
  withRandomTalentSpec,
  withSpeciesTalentChoice,
  withCareerTalent,
  careerTalentOptions,
  desDesDotations,
  ilManqueUnDe,
} from './brouillon';
import { CHAR_KEYS } from '../../engine/types';
import { valeursDeLaCreation } from '../../engine/character';
import { bourseOf } from '../../engine/bourse';
import { rollDice } from '../../engine/dice';
import { refusDeLaPrise } from '../../engine/acquisitionTalents';
import { banqueDeNoms } from '../../engine/names';
import { avecLeNom, avecLePhysique, avecLesFaces, avecLesJets, avecLesTalents, brouillonAuxJets } from './remplir.testkit';
import { rubriquesDeLaPage } from './vueDeLaCreation';
import { trappingRefLabel } from '../../data/schemas/catalogue/libelles';
import { collectionDuCatalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc, catalogueDuJeu5e } from '../banc.testkit';
import { especeDApparence } from '../../engine/authoringAppearance';
import { choixDeSortsDuBrouillon, probeHero, withStar } from './brouillon';
import { draftFromHero, type CreatorDraft } from './tiragesDuBrouillon';
import {
  baseDEspece,
  speciesSkillDefaults,
  designer,
  createHero,
  fluxDeCreation,
} from '../../engine/character';
import { adresseDeCreation, type AdresseDeCreation } from '../../engine/adresseDeCreation';
import { dotationsDuHeros, emplacementsDeDotation } from '../../engine/trappingChoices';
import { catalogueAvecDotations, CARRIERE_FIXTURE, DOTATIONS_FIXTURE } from '../../data/schemas/catalogue/dotationsDeTest.testkit';
import type { RefDesignee } from '../../data/schemas/grammaire/ref';
import { careerSkillAdditions } from '../../engine/talentEffects';
import { careersForSpecies, offreDuJet } from '../../data/schemas/catalogue/carrieresAleatoires';

const catDeBase = catalogueDeTest(livreDe(catalogueDuBanc()));
const cat = catDeBase;
const spells = collectionDuCatalogue('spells', cat);
const stars = collectionDuCatalogue('stars', cat);
const celestialHouses = collectionDuCatalogue('celestialHouses', cat);
const allSpecies = collectionDuCatalogue('species', cat).filter((e) => !e.horsDeLaCreation);
type CareerLevelData = EntreeDuDataset<'careerLevels'>;
type ClassData = EntreeDuDataset<'classes'>;

// Page blanche : `newDraft` ne pré-tire plus race/carrière — les tests posent explicitement les
// mêmes défauts dérivés qu'avant (1ʳᵉ espèce du LDB, sa 1ʳᵉ carrière accessible).
const DEFAULT_SPECIES = allSpecies.find((s) => s.source.book === 'livre-de-base')!;
const DEFAULT_CAREER = careersForSpecies(DEFAULT_SPECIES, false, cat)[0]!;
const draft = () => withCareer(withSpecies(newDraft(1234, cat), DEFAULT_SPECIES.id), DEFAULT_CAREER.id);

/** Le tirage de Talent `adresse` de `d` relancé, au jet de sa graine. LDB 06 l.168 */
function relance(d: CreatorDraft, adresse: AdresseDeCreation): CreatorDraft {
  const x = speciesTalentRandomDrawn(d, cat).find((y) => y.adresse === adresse)!;
  return avecLeJetDuTalent(d, adresse, rollDice(x.de, fluxDeCreation(d.seed, 'talents', adresse, x.rang + 1)));
}

/** Spécialisation par défaut des jokers de carrière (1re du pool LIBRE) + répartition par défaut des
 *  40 Augmentations (`evenCareerSkillAdvances`). */
function carrierePrete(d: CreatorDraft): Pick<CreatorDraft, 'specChoices' | 'skillAdvances'> {
  let specChoices: Record<AdresseDeCreation, string> = {};
  for (const { adresse, ref } of careerSkillEntries(d, cat)) {
    if (ref.choix == null) continue;
    const c = careerSkillEntries({ ...d, specChoices }, cat).find((e) => e.adresse === adresse)!;
    specChoices = { ...specChoices, [adresse]: designer('skill', c.ref, undefined, c.libre, undefined, cat).spec! };
  }
  return { specChoices, skillAdvances: evenCareerSkillAdvances({ ...d, specChoices }, cat) };
}

/** Brouillon minimal VALIDE jusqu'à l'étape 4 (répartitions par défaut, specs résolues). */
function readyDraft() {
  const d = draft();
  const sp = draftSpecies(d, cat)!;
  const level = draftLevel(d, undefined, cat)!;
  // Résolution des entrées « (Au choix) » / « (A ou B) » qui reçoivent des augmentations
  // de la carrière par défaut.
  return avecLesTalents({
    ...d,
    charFaces: avecLesFaces(d).charFaces,
    facesDeLaBourse: [3, 8, 5, 2, 10, 6, 1, 9],
    charAdvancesAlloc: { [level.characteristics[0]]: 5 }, // une Caractéristique du Niveau 1 de la carrière
    fateSplit: { fate: Math.ceil(sp.fate.extra / 2), resilience: Math.floor(sp.fate.extra / 2) },
    speciesPlus5: speciesSkillDefaults(sp, undefined, undefined, cat).plus5,
    speciesPlus3: speciesSkillDefaults(sp, undefined, undefined, cat).plus3,
    ...carrierePrete(d),
    speciesTalentChoices: { [adresseDeCreation.especeTalent(0)]: { id: 'affable' } },
    careerTalent: 'id' in level.talents[0] ? designer('talent', level.talents[0], undefined, undefined, undefined, cat) : undefined, // un Talent du Niveau 1 de la carrière (LDB 06 l.219)
    label: 'Testeur',
  }, cat);
}

describe('B3 — Répartition simple des Compétences de carrière (étape 5)', () => {
  it('produit des clés de Compétence totalisant 40, lues par la grille/validation', () => {
    const d = draft(); // 8 Compétences de Niveau 1 (LDB 06 l.219)
    const alloc = evenCareerSkillAdvances(d, cat);
    // Toutes les clés sont des Compétences RECONNUES de la grille (careerSkillEntries).
    expect(Object.keys(alloc).every((k) => careerSkillEntries(d, cat).some((c) => c.cle === k))).toBe(true);
    // +5 × 8 Compétences = 40, compté par careerAdvTotal (la grille ET validateStep).
    expect(careerAdvTotal({ ...d, skillAdvances: alloc }, cat)).toBe(40);
  });
  it('n\'est PAS effacée par la répartition des Compétences de race (champs disjoints)', () => {
    const d = draft();
    const sp = draftSpecies(d, cat)!;
    // Carrière remplie, PUIS répartition de race appliquée (le symptôme rapporté).
    const after = {
      ...d,
      skillAdvances: evenCareerSkillAdvances(d, cat),
      speciesPlus5: speciesSkillDefaults(sp, undefined, undefined, cat).plus5,
      speciesPlus3: speciesSkillDefaults(sp, undefined, undefined, cat).plus3,
    };
    expect(careerAdvTotal(after, cat)).toBe(40); // la carrière RESTE à 40
  });
});

describe('aléatoire FIGÉ (anti-savescum)', () => {
  it('les dix 2d10 tombés se relisent identiques ; la relance les efface, que la porte fait retomber (LDB 06 l.25)', () => {
    const d = avecLesJets(draft(), [2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(charRollPairs(d)).toEqual(charRollPairs(d));
    const relance = caracteristiquesARelancer(d);
    expect([relance.charRerolls, charRollPairs(relance)]).toEqual([1, []]);
  });
  it('le jet d\'espèce pose la rangée qu\'il atteint et son espèce nominale', () => {
    const d1 = avecLeJetDEspece(draft(), 92, cat);
    expect(d1.speciesRoll).toEqual({ roll: 92, ids: [d1.speciesId, ...d1.speciesRoll!.ids.slice(1)] });
    expect(d1.speciesId).toBe('halflings'); // LDB 04 l.93-101
  });
  it('les Talents d\'espèce tirés sont ceux des jets gardés ; un choix « A ou B » ne les change pas', () => {
    const d = avecLesTalents(draft(), cat); // Reiklander : « 3 Talent aléatoire »
    const d2 = withSpeciesTalentChoice(d, adresseDeCreation.especeTalent(0), { id: 'affable' });
    const tires = (x: CreatorDraft) => speciesTalentRandomDrawn(x, cat).map((t) => [t.jet, t.ref]);
    expect(tires(d)).toHaveLength(3);
    expect(tires(d2)).toEqual(tires(d));
  });
});

describe('une voie : le héros créé est celui que l\'écran montre (#1897)', () => {
  // Graine 169, Reiklander : Doué en calcul aux tirages 0 et 1, le second relancé.
  const tire = () => avecLesTalents(withCareer(withSpecies(newDraft(169, cat), 'humains-reiklander'), DEFAULT_CAREER.id), cat);
  const tiresDe = (h: { talents: { talentId: string }[] }, tires: { ref: RefDesignee }[]) => tires.filter((t) => h.talents.some((x) => x.talentId === t.ref.id)).length;

  it('#393 : la fiche vivante (`buildHero`) ne porte aucun Talent tiré avant le geste ; après, les trois', () => {
    const avant = withCareer(withSpecies(newDraft(169, cat), 'humains-reiklander'), DEFAULT_CAREER.id);
    const tires = speciesTalentRandomDrawn(avecLesTalents(avant, cat), cat);
    expect(tires.map((t) => t.ref.id)).toEqual(['doue-en-calcul', 'doue-en-calcul', 'sixieme-sens']);
    expect(tiresDe(buildHero(avant, idsDeTest, undefined, cat), tires)).toBe(0);
    expect(tiresDe(buildHero(avecLesTalents(avant, cat), idsDeTest, undefined, cat), tires)).toBe(3);
  });

  it('écran, `buildHero` et `createHero` des mêmes choix portent les mêmes Talents tirés ; la relance du brouillon atteint l’écran et la fiche', () => {
    const d = tire();
    const ecran = (x: CreatorDraft) => speciesTalentRandomDrawn(x, cat).map((t) => t.ref.id);
    const talents = (h: { talents: { talentId: string; times: number }[] }, ids: string[]) => h.talents.filter((t) => ids.includes(t.talentId)).map((t) => `${t.talentId}x${t.times}`);
    const viaChoix = createHero({ idNeuf: idsDeTest,
      speciesId: d.speciesId, careerId: d.careerId, label: 'x', seed: d.seed, careerTalent: d.careerTalent,
      speciesTalentChoices: d.speciesTalentChoices, randomSpecPicks: d.randomSpecPicks,
    }, cat);
    expect(ecran(d)).toEqual(['doue-en-calcul', 'doue-en-calcul', 'sixieme-sens']);
    expect(talents(buildHero(d, idsDeTest, undefined, cat), ecran(d))).toEqual(talents(viaChoix, ecran(d)));
    const relancee = relance(d, adresseDeCreation.especeTirage(2, 1));
    expect(ecran(relancee)).toEqual(['doue-en-calcul', 'doigts-de-fee', 'sixieme-sens']);
    const fiche = talents(buildHero(relancee, idsDeTest, undefined, cat), ecran(relancee));
    for (const id of ecran(relancee)) expect(fiche.some((t) => t.startsWith(`${id}x`)), id).toBe(true);
  });
});

describe('relance d\'un Talent tiré doublon (LDB 06 l.168)', () => {
  // Graine 169, Reiklander : Doué en calcul aux tirages 0 et 1 ; graine 5 : Perspicace au tirage 1.
  const tire = (seed: number) => avecLesTalents(withCareer(withSpecies(newDraft(seed, cat), 'humains-reiklander'), DEFAULT_CAREER.id), cat);
  const tirage = (i: number) => adresseDeCreation.especeTirage(2, i);

  it('la relance d\'un doublon ajoute un jet et compte ; un jet de plus sur un tirage non doublon ne compte pas', () => {
    const d = tire(169);
    const jet = d.jetsDesTalents[tirage(1)];
    const relancee = relance(d, tirage(1));
    expect(relancee.jetsDesTalents).toEqual({ ...d.jetsDesTalents, [tirage(1)]: [...jet, speciesTalentRandomDrawn(relancee, cat)[1].jet] });
    expect(speciesTalentRandomDrawn(relancee, cat).map((t) => [t.ref.id, t.rang])).toEqual([['doue-en-calcul', 0], ['doigts-de-fee', 1], ['sixieme-sens', 0]]);
    expect(speciesTalentRandomDrawn(relance(d, tirage(0)), cat)).toEqual(speciesTalentRandomDrawn(d, cat));
  });

  it('CRB 006 l.29 : en 5e, un tirage devenu doublon par un changement « A ou B » est à faire, au rang suivant', () => {
    const auChoix = { ...draftSpecies(draft(), cat)!, id: 'humains-reiklander' };
    const cat5e = catalogueDeTest({ ...livreDe(catalogueDuBanc()), regles: { 'creation-5e': true }, 'especesCrb.json': collectionDuCatalogue('especesCrb', cat).map((e) => (e.id === auChoix.id ? { ...e, talents: auChoix.talents } : e)) });
    const perspicaceTire = tiragesDeTalentAFaire(withSpecies(newDraft(1, cat5e), auChoix.id), cat5e).reduce((b, x, i) => avecLeJetDuTalent(b, x.adresse, [35, 67, 98][i]!), withSpecies(newDraft(1, cat5e), auChoix.id));
    expect([perspicaceTire.procedure, tiragesDeTalentAFaire(perspicaceTire, cat5e)]).toEqual(['5e', []]);
    const change = withSpeciesTalentChoice(perspicaceTire, adresseDeCreation.especeTalent(0), { id: 'perspicace' });
    expect(tiragesDeTalentAFaire(change, cat5e).map((x) => [x.adresse, x.rang])).toEqual([[tirage(1), 1]]);
    expect(refusDuSousEcran(change, 'talents', cat5e)).toEqual({ motif: 'creationInachevee', reste: 'talents' });
  });

  it('un doublon au Maxi est signalé `auMaxi` (LDB 10 l.18) ; sous le Maxi, non', () => {
    expect(speciesTalentRandomDrawn(withSpeciesTalentChoice(tire(5), adresseDeCreation.especeTalent(0), { id: 'perspicace' }), cat)[1]).toMatchObject({ ref: { id: 'perspicace' }, doublon: true, auMaxi: true });
    expect(speciesTalentRandomDrawn(tire(169), cat)[1]).toMatchObject({ ref: { id: 'doue-en-calcul' }, doublon: true, auMaxi: false });
  });

  it('une option « A ou B » non tranchée ne compte pas au Maxi du Talent de carrière : il est offert comme si l\'autre option était tranchée (LDB 06 l.168)', () => {
    const d = avecLesTalents(withCareer(withSpecies(newDraft(1, cat), 'humains-reiklander'), 'erudit'), cat);
    const entree = speciesTalentChoiceEntries(d, cat)[0];
    const [tiree, autre] = ['perspicace', 'affable'];
    expect([entree.options, careerTalentOptions(d, cat).some((o) => o.ref.id === tiree)], 'témoin : Perspicace, option de l\'entrée, est un Talent de carrière').toEqual([[{ id: autre }, { id: tiree }], true]);
    expect(createHero({ idNeuf: idsDeTest, speciesId: d.speciesId, careerId: d.careerId, careerTalent: { id: 'lire-ecrire' }, label: 'x', seed: d.seed }, cat).talents.map((t) => t.talentId).filter((id) => id === tiree || id === autre), 'témoin : sans choix, la graine tire Perspicace (`createHero`)').toEqual([tiree]);
    const maxi = (x: CreatorDraft) => careerTalentOptions(x, cat).find((o) => o.ref.id === tiree)!.maxed;
    expect(maxi(withSpeciesTalentChoice(d, entree.adresse, { id: tiree })), 'témoin : tranchée, Perspicace est au Maxi').toBe(true);
    expect(maxi(d)).toBe(maxi(withSpeciesTalentChoice(d, entree.adresse, { id: autre })));
  });

  it('changer d\'option « A ou B » remet à zéro jets et spécialisations des tirages de CETTE entrée ; changer d\'espèce, de toutes', () => {
    // Humains du Middenland : « Destinée ou Talent aléatoire » (entrée 1), puis 3 Talents aléatoires (entrée 2).
    const de = (i: number, j: number) => adresseDeCreation.especeTirage(i, j);
    const d = {
      ...withSpecies(newDraft(1, cat), 'humains-middenland'),
      speciesTalentChoices: { [adresseDeCreation.especeTalent(1)]: { pick: 1, table: { id: 'talents-aleatoires' } } },
      jetsDesTalents: { [de(1, 0)]: [12], [de(2, 1)]: [34] },
      randomSpecPicks: { [de(1, 0)]: 'odorat', [de(2, 0)]: 'gout' },
    };
    expect(withSpeciesTalentChoice(d, adresseDeCreation.especeTalent(1), { pick: 1, table: { id: 'talents-aleatoires' } })).toMatchObject({ jetsDesTalents: d.jetsDesTalents, randomSpecPicks: d.randomSpecPicks });
    const change = withSpeciesTalentChoice(d, adresseDeCreation.especeTalent(1), { id: 'destinee' });
    expect(change.speciesTalentChoices).toEqual({ [adresseDeCreation.especeTalent(1)]: { id: 'destinee' } });
    expect(change.jetsDesTalents).toEqual({ [de(2, 1)]: [34] });
    expect(change.randomSpecPicks).toEqual({ [de(2, 0)]: 'gout' });
    expect(withSpeciesTalentChoice(d, adresseDeCreation.especeTalent(0), { id: 'guerrier-ne' })).toMatchObject({ jetsDesTalents: d.jetsDesTalents, randomSpecPicks: d.randomSpecPicks });
    expect(withSpecies(d, 'nains')).toMatchObject({ jetsDesTalents: {}, randomSpecPicks: {} });
  });

  it('les tirages d’une entrée sont les SIENS : l’entrée 1 ne remet pas à zéro ceux de l’entrée 10', () => {
    const de = (i: number, j: number) => adresseDeCreation.especeTirage(i, j);
    const d = {
      ...withSpecies(newDraft(1, cat), 'humains-middenland'),
      speciesTalentChoices: { [adresseDeCreation.especeTalent(1)]: { pick: 1, table: { id: 'talents-aleatoires' } } },
      jetsDesTalents: { [de(1, 0)]: [12], [de(10, 0)]: [34, 56] },
      randomSpecPicks: { [de(1, 0)]: 'odorat', [de(10, 0)]: 'gout' },
    };
    const change = withSpeciesTalentChoice(d, adresseDeCreation.especeTalent(1), { id: 'destinee' });
    expect(change.jetsDesTalents).toEqual({ [de(10, 0)]: [34, 56] });
    expect(change.randomSpecPicks).toEqual({ [de(10, 0)]: 'gout' });
  });
});

describe('changer d’espèce ou de carrière écarte les spécialisations des emplacements de SA famille', () => {
  const a = adresseDeCreation;
  const autreEspece = allSpecies.find((s) => s.id !== DEFAULT_SPECIES.id)!.id;
  const autreCarriere = careersForSpecies(DEFAULT_SPECIES, false, cat).find((c) => c.id !== DEFAULT_CAREER.id)!.id;
  const d = () => ({ ...draft(), specChoices: { [a.especeTalent(0)]: 'e', [a.carriereCompetence(0)]: 'c', [a.ajout('metier')]: 'x', [a.signe(1)]: 's' } });

  it('l’espèce écarte les emplacements d’espèce et les ajouts, garde la carrière et le signe', () => {
    expect(withSpecies(d(), autreEspece).specChoices).toEqual({ [a.carriereCompetence(0)]: 'c', [a.signe(1)]: 's' });
  });

  it('la carrière écarte les emplacements de carrière et les ajouts, garde l’espèce et le signe', () => {
    expect(withCareer(d(), autreCarriere).specChoices).toEqual({ [a.especeTalent(0)]: 'e', [a.signe(1)]: 's' });
  });
});

describe('le physique et les rangs du nom se vident avec ce qui les a tirés (LDB 06 l.305-317, l.387)', () => {
  const physique = ({ age, height, yeux, cheveux, jetsDuPhysique }: CreatorDraft) => [age, height, yeux, cheveux, jetsDuPhysique];
  const humain = () => avecLeNom(avecLePhysique(withSpecies(newDraft(7, cat), 'humains-reiklander'), cat), cat);
  const offert = (d: CreatorDraft) => rubriquesDeLaPage(d, 'details', undefined, cat).some((r) => r.genre === 'geste' && r.geste.geste === 'tirerLePhysique');

  it('changer d’espèce les vide et offre un physique neuf aux dés de la race ; le nom écrit reste', () => {
    const d = humain();
    expect([physique(d).includes(undefined), offert(d), d.jetsDuNom?.race, d.label.length > 0], 'témoin').toEqual([false, false, 'humain', true]);
    const nain = withSpecies(d, 'nains');
    expect([physique(nain), offert(nain), nain.jetsDuNom, nain.label]).toEqual([[undefined, undefined, undefined, undefined, undefined], true, undefined, d.label]);
    const tire = avecLePhysique(nain, cat);
    expect([tire.yeux![0], refusDesJets(tire, cat)]).toMatchObject([{ colonne: 'nain' }, null]);
    expect(withSpecies(d, d.speciesId), 'la même espèce ne vide rien').toBe(d);
  });

  it('une autre espèce de la même race les garde : ses tables sont les mêmes', () => {
    for (const [nom, c] of [['4e', cat], ['5e', catalogueDuJeu5e()]] as const) {
      const especes = especesOffertes(newDraft(7, c), c);
      const paires = especes.flatMap((a) => especes.filter((b) => b.id !== a.id).map((b) => [a, b] as const));
      expect(new Set(paires.map(([a, b]) => a.refChar.id === b.refChar.id)), `${nom}, témoin`).toEqual(new Set(nom === '4e' ? [true, false] : [false]));
      const nommes = new Map(especes.map((s) => [s, avecLeNom(avecLePhysique(withSpecies(newDraft(7, c), s.id, c), c), c)]));
      for (const [a, b] of paires) {
        const d = nommes.get(a)!;
        const garde = a.refChar.id === b.refChar.id;
        const change = withSpecies(d, b.id, c);
        expect([...physique(change), change.jetsDuNom, change.label], `${nom}, ${a.id} → ${b.id}`).toEqual([...(garde ? [...physique(d), d.jetsDuNom] : Array.from({ length: 6 }, () => undefined)), d.label]);
        expect(refusDesJets(change, c), `${nom}, ${a.id} → ${b.id}`).toBeNull();
      }
    }
  });

  it('changer de sexe vide les rangs du nom, tirés à la banque de l’autre ; le même sexe les garde', () => {
    const d = humain();
    expect([withSexe(d, 'F').jetsDuNom, withSexe(d, 'F').label, withSexe(d, 'M').jetsDuNom]).toEqual([undefined, d.label, d.jetsDuNom]);
  });

  it('un héros rouvert garde son physique, posé après son espèce', () => {
    const d = humain();
    const heros = buildHero(withCareer(d, 'soldat'), idsDeTest, 'h', cat);
    expect(physique(draftFromHero(heros, 7, cat))).toEqual([d.age, d.height, d.yeux, d.cheveux, undefined]);
  });
});

describe('un brouillon dont un jet sort de son dé se refuse (#6048)', () => {
  const illisible = { motif: 'personnageIllisible' };
  /** Un Haut Elfe complet sous `c`, à la première carrière offerte qui a une dotation à dés. */
  const complet = (c = cat) => {
    const elfe = withSpecies(newDraft(7, c), 'hauts-elfes', c);
    const dotee = carrieresOffertes(elfe, c).map(({ id }) => withCareer(elfe, id)).find((d) => desDesDotations(d, c).length)!;
    return avecLePhysique(brouillonAuxJets(dotee, 'presentation', c), c);
  };

  it.each([['4e', cat], ['5e', catalogueDuJeu5e()]] as const)('chaque jet gardé est un entier entre les bornes de son dé, bornes comprises (%s)', (_edition, cat) => {
    const d = complet(cat);
    expect(refusDuBrouillon(d, cat), 'témoin').toBeNull();
    const [{ adresse: talent }] = tiragesDeTalentAFaire(withSpecies(newDraft(7, cat), 'humains-reiklander', cat), cat);
    const humain = brouillonAuxJets(withCareer(withSpecies(newDraft(7, cat), 'humains-reiklander', cat), 'duelliste'), 'presentation', cat);
    const [dotation] = desDesDotations(d, cat);
    const { reservoirs } = banqueDeNoms(d.jetsDuNom!.race, d.apparence.sex, cat)!;
    const premier = reservoirs[0].length;
    const poses: [string, (jet: number) => CreatorDraft, number, number][] = [
      ['espèce', (jet) => ({ ...d, speciesRoll: { roll: jet, ids: [d.speciesId] } }), 1, 100],
      ['espèce par la carrière', (jet) => ({ ...d, especeParLaCarriere: true, speciesRoll: { roll: jet, ids: [d.speciesId] } }), 1, 100],
      ['carrière', (jet) => ({ ...d, careerRolls: [{ roll: 1, id: d.careerId }, { roll: jet, id: d.careerId }] }), 1, 100],
      ['second lancer', (jet) => ({ ...d, careerRolls: [{ roll: 1, id: 'soldat', second: { roll: jet, id: 'soldat' } }] }), 1, 100],
      ['Talent', (jet) => ({ ...humain, jetsDesTalents: { ...humain.jetsDesTalents, [talent]: [jet] } }), 1, 100],
      ['Caractéristique', (jet) => ({ ...d, charFaces: d.charFaces.map((face, i) => (i === 3 ? jet : face)) }), 1, 10],
      ['bourse', (jet) => ({ ...d, facesDeLaBourse: [jet, ...d.facesDeLaBourse.slice(1)] }), 1, 10],
      ['signe', (jet) => ({ ...d, starRollValue: jet }), 1, 100],
      ['dotation', (jet) => ({ ...d, jetsDesDotations: { [dotation.adresse]: jet } }), dotation.de.n, dotation.de.n * dotation.de.sides],
      ['nom', (jet) => ({ ...d, jetsDuNom: { ...d.jetsDuNom!, rangs: [jet, ...d.jetsDuNom!.rangs.slice(1)] } }), 1, premier],
      ...desDuPhysique(d, cat).filter((x, i, l) => l.findIndex((y) => y.trait === x.trait) === i).map(({ trait, de }): typeof poses[number] =>
        [trait, (jet) => ({ ...d, jetsDuPhysique: { ...d.jetsDuPhysique, [trait]: trait === 'yeux' ? [de.n, jet] : jet } }), de.n, de.n * de.sides]),
    ];
    for (const [nom, pose, min, max] of poses) {
      expect([min, max].map((jet) => refusDesJets(pose(jet), cat)), nom).toEqual([null, null]);
      for (const jet of [min - 1, max + 1, 999, -5, min + 0.5, Number.NaN]) expect(refusDuBrouillon(pose(jet), cat), `${nom} ${jet}`).toEqual(illisible);
    }
    expect(refusDesJets({ ...d, jetsDuPhysique: { ...d.jetsDuPhysique, yeux: [2, 3, 4] } }, cat), 'un jet de trop').toEqual(illisible);
    expect(refusDesJets({ ...d, jetsDuNom: { ...d.jetsDuNom!, rangs: [...d.jetsDuNom!.rangs, 1] } }, cat), 'un rang de trop').toEqual(illisible);
  });

  it.each([['4e', cat], ['5e', catalogueDuJeu5e()]] as const)('le jet d’espèce d’une recrue reste admis quand sa carrière, donc le total de son dé, change ensuite (%s)', (_edition, cat) => {
    const totaux = new Map(collectionDuCatalogue('careers', cat).flatMap(({ id }) => {
      const rangees = rangeesDuTirageDEspece(recrueDeLaCarriere(newDraft(7, cat), id), cat);
      return rangees.length ? [[id, rangees[rangees.length - 1].max] as const] : [];
    }));
    const [etroite] = [...totaux].reduce((a, b) => (b[1] < a[1] ? b : a));
    const [large, total] = [...totaux].reduce((a, b) => (b[1] > a[1] ? b : a));
    expect(total, 'témoin').toBeGreaterThan(totaux.get(etroite)!);
    const tire = avecLeJetDEspece(recrueDeLaCarriere(newDraft(7, cat), large), total, cat);
    expect([refusDesJets(tire, cat), refusDesJets(withCareer(tire, etroite), cat)]).toEqual([null, null]);
  });

  it('un brouillon en cours, une espèce, une carrière ou une banque inconnue ne sont pas refusés de leurs jets', () => {
    for (const espece of allSpecies) {
      const enCours = stepIds(withSpecies(newDraft(7, cat), espece.id), cat).reduce<CreatorDraft[]>((l, etape) => [...l, brouillonAuxJets(l[l.length - 1], etape, cat)], [withSpecies(newDraft(7, cat), espece.id)]);
      for (const d of [...enCours, avecLePhysique(enCours[enCours.length - 1], cat)]) expect(refusDesJets(d, cat), espece.id).toBeNull();
    }
    const d = complet();
    for (const inconnu of [newDraft(7, cat), { ...d, speciesId: 'inconnue' }, { ...d, careerId: 'inconnue' }, { ...d, jetsDuNom: { race: 'inconnue', rangs: [1] } }, { ...d, careerRolls: [{ roll: 1, id: 'sans-variante', second: { roll: 1, id: 'soldat' } }] }]) expect(refusDesJets(inconnu, cat)).toBeNull();
    expect(refusDuBrouillon({ ...d, speciesId: 'inconnue' }, cat)).toEqual({ motif: 'creationInachevee', reste: 'race' });
  });
});

describe('utilisation d\'un Talent tiré « (un au choix) » (LDB 06 l.168, l.208 ; LDB 10 l.17)', () => {
  // Graine 21, halflings : Sens aiguisé au tirage 0, doublon de « Sens aiguisé (Goût) » d'espèce.
  const tire = () => avecLesTalents(withCareer(withSpecies(newDraft(21, cat), 'halflings'), 'agitateur'), cat);
  const tirage0 = adresseDeCreation.especeTirage(4, 0);
  const tirage1 = adresseDeCreation.especeTirage(4, 1);
  const refus = { motif: 'utilisationDuTalentTire', talent: { id: 'sens-aiguise' } };

  it('le brouillon écrit l\'utilisation par adresse ; l\'écran la montre, hors du pool elle ne compte pas', () => {
    const d = tire();
    expect(speciesTalentRandomDrawn(d, cat)[0]).toMatchObject({ ref: { id: 'sens-aiguise' }, adresse: tirage0, utilisations: ['ouie', 'odorat', 'gout', 'toucher', 'vue'], acquis: false });
    const choisi = withRandomTalentSpec(d, tirage0, 'odorat');
    expect(choisi.randomSpecPicks).toEqual({ [tirage0]: 'odorat' });
    expect(speciesTalentRandomDrawn(choisi, cat)[0]).toMatchObject({ ref: { id: 'sens-aiguise', spec: 'odorat' }, acquis: true });
    expect(speciesTalentRandomDrawn(withRandomTalentSpec(d, tirage0, 'chaos'), cat)[0]).toMatchObject({ ref: { id: 'sens-aiguise' }, acquis: false });
    expect(withRandomTalentSpec(choisi, tirage0, '').randomSpecPicks).toEqual({});
  });

  it('une relance efface l\'utilisation de SON adresse, et seulement elle', () => {
    const d = { ...withRandomTalentSpec(tire(), tirage0, 'odorat'), randomSpecPicks: { [tirage0]: 'odorat', [tirage1]: 'vue' } };
    expect(relance(d, tirage0).randomSpecPicks).toEqual({ [tirage1]: 'vue' });
  });

  it('sans utilisation choisie, l\'étape Talents est bloquée par un refus qui nomme le Talent', () => {
    const d = tire();
    expect(refusDuSousEcran(d, 'talents', cat)).toEqual(refus);
    const choisi = withRandomTalentSpec(d, tirage0, 'odorat');
    expect(refusDuSousEcran(choisi, 'talents', cat)).not.toEqual(refus);
  });

  it('`buildHero` et `createHero` portent l\'utilisation que l\'écran montre', () => {
    const d = withRandomTalentSpec(tire(), tirage0, 'odorat');
    const ecran = speciesTalentRandomDrawn(d, cat)[0].ref;
    const specs = (h: { talents: { talentId: string; spec?: string }[] }) => h.talents.filter((t) => t.talentId === 'sens-aiguise').map((t) => t.spec).sort();
    const viaChoix = createHero({ idNeuf: idsDeTest,
      speciesId: d.speciesId, careerId: d.careerId, label: 'x', seed: d.seed, careerTalent: d.careerTalent,
      speciesTalentChoices: d.speciesTalentChoices, randomSpecPicks: d.randomSpecPicks,
    }, cat);
    expect(ecran.spec).toBe('odorat');
    expect(specs(viaChoix)).toEqual(['gout', 'odorat']);
    expect(specs(buildHero(d, idsDeTest, undefined, cat))).toEqual(specs(viaChoix));
  });
});

describe('agentivité (#393, amendement « ossature enforcée ») — aucun résultat aléatoire avant le GESTE', () => {
  it('caractéristiques : base d\'espèce seule avant le geste, jets révélés après — geste idempotent', () => {
    const d = draft();
    const sp = draftSpecies(d, cat)!;
    for (const k of CHAR_KEYS) expect(draftChars(d, cat)[k]).toBe(baseDEspece(sp, k) ?? 20); // aucun 2d10 pré-affiché
    const jets = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11];
    const rolled = avecLesJets(d, jets);
    expect(avecLaFaceDeCaracteristique(rolled, 9)).toBe(rolled); // les vingt faces tombées, la suivante ne s'écrit pas
    CHAR_KEYS.forEach((k, i) => expect(draftChars(rolled, cat)[k]).toBe((baseDEspece(sp, k) ?? 20) + jets[i]!));
  });
  it('validation étape 3 : le geste est EXIGÉ pour les voies aux dés, pas pour les 100 Points', () => {
    expect(validateStep(draft(), 'chars', cat)).toEqual({ motif: 'creationInachevee', reste: 'caracteristiques' });
    expect(validateStep({ ...draft(), charMode: 'repartition' as const }, 'chars', cat)).not.toEqual({ motif: 'creationInachevee', reste: 'caracteristiques' });
  });
  it('validation étape 3 : la répartition refusée nomme la Caractéristique (LDB 06 l.25)', () => {
    const d = { ...draft(), charMode: 'repartition' as const, pointBuy: { ...draft().pointBuy, force: 2, endurance: 18 } };
    expect(validateStep(d, 'chars', cat)).toEqual({ motif: 'repartitionDesPoints', total: 100, raison: { motif: 'pointsSousLeMinimum', car: 'force', min: valeursDeLaCreation(cat)['4e'].points.min } });
  });
  it('talents aléatoires : AUCUN tiré avant leur jet (ni liste ni acquis), chacun à faire ; un jet tombé en donne un', () => {
    const d = draft(); // Reiklander : « 3 Talent aléatoire »
    const [premier, ...autres] = tiragesDeTalentAFaire(d, cat);
    expect([premier, ...autres].map((x) => [x.adresse, x.rang])).toEqual([0, 1, 2].map((j) => [adresseDeCreation.especeTirage(2, j), 0]));
    expect(speciesTalentRandomDrawn(d, cat)).toEqual([]);
    const un = avecLeJetDuTalent(d, premier.adresse, 1);
    expect(speciesTalentRandomDrawn(un, cat).map((x) => [x.adresse, x.jet])).toEqual([[premier.adresse, 1]]);
    expect(tiragesDeTalentAFaire(un, cat)).toEqual(autres);
    expect(speciesTalentsAcquis(avecLesTalents(d, cat), cat).length).toBeGreaterThan(speciesTalentsAcquis(d, cat).length);
  });
  it('validation 5c : le tirage des Talents aléatoires est exigé (validateStep + refusDuSousEcran)', () => {
    const untirés = { ...readyDraft(), jetsDesTalents: {} };
    expect(validateStep(untirés, 'skills', cat)).toEqual({ motif: 'creationInachevee', reste: 'talents' });
    expect(refusDuSousEcran(untirés, 'talents', cat)).toEqual({ motif: 'creationInachevee', reste: 'talents' });
    expect(validateStep(readyDraft(), 'skills', cat)).toBeNull();
    expect(refusDuSousEcran(readyDraft(), 'talents', cat)).toBeNull();
  });
});

describe('Riverains ⇄ Côtiers (MDG 39 l.9, #393 P2 correctif utilisateur)', () => {
  const swappableSpecies = allSpecies.find((s) => coastalSwapAvailable(withSpecies(newDraft(1, cat), s.id), cat))!;
  const swappable = () => withSpecies(newDraft(1234, cat), swappableSpecies.id);

  it('au choix, les carrières offertes portent Riverains et Côtiers quelle que soit la bascule, qui ne vaut qu’au jet (LDB 05 l.208 ; MDG 39 l.9)', () => {
    for (const coastalSwap of [false, true]) {
      const offertes = carrieresOffertes({ ...swappable(), coastalSwap }, cat);
      expect(offertes.some((c) => c.class.id === 'riverains'), `swap=${coastalSwap}`).toBe(true);
      expect(offertes.some((c) => c.class.id === 'cotiers'), `swap=${coastalSwap}`).toBe(true);
    }
  });

  it('anti-exploit : la bascule refuse de changer d\'état une fois un jet posé (relance gratuite bloquée)', () => {
    const rolled = avecLeJetDeCarriere(swappable(), 1, cat);
    expect(rolled.careerRolls.length).toBeGreaterThan(0);
    const before = rolled.careerRolls;
    const attempted = withCoastalSwap(rolled, !rolled.coastalSwap);
    expect(attempted.coastalSwap).toBe(rolled.coastalSwap); // état INCHANGÉ
    expect(attempted.careerRolls).toBe(before); // jets INTACTS (pas de reset détourné)
  });

  it('la bascule fonctionne normalement tant qu\'aucun jet n\'existe', () => {
    const d = swappable();
    expect(d.careerRolls.length).toBe(0);
    const swapped = withCoastalSwap(d, !d.coastalSwap);
    expect(swapped.coastalSwap).toBe(!d.coastalSwap);
  });
});

describe('bonus de PX (LDB 04/05)', () => {
  it('espèce : +20 tant qu\'on choisit une espèce de la borne tirée, 0 sinon', () => {
    const d1 = avecLeJetDEspece(draft(), 42, cat);
    expect(speciesXp(d1, cat)).toBe(20);
    // Une espèce HORS de la borne tirée perd le bonus (la borne d100 ne contient pas tout).
    const outside = ['nains', 'halflings', 'hauts-elfes'].find((id) => !d1.speciesRoll!.ids.includes(id))!;
    expect(speciesXp(withSpecies(d1, outside), cat)).toBe(0);
  });
  it('carrière : +50 (1er jet), +25 (parmi 3), 0 (libre / relances)', () => {
    const d1 = avecLeJetDeCarriere(draft(), 31, cat);
    expect(careerXp(d1, cat)).toBe(50);
    // Une carrière hors des bornes tirées (refusée sans relancer) → choix libre, 0 PX.
    const rolledIds = new Set(d1.careerRolls.flatMap((r) => offreDuJet(draftSpecies(d1, cat)!, r, cat)));
    const other = ['soldat', 'artisan', 'apothicaire'].find((id) => !rolledIds.has(id))!;
    expect(careerXp(withCareer(d1, other), cat)).toBe(0);
    const d3 = avecLeJetDeCarriere(avecLeJetDeCarriere(d1, 2, cat), 96, cat);
    expect(d3.careerRolls).toHaveLength(3);
    expect(d3.careerId, 'les deux de plus s’offrent au choix sans engager').toBe(d1.careerId);
    expect(careerXp(withCareer(d3, d3.careerRolls[2].id), cat)).toBe(25);
    const dFree = avecLeJetDeCarriere(d3, 60, cat); // « continuez à relancer » (LDB 05 l.212)
    expect(careerXp(dFree, cat)).toBe(0);
    expect(dFree.careerRolls).toHaveLength(4);
    expect(dFree.careerId, 'la relance libre est la carrière du brouillon').toBe(dFree.careerRolls[3].id);
    expect(avecLeJetDeCarriere(dFree, 85, cat).careerRolls.slice(0, 4), 'chaque relance libre reste lisible').toEqual(dFree.careerRolls);
  });
});

describe('second lancer sur la variante de la carrière tirée (AA 10 l.5-9 ; VDM 14 l.17-19 ; LDB 05 l.208-212)', () => {
  /** Le brouillon d'un Middenheimer au premier jet de carrière `jet`. */
  const premierJet = (jet: number) => avecLeJetDeCarriere(withSpecies(newDraft(1, cat), 'humains-middenheim'), jet, cat);
  const soldat = premierJet(98);
  const frereLoup = premierJet(66);

  it('une carrière de variante choisie sans second lancer ne rapporte rien ; le résultat du second lancer garde le bonus du premier jet', () => {
    expect(careerXp(soldat, cat)).toBe(50);
    expect(careerXp(withCareer(soldat, 'archer'), cat)).toBe(0);
    const engage = avecLeSecondLancer(soldat, 0, 47, cat);
    expect(engage.careerRolls[0].second, 'le second lancer est lisible sur son jet (AA 10 l.9)').toEqual({ roll: 47, id: 'archer' });
    expect(engage.careerId).toBe(engage.careerRolls[0].second!.id);
    expect(careerXp(engage, cat)).toBe(50);
    expect(careerXp(withCareer(engage, 'soldat'), cat), 'le second lancer engage : Soldat n’est plus offert').toBe(0);
  });

  it('se refuse sur un jet qui l’a déjà fait, et sur une carrière sans variante', () => {
    const engage = avecLeSecondLancer(soldat, 0, 47, cat);
    expect(avecLeSecondLancer(engage, 0, 1, cat)).toBe(engage);
    expect(avecLeSecondLancer(frereLoup, 0, 1, cat)).toBe(frereLoup);
  });

  it('une substitution prise garde le bonus de son jet (MCLB 54 l.11)', () => {
    expect(careerXp(withCareer(frereLoup, 'flagellant'), cat)).toBe(50);
  });
  it('caractéristiques : +50 gardées, +25 réassignées, 0 après relance ou 100 Points — et 0 sans le GESTE', () => {
    expect(charsXp(draft(), cat)).toBe(0); // pas de bonus pour un tirage jamais lancé (#393 agentivité)
    const d = avecLesFaces(draft());
    expect(charsXp(d, cat)).toBe(50);
    expect(charsXp({ ...d, charMode: 'reassigne' }, cat)).toBe(25);
    expect(charsXp({ ...d, charRerolls: 1 }, cat)).toBe(0);
    expect(charsXp({ ...d, charMode: 'repartition' }, cat)).toBe(0);
  });
});

describe('culte du Tiléen qui prend Nonne ou Prêtre à la place de Flagellant (AA 24 l.25 ; LDB 05 l.208-212)', () => {
  const tileen = withSpecies(newDraft(1, cat), 'humains-tileens');
  const FLAGELLANT = [{ roll: 39, id: 'flagellant' }];
  const xp = (base: CreatorDraft, careerRolls: CreatorDraft['careerRolls'], carriere: string, talent: RefDesignee) =>
    careerXp(withCareerTalent(withCareer({ ...base, careerRolls }, carriere), talent), cat);

  for (const carriere of ['nonne', 'pretre']) {
    it(`${carriere} : Béni d’un dieu tiléen garde le bonus, Béni d’un autre dieu ou sans spécialisation le perd, un autre Talent de carrière ou aucun le garde`, () => {
      for (const dieu of ['myrmidia', 'morr', 'verena', 'shallya', 'ranald'])
        expect(xp(tileen, FLAGELLANT, carriere, { id: 'beni', spec: dieu }), `Béni (${dieu})`).toBe(50);
      for (const dieu of ['sigmar', 'ulric'])
        expect(xp(tileen, FLAGELLANT, carriere, { id: 'beni', spec: dieu }), `Béni (${dieu})`).toBe(0);
      expect(xp(tileen, FLAGELLANT, carriere, { id: 'lire-ecrire' })).toBe(50);
      expect(xp(tileen, FLAGELLANT, carriere, { id: 'beni' }), 'Béni sans spécialisation').toBe(0);
      expect(careerXp(withCareer({ ...tileen, careerRolls: FLAGELLANT }, carriere), cat), 'Talent de carrière pas encore choisi').toBe(50);
    });
  }

  it('trois jets, Nonne prise à la place de Flagellant avec Béni (Sigmar) : aucun bonus', () => {
    const jets = [...FLAGELLANT, { roll: 1, id: 'agitateur' }, { roll: 2, id: 'artisan' }];
    expect(xp(tileen, jets, 'nonne', { id: 'beni', spec: 'sigmar' })).toBe(0);
  });

  it('Nonne tirée directement : le culte est libre, Béni (Sigmar) garde le bonus', () => {
    expect(xp(tileen, [{ roll: 52, id: 'nonne' }], 'nonne', { id: 'beni', spec: 'sigmar' })).toBe(50);
  });

  it.each([
    ['à la place de Flagellant, sans Béni au départ', FLAGELLANT, { id: 'lire-ecrire' }, ['horsDuCulte', undefined, 'horsDuCulte']],
    ['à la place de Flagellant, avec Béni (Sigmar) et sans le bonus : choisie librement', FLAGELLANT, { id: 'beni', spec: 'sigmar' }, ['talentMax', 'talentMax', undefined]],
    ['tirée', [{ roll: 52, id: 'nonne' }], { id: 'lire-ecrire' }, [undefined, undefined, undefined]],
  ] as const)('Nonne %s : le culte borne le Béni et l’Invocation de tout l’avancement', (_, jets, talent, attendu) => {
    const hero = buildHero(avecLesTalents(withCareerTalent(withCareer({ ...tileen, careerRolls: [...jets] }, 'nonne'), talent), cat), idsDeTest, 'h', cat);
    const refus = (id: string, spec: string) => refusDeLaPrise(hero, { id, spec }, cat)?.motif;
    expect([refus('beni', 'sigmar'), refus('beni', 'morr'), refus('invocation', 'sigmar')]).toEqual(attendu);
  });

  it('un Reiklander qui tire Flagellant ne prend pas Nonne à sa place : aucun bonus', () => {
    expect(xp(withSpecies(newDraft(1, cat), 'humains-reiklander'), FLAGELLANT, 'nonne', { id: 'beni', spec: 'myrmidia' })).toBe(0);
  });
});

describe('careerCharKeys (Augmentations de carrière)', () => {
  it('renvoie les Caractéristiques de carrière en clés CharKey (jamais vide pour une carrière réelle)', () => {
    const d = withCareer(draft(), 'soldat');
    const keys = careerCharKeys(d, cat);
    expect(keys.length).toBeGreaterThan(0); // sinon la grille d'allocation est vide → étape infranchissable
    // La donnée EST déjà en abréviations : chaque clé doit être un CharKey valide (régression #566 :
    // un mapping libellé→clé renvoyait `undefined` pour tout → liste vide).
    for (const k of keys) expect(CHAR_KEYS).toContain(k);
    expect(keys).toContain('capacite-de-combat'); // Soldat : Capacité de Combat est de carrière
    expect(keys).toEqual(draftLevel(d, undefined, cat)!.characteristics);
  });
});

describe('validation des étapes', () => {
  it('Caractéristiques : 5 Augmentations et split Destin/Résilience exigés', () => {
    const d = avecLesFaces(draft());
    expect(validateStep(d, 'chars', cat)).toEqual({ motif: 'augmentationsDeCaracteristiques', n: 5, actuel: 0 });
    const ok = readyDraft();
    expect(validateStep(ok, 'chars', cat)).toBeNull();
  });
  it('Caractéristiques : réassignation = permutation stricte des dix jets', () => {
    const d = { ...readyDraft(), charMode: 'reassigne' as const };
    expect(validateStep(d, 'chars', cat)).toBeNull();
    const bad = { ...d, assignment: { ...d.assignment, 'capacite-de-combat': d.assignment['capacite-de-tir'] } };
    expect(validateStep(bad, 'chars', cat)).toEqual({ motif: 'reassignationUnique' });
  });
  it('Compétences : 40 augmentations, max 10, 3+3 compétences d\'espèce, talent choisi', () => {
    const d = readyDraft();
    expect(validateStep(d, 'skills', cat)).toBeNull();
    expect(validateStep({ ...d, skillAdvances: {} }, 'skills', cat)).toEqual({ motif: 'augmentationsDeCarriere', n: 40, actuel: 0 });
    expect(validateStep({ ...d, speciesPlus5: [] }, 'skills', cat)).toEqual({ motif: 'competencesDEspece', plus5: 3, plus3: 3 });
    expect(validateStep({ ...d, careerTalent: undefined }, 'skills', cat)).toEqual({ motif: 'creationInachevee', reste: 'talentDeCarriere' });
  });
});

describe('buildHero — bout en bout', () => {
  it('l’apparence du brouillon passe au héros d’un seul tenant, et (c) draftFromHero la restitue', () => {
    const d = readyDraft();
    const apparence = { sex: 'F' as const };
    const hero = buildHero({ ...d, apparence }, idsDeTest, 'h-apparence', cat);
    expect(hero.appearance).toEqual({ ...apparence, species: especeDApparence(d.speciesId) });
    expect(draftFromHero(hero, 7, cat).apparence).toEqual(apparence);
  });
  it('héros conforme : PX bonus, Augmentations, libellés résolus, désignations posées', () => {
    let d = readyDraft();
    d = { ...d, age: 20, height: 175, yeux: [{ id: 'bleu', colonne: 'humain' }], cheveux: { id: 'brun-clair', colonne: 'humain' } };
    const hero = buildHero(d, idsDeTest, 'h-test', cat);
    expect(hero.xp).toBe(xpTotal(d, cat));
    expect(Object.values(hero.charAdvances ?? {}).reduce((a, b) => a + (b ?? 0), 0)).toBe(5);
    for (const s of hero.skills) expect(`${s.spec ?? ''}`).not.toMatch(/au choix/i);
    expect(hero.details?.age).toBe(20);
    expect(hero.appearance?.species).toBe(especeDApparence(d.speciesId));
    // Le total des dix Caractéristiques = somme du brouillon (transferts +5 de talents possibles).
    const sum = CHAR_KEYS.reduce((a, k) => a + hero.characteristics[k], 0);
    const draftSum = CHAR_KEYS.reduce((a, k) => a + draftChars(d, cat)[k], 0);
    expect(sum).toBeGreaterThanOrEqual(draftSum + 5); // + 5 Augmentations (+ éventuels +5 de talents)
  });
  it('la richesse initiale lit les premières faces tombées, autant que le Statut a de dés, et elles font son montant (LDB 06 l.258-264)', () => {
    const d = readyDraft();
    const { faces, montant } = draftWealth(d, undefined, cat)!;
    const { tier, standing } = draftStatus(d, undefined, cat);
    const { de, unite } = gainDeStatut(tier, standing);
    expect(de.n).toBeGreaterThan(0);
    expect(faces).toEqual(d.facesDeLaBourse.slice(0, de.n));
    expect(draftWealth({ ...d, facesDeLaBourse: faces.slice(1) }, undefined, cat)).toBeNull();
    expect(montant[unite]).toBe(faces.reduce((a, f) => a + f, de.plus ?? 0));
  });
  it('careerSkillEntries : les huit Compétences de départ du Niveau (LDB 06 l.219)', () => {
    const d = readyDraft();
    expect(careerSkillEntries(d, cat).map((c) => c.adresse)).toEqual((draftLevel(d, undefined, cat)?.skills ?? []).map((_, i) => adresseDeCreation.carriereCompetence(i)));
  });
  it.each(['maitre-artisan', 'artiste'])('un ajout de Talent (%s) est hors de la grille des 40 Augmentations (LDB 06 l.219)', (id) => {
    const d = { ...readyDraft(), careerTalent: { id } };
    const adds = careerSkillAdditions(probeHero(d, undefined, undefined, cat), cat);
    expect(adds.length).toBeGreaterThan(0);
    const entries = careerSkillEntries(d, cat);
    for (const a of adds) expect(entries.some((c) => c.adresse === adresseDeCreation.ajout(a.id))).toBe(false);
  });
});

describe('Possessions — emplacement `{wildcard:\'arme\'}` (LDB 06 l.226-267, construct de choix d\'équipement)', () => {
  const WEAPON_SLOT = emplacementsDeDotation(dotationsDuHeros({}, 'pretre-guerrier', undefined, cat), cat).find((e) => e.sorte === 'joker')!.adresse;

  it('trappingChoices (id STABLE) résout l\'emplacement en l\'objet catalogue choisi', () => {
    // Prêtre Guerrier (Novice) : seule carrière du LDB à porter { wildcard: 'arme' } (l.1).
    const d = { ...withCareer(readyDraft(), 'pretre-guerrier'), specChoices: {}, careerTalent: { id: 'obstine' }, trappingChoices: { [WEAPON_SLOT]: 'baton-de-combat' } };
    const hero = buildHero(d, idsDeTest, 'h-weapon', cat);
    expect((hero.items ?? []).some((it) => it.trappingId === 'baton-de-combat')).toBe(true);
    // Sans choix : `resolveTrappingChoices` laisse le `{wildcard}` NON résolu — aucun objet fantôme.
    const noChoice = buildHero({ ...d, trappingChoices: {} }, idsDeTest, 'h-noweapon', cat);
    expect((noChoice.items ?? []).some((it) => it.trappingId === 'baton-de-combat')).toBe(false);
  });

  it('validateStep(\'trappings\') exige la résolution du `{wildcard}` de la carrière', () => {
    const base = { ...withCareer(readyDraft(), 'pretre-guerrier'), specChoices: {}, careerTalent: { id: 'obstine' } };
    expect(validateStep({ ...base, trappingChoices: {} }, 'trappings', cat)).toEqual({ motif: 'optionAChoisir', option: 'Arme (au choix)' });
    expect(validateStep({ ...base, trappingChoices: { [WEAPON_SLOT]: 'baton-de-combat' } }, 'trappings', cat)).toBeNull();
  });

  it('la porte et `buildHero` lisent les MÊMES adresses : dotation de classe puis de niveau, branches comprises', () => {
    const cat = catalogueAvecDotations(catDeBase, CARRIERE_FIXTURE, DOTATIONS_FIXTURE);
    const dot = adresseDeCreation.dotation;
    const d = { ...withCareer(readyDraft(), CARRIERE_FIXTURE), careerTalent: undefined };
    const [classe] = DOTATIONS_FIXTURE.classe;
    const [joker, , branches, , lot, jokerDeGroupe, jokerAAtout] = DOTATIONS_FIXTURE.niveau;
    expect(unresolvedTrappingSlots(d, cat)).toEqual([classe, joker, branches, lot, jokerDeGroupe, jokerAAtout].map((r) => trappingRefLabel(r, cat)));
    const trappingChoices = { [dot([0])]: 1, [dot([0, 1])]: 'solide', [dot([1])]: 'baton-de-combat', [dot([3])]: 0, [dot([3, 0])]: 1, [dot([3, 0, 1])]: 'dague', [dot([5])]: 1, [dot([6])]: 'epee-batarde', [dot([7])]: 'rapiere' };
    expect(unresolvedTrappingSlots({ ...d, trappingChoices }, cat)).toEqual([]);
    const objets = (buildHero({ ...d, trappingChoices }, idsDeTest, 'h-dotations', cat).items ?? []).map((it) => it.trappingId);
    expect(objets).toEqual(expect.arrayContaining(['fleuret', 'baton-de-combat', 'pinceau', 'dague', 'arc', 'fleche', 'epee-batarde', 'rapiere']));
    expect(objets).not.toContain('miroir-a-main');
    expect(objets).not.toContain('grande-hache');
  });

  // LDB 06 l.236, l.256 ; #4053
  it('le héros créé reçoit chaque possession de départ de sa Classe et de son Niveau 1', () => {
    const dotations: { classe: ClassData['trappings']; niveau: CareerLevelData['trappings'] } = {
      classe: [{ id: 'dague' }, { pick: 1, of: [{ id: 'capuchon' }, { id: 'masque' }] }],
      niveau: [{ id: 'robes', spec: 'en lambeaux' }, { id: 'caissette' }, { id: 'eprouvettes' }, { id: 'alambic' }, { id: 'allumette', count: { roll: { n: 1, sides: 10 } } }],
    };
    const cat = catalogueAvecDotations(catDeBase, CARRIERE_FIXTURE, dotations);
    const d = { ...withCareer(readyDraft(), CARRIERE_FIXTURE), careerTalent: undefined };
    expect(unresolvedTrappingSlots(d, cat)).toEqual([trappingRefLabel(dotations.classe[1], cat)]);
    const trappingChoices = { [adresseDeCreation.dotation([1])]: 1 };
    expect(unresolvedTrappingSlots({ ...d, trappingChoices }, cat)).toEqual([]);
    const ALLUMETTES = adresseDeCreation.dotation([6]);
    const sansJet = (buildHero({ ...d, trappingChoices }, idsDeTest, 'h-sans-jet', cat).items ?? []).map((it) => it.trappingId);
    expect(sansJet).not.toContain('allumette');
    const items = buildHero({ ...d, trappingChoices, jetsDesDotations: { [ALLUMETTES]: 4 } }, idsDeTest, 'h-depart', cat).items ?? [];
    const objets = items.map((it) => it.trappingId);
    expect([...new Set(objets)].sort()).toEqual(['alambic', 'allumette', 'caissette', 'dague', 'eprouvettes', 'masque', 'robes']);
    expect(items.find((it) => it.trappingId === 'robes')?.spec).toBe('en lambeaux');
    expect(objets.filter((id) => id === 'allumette')).toHaveLength(4);
  });

  // LDB 06 l.236, l.256 ; #6127
  it('chaque dotation à dés s’offre à son adresse, membre de lot compris : son nombre, sa valeur ou sa somme suit son total', () => {
    const [deUn, deDeux, deTrois] = [1, 2, 3].map((n) => ({ n, sides: 10 }));
    const niveau: CareerLevelData['trappings'] = [
      { id: 'dague' },
      { id: 'caissette', value: { monnaie: 'gold', count: { roll: deUn } } },
      { pick: 1, of: [{ id: 'masque' }, { lot: [{ id: 'arc' }, { id: 'fleche', count: { roll: deDeux } }] }] },
      { monnaie: 'gold', count: { roll: deTrois } },
    ];
    const cat = catalogueAvecDotations(catDeBase, CARRIERE_FIXTURE, { classe: [], niveau });
    const dot = adresseDeCreation.dotation;
    const base = { ...withCareer(readyDraft(), CARRIERE_FIXTURE), careerTalent: undefined };
    expect(desDesDotations(base, cat).map(({ adresse, de }) => [adresse, de])).toEqual([[dot([1]), deUn], [dot([3]), deTrois]]);
    const d = { ...base, trappingChoices: { [dot([2])]: 1 } };
    expect(desDesDotations(d, cat).map(({ adresse, de }) => [adresse, de])).toEqual([[dot([1]), deUn], [dot([2, 1, 1]), deDeux], [dot([3]), deTrois]]);
    const possessions = (jetsDesDotations: CreatorDraft['jetsDesDotations']) => {
      const h = buildHero({ ...d, jetsDesDotations }, idsDeTest, 'h-des', cat);
      const de = (id: string) => (h.items ?? []).filter((it) => it.trappingId === id);
      return { caissette: de('caissette').map((it) => it.valeurDeMarche?.gold), fleches: de('fleche').map((it) => it.qty), bourse: bourseOf(h).gold };
    };
    expect(possessions(undefined)).toEqual({ caissette: [], fleches: [], bourse: 0 });
    expect(possessions({ [dot([1])]: 7, [dot([2, 1, 1])]: 12, [dot([3])]: 21 })).toEqual({ caissette: [7], fleches: [12], bourse: 21 });
  });

  it('trancher de nouveau un emplacement « ou » vide le total de la branche quittée ; les autres totaux restent, comme au même choix', () => {
    const dot = adresseDeCreation.dotation;
    const des = (n: number) => ({ roll: { n, sides: 10 } });
    const niveau: CareerLevelData['trappings'] = [
      { id: 'allumette', count: des(1) },
      { pick: 1, of: [{ id: 'fleche', count: des(1) }, { lot: [{ id: 'arc' }, { id: 'fleche', count: des(2) }] }] },
    ];
    const cat = catalogueAvecDotations(catDeBase, CARRIERE_FIXTURE, { classe: [], niveau });
    const branche = withTrappingChoice(withCareer(readyDraft(), CARRIERE_FIXTURE), dot([1]), 0, cat);
    const d = { ...branche, jetsDesDotations: { [dot([0])]: 4, [dot([1, 0])]: 7 } };
    expect(ilManqueUnDe(d, 1, cat)).toBe(false);
    expect(withTrappingChoice(d, dot([1]), 0, cat).jetsDesDotations).toEqual(d.jetsDesDotations);
    const lot = withTrappingChoice(d, dot([1]), 1, cat);
    expect([lot.jetsDesDotations, ilManqueUnDe(lot, 1, cat)]).toEqual([{ [dot([0])]: 4 }, true]);
    expect(withTrappingChoice(lot, dot([1]), 0, cat).jetsDesDotations, 'le total quitté ne revient pas').toEqual({ [dot([0])]: 4 });
  });

  it('changer de carrière garde les faces de la bourse : le Statut suivant lit les siennes, il n’en manque que le reste (LDB 06 l.258-264)', () => {
    const soldat = { ...withCareer(readyDraft(), 'soldat'), facesDeLaBourse: [7] };
    expect(draftWealth(soldat, 1, cat)).toEqual({ faces: [7], montant: { gold: 0, silver: 7, brass: 0 } });
    const duelliste = withCareer(soldat, 'duelliste');
    expect([duelliste.facesDeLaBourse, draftWealth(duelliste, 1, cat), validateStep(duelliste, 'trappings', cat)]).toEqual([[7], null, { motif: 'creationInachevee', reste: 'bourse' }]);
    expect(draftWealth({ ...duelliste, facesDeLaBourse: [7, 2, 10] }, 1, cat)!.montant.silver).toBe(19);
    expect(draftWealth(withCareer(duelliste, 'soldat'), 1, cat)!.faces).toEqual([7]);
  });

  it('un Statut sans dé (Or) n’exige que les dés de ses dotations ; sans dé attendu, rien (LDB 06 l.236, l.262)', () => {
    const noble = { ...withCareer(readyDraft(), 'noble'), facesDeLaBourse: [] };
    const [{ adresse, de }] = desDesDotations(noble, cat);
    expect([draftWealth(noble, 1, cat), de, ilManqueUnDe(noble, 1, cat)]).toEqual([{ faces: [], montant: { gold: 1, silver: 0, brass: 0 } }, { n: 3, sides: 10 }, true]);
    expect(ilManqueUnDe({ ...noble, jetsDesDotations: { [adresse]: 16 } }, 1, cat)).toBe(false);
  });

  it('changer de carrière vide les totaux de dés de l’ancienne', () => {
    const d = { ...withCareer(readyDraft(), CARRIERE_FIXTURE), jetsDesDotations: { [adresseDeCreation.dotation([0])]: 3 } };
    expect(withCareer(d, 'soldat').jetsDesDotations).toBeUndefined();
  });
});

describe('Magie mineure à la création (LDB 10 l.711) — BFM sorts inclus au Talent', () => {
  /** Brouillon Sorcier valide (Niveau 1 : talent « Magie mineure » choisissable). */
  function sorcererDraft() {
    const base = withCareer(readyDraft(), 'sorcier');
    return {
      ...base,
      charAdvancesAlloc: { 'force-mentale': 5 },
      ...carrierePrete(base),
      careerTalent: { id: 'magie-mineure' },
    };
  }
  const minorsOf = (n: number) => spells.filter((s) => s.ecole === 'Magie mineure').slice(0, n).map((s) => s.id);

  it('quota = BFM final ; l\'étape 4 exige EXACTEMENT ce nombre de sorts', () => {
    const d = sorcererDraft();
    const quota = choixDeSortsDuBrouillon(d, cat)[0].quota;
    expect(quota).toBeGreaterThan(0);
    expect(validateStep(d, 'skills', cat)).toEqual({ motif: 'sortsAChoisir', liste: 'Magie mineure', n: quota, actuel: 0 });
    expect(validateStep({ ...d, sortsChoisis: minorsOf(quota) }, 'skills', cat)).toBeNull();
    expect(validateStep({ ...d, sortsChoisis: minorsOf(quota - 1) }, 'skills', cat)).toEqual({ motif: 'sortsAChoisir', liste: 'Magie mineure', n: quota, actuel: quota - 1 });
  });

  it('buildHero mémorise les sorts choisis (0 PX — inclus au Talent)', () => {
    const d = sorcererDraft();
    const picks = minorsOf(choixDeSortsDuBrouillon(d, cat)[0].quota);
    const hero = buildHero({ ...d, sortsChoisis: picks }, idsDeTest, 'h-petty', cat);
    for (const m of picks) expect(hero.spells).toContain(m);
    expect(hero.xp).toBe(xpTotal(d, cat)); // rien payé
  });

  it('quota du brouillon = quota du héros bâti, sous chaque signe astral (ADE II 18 l.11 ; LDB 10 l.711)', () => {
    for (const { id } of stars) for (let fm = 0; fm < 10; fm++) {
      const d = { ...withStar(sorcererDraft(), id), charAdvancesAlloc: { 'force-mentale': fm } };
      const hero = buildHero({ ...d, sortsChoisis: [...choixDeSortsDuBrouillon(d, cat)[0].offerts] }, idsDeTest, 'h-petty', cat);
      expect(hero.spells, `${id}, FM +${fm}`).toHaveLength(choixDeSortsDuBrouillon(d, cat)[0].quota);
    }
  });

  it('sans le Talent : quota 0, aucune exigence à l\'étape 4', () => {
    expect(choixDeSortsDuBrouillon(readyDraft(), cat)).toEqual([]);
    expect(validateStep(readyDraft(), 'skills', cat)).toBeNull();
  });

  /** Talent « +5 FM » (Imperturbable, LDB 10) au quota : verrouille la source UNIQUE des +5 de
   *  talent (`caracDeProfil`, jamais une relecture à la main).
   *  Humains (Tiléens) portent le choix « Imperturbable ou Affable » (Affable = Sociabilité, témoin
   *  neutre) ; BFM figé en `repartition` pour franchir la décade sans dépendre du tirage. */
  it('talent « +5 FM » (Imperturbable) : quota supérieur au témoin sans bonus de FM', () => {
    const tileenSorcererDraft = (talentPick: 'imperturbable' | 'affable') => {
      const base = withCareer(withSpecies(newDraft(4321, cat), 'humains-tileens'), 'sorcier');
      const sp = draftSpecies(base, cat)!;
      const speciesTalentChoices: CreatorDraft['speciesTalentChoices'] = {};
      for (const { adresse, options } of speciesTalentChoiceEntries(base, cat)) {
        speciesTalentChoices[adresse] = options.find((o) => 'id' in o && o.id === talentPick) ?? options[0];
      }
      return {
        ...base,
        charMode: 'repartition' as const,
        pointBuy: { ...base.pointBuy, 'force-mentale': 7 }, // base 20 + 7 = 27 (bonus 2), à la frontière de décade
        speciesPlus5: speciesSkillDefaults(sp, undefined, undefined, cat).plus5,
        speciesPlus3: speciesSkillDefaults(sp, undefined, undefined, cat).plus3,
        speciesTalentChoices,
        ...carrierePrete(base),
        careerTalent: { id: 'magie-mineure' },
      };
    };
    const withImperturbable = choixDeSortsDuBrouillon(tileenSorcererDraft('imperturbable'), cat)[0].quota;
    const withoutFmBonus = choixDeSortsDuBrouillon(tileenSorcererDraft('affable'), cat)[0].quota;
    expect(withImperturbable).toBe(withoutFmBonus + 1);
  });
});

describe('signe astral (ADE II 18) — étape, tirage, PX et effet', () => {
  it('stepIds insère « star » juste après « chars » (règle activée par défaut)', () => {
    const ids = stepIds(newDraft(1, cat), cat);
    expect(ids).toContain('star');
    expect(ids.indexOf('star')).toBe(ids.indexOf('chars') + 1);
  });

  it('avecLeJetDuSigne : le signe du jet donné, gardé ; une rangée à variantes se lit à son sous-jet (ADE II 18 l.9-36)', () => {
    const d = avecLeJetDuSigne(draft(), 1, undefined, cat);
    expect([d.starRoll, d.star, d.starRollValue]).toEqual([stars.find((s) => s.min <= 1 && 1 <= s.max)!.id, d.starRoll, 1]);
    expect(avecLeJetDuSigne(draft(), 100, 10, cat).star).toBe('l-etoile-du-sorcier-sorcier');
  });

  it('starXp : +25 si le tirage est gardé, 0 si choix libre (ADE II 18 l.9)', () => {
    const rolled = avecLeJetDuSigne(draft(), 1, undefined, cat);
    expect(starXp(rolled, cat)).toBe(25);
    const other = stars.find((s) => s.id !== rolled.starRoll)!.id;
    expect(starXp({ ...rolled, star: other }, cat)).toBe(0);
    expect(starXp(draft(), cat)).toBe(0); // aucun tirage
  });

  it('l’ascendant et chaque Demeure céleste prennent la rangée imprimée de leur jet, sans sous-tirage ni toucher au signe astral (ADE II 20 l.90, l.108)', () => {
    const rangee = (jet: number) => stars.find((s) => !s.sub && s.min <= jet && jet <= s.max)!.id;
    const signe = avecLeJetDuSigne(draft(), 1, undefined, cat);
    const d = celestialHouses.reduce((x, h, i) => avecLeJetDeLAstre(x, { demeure: h.id }, 20 * i + 1, cat), avecLeJetDeLAstre(signe, 'ascendant', 100, cat));
    expect(astrologieTiree(d)).toBe(true);
    expect([d.star, d.starRoll, d.ascendant]).toEqual([signe.star, signe.starRoll, rangee(100)]);
    expect(stars.find((s) => s.id === d.ascendant)!.sub, 'la rangée, jamais une variante').toBeUndefined();
    expect(d.dwellings).toEqual(celestialHouses.map((h, i) => ({ house: h.id, sign: rangee(20 * i + 1) })));
    expect(avecLeJetDeLAstre(d, { demeure: celestialHouses[0]!.id }, 1, cat).dwellings!.length, 'une demeure retirée se remplace').toBe(celestialHouses.length);
  });

  it('buildHero applique les ±carac du signe aux attributs de départ', () => {
    const base = readyDraft();
    const a = buildHero(base, idsDeTest, 'h-nostar', cat);
    const b = buildHero({ ...base, star: 'wymund-l-anachorete' }, idsDeTest, 'h-star', cat); // id ; +2 Soc, +2 I, -3 Int
    expect(b.characteristics.sociabilite - a.characteristics.sociabilite).toBe(2);
    expect(b.characteristics.initiative - a.characteristics.initiative).toBe(2);
    expect(b.characteristics.intelligence - a.characteristics.intelligence).toBe(-3);
    expect(b.star).toBe('wymund-l-anachorete');
  });
});

/** Un choix « A ou B » de Talent d'espèce se keye par l'ADRESSE de son entrée dans `sp.talents`, jamais par
 *  un libellé (#1923) : renommer une option ne déprend aucun brouillon écrit. */
describe('clés des choix de Talents d’espèce : l’adresse de l’entrée', () => {
  it('chaque entrée « A ou B » de chaque espèce est adressée par son rang dans `sp.talents`', () => {
    for (const sp of allSpecies) {
      const attendues = sp.talents.flatMap((a, i) => ('of' in a ? [adresseDeCreation.especeTalent(i)] : []));
      expect(speciesTalentChoiceEntries(withSpecies(newDraft(7, cat), sp.id), cat).map((e) => e.adresse)).toEqual(attendues);
    }
  });
});

describe('5b — un joker de carrière sur une Compétence déjà tenue (LDB 06 l.219)', () => {
  it('le bandeau nomme le refus `refus.takenByOther`, que la sélection n\'offre plus', () => {
    const d = withCareer(withSpecies(newDraft(1, cat), 'humains-reiklander'), 'gladiateur');
    const joker = careerSkillEntries(d, cat).find((c) => c.ref.choix != null)!;
    expect(joker.libre('bagarre')).toBe(false);
    const pris = { ...d, specChoices: { [joker.adresse]: 'bagarre' } };
    expect(refusDuSousEcran(pris, 'career', cat)).toEqual({ motif: 'competencePrise', competence: { id: 'corps-a-corps', spec: 'bagarre' }, raison: { motif: 'takenByOther' } });
  });
});
