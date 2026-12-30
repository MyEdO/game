import { MOIS_DE_FIXTURE } from '../engine/profilsDeVoyageDeTest.testkit';
import { lancerLeSoin, soinTenu, validerLeSoin } from './soin.testkit';
import { bibliothequeDe, collectionDuCatalogue, composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, refusAuSiegeDuMonde, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { bonus, effectiveChar } from '../engine/characteristics';
import {
  armyMight,
  armyStartMight,
  battleActivityById,
  fermetureDuRoundSuivant,
  massBattleTrackHit,
  peutTenterAction,
  refusDeSceneDeBataille,
  type MassBattleState,
} from './massBattleFlow';
import type { MassBattleSpec } from '../engine/massBattle';
import { t } from '../i18n';
import { initialNet } from './etat';
import { intentAllowedFor } from './netOwnership';
import { refusDuChoixNomme } from './choixDeFenetre';
import { fenetreDuJeu } from './combatAuto';
import { batailleEnVue } from './batailleEnVue';
import type { CharKey, Combatant } from '../engine/types';
import { faitsDe } from '../engine/faits';
import { campOf } from '../engine/relations';
import { poserLEtat } from '../engine/conditions';
import { blessuresSurLeProfil, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ETATS_DU_COMBAT, REGLES_DU_COMBAT } from '../engine/armesDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { refusDeSoins } from './medicFlow';
import { LIVRE_DES_COMPETENCES } from '../engine/competencesDeTest.testkit';
import { brancherLeCatalogue } from '../engine/policy';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import { LIVRE_DES_EMPREINTES } from './monde/sceneRulesCatalogue.testkit';
import { pratiquer, activiteOuverte, issueDActivite } from './interlude.testkit';
import { buildScene } from './mapSpec';
import { fixtureText } from '../i18n/fixtureText';
import { applyEffects } from './effets/effets';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { entreeDeDonnee, entreeDeJalon, type CompteDeFlux, type EntreeDuJournal } from '../engine/journal';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { etapeCourante } from './cargaison.testkit';
import { avanceEtapeCascade, retenirLesParticipants } from './cascade.testkit';
import { candidatsDeLEtape, participantsDuJet } from './rollSeam';
import * as activites from '../engine/activities';
import { secondReadOf } from './cascade';
import type { CascadeRoll, CascadeStep } from './pendings/cascade';
import { garanti } from '../lib/garanti';
import { redigerLEntree } from '../hote/journal';
import { zonesDeLEcran } from '../hote/ecran/ensemble';
import { fenetreADessiner } from '../hote/gestes';
import { projeter, PROJECTION_SANS_BORNE } from '../hote/projection';
import { depense, reserve } from '../data/catalogueAvec.testkit';

type Activite = Extract<NonNullable<LivreDeTest['activities.json']>[number], { flow?: undefined }>;
type Bande = NonNullable<Activite['issues']>[number];
type EffetDeBataille = NonNullable<Bande['battle']>[number];

const source = { book: 'archives-de-l-empire-2', page: 83 };
const vide = catalogueDeTest({});
const sceneId = (id: string) => idDeFixtureSousCatalogue('sceneDeBataille', id, undefined, vide);
const testDe = (id: string, spec?: string) => ({
  skill: { id: idDeFixtureSousCatalogue('skill', id, undefined, vide), ...(spec === undefined ? {} : { spec }) },
  difficulty: 'intermediaire' as const,
});
const effet = (
  target: EffetDeBataille['target'], amount: number, side?: EffetDeBataille['side'], scale: EffetDeBataille['echelle'] = 'fixed',
): EffetDeBataille => ({ target, echelle: scale, amount, side });
const reussite = (...battle: EffetDeBataille[]): Bande => ({ on: 'reussite', battle });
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
const scene = (id: string, label: string, sceneKind: Activite['sceneKind'], champs: Partial<Activite> = {}): Activite =>
  activite(id, label, 'bataille-round', { sceneKind, ...(champs.tests ? { stake: label, stakeForm: 'descripteur' } : {}), ...champs });

const combatDeRound = reussite(effet('might', -1, 'ennemi', 'perHit'), effet('might', -2, 'ennemi', 'perKill'));
const competenceDeBataille = (id: string, characteristic: CharKey) => ({
  id, characteristic, label: id, acces: 'base' as const, type: 'skills' as const, source,
});
const catalogueDeBataille = catalogueDeTest({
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
    ...['bataille-ouverture', 'bataille-puissance', 'bataille-alea', 'initiative-test-dr', 'initiative-test-agilite'].map((id) => ({ id })),
  ].map((e) => ({
    ...e, type: 'stakes' as const, label: e.id, cascade: 'combat' as const,
    template: 'Résoudre le Test de bataille du banc.', form: 'descripteur' as const, source,
  })),
  'reglesOptionnelles.json': [
    ...REGLES_DU_COMBAT,
    ...LIVRE_DES_COMPETENCES['reglesOptionnelles.json'],
    { id: 'combat-methode-initiative', type: 'reglesOptionnelles', label: 'Méthode d’Initiative', ref: 'LDB 13 l.29',
      group: 'Combat', kind: 'mode', default: 'fixed-i', options: ['fixed-i', 'roll-i', 'roll-bi'] },
    { id: 'vents-tourbillonnants', type: 'reglesOptionnelles', label: 'Vents Tourbillonnants', ref: 'LDB 46 l.179-189',
      group: 'Magie', kind: 'mode', default: 'off', options: ['off', 'scene', 'round'] },
    { id: 'interlude-assister-coute-un-creneau', type: 'reglesOptionnelles', label: 'Créneau de soutien', ref: 'ADE II 08 l.65',
      group: 'Activités', kind: 'flag', default: true },
  ],
  'skills.json': [
    ...LIVRE_DES_COMPETENCES['skills.json'],
    competenceDeBataille('commandement', 'sociabilite'),
    competenceDeBataille('chevaucher', 'agilite'),
    competenceDeBataille('divertissement', 'sociabilite'),
    competenceDeBataille('projectiles', 'capacite-de-tir'),
    competenceDeBataille('resistance', 'endurance'),
    competenceDeBataille('guerison', 'intelligence'),
  ],
  'activities.json': [
    preparation('inspire', 'Discours inspirant', {
      tests: [testDe('commandement')], difficultyFrom: { gap: 'armyMight', roundTo: 10 },
      issues: [reussite(effet('firstRoundBonus', 10))],
    }),
    preparation('planification', 'Planification', {
      tests: [testDe('savoir', 'guerre')], assisted: true, grantsFlag: 'planned', testModFrom: 'planningBonus',
      issues: selonLePalier(effet('allyTestMod', 10), effet('allyTestMod', 20)),
    }),
    preparation('infiltration', 'Infiltration', {
      tests: [testDe('discretion'), testDe('perception')], combined: true, requires: ['planned'],
      issues: [reussite(effet('planningBonus', 20))],
    }),
    preparation('rassembler-des-forces', 'Rassembler des forces', {
      tests: [testDe('commandement'), testDe('charme'), testDe('intimidation')],
      issues: [
        ...selonLePalier(effet('startMight', 5, 'allie'), effet('startMight', 10, 'allie')),
        { on: 'echec', palier: 'stupefiant', battle: [effet('startMight', -10, 'allie')] },
      ],
    }),
    preparation('reperage', 'Repérage', {
      tests: [testDe('chevaucher'), testDe('perception')], combined: true, grantsFlag: 'scouted',
      issues: [reussite(effet('planningBonus', 10))],
    }),
    preparation('sabotage', 'Sabotage', {
      tests: [testDe('discretion'), testDe('divertissement')], requires: ['scouted'],
      issues: selonLePalier(effet('startMight', -5, 'ennemi'), effet('startMight', -10, 'ennemi')),
    }),
    scene('motivation', 'Motivation', 'test', {
      tests: [testDe('commandement'), testDe('intimidation'), testDe('charme')],
      issues: [reussite(effet('might', 1, 'allie', 'perDR'))],
    }),
    scene('pluie-de-fleches', 'Pluie de flèches', 'combat', { rounds: 2, issues: [combatDeRound] }),
    scene('tenez-votre-position', 'Tenez votre position', 'hold', {
      rounds: 5, tests: [testDe('corps-a-corps'), testDe('athletisme')],
      hold: { breakpoint: 10, maxRounds: 5, enemyBonusPerHold: 10 },
      issues: [reussite(effet('might', -2, 'ennemi'))],
    }),
    scene('compte-a-rebours', 'Compte à rebours', 'test', {
      rounds: 3, tests: [testDe('corps-a-corps'), testDe('athletisme')],
      issues: [reussite(effet('might', -10)), { on: 'echec', chains: [sceneId('motivation')] }],
    }),
    scene('percee', 'Percée', 'combat', {
      rounds: 3, issues: [
        { ...reussite(effet('might', 10, 'allie')), when: 'combatWon' },
        { on: 'echec', when: 'combatLost', chains: [sceneId('charge')] },
      ],
    }),
    scene('ligne-de-mire', 'Ligne de mire', 'test', {
      tests: [testDe('corps-a-corps'), testDe('projectiles')], generalDownOn: 'success',
      issues: [
        reussite(effet('might', -5, 'ennemi')),
        { ...reussite(effet('might', -5, 'ennemi')), when: 'generalDown' },
      ],
    }),
    scene('survol', 'Survol', 'test', {
      tests: [testDe('chevaucher')], generalDownOn: 'stupefying',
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
    scene('rassemblement', 'Rassemblement', 'rally', { tests: [testDe('resistance')] }),
    activite('exercice-au-camp', 'Exercice au camp', 'interlude', {
      tests: [testDe('athletisme')], stake: 'Faire un exercice au camp', stakeForm: 'descripteur',
    }),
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

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDeBataille }); });

const groupeDeBataille = () => [
  combattantDeTest({
    id: 'soldat-du-banc', label: 'Soldat', kind: 'heros',
    characteristics: { 'capacite-de-combat': 32, 'capacite-de-tir': 25, force: 35, endurance: 37, initiative: 35,
      agilite: 34, intelligence: 33, sociabilite: 23 },
    skills: [
      { id: 'commandement', characteristic: 'sociabilite', advances: 5 },
      { id: 'corps-a-corps', spec: 'base', characteristic: 'capacite-de-combat', advances: 8 },
      { id: 'resistance', characteristic: 'endurance', advances: 5 },
    ],
  }),
  combattantDeTest({
    id: 'chasseur-du-banc', label: 'Chasseur', kind: 'heros',
    characteristics: { 'capacite-de-combat': 49, 'capacite-de-tir': 42, endurance: 36, initiative: 50, agilite: 44,
      intelligence: 44, sociabilite: 30 },
    skills: [
      { id: 'perception', characteristic: 'initiative', advances: 5 },
      { id: 'discretion', spec: 'rurale', characteristic: 'agilite', advances: 5 },
      { id: 'resistance', characteristic: 'endurance', advances: 5 },
    ],
  }),
];

/** Amorce une bataille avec un groupe de test et le RNG seedé. Par défaut ouvre AUSSI un
 *  interlude doté du budget d'Activités (3 par héros) : c'est le budget UNIQUE dans lequel puise la
 *  préparation de bataille (ADE II 8 l.65 / LDB 23 l.5). Ses Rounds présentent trois Scènes écrites. `interludeLeft: 0` (ou absence) simule une
 *  bataille SANS interlude (aucune préparation possible → Round 1 direct). */
function start(
  spec: Partial<MassBattleSpec> = {},
  party = groupeDeBataille(),
  opts: { interludeLeft?: number } = {},
) {
  seedBattleRng(1234);
  const left = opts.interludeLeft ?? 3;
  const perHero = Object.fromEntries(party.map((h) => [h.id, { left, revenueBrass: 0 }]));
  banc.setState({
    party, battle: null,
    interlude: left > 0 ? { semaines: 3, phase: 'activities', perHero } as any : null,
  });
  banc.getState().amorcerLaBataille({ puissanceAlliee: 50, puissanceEnnemie: 55, plannedRounds: 3, situations: [['motivation', 'ligne-de-mire', 'compte-a-rebours']], ...spec });
}

/** `h` à `advances` Augmentations en Compétence `id` (spécialisée `spec`). */
function aguerri(h: Combatant, id: string, advances: number, spec?: string): Combatant {
  const garde = h.skills.filter((s) => !(s.id === id && s.spec === spec));
  const characteristic = garanti(entreeDe('skills', id, banc.getState().catalogue), id, 'compétence du banc').characteristic;
  return { ...h, skills: [...garde, { id, spec, characteristic, advances }] };
}

/** Le groupe doté de Savoir (Guerre) — Compétence Avancée que la Planification exige (LDB 09 l.30), à `advances`
 *  Augmentations chacun. */
function partyWithWarLore(party = groupeDeBataille(), advances = 5): Combatant[] {
  return party.map((h) => aguerri(h, 'savoir', advances, 'guerre'));
}

/** Budget d'Activités d'interlude restant d'un héros. */
const leftOf = (heroId: string) => banc.getState().interlude?.perHero[heroId]?.left ?? 0;

/** L'étape de bataille que la cascade tient ouverte, `null` sans cascade. */
const etape = (): CascadeStep | null => (banc.getState().pendingCascade ? etapeCourante(banc.getState) : null);

/** Joue l'étape courante, son dé posé à `de` (« Dés fixés ») : un Test, une table ou un dé nu. */
const jeter = (de: number): void => { avanceEtapeCascade(banc.getState, () => de); };

/** Le d100 qui tire le DR `dr` sur la plus basse des cibles de l'étape courante, seconde lecture d'un Test combiné
 *  comprise : le DR est l'écart des dizaines du dé à la cible. LDB 12 l.149 */
function deAuDR(dr: number): number {
  const e = etapeCourante(banc.getState);
  const cible = Math.min(garanti(e.target, e.id, 'cible de l’étape'), e.second?.target ?? Infinity);
  const de = cible - 10 * dr;
  expect(de, `un d100 entre 1 et 95 tire DR ${dr} sous la cible ${cible}`).toBeGreaterThanOrEqual(1);
  expect(de).toBeLessThanOrEqual(95);
  return de;
}

/** Jette l'étape courante au DR `dr` (`deAuDR`), puis la valide. */
const jeterAuDR = (dr: number): void => jeter(deAuDR(dr));

const mbState = (): MassBattleState => banc.getState().massBattle!;

/** Joue le Test spectaculaire de Puissance du Round, l'armée alliée au d100 `deAllie`, l'ennemie au d100 `deEnnemi`. */
const choquer = (deAllie = 50, deEnnemi = 50): void => {
  banc.getState().fenetreChoisir('batailleDeMasse', 'engager', true);
  jeter(deAllie);
  jeter(deEnnemi);
};

/** Quitte le Rassemblement du dernier Round pour l'issue de la bataille. */
const finir = (): void => { banc.getState().fenetreValider('batailleDeMasse'); };

/** L'élément `id` du corps de la fenêtre que l'hôte dessine. */
const dessine = (id: string) => {
  const s = banc.getState();
  return zonesDeLEcran(s, projeter(s, 0, 0, PROJECTION_SANS_BORNE), fenetreADessiner(s), null, null, [])['fenetre.corps'].find((e) => e.id === id);
};
/** Les libellés des puces de la Scène `id` dessinée. */
const pucesDeLaScene = (id: string) => {
  const scene = dessine(`scene/${id}`);
  return scene?.type === 'entite' ? scene.elements.flatMap((e) => (e.type === 'puce' ? [e.libelle] : [])) : [];
};

/** L'entrée du compte `compte`, la Scène ou l'Activité `id` par sa donnée, et les seules entrées `compte` d'un relevé. */
const C = (compte: CompteDeFlux): EntreeDuJournal => ({ sorte: 'compte', compte });
const A = (id: string) => ({ category: 'activities', id }) as const;
const comptes = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'compte');

