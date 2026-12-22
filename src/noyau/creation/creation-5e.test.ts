/**
 * La procédure de création du livre de base 5e (règle `creation-5e`), jouée par le brouillon : clé posée à l'ouverture,
 * espèces et listes du CRB, gains des premiers tirages, méthodes de Caractéristiques, Augmentations de +5 et leur
 * plafond, héros construit. CRB 005-016
 */
import { adresseDeCreation } from '../../engine/adresseDeCreation';
import { describe, it, expect } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { fortuneMax } from '../../engine/talentEffects';
import { casesDuNiveau } from '../../engine/casesDeCarriere';
import { groupesDe } from '../../engine/groups';
import { blessuresSurLeProfil } from '../../engine/combattantDeTest.testkit';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';
import type { CharKey, Combatant } from '../../engine/types';
import {
  newDraft, stepIds, especesOffertes, draftSpecies, avecLeJetDEspece, avecLeJetDeCarriere, caracteristiquesARelancer, withSpecies, withCareer,
  desDesDotations, dotationsDuBrouillon, withCharMode, withCompteur, withDotationDuNiveauSuivant, withSpeciesSkillTier, gainDEspece, gainDeCarriere, gainDeLaMethode, ohFickleFate,
  bornesDuCompteur, repartition, careerSkillEntries, careerCharKeys, validateStep, buildHero, draftWealth, draftChars, speciesSkillRefs, historiqueDuHeros,
  type CreatorDraft,
} from './brouillon';
import { avecLesFaces, avecLesJets, brouillonAuxJets } from './remplir.testkit';
import { apresLeGeste, rubriquesDeLaPage } from './vueDeLaCreation';

const livre = livreDe(catalogueDuBanc());
const catDeBase = catalogueDeTest(livre);
const cat5e = catalogueDeTest({ ...livre, regles: { 'creation-5e': true } });
const cat = cat5e;
const especesCrb = collectionDuCatalogue('especesCrb', cat);

/** Un brouillon ouvert sous la règle `creation-5e`. */
const brouillon5e = (seed: number): CreatorDraft => newDraft(seed, cat5e);
/** Le premier jet de carrière d'un Humain qui donne le Garde. LDB 05 l.214-299 */
const GARDE = 28;
/** Le jet du Tableau des Races aléatoires qui désigne le Halfling. LDB 04 l.93-101 */
const JET_HALFLING = 92;
/** Le brouillon de graine `seed`, l'espèce tirée au jet `jet` (l'Humain par défaut), puis la carrière tirée au jet
 *  `carriere`. */
const tire = (seed: number, carriere: number, jet = 1, cat = cat5e) => avecLeJetDeCarriere(avecLeJetDEspece(brouillon5e(seed), jet, cat), carriere, cat);
const humainGarde = (): CreatorDraft => withCareer(withSpecies(brouillon5e(1), 'humains-reiklander'), 'garde');

describe('clé de la procédure', () => {
  it('posée à l’ouverture depuis la règle, gardée quand la règle change ensuite', () => {
    const d = brouillon5e(1);
    expect(d.procedure).toBe('5e');
    expect(newDraft(1, catDeBase).procedure).toBe('4e');
    expect(stepIds(d, cat)).toEqual(['species', 'career', 'chars', 'skills', 'trappings', 'details', 'presentation']); // CRB 005 l.11-18
  });

  it('les espèces offertes sont les cinq du CRB, listes du CRB (CRB 006 l.5 ; CRB 010 l.59-63)', () => {
    expect(especesOffertes(brouillon5e(1), cat).map((s) => s.id)).toEqual(['humains-reiklander', 'nains', 'halflings', 'hauts-elfes', 'elfes-sylvains']);
    const halfling = draftSpecies(withSpecies(brouillon5e(1), 'halflings'), cat)!;
    expect(halfling.baseChar.initiative).toBe(40); // CRB 015 l.22
    expect(halfling.talents.some((t) => 'id' in t && t.id === 'petit')).toBe(false);
  });
});

