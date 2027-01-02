/**
 * #4574, classe A : le geste annoncé. Le noyau dit en données qu'un acteur joue un geste (`GesteJoue`, entrée `geste`), à
 * la place de la ligne qu'il remplace ; en combat, l'évènement garde `kind`, `actorId`, `targetId` et `entite`
 * (`evDuGeste`). Un gain d'Avantage calculé au geste est émis, et son annulation aussi. LDB 13 l.106, l.108-110 ; LDB 14 l.61 ;
 * LDB 15 l.35-37 ; LDB 17 l.25, l.59 ; LDB 62 l.296-298
 */
import { doctrines } from '../data';
import { describe, it, expect, beforeEach } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { draineCascade } from './cascade.testkit';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import {
  catalogueDeTest,
  MAINS_NUES_DE_TEST,
  REGLES_DE_GUERISON,
  type LivreDeTest,
  REGLES_DE_MAGIE,
  TABLES_DE_SURINCANTATION,
} from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LOCALISATION_DU_COMBAT, REGLES_DU_COMBAT } from '../engine/armesDeTest.testkit';
import { depense, reserve } from '../data/catalogueAvec.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { poser } from './combatDeTest.testkit';
import { LIVRE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyAttackResult } from './combat/toucheDuCoup';
import { runEnemyAI } from './combat/tourDeLIA';
import { declarerLaCharge } from './combat/gratuites';
import { journaliserLEscalade } from './combat/tourPilote';
import { startDisengage } from './rompreLeContact';
import { esquiver } from './rompreLeContact.testkit';
import { runCombatFlow } from './combat/triggeredTest';
import { applyZoneCrossings } from './combatPlacement';
import { conclureLaPrise } from './interactionsDExploration';
import { beteDeTest } from './monde/beteDeTest.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { setGrapple } from '../engine/grapple';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { entiteDeLaLigne } from './combatLog';
import type { AttackResult } from '../engine/modeDeCombat';
import type { Weapon } from '../engine/types';
import type { Combatant, EffectSource, ItemInstance } from '../engine/types';
import { surLOccupant } from './monde/zones.testkit';
import { PASSE } from './laissezPasser.testkit';
import { LIVRE_D_AMBIANCE } from './monde/ambianceCatalogue.testkit';
import { LIGNE_D_ANIMOSITE, cascadeDuTest } from './testDeScene.testkit';
import { attaquePosee } from './attaque.testkit';

const EPEE = 'epee-de-la-fixture-6998';
const DAGUE = 'dague-de-la-fixture-6998';
const ARC = 'arc-de-la-fixture-6998';
const IMMUNITE = 'immunite-de-la-fixture-6998';
const SOURCE = { book: 'livre-de-base', page: 1 };
type ArmeDuBanc = NonNullable<LivreDeTest['trappings.json']>[number];
const arme = (id: string, categorie: 'melee' | 'distance'): ArmeDuBanc => ({
  ...MAINS_NUES_DE_TEST, id, label: id, accord: 'feminin', categorie, unarmed: undefined,
  ...(categorie === 'distance' ? { range: 50 } : {}),
} as ArmeDuBanc);