/** La préparation close, la bataille engage son Round 1 sur son écran, comme la clôture de l'interlude l'engage. */
const auRound = () => {
  banc.getState().engagerLaBataille();
  banc.setState({ screen: 'massBattle' });
};
/** Poste chaque PJ `heroIds` au poste `posteId` (`batailleDeMasse.ajouterAuPoste`). */
const poster = (posteId: string, ...heroIds: string[]) => {
  for (const h of heroIds) banc.getState().fenetreChoisir('batailleDeMasse', 'ajouterAuPoste', posteId, h);
};
/** Poste `heroIds` (défaut : le premier PJ) à la Scène `sceneId`, puis l'engage. */
const engager = (sceneId: string, ...heroIds: string[]) => {
  poster(sceneId, ...(heroIds.length ? heroIds : [banc.getState().party[0].id]));
  banc.getState().fenetreChoisir('batailleDeMasse', 'scene', sceneId);
};
/** Retient les participants de l'étape courante (`retenirLesParticipants`). */
const retenir = (...ids: string[]) => retenirLesParticipants(banc.getState, ids);

/** Le premier héros du groupe qui peut tenter la préparation `id` (`peutTenterAction`), à défaut le premier. */
const meneurCapable = (id: string): string => {
  const { catalogue, party } = banc.getState();
  const def = battleActivityById(id, catalogue)!;
  return (party.find((h) => peutTenterAction(h, def, catalogue)) ?? party[0]).id;
};
/** Ouvre la préparation `id` MENÉE par `heroId`, par défaut `meneurCapable(id)`. */
const prep = (id: string, heroId = meneurCapable(id)) => banc.getState().menerLActionDeBataille(heroId, id);
/** Le refus du dernier geste, dit à l’écran (`refuserGeste`). */
const derniereLigne = () => banc.getState().refus?.raison;

describe('amorcerLaBataille / état', () => {
  it('interlude ouvert : la prépa reste DANS l\'interlude (« Interlude c\'est interlude ») — écran interlude, phase prep', () => {
    start(); // interlude ouvert (budget de préparation)
    const s = banc.getState();
    expect(s.screen).toBe('interlude'); // pas d'écran de bataille séparé : la prépa se joue dans l'interlude
    expect(armyMight(s.massBattle!.allie)).toBe(50);
    expect(armyMight(s.massBattle!.ennemi)).toBe(55);
    expect(s.massBattle?.phase).toBe('prep');
    expect(s.massBattle?.situation).toEqual([]); // composée seulement à `engagerLaBataille`
    expect(s.massBattle?.pool.length).toBeGreaterThan(0);
  });

  it('sans interlude : aucune préparation possible → bataille engagée directement (écran massBattle, phase round)', () => {
    start({}, groupeDeBataille(), { interludeLeft: 0 });
    const s = banc.getState();
    expect(s.screen).toBe('massBattle');
    expect(s.massBattle?.phase).toBe('round'); // Round 1 direct (pas de prep sans budget)
    expect(s.massBattle?.situation.length).toBeGreaterThan(0); // situation composée à l'engagement
  });

  it('refuse de s\'ouvrir en plein combat tactique', () => {
    banc.setState({ massBattle: null, battle: { combatants: [] } as any });
    banc.getState().amorcerLaBataille({ puissanceAlliee: 40, puissanceEnnemie: 40 });
    expect(banc.getState().massBattle).toBeNull();
  });

  it('le Test d’une préparation est une étape de la cascade, de son genre, qui porte son Activité et son enjeu', () => {
    start();
    prep('inspire');
    expect(etape()).toMatchObject({
      kind: 'bataille-preparation', meta: { activite: 'inspire' }, stake: { key: { kind: 'bataille-preparation', entryId: 'inspire' } },
    });
    expect(activiteOuverte(banc.getState())).toBeNull();
  });
});

describe('Situation par Round (l.114-116) — sous-ensemble, pas tout le catalogue', () => {
  it('une situation authorée est présentée telle quelle (≠ catalogue complet)', () => {
    start({ situations: [['motivation', 'ligne-de-mire']] });
    auRound();
    const mb = mbState();
    expect(mb.situation).toEqual(['motivation', 'ligne-de-mire']);
    expect(mb.situation.length).toBeLessThan(mb.pool.length);
  });

  it('sans situation écrite, un dé désigne la première Scène présentée, les suivantes dans l’ordre de la liste, qui reprend à son début', () => {
    start({ situations: undefined, situationSize: 2, scenes: ['motivation', 'ligne-de-mire', 'compte-a-rebours'], plannedRounds: 2 });
    auRound();
    expect(etape()).toMatchObject({ kind: 'bataille-ouverture', worldOwner: true, de: { spec: { n: 1, sides: 3 } } });
    expect(mbState().situation).toEqual([]);
    jeter(3);
    expect(mbState().situation).toEqual(['compte-a-rebours', 'motivation']);
    banc.setState({ massBattle: { ...mbState(), imposed: ['charge'] } });
    choquer();
    banc.getState().fenetreValider('batailleDeMasse');
    jeter(1);
    expect(mbState()).toMatchObject({ situation: ['motivation', 'ligne-de-mire', 'charge'], imposed: [] });
  });

  it('une liste que la situation contient toute se présente sans dé', () => {
    start({ situations: undefined, situationSize: 2, scenes: ['motivation', 'ligne-de-mire'] });
    auRound();
    expect([etape(), mbState().situation]).toEqual([null, ['motivation', 'ligne-de-mire']]);
  });
});

describe('Discours inspirant (l.71)', () => {
  it('un succès accorde +10 au Test de Puissance du premier Round, que le journal dit', () => {
    start();
    prep('inspire');
    const entrees = capterLesEntrees(banc);
    jeterAuDR(2);
    expect(mbState().firstRoundBonus).toBe(10);
    expect(mbState().activitiesDone).toContain('inspire');
    expect(comptes(entrees)).toEqual([C({
      flux: 'batailleDeMasse', quoi: 'resolution', activite: A('inspire'), effets: [{ target: 'firstRoundBonus', amount: 10 }], enchaine: [],
    })]);
  });

  it('un échec ne donne aucun bonus, et le journal dit l’Activité échouée', () => {
    start();
    prep('inspire');
    const entrees = capterLesEntrees(banc);
    jeterAuDR(-3);
    expect(mbState().firstRoundBonus).toBe(0);
    expect(mbState().activitiesDone).toContain('inspire');
    expect(comptes(entrees)).toEqual([C({ flux: 'batailleDeMasse', quoi: 'resolution', activite: A('inspire'), effets: [], reussie: false, enchaine: [] })]);
  });

  it('sa Difficulté est DÉRIVÉE de l’écart de Puissance (l.71), par le canal générique des Activités', () => {
    start({ puissanceAlliee: 70, puissanceEnnemie: 40 });
    prep('inspire');
    expect(etape()?.difficulty).toBe('facile');

    banc = ouvrirLeBanc({ catalogue: catalogueDeBataille });
    start({ puissanceAlliee: 30, puissanceEnnemie: 60 });
    prep('inspire');
    expect(etape()?.difficulty).toBe('tresDifficile');
  });
});

describe('Activités de bataille pré-combat (l.79-106)', () => {
  it('Planification réussie : +10 permanent aux Tests de Puissance ; débloque l\'Infiltration', () => {
    start({}, partyWithWarLore());
    prep('planification');
    expect(etape()?.meta?.activite).toBe('planification');
    jeterAuDR(3);
    const mb = mbState();
    expect(mb.modificateurAllie).toBe(10); // Succès (DR 3 < 6) → +10 (l.81)
    expect(mb.planned).toBe(true);
    expect(mb.activitiesDone).toContain('planification');
  });

  it('Planification Stupéfiante (DR ≥ 6) : +20 (l.89)', () => {
    start({}, partyWithWarLore(undefined, 40));
    prep('planification');
    jeterAuDR(6);
    expect(mbState().modificateurAllie).toBe(20);
  });

  it('Sabotage requiert le Repérage ; réduit la Puissance ennemie de départ (l.104-106)', () => {
    start();
    prep('sabotage');
    expect(etape()).toBeNull();
    prep('reperage');
    jeterAuDR(2);
    expect(mbState().scouted).toBe(true);
    prep('sabotage');
    jeterAuDR(2);
    expect(armyStartMight(mbState().ennemi)).toBe(50); // 55 − 5
    expect(armyMight(mbState().ennemi)).toBe(50);
  });

  it('Rassembler des forces (l.96) : Stupéfiant → +10 de Puissance de DÉPART (le plafond suit)', () => {
    start({ puissanceAlliee: 50 }, groupeDeBataille().map((h) => aguerri(h, 'commandement', 40)));
    prep('rassembler-des-forces');
    jeterAuDR(6);
    expect(armyStartMight(mbState().allie)).toBe(60);
    expect(armyMight(mbState().allie)).toBe(60);
  });

  it('budget UNIQUE : sans interlude ouvert, AUCUNE préparation possible (Round 1 direct)', () => {
    start({}, partyWithWarLore(), { interludeLeft: 0 });
    expect(banc.getState().interlude).toBeNull();
    prep('inspire');
    expect(etape()).toBeNull();
    prep('planification');
    expect(etape()).toBeNull();
  });
});

describe('Meneur qui ne peut pas tenter (LDB 09 l.30, ADE II 8 l.65, l.116) : refus NOMMÉ, jamais un remplaçant', () => {
  /** Met un héros hors d'action par la couture des États (LDB 16 l.113). */
  const ko = (h: Combatant): Combatant => { const c = structuredClone(h); poserLEtat(c, 'inconscient', 1, banc.getState().catalogue, { auteur: null }); return c; };

  it('Planification (soutenable) : le meneur sans Savoir (Guerre) est refusé, budget intact', () => {
    start(); // soldat + chasseur, aucun n'a d'Augmentation en Savoir (Guerre)
    const [a, b] = banc.getState().party;
    prep('planification', a.id);
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'postedCannot', qui: [a.label], action: 'Planification' });
    expect([leftOf(a.id), leftOf(b.id)]).toEqual([3, 3]);
  });

  it('Planification : le meneur sans Savoir (Guerre) n’est pas remplacé par celui qui l’a', () => {
    const [soldat, chasseur] = groupeDeBataille();
    start({}, [partyWithWarLore([soldat])[0], chasseur]);
    prep('planification', chasseur.id);
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'postedCannot', qui: [chasseur.label], action: 'Planification' });
  });

  it('Activité SOLO : le meneur Inconscient n’est pas remplacé (Discours inspirant)', () => {
    const [soldat, chasseur] = groupeDeBataille();
    start({}, [ko(soldat), chasseur]);
    prep('inspire', soldat.id);
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'postedCannot', qui: [soldat.label], action: 'Discours inspirant' });
  });

  it('Activité COMBINÉE : le meneur hors d’état de la tenter → refus nommé (Repérage)', () => {
    const [soldat, chasseur] = groupeDeBataille().map(ko);
    start({}, [soldat, chasseur]);
    prep('reperage', soldat.id);
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'postedCannot', qui: [soldat.label], action: 'Repérage' });
  });

  it('Scène de Round : ses postés hors d’état de la tenter → refus nommé (Motivation)', () => {
    start({ situations: [['motivation']] }, groupeDeBataille(), { interludeLeft: 0 });
    const [a, b] = banc.getState().party;
    const cible = () => batailleEnVue(banc.getState())!.scenes[0].postes!.find((p) => p.id === a.id)!.test?.cible;
    expect(cible(), 'le Test que chacun y ferait').toBeGreaterThan(0);
    poster('motivation', a.id, b.id);
    banc.setState({ party: banc.getState().party.map(ko) });
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'motivation');
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'postedCannot', qui: [a.label, b.label], action: 'Motivation' });
  });

  it('Scène de Round : aucun PJ posté → refus nommé, aucun Personnage élu d’office (ADE II 08 l.118)', () => {
    start({ situations: [['motivation']] }, groupeDeBataille(), { interludeLeft: 0 });
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'motivation');
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'aucunPoste', action: 'Motivation' });
    expect(mbState().actedHeroes).toEqual([]);
  });
});