describe('premiers tirages gardés', () => {
  it('espèce gardée : +1 Fortune (CRB 006 l.7)', () => {
    const d = tire(7, GARDE);
    expect(d.speciesId).toBe('humains-reiklander');
    expect(gainDEspece(d)).toEqual({ fortune: 1 });
    expect(gainDEspece(withSpecies(d, 'nains'))).toEqual({});
  });

  it('premier jet de carrière gardé : 2 dotations du niveau 2, chacune cochée ; trois jets : 1 (CRB 013 l.11-15)', () => {
    let d = tire(7, GARDE);
    expect(d.careerId).toBe('garde');
    expect(gainDeCarriere(d, cat)).toEqual({ dotations: 2 });
    d = withDotationDuNiveauSuivant(withDotationDuNiveauSuivant(d, 2, cat), 4, cat);
    expect(withDotationDuNiveauSuivant(d, 0, cat)).toBe(d);
    expect(validateStep(d, 'career', cat)).toBeNull();
    const h = buildHero(brouillonAuxJets(d, 'presentation', cat), idsDeTest, 'garde', cat);
    expect(h.casesDeCarriere?.garde?.[1]?.dotations).toEqual(['cotte-de-mailles', 'lance']);
    expect(casesDuNiveau(h, 'garde', 1)).toBe(2);
    expect((h.items ?? []).map((i) => i.trappingId)).toEqual(expect.arrayContaining(['cotte-de-mailles', 'lance']));
    const troisJets = avecLeJetDeCarriere(avecLeJetDeCarriere(d, 1, cat), 2, cat);
    expect(troisJets.careerRolls).toHaveLength(3);
    expect(validateStep(troisJets, 'career', cat)).toEqual({ motif: 'dotationsDuNiveauSuivant', n: 1, actuel: 2 });
  });

  it('règle carrieres-crb : la Carrière du CRB prise à la place de la jumelle tirée garde le gain du jet (CRB 013 l.9-11)', () => {
    const cat = catalogueDeTest({ ...livre, regles: { 'creation-5e': true, 'carrieres-crb': true } });
    const d = withCareer(tire(7, GARDE, 1, cat), 'garde-5e');
    expect(gainDeCarriere(d, cat)).toEqual({ dotations: 2 });
    expect(ohFickleFate(avecLesFaces(d), cat)).toBe(1);
    expect(gainDeCarriere(withCareer(d, 'soldat-5e'), cat)).toEqual({});
  });

  it('Oh Fickle Fate : +1 Destin quand espèce, carrière et caractéristiques gardent leur premier tirage, méthode A seule (CRB 016 l.69 ; CRB 014 l.5)', () => {
    const d = avecLesFaces(tire(7, GARDE));
    expect(ohFickleFate(d, cat)).toBe(1);
    expect(ohFickleFate(withCharMode(d, 'reassigne'), cat)).toBe(0);
    expect(ohFickleFate(caracteristiquesARelancer(d), cat)).toBe(0);
    expect(ohFickleFate(withSpecies(d, 'nains'), cat)).toBe(0);
    const h = buildHero(brouillonAuxJets(d, 'presentation', cat), idsDeTest, 'garde', cat);
    const humain = especesCrb.find((e) => e.id === 'humains-reiklander')!;
    expect(h.fate).toBe(humain.fate + 1);
    expect(h.fortuneDeBase).toBe(humain.fortune + 1);
  });
});