const catalogue = catalogueDeTest({
  'doctrines.json': doctrines,
  'calendarPhases.json': LIVRE_D_AMBIANCE['calendarPhases.json'],
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT,
    { type: 'reglesOptionnelles', id: 'combat-sur-la-defensive', label: 'Sur la Défensive', citation: 'LDB 13 l.108-110', group: 'Combat', kind: 'flag', default: true },
    { type: 'reglesOptionnelles', id: 'combat-plafond-avantage-bi', label: 'Plafond d’Avantage en BI', citation: 'LDB 14 l.195', group: 'Combat', kind: 'flag', default: false, coeur: '4e' },
    { type: 'reglesOptionnelles', id: 'combat-plafond-avantage', label: 'Plafond d’Avantage', citation: 'LDB 14 l.196', group: 'Combat', kind: 'param', default: 10, min: 1, max: 20, coeur: '4e' },
    { type: 'reglesOptionnelles', id: 'combat-cadavre-recent', label: 'Cadavre récent', citation: 'LDB 85 l.17', maison: 'fixture', group: 'Combat', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'combat-relancer-initiative', label: 'Relancer l’Initiative chaque Round', citation: 'LDB 13 l.43', group: 'Combat', kind: 'flag', default: false, coeur: '4e' },
    { type: 'reglesOptionnelles', id: 'vents-tourbillonnants', label: 'Vents Tourbillonnants', citation: 'LDB 46 l.182-192', group: 'Magie', kind: 'mode', default: 'off', options: ['off', 'scene', 'round'] },
    { type: 'reglesOptionnelles', id: 'combat-se-fatiguer', label: 'Se fatiguer au combat', citation: 'LDB 16 l.97', group: 'Combat', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'combat-frappe-mortelle', label: 'Frappe Mortelle', citation: 'LDB 14 l.9', group: 'Combat', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'magie-vdm-incantation', label: 'Incantation révisée', citation: 'VDM 10 l.5-7', group: 'Magie', kind: 'flag', default: false },
  ],
  'surincantation.json': TABLES_DE_SURINCANTATION,
  'regles.json': [...REGLES_DE_GUERISON, ...REGLES_DE_MAGIE,
    { id: 'course', type: 'regles', label: 'Course', desc: 'Course de fixture.', source: SOURCE,
      tests: [{ id: 'courir', label: 'Course', source: SOURCE, test: { skill: { id: 'athletisme' }, difficulty: 'accessible' } }] },
  ],
  'skills.json': [{ id: 'athletisme', type: 'skills', label: 'Athlétisme', characteristic: 'agilite', acces: 'base', movement: true, source: SOURCE }],
  'stakes.json': [
    ...['desengagement-choix', 'desengagement-esquive'].map((id) => ({ id, type: 'stakes', cascade: 'flux', label: id, template: 'Désengagement de fixture.', form: 'descripteur', source: SOURCE }) as const),
    { id: 'course-test', type: 'stakes', cascade: 'flux', label: 'Course', template: 'Course de fixture.', form: 'descripteur', rule: { id: 'course', type: 'regle' }, source: SOURCE },
    { id: 'critique-localisation', type: 'stakes', cascade: 'combat', label: 'Localisation', template: 'Localisation de fixture.', form: 'descripteur', source: SOURCE },
    { id: 'critique-severite', type: 'stakes', cascade: 'combat', label: 'Sévérité', template: 'Sévérité de fixture.', form: 'descripteur', source: SOURCE },
    { id: 'critique-ligne-test', type: 'stakes', cascade: 'combat', label: 'Test de blessure', template: 'Critique de fixture.', form: 'descripteur', entryFromSource: true, source: SOURCE },
  ],
  'localisation.json': { ...LOCALISATION_DU_COMBAT, shapes: { humanoide: [{ min: 1, max: 100, localisation: 'corps' }] } },
  'terrains.json': LIVRE_DE_SCENE['terrains.json'],
  'criticals.json': [{
    id: 'criticals-ldb-corps', type: 'criticals', jeu: 'ldb', localisation: 'corps', label: 'Table de la fixture', source: SOURCE, die: { n: 1, sides: 100 },
    entries: [{ id: 'atteinte-corps', label: 'Atteinte de la fixture', min: 1, max: 100, desc: 'Atteinte de fixture.', source: SOURCE, ops: [] }],
  }],
  'etats.json': ['empetre', 'surpris'].map((id) => ({ id, type: 'etats' as const, label: id, marqueCouleur: '#6a6a90', source: SOURCE })),
  'encumbranceTiers.json': [{ id: 'palier-0', type: 'encumbranceTiers', label: 'Palier 0', tier: 0, movePenalty: 0, moveFloor: 0, agilityPenalty: 0, travelFatigue: 0, extenueSupplementaire: 0, immobile: false, source: { book: 'livre-de-base', page: 1 } }],
  'characteristics.json': [reserve('determination', [depense('immuniserALaPsychologie', '4e')]), reserve('chance', [depense('promouvoir', '4e')])],
  'trappings.json': [MAINS_NUES_DE_TEST, arme(EPEE, 'melee'), arme(DAGUE, 'melee'), arme(ARC, 'distance')],
  'actions.json': [
    { id: IMMUNITE, type: 'actions', label: 'Immunité de la fixture', surface: 'situation', gate: 'toujours', run: 'immuniserALaPsychologie', coutAction: 'gratuit', rendu: null },
    { id: 'defensive', type: 'actions', label: 'Défensive', surface: 'action', gate: 'toujours', run: 'prendreLaDefensive', coutAction: 'action', rendu: null },
  ] as never,
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });
const g = () => banc.getState();

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const objet = (uid: string, trappingId: string, kind: 'melee' | 'distance'): ItemInstance =>
  ({ uid, trappingId, label: trappingId, kind, qualities: [], enc: 1, equipped: true, hands: 1, damage: { plusBF: true, flat: 4 }, ...(kind === 'distance' ? { range: 50 } : {}) }) as ItemInstance;