describe('Test combiné d\'Activité (l.75/102) — un jet vs deux compétences', () => {
  it('un effet de DR à chaque Compétence du Repérage compte à chacune des deux lectures (LDB 10 l.19 ; LDB 12 l.206)', () => {
    const lire = (bonus: number): number[] => {
      start({}, groupeDeBataille().map((h) => Object.assign(h, { activeEffects: [{ label: 'Œil vif', bonus: 0, duration: { scale: 'adventure' }, drBonus: ['chevaucher', 'perception'].map((id, i) => ({ skill: { id }, bonus: bonus * (i + 1) })) }] as never })));
      prep('reperage');
      const { id } = etape()!;
      banc.getState().jetLancer('cascade', id);
      banc.getState().jetImposerLeResultat('cascade', 1, id);
      const jete = etape()!;
      return [(jete.result as CascadeRoll).sl, secondReadOf(jete.second, jete.result as CascadeRoll)!.sl];
    };
    const [a, b] = lire(0);
    banc = ouvrirLeBanc({ catalogue: catalogueDeBataille });
    const [a2, b2] = lire(1);
    expect([a2 - a, b2 - b].sort()).toEqual([1, 2]);
  });

  it('Repérage combiné : les deux lectures réussies → +10 au bonus de Planification, scouted', () => {
    start();
    prep('reperage');
    const e = etape()!;
    expect(e.meta?.activite).toBe('reperage');
    expect(e.second?.target).toBeGreaterThan(0); // seconde lecture = Test combiné
    jeterAuDR(2);
    expect(mbState().scouted).toBe(true);
    expect(mbState().planningBonus).toBe(10);
  });

  it('Avantage de Test : le dé du Test combiné est modulé pour ses DEUX Tests (CRB 024 l.50-54 ; LDB 12 l.206)', () => {
    start();
    prep('reperage');
    const e = etape()!;
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: e.actorId!, label: 'Source', ops: [{ op: 'grantReverseToken', sens: 'avantage', entreDeuxAventures: true, illimite: true }] }]);
    expect(Math.min(e.target!, e.second!.target), 'témoin : 17 réussit les deux Tests, 71 en rate un').toBeGreaterThanOrEqual(17);
    expect(Math.min(e.target!, e.second!.target)).toBeLessThan(71);
    imposerLesD100(71);
    banc.getState().jetLancer('cascade', e.id);
    vi.restoreAllMocks();
    const jete = etape()!;
    const r = jete.result as CascadeRoll;
    expect(r).toMatchObject({ roll: 17, success: true });
    expect(secondReadOf(jete.second, r)?.success).toBe(true);
  });

  it('Résilience sur un Test combiné à moitié réussi : la réussite forcée vaut pour ses DEUX lectures (LDB 17 l.68 ; LDB 12 l.206)', () => {
    start();
    prep('reperage');
    const e = etape()!;
    const [bas, haut] = [e.target!, e.second!.target].sort((x, y) => x - y);
    expect(haut, 'les deux cibles diffèrent : un dé entre elles réussit l’une et rate l’autre').toBeGreaterThan(bas);
    banc.getState().jetLancer('cascade', e.id);
    banc.getState().jetImposerLeResultat('cascade', haut, e.id);
    banc.setState({ party: banc.getState().party.map((h) => (h.id === e.actorId ? { ...h, resilience: 1 } : h)) });
    banc.getState().jetForcerLaReussite('cascade', e.id);
    const jete = etape()!;
    const r = jete.result as CascadeRoll;
    expect(r.success).toBe(true);
    expect(secondReadOf(jete.second, r)?.success, 'la seconde lecture du dé forcé').toBe(true);
  });

  it.each([
    { seconde: 'plus basse', chevaucher: 30, perception: 0 },
    { seconde: 'plus haute', chevaucher: 0, perception: 30 },
  ])('DR rapide, seconde cible $seconde : la Résilience choisit le meilleur dé qui réussit les deux lectures (LDB 12 l.102, l.206 ; LDB 17 l.68)', ({ chevaucher, perception }) => {
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({ ...livre, regles: { ...livre.regles, 'test-dr-rapide': true } }));
    start({}, groupeDeBataille().map((h) => aguerri(aguerri(h, 'chevaucher', chevaucher), 'perception', perception)));
    prep('reperage');
    const e = etape()!;
    const [bas, haut] = [e.target!, e.second!.target].sort((x, y) => x - y);
    expect(e.second!.target === bas, 'témoin : la seconde cible est la plus basse des deux, ou la plus haute').toBe(perception < chevaucher);
    expect(haut).toBeGreaterThan(bas);
    banc.getState().jetLancer('cascade', e.id);
    banc.getState().jetImposerLeResultat('cascade', haut, e.id);
    banc.setState({ party: banc.getState().party.map((h) => (h.id === e.actorId ? { ...h, resilience: 1 } : h)) });
    banc.getState().jetForcerLaReussite('cascade', e.id);
    const jete = etape()!;
    expect(jete.result, 'en DR rapide, le meilleur dé est le plus haut qui réussit (LDB 12 l.102)').toMatchObject({ roll: bas, success: true });
    expect(secondReadOf(jete.second, jete.result as CascadeRoll)?.success).toBe(true);
    banc.getState().jetImposerLeResultat('cascade', haut, e.id);
    expect(etape()!.result, 'le dé choisi qui rate une lecture est refusé').toMatchObject({ roll: bas });
  });

  it.each([
    ['une seule lecture réussie', 'entre', false],
    ['les deux lectures ratées', 'au-dessus', true],
  ])('un double, %s, dé %s : Maladresse %s (LDB 12 l.127, l.206)', (_cas, ou, maladresse) => {
    start({}, groupeDeBataille().map((h) => aguerri(h, 'perception', 30)));
    prep('reperage');
    const e = etape()!;
    const [bas, haut] = [e.target!, e.second!.target].sort((x, y) => x - y);
    const double = garanti([11, 22, 33, 44, 55, 66, 77, 88].find((d) => (ou === 'entre' ? d > bas && d <= haut : d > haut)), ou, 'double de fixture');
    const espion = vi.spyOn(activites, 'matchBattleOutcomes');
    jeter(double);
    const { issue } = garanti(espion.mock.calls[0], ou, 'bandes lues')[1];
    espion.mockRestore();
    expect(issue).toMatchObject({ reussi: false, maladresse });
  });

  it('Infiltration combinée : une seule lecture réussie NE réussit PAS l\'Activité', () => {
    start({}, partyWithWarLore());
    prep('planification');
    jeterAuDR(2);
    prep('infiltration');
    const e = etape()!;
    expect(e.meta?.activite).toBe('infiltration');
    const [bas, haut] = [e.target!, e.second!.target].sort((x, y) => x - y);
    expect(haut, 'les deux cibles diffèrent : un dé entre elles réussit l’une et rate l’autre').toBeGreaterThan(bas);
    const modBefore = mbState().modificateurAllie;
    jeter(haut);
    expect(mbState().modificateurAllie).toBe(modBefore); // aucun gain
    expect(mbState().activitiesDone).toContain('infiltration');
  });
});

describe('Scènes cinématiques — les PJ postés y participent (l.116-118)', () => {
  it('deux PJ résolvent deux Scènes ; les deltas se CUMULENT avant le clash', () => {
    start({ situations: [['ligne-de-mire', 'compte-a-rebours']] });
    auRound();
    const [a, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', a);
    jeterAuDR(2);
    engager('compte-a-rebours', b);
    jeterAuDR(2);
    const mb = mbState();
    expect(armyMight(mb.ennemi)).toBe(55 - 10 - 10); // cumul (−10 Ligne de mire [succès → général tombe], −10 Compte à rebours)
    expect(mb.actedHeroes).toEqual([a, b]);
    expect(mb.resolvedScenes).toEqual(expect.arrayContaining(['ligne-de-mire', 'compte-a-rebours']));
  });

  it('une fois tous les PJ engagés, plus aucune Scène de Test ne s\'ouvre', () => {
    start({ situations: [['ligne-de-mire', 'compte-a-rebours', 'motivation']] });
    auRound();
    const [a, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', a);
    jeterAuDR(2);
    engager('compte-a-rebours', b);
    jeterAuDR(2);
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'motivation');
    expect(etape()).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'allActed' });
  });

  it('Ligne de mire : le général tombe sur un SUCCÈS (l.208, DR < 6 suffit) → −10', () => {
    start({ situations: [['ligne-de-mire']] });
    auRound();
    engager('ligne-de-mire');
    jeterAuDR(2);
    expect(armyMight(mbState().ennemi)).toBe(55 - 10); // −5 (succès) −5 (général tombé)
  });

  it('Survol : le général ne tombe (−15) qu\'au Succès Stupéfiant (DR ≥ 6, l.217)', () => {
    start({ situations: [['survol'], ['survol']] });
    auRound();
    engager('survol');
    jeterAuDR(2);
    expect(armyMight(mbState().ennemi)).toBe(55 - 5); // −5 seulement, général debout
  });

  it('la chute du général au Survol suit le cœur de la partie au moment de valider', () => {
    const id = 'survol-du-banc';
    const livre = livreDe(catalogueDeBataille);
    const quatrieme = catalogueDeTest({
      ...livre,
      'activities.json': [
        ...livre['activities.json']!,
        scene(id, 'Survol du banc', 'test', {
          tests: [{ characteristic: 'initiative', difficulty: 'intermediaire' }], generalDownOn: 'stupefying',
          issues: [{ ...reussite(effet('might', -15, 'ennemi')), when: 'generalDown' }],
        }),
      ],
    });
    const cinquieme = composer(bibliothequeDe(quatrieme), { ...quatrieme.composition, coeur: '5e' });
    const pilote = combattantDeTest({ id: 'pilote', kind: 'heros', characteristics: { initiative: 65 } });
    function survolAvec(catalogue: Catalogue): number {
      banc.recomposer(catalogue);
      start({ puissanceEnnemie: 50, situations: [[id]] }, [pilote], { interludeLeft: 0 });
      poster(id, pilote.id);
      expect(batailleEnVue(banc.getState())?.scenes).toMatchObject([{ id, engager: { refus: null } }]);
      banc.getState().fenetreChoisir('batailleDeMasse', 'scene', id);
      const etapeId = etapeCourante(banc.getState).id;
      banc.getState().jetLancer('cascade', etapeId);
      banc.getState().jetImposerLeResultat('cascade', 12, etapeId);
      expect(etape()?.result).toMatchObject({ roll: 12, target: 65, success: true, sl: 5 });

      brancherLeCatalogue(() => quatrieme);
      try {
        banc.getState().jetValider('cascade');
      } finally {
        brancherLeCatalogue(() => banc.getState().catalogue);
      }
      return armyMight(mbState().ennemi);
    }

    expect([quatrieme, cinquieme, quatrieme].map(survolAvec)).toEqual([50, 35, 50]);
  });

  it('Survol : Échec Stupéfiant impose une Charge au Round suivant (l.217)', () => {
    const origine = banc.getState().catalogue;
    const survol = entreeDe('activities', 'survol', origine)!;
    const charge = entreeDe('activities', 'charge', origine)!;
    const idSurvol = idDeFixtureSousCatalogue('sceneDeBataille', 'survol-prive', undefined, origine);
    const idCharge = idDeFixtureSousCatalogue('sceneDeBataille', 'charge-privee', undefined, origine);
    const nomCharge = 'Charge de la réserve';
    const livre = livreDe(origine);
    const catalogue = catalogueDeTest({ ...livre, 'activities.json': [
      ...livre['activities.json']!,
      { ...survol, id: idSurvol, issues: survol.issues!.map((bande) => bande.chains
        ? { ...bande, chains: bande.chains.map((id) => id === charge.id ? idCharge : id) } : bande) },
      { ...charge, id: idCharge, label: nomCharge },
    ] });
    expect(refusDeSceneDeBataille(banc.getState(), idSurvol, origine)).toEqual({ motif: 'sceneHorsSituation' });
    banc.recomposer(catalogue);
    start({ scenes: [idSurvol, idCharge], situations: [[idSurvol], ['motivation']] }, undefined, { interludeLeft: 0 });
    expect(mbState().pool).toEqual([idSurvol, idCharge]);
    expect(mbState().situation).toEqual([idSurvol]);
    poster(idSurvol, banc.getState().party[0].id);
    expect(batailleEnVue(banc.getState())?.scenes).toMatchObject([{ id: idSurvol, libelle: survol.label, engager: { refus: null } }]);
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', idSurvol);
    expect(etape()?.meta?.activite).toBe(idSurvol);
    jeterAuDR(-6);
    expect(mbState().imposed).toContain(idCharge);
    expect(banc.getState().journal).toContainEqual(expect.objectContaining({ sorte: 'compte', compte: expect.objectContaining({ enchaine: [A(idCharge)] }) }));
    choquer();
    expect(fermetureDuRoundSuivant(banc.getState())).toBeNull();
    banc.getState().fenetreValider('batailleDeMasse');
    expect(mbState().situation).toContain(idCharge);
  });
});

