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
import { branche, doffice, resolution, si, type Donne } from '../engine/resolution.testkit';
import type { BattleOutcome } from '../engine/resolutionDActivite';
import type { FaitDeBataille } from '../data/schemas/grammaire/valeurs/enums';
import { depense, reserve } from '../data/catalogueAvec.testkit';

export type Activite = Extract<NonNullable<LivreDeTest['activities.json']>[number], { flow?: undefined }>;
export const source = { book: 'archives-de-l-empire-2', page: 83 };
const vide = catalogueDeTest({});
export const sceneId = (id: string) => idDeFixtureSousCatalogue('sceneDeBataille', id, undefined, vide);
export const testDe = (id: string, spec?: string) => ({
  skill: { id: idDeFixtureSousCatalogue('skill', id, undefined, vide), ...(spec === undefined ? {} : { spec }) },
  difficulty: 'intermediaire' as const,
});
export const effet = (
  target: BattleOutcome['target'], amount: number, side?: BattleOutcome['side'], scale: BattleOutcome['echelle'] = 'fixed',
): BattleOutcome => ({ type: 'peserSurLaBataille', target, echelle: scale, amount, ...(side ? { side } : {}) });
const enchaine = (id: string) => ({ type: 'enchainerLesScenes' as const, scenes: [sceneId(id)] });
export const auFait = (fait: FaitDeBataille, alors: Donne, sinon?: Donne) => si({ kind: 'faitDeBataille', fait }, alors, sinon);
const selonLePalier = (ordinaire: BattleOutcome, stupefiant: BattleOutcome) => si({ kind: 'slThreshold', op: '>=', value: 'stupefiant' }, stupefiant, ordinaire);
const surEchecStupefiant = (alors: Donne) => si({ kind: 'slThreshold', op: '<=', value: 'stupefiant' }, alors);
const activite = (
  id: string, label: string, context: Activite['contexts'][number], champs: Partial<Activite> = {},
): Activite => ({ id, label, contexts: [context], type: 'activities', icon: 'action/attaquer', source, ...champs });
const preparation = (id: string, label: string, champs: Partial<Activite>): Activite =>
  activite(id, label, 'bataille', { stake: label, stakeForm: 'descripteur', ...champs });
export const scene = (id: string, label: string, sceneKind: Activite['sceneKind'], champs: Partial<Activite> = {}): Activite =>
  activite(id, label, 'bataille-round', { sceneKind, ...(champs.resolution?.kind === 'test' ? { stake: label, stakeForm: 'descripteur' } : {}), ...champs });

const combatDeRound = doffice(auFait('combatWon', branche(effet('might', -1, 'ennemi', 'perHit'), effet('might', -2, 'ennemi', 'perKill'))));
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
      resolution: resolution(testDe('commandement'), [effet('firstRoundBonus', 10)]), difficultyFrom: { gap: 'armyMight', roundTo: 10 },
    }),
    preparation('planification', 'Planification', {
      resolution: resolution(testDe('savoir', 'guerre'), [selonLePalier(effet('allyTestMod', 10), effet('allyTestMod', 20))]),
      assisted: true, grantsFlag: 'planned', testModFrom: 'planningBonus',
    }),
    preparation('infiltration', 'Infiltration', {
      resolution: resolution({ ...testDe('discretion'), combine: testDe('perception') }, [effet('planningBonus', 20)]), requires: ['planned'],
    }),
    preparation('rassembler-des-forces', 'Rassembler des forces', {
      resolution: resolution({ ...testDe('commandement'), ou: [testDe('charme'), testDe('intimidation')] },
        [selonLePalier(effet('startMight', 5, 'allie'), effet('startMight', 10, 'allie'))], [surEchecStupefiant(effet('startMight', -10, 'allie'))]),
    }),
    preparation('reperage', 'Repérage', {
      resolution: resolution({ ...testDe('chevaucher'), combine: testDe('perception') }, [effet('planningBonus', 10)]), grantsFlag: 'scouted',
    }),
    preparation('sabotage', 'Sabotage', {
      resolution: resolution({ ...testDe('discretion'), ou: [testDe('divertissement')] }, [selonLePalier(effet('startMight', -5, 'ennemi'), effet('startMight', -10, 'ennemi'))]),
      requires: ['scouted'],
    }),
    scene('motivation', 'Motivation', 'test', {
      resolution: resolution({ ...testDe('commandement'), ou: [testDe('intimidation'), testDe('charme')] }, [effet('might', 1, 'allie', 'perDR')]),
    }),
    scene('pluie-de-fleches', 'Pluie de flèches', 'combat', { rounds: 2, resolution: combatDeRound }),
    scene('tenez-votre-position', 'Tenez votre position', 'hold', {
      rounds: 5, resolution: resolution({ ...testDe('corps-a-corps'), ou: [testDe('athletisme')] }, [effet('might', -2, 'ennemi')]),
      hold: { breakpoint: 10, maxRounds: 5, enemyBonusPerHold: 10 },
    }),
    scene('compte-a-rebours', 'Compte à rebours', 'test', {
      rounds: 3, resolution: resolution({ ...testDe('corps-a-corps'), ou: [testDe('athletisme')] }, [effet('might', -10)], [enchaine('motivation')]),
    }),
    scene('percee', 'Percée', 'combat', {
      rounds: 3, resolution: doffice(auFait('combatWon', effet('might', 10, 'allie'), enchaine('charge'))),
    }),
    scene('ligne-de-mire', 'Ligne de mire', 'test', {
      resolution: resolution({ ...testDe('corps-a-corps'), ou: [testDe('projectiles')] }, [effet('might', -5, 'ennemi'), auFait('generalDown', effet('might', -5, 'ennemi'))]),
      generalDownOn: 'success',
    }),
    scene('survol', 'Survol', 'test', {
      resolution: resolution(testDe('chevaucher'), [effet('might', -5, 'ennemi'), auFait('generalDown', effet('might', -15, 'ennemi'))], [surEchecStupefiant(enchaine('charge'))]),
      generalDownOn: 'stupefying',
    }),
    scene('charge', 'Charge', 'combat', { rounds: 2, resolution: combatDeRound }),
    scene('duel', 'Duel', 'combat', {
      resolution: doffice(auFait('combatWon', branche(
        auFait('noIntervention', effet('might', -20, 'ennemi')),
        auFait('intervention', branche(effet('might', -10, 'ennemi'), enchaine('charge'))),
      ), effet('might', -20, 'allie'))),
    }),
    scene('intrus', 'Intrus', 'threat', { threat: { penalty: -20 } }),
    scene('rassemblement', 'Rassemblement', 'rally', { resolution: resolution(testDe('resistance')) }),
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