const combattant = (over: Partial<Combatant> & { id: string }): Combatant => combattantDeTest({
  camp: 'groupe', label: over.id, characteristics: CHARS, conditions: [], skills: [], talents: [], wounds: blessuresDeBase(12),
  advantage: elanFixe(0), psychState: [], engagedWith: [], weapons: [], movement: 4, ...over,
});
const A = (c: Pick<Combatant, 'id' | 'label'>) => ({ id: c.id, nom: c.label });
const act = (id: string): EffectSource => ({ kind: 'action', id });
const O = (trappingId: string) => ({ id: trappingId, nom: trappingId });

describe('un geste d’action du joueur : l’évènement garde son entité (C1)', () => {
  it('Sur la Défensive : l’évènement `defensive` du geste `joue`, nommé par son action (LDB 13 l.108-110)', () => {
    const h = combattant({ id: 'h', label: 'Hans' });
    poser(banc, [h], 'h');
    g().prendreLaDefensive();
    expect(g().battle!.log.slice(-1)[0]).toEqual({
      kind: 'defensive', entree: { sorte: 'geste', acteur: A(h), geste: { verbe: 'joue', entite: act('defensive') } }, actorId: 'h', entite: act('defensive'),
    });
  });
});

describe('prendre la panoplie : les armes du set pris, jamais celles en main (C2, C3)', () => {
  const panoplies = (): Combatant => combattant({
    id: 'h', label: 'Hans',
    items: [objet('e', EPEE, 'melee'), objet('d', DAGUE, 'melee'), objet('a', ARC, 'distance')],
    loadouts: [{ id: 'lo-arc', main: 'a' }, { id: 'lo-paire', main: 'e', secondaire: 'd' }, { id: 'lo-vide' }],
    activeLoadoutId: 'lo-arc',
  });

  it('le set pris : sa main, puis sa main secondaire (LDB 13 l.106)', () => {
    poser(banc, [panoplies()], 'h');
    g().prendreLaPanoplie('h', 'lo-paire');
    expect(g().battle!.log.slice(-1)[0]!.entree).toEqual({ sorte: 'geste', acteur: { id: 'h', nom: 'Hans' }, geste: { verbe: 'degainer', armes: [O(EPEE), O(DAGUE)] } });
  });

  it('le set vide : les mains nues', () => {
    poser(banc, [panoplies()], 'h');
    g().prendreLaPanoplie('h', 'lo-vide');
    expect(g().battle!.log.slice(-1)[0]!.entree).toEqual({ sorte: 'geste', acteur: { id: 'h', nom: 'Hans' }, geste: { verbe: 'degainer', armes: [] } });
  });
});

describe('l’IA qui change de set le dit, nommé par l’action de panoplie (C3)', () => {
  it('au contact, elle prend son set de mêlée : son arme, sous l’action `panoplie`', () => {
    const ia = combattant({
      id: 'ia', label: 'Brute', camp: 'ennemis', pos: { x: 4, y: 4 },
      items: [objet('e', EPEE, 'melee'), objet('a', ARC, 'distance')],
      loadouts: [{ id: 'lo-arc', main: 'a' }, { id: 'lo-epee', main: 'e' }], activeLoadoutId: 'lo-arc',
    });
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 5, y: 4 } });
    poser(banc, [ia, h], 'ia');
    runEnemyAI(g, banc.setState, 'ia');
    banc.abandonner();
    const panoplie = g().battle!.log.filter((l) => l.entree.sorte === 'geste' && l.entree.geste.verbe === 'degainer');
    expect(panoplie).toEqual([
      { kind: 'detail', entree: { sorte: 'geste', acteur: A(ia), geste: { verbe: 'degainer', armes: [O(EPEE)] } }, actorId: 'ia', entite: act('panoplie') },
    ]);
  });
});