describe('Scène MENACE (Intrus l.219)', () => {
  /** C12 (#7079) — MUTATION : rétablir l'annonce des menaces au journal (`massBattleFlow.ts`, `engagerLaBataille`). */
  it('l’engagement sous une Menace n’écrit rien au journal : la Vue de bataille porte sa pénalité', () => {
    start({ situations: [['intrus', 'ligne-de-mire']], sceneEncounters: { intrus: { id: 'enc-x' } } });
    const ecrites = capterLesEntrees(banc);
    auRound();
    expect(ecrites).toEqual([]);
    expect(batailleEnVue(banc.getState())!.menace).toBe(-20);
  });

  it('applique −20 aux Tests des autres Scènes, que le jet garde, et est levée par le combat', () => {
    start({ situations: [['intrus', 'ligne-de-mire']], sceneEncounters: { intrus: { id: 'enc-x' } } });
    auRound();
    expect(mbState().activeThreats).toContain('intrus');
    engager('ligne-de-mire');
    const e = etape()!;
    expect(e.target).toBe(Math.max(1, Math.min(99, e.base! - 20)));
    banc.getState().jetLancer('cascade', e.id);
    expect(etape()!.target).toBe(e.target); // la résolution garde la cible sous la Menace
    banc.getState().jetValider('cascade');
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'intrus', hits: 3, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Sanguinaire'), count: 3, enVue: true }] } as any,
      battle: null,
    });
    banc.getState().fenetreFermer('victoire');
    expect(mbState().activeThreats).not.toContain('intrus');
    expect(mbState().resolvedScenes).toContain('intrus');
  });
});

describe('Enchaînement de Scènes (l.169) : Compte à rebours échoué → Motivation imposée', () => {
  it('impose la Scène de Motivation au Round suivant, que le journal dit avec l’échec', () => {
    start({ situations: [['compte-a-rebours'], ['ligne-de-mire']] });
    auRound();
    engager('compte-a-rebours');
    const entrees = capterLesEntrees(banc);
    jeterAuDR(-2);
    expect(mbState().imposed).toContain('motivation');
    expect(comptes(entrees)).toEqual([C({
      flux: 'batailleDeMasse', quoi: 'resolution', scene: A('compte-a-rebours'), effets: [], reussie: false, enchaine: [A(sceneId('motivation'))],
    })]);
    choquer();
    banc.getState().fenetreValider('batailleDeMasse');
    expect(mbState().situation).toContain('motivation');
    expect(mbState().imposed).toEqual([]);
  });
});

describe('Compte à rebours réussi (l.169)', () => {
  it('le journal dit l’effet appliqué, son camp résolu, sans enchaînement', () => {
    start({ situations: [['compte-a-rebours']] });
    auRound();
    engager('compte-a-rebours');
    const entrees = capterLesEntrees(banc);
    jeterAuDR(2);
    expect(comptes(entrees)).toEqual([C({
      flux: 'batailleDeMasse', quoi: 'resolution', scene: A('compte-a-rebours'), effets: [{ target: 'might', side: 'ennemi', amount: -10 }], enchaine: [],
    })]);
  });
});

describe('Scène de COMBAT — touches ET kills (l.139)', () => {
  it('massBattleTrackHit ne compte que les touches HÉROS → ENNEMI', () => {
    start({ situations: [['charge']] });
    auRound();
    const mb = mbState();
    banc.setState({ massBattle: { ...mb, combatScene: { sceneId: 'charge', hits: 0, hitters: [] } } });
    const hero = { id: 'h1', kind: 'heros', bodyShape: 'biped' } as unknown as Combatant;
    const foe = { id: 'e1', kind: 'ennemi', bodyShape: 'biped' } as unknown as Combatant;
    const other = { id: 'h2', kind: 'heros', bodyShape: 'biped' } as unknown as Combatant;
    const g = banc.getState; const s = banc.setState;
    massBattleTrackHit(g, s, hero, foe);
    massBattleTrackHit(g, s, hero, foe);
    massBattleTrackHit(g, s, other, foe);
    massBattleTrackHit(g, s, foe, hero); // ennemi → héros : ignoré
    const cs = mbState().combatScene!;
    expect(cs.hits).toBe(3);
    expect(cs.hitters).toEqual(['h1', 'h2']);
  });

  it('Charge (l.139) : réduction = −1/touche + −2/kill (5 touches + 1 kill = −7)', () => {
    start({ situations: [['charge']] });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'charge', hits: 5, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Mutant'), count: 1, enVue: true }] } as any,
      battle: null,
    });
    banc.getState().fenetreFermer('victoire');
    const after = mbState();
    expect(armyMight(after.ennemi)).toBe(55 - 7);
    expect(after.combatScene).toBeUndefined();
    expect(after.resolvedScenes).toContain('charge');
    expect(banc.getState().screen).toBe('massBattle');
  });
});

describe('Duel (l.225) — vraie Scène de combat + intervention', () => {
  it('solo (1 frappeur) : ennemi −20', () => {
    start({ situations: [['duel']] });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'duel', hits: 3, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Général'), count: 1, enVue: true }] } as any,
      battle: null,
    });
    banc.getState().fenetreFermer('victoire');
    expect(armyMight(mbState().ennemi)).toBe(55 - 20);
    expect(mbState().imposed).not.toContain('charge');
  });

  it('intervention (≥ 2 frappeurs) : ennemi −10 + Scène de Charge enchaînée', () => {
    start({ situations: [['duel']] });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'duel', hits: 4, hitters: ['h1', 'h2'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Général'), count: 1, enVue: true }] } as any,
      battle: null,
    });
    banc.getState().fenetreFermer('victoire');
    expect(armyMight(mbState().ennemi)).toBe(55 - 10);
    expect(mbState().imposed).toContain('charge');
  });

  it('DÉFAITE du duel (le champion allié perd) → ALLIÉ −20 et la bataille CONTINUE (l.223)', () => {
    start({ situations: [['duel']] });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'duel', hits: 2, hitters: ['h1'] } },
      mode: 'battle', battle: { over: 'defaite', combatants: [] } as any,
    });
    banc.getState().fenetreFermer('repli');
    const after = mbState();
    expect(armyMight(after.allie)).toBe(50 - 20);
    expect(armyMight(after.ennemi)).toBe(55);
    expect(after.phase).toBe('round');
    expect(after.combatScene).toBeUndefined();
    expect(after.resolvedScenes).toContain('duel');
    expect(banc.getState().screen).toBe('massBattle');
    expect(banc.getState().party.every((h) => !h.dead)).toBe(true);
  });

  it('le repli dit chaque État de chaque héros repoussé, tout entier (#6842)', () => {
    start({ situations: [['duel']] });
    auRound();
    const mb = mbState();
    const h = banc.getState().party[0];
    poserLEtat(h, 'munition-logee', 2, banc.getState().catalogue);
    poserLEtat(h, 'inconscient', 1, banc.getState().catalogue, { auteur: null });
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'duel', hits: 2, hitters: [h.id] } },
      mode: 'battle', battle: { over: 'defaite', combatants: [] } as any,
    });
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreFermer('repli');
    expect(faitsDe(entrees).filter((f) => f.genre === 'etat' && f.cible === h.id)).toEqual([
      { genre: 'etat', cible: h.id, camp: 'groupe', id: 'munition-logee', valeur: -2, tous: true },
      { genre: 'etat', cible: h.id, camp: 'groupe', id: 'inconscient', valeur: -1, tous: true },
    ]);
  });
});

describe('combat tactique d’une bataille de masse (#4235)', () => {
  it('lance la rencontre explicitement désignée', () => {
    const party = groupeDeBataille();
    banc.getState().fixerLeGroupe(party);
    banc.getState().lancerLaScene(buildScene({
      id: 'champ-de-bataille',
      label: 'Champ de bataille',
      size: [12, 8],
      heroStart: [1, 2],
      encounters: [
        { id: 'enc-duel', enemies: [{ creature: { id: 'mutant' }, pos: { x: 7, y: 2 } }] },
        { id: 'enc-champion', enemies: [{ creature: { id: 'troll' }, pos: { x: 8, y: 4 } }] },
      ],
    }, banc.getState().catalogue));
    start({ situations: [['duel']], sceneEncounters: { duel: { id: 'enc-champion' } } }, party);
    auRound();
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'duel');

    const { battle, massBattle, screen } = banc.getState();
    expect(battle?.combatants.filter((c) => c.kind === 'ennemi').map((c) => c.creatureId)).toEqual(['troll']);
    expect(massBattle?.combatScene?.sceneId).toBe('duel');
    expect(screen).toBe('campaign');
  });
});

describe('jalons de la bataille de masse (C18, #7051)', () => {
  const jalonsDe = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'jalon');
  const DUEL = { category: 'activities', id: 'duel' } as const;

  it('la Scène de combat engagée s’ouvre sur son jalon, puis le combat de sa rencontre', () => {
    const party = groupeDeBataille();
    banc.getState().fixerLeGroupe(party);
    banc.getState().lancerLaScene(buildScene({
      id: 'champ-de-bataille', label: 'Champ de bataille', size: [12, 8], heroStart: [1, 2],
      encounters: [{ id: 'enc-champion', enemies: [{ creature: { id: 'troll' }, pos: { x: 8, y: 4 } }] }],
    }, banc.getState().catalogue));
    start({ situations: [['duel']], sceneEncounters: { duel: { id: 'enc-champion' } } }, party);
    auRound();
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'duel');
    expect({ jalons: jalonsDe(entrees), combat: !!banc.getState().battle }).toEqual({ jalons: [entreeDeJalon({ flux: 'sceneDeBataille', moment: 'ouverture', scene: DUEL })], combat: true });
  });

  it('la reprise en victoire dit les touches et les neutralisés ; en défaite, les seules touches', () => {
    start({ situations: [['duel']] });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'duel', hits: 3, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Général'), count: 2, enVue: true }] } as any,
      battle: null,
    });
    const victoire = capterLesEntrees(banc);
    banc.getState().fenetreFermer('victoire');
    expect(jalonsDe(victoire)).toEqual([entreeDeJalon({ flux: 'sceneDeBataille', moment: 'cloture', scene: DUEL, issue: 'victoire', touches: 3, neutralises: 2 })]);
    banc.setState({
      massBattle: { ...mbState(), combatScene: { sceneId: 'duel', hits: 3, hitters: ['h1'] } },
      mode: 'battle', battle: { over: 'defaite', combatants: [] } as any,
    });
    const defaite = capterLesEntrees(banc);
    banc.getState().fenetreFermer('repli');
    expect(jalonsDe(defaite)).toEqual([entreeDeJalon({ flux: 'sceneDeBataille', moment: 'cloture', scene: DUEL, issue: 'defaite', touches: 3 })]);
  });

  it('le dernier Test spectaculaire clôt la bataille : l’issue, les deux armées et la destruction', () => {
    start({ plannedRounds: 5, puissanceEnnemie: 5 });
    auRound();
    const entrees = capterLesEntrees(banc);
    choquer();
    finir();
    const mb = mbState();
    expect(jalonsDe(entrees)).toEqual([entreeDeJalon({
      flux: 'batailleDeMasse', moment: 'cloture', issue: 'allie',
      allie: { id: mb.allie.combatant.id, nom: mb.allie.label }, ennemi: { id: mb.ennemi.combatant.id, nom: mb.ennemi.label }, detruite: true,
    })]);
  });
});

describe('Percée (l.173) — vraie Scène de COMBAT + enchaînement sur DÉFAITE', () => {
  it('VICTOIRE : allié +10 (plafonné au départ), pas de Charge imposée', () => {
    start({ situations: [['percee']], sceneEncounters: { percee: { id: 'enc-x' } } });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'percee', hits: 4, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Garde'), count: 3, enVue: true }] } as any,
      battle: null,
    });
    banc.getState().fenetreFermer('victoire');
    expect(armyMight(mbState().allie)).toBe(Math.min(50 + 10, 50)); // plafonné à la Puissance de départ (l.135)
    expect(mbState().imposed).not.toContain('charge');
  });

  it('DÉFAITE : Scène de Charge imposée au Round suivant (combatLost), bataille continue', () => {
    start({ situations: [['percee'], ['motivation']], sceneEncounters: { percee: { id: 'enc-x' } } });
    auRound();
    const mb = mbState();
    banc.setState({
      massBattle: { ...mb, combatScene: { sceneId: 'percee', hits: 1, hitters: ['h1'] } },
      mode: 'battle', battle: { over: 'defaite', combatants: [] } as any,
    });
    banc.getState().fenetreFermer('repli');
    expect(mbState().imposed).toContain('charge');
    expect(armyMight(mbState().allie)).toBe(50);
    expect(mbState().phase).toBe('round');
    choquer();
    banc.getState().fenetreValider('batailleDeMasse');
    expect(mbState().situation).toContain('charge');
  });
});

