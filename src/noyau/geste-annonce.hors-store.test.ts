/**
 * #4574, classe A : le geste annoncé. Le noyau dit en données qu'un acteur joue un geste (`GesteJoue`, entrée `geste`), à
 * la place de la ligne qu'il remplace ; en combat, l'évènement garde `kind`, `actorId`, `targetId` et `entite`
 * (`evDuGeste`). Un gain d'Avantage calculé au geste est émis, et son annulation aussi. LDB 13 l.106, l.118 ; LDB 14 l.61 ;
 * LDB 15 l.35-37 ; LDB 17 l.25, l.59 ; LDB 62 l.298-300
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, MAINS_NUES_DE_TEST, REGLES_DE_GUERISON, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { REGLES_DU_COMBAT } from '../engine/armesDeTest.testkit';
import { depense, reserve } from '../data/catalogueAvec.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { poser } from './combatDeTest.testkit';
import { advanceTurn, declarerLaCharge, runEnemyAI } from './combatFlow';
import type { Combatant, EffectSource, ItemInstance } from '../engine/types';
import type { PendingTest } from './pendings';

const EPEE = 'epee-de-la-fixture-6998';
const DAGUE = 'dague-de-la-fixture-6998';
const ARC = 'arc-de-la-fixture-6998';
const IMMUNITE = 'immunite-de-la-fixture-6998';
type ArmeDuBanc = NonNullable<LivreDeTest['trappings.json']>[number];
const arme = (id: string, categorie: 'melee' | 'distance'): ArmeDuBanc => ({
  ...MAINS_NUES_DE_TEST, id, label: id, accord: 'feminin', categorie, unarmed: undefined,
  ...(categorie === 'distance' ? { range: 50 } : {}),
} as ArmeDuBanc);

const catalogue = catalogueDeTest({
  'reglesOptionnelles.json': [...REGLES_DU_COMBAT,
    { type: 'reglesOptionnelles', id: 'combat-sur-la-defensive', label: 'Sur la Défensive', ref: 'LDB 13 l.118', group: 'Combat', kind: 'flag', default: true },
    { type: 'reglesOptionnelles', id: 'combat-plafond-avantage-bi', label: 'Plafond d’Avantage en BI', ref: 'LDB 14 l.197', group: 'Combat', kind: 'flag', default: false, coeur: '4e' },
    { type: 'reglesOptionnelles', id: 'combat-plafond-avantage', label: 'Plafond d’Avantage', ref: 'LDB 14 l.198', group: 'Combat', kind: 'param', default: 10, min: 1, max: 20, coeur: '4e' },
    { type: 'reglesOptionnelles', id: 'combat-cadavre-recent', label: 'Cadavre récent', ref: 'LDB 85 l.17', maison: 'fixture', group: 'Combat', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'combat-relancer-initiative', label: 'Relancer l’Initiative chaque Round', ref: 'LDB 13 l.43', group: 'Combat', kind: 'flag', default: false, coeur: '4e' },
    { type: 'reglesOptionnelles', id: 'vents-tourbillonnants', label: 'Vents Tourbillonnants', ref: 'LDB 46 l.179-190', group: 'Magie', kind: 'mode', default: 'off', options: ['off', 'scene', 'round'] },
    { type: 'reglesOptionnelles', id: 'combat-se-fatiguer', label: 'Se fatiguer au combat', ref: 'LDB 16 l.97', group: 'Combat', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'magie-vdm-incantation', label: 'Incantation révisée', ref: 'VDM 02 l.5-7', group: 'Magie', kind: 'flag', default: false },
  ],
  'regles.json': REGLES_DE_GUERISON,
  'encumbranceTiers.json': [{ id: 'palier-0', type: 'encumbranceTiers', label: 'Palier 0', tier: 0, movePenalty: 0, moveFloor: 0, agilityPenalty: 0, agilityFloor: null, travelFatigue: 0, extenueSupplementaire: 0, immobile: false, source: { book: 'livre-de-base', page: 1 } }],
  'characteristics.json': [reserve('determination', [depense('immuniserALaPsychologie', '4e')]), reserve('chance', [depense('promouvoir', '4e')])],
  'trappings.json': [MAINS_NUES_DE_TEST, arme(EPEE, 'melee'), arme(DAGUE, 'melee'), arme(ARC, 'distance')],
  'actions.json': [
    { id: IMMUNITE, type: 'actions', label: 'Immunité de la fixture', surface: 'grille', gate: 'toujours', run: 'immuniserALaPsychologie', coutAction: 'gratuit', rendu: null },
    { id: 'defensive', type: 'actions', label: 'Défensive', surface: 'grille', gate: 'toujours', run: 'prendreLaDefensive', coutAction: 'action', rendu: null },
  ] as never,
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });
const g = () => banc.getState();

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const objet = (uid: string, trappingId: string, kind: 'melee' | 'distance'): ItemInstance =>
  ({ uid, trappingId, label: trappingId, kind, qualities: [], enc: 1, equipped: true, hands: 1, damage: { plusBF: true, flat: 4 }, ...(kind === 'distance' ? { range: 50 } : {}) }) as ItemInstance;
const combattant = (over: Partial<Combatant> & { id: string }): Combatant => combattantDeTest({
  kind: 'heros', label: over.id, characteristics: CHARS, conditions: [], skills: [], talents: [], wounds: blessuresDeBase(12),
  advantage: elanFixe(0), psychState: [], engagedWith: [], weapons: [], movement: 4, ...over,
});
const A = (c: Pick<Combatant, 'id' | 'label'>) => ({ id: c.id, nom: c.label });
const act = (id: string): EffectSource => ({ kind: 'action', id });
const O = (trappingId: string) => ({ id: trappingId, nom: trappingId });

describe('un geste d’action du joueur : l’évènement garde son entité (C1)', () => {
  it('Sur la Défensive : l’évènement `defensive` du geste `joue`, nommé par son action (LDB 13 l.118)', () => {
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
    expect(g().battle!.log.slice(-1)[0]!.entree).toEqual({ sorte: 'geste', acteur: { id: 'h', nom: 'Hans' }, geste: { verbe: 'prendreLaPanoplie', armes: [O(EPEE), O(DAGUE)] } });
  });

  it('le set vide : les mains nues', () => {
    poser(banc, [panoplies()], 'h');
    g().prendreLaPanoplie('h', 'lo-vide');
    expect(g().battle!.log.slice(-1)[0]!.entree).toEqual({ sorte: 'geste', acteur: { id: 'h', nom: 'Hans' }, geste: { verbe: 'prendreLaPanoplie', armes: [] } });
  });
});

describe('l’IA qui change de set le dit, nommé par l’action de panoplie (C3)', () => {
  it('au contact, elle prend son set de mêlée : son arme, sous l’action `panoplie`', () => {
    const ia = combattant({
      id: 'ia', label: 'Brute', kind: 'ennemi', pos: { x: 4, y: 4 },
      items: [objet('e', EPEE, 'melee'), objet('a', ARC, 'distance')],
      loadouts: [{ id: 'lo-arc', main: 'a' }, { id: 'lo-epee', main: 'e' }], activeLoadoutId: 'lo-arc',
    });
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 5, y: 4 } });
    poser(banc, [ia, h], 'ia');
    runEnemyAI(g, banc.setState, 'ia');
    banc.abandonner();
    const panoplie = g().battle!.log.filter((l) => l.entree.sorte === 'geste' && l.entree.geste.verbe === 'prendreLaPanoplie');
    expect(panoplie).toEqual([
      { kind: 'detail', entree: { sorte: 'geste', acteur: A(ia), geste: { verbe: 'prendreLaPanoplie', armes: [O(EPEE)] } }, actorId: 'ia', entite: act('panoplie') },
    ]);
  });
});

describe('la Charge dit son gain d’Avantage, et son annulation le rend (C4, C4b ; LDB 15 l.35-37)', () => {
  it('la déclaration : le geste qui vise la cible, puis le fait du gain', () => {
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 4, y: 4 } });
    const f = combattant({ id: 'f', label: 'Fritz', kind: 'ennemi', pos: { x: 5, y: 4 } });
    poser(banc, [h, f], 'h');
    declarerLaCharge(g, banc.setState, h, f, 1);
    expect(g().battle!.log).toEqual([
      { kind: 'charge', entree: { sorte: 'geste', acteur: A(h), geste: { verbe: 'joue', entite: act('charge'), cible: A(f) } }, actorId: 'h', targetId: 'f', entite: act('charge') },
      { kind: 'detail', entree: { sorte: 'fait', fait: { genre: 'avantage', cible: 'h', camp: 'groupe', valeur: 1, total: 1, unite: 'avantage' }, nom: 'Hans' }, actorId: 'h' },
    ]);
  });

  it('annulée avant le jet : le fait de l’Avantage rendu', () => {
    const h = combattant({ id: 'h', label: 'Hans', pos: { x: 4, y: 4 } });
    const f = combattant({ id: 'f', label: 'Fritz', kind: 'ennemi', pos: { x: 5, y: 4 } });
    poser(banc, [h, f], 'h');
    declarerLaCharge(g, banc.setState, h, f, 1);
    const n = g().battle!.log.length;
    const chargeUndo = { pos: { h: { x: 2, y: 4 }, f: { x: 5, y: 4 } }, facing: {}, movedPreAction: false, movementUsed: 0, advGained: 1, gainedAdvBefore: false, chargedBefore: false, avecAvantageBefore: false };
    banc.setState({ pendingAttack: { attackerId: 'h', targetId: 'f', location: null, result: null, fromCharge: true, chargeUndo } as never });
    g().jetAnnuler('attaque');
    expect(g().battle!.log.slice(n)).toEqual([
      { kind: 'detail', entree: { sorte: 'fait', fait: { genre: 'avantage', cible: 'h', camp: 'groupe', valeur: -1, total: 0, unite: 'avantage' }, nom: 'Hans' }, actorId: 'h' },
    ]);
  });
});

describe('agir en premier : le geste, puis la Chance dépensée (C5 ; LDB 17 l.25 ; LDB 62 l.298-300)', () => {
  it('sans arme Rapide, la Chance paie : le geste n’est pas `rapide`', () => {
    const h = combattant({ id: 'h', label: 'Hans', fortune: 1, pos: { x: 1, y: 1 } });
    const e = combattant({ id: 'e', label: 'Ennemi', kind: 'ennemi', pos: { x: 8, y: 8 } });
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

describe('la Détermination contre la Psychologie : le seul fait de sa dépense (C22 ; LDB 17 l.59)', () => {
  it('sur un Test ouvert grevé d’un malus psychologique, le journal dit la dépense sourcée par son action, rien d’autre', () => {
    const h = combattant({ id: 'h1', label: 'Hans', resolve: 2 });
    banc.setState({ battle: null, party: [h], pendingTest: {
      actorId: 'h1', label: 'Convaincre', skill: 'Charme', sujet: { skill: { id: 'charme' } }, skillValue: 25, target: 25, difficulty: 'intermediaire',
      requireSL: 0, psychMod: -20, psychDetail: 'Animosité', roll: null, success: false, sl: 0,
    } as unknown as PendingTest });
    const journal = capterLesEntrees(banc);
    g().depenserLaDetermination('h1', 'immuniserALaPsychologie');
    expect(journal).toEqual([
      { sorte: 'fait', fait: { genre: 'reserve', cible: 'h1', camp: 'groupe', champ: 'resolve', valeur: -1, total: 1 }, nom: 'Hans', source: { entite: act(IMMUNITE) } },
    ]);
  });
});