describe('la Charge dit son gain d’Avantage, et son annulation le rend (C4, C4b ; LDB 15 l.35-37)', () => {
  it('la déclaration : le geste qui vise la cible, puis le fait du gain', () => {
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 4, y: 4 } });
    const f = combattant({ id: 'f', label: 'Fritz', camp: 'ennemis', pos: { x: 5, y: 4 } });
    poser(banc, [h, f], 'h');
    declarerLaCharge(g, banc.setState, h, f, 1);
    expect(g().battle!.log).toEqual([
      { kind: 'charge', entree: { sorte: 'geste', acteur: A(h), geste: { verbe: 'charger', cible: A(f) } }, actorId: 'h', targetId: 'f', entite: act('charge') },
      { kind: 'detail', entree: { sorte: 'fait', fait: { genre: 'avantage', cible: 'h', camp: 'groupe', valeur: 1, total: 1, unite: 'avantage' }, nom: 'Hans' }, actorId: 'h' },
    ]);
  });

  it('annulée avant le jet : le fait de l’Avantage rendu', () => {
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 4, y: 4 } });
    const f = combattant({ id: 'f', label: 'Fritz', camp: 'ennemis', pos: { x: 5, y: 4 } });
    poser(banc, [h, f], 'h');
    declarerLaCharge(g, banc.setState, h, f, 1);
    const n = g().battle!.log.length;
    const chargeUndo = { pos: { h: { x: 2, y: 4 }, f: { x: 5, y: 4 } }, facing: {}, movedPreAction: false, movementUsed: 0, advGained: 1, gainedAdvBefore: false, chargedBefore: false, avecAvantageBefore: false };
    banc.setState({ ...attaquePosee({ attackerId: 'h', targetId: 'f', location: null, result: null, fromCharge: true, chargeUndo } as never) });
    g().jetAnnuler('cascade');
    expect(g().battle!.log.slice(n)).toEqual([
      { kind: 'detail', entree: { sorte: 'fait', fait: { genre: 'avantage', cible: 'h', camp: 'groupe', valeur: -1, total: 0, unite: 'avantage' }, nom: 'Hans' }, actorId: 'h' },
    ]);
  });
});

describe('agir en premier : le geste, puis la Chance dépensée (C5 ; LDB 17 l.25 ; LDB 62 l.296-298)', () => {
  it('sans arme Rapide, la Chance paie : le geste n’est pas `rapide`', () => {
    const h = combattant({ id: 'h', label: 'Hans', fortune: 1, pos: { x: 1, y: 1 } });
    const e = combattant({ id: 'e', label: 'Ennemi', camp: 'ennemis', pos: { x: 8, y: 8 } });
    poser(banc, [e, h], 'h');
    banc.setState({ party: [h] });
    advanceTurn(g, banc.setState);
    const n = g().battle!.log.length;
    g().fenetreChoisir('debutDuRound', 'promouvoir', 'h');
    expect(g().battle!.log.slice(n)).toEqual([
      { kind: 'information', entree: { sorte: 'geste', acteur: A(h), geste: { verbe: 'agirEnPremier' } }, actorId: 'h' },
      { kind: 'information', entree: { sorte: 'fait', fait: { genre: 'reserve', cible: 'h', camp: 'groupe', champ: 'fortune', valeur: -1, total: 0 }, nom: 'Hans' }, actorId: 'h' },
    ]);
  });
});

describe('la Détermination contre la Psychologie : sa dépense et l’immunité qu’elle donne (C22 ; LDB 17 l.59)', () => {
  it('sur un Test ouvert grevé d’un malus psychologique, le journal dit la dépense sourcée par son action, puis l’immunité et sa durée, rien d’autre', () => {
    const h = combattant({ id: 'h1', label: 'Hans', resolve: 2 });
    banc.setState({ battle: null, party: [h], pendingCascade: cascadeDuTest({
      actorId: 'h1', sujet: { skill: { id: 'charme' } }, base: 45, mods: [LIGNE_D_ANIMOSITE], target: 25,
    }) });
    const journal = capterLesEntrees(banc);
    g().depenserLaDetermination('h1', 'immuniserALaPsychologie');
    expect(journal).toEqual([
      { sorte: 'fait', fait: { genre: 'reserve', cible: 'h1', camp: 'groupe', champ: 'resolve', valeur: -1, total: 1 }, nom: 'Hans', source: { entite: act(IMMUNITE) } },
      { sorte: 'fait', fait: { genre: 'effet', cible: 'h1', camp: 'groupe', valeur: 1, effetActif: { libelle: 'Détermination (immunité psy)' }, duree: { rounds: 2 } }, nom: 'Hans' },
    ]);
  });
});

