/** Le livre d'une bataille de masse au banc : ses Activités, ses Scènes, ses aléas et ce que leurs Tests lisent. ADE II 08 */
import { MOIS_DE_FIXTURE } from '../engine/profilsDeVoyageDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from './banc.testkit';
import type { CharKey } from '../engine/types';
import { ETATS_DU_COMBAT, REGLES_DU_COMBAT } from '../engine/armesDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from '../engine/competencesDeTest.testkit';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import { LIVRE_DES_EMPREINTES } from './monde/sceneRulesCatalogue.testkit';
import { depense, reserve } from '../data/catalogueAvec.testkit';

export type Activite = Extract<NonNullable<LivreDeTest['activities.json']>[number], { flow?: undefined }>;
type Bande = NonNullable<Activite['issues']>[number];
type EffetDeBataille = NonNullable<Bande['battle']>[number];

export const source = { book: 'archives-de-l-empire-2', page: 83 };
const vide = catalogueDeTest({});
export const sceneId = (id: string) => idDeFixtureSousCatalogue('sceneDeBataille', id, undefined, vide);
export const testDe = (id: string, spec?: string) => ({
  skill: { id: idDeFixtureSousCatalogue('skill', id, undefined, vide), ...(spec === undefined ? {} : { spec }) },
  difficulty: 'intermediaire' as const,
});
export const effet = (
  target: EffetDeBataille['target'], amount: number, side?: EffetDeBataille['side'], scale: EffetDeBataille['echelle'] = 'fixed',
): EffetDeBataille => ({ target, echelle: scale, amount, side });
export const reussite = (...battle: EffetDeBataille[]): Bande => ({ on: 'reussite', battle });
const selonLePalier = (ordinaire: EffetDeBataille, stupefiant: EffetDeBataille): Bande[] => [
  { ...reussite(stupefiant), palier: 'stupefiant' },
  { ...reussite(ordinaire), palier: 'minime' },
  { ...reussite(ordinaire), palier: 'normal' },
  { ...reussite(ordinaire), palier: 'impressionnant' },
];
const activite = (
  id: string, label: string, context: Activite['contexts'][number], champs: Partial<Activite> = {},
): Activite => ({ id, label, contexts: [context], type: 'activities', icon: 'action/attaquer', source, ...champs });
const preparation = (id: string, label: string, champs: Partial<Activite>): Activite =>
  activite(id, label, 'bataille', { stake: label, stakeForm: 'descripteur', ...champs });
export const scene = (id: string, label: string, sceneKind: Activite['sceneKind'], champs: Partial<Activite> = {}): Activite =>
  activite(id, label, 'bataille-round', { sceneKind, ...(champs.test ? { stake: label, stakeForm: 'descripteur' } : {}), ...champs });

