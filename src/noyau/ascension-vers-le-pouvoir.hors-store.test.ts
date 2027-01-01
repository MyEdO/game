/**
 * L'ASCENSION VERS LE POUVOIR (MyEdO/game#6002) : une carrière d'ascension (`ascension`) ne monte à un niveau supérieur
 * qu'avec l'offrande de son niveau courant (`Combatant.offrandeAuNiveau`), que pose un recrutement dans la compagnie du
 * porteur et qu'efface la montée ; la règle `ascension-vers-le-pouvoir` éteinte en dispense, comme la création au-delà du
 * premier niveau. La prise de lieu se joue au tour (`src/hote/tour.hors-store.test.ts`). MSRC 61 l.175-177
 *
 * Carrières et niveaux DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { tableTotale } from '../lib/tableTotale';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue, Composition } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { skillCharacteristicById } from '../engine/character';
import { nomDe } from '../engine/nom';
import { engage } from './creation/engagement.testkit';
import { newDraft, withCareer, withSpecies } from './creation/tiragesDuBrouillon';
import { brouillonAuxJets } from './creation/remplir.testkit';
import type { Combatant } from '../engine/types';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { planEnVue } from './planEnVue';

const ELU = 'carriere-d-ascension-de-fixture';
const AUTRE = 'carriere-sans-ascension-de-fixture';
const HUMAIN = 'humains-reiklander';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const TALENTS = (['guerrier-ne', 'infatigable', 'magie-mineure', 'tireur-de-precision'] as const).map((id) => ({ id }));
const COMPETENCES = (['athletisme', 'calme', 'escalade', 'esquive', 'resistance', 'intuition', 'perception', 'charme'] as const).map((id) => ({ id }));
const CARACTERISTIQUES_DU_N1 = ['capacite-de-combat', 'endurance', 'force-mentale'] as const;

const CATALOGUE = catalogueAvec({
  'careers.json': [
    { id: ELU, type: 'careers', label: 'Carrière d’ascension', desc: 'Carrière de fixture.', class: { id: 'guerriers' }, source: SOURCE, races: ['humain'], ascension: true },
    { id: AUTRE, type: 'careers', label: 'Carrière sans ascension', desc: 'Carrière de fixture.', class: { id: 'guerriers' }, source: SOURCE, races: ['humain'] },
  ],
  'careerLevels.json': ([ELU, AUTRE] as const).flatMap((career) => ([
    [1, CARACTERISTIQUES_DU_N1], [2, ['capacite-de-tir']], [3, ['initiative']], [4, ['sociabilite']],
  ] as const).map(([level, characteristics]) => ({
    id: `${career}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, source: SOURCE, carriere: { id: career }, niveau: level,
    skills: level === 1 ? COMPETENCES : [], talents: level === 1 ? TALENTS : [], characteristics, statut: { tier: 'argent', standing: level }, trappings: [],
  }))),
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)

/** `CATALOGUE` sous les règles `regles`, en plus des siennes. */
const sousLesRegles = (regles: Composition['regles']): Catalogue =>
  catalogueDeTest({ ...livreDe(CATALOGUE), regles: { ...CATALOGUE.composition.regles, ...regles } });

/** Un héros `id` de la carrière `career` au Niveau 1 complété (LDB 07 l.124), 1000 PX. */
const porteur = (id: string, career = ELU): Combatant => combattantDeTest({
  id, camp: 'groupe', species: HUMAIN, career, careerLevel: 1, xp: 1000,
  charAdvances: tableTotale(CARACTERISTIQUES_DU_N1, () => 5),
  skills: COMPETENCES.map(({ id: skill }) => ({ id: skill, characteristic: skillCharacteristicById(skill, CATALOGUE), advances: 5 })),
  talents: [{ talentId: 'infatigable', times: 1 }],
});

/** Le banc du catalogue `catalogue`, le groupe `party`. */
function bancDu(party: Combatant[], catalogue: Catalogue = CATALOGUE): Banc {
  const banc = ouvrirLeBanc({ catalogue });
  banc.setState({ battle: null, party, pendingCascade: null, suspendedCascades: [] });
  return banc;
}

const membre = (banc: Banc, id: string): Combatant => banc.getState().party.find((h) => h.id === id)!;
const refusPose = (banc: Banc): RaisonDuRefus | undefined => banc.getState().refus?.raison;
const refusDOffrande = (h: Combatant): RaisonDuRefus => ({ motif: 'careerRefused', qui: nomDe(h), raison: { motif: 'offrandeExigee' } });