describe('la Course dit les cases courues ce tour, sous l’action `course` (C5b, C6 ; LDB 15 l.41)', () => {
  const LIGNE = [3, 4, 5, 6, 7].map((x) => ({ x, y: 2 }));
  const courir = (roll: number) => {
    const st = g().pendingCascade!.participants.find((e) => e.kind === 'course')!;
    g().jetLancer('cascade', st.id);
    g().jetImposerLeResultat('cascade', roll, st.id);
    g().jetValider('cascade');
  };

  it('après 2 cases marchées, une Course de 5 cases : `cases` 5, l’évènement nommé par la Course', () => {
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 2, y: 2 } });
    poser(banc, [h, combattant({ id: 'e', label: 'Ennemi', camp: 'ennemis', pos: { x: 11, y: 11 } })], 'h');
    banc.setState({ battle: { ...g().battle!, movementUsed:  2 } });
    g().ouvrirLaCourse({ x: 7, y: 2 }, LIGNE);
    courir(10);
    expect(g().battle!.log.slice(-1)[0]).toEqual({
      kind: 'deplacement', entree: { sorte: 'geste', acteur: A(h), geste: { verbe: 'courir', cases: 5 }, deFixe: true }, actorId: 'h', entite: act('course'),
    });
    expect(entiteDeLaLigne(g().battle!.log.slice(-1)[0]!)).toEqual(act('course'));
  });

  it('sans case atteignable, il trébuche : `cases` 0', () => {
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 2, y: 2 } });
    poser(banc, [h, combattant({ id: 'e', label: 'Ennemi', camp: 'ennemis', pos: { x: 11, y: 11 } })], 'h');
    banc.setState({ battle: { ...g().battle!, movementUsed:  99 } });
    g().ouvrirLaCourse({ x: 7, y: 2 }, LIGNE);
    courir(99);
    expect(g().battle!.log.slice(-1)[0]!.entree).toEqual({ sorte: 'geste', acteur: A(h), geste: { verbe: 'courir', cases: 0 }, deFixe: true });
  });
});

describe('un Critique placé en défense se dit avant son entrée (C7 ; LDB 13 l.183 ; LDB 62 l.276)', () => {
  it('la Parade réussie sur un double : le geste qui vise l’assaillant, puis le Critique', () => {
    const lame: Weapon = { label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'lame' };
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 4, y: 4 }, weapons: [lame] });
    const f = combattant({ id: 'f', label: 'Fritz', camp: 'ennemis', pos: { x: 5, y: 4 }, weapons: [lame] });
    poser(banc, [h, f], 'f');
    const jet = (roll: number, success: boolean, sl: number) => ({ label: 'Corps à corps', difficulty: 'intermediaire', base: 40, target: 40, roll, success: verdictFixe(success), sl: drFixe(sl), mods: [] });
    const res = {
      hit: false, attackerRoll: 64, defenderRoll: 22, netSL: -2, critical: false, advantageTo: 'defenseur', defenderDefeated: false,
      issue: { genre: 'manque', attaquant: 'Fritz', cible: 'Hans' }, parryWeapon: lame,
      attackerDetail: jet(64, false, -2), defenderDetail: { ...jet(22, true, 2), mode: 'parade' },
    } as unknown as AttackResult;
    applyAttackResult(g, banc.setState, f, h, lame, res, { suite: { passe: PASSE } });
    banc.abandonner();
    draineCascade(g);
    const journal = g().battle!.log.map((l) => l.entree);
    const i = journal.findIndex((e) => e.sorte === 'geste');
    expect(journal.slice(i)).toEqual([
      { sorte: 'geste', acteur: A(h), geste: { verbe: 'placerUnCritique', cible: A(f), circonstance: 'enDefense' } },
      { sorte: 'de', nom: 'Fritz', libelle: 'Localisation', roll: 63, total: 63 },
      { sorte: 'de', nom: 'Fritz', libelle: 'Blessure critique (Corps)', roll: 1, total: 1 },
      { sorte: 'critique', critique: { localisation: 'corps', rangee: { category: 'criticalsCorps', id: 'atteinte-corps' }, mortelle: false } },
    ]);
  });
});

