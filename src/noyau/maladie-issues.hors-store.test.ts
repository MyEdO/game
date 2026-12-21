/**
 * L'issue d'une maladie portée, un fait (#4574, #6952) : sur le chemin réel de l'horloge (`avancerLeTemps`), et pour un
 * Test, par l'étape que la porte ouvre et le d100 posé par le geste « Dés fixés », chaque issue est EXACTEMENT le fait
 * `maladie` de son porteur, à la place de sa ligne. LDB 20 l.13, l.176, l.200 ; EDOC 08 l.122
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import {
  catalogueDeTest,
  idDeFixtureSousCatalogue,
  REGLES_DE_FAIM_ET_SOIF,
  REGLES_DE_GUERISON,
  REGLES_DES_FLUX,
  type LivreDeTest,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { contractDisease, type Disease } from '../engine/disease';
import { desDuTest } from '../engine/dice.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { entreeDeFait, type FaitApplique } from '../engine/faits';
import { ligneDeTexte, type EntreeDuJournal } from '../engine/journal';
import { t } from '../i18n';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';

type MaladieDuBanc = NonNullable<LivreDeTest['maladies.json']>[number];
const source = { book: 'livre-de-base', page: 188 };
const dixJours = { dice: { n: 1, sides: 10 }, unit: 'days' } as const;
const maladie = (id: string, details: Partial<MaladieDuBanc> = {}): MaladieDuBanc => ({
  type: 'maladies', id, label: id, source, contractDifficulty: 'intermediaire', incubation: dixJours, duration: dixJours, symptoms: [], ...details,
});
const vide = catalogueDeTest({});
const persistant = idDeFixtureSousCatalogue('symptome', 'persistant-du-banc', undefined, vide);
const perte = idDeFixtureSousCatalogue('symptome', 'perte-du-banc', undefined, vide);
const suite = idDeFixtureSousCatalogue('maladie', 'suite-du-banc', undefined, vide);
const pied = idDeFixtureSousCatalogue('trauma', 'pied-du-banc', undefined, vide);
const aLaJambe = { kind: 'any' as const, of: [{ kind: 'location' as const, is: 'jambeG' as const }, { kind: 'location' as const, is: 'jambeD' as const }] };
const catalogue = catalogueDeTest({
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
    type: 'reglesOptionnelles', id: 'penurie-d-eau', label: 'Pénurie d’eau', ref: 'LDB 18 l.340', source: { book: 'livre-de-base', page: 181 },
    group: 'Voyage', kind: 'flag', default: false,
  }, {
    type: 'reglesOptionnelles', id: 'voyage-privation-de-sommeil', label: 'Privation de sommeil', ref: 'LDB 18', source: { book: 'livre-de-base', page: 181 },
    group: 'Voyage', kind: 'flag', default: false,
  }, {
    type: 'reglesOptionnelles', id: 'animaux-par-soigneur', label: 'Animaux par soigneur', ref: 'AA 09 l.15', source: { book: 'aux-armes', page: 105 },
    group: 'Possessions', kind: 'param', default: 6, min: 1, max: 12,
  }, {
    type: 'reglesOptionnelles', id: 'entretien-des-animaux-laborieux', label: 'Entretien laborieux des animaux', ref: 'AA 09 l.13', maison: 'Fixture.',
    group: 'Possessions', kind: 'mode', default: 'off', options: ['off', 'accessible', 'intermediaire'],
  }, {
    type: 'reglesOptionnelles', id: 'entretien-des-animaux-suites', label: 'Suites de la négligence des animaux', ref: 'AA 09 l.15', maison: 'Fixture.',
    group: 'Possessions', kind: 'flag', default: false,
  }, {
    type: 'reglesOptionnelles', id: 'campement-difficulte', label: 'Difficulté du camp', ref: 'LDB 09 l.554', maison: 'Fixture.',
    group: 'Voyage', kind: 'mode', default: 'accessible', options: ['accessible'],
  }, {
    type: 'reglesOptionnelles', id: 'mer-vivres-frais-peremption-jours', label: 'Péremption des vivres frais', ref: 'MDG 14 l.238', maison: 'Fixture.',
    group: 'Voyage', kind: 'param', default: 7, min: 1, max: 30,
  }, {
    type: 'reglesOptionnelles', id: 'conserver-les-apparences', label: 'Conserver les apparences', ref: 'LDB 08 l.93-101', maison: 'Fixture.',
    group: 'Social', kind: 'flag', default: false,
  }],
  'regles.json': [...REGLES_DE_GUERISON, ...REGLES_DE_FAIM_ET_SOIF],
  'stakes.json': ['maladie-persistance', 'maladie-fin-de-duree', 'maladie-perte-localisee', 'localisation-de-maladie', 'recuperation', 'faim', 'soif'].map((id) => ({
    type: 'stakes', id, label: id, cascade: 'nuit', template: 'Enjeu de fixture.', form: 'descripteur', source,
  }) as const),
  'skills.json': [{ type: 'skills', id: 'resistance', label: 'Résistance', characteristic: 'endurance', acces: 'base', source }],
  'symptoms.json': [
    { type: 'symptoms', id: persistant, label: 'Persistant du banc', source, capabilities: { endTest: true } },
    { type: 'symptoms', id: perte, label: 'Perte du banc', source, perteLocalisee: {
      test: { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } },
      aLaPerte: { kind: 'si', condition: aLaJambe, alors: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'amputer', sequels: [pied], partieDeJambe: 'pied' }], on: 'target' } } },
    } },
  ],
  'traumas.json': [
    { id: 'amputation-plaie', type: 'traumas', label: 'Plaie du banc', desc: 'Fixture.', needsSurgery: true, amputation: true, source },
    { id: pied, type: 'traumas', label: 'Pied du banc', desc: 'Fixture.', amputation: true, source },
  ],
  'localisation.json': {
    type: 'localisation', id: 'localisation', label: 'Localisations du banc',
    personnage: { shapes: { humanoide: [{ min: 1, max: 9, loc: 'tete' }, { min: 10, max: 89, loc: 'corps' }, { min: 90, max: 100, loc: 'jambeD' }] } },
    navire: { source, entries: [] }, 'navire-fluvial': { source, entries: [] },
  },
  'maladies.json': [
    maladie('tenace-du-banc', { symptoms: [{ symptomId: persistant, difficulty: 'intermediaire' }] }),
    maladie('roulis-du-banc', { duration: { dice: { n: 0, sides: 0, plus: 1 }, unit: 'hours' }, endTestDifficulty: 'intermediaire' }),
    maladie('pourriture-du-banc', { symptoms: [{ symptomId: perte, localisation: 'jambe' }] }),
    maladie('gangrene-du-banc', { symptoms: [{ symptomId: perte }] }),
    maladie('infection-du-sang'),
    maladie('blessure-purulente'),
    maladie('mue-du-banc', { mutation: { afterDays: 1, into: suite } }),
    maladie('mue-bis-du-banc', { mutation: { afterDays: 1, into: suite } }),
    maladie(suite),
  ],
});

/** Le héros du banc, Endurance 20 (BE 2), Résistance sans avance, porteur de `maladies` en phase active. */
function bancDuMalade(maladies: { id: string; jours: number }[]): Banc {
  const h: Combatant = combattantDeTest({ id: 'h', label: 'Hans', kind: 'heros', characteristics: { endurance: 20 }, skills: [{ id: 'resistance', advances: 0, characteristic: 'endurance' }] });
  h.diseases = maladies.map(({ id, jours }): Disease => contractDisease(id, desDuTest, { incubation: 0, duration: jours }, catalogue)!);
  return ouvrirLeBanc({ catalogue, desFixes: true, etat: { party: [h] } });
}
const H = { cible: 'h', camp: 'groupe' } as const;
const E = (banc: Banc, f: FaitApplique): EntreeDuJournal => entreeDeFait(banc.getState().party[0], f);
/** La ligne de la pose du d100 `n` par le geste « Dés fixés ». */
const pose = (n: number): EntreeDuJournal => ligneDeTexte(t('roll.dieFixedBy', { name: 'Hans', n }));

