import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { Combatant } from '../../engine/types';
import { createHero, competencesDeCarriere, fluxDeCreation, repartitionDeCarriere, valeursDeLaCreation } from '../../engine/character';
import { rollDice } from '../../engine/dice';
import { levelsForCareer } from '../../data/schemas/catalogue/porteurs';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../banc.testkit';
import { adresseDeCreation } from '../../engine/adresseDeCreation';
import { groupesDe } from '../../engine/groups';
import { newDraft, withSpecies, withCareer, type CreatorDraft } from './tiragesDuBrouillon';
import {
  withSpeciesSkillDefaults,
  withRandomTalentSpec,
  specialisationsLibres,
  tiragesSansUtilisation,
  desDesDotations,
  careerSkillEntries,
  evenCareerSkillAdvances,
} from './brouillon';
import { buildHero, careerAdvTotal } from './choixDuBrouillon';
import { blessuresSurLeProfil } from '../../engine/combattantDeTest.testkit';
import { avecLesFaces, avecLesTalents } from './remplir.testkit';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
const firstLevel = (id: string) => levelsForCareer(id, cat)[0];

/** Ce que la création produit — la forme des choix (clés, désignations) n'y figure pas : seules leurs
 *  conséquences sur le héros. */
function empreinte(h: Combatant) {
  return blessuresSurLeProfil({
    id: h.id,
    species: h.species,
    career: h.career,
    characteristics: h.characteristics,
    charAdvances: h.charAdvances,
    talents: h.talents,
    skills: h.skills,
    spells: h.spells ?? [],
    items: (h.items ?? []).map((i) => i.trappingId ?? i.label),
    wounds: h.wounds,
    fate: h.fate,
    resilience: h.resilience,
    xp: h.xp,
    size: h.size,
    groups: groupesDe(h, cat),
    designations: Object.fromEntries(Object.entries(h.careerSlotChoices ?? {}).map(([c, m]) => [c, Object.values(m).sort()])),
  });
}

/** Un témoin sans `skillAdvances` porte la répartition par défaut (`evenCareerSkillAdvances`), sans Compétences
 *  d'espèce celles par défaut (`withSpeciesSkillDefaults`), chaque Talent tiré l'utilisation que son tirage désigne
 *  (`withRandomTalentSpec`), et les dés de ses dotations leurs totaux au flux `possessions` de la graine. */
const brouillon = (seed: number, speciesId: string, careerId: string, choix: Partial<CreatorDraft>): CreatorDraft => {
  const pose: CreatorDraft = avecLesTalents({ ...avecLesFaces(withCareer(withSpecies(newDraft(seed, cat), speciesId), careerId)), label: 'Témoin', ...choix }, cat);
  const tires = tiragesSansUtilisation(pose, cat).reduce((b, x) => {
    const flux = fluxDeCreation(seed, 'talents', x.adresse, x.rang);
    rollDice(x.de, flux);
    const libres = specialisationsLibres(b, x.adresse, cat);
    return withRandomTalentSpec(b, x.adresse, libres[flux.int(0, libres.length - 1)]);
  }, pose);
  const d = choix.speciesPlus5 ? tires : withSpeciesSkillDefaults(tires, cat);
  const flux = fluxDeCreation(seed, 'possessions');
  const dote = { ...d, jetsDesDotations: Object.fromEntries(desDesDotations(d, cat).map(({ adresse, de }) => [adresse, rollDice(de, flux)])) };
  return choix.skillAdvances ? dote : { ...dote, skillAdvances: evenCareerSkillAdvances(dote, cat) };
};

/** Témoins du créateur : un choix « A ou B » d'espèce, un joker de Métier partagé espèce × carrière,
 *  Maître artisan (ajout de Compétence de carrière), un signe astral à `grantTalent` « Au choix », la
 *  Magie mineure, Béni. */