describe('les dotations du niveau 2 retenues se rendent (CRB 013 l.11-15)', () => {
  const catCrb = catalogueDeTest({ ...livre, regles: { 'creation-5e': true, 'carrieres-crb': true } });

  it('le quota tombé à 0 par un changement d’espèce ou un quatrième jet, le choix reste offert pour les rendre, sans en offrir de neuve', () => {
    const jet = { roll: 1, id: 'colporteur-5e' };
    const d = [0, 1].reduce((b, i) => withDotationDuNiveauSuivant(b, i, catCrb), { ...withCareer(withSpecies(newDraft(3, catCrb), 'humains-reiklander'), jet.id), careerRolls: [jet] });
    for (const sansGain of [withSpecies(d, 'halflings'), { ...d, careerRolls: [jet, jet, jet, jet] }]) {
      let cur: CreatorDraft = sansGain;
      const options = () => rubriquesDeLaPage(cur, 'career', {}, catCrb).flatMap((r) => (r.genre === 'choix' && r.id === 'dotationsDuNiveauSuivant' ? r.options : []));
      expect(validateStep(cur, 'career', catCrb)).toEqual({ motif: 'dotationsDuNiveauSuivant', n: 0, actuel: 2 });
      expect(options().map((o) => [o.choisie, o.refus === null])).toEqual(options().map((_, i) => (i < 2 ? [true, true] : [false, false])));
      for (let o = options().find((x) => x.choisie); o; o = options().find((x) => x.choisie)) cur = apresLeGeste(cur, o.geste, catCrb);
      expect([cur.dotationsDuNiveauSuivant, validateStep(cur, 'career', catCrb), options()]).toEqual([[], null, []]);
    }
  });
});

describe('caractéristiques (CRB 014 l.5-21)', () => {
  it('A : +6, B : +3, C : rien, ajoutés à la base et jamais aux Augmentations', () => {
    const d = avecLesFaces(humainGarde());
    expect(gainDeLaMethode(d, 'tire', cat)).toEqual({ bonusDeCarriere: 6 });
    expect(gainDeLaMethode(d, 'reassigne', cat)).toEqual({ bonusDeCarriere: 3 });
    expect(gainDeLaMethode(d, 'repartition', cat)).toEqual({});
    expect(gainDeLaMethode(caracteristiquesARelancer(d), 'tire', cat)).toEqual({});
    expect(repartition(d, 'augmentation', cat)).toEqual({ total: 0, quota: 6 });
    const [k] = careerCharKeys(d, cat) as CharKey[];
    const alloue = withCompteur(d, { genre: 'augmentation', k }, 6, cat);
    expect(validateStep(alloue, 'chars', cat)).toBeNull();
    expect(validateStep(d, 'chars', cat)).toBeNull(); // CRB 014 l.11 « up to »
    expect(validateStep(withCharMode(alloue, 'reassigne'), 'chars', cat)).toEqual({ motif: 'bonusDeCaracteristiques', n: 3, actuel: 6 });
    const h = buildHero(brouillonAuxJets(alloue, 'presentation', cat), idsDeTest, 'x', cat);
    expect(h.charAdvances).toEqual({});
    expect(h.characteristics[k]).toBe(draftChars(alloue, cat)[k] + 6);
  });

  it('C : 100 points de 4 à 16 (CRB 014 l.17)', () => {
    const d = withCharMode(humainGarde(), 'repartition');
    expect(bornesDuCompteur(d, { genre: 'points', k: 'force' }, cat)).toEqual({ min: 4, max: 16 });
    expect(withCompteur(d, { genre: 'points', k: 'force' }, 17, cat)).toBe(d);
    expect(repartition(d, 'augmentation', cat).quota).toBe(0);
  });
});