describe('Tenez votre position (l.161) — Point de rupture + bonus cumulatif', () => {
  /** Ouvre la tenue après `heldRounds` Rounds déjà tenus, au Point de rupture `breakpoint`, tenue par le premier PJ,
   *  aguerri au Corps à corps. L'armée ennemie porte le solde de ces Rounds (ADE II 8 l.163). */
  function openHold(heldRounds = 0, breakpoint = 0) {
    start({ situations: [['tenez-votre-position']], puissanceEnnemie: 55 - 2 * heldRounds }, groupeDeBataille().map((h) => aguerri(h, 'corps-a-corps', 40, 'base')));
    auRound();
    banc.setState({ massBattle: { ...mbState(), sceneState: { 'tenez-votre-position': { breakpoint, held: heldRounds, broken: false } } } });
    engager('tenez-votre-position');
  }
  /** Le PJ jette à DR 1, puis l'armée à `net` DR de plus. */
  const opposer = (net: number) => { jeterAuDR(1); jeterAuDR(1 + net); };

  it('les PJ jettent d’abord ; l’armée s’oppose à eux à sa Puissance nue, bonifiée de +10 par Round tenu (l.161-163)', () => {
    openHold(2);
    const pj = etape()!;
    expect(pj.kind).toBe('bataille-tenue');
    expect(pj.meta?.opposed, 'le jet des PJ ne sait rien de celui de l’armée').toBeUndefined();
    jeterAuDR(1);
    const ennemi = etape()!;
    expect(ennemi).toMatchObject({ kind: 'bataille-tenue-ennemi', worldOwner: true, teste: { puissance: true }, base: 51, target: 51 + 20 });
    expect(ennemi.meta?.opposed).toMatchObject({ attackerId: pj.actorId, test: pj.teste, aT: { sl: 1, base: pj.base, target: pj.target }, defenderMustWin: true });
    expect(mbState().resolvedScenes, 'rien ne se conclut avant le jet de l’armée').toEqual([]);
  });

  it('tenir un Round : le PJ l’emporte → Puissance ennemie −2, Scène réimposée', () => {
    openHold();
    opposer(-1);
    const mb = mbState();
    expect(armyMight(mb.ennemi)).toBe(55 - 2);
    expect(mb.sceneState['tenez-votre-position']).toMatchObject({ held: 1, breakpoint: 0 });
    expect(mb.imposed).toContain('tenez-votre-position');
    expect(mb.resolvedScenes).toContain('tenez-votre-position');
    expect(mb.actedHeroes).toEqual([banc.getState().party[0].id]);
  });

  it('l’ennemi l’emporte de 3 DR → Point de rupture +3, la position tient sous le seuil', () => {
    openHold();
    opposer(3);
    const mb = mbState();
    expect(mb.sceneState['tenez-votre-position']).toMatchObject({ held: 1, breakpoint: 3, broken: false });
    expect(mb.imposed).toContain('tenez-votre-position');
  });

  it('le Point de rupture ≥ 10 conclut la Scène par une déroute (plus de réimposition)', () => {
    openHold(2, 8);
    opposer(4); // breakpoint 12 ≥ 10 → rupture
    const mb = mbState();
    expect(mb.sceneState['tenez-votre-position']).toMatchObject({ breakpoint: 12, broken: true });
    expect(mb.imposed).not.toContain('tenez-votre-position');
    expect(armyMight(mb.ennemi)).toBe(51); // pas de −2 : la position n'a pas tenu
  });

  it('une tenue dit l’effet appliqué et la relance du Round suivant, sans le Point de rupture', () => {
    openHold();
    const entrees = capterLesEntrees(banc);
    opposer(3);
    expect(comptes(entrees)).toEqual([C({
      flux: 'batailleDeMasse', quoi: 'tenue', scene: A('tenez-votre-position'), effets: [{ target: 'might', side: 'ennemi', amount: -2 }], bonus: 10,
    })]);
  });

  it('une rupture dit le Point de rupture et son seuil', () => {
    openHold(2, 8);
    const entrees = capterLesEntrees(banc);
    opposer(4);
    expect(comptes(entrees)).toEqual([C({ flux: 'batailleDeMasse', quoi: 'rupture', scene: A('tenez-votre-position'), pointDeRupture: 12, seuil: 10 })]);
  });

  it('le 5e Round tenu vaut −2, puis la déroute, sans relance promise (ADE II 08 l.163)', () => {
    openHold(4, 0);
    const entrees = capterLesEntrees(banc);
    opposer(3);
    expect(comptes(entrees)).toEqual([
      C({ flux: 'batailleDeMasse', quoi: 'tenue', scene: A('tenez-votre-position'), effets: [{ target: 'might', side: 'ennemi', amount: -2 }] }),
      C({ flux: 'batailleDeMasse', quoi: 'rupture', scene: A('tenez-votre-position'), pointDeRupture: 3, seuil: 10 }),
    ]);
  });
});

describe('Les postés d’une action en sont les participants, réglés par les joueurs (LDB 12 l.187-200 ; ADE II 08 l.118)', () => {
  it('un seul PJ posté → CE PJ jette la Scène, seul', () => {
    start({ situations: [['ligne-de-mire']] });
    auRound();
    const [, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', b);
    expect(etape()).toMatchObject({ actorId: b });
    expect(participantsDuJet(etape()!)).toEqual([b]);
  });

  it('deux postés retenus : le plus fort jette avec le Soutien de l’autre, et les DEUX ont agi', () => {
    start({ situations: [['ligne-de-mire']] });
    auRound();
    const [a, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', a, b);
    retenir(a, b);
    const e = etape()!;
    const autre = e.actorId === a ? b : a;
    expect(candidatsDeLEtape(e)?.map((c) => c.id)).toEqual(expect.arrayContaining([a, b]));
    expect(e.support).toMatchObject({ ids: [autre], count: 1 });
    jeterAuDR(2);
    expect(mbState().actedHeroes).toEqual(expect.arrayContaining([a, b]));
    expect(mbState().actedHeroes).toHaveLength(2);
  });

  it('un posté retenu sur deux : l’autre n’a pas agi et reste libre', () => {
    start({ situations: [['ligne-de-mire', 'compte-a-rebours']] });
    auRound();
    const [a, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', a, b);
    retenir(a);
    expect(etape()).toMatchObject({ actorId: a });
    jeterAuDR(2);
    expect(mbState().actedHeroes).toEqual([a]);
    expect(refusDuChoixNomme(banc.getState(), 'batailleDeMasse', 'ajouterAuPoste', 'compte-a-rebours', b)).toBeNull();
  });

  it('poster un PJ qui a déjà agi est refusé', () => {
    start({ situations: [['ligne-de-mire', 'compte-a-rebours']] });
    auRound();
    const [a, b] = banc.getState().party.map((h) => h.id);
    engager('ligne-de-mire', a);
    jeterAuDR(2);
    expect(refusDuChoixNomme(banc.getState(), 'batailleDeMasse', 'ajouterAuPoste', 'compte-a-rebours', a)).toEqual({ motif: 'choixFerme' });
    poster('compte-a-rebours', a);
    expect(mbState().assignment['compte-a-rebours']).toBeUndefined();
    engager('compte-a-rebours', b);
    expect(etape()).toMatchObject({ actorId: b });
  });

  it('une Activité combinée n’est pas un poste, et le héros NOMMÉ la mène seul', () => {
    start();
    const [a, b] = banc.getState().party.map((h) => h.id);
    expect(refusDuChoixNomme(banc.getState(), 'batailleDeMasse', 'ajouterAuPoste', 'reperage', a)).toEqual({ motif: 'choixFerme' });
    poster('reperage', a);
    expect(mbState().assignment).toEqual({});
    prep('reperage', b);
    const e = etape()!;
    expect(e.actorId).toBe(b);
    expect(e.second?.target).toBeGreaterThan(0); // Test combiné
    expect(e.support).toBeUndefined();
  });

  it('un nouveau Round efface les affectations', () => {
    start({ plannedRounds: 2, situations: [['motivation'], ['ligne-de-mire']] });
    auRound();
    poster('motivation', banc.getState().party[0].id);
    expect(Object.keys(mbState().assignment)).toHaveLength(1);
    choquer();
    banc.getState().fenetreValider('batailleDeMasse');
    expect(mbState().assignment).toEqual({});
  });
});

describe('Activité SOUTENABLE — Planification (l.81 : « peut aider au Test »)', () => {
  /** Le soldat à `fort` Augmentations en Savoir (Guerre), le chasseur à `faible`. */
  const savants = (fort: number, faible: number): Combatant[] => {
    const [soldat, chasseur] = groupeDeBataille();
    return [aguerri(soldat, 'savoir', fort, 'guerre'), aguerri(chasseur, 'savoir', faible, 'guerre')];
  };

  it('le meneur NOMMÉ et un PJ posté en sont les participants', () => {
    start({}, partyWithWarLore());
    const [a, b] = banc.getState().party.map((h) => h.id);
    poster('planification', a, b);
    prep('planification', b);
    retenir(a, b);
    const e = etape()!;
    expect(participantsDuJet(e)).toEqual(expect.arrayContaining([a, b]));
    expect(participantsDuJet(e)).toHaveLength(2);
    expect(e.support?.bonus).toBeGreaterThanOrEqual(10);
    expect(e.second).toBeUndefined(); // Test simple (pas combiné)
  });

  it('en préparation, l’interlude tient la main : la fenêtre de la bataille y poste le Soutien, mais ne s’y termine pas', () => {
    start({}, partyWithWarLore());
    const [a, b] = banc.getState().party.map((h) => h.id);
    expect(fenetreDuJeu(banc.getState())?.cle).toBe('interlude');
    expect(refusDuChoixNomme(banc.getState(), 'batailleDeMasse', 'ajouterAuPoste', 'planification', a)).toBeNull();
    poster('planification', a);
    banc.getState().fenetreChoisir('batailleDeMasse', 'retirerDuPoste', 'planification', a);
    poster('planification', b);
    expect(mbState().assignment).toEqual({ planification: [b] });
    banc.getState().fenetreFermer('batailleDeMasse');
    expect(banc.getState().massBattle).not.toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'jetFerme', fermeture: 'preparationDeBataille' });
    banc.getState().fenetreValider('batailleDeMasse');
    expect([mbState().phase, derniereLigne()]).toEqual(['prep', { motif: 'jetFerme', fermeture: 'preparationDeBataille' }]);
  });

  it('aucun autre PJ posté → meneur SEUL', () => {
    start({}, partyWithWarLore());
    const [a] = banc.getState().party.map((h) => h.id);
    prep('planification', a);
    const e = etape()!;
    expect(e.actorId).toBe(a);
    expect(participantsDuJet(e)).toEqual([a]);
  });

  it('une Activité SOLO (Repérage) n’est pas un poste et reste solo — pas de Soutien', () => {
    start();
    const [a, b] = banc.getState().party.map((h) => h.id);
    poster('reperage', a, b);
    expect(mbState().assignment).toEqual({});
    const meneur = meneurCapable('reperage');
    prep('reperage', meneur);
    const e = etape()!;
    expect(e.meta?.activite).toBe('reperage');
    expect(e.support).toBeUndefined();
    expect(e.actorId).toBe(meneur);
  });

  // #257 ; ADE II 08 l.65, l.81
  it('le meneur jette avec le Soutien d’un posté : CHACUN dépense son Activité', () => {
    start({}, savants(40, 5));
    const [a, b] = banc.getState().party.map((h) => h.id);
    poster('planification', b);
    prep('planification', a);
    retenir(a, b);
    expect(etape()).toMatchObject({ actorId: a, support: { ids: [b] } });
    jeterAuDR(2);
    expect([leftOf(a), leftOf(b)]).toEqual([2, 2]);
  });

  it('le meneur qui ne jette pas, le posté plus fort jetant pour lui, dépense quand même son Activité', () => {
    start({}, savants(40, 5));
    const [a, b] = banc.getState().party.map((h) => h.id);
    poster('planification', a);
    prep('planification', b);
    retenir(a, b);
    expect(etape()).toMatchObject({ actorId: a, support: { ids: [b] } });
    jeterAuDR(2);
    expect([leftOf(a), leftOf(b)]).toEqual([2, 2]);
  });

  it('la règle de la partie éteinte : seul le meneur dépense son Activité', () => {
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({
      ...livre,
      regles: { ...livre.regles, 'interlude-assister-coute-un-creneau': false },
    }));
    start({}, savants(40, 5));
    const [a, b] = banc.getState().party.map((h) => h.id);
    poster('planification', b);
    prep('planification', a);
    retenir(a, b);
    jeterAuDR(2);
    expect([leftOf(a), leftOf(b)]).toEqual([2, 3]);
  });
});

