/**
 * L'ASCENSION VERS LE POUVOIR (MyEdO/game#6002) : sous la règle optionnelle `ascension-vers-le-pouvoir`, la montée à un
 * Niveau supérieur d'une carrière d'ascension (`CareerData.ascension`) exige l'offrande de son Niveau courant
 * (`Combatant.offrandeAuNiveau`), posée par une recrue entrée dans son groupe ou sa compagnie, effacée par la montée ; un
 * changement de carrière n'y est pas soumis, ni la création au Niveau N. La prise d'un lieu : `tour-de-campagne.hors-store.test.ts`.
 * MSRC 17 l.301
 *
 * Carrières et niveaux DÉCLARÉS par la suite.
 */
import { tableTotale } from '../lib/tableTotale';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { bibliothequeDe, composer, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { skillCharacteristicById } from '../engine/character';
import { newDraft, withCareer, withSpecies } from './creation/brouillon';
import { fillDraftDefaults } from './creation/defauts';
import { engage } from './creation/engagement.testkit';
import { refusDuChangementDeCarriere } from './verdictsDInterlude';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import type { Combatant } from '../engine/types';
import type { RuleValue } from '../engine/policy';

const ASCENSION = 'carriere-d-ascension-de-fixture';
const AUTRE = 'carriere-sans-ascension-de-fixture';
const HUMAIN = 'humains-reiklander';
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const TALENTS = (['guerrier-ne', 'infatigable', 'magie-mineure', 'tireur-de-precision'] as const).map((id) => ({ id }));
const COMPETENCES = (['athletisme', 'calme', 'escalade', 'esquive', 'resistance', 'intuition', 'perception', 'charme'] as const).map((id) => ({ id }));
const CARACTERISTIQUES_DU_N1 = ['capacite-de-combat', 'endurance', 'force-mentale'] as const;

const CATALOGUE = catalogueAvec({
  'careers.json': [
    { id: ASCENSION, type: 'careers', label: 'Carrière d’ascension', desc: 'Carrière de fixture.', class: { id: 'lettres' }, source: SOURCE, races: ['humain'], ascension: true },
    { id: AUTRE, type: 'careers', label: 'Carrière sans ascension', desc: 'Carrière de fixture.', class: { id: 'lettres' }, source: SOURCE, races: ['humain'] },
  ],
  'careerLevels.json': ([ASCENSION, AUTRE] as const).flatMap((career) => ([
    [1, CARACTERISTIQUES_DU_N1], [2, ['capacite-de-tir']], [3, ['initiative']],
  ] as const).map(([level, characteristics]) => ({
    id: `${career}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, source: SOURCE, career: { id: career }, level,
    skills: level === 1 ? COMPETENCES : [], talents: level === 1 ? TALENTS : [], characteristics, status: { tier: 'argent', standing: level }, trappings: [],
  }))),
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)

/** Le catalogue de la suite sous les règles optionnelles `regles`. */
const sous = (regles: Readonly<Record<string, RuleValue>>): Catalogue =>
  composer(bibliothequeDe(CATALOGUE), { ...CATALOGUE.composition, regles: { ...CATALOGUE.composition.regles, ...regles } });

/** Le banc d'un héros seul `h` de la carrière `career` au Niveau 1 complété (LDB 07 l.124), sous `catalogue`. */
function bancDuHeros(career: string, catalogue: Catalogue = CATALOGUE): Banc {
  const banc = ouvrirLeBanc({ catalogue });
  const h = combattantDeTest({
    id: 'h', kind: 'heros', species: HUMAIN, career, careerLevel: 1, xp: 1000,
    charAdvances: tableTotale(CARACTERISTIQUES_DU_N1, () => 5),
    skills: COMPETENCES.map(({ id }) => ({ id, characteristic: skillCharacteristicById(id, CATALOGUE), advances: 5 })), talents: [{ talentId: 'infatigable', times: 1 }],
  });
  banc.setState({ battle: null, party: [h], pendingCascade: null, suspendedCascades: [] });
  return banc;
}

const heros = (banc: Banc, id = 'h'): Combatant => banc.getState().party.find((x) => x.id === id)!;
/** Le verdict de la montée de `h` au Niveau `niveau` de sa carrière, son Niveau courant tenu pour complété. */
const verdict = (banc: Banc, niveau: number, career = heros(banc).career!) => refusDuChangementDeCarriere(banc.getState(), heros(banc), career, niveau, true);
const offrandeExigee = (banc: Banc) => t('adv.offrandeExigee', { name: nomDe(heros(banc)) });

describe('l’ascension vers le pouvoir (MSRC 17 l.301)', () => {
  it('sans offrande, la montée au Niveau suivant est refusée : le geste laisse le héros à son Niveau et à ses PX', () => {
    const banc = bancDuHeros(ASCENSION);
    expect(verdict(banc, 2)).toBe(offrandeExigee(banc));
    banc.getState().changerDeCarriere('h', ASCENSION, 2);
    expect([heros(banc).careerLevel, heros(banc).xp]).toEqual([1, 1000]);
  });

  it('une recrue entrée dans son groupe vaut l’offrande, la recrue exclue ; la montée passe et efface l’offrande, refusée au Niveau suivant', () => {
    const banc = bancDuHeros(ASCENSION);
    expect(banc.getState().recruterLeHeros(engage('r'))).toBe(true);
    expect([heros(banc).offrandeAuNiveau, heros(banc, 'r').offrandeAuNiveau]).toEqual([true, undefined]);
    banc.getState().changerDeCarriere('h', ASCENSION, 2);
    expect([heros(banc).careerLevel, heros(banc).offrandeAuNiveau]).toEqual([2, undefined]);
    expect(verdict(banc, 3)).toBe(offrandeExigee(banc));
  });

  it('une carrière sans ascension monte sans offrande, et une recrue ne lui en offre aucune', () => {
    const banc = bancDuHeros(AUTRE);
    expect(verdict(banc, 2)).toBeNull();
    banc.getState().recruterLeHeros(engage('r'));
    expect(heros(banc).offrandeAuNiveau).toBeUndefined();
  });

  it('le Saut de Niveau y est soumis : sans offrande refusé, avec elle admis (LDB 07 l.140)', () => {
    const banc = bancDuHeros(ASCENSION, sous({ 'progression-saut-de-niveau': true }));
    expect(verdict(banc, 3)).toBe(offrandeExigee(banc));
    banc.getState().recruterLeHeros(engage('r'));
    expect(verdict(banc, 3)).toBeNull();
  });

  it('la règle éteinte, la montée sans offrande passe', () => {
    const banc = bancDuHeros(ASCENSION, sous({ 'ascension-vers-le-pouvoir': false }));
    banc.getState().changerDeCarriere('h', ASCENSION, 2);
    expect(heros(banc).careerLevel).toBe(2);
  });

  it('un changement de carrière n’y est pas soumis : l’entrée au Niveau 1 d’une carrière d’ascension passe sans offrande', () => {
    const banc = bancDuHeros(AUTRE);
    expect(verdict(banc, 1, ASCENSION)).toBeNull();
    banc.getState().changerDeCarriere('h', ASCENSION, 1);
    expect([heros(banc).career, heros(banc).careerLevel]).toEqual([ASCENSION, 1]);
  });

  it('la création au Niveau 2 d’une carrière d’ascension n’attend aucune offrande, et la recrue ne s’offre pas la sienne', () => {
    const banc = ouvrirLeBanc({ catalogue: CATALOGUE });
    const brouillon = fillDraftDefaults(withCareer(withSpecies(newDraft(1, CATALOGUE), HUMAIN), ASCENSION), 'presentation', CATALOGUE);
    expect(banc.getState().recruterLeHeros({ brouillon, niveau: 2, id: 'n' })).toBe(true);
    expect([heros(banc, 'n').career, heros(banc, 'n').careerLevel, heros(banc, 'n').offrandeAuNiveau]).toEqual([ASCENSION, 2, undefined]);
  });
});