describe('compétences (CRB 015 l.7-29 ; CRB 008 l.55-59)', () => {
  it('8 Augmentations de +5, au plus 3 par Compétence, espèce comprise', () => {
    const d = humainGarde();
    expect(repartition(d, 'competence', cat)).toEqual({ total: 0, quota: 40 });
    const [c] = careerSkillEntries(d, cat);
    expect(bornesDuCompteur(d, { genre: 'competence', cle: c.cle }, cat)).toEqual({ min: 0, max: 15 });
    expect(withCompteur(d, { genre: 'competence', cle: c.cle }, 7, cat)).toBe(d);
    const espece = speciesSkillRefs(d, cat).find((r) => careerSkillEntries(d, cat).some((e) => e.designee?.id === r.id && e.designee.spec === r.spec))!;
    const avecEspece = withSpeciesSkillTier(d, espece, 5, cat);
    const partagee = careerSkillEntries(avecEspece, cat).find((e) => e.designee?.id === espece.id)!;
    expect(bornesDuCompteur(avecEspece, { genre: 'competence', cle: partagee.cle }, cat).max).toBe(10);
  });

  it('5 Compétences d’espèce à +5, aucune à +3', () => {
    const d = humainGarde();
    const [r] = speciesSkillRefs(d, cat);
    expect(withSpeciesSkillTier(d, r, 3, cat)).toEqual(d);
    expect(validateStep(brouillonAuxJets(d, 'skills', cat), 'skills', cat)).toBeNull();
  });

  it('un compteur de carrière hors du pas de 5 est refusé à la construction', () => {
    const d = brouillonAuxJets(humainGarde(), 'presentation', cat);
    const [c] = careerSkillEntries(d, cat);
    expect(() => buildHero({ ...d, skillAdvances: { ...d.skillAdvances, [c.cle]: 3 } }, idsDeTest, 'x', cat)).toThrow(/pas de 5/);
  });
});

describe('héros construit', () => {
  it('progression 5e, Destin et Fortune du CRB, ni Résilience ni Détermination, langue à +30, aucun PX', () => {
    const h = buildHero(brouillonAuxJets(humainGarde(), 'presentation', cat), idsDeTest, 'x', cat);
    expect(h.progression).toBe('5e');
    expect(h.fate).toBe(4); // CRB 008 l.67
    expect(h.fortuneDeBase).toBe(3); // CRB 008 l.71
    expect(h.fortune).toBe(fortuneMax(h, cat));
    expect('resilience' in h).toBe(false);
    expect('resolve' in h).toBe(false);
    expect(h.skills.find((s) => s.id === 'langue' && s.spec === 'reikspiel')?.advances).toBe(30); // CRB 008 l.55
    expect(h.xp).toBe(0);
  });

  it('richesse : terme fixe plus les dés du Standing (CRB 016 l.15-21)', () => {
    const d = { ...humainGarde(), facesDeLaBourse: [7, 9] };
    expect(draftWealth(d, undefined, cat)).toEqual({ faces: [7], montant: { gold: 0, silver: 17, brass: 0 } });
  });
});

describe('dotations du niveau 2 rendues (CRB 013 l.11-15)', () => {
  const dot = adresseDeCreation.dotation;
  const colporteur = (retenues: number[]): CreatorDraft => ({ ...withCareer(withSpecies(brouillon5e(1), 'humains-reiklander'), 'colporteur-5e'), careerRolls: [{ roll: 1, id: 'colporteur-5e' }], dotationsDuNiveauSuivant: retenues });
  const rang = dotationsDuBrouillon(colporteur([]), cat).length;
  /** Au niveau 2 : 0, un emplacement « ou » ; 2, une dotation à dés. */
  const adresses = (d: CreatorDraft) => desDesDotations(d, cat).map((x) => x.adresse);

  it('témoin : la dotation à dés retenue après l’emplacement « ou » change d’adresse quand il se rend', () => {
    expect(adresses(colporteur([0, 2]))).toContain(dot([rang + 1]));
    expect(adresses(colporteur([2]))).toContain(dot([rang]));
  });

  it('rendue, une dotation emporte ses choix et ses totaux ; ceux des dotations retenues après elle passent à leur nouvelle adresse, les autres restent', () => {
    const [commune] = adresses(colporteur([]));
    const d = { ...colporteur([0, 2]), trappingChoices: { [dot([rang])]: 1 }, jetsDesDotations: { [commune]: 12, [dot([rang + 1])]: 88 } };
    const sansOu = withDotationDuNiveauSuivant(d, 0, cat);
    expect([sansOu.dotationsDuNiveauSuivant, sansOu.trappingChoices, sansOu.jetsDesDotations]).toEqual([[2], {}, { [commune]: 12, [dot([rang])]: 88 }]);
    const inverse = { ...colporteur([2, 0]), trappingChoices: { [dot([rang + 1])]: 1, [dot([rang + 1, 1])]: 'imbrique' }, jetsDesDotations: { [commune]: 12, [dot([rang])]: 88 } };
    const sansDes = withDotationDuNiveauSuivant(inverse, 2, cat);
    expect([sansDes.dotationsDuNiveauSuivant, sansDes.trappingChoices, sansDes.jetsDesDotations]).toEqual([[0], { [dot([rang])]: 1, [dot([rang, 1])]: 'imbrique' }, { [commune]: 12 }]);
    const derniere = withDotationDuNiveauSuivant(d, 2, cat);
    expect([derniere.trappingChoices, derniere.jetsDesDotations], 'la dernière rendue ne déplace rien').toEqual([{ [dot([rang])]: 1 }, { [commune]: 12 }]);
  });
});