describe('le Désengagement dit sa voie (C8, C8b ; LDB 15 l.43-49 ; LDB 85 l.373-374)', () => {
  it('libre face à un plus petit : la voie `plusPetits`', () => {
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 4, y: 4 }, size: 'grande', engagedWith: ['f'] });
    const f = combattant({ id: 'f', label: 'Fritz', camp: 'ennemis', pos: { x: 5, y: 4 }, size: 'moyenne', engagedWith: ['h'] });
    poser(banc, [h, f], 'h');
    startDisengage(g, banc.setState, h);
    expect(g().battle!.log).toEqual([{ kind: 'deplacement', entree: { sorte: 'geste', acteur: A(h), geste: { verbe: 'seDesengager', voie: 'plusPetits' } }, actorId: 'h' }]);
  });

  const esquive = (issue: 'gagne' | 'perdu') => {
    const m = combattant({ id: 'm', label: 'Max', pos: { x: 4, y: 4 }, engagedWith: ['f'] });
    const f = combattant({ id: 'f', label: 'Fritz', camp: 'ennemis', pos: { x: 5, y: 4 }, engagedWith: ['m'] });
    poser(banc, [m, f], 'm');
    startDisengage(g, banc.setState, m);
    esquiver(g, banc.setState, issue);
    const { log } = g().battle!;
    return { m, f, tranche: log.slice(log.findIndex((e) => e.kind === 'fuite')) };
  };

  it('par l’Esquive réussie : le geste, puis le gain du désengagé', () => {
    const { m, f, tranche } = esquive('gagne');
    expect(tranche).toEqual([
      { kind: 'fuite', entree: { sorte: 'geste', acteur: A(m), geste: { verbe: 'seDesengager', voie: 'esquive', cible: A(f), reussi: true } }, actorId: 'm', targetId: 'f', entite: act('desengagement') },
      { kind: 'information', entree: { sorte: 'fait', fait: { genre: 'avantage', cible: 'm', camp: 'groupe', valeur: 1, total: 1, unite: 'avantage' }, nom: 'Max', source: { entite: act('desengagement') } }, actorId: 'm', targetId: 'f', entite: act('desengagement') },
    ]);
  });

  it('par l’Esquive ratée : le geste, puis le gain de l’adversaire', () => {
    const { m, f, tranche } = esquive('perdu');
    expect(tranche).toEqual([
      { kind: 'fuite', entree: { sorte: 'geste', acteur: A(m), geste: { verbe: 'seDesengager', voie: 'esquive', cible: A(f), reussi: false } }, actorId: 'm', targetId: 'f', entite: act('desengagement') },
      { kind: 'information', entree: { sorte: 'fait', fait: { genre: 'avantage', cible: 'f', camp: 'ennemis', valeur: 1, total: 1, unite: 'avantage' }, nom: 'Fritz', source: { entite: act('desengagement') } }, actorId: 'm', targetId: 'f', entite: act('desengagement') },
    ]);
  });
});

describe('une ligne versée sous un jet saisi porte `deFixe`, quelle que soit la forme de son écriture (#7071 ; #939)', () => {
  it('la Course au dé posé ouverte : l’escalade versée sur la bataille, puis le coup versé dans son `set`', () => {
    const lame: Weapon = { label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], uid: 'lame' };
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 2, y: 2 }, weapons: [lame] });
    const f = combattant({ id: 'f', label: 'Fritz', camp: 'ennemis', pos: { x: 11, y: 11 }, weapons: [lame] });
    poser(banc, [h, f], 'h');
    const sc = g().scene!;
    banc.setState({ scene: { ...sc, layers: [{ ...sc.layers[0], height: Array.from({ length: 144 }, (_, i) => (Math.floor(i / 12) <= 2 ? 4 : 0)) }], walls: [{ x: 5, y: 3, side: 'N', climb: { kind: 'surface' } }] } as never });
    g().ouvrirLaCourse({ x: 7, y: 2 }, [3, 4, 5, 6, 7].map((x) => ({ x, y: 2 })));
    const st = g().pendingCascade!.participants.find((e) => e.kind === 'course')!;
    g().jetLancer('cascade', st.id);
    g().jetImposerLeResultat('cascade', 10, st.id);
    const n = g().battle!.log.length;
    journaliserLEscalade(g, h, [{ x: 5, y: 3 }, { x: 5, y: 2 }]);
    const jet = (roll: number, success: boolean, sl: number) => ({ label: 'Corps à corps', difficulty: 'intermediaire', base: 40, target: 40, roll, success: verdictFixe(success), sl: drFixe(sl), mods: [] });
    applyAttackResult(g, banc.setState, f, h, lame, {
      hit: false, attackerRoll: 64, defenderRoll: 22, netSL: -2, critical: false, advantageTo: 'defenseur', defenderDefeated: false,
      issue: { genre: 'manque', attaquant: 'Fritz', cible: 'Hans' }, attackerDetail: jet(64, false, -2), defenderDetail: { ...jet(22, true, 2), mode: 'esquive' },
    } as unknown as AttackResult, { suite: { passe: PASSE } });
    banc.abandonner();
    expect(g().battle!.log.slice(n)).toEqual([
      { kind: 'deplacement', entree: { sorte: 'geste', acteur: A(h), geste: { verbe: 'franchir', passage: 'escalade' }, deFixe: true }, actorId: 'h', targetId: undefined, entite: undefined },
      { kind: 'attaque', entree: { sorte: 'coup', issue: { genre: 'rateEtAvantage', attaquant: 'Fritz', cible: 'Hans', n: 1, unite: 'avantage' }, deFixe: true }, actorId: 'f', targetId: 'h' },
    ]);
  });
});