const combatDeRound = reussite(effet('might', -1, 'ennemi', 'perHit'), effet('might', -2, 'ennemi', 'perKill'));
const competenceDeBataille = (id: string, characteristic: CharKey) => ({
  id, characteristic, label: id, acces: 'base' as const, type: 'skills' as const, source,
});
export const catalogueDeBataille = catalogueDeTest({
  'actions.json': livreDe(catalogueDuBanc())['actions.json']!.filter((a) => a.id === 'soins'),
  ...LIVRE_DES_EMPREINTES,
  ...LIVRE_DU_PERSONNAGE,
  ...LIVRE_DES_COMPETENCES,
  'lightLevels.json': LIVRE_D_AMBIANCE['lightLevels.json'],
  'calendarPhases.json': LIVRE_D_AMBIANCE['calendarPhases.json'],
  'calendarMonths.json': MOIS_DE_FIXTURE,
  'calendarWeekdays.json': [{ id: 'jour-du-banc', type: 'calendarWeekdays', label: 'Jour du banc', source }],
  'characteristics.json': [reserve('resilience', [depense('je-ne-faillirai-pas', '4e', { reserve: 'perteDeResilience', apresLeJet: true })])],
  'creatures.json': ['mutant', 'troll'].map((id) => ({ ...LIVRE_DU_PERSONNAGE['creatures.json'][0], id, label: id })),
  'etats.json': [
    ...ETATS_DU_COMBAT,
    { id: 'munition-logee', type: 'etats', label: 'Munition logée', marqueCouleur: '#808080',
      source: { book: 'livre-de-base', page: 297 } },
  ],
  'trappings.json': [{
    id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee', subType: null,
    availability: null, qualities: [], price: null, unarmed: true, damage: { plusBF: true, flat: 0 },
    source: { book: 'livre-de-base', page: 294 },
  }, {
    id: 'potion-du-banc', type: 'trappings', label: 'Potion', accord: 'feminin', categorie: 'trapping', subType: null,
    availability: null, qualities: [], price: null, dose: 'rencontre',
    consumable: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'heal', amount: { bonusOf: 'endurance' } }] } },
    source: { book: 'livre-de-base', page: 307 },
  }],
  'stakes.json': [
    ...['bataille-preparation', 'bataille-scene', 'bataille-tenue', 'bataille-rassemblement'].map((id) => ({ id, entryCategory: 'activities' })),
    ...['bataille-ouverture', 'bataille-puissance', 'bataille-alea', 'initiative-test-dr', 'initiative-test-agilite', 'agir-malgre-effet'].map((id) => ({ id })),
  ].map((e) => ({
    ...e, type: 'stakes' as const, label: e.id, cascade: 'combat' as const,
    template: 'Résoudre le Test de bataille du banc.', form: 'descripteur' as const, source,
  })),
  'reglesOptionnelles.json': [
    ...REGLES_DU_COMBAT,
    ...LIVRE_DES_COMPETENCES['reglesOptionnelles.json'],
    { id: 'combat-methode-initiative', type: 'reglesOptionnelles', label: 'Méthode d’Initiative', citation: 'LDB 13 l.29',
      group: 'Combat', kind: 'mode', default: 'fixed-i', options: ['fixed-i', 'roll-i', 'roll-bi'] },
    { id: 'vents-tourbillonnants', type: 'reglesOptionnelles', label: 'Vents Tourbillonnants', citation: 'LDB 46 l.182-192',
      group: 'Magie', kind: 'mode', default: 'off', options: ['off', 'scene', 'round'] },
    { id: 'interlude-assister-coute-un-creneau', type: 'reglesOptionnelles', label: 'Créneau de soutien', citation: 'ADE II 28 l.9',
      group: 'Activités', kind: 'flag', default: true },
  ],
  'skills.json': [
    ...LIVRE_DES_COMPETENCES['skills.json'],
    competenceDeBataille('calme', 'force-mentale'),
    competenceDeBataille('commandement', 'sociabilite'),
    competenceDeBataille('chevaucher', 'agilite'),
    competenceDeBataille('divertissement', 'sociabilite'),
    competenceDeBataille('projectiles', 'capacite-de-tir'),
    competenceDeBataille('resistance', 'endurance'),
    competenceDeBataille('guerison', 'intelligence'),
  ],
  'activities.json': [
    preparation('inspire', 'Discours inspirant', {
      test: testDe('commandement'), difficultyFrom: { gap: 'armyMight', roundTo: 10 },
      issues: [reussite(effet('firstRoundBonus', 10))],
    }),
    preparation('planification', 'Planification', {
      test: testDe('savoir', 'guerre'), assisted: true, grantsFlag: 'planned', testModFrom: 'planningBonus',
      issues: selonLePalier(effet('allyTestMod', 10), effet('allyTestMod', 20)),
    }),
    preparation('infiltration', 'Infiltration', {
      test: testDe('discretion'), combined: testDe('perception'), requires: ['planned'],
      issues: [reussite(effet('planningBonus', 20))],
    }),
    preparation('rassembler-des-forces', 'Rassembler des forces', {
      test: { ...testDe('commandement'), ou: [testDe('charme'), testDe('intimidation')] },
      issues: [
        ...selonLePalier(effet('startMight', 5, 'allie'), effet('startMight', 10, 'allie')),
        { on: 'echec', palier: 'stupefiant', battle: [effet('startMight', -10, 'allie')] },
      ],
    }),
    preparation('reperage', 'Repérage', {
      test: testDe('chevaucher'), combined: testDe('perception'), grantsFlag: 'scouted',
      issues: [reussite(effet('planningBonus', 10))],
    }),
    preparation('sabotage', 'Sabotage', {
      test: { ...testDe('discretion'), ou: [testDe('divertissement')] }, requires: ['scouted'],
      issues: selonLePalier(effet('startMight', -5, 'ennemi'), effet('startMight', -10, 'ennemi')),
    }),
    scene('motivation', 'Motivation', 'test', {
      test: { ...testDe('commandement'), ou: [testDe('intimidation'), testDe('charme')] },
      issues: [reussite(effet('might', 1, 'allie', 'perDR'))],
    }),
    scene('pluie-de-fleches', 'Pluie de flèches', 'combat', { rounds: 2, issues: [combatDeRound] }),
    scene('tenez-votre-position', 'Tenez votre position', 'hold', {
      rounds: 5, test: { ...testDe('corps-a-corps'), ou: [testDe('athletisme')] },
      hold: { breakpoint: 10, maxRounds: 5, enemyBonusPerHold: 10 },
      issues: [reussite(effet('might', -2, 'ennemi'))],
    }),
    scene('compte-a-rebours', 'Compte à rebours', 'test', {
      rounds: 3, test: { ...testDe('corps-a-corps'), ou: [testDe('athletisme')] },
      issues: [reussite(effet('might', -10)), { on: 'echec', chains: [sceneId('motivation')] }],
    }),
    scene('percee', 'Percée', 'combat', {
      rounds: 3, issues: [
        { ...reussite(effet('might', 10, 'allie')), when: 'combatWon' },
        { on: 'echec', when: 'combatLost', chains: [sceneId('charge')] },
      ],
    }),
    scene('ligne-de-mire', 'Ligne de mire', 'test', {
      test: { ...testDe('corps-a-corps'), ou: [testDe('projectiles')] }, generalDownOn: 'success',
      issues: [
        reussite(effet('might', -5, 'ennemi')),
        { ...reussite(effet('might', -5, 'ennemi')), when: 'generalDown' },
      ],
    }),
    scene('survol', 'Survol', 'test', {
      test: testDe('chevaucher'), generalDownOn: 'stupefying',
      issues: [
        reussite(effet('might', -5, 'ennemi')),
        { ...reussite(effet('might', -15, 'ennemi')), when: 'generalDown' },
        { on: 'echec', palier: 'stupefiant', chains: [sceneId('charge')] },
      ],
    }),
    scene('charge', 'Charge', 'combat', { rounds: 2, issues: [combatDeRound] }),
    scene('duel', 'Duel', 'combat', {
      issues: [
        { ...reussite(effet('might', -20, 'ennemi')), when: 'noIntervention' },
        { ...reussite(effet('might', -10, 'ennemi')), when: 'intervention', chains: [sceneId('charge')] },
        { on: 'echec', when: 'combatLost', battle: [effet('might', -20, 'allie')] },
      ],
    }),
    scene('intrus', 'Intrus', 'threat', { threat: { penalty: -20 } }),
    scene('rassemblement', 'Rassemblement', 'rally', { test: testDe('resistance') }),
    {
      id: 'exercice-au-camp', type: 'activities', label: 'Exercice au camp', icon: 'action/attaquer', contexts: ['interlude'], source,
      flow: { kind: 'test', test: testDe('athletisme'), reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } }, temps: { activites: 1 }, stake: 'Faire un exercice au camp', stakeForm: 'descripteur',
    },
  ],
  'mass-battle.json': {
    id: 'mass-battle', type: 'mass-battle', label: 'Aléas de bataille',
    puissanceDeBase: 30, provenanceDeLaBase: { source }, powerEstimate: [], mightModifiers: [], warMachines: [], structures: [], travaux: [],
    hazards: {
      die: { n: 1, sides: 10 },
      entries: [
        { id: 'tempete', min: 1, max: 5, label: 'Tempête', desc: 'Le vent se lève.', source },
        { id: 'peur', min: 6, max: 10, label: 'Peur', desc: 'La troupe vacille.', source },
      ],
    },
  },
});