/** Avance d'un jour, joue les étapes de l'entretien qui précèdent l'étape `kind` (la Faim d'un héros sans vivres), puis
 *  `kind` au d100 `d100` posé (« Dés fixés ») ; rend les entrées écrites par ce geste : la pose du dé, puis la validation. */
function jourAuDe(banc: Banc, kind: string, d100: number): EntreeDuJournal[] {
  banc.getState().avancerLeTemps(MINUTES_PER_DAY);
  const courante = () => garanti(banc.getState().pendingCascade, kind, 'fenêtre de l’entretien');
  while (courante().participants[courante().cursor].kind !== kind) avanceEtapeCascade(banc.getState);
  const journal = capterLesEntrees(banc);
  avanceEtapeCascade(banc.getState, () => d100);
  return journal;
}

describe('Test de fin d’un Persistant raté : l’aggravation, puis la contraction (LDB 20 l.200)', () => {
  it.each([
    ['échec Stupéfiant', 100, 'infection-du-sang'],
    ['échec', 60, 'blessure-purulente'],
  ] as const)('%s → `aggravee` vers %s, puis `contractee`', (_cas, d100, vers) => {
    const banc = bancDuMalade([{ id: 'tenace-du-banc', jours: 1 }]);
    expect(jourAuDe(banc, 'maladie-persistance', d100)).toEqual([
      pose(d100),
      E(banc, { genre: 'maladie', ...H, id: 'tenace-du-banc', issue: 'aggravee', vers, valeur: 1 }),
      E(banc, { genre: 'maladie', ...H, id: vers, issue: 'contractee', valeur: 1 }),
    ]);
  });
});