describe('franchir et briser disent leur geste (C9, C9b ; LDB 85 l.160-162 ; LDB 14 l.159)', () => {
  it('l’escalade sans Test d’une arête grimpable : `franchir` par l’escalade', () => {
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 5, y: 4 } });
    poser(banc, [h], 'h');
    const sc = g().scene!;
    banc.setState({ scene: { ...sc, layers: [{ ...sc.layers[0], height: Array.from({ length: 144 }, (_, i) => (Math.floor(i / 12) <= 2 ? 4 : 0)) }], walls: [{ x: 5, y: 3, side: 'N', climb: { kind: 'surface' } }] } as never });
    const n = g().battle!.log.length;
    journaliserLEscalade(g, h, [{ x: 5, y: 3 }, { x: 5, y: 2 }]);
    expect(g().battle!.log.slice(n)).toEqual([{ kind: 'deplacement', entree: { sorte: 'geste', acteur: A(h), geste: { verbe: 'franchir', passage: 'escalade' } }, actorId: 'h' }]);
  });

  it('briser l’Empoignade : le geste qui vise le partenaire, puis l’Empêtré retiré', () => {
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 2, y: 2 }, advantage: elanFixe(2), conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 'f' } }] }] });
    const f = combattant({ id: 'f', label: 'Fritz', camp: 'ennemis', pos: { x: 3, y: 2 } });
    setGrapple(h, f);
    poser(banc, [h, f], 'h');
    const n = g().battle!.log.length;
    g().ouvrirLEmpoignade('f');
    const choix = g().pendingCascade!.participants.find((x) => x.kind === 'ouvertureDEmpoignade')!;
    g().jetRegler('cascade', 'choix', 'briser', choix.id);
    g().jetValider('cascade');
    expect(g().battle!.log.slice(n).map((l) => l.entree)).toEqual([
      { sorte: 'geste', acteur: A(h), geste: { verbe: 'briserLEmpoignade', cible: A(f) } },
      { sorte: 'fait', fait: { genre: 'etat', cible: 'h', camp: 'groupe', id: 'empetre', valeur: -1, tous: true }, nom: 'Hans' },
    ]);
  });
});

describe('un déplacement forcé par une op se dit par le fait `effet` de l’op (C10, C11 ; LDB 47 l.477, l.513 ; VDM 45 l.230)', () => {
  /** Joue `op` sur Fritz par le Flow de combat de Hans, sur une scène à 1 m par case ; rend la lecture de la tranche du
   *  journal, file d'attente comprise. */
  const jouer = (op: GameOp, autres: Combatant[] = []) => {
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 2, y: 4 } });
    const f = combattant({ id: 'f', label: 'Fritz', camp: 'ennemis', pos: { x: 3, y: 4 } });
    poser(banc, [h, f, ...autres], 'h');
    banc.setState({ scene: { ...g().scene!, metresPerTile: 1 } });
    const n = g().battle!.log.length;
    runCombatFlow({ get: g, set: banc.setState, target: f, caster: h, label: 'Poussée (fixture)' }, { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } });
    return () => [...g().battle!.log.slice(n).map((l) => l.entree), ...g().pendingLogQueue.map((q) => q.entree)];
  };
  const POUSSEE: GameOp = { op: 'push', metres: 4, direction: 'E', impact: { damage: 3, personnages: true } };

  it('arrêtée par un occupant à 1 m : l’op au mètre parcouru, puis les Blessures du choc', () => {
    const tranche = jouer(POUSSEE, [combattant({ id: 'o', label: 'Otto', camp: 'ennemis', pos: { x: 5, y: 4 } })]);
    expect(tranche()).toEqual([
      { sorte: 'fait', fait: { genre: 'effet', cible: 'f', camp: 'ennemis', op: { op: 'push', metres: 1 }, valeur: 1 }, nom: 'Fritz' },
      { sorte: 'fait', fait: { genre: 'blessures', cible: 'f', camp: 'ennemis', valeur: -1, mitigation: { pa: 'touches', be: 'deduit' } }, nom: 'Fritz' },
    ]);
  });

  it('sans obstacle : l’op aux 4 m parcourus', () => {
    expect(jouer(POUSSEE)()).toEqual([
      { sorte: 'fait', fait: { genre: 'effet', cible: 'f', camp: 'ennemis', op: { op: 'push', metres: 4 }, valeur: 1 }, nom: 'Fritz' },
    ]);
  });

  it('la téléportation au choix : l’op à sa distance, et l’atterrissage n’ajoute rien', () => {
    const tranche = jouer({ op: 'teleport', metres: 4 });
    expect(g().battle!.action).toBe('teleportation');
    g().cliquerLaCase({ x: 6, y: 4 });
    expect(g().battle!.combatants.find((c) => c.id === 'f')!.pos).toEqual({ x: 6, y: 4 });
    expect(tranche()).toEqual([
      { sorte: 'fait', fait: { genre: 'effet', cible: 'f', camp: 'ennemis', op: { op: 'teleport', metres: 4 }, valeur: 1 }, nom: 'Fritz' },
    ]);
  });
});