const TEMOINS: Record<string, () => CreatorDraft> = {
  'A ou B d\'espèce + joker Savoir': () => brouillon(11, 'humains-reiklander', 'erudit', {
    speciesTalentChoices: { [adresseDeCreation.especeTalent(0)]: { id: 'affable' } },
    specChoices: { [adresseDeCreation.carriereCompetence(7)]: 'histoire' },
    skillAdvances: { 'divertissement|narration': 5, 'langue|classique': 5, marchandage: 5, pari: 5, ragot: 5, recherche: 5, 'resistance-a-l-alcool': 0, 'savoir|histoire': 10 },
    careerTalent: { id: 'perspicace' },
  }),
  'joker de Métier espèce × carrière + Maître artisan': () => brouillon(22, 'humains-middenheim', 'artisan', {
    speciesTalentChoices: { [adresseDeCreation.especeTalent(1)]: { id: 'savoir-vivre' } },
    specChoices: { [adresseDeCreation.especeTalent(1)]: 'guildes', [adresseDeCreation.carriereCompetence(5)]: 'forgeron' },
    speciesPlus5: [{ id: 'metier', spec: 'forgeron' }, { id: 'calme' }, { id: 'charme' }],
    speciesPlus3: [{ id: 'divertissement', spec: 'chant' }, { id: 'ragot' }, { id: 'marchandage' }],
    skillAdvances: { athletisme: 5, calme: 5, 'discretion|urbaine': 5, esquive: 5, evaluation: 0, 'metier|forgeron': 10, resistance: 10, 'resistance-a-l-alcool': 0 },
    careerTalent: { id: 'maitre-artisan', spec: 'forgeron' },
  }),
  'signe astral à Talent « Au choix »': () => brouillon(33, 'nains', 'artisan', {
    speciesTalentChoices: { [adresseDeCreation.especeTalent(1)]: { id: 'obstine' }, [adresseDeCreation.especeTalent(2)]: { id: 'impitoyable' } },
    specChoices: { [adresseDeCreation.carriereCompetence(5)]: 'brasseur', [adresseDeCreation.signe(1)]: 'brasseur' },
    star: 'les-deux-boeufs',
    careerTalent: { id: 'tres-fort' },
  }),
  'Magie mineure': () => brouillon(44, 'humains-reiklander', 'sorcier', {
    speciesTalentChoices: { [adresseDeCreation.especeTalent(0)]: { id: 'perspicace' } },
    specChoices: { [adresseDeCreation.carriereCompetence(3)]: 'cieux' },
    careerTalent: { id: 'magie-mineure' },
    sortsChoisis: ['putrefaction', 'choc'],
  }),
  'Béni': () => brouillon(55, 'humains-reiklander', 'pretre', {
    speciesTalentChoices: { [adresseDeCreation.especeTalent(0)]: { id: 'affable' } },
    careerTalent: { id: 'beni', spec: 'ulric' },
  }),
  'A ou B à joker d\'espèce + Talent aléatoire': () => brouillon(66, 'halflings-piedpaille', 'erudit', {
    speciesTalentChoices: { [adresseDeCreation.especeTalent(4)]: { id: 'maitre-artisan' } },
    specChoices: { [adresseDeCreation.especeTalent(4)]: 'tanneur', [adresseDeCreation.carriereCompetence(7)]: 'droit' },
    speciesPlus5: [{ id: 'discretion', spec: 'rurale' }, { id: 'metier', spec: 'tanneur' }, { id: 'charme' }],
    speciesPlus3: [{ id: 'escamotage' }, { id: 'perception' }, { id: 'evaluation' }],
    careerTalent: { id: 'lire-ecrire' },
  }),
};

describe('création de personnage — golden (6 témoins du créateur)', () => {
  it('les témoins du créateur', async () => {
    const out = Object.fromEntries(Object.entries(TEMOINS).map(([nom, d]) => [nom, empreinte(buildHero(d(), idsDeTest, 'temoin', cat))]));
    await expect(JSON.stringify(out, null, 1)).toMatchFileSnapshot('./__golden__/temoins.json');
  });
});

describe('40 Augmentations de carrière — plafond PAR Compétence (LDB 06 l.219)', () => {
  // Intendant : « Savoir (Région) » au Niveau 1 ; Voyageur aguerri (Talent d'espèce halfling de
  // Basseronce) l'ajoute aussi (`grantCareerSkill`). C'est UNE Compétence (LDB 10 l.70, l.741, l.887 ;
  // LDB 11 l.206).
  const choixVoyageur = { [adresseDeCreation.especeTalent(4)]: { id: 'voyageur-aguerri' } };
  const choixDuSavoir = { [adresseDeCreation.carriereCompetence(7)]: 'reikland' };
  it('10 Augmentations allouées à une Compétence donnent 10, même si un Talent l\'ajoute aussi', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'halflings-basseronce', careerId: 'intendant', label: 'x', seed: 1,
      speciesTalentChoices: choixVoyageur, specChoices: choixDuSavoir, skillAdvances: { 'savoir|reikland': 10 } }, cat);
    expect(hero.skills.find((s) => s.id === 'savoir' && s.spec === 'reikland')?.advances).toBe(10);
  });
  it('le brouillon compte cette Compétence UNE fois', () => {
    const d = { ...withCareer(withSpecies(newDraft(1, cat), 'halflings-basseronce'), 'intendant'), speciesTalentChoices: choixVoyageur, specChoices: choixDuSavoir, skillAdvances: { 'savoir|reikland': 10 } };
    expect(careerSkillEntries(d, cat).filter((c) => c.designee?.id === 'savoir')).toHaveLength(1);
    expect(careerAdvTotal(d, cat)).toBe(10);
  });
  it('une Compétence AJOUTÉE par un Talent est acquise hors des 40 Augmentations (LDB 06 l.219)', () => {
    const base = { speciesId: 'halflings-basseronce', careerId: 'artisan', label: 'x', speciesTalentChoices: choixVoyageur };
    const entrees = competencesDeCarriere(firstLevel('artisan'), createHero({ idNeuf: idsDeTest, ...base, seed: 1 }, cat), {}, cat);
    const ajout = entrees.filter((c) => c.ajout);
    expect(ajout.map((c) => c.ref.id)).toContain('savoir');
    const allocation = Object.fromEntries(ajout.map((c) => [c.cle, 10]));
    const d = { ...withCareer(withSpecies(newDraft(1, cat), 'halflings-basseronce'), 'artisan'), speciesTalentChoices: choixVoyageur, skillAdvances: allocation };
    expect(careerSkillEntries(d, cat).some((c) => c.ajout)).toBe(false);
    expect(careerAdvTotal(d, cat)).toBe(0);
    const sans = createHero({ idNeuf: idsDeTest, ...base, seed: 1 }, cat);
    const avec = createHero({ idNeuf: idsDeTest, ...base, seed: 1, skillAdvances: { ...repartitionDeCarriere(entrees, valeursDeLaCreation(cat)['4e'].competencesDeCarriere, cat), ...allocation } }, cat);
    expect(avec.skills).toEqual(sans.skills);
  });
});