describe('Rassemblement (ADE II 8 l.122)', () => {
  /** Ouvre un Round avec le premier PJ à `pb` Blessures (et ses `conditions`), puis déclenche le Rassemblement. */
  function rallyBlesse(pb = 1, conditions: Combatant['conditions'] = []) {
    start({ situations: [['motivation']] });
    const party = banc.getState().party.map((h, i) => i === 0 ? blessuresSurLeProfil({ ...h, wounds: { ...h.wounds, current: pb }, conditions: [...h.conditions, ...conditions] }) : h);
    banc.setState({ party });
    banc.setState({ massBattle: { ...mbState(), phase: 'round', awaitingNext: true }, screen: 'massBattle' });
    banc.getState().fenetreChoisir('batailleDeMasse', 'rallier', true);
    const e = etape()!;
    expect(e).toMatchObject({ kind: 'bataille-rassemblement', meta: { activite: 'rassemblement' } });
    const hero = banc.getState().party.find((h) => h.id === e.actorId)!;
    return { heroId: hero.id, hero, be: bonus(effectiveChar(hero, 'endurance', banc.getState().catalogue)) };
  }
  const blessuresDe = (id: string) => banc.getState().party.find((h) => h.id === id)!.wounds.current;

  it('Test réussi : le PJ regagne EXACTEMENT DR + Bonus d’Endurance Blessures', () => {
    const { heroId, hero, be } = rallyBlesse();
    const sl = 3;
    expect(be).toBeGreaterThan(0); // le héros a bien un BE — sinon la somme ne mesurerait que le DR
    expect(1 + sl + be).toBeLessThanOrEqual(hero.wounds.max); // sous le plafond : la somme est lisible telle quelle
    jeterAuDR(sl);
    expect(blessuresDe(heroId)).toBe(1 + sl + be);
    expect(mbState().ralliedHeroes).toContain(heroId);
  });

  it('un PJ Inconscient qui regagne des Blessures reprend connaissance, dans l’état comme au journal (LDB 18 l.15)', () => {
    const { heroId } = rallyBlesse(0, [{ id: 'inconscient', value: 1 }]);
    jeterAuDR(1);
    const apres = banc.getState().party.find((h) => h.id === heroId)!;
    expect(apres.conditions.some((c) => c.id === 'inconscient')).toBe(false);
    expect(faitsDe(banc.getState().journal)).toContainEqual({ genre: 'etat', cible: heroId, camp: campOf(apres), id: 'inconscient', valeur: -1 });
  });

  it('Test échoué : aucune Blessure regagnée, et le PJ a consommé son Rassemblement du Round', () => {
    const { heroId } = rallyBlesse();
    jeterAuDR(-2);
    expect(blessuresDe(heroId)).toBe(1);
    expect(mbState().ralliedHeroes).toContain(heroId);
  });

  it('le soin est BORNÉ par le maximum de Blessures', () => {
    const max = groupeDeBataille()[0].wounds.max;
    const { heroId, hero } = rallyBlesse(max - 1);
    jeterAuDR(2); // max − 1 + 2 + BE dépasse le plafond
    expect(blessuresDe(heroId)).toBe(hero.wounds.max);
  });

  it('entre deux Rounds, un héros déjà soigné à une rencontre passée l’est encore, une fois par Round', () => {
    start({ plannedRounds: 3, situations: [['motivation']] });
    auRound();
    const [blesse, soigneur] = banc.getState().party;
    const blesser = (h: Combatant) => blessuresSurLeProfil({ ...h, wounds: { ...h.wounds, current: 1 } });
    banc.setState({ party: [blesser({ ...blesse, soinRencontreUtilise: true }), aguerri(soigneur, 'guerison', 60)] });
    choquer();
    banc.getState().ouvrirLeMedecin(blesse.id);
    expect(soinTenu(banc.getState())).toMatchObject({ mode: 'blessures', healerId: soigneur.id, targetId: blesse.id });
    seedBattleRng(1234);
    lancerLeSoin(banc); validerLeSoin(banc);
    expect(blessuresDe(blesse.id)).toBeGreaterThan(1);
    banc.getState().fenetreFermer('infirmerie');
    banc.setState({ party: banc.getState().party.map((h) => (h.id === blesse.id ? blesser(h) : h)) });
    expect(refusDeSoins(banc.getState(), blesse.id)).toMatchObject({ motif: 'soinDejaRecu' });
    banc.getState().fenetreValider('batailleDeMasse');
    choquer();
    expect(refusDeSoins(banc.getState(), blesse.id)).toBeNull();
  });

  it('entre deux Rounds, un héros boit une potion de son sac, et une autre au Round suivant', () => {
    start({ plannedRounds: 3, situations: [['motivation']] });
    auRound();
    const [blesse, autre] = banc.getState().party;
    const potion = (uid: string) => ({ ...itemFromTrappingById('potion-du-banc', idsDeTest, undefined, undefined, banc.getState().catalogue)!, uid });
    banc.setState({ party: [
      blessuresSurLeProfil({ ...blesse, wounds: { ...blesse.wounds, current: 1 }, items: [potion('p1'), potion('p2')] }), autre,
    ] });
    const sac = () => banc.getState().party[0].items!.map((o) => o.uid);
    choquer();
    banc.getState().utiliserLObjet('p1');
    banc.getState().utiliserLObjet('p2');
    expect([blessuresDe(blesse.id), sac()]).toEqual([1 + bonus(blesse.characteristics.endurance!), ['p2']]);
    banc.getState().fenetreValider('batailleDeMasse');
    choquer();
    banc.getState().utiliserLObjet('p2');
    expect(sac()).toEqual([]);
  });

  it('« tous les Personnages » (l.122) : un PJ NON blessé ouvre aussi son Rassemblement', () => {
    start({ situations: [['motivation']] });
    banc.setState({ massBattle: { ...mbState(), phase: 'round', awaitingNext: true }, screen: 'massBattle' });
    const premier = banc.getState().party[0];
    expect(premier.wounds.current).toBe(premier.wounds.max);
    banc.getState().fenetreChoisir('batailleDeMasse', 'rallier', true);
    expect(etape()).toMatchObject({ actorId: premier.id, meta: { activite: 'rassemblement' } });
  });
});

describe('Budget PARTAGÉ (C2b) — ADE II 8 l.65 : « comme à l\'accoutumée, ils ne peuvent participer qu\'à un maximum de trois Activités »', () => {
  it('une préparation de bataille DÉCRÉMENTE `interlude.perHero.left` (budget UNIQUE)', () => {
    start({}, partyWithWarLore());
    const hero = banc.getState().party[0].id;
    expect(leftOf(hero)).toBe(3);
    prep('planification', hero);
    jeterAuDR(2);
    expect(leftOf(hero)).toBe(2); // une Activité de préparation = une Activité d'interlude
  });

  it('un héros ne peut faire que 3 Activités AU TOTAL (mix prépa bataille + interlude normale) — la 4ᵉ est REFUSÉE', () => {
    // GROUPE À UN SEUL HÉROS : son budget d'interlude (3) est le SEUL budget de préparation → l'épuiser
    // épuise toute la préparation (le budget est UNIQUE, l.65). Repérage réussi débloque le Sabotage.
    start({}, partyWithWarLore(groupeDeBataille().slice(0, 1)));
    const [hero] = banc.getState().party.map((h) => h.id);
    expect(leftOf(hero)).toBe(3);

    prep('planification');
    jeterAuDR(2);
    expect(leftOf(hero)).toBe(2);

    prep('reperage');
    jeterAuDR(2);
    expect(leftOf(hero)).toBe(1);
    expect(mbState().scouted).toBe(true);

    pratiquer(banc.getState, hero, 'exercice-au-camp');
    banc.setState((s) => issueDActivite(s, { roll: 50, success: verdictFixe(true), sl: drFixe(1) }));
    banc.getState().jetValider('cascade');
    expect(leftOf(hero)).toBe(0);

    prep('sabotage');
    expect(etape()).toBeNull();
    pratiquer(banc.getState, hero, 'exercice-au-camp');
    expect(activiteOuverte(banc.getState())).toBeNull();
    expect(derniereLigne()).toEqual({ motif: 'noActivityLeft', qui: banc.getState().party[0].label });
  });

  it('les Scènes de Round ne consomment PAS le budget d\'interlude', () => {
    start({ situations: [['ligne-de-mire']] });
    const hero = banc.getState().party[0].id;
    auRound();
    engager('ligne-de-mire', hero);
    expect(etape()?.kind).toBe('bataille-scene');
    const before = leftOf(hero);
    jeterAuDR(2);
    expect(leftOf(hero)).toBe(before); // Scène de Round hors budget downtime (illimitée par Round)
  });
});

describe('Test spectaculaire, avancement & issue (l.120/124)', () => {
  it('chaque armée jette sa Puissance courante et retire à l’autre 10 + son DR, 5 au moins, sans faire avancer le Round', () => {
    start({ plannedRounds: 3, puissanceAlliee: 60, puissanceEnnemie: 40 });
    auRound();
    const entrees = capterLesEntrees(banc);
    choquer(34, 55);
    expect(comptes(entrees)).toEqual([C({ flux: 'batailleDeMasse', quoi: 'choc', round: 1, pertes: { allie: 10 - 1, ennemi: 10 + 3 } })]);
    const mb = mbState();
    expect({ allie: armyMight(mb.allie), ennemi: armyMight(mb.ennemi) }).toEqual({ allie: 60 - 9, ennemi: 40 - 13 });
    expect(mb.awaitingNext).toBe(true);
    expect(mb.round).toBe(1);
    const vue = batailleEnVue(banc.getState())!;
    expect(vue.armees.map((a) => a.choc), 'chaque Test se lit à la Puissance d’avant le choc').toEqual([
      { puissance: 60, bonus: 0, jet: 34, dr: 3, reussi: true, ote: 13 }, { puissance: 40, bonus: 0, jet: 55, dr: -1, reussi: false, ote: 9 },
    ]);
    expect(vue.gestes[0].heros, 'le Rassemblement nomme qui le tente').toBe(banc.getState().party[0].id);
  });

  it('l’armée alliée jette sous sa préparation, celle du Discours inspirant au premier Round seul (l.71, l.81)', () => {
    start({ plannedRounds: 3, modificateurAllie: 20 });
    banc.setState({ massBattle: { ...mbState(), firstRoundBonus: 10 } });
    auRound();
    const cibles = () => {
      banc.getState().fenetreChoisir('batailleDeMasse', 'engager', true);
      return banc.getState().pendingCascade!.participants.map((e) => [e.worldOwner, e.teste, garanti(e.target, e.id, 'cible') - garanti(e.base, e.id, 'Puissance')]);
    };
    expect(cibles()).toEqual([[true, { puissance: true }, 30], [true, { puissance: true }, 0]]);
    jeter(50);
    jeter(50);
    banc.getState().fenetreValider('batailleDeMasse');
    expect(cibles().map(([, , mod]) => mod)).toEqual([20, 0]);
  });

  it('la validation de la bataille passe au Round suivant et réinitialise l\'état par-Round', () => {
    start({ plannedRounds: 2, situations: [['motivation'], ['ligne-de-mire']] });
    auRound();
    choquer();
    banc.getState().fenetreValider('batailleDeMasse');
    const mb = mbState();
    expect(mb.round).toBe(2);
    expect(mb.awaitingNext).toBe(false);
    expect(batailleEnVue(banc.getState())!.armees.map((a) => a.choc)).toEqual([null, null]);
    expect(mb.resolvedScenes).toEqual([]);
    expect(mb.actedHeroes).toEqual([]);
    expect(mb.situation).toEqual(['ligne-de-mire']);
    choquer();
    finir();
    expect(mbState().phase).toBe('over');
  });

  it('une armée réduite à 0 est détruite, sans jouer les Rounds suivants', () => {
    start({ plannedRounds: 5, puissanceEnnemie: 5 });
    auRound();
    choquer();
    finir();
    const mb = mbState();
    expect(armyMight(mb.ennemi)).toBe(0);
    expect(mb.phase).toBe('over');
    expect(mb.outcome).toBe('allie');
  });
});

describe('Clôture (ADE II 08 l.124)', () => {
  it('le Rassemblement se tient après le dernier Round, avant l’issue', () => {
    start({ plannedRounds: 1 });
    auRound();
    choquer();
    expect(mbState()).toMatchObject({ phase: 'round', awaitingNext: true });
    expect(batailleEnVue(banc.getState())!.gestes.map((g) => [g.libelle, g.refus])).toEqual([['Rassemblement', null], ['Finir la bataille', null]]);
    finir();
    expect(mbState()).toMatchObject({ phase: 'over', awaitingNext: false });
  });

  it('la vue porte l’issue en donnée, et l’hôte la rédige', () => {
    start({ plannedRounds: 1, puissanceEnnemie: 5 });
    auRound();
    choquer();
    finir();
    expect(batailleEnVue(banc.getState())).toEqual({
      round: null, armees: [
        { camp: 'allie', nom: 'Armée des Personnages', puissance: 45, depart: 50, max: 100, bonus: 0, choc: { puissance: 50, bonus: 0, jet: 50, dr: 0, reussi: true, ote: 10 } },
        { camp: 'ennemi', nom: 'Armée ennemie', puissance: 0, depart: 5, max: 100, bonus: 0, choc: { puissance: 5, bonus: 0, jet: 50, dr: -5, reussi: false, ote: 5 } },
      ],
      terrain: null, menace: 0, scenes: [], alea: null, tirerAlea: null, choisirAlea: [], gestes: [], issue: { gagnant: 'allie', rounds: 1 },
    });
    expect(dessine('bataille/issue')).toMatchObject({ texte: 'Armée des Personnages l’emporte', ton: 'reussite', detail: 'Rounds de bataille joués : 1' });
  });

  it('chaque Scène porte ses effets et sa position en donnée, et l’hôte les rédige', () => {
    start({ situations: [['duel', 'intrus', 'tenez-votre-position', 'motivation']] });
    auRound();
    const scenes = () => batailleEnVue(banc.getState())!.scenes;
    expect(scenes().map(({ effets, position }) => [effets, position])).toEqual([
      [[
        { nature: 'issue', effet: { target: 'might', side: 'ennemi', amount: -20 }, echelle: 'fixed', si: 'noIntervention' },
        { nature: 'issue', effet: { target: 'might', side: 'ennemi', amount: -10 }, echelle: 'fixed', si: 'intervention' },
        { nature: 'issue', effet: { target: 'might', side: 'allie', amount: -20 }, echelle: 'fixed', si: 'combatLost' },
      ], null],
      [[{ nature: 'menace', penalite: -20 }], null],
      [[{ nature: 'issue', effet: { target: 'might', side: 'ennemi', amount: -2 }, echelle: 'fixed' }], { pointDeRupture: 0, seuil: 10, rompue: false }],
      [[{ nature: 'issue', effet: { target: 'might', side: 'allie', amount: 1 }, echelle: 'perDR' }], null],
    ]);
    expect(dessine('bataille/round')).toMatchObject({ texte: 'Round de bataille 1 / 3' });
    expect(['duel', 'intrus', 'tenez-votre-position', 'motivation'].map(pucesDeLaScene)).toEqual([
      ['−20 Puiss. ennemie (si duel solo) ; −10 Puiss. ennemie (si intervention) ; −20 Puiss. alliée (si défaite)'],
      ['Menace : -20 aux autres Scènes'],
      ['−2 Puiss. ennemie', 'Point de rupture 0/10'],
      ['+1/DR Puiss. alliée'],
    ]);
    banc.setState({ massBattle: { ...mbState(), sceneState: { 'tenez-votre-position': { breakpoint: 12, held: 2, broken: true } } } });
    expect(scenes()[2].position).toEqual({ pointDeRupture: 12, seuil: 10, rompue: true });
    expect(pucesDeLaScene('tenez-votre-position')[1]).toBe('Position perdue');
  });

  it('sans vainqueur, la vue n’en nomme aucun', () => {
    start({ plannedRounds: 1 });
    auRound();
    banc.setState({ massBattle: { ...mbState(), phase: 'over', outcome: 'egalite' } });
    expect(batailleEnVue(banc.getState())?.issue).toEqual({ gagnant: null, rounds: mbState().round });
    expect(dessine('bataille/issue')).toMatchObject({ texte: 'Aucun vainqueur clair', ton: 'neutre' });
  });

  /** Joue le dernier Round d'une bataille que l'armée alliée perd sans y être détruite. */
  const perdre = () => {
    start({ plannedRounds: 1, puissanceAlliee: 40, puissanceEnnemie: 60 });
    auRound();
    const entrees = capterLesEntrees(banc);
    choquer();
    finir();
    return { entrees, reste: armyMight(mbState().allie) };
  };
  const clotures = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'jalon' && e.jalon.flux === 'batailleDeMasse' ? [e.jalon.detruite] : []));

  it('l’armée alliée vaincue choisit de fuir ou de tenir, et fuit d’office', () => {
    const { entrees, reste } = perdre();
    expect(reste).toBeGreaterThan(0);
    expect(mbState()).toMatchObject({ phase: 'over', outcome: 'ennemi' });
    expect(etape()).toMatchObject({ kind: 'bataille-cloture', actorId: banc.getState().party[0].id, defaultChoice: 'fuir', options: [{ key: 'fuir' }, { key: 'tenir' }] });
    expect(clotures(entrees), 'la clôture attend le choix').toEqual([]);
  });

  it.each([
    { choix: 'fuir', detruite: false },
    { choix: 'tenir', detruite: true },
  ])('$choix : l’armée garde sa Puissance ou la perd toute', ({ choix, detruite }) => {
    const { entrees, reste } = perdre();
    banc.getState().jetRegler('cascade', 'choix', choix, etape()!.id);
    banc.getState().jetValider('cascade');
    expect(etape()).toBeNull();
    expect(armyMight(mbState().allie)).toBe(detruite ? 0 : reste);
    expect(clotures(entrees)).toEqual([detruite]);
  });

  it.each([
    { cas: 'l’ennemi vaincu fuit', spec: { puissanceAlliee: 60, puissanceEnnemie: 40 }, outcome: 'allie' },
    { cas: 'à Puissance égale, personne ne fuit', spec: { puissanceAlliee: 40, puissanceEnnemie: 40 }, outcome: 'egalite' },
    { cas: 'l’armée alliée à 0 est déjà détruite', spec: { puissanceAlliee: 5, puissanceEnnemie: 60 }, outcome: 'ennemi' },
  ])('$cas : aucun choix ne s’ouvre', ({ spec, outcome }) => {
    start({ plannedRounds: 1, ...spec });
    auRound();
    const entrees = capterLesEntrees(banc);
    choquer();
    finir();
    expect(mbState()).toMatchObject({ phase: 'over', outcome });
    expect(etape()).toBeNull();
    expect(clotures(entrees)).toHaveLength(1);
  });
});