describe('l’Ascension vers le pouvoir (MSRC 61 l.177)', () => {
  it('sans offrande, la montée au niveau suivant d’une carrière d’ascension est refusée', () => {
    const banc = bancDu([porteur('elu')]);
    banc.getState().changerDeCarriere('elu', ELU, 2);
    expect([membre(banc, 'elu').careerLevel, refusPose(banc)]).toEqual([1, refusDOffrande(membre(banc, 'elu'))]);
  });

  it('le plan conseillé en partie porte le refus que rendrait le geste, et ne se suit pas dessus', () => {
    const banc = bancDu([porteur('elu')]);
    const passage = (id: string) => planEnVue(banc.getState(), id)!.etapes.find((e) => e.genre === 'niveau')?.refus;
    const refus = refusDOffrande(membre(banc, 'elu'));
    expect([passage('elu'), planEnVue(banc.getState(), 'elu')!.suivre.refus]).toEqual([refus, refus]);
    banc.getState().recruterLeHeros(engage('recrue'));
    expect(passage('elu')).toBeNull();
  });

  it('un recrutement dans sa compagnie vaut l’offrande de chaque porteur vivant, la recrue exclue ; la montée passe et l’efface', () => {
    const mort = { ...porteur('mort'), dead: true as const };
    const banc = bancDu([porteur('elu'), mort]);
    const brouillon = brouillonAuxJets(withCareer(withSpecies(newDraft(1, CATALOGUE), HUMAIN), ELU), 'presentation', CATALOGUE);
    banc.getState().recruterLeHeros({ brouillon, id: 'recrue' });
    const offrandes = () => banc.getState().party.map((h) => [h.id, h.offrandeAuNiveau ?? null]);
    expect(offrandes()).toEqual([['elu', true], ['mort', null], ['recrue', null]]);
    banc.getState().changerDeCarriere('elu', ELU, 2);
    expect([membre(banc, 'elu').careerLevel, membre(banc, 'elu').offrandeAuNiveau]).toEqual([2, undefined]);
  });

  it('un saut de niveau est soumis à l’offrande', () => {
    const banc = bancDu([porteur('elu')], sousLesRegles({ 'progression-saut-de-niveau': true }));
    banc.getState().changerDeCarriere('elu', ELU, 3);
    expect([membre(banc, 'elu').careerLevel, refusPose(banc)]).toEqual([1, refusDOffrande(membre(banc, 'elu'))]);
    banc.getState().recruterLeHeros(engage('recrue'));
    banc.getState().changerDeCarriere('elu', ELU, 3);
    expect(membre(banc, 'elu').careerLevel).toBe(3);
  });

  it('la règle éteinte, la montée passe sans offrande', () => {
    const banc = bancDu([porteur('elu')], sousLesRegles({ 'ascension-vers-le-pouvoir': false }));
    banc.getState().changerDeCarriere('elu', ELU, 2);
    expect(membre(banc, 'elu').careerLevel).toBe(2);
  });

  it('un changement de carrière et une descente dans la sienne ne sont pas soumis à l’offrande', () => {
    const banc = bancDu([porteur('elu'), porteur('autre', AUTRE), { ...porteur('descend'), careerLevel: 2 }]);
    banc.getState().changerDeCarriere('elu', AUTRE, 1);
    banc.getState().changerDeCarriere('autre', ELU, 1);
    banc.getState().changerDeCarriere('descend', ELU, 1);
    expect(['elu', 'autre', 'descend'].map((id) => [membre(banc, id).career, membre(banc, id).careerLevel]))
      .toEqual([[AUTRE, 1], [ELU, 1], [ELU, 1]]);
  });

  it('la création au niveau 2 d’une carrière d’ascension en est dispensée', () => {
    const banc = bancDu([]);
    const brouillon = brouillonAuxJets(withCareer(withSpecies(newDraft(1, CATALOGUE), HUMAIN), ELU), 'presentation', CATALOGUE);
    banc.getState().recruterLeHeros({ brouillon: { ...brouillon, facesDeLaBourse: Array.from({ length: 10 }, () => 5) }, id: 'ne', niveau: 2 });
    expect(membre(banc, 'ne')?.careerLevel, JSON.stringify(refusPose(banc))).toBe(2);
  });
});