/** Ce que la création produit. */
function empreinte(h: Combatant) {
  return blessuresSurLeProfil({
    species: h.species,
    career: h.career,
    progression: h.progression,
    characteristics: h.characteristics,
    charAdvances: h.charAdvances,
    talents: h.talents,
    skills: h.skills,
    items: (h.items ?? []).map((i) => i.trappingId ?? i.label),
    wounds: h.wounds,
    fate: h.fate,
    fortuneDeBase: h.fortuneDeBase,
    fortune: h.fortune,
    xp: h.xp,
    size: h.size,
    groups: groupesDe(h, cat),
    casesDeCarriere: h.casesDeCarriere,
  });
}

/** Témoins de la procédure 5e : tous les premiers tirages gardés et deux dotations du niveau 2 ; un Halfling tiré aux
 *  Talents aléatoires du CRB, jets réassignés ; un Nain choisi, 100 points répartis. */
const TEMOINS: Record<string, () => CreatorDraft> = {
  'premiers tirages gardés, deux dotations du niveau 2': () => withDotationDuNiveauSuivant(withDotationDuNiveauSuivant(avecLesFaces(tire(7, GARDE)), 0, cat), 3, cat),
  'Halfling, jets réassignés': () => withCharMode(avecLesJets(tire(5, 32 /* Soldat */, JET_HALFLING), [12, 7, 15, 9, 18, 4, 11, 16, 6, 13]), 'reassigne'),
  'Nain choisi, 100 points': () => withCharMode(withCareer(withSpecies(brouillon5e(9), 'nains'), 'mineur'), 'repartition'),
};

describe('historique du héros 5e', () => {
  it('ni Motivation ni Ambition en texte libre, sur le héros bâti comme au brouillon rouvert (CRB 116 l.35 ; MyEdO/game#7315)', () => {
    const d = { ...brouillonAuxJets(humainGarde(), 'presentation', cat), motivation: 'Foi', ambitionShort: 'Survivre', ambitionLong: 'Régner' };
    const h = buildHero(d, idsDeTest, 'x', cat);
    expect({ motivation: h.motivation, ambitionShort: h.details?.ambitionShort, ambitionLong: h.details?.ambitionLong })
      .toEqual({ motivation: undefined, ambitionShort: undefined, ambitionLong: undefined });
    expect(historiqueDuHeros({ ...h, motivation: 'Foi', details: { ...h.details, ambitionShort: 'Survivre', ambitionLong: 'Régner' } }))
      .toEqual({ motivation: '', ambitionShort: '', ambitionLong: '' });
  });
});

describe('création 5e — golden', () => {
  it('les témoins de la procédure 5e', async () => {
    const out = Object.fromEntries(Object.entries(TEMOINS).map(([nom, d]) => [nom, empreinte(buildHero(brouillonAuxJets(d(), 'presentation', cat), idsDeTest, 'temoin', cat))]));
    await expect(JSON.stringify(out, null, 1)).toMatchFileSnapshot('./__golden__/temoins-5e.json');
  });
});