describe('Perte d’une Localisation : chaque Test raté compte ses échecs, perdue au-delà du BE (LDB 20 l.176 ; Lustria 79 l.105)', () => {
  it('BE 2, jambe imposée : trois Tests ratés à la jambe droite, le troisième la perd', () => {
    const banc = bancDuMalade([{ id: 'pourriture-du-banc', jours: 10 }]);
    const perteLocalisee = (echecs: number, perdue?: true): EntreeDuJournal =>
      E(banc, { genre: 'maladie', ...H, id: 'pourriture-du-banc', issue: 'perteLocalisee', echecs, localisation: 'jambeD', ...(perdue ? { perdue } : {}), valeur: 1 });
    expect(jourAuDe(banc, 'maladie-perte-localisee', 100)).toEqual([pose(100), perteLocalisee(1)]);
    expect(jourAuDe(banc, 'maladie-perte-localisee', 100)).toEqual([pose(100), perteLocalisee(2)]);
    expect(jourAuDe(banc, 'maladie-perte-localisee', 100).slice(0, 2)).toEqual([pose(100), perteLocalisee(3, true)]);
    expect(banc.getState().party[0].traumas?.filter((t) => !t.needsSurgery)).toMatchObject([{ traumaId: pied, location: 'jambeD', partieDeJambe: 'pied' }]);
    expect(banc.getState().party[0].diseases?.[0].symptoms).toEqual([]);
  });
});

describe('la Localisation d’une maladie se tire à la porte, sur la table de la forme du porteur (MSRC 16 l.140 ; LDB 20 l.176)', () => {
  it.each([
    [95, 'jambeD', ['maladie-perte-localisee']],
    [50, 'corps', []],
  ] as const)('d100 %i → %s ; le lendemain, Tests de perte : %j', (d100, lieu, tests) => {
    const banc = bancDuMalade([{ id: 'gangrene-du-banc', jours: 10 }]);
    const h = () => banc.getState().party[0];
    expect(jourAuDe(banc, 'localisation-de-maladie', d100)).toEqual([
      pose(d100),
      entreeDeFait(h(), { genre: 'localisation', ...H, valeur: lieu }, { entite: { kind: 'maladie', id: 'gangrene-du-banc' } }),
    ]);
    expect(h().diseases?.[0].localisation).toBe(lieu);
    while (banc.getState().pendingCascade) avanceEtapeCascade(banc.getState);
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect(garanti(banc.getState().pendingCascade, 'gangrene-du-banc', 'fenêtre de l’entretien').participants
      .flatMap((p) => (p.kind.startsWith('maladie-') || p.kind === 'localisation-de-maladie' ? [p.kind] : []))).toEqual(tests);
  });
});

describe('mue : la maladie se transforme, puis l’autre se contracte (EDOC 08 l.122)', () => {
  it('première mue : `muee`, puis `contractee` de la suite', () => {
    const banc = bancDuMalade([{ id: 'mue-du-banc', jours: 10 }]);
    const journal = capterLesEntrees(banc);
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(journal).toEqual([
      E(banc, { genre: 'maladie', ...H, id: 'mue-du-banc', issue: 'muee', vers: 'suite-du-banc', valeur: 1 }),
      E(banc, { genre: 'maladie', ...H, id: 'suite-du-banc', issue: 'contractee', valeur: 1 }),
    ]);
  });

  it('la suite déjà portée : `muee` seule', () => {
    const banc = bancDuMalade([{ id: 'mue-bis-du-banc', jours: 10 }, { id: 'suite-du-banc', jours: 10 }]);
    const journal = capterLesEntrees(banc);
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(journal).toEqual([E(banc, { genre: 'maladie', ...H, id: 'mue-bis-du-banc', issue: 'muee', vers: 'suite-du-banc', valeur: 1 })]);
  });
});

describe('Test de fin que déclare la maladie : un Test par Durée écoulée, jusqu’au succès (MDG 14 l.220)', () => {
  it('Durée d’une heure, un jour d’un bloc : chaque échec ouvre le Test suivant, le succès guérit et clôt la chaîne', () => {
    const banc = bancDuMalade([{ id: 'roulis-du-banc', jours: 1 / 24 }]);
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const tests: string[] = [];
    for (const d100 of [100, 100, 1]) {
      const courante = () => garanti(banc.getState().pendingCascade, 'roulis-du-banc', 'fenêtre de l’entretien');
      while (courante().participants[courante().cursor].kind !== 'maladie-fin-de-duree') avanceEtapeCascade(banc.getState);
      tests.push(String(courante().participants[courante().cursor].meta?.diseaseName));
      avanceEtapeCascade(banc.getState, () => d100);
    }
    expect(tests).toEqual(['roulis-du-banc', 'roulis-du-banc', 'roulis-du-banc']);
    expect(banc.getState().party[0].diseases ?? []).toEqual([]);
    expect(banc.getState().pendingCascade?.participants.slice(banc.getState().pendingCascade!.cursor).some((p) => p.kind === 'maladie-fin-de-duree') ?? false).toBe(false);
  });
});