describe('Modèle Combattant-armée (Blessures = Puissance)', () => {
  it('l\'armée est un Combattant INANIMÉ : PB courantes = Puissance, PB max = départ, inerte', () => {
    start({ puissanceAlliee: 50, puissanceEnnemie: 55 });
    const ally = mbState().allie.combatant;
    expect(ally.wounds.current).toBe(50);
    expect(ally.wounds.max).toBe(50);
    expect(ally.inert).toBe(true);
    expect(ally.psychImmune).toBe(true);
  });

  it('un gain de Scène est plafonné NATURELLEMENT à la Puissance de départ (l.135)', () => {
    start({ puissanceAlliee: 50, situations: [['motivation']] });
    auRound();
    engager('motivation');
    jeterAuDR(2); // gain tenté, déjà à 50/50
    expect(armyMight(mbState().allie)).toBe(50);
  });

  it('après une perte, un gain de Scène ne remonte pas au-delà du départ', () => {
    start({ puissanceAlliee: 50, plannedRounds: 3, situations: [['motivation'], ['motivation']] });
    auRound();
    choquer();
    const afterClash = armyMight(mbState().allie);
    expect(afterClash).toBeLessThan(50);
    banc.getState().fenetreValider('batailleDeMasse');
    engager('motivation');
    jeterAuDR(2);
    expect(armyMight(mbState().allie)).toBeLessThanOrEqual(50);
    expect(armyMight(mbState().allie)).toBeGreaterThan(afterClash);
  });
});

describe('Le facteur environnemental pèse sur la bataille (ADE II 08 l.309-322)', () => {
  type Facteur = NonNullable<LivreDeTest['mass-battle.json']>['hazards']['entries'][number];
  const EVENT = { category: 'massBattleHazards', id: 'facteur-du-banc' } as const;
  /** Une bataille au Round 1 où pèse un facteur `effets`, que lève la Scène « lever-le-facteur » quand il a une `fin`. */
  const poser = (effets: Partial<Omit<Facteur, 'fin'>> & { fin?: Omit<NonNullable<Facteur['fin']>, 'scene'> }, { champs = {}, spec = {}, party = groupeDeBataille() }: { champs?: Partial<Activite>; spec?: Partial<MassBattleSpec>; party?: Combatant[] } = {}) => {
    const livre = livreDe(banc.getState().catalogue);
    const table = livre['mass-battle.json']!;
    const { fin, ...autres } = effets;
    const facteur: Facteur = { id: EVENT.id, min: 1, max: 10, label: 'Facteur du banc', desc: 'Il pèse.', source, ...autres, ...(fin ? { fin: { scene: { id: sceneId('lever-le-facteur') }, ...fin } } : {}) };
    banc.recomposer(catalogueDeTest({
      ...livre,
      'activities.json': [...livre['activities.json']!, scene('lever-le-facteur', 'Lever le facteur', 'test', { tests: [testDe('corps-a-corps')], ...champs })],
      'mass-battle.json': { ...table, hazards: { die: { n: 1, sides: 10 }, entries: [facteur] } },
      'stakes.json': [...livre['stakes.json']!, ...['bataille-fin-de-round', 'bataille-troupe'].map((id) => ({
        id, type: 'stakes' as const, label: id, cascade: 'combat' as const, template: 'Subir le facteur du banc.', form: 'descripteur' as const, source, entryCategory: 'massBattleHazards' as const,
      }))],
    }));
    start({ situations: [['motivation', 'ligne-de-mire']], ...spec }, party, { interludeLeft: 0 });
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', EVENT.id);
  };
  const roundSuivant = (): void => { banc.getState().fenetreValider('batailleDeMasse'); };
  const lever = (dr: number, ...heros: string[]): void => { engager('lever-le-facteur', ...heros); jeterAuDR(dr); };
  const facteurs = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'donnee' && e.detail?.nature === 'aleaDeBataille' ? [e.detail] : []));
  const perte = (on: 'target' | 'groupe', amount: number) => ({ kind: 'effet' as const, effet: { type: 'ops' as const, on, ops: [{ op: 'wounds' as const, amount, ignoreTB: true, ignoreAP: true }] } });
  const blessures = () => banc.getState().party.map((h) => h.wounds.max - h.wounds.current);

  it('il pèse de Round en Round, un seul à la fois', () => {
    poser({});
    choquer();
    roundSuivant();
    expect(mbState()).toMatchObject({ round: 2, hazard: { id: EVENT.id } });
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', null);
    expect(derniereLigne()).toEqual({ motif: 'aleaDejaPose', alea: 'Facteur du banc' });
  });

  it('la Scène qui y met fin rejoint la situation dès qu’il tombe, puis à chaque Round, et ne se tire pas sans lui', () => {
    poser({ fin: {} });
    expect(mbState().situation).toEqual(['motivation', 'ligne-de-mire', 'lever-le-facteur']);
    expect(mbState().pool).not.toContain('lever-le-facteur');
    expect(batailleEnVue(banc.getState())?.scenes.slice(-1)[0]?.effets[0]).toEqual({ nature: 'facteur', facteur: 'Facteur du banc', resteALEnnemi: false });
    lever(-1);
    expect(mbState().hazard, 'une Scène ratée ne lève rien').toEqual({ id: EVENT.id });
    choquer();
    roundSuivant();
    expect(mbState().situation).toEqual(['motivation', 'ligne-de-mire', 'lever-le-facteur']);
  });

  it('la Scène réussie le lève aussitôt', () => {
    poser({ fin: {} });
    const entrees = capterLesEntrees(banc);
    lever(1);
    expect(mbState().hazard).toBeUndefined();
    expect(facteurs(entrees)).toEqual([{ nature: 'aleaDeBataille', suite: 'fini', puissance: 0 }]);
    choquer();
    roundSuivant();
    expect(mbState().situation).toEqual(['motivation', 'ligne-de-mire']);
  });

  it('une autre Scène réussie ne le lève pas', () => {
    poser({ fin: {} });
    engager('ligne-de-mire');
    jeterAuDR(1);
    expect(mbState().hazard).toEqual({ id: EVENT.id });
  });

  it('il finit au bout d’un Round de plus quand sa fin le dit (l.320)', () => {
    poser({ fin: { rounds: 1 } }, { spec: { plannedRounds: 4 } });
    const entrees = capterLesEntrees(banc);
    lever(1);
    choquer();
    roundSuivant();
    expect(mbState()).toMatchObject({ round: 2, hazard: { id: EVENT.id, finApres: 2 }, situation: ['motivation', 'ligne-de-mire'] });
    choquer();
    roundSuivant();
    expect(mbState().hazard).toBeUndefined();
    expect(facteurs(entrees)).toEqual([{ nature: 'aleaDeBataille', suite: 'finira', rounds: 1 }, { nature: 'aleaDeBataille', suite: 'fini', puissance: 0 }]);
  });

  it('il ne pèse plus que sur l’ennemi quand sa fin le dit (l.319)', () => {
    poser({ fin: { resteALEnnemi: true } });
    const entrees = capterLesEntrees(banc);
    lever(1);
    expect(mbState().hazard).toEqual({ id: EVENT.id, ennemiSeul: true });
    expect(facteurs(entrees)).toEqual([{ nature: 'aleaDeBataille', suite: 'surLEnnemi' }]);
    choquer();
    roundSuivant();
    expect(mbState().situation).toEqual(['motivation', 'ligne-de-mire']);
  });

  it('sa pénalité va aux Tests de Puissance de la seule armée alliée, dans la Vue comme au jet (l.322)', () => {
    poser({ puissance: -10 });
    expect(batailleEnVue(banc.getState())?.armees.map((a) => a.bonus)).toEqual([-10, 0]);
    banc.getState().fenetreChoisir('batailleDeMasse', 'engager', true);
    expect(etape()).toMatchObject({ target: 40, mods: [{ label: 'Facteur du banc', value: -10 }] });
    jeter(50);
    expect(etape()?.target).toBe(55);
  });

  it('chaque point de Puissance que perd l’armée alliée va à l’ennemie, au-delà de son départ, et retombe quand il est levé (l.321)', () => {
    poser({ releve: true, fin: {} }, { spec: { plannedRounds: 4 } });
    const entrees = capterLesEntrees(banc);
    choquer(99, 1);
    const perduParLesAllies = 50 - armyMight(mbState().allie);
    const { pertes } = comptes(entrees).flatMap((e) => (e.sorte === 'compte' && e.compte.flux === 'batailleDeMasse' && e.compte.quoi === 'choc' ? [e.compte] : []))[0]!;
    expect(perduParLesAllies).toBe(pertes.allie);
    expect(armyMight(mbState().ennemi)).toBe(55 - pertes.ennemi + perduParLesAllies);
    expect(armyMight(mbState().ennemi), 'les morts passent le départ de l’ennemi').toBeGreaterThan(55);
    expect(facteurs(entrees)).toEqual([{ nature: 'aleaDeBataille', suite: 'releve', puissance: perduParLesAllies }]);
    roundSuivant();
    lever(1);
    expect([armyMight(mbState().ennemi), armyStartMight(mbState().ennemi)]).toEqual([55 - pertes.ennemi, 55]);
    expect(facteurs(entrees).slice(-1)[0]).toEqual({ nature: 'aleaDeBataille', suite: 'fini', puissance: perduParLesAllies });
  });

  it('les morts relevés tiennent l’armée ennemie debout quand le même choc l’abattrait (l.120, l.321)', () => {
    poser({ releve: true }, { spec: { puissanceEnnemie: 6 } });
    choquer(50, 50);
    expect(armyMight(mbState().ennemi)).toBeGreaterThan(0);
  });

  it('chaque héros vivant joue sa fin de Round, puis la troupe alliée passe son Test, dont l’échec joue le sien (l.315-316)', () => {
    poser({
      finDeRound: perte('groupe', 2),
      troupe: { test: { ...testDe('resistance'), difficulty: 'facile' }, value: 35, echec: perte('groupe', 1) },
    });
    choquer();
    expect(blessures()).toEqual([0, 0]);
    expect(etape()?.kind).toBe('bataille-fin-de-round');
    jeter(1);
    expect(blessures()).toEqual([2, 2]);
    expect(etape()).toMatchObject({ kind: 'bataille-troupe', worldOwner: true, base: 35, target: 75 });
    jeter(90);
    expect(blessures()).toEqual([3, 3]);
    expect(etape()).toBeNull();
    expect(mbState().awaitingNext).toBe(true);
  });

  it('la troupe qui réussit son Test ne fait rien subir (l.316)', () => {
    poser({ troupe: { test: { ...testDe('resistance'), difficulty: 'facile' }, value: 35, echec: perte('groupe', 1) } });
    choquer();
    jeter(10);
    expect(blessures()).toEqual([0, 0]);
  });

  it('tenter une Scène, c’est se déplacer : chacun de ses participants, et lui seul, le subit (l.314, l.320)', () => {
    poser({
      occupants: [{ when: { kind: 'personnageJoueur', who: 'target' }, passive: [{ op: 'effetsDeclenches', effects: [{ trigger: 'onDeplacement', on: 'soi', flow: perte('target', 2) }] }] }],
    });
    engager('motivation', 'chasseur-du-banc');
    jeterAuDR(-1);
    expect(blessures()).toEqual([0, 2]);
  });

  it('la Scène qui le lève épargne le déplacement de qui la réussit', () => {
    poser({
      fin: {},
      occupants: [{ passive: [{ op: 'effetsDeclenches', effects: [{ trigger: 'onDeplacement', on: 'soi', flow: perte('target', 2) }] }] }],
    });
    lever(1);
    expect(blessures()).toEqual([0, 0]);
  });

  it.each([
    [{ suite: 'releve', puissance: 6 }, t('mbf.hazard.releve', { label: 'Facteur du banc', puissance: 6 })],
    [{ suite: 'finira', rounds: 1 }, t('mbf.hazard.finira', { label: 'Facteur du banc', rounds: 1 })],
    [{ suite: 'surLEnnemi' }, t('mbf.hazard.surLEnnemi', { label: 'Facteur du banc' })],
    [{ suite: 'fini', puissance: 0 }, t('mbf.hazard.fini', { label: 'Facteur du banc' })],
    [{ suite: 'fini', puissance: 6 }, t('mbf.hazard.fini.puissance', { label: 'Facteur du banc', puissance: 6 })],
  ] as const)('le journal dit ce qu’il devient : %o', (suite, phrase) => {
    poser({});
    expect(redigerLEntree(entreeDeDonnee(EVENT, { nature: 'aleaDeBataille', ...suite }))).toBe(phrase);
  });

  it('la Scène qui exige une lame refuse qui n’en porte pas (l.318)', () => {
    poser({ fin: {} }, { champs: { lame: true } });
    engager('lever-le-facteur', 'soldat-du-banc');
    expect(derniereLigne()).toMatchObject({ motif: 'postedCannot' });
    banc.setState((s) => ({ party: s.party.map((h, i) => (i ? h : { ...h, items: [{ uid: 'lame', id: 'lame-du-banc', label: fixtureText('Épée'), categorie: 'melee', qualities: [], qty: 1, enc: 1, bladed: true } as unknown as NonNullable<Combatant['items']>[number]] })) }));
    engager('lever-le-facteur', 'soldat-du-banc');
    expect(etape()).toMatchObject({ kind: 'bataille-scene', actorId: 'soldat-du-banc' });
  });

  it('la sortie de la bataille ôte aux héros les pièges qu’ils y ont repérés (l.314)', () => {
    poser({});
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'groupe', label: 'Source', ops: [{ op: 'effetDurable', effet: 'pieges-reperes' }] }]);
    const reperes = () => banc.getState().party.filter((h) => h.activeEffects?.some((e) => e.effectId === 'pieges-reperes')).length;
    expect(reperes()).toBe(2);
    banc.getState().fenetreFermer('batailleDeMasse');
    expect(reperes()).toBe(0);
  });
});