describe('la traversée d’une zone se dit par les faits de ses ops, sourcés par la zone (C12 ; LDB 47)', () => {
  it('une zone de fixture qui blesse de 1 : le seul fait des Blessures', () => {
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 2, y: 4 } });
    poser(banc, [h], 'h');
    banc.setState({ battle: { ...g().battle!, zones: [{ label: 'Zone (fixture)', tiles: [{ x: 3, y: 4 }], duration: { scale: 'rounds', left: 3 }, onCross: surLOccupant({ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }) }] } });
    const n = g().battle!.log.length;
    applyZoneCrossings(g, banc.setState, g().battle!.combatants[0]!, { x: 2, y: 4 }, [{ x: 3, y: 4 }]);
    expect(g().battle!.log.slice(n).map((l) => l.entree)).toEqual([
      { sorte: 'fait', fait: { genre: 'blessures', cible: 'h', camp: 'groupe', valeur: -1, mitigation: 'sans' }, nom: 'Hans', source: { libelle: 'Zone (fixture)' } },
    ]);
  });
});

describe('donner un objet se dit par le geste quand aucun fait de possession ne le dit (C14 ; LDB 57 l.9)', () => {
  const h = () => combattant({ id: 'h', label: 'Hans', items: [objet('e', EPEE, 'melee')] });
  const avec = (destinataire: object) => banc.setState({ mode: 'exploration', battle: null, ...destinataire });

  it('à sa propre bête : le geste `transmettre`, sans fait', () => {
    avec({ party: [h()], possessions: [{ ...beteDeTest('h'), label: 'Mule (fixture)' }] });
    const entrees = capterLesEntrees(banc);
    g().transmettreLObjet('e', 'pos-fixture');
    expect(entrees).toEqual([{ sorte: 'geste', acteur: { id: 'h', nom: 'Hans' }, geste: { verbe: 'transmettre', objet: O(EPEE), a: { id: 'pos-fixture', nom: 'Mule (fixture)' } } }]);
  });

  it('à un autre héros : les faits de possession le disent, sans geste', () => {
    avec({ party: [h(), combattant({ id: 'b', label: 'Berta' })], possessions: [] });
    const entrees = capterLesEntrees(banc);
    g().transmettreLObjet('e', 'b');
    expect(entrees.filter((e) => e.sorte === 'geste')).toEqual([]);
  });
});

describe('prendre une offre se dit par le geste de son preneur, sinon du groupe (C16 ; LDB 23 l.195)', () => {
  // L'entrée d'offre d'interlude, qui n'avance aucune minute d'horloge (`minutesDeLOffre`).
  const prise = { offre: { temps: { activites: 1 } }, flow: EMPTY_FLOW, nom: 'Échoppe (fixture)', libelle: 'Offre (fixture)', clotures: [] };

  it('avec un preneur : son geste `accepterLOffre`, au lieu de l’offre', () => {
    banc.setState({ mode: 'exploration', battle: null, party: [combattant({ id: 'h', label: 'Hans' })] });
    const entrees = capterLesEntrees(banc);
    conclureLaPrise(g, banc.setState, { ...prise, preneur: { heroId: 'h' } }, 0);
    expect(entrees).toEqual([{ sorte: 'geste', acteur: { id: 'h', nom: 'Hans' }, geste: { verbe: 'accepterLOffre', offre: 'Offre (fixture)', lieu: 'Échoppe (fixture)' } }]);
  });

  it('sans preneur ni compagnie : le geste du groupe', () => {
    banc.setState({ mode: 'exploration', battle: null, party: [combattant({ id: 'h', label: 'Hans' })] });
    const entrees = capterLesEntrees(banc);
    conclureLaPrise(g, banc.setState, prise, 0);
    expect(entrees).toEqual([{ sorte: 'geste', acteur: null, geste: { verbe: 'accepterLOffre', offre: 'Offre (fixture)', lieu: 'Échoppe (fixture)' } }]);
  });
});