describe('Aléa & fermeture', () => {
  /** La bataille sans interlude : le Round 1 s'ouvre sur son écran, où la fenêtre tient la main. */
  const enRound = () => start({}, undefined, { interludeLeft: 0 });

  it('l’aléa `null` ouvre le tirage de la table des facteurs environnementaux, que le journal dit (ADE II 08 l.309-322)', () => {
    enRound();
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', null);
    expect(etape()).toMatchObject({ kind: 'bataille-alea', worldOwner: true, table: { tableId: 'bataille-alea' } });
    const peur = garanti(collectionDuCatalogue('massBattleHazards', banc.getState().catalogue).find((h) => h.id === 'peur'), 'peur', 'facteur du banc');
    jeter(peur.min);
    expect(mbState().hazard).toEqual({ id: 'peur' });
    expect(entrees).toContainEqual(entreeDeDonnee({ category: 'massBattleHazards', id: 'peur' }, { nature: 'aleaDeBataille' }));
  });

  it('le facteur se choisit par l’id de sa ligne, que l’état, le journal et la Vue désignent (`fenetreChoisir`, ADE II 08 l.309)', () => {
    enRound();
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', 'peur');
    expect(entrees).toEqual([entreeDeDonnee({ category: 'massBattleHazards', id: 'peur' }, { nature: 'aleaDeBataille' })]);
    expect(mbState().hazard).toEqual({ id: 'peur' });
    expect(batailleEnVue(banc.getState())?.alea).toEqual({ libelle: 'Peur', desc: 'La troupe vacille.' });
    expect(redigerLEntree(entrees[0]!)).toBe(t('mbf.hazard', { label: 'Peur' }));
  });

  it.each([null, 'pluie-de-fixture'])('l’aléa offert et posé provient de la table de la partie (%s)', (valeur) => {
    const livre = livreDe(banc.getState().catalogue);
    const table = livre['mass-battle.json']!;
    const pluie = { ...table.hazards.entries[0], id: 'pluie-de-fixture', min: 1, max: 4, label: 'Pluie', desc: 'La pluie tombe.' };
    banc.recomposer(catalogueDeTest({
      ...livre,
      'mass-battle.json': { ...table, hazards: { die: { n: 1, sides: 4 }, entries: [pluie] } },
    }));
    enRound();
    const vue = batailleEnVue(banc.getState());
    expect(vue?.tirerAlea).toMatchObject({ libelle: t('mbf.tirerAlea', { die: '1d4' }), refus: null });
    expect(vue?.choisirAlea).toMatchObject([{ libelle: pluie.label, refus: null }]);
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', valeur);
    if (valeur === null) jeter(4);
    expect(mbState().hazard).toEqual({ id: pluie.id });
  });

  it('le Test spectaculaire utilise les règles de d100 de la partie', () => {
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({
      ...livre,
      regles: { ...livre.regles, 'test-plus-de-100': true, 'test-bandes-auto': 'off' },
    }));
    start({ modificateurAllie: 60 }, undefined, { interludeLeft: 0 });
    const entrees = capterLesEntrees(banc);
    choquer(96, 96);
    expect(comptes(entrees)).toEqual([C({ flux: 'batailleDeMasse', quoi: 'choc', round: 1, pertes: { allie: 6, ennemi: 12 } })]);
  });

  it.each(['lancé', 'fixé', 'inversé'])('le dé %s d’une Scène utilise les bandes de la partie', (geste) => {
    const livre = livreDe(banc.getState().catalogue);
    banc.recomposer(catalogueDeTest({
      ...livre,
      regles: { ...livre.regles, 'test-bandes-auto': 'inverted' },
    }));
    start({ situations: [['motivation']] }, undefined, { interludeLeft: 0 });
    engager('motivation');
    const e = etape()!;
    if (geste === 'inversé') {
      applyEffects(banc.getState, banc.setState, [{
        type: 'ops', on: 'heros', heroId: e.actorId!, label: 'Source', ops: [{ op: 'grantReverseToken' }],
      }]);
    }
    lesDesA(1, geste === 'lancé' ? 96 : 69, () => banc.getState().jetLancer('cascade', e.id));
    if (geste === 'fixé') banc.getState().jetImposerLeResultat('cascade', 96, e.id);
    if (geste === 'inversé') banc.getState().jetInverser('cascade', e.id);
    expect(etape()!.result).toMatchObject({ roll: 96, success: true });
  });

  it.each([
    ['un id hors de la table', () => banc.getState().fenetreChoisir('batailleDeMasse', 'alea', 'grele'), () => ({ motif: 'choixFerme' })],
    ['un choix sur l’aléa déjà posé', () => banc.getState().fenetreChoisir('batailleDeMasse', 'alea', 'tempete'), () => ({ motif: 'aleaDejaPose', alea: 'Peur' })],
    ['un tirage sur l’aléa déjà posé', () => banc.getState().fenetreChoisir('batailleDeMasse', 'alea', null), () => ({ motif: 'aleaDejaPose', alea: 'Peur' })],
  ] as const)('refuse et le dit : %s', (_cas, geste, raison) => {
    enRound();
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', 'peur');
    geste();
    expect([mbState().hazard, banc.getState().refus?.raison]).toEqual([{ id: 'peur' }, raison()]);
  });

  it('coop : le choix de l’aléa est au siège du monde, refusé à l’invité, dans son état comme à la route', () => {
    enRound();
    banc.setState({ net: { ...initialNet(), mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: {}, slots: [0, 1, 0, 0] } });
    const args = ['batailleDeMasse', 'alea', 'peur'];
    expect([intentAllowedFor(banc.getState(), 0, 'fenetreChoisir', args), intentAllowedFor(banc.getState(), 1, 'fenetreChoisir', args)]).toEqual([true, false]);
    banc.setState({ net: { ...banc.getState().net, mode: 'invite', mySeat: 1 } });
    expect(refusDuChoixNomme(banc.getState(), 'batailleDeMasse', 'alea', 'peur')).toEqual(refusAuSiegeDuMonde(banc.getState()));
  });

  it('refuse et le dit : un tirage hors Round', () => {
    start();
    banc.getState().fenetreChoisir('batailleDeMasse', 'alea', null);
    expect([mbState().hazard, banc.getState().refus?.raison]).toEqual([undefined, { motif: 'aleaHorsRound' }]);
  });

  it('la sortie de la bataille de masse la ferme', () => {
    start({}, groupeDeBataille(), { interludeLeft: 0 });
    banc.getState().fenetreFermer('batailleDeMasse');
    expect(banc.getState().massBattle).toBeNull();
  });

  it('la sortie de la bataille de masse REFUSE de clore sous une étape de bataille en cours (#1906)', () => {
    start({ situations: [['motivation']] }, groupeDeBataille(), { interludeLeft: 0 });
    engager('motivation');
    const e = etape()!;
    expect(e.kind).toBe('bataille-scene');
    banc.getState().fenetreFermer('batailleDeMasse');
    expect(banc.getState().massBattle, 'l’étape lit la bataille jusqu’à son issue').not.toBeNull();
    expect(etape()).toEqual(e);
    expect(derniereLigne()).toEqual({ motif: 'jetFerme', fermeture: 'etapesDues' });
  });
});

describe('C18 — les jalons d’une bataille de masse (#7051)', () => {
  const jalons = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'jalon');
  const scene = (id: string) => ({ category: 'activities', id }) as const;

  it('la Scène de combat s’ouvre sur son jalon, avant la rencontre', () => {
    const party = groupeDeBataille();
    banc.getState().fixerLeGroupe(party);
    banc.getState().lancerLaScene(buildScene({
      id: 'champ-de-bataille', label: 'Champ de bataille', size: [12, 8], heroStart: [1, 2],
      encounters: [{ id: 'enc-champion', enemies: [{ creature: { id: 'troll' }, pos: { x: 8, y: 4 } }] }],
    }, banc.getState().catalogue));
    start({ situations: [['duel']], sceneEncounters: { duel: { id: 'enc-champion' } } }, party);
    auRound();
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreChoisir('batailleDeMasse', 'scene', 'duel');
    expect(jalons(entrees)).toEqual([entreeDeJalon({ flux: 'sceneDeBataille', moment: 'ouverture', scene: scene('duel') })]);
  });

  it('la Scène de combat remportée se clôt sur ses touches et ses ennemis neutralisés', () => {
    start({ situations: [['percee']], sceneEncounters: { percee: { id: 'enc-x' } } });
    auRound();
    banc.setState({
      massBattle: { ...mbState(), combatScene: { sceneId: 'percee', hits: 4, hitters: ['h1'] } },
      pendingVictory: { xp: 0, gold: { gold: 0, silver: 0, brass: 0 }, defeated: [{ nom: fixtureText('Garde'), count: 3, enVue: true }] } as any,
      battle: null,
    });
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreFermer('victoire');
    expect(jalons(entrees)).toEqual([entreeDeJalon({ flux: 'sceneDeBataille', moment: 'cloture', scene: scene('percee'), issue: 'victoire', touches: 4, neutralises: 3 })]);
  });

  it('la Scène de combat perdue se clôt sur ses touches', () => {
    start({ situations: [['percee'], ['motivation']], sceneEncounters: { percee: { id: 'enc-x' } } });
    auRound();
    banc.setState({
      massBattle: { ...mbState(), combatScene: { sceneId: 'percee', hits: 1, hitters: ['h1'] } },
      mode: 'battle', battle: { over: 'defaite', combatants: [] } as any,
    });
    const entrees = capterLesEntrees(banc);
    banc.getState().fenetreFermer('repli');
    expect(jalons(entrees)).toEqual([entreeDeJalon({ flux: 'sceneDeBataille', moment: 'cloture', scene: scene('percee'), issue: 'defaite', touches: 1 })]);
  });

  it.each([
    { cas: 'une armée détruite', spec: { plannedRounds: 5, puissanceEnnemie: 5 }, issue: 'allie', detruite: true },
    { cas: 'le dernier Round prévu', spec: { plannedRounds: 1, puissanceAlliee: 80 }, issue: 'allie', detruite: false },
  ] as const)('$cas clôt la bataille sur son issue et ses deux armées', ({ spec, issue, detruite }) => {
    start(spec);
    auRound();
    const entrees = capterLesEntrees(banc);
    choquer();
    finir();
    const { allie, ennemi } = mbState();
    expect(jalons(entrees)).toEqual([entreeDeJalon({
      flux: 'batailleDeMasse', moment: 'cloture', issue,
      allie: { id: allie.combatant.id, nom: allie.label }, ennemi: { id: ennemi.combatant.id, nom: ennemi.label }, detruite,
    })]);
  });
});
