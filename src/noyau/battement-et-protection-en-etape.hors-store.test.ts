/** Battement et Bénédiction de Protection, étapes de la cascade. LDB 10 l.103 ; LDB 12 l.42 ; LDB 41 l.142 */
import { describe, it, expect, beforeEach } from 'vitest';
import { elanDe } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { willAutoResolve } from './combatAuto';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { engage } from '../engine/engagement';
import { chebyshev } from '../engine/grid';
import type { Combatant } from '../engine/types';
import { runEnemyAI } from './combat/tourDeLIA';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { campDuJet } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { FLOWS } from './rollFlowSpecs';
import { jouerPourLIA } from './piloteDeCascade';
import { avanceEtapeCascade } from './cascade.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { emptyScene } from './monde/sceneNeuve';

const TALENT = 'battement-de-la-fixture';
const SOURCE = { book: 'livre-de-base', page: 1 };

function catalogueDuBattement() {
  const base = livreDe(catalogueDuBanc());
  return catalogueDeTest({
    ...base,
    'talents.json': [...(base['talents.json'] ?? []), {
      id: TALENT, type: 'talents', label: 'Battement de la fixture', desc: 'Texte.', source: SOURCE, max: 1, test: null, combat: { battement: true },
    }] as never,
    'actions.json': [...(base['actions.json'] ?? []).filter((a) => a.id !== 'battement'), {
      id: 'battement', type: 'actions', label: 'Battement', surface: 'situation', gate: ['battement-connu', 'action-libre-hors-frenesie', 'battement-cible-eligible'],
      run: 'faireUnBattement', coutAction: 'action', rule: { id: TALENT, type: 'talent' }, rendu: null,
    }] as never,
  });
}
const CAT = catalogueDuBattement();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };
const ARME = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], uid: 'epee' }] as never;
const BENI = [{ label: 'Bénédiction de Protection', bonus: 0, duration: { scale: 'rounds', left: 6 }, passive: [{ op: 'attackWardFM', difficulty: 'accessible' }] }] as Combatant['activeEffects'];

function combattant(p: Partial<Combatant> & { id: string }): Combatant {
  return blessuresSurLeProfil({
    label: p.id, camp: 'groupe', characteristics: CARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: ARME, armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0, ...p,
  }) as Combatant;
}
const ennemi = (id: string, x: number, p: Partial<Combatant> = {}): Combatant => combattant({ id, camp: 'ennemis', pos: { x, y: 2 }, advantage: elanFixe(3), ...p });

/** `combatants` en bataille, le premier à son tour ; chaque ennemi au contact engagé avec le héros `h`. */
function bataille(...combatants: Combatant[]): void {
  const order = combatants.map((c) => c.id);
  const h = combatants.find((c) => c.id === 'h');
  if (h) for (const c of combatants) if (c.camp === 'ennemis' && chebyshev(h.pos!, c.pos!) <= 1) engage(h, c);
  banc.setState({
    mode: 'battle', party: combatants.filter((c) => c.camp === 'groupe'), scene: emptyScene('battement'), pendingCascade: null,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}
const heros = (p: Partial<Combatant> = {}) => combattant({ id: 'h', pos: { x: 2, y: 2 }, talents: [{ talentId: TALENT, times: 1 }] as Combatant['talents'], ...p });

const etape = (kind: string) => banc.getState().pendingCascade?.participants.find((s) => s.kind === kind);
const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const journal = () => banc.getState().battle!.log.map((e) => texteRedige(e.entree)).join('\n');
const entrees = () => banc.getState().battle!.log.map((e) => e.entree);
/** L'étape courante de la cascade jouée par le kit, son d100 posé à `de`. */
const jeter = (de: number) => avanceEtapeCascade(banc.getState, () => de);

describe('Battement, étape de la cascade (LDB 10 l.103)', () => {
  it('l’étape : Test de Corps à corps du héros, non opposé, l’adversaire désigné, annulable avant le dé', () => {
    bataille(heros(), ennemi('e', 3));
    banc.getState().faireUnBattement('e');
    expect(etape('battement')).toMatchObject({
      actorId: 'h', result: null, target: 40, stake: { key: { dataset: 'flux', kind: 'battement-test' } },
      meta: { source: { kind: 'action', id: 'battement' }, adversaire: 'e' }, annulable: {},
    });
    expect(etape('battement')!.meta?.opposed, 'le Test n’est pas opposé').toBeUndefined();
  });

  it('le Test compte l’Avantage et les États du héros (LDB 14 l.213 ; LDB 16 l.90)', () => {
    bataille(heros({ advantage: elanFixe(2), conditions: [{ id: 'extenue', value: 1 }] }), ennemi('e', 3));
    banc.getState().faireUnBattement('e');
    expect(etape('battement')?.target).toBe(50);
  });

  it('réussite au DR 2 : l’adversaire perd 1 Avantage et 1 par DR ; l’Action est prise', () => {
    bataille(heros(), ennemi('e', 3, { advantage: elanFixe(5) }));
    banc.getState().faireUnBattement('e');
    jeter(20);
    expect([elanDe(vif('e')), banc.getState().battle!.acted, banc.getState().pendingCascade]).toEqual([2, true, null]);
    expect(banc.getState().battle!.log.map((e) => e.entree)).toContainEqual(expect.objectContaining({
      sorte: 'fait', fait: expect.objectContaining({ genre: 'avantage', cible: 'e', valeur: -3, total: 2 }), source: { entite: { kind: 'action', id: 'battement' } },
    }));
  });

  it('échec : l’Avantage adverse reste ; l’Action est prise', () => {
    bataille(heros(), ennemi('e', 3));
    banc.getState().faireUnBattement('e');
    jeter(90);
    expect([elanDe(vif('e')), banc.getState().battle!.acted]).toEqual([3, true]);
  });

  it('annulé avant le dé : rien n’est retiré, l’Action reste', () => {
    bataille(heros(), ennemi('e', 3));
    banc.getState().faireUnBattement('e');
    banc.getState().jetAnnuler('cascade');
    expect([elanDe(vif('e')), banc.getState().battle!.acted, banc.getState().pendingCascade]).toEqual([3, false, null]);
  });

  it('plusieurs adversaires sans argument : l’étape de choix, le premier par défaut ; le Test vise l’élu', () => {
    bataille(heros(), ennemi('e1', 3), ennemi('e2', 1));
    banc.getState().faireUnBattement();
    const choix = etape('adversaireDuBattement')!;
    expect([choix.options?.map((o) => o.key), choix.defaultChoice, etape('battement')]).toEqual([['e1', 'e2'], 'e1', undefined]);
    banc.getState().jetRegler('cascade', 'choix', 'e2', choix.id);
    banc.getState().jetValider('cascade');
    expect(etape('battement')?.meta?.adversaire).toBe('e2');
  });

  /** MUTATION : `ouvrirLEtape` sur le choix de `startBattement` (`noyau/battement.ts`) — rouge. */
  it('en cadence Rapide, le choix de l’adversaire attend le joueur, son Test se joue d’office (#7103)', () => {
    bataille(heros(), ennemi('e1', 3), ennemi('e2', 1));
    try {
      setCadence('rapide');
      banc.getState().faireUnBattement();
      banc.reprendreLesEnAttente();
      const choix = etape('adversaireDuBattement');
      expect([choix?.kind, choix?.chosen, willAutoResolve(banc.getState())]).toEqual(['adversaireDuBattement', undefined, false]);
      deDeCombat(20);
      banc.getState().jetRegler('cascade', 'choix', 'e2', choix!.id);
      banc.getState().jetValider('cascade');
      banc.jusquA((s) => !s.pendingCascade);
      expect([banc.getState().pendingCascade, elanDe(vif('e1')), elanDe(vif('e2')) < 3]).toEqual([null, 3, true]);
    } finally { resetCadence(); }
  });

  it('Auto-combat : le héros conduit par l’IA bat le fer sans fenêtre, par la même étape', () => {
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'auto' });
    const coriace = ennemi('e', 3);
    coriace.characteristics = { ...coriace.characteristics, force: 80 };
    bataille(heros(), coriace);
    deDeCombat(20);
    runEnemyAI(banc.getState, banc.setState, 'h');
    banc.jusquA((st) => elanDe(st.battle!.combatants.find((c) => c.id === 'e')!) < 3 || st.battle!.turn !== 0);
    banc.abandonner();
    expect([banc.getState().pendingCascade, elanDe(vif('e'))]).toEqual([null, 0]);
  });

  it('l’IA bat le fer par le verbe du joueur : l’Avantage du héros armé chute (LDB 10 l.103)', () => {
    const E = combattant({ id: 'e', camp: 'ennemis', pos: { x: 2, y: 2 }, talents: [{ talentId: TALENT, times: 1 }] as Combatant['talents'] });
    const H = combattant({ id: 'h', pos: { x: 3, y: 2 }, advantage: elanFixe(3) });
    H.characteristics = { ...H.characteristics, force: 80 };
    bataille(E, H);
    engage(E, H);
    deDeCombat(20);
    runEnemyAI(banc.getState, banc.setState, 'e');
    banc.jusquA((st) => elanDe(st.battle!.combatants.find((c) => c.id === 'h')!) < 3 || st.battle!.turn !== 0);
    banc.abandonner();
    expect(elanDe(vif('h'))).toBe(0);
  });
});

describe('Battement : le Test de son étape s’inverse sur un jeton de Corps à corps (LDB 10 l.103 ; LDB 12 l.42)', () => {
  const herosAuJeton = (skillId: string): Combatant => {
    const h = heros();
    applyOps(h, [{ op: 'grantReverseToken', skill: { id: skillId } }], { auteurId: null, idNeuf: idsDeTest, label: 'Source' });
    return h;
  };
  /** Le Battement ouvert par le geste contre `e`, son dé 64 posé ; l'inversion offerte ? */
  function inversionOfferte(h: Combatant): boolean {
    bataille(h, ennemi('e', 3));
    banc.getState().faireUnBattement('e');
    const id = etape('battement')!.id;
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetImposerLeResultat('cascade', 64, id);
    return FLOWS.cascade.reverseAvailable(banc.getState, id);
  }

  it('jeton de Corps à corps : offert ; le clic écrit le dé inversé et consomme le jeton', () => {
    expect(inversionOfferte(herosAuJeton('corps-a-corps'))).toBe(true);
    banc.getState().jetInverser('cascade', etape('battement')!.id);
    expect([etape('battement')!.result?.roll, (vif('h').activeEffects ?? []).filter((e) => e.reverseToken)]).toEqual([46, []]);
  });

  it('jeton d’Athlétisme : non offert', () => {
    expect(inversionOfferte(herosAuJeton('athletisme'))).toBe(false);
  });
});

describe('Bénédiction de Protection, étape de la cascade (LDB 41 l.142)', () => {
  /** Le héros au contact de l'ennemi béni `e`, la frappe déclarée sur lui. */
  function declarer(): void {
    bataille(heros(), ennemi('e', 3, { activeEffects: BENI }));
    cliquerSurLeCombattant(banc.getState, 'e', { confirm: true });
  }

  it('la frappe sur la cible bénie ouvre le Test de Force Mentale Accessible (+20) de l’attaquant, rien d’autre', () => {
    declarer();
    expect(etape('protection')).toMatchObject({
      actorId: 'h', result: null, target: 60, difficulty: 'accessible', stake: { key: { dataset: 'flux', kind: 'protection-test' } },
      meta: { adversaire: 'e' }, annulable: {},
    });
    expect(attaqueEnCours(banc.getState())).toBeNull();
  });

  it('échec : l’attaque n’a pas lieu, rien n’est consommé', () => {
    declarer();
    jeter(90);
    banc.jusquA((st) => !!attaqueEnCours(st));
    expect([attaqueEnCours(banc.getState()), banc.getState().pendingCascade, banc.getState().battle!.acted]).toEqual([null, null, false]);
    expect(entrees(), 'la trace du dé seule : l’applier ne redit pas l’issue').toEqual([expect.objectContaining({ deFixe: true })]);
  });

  it('réussite : l’attaque déclarée a lieu, sur la cible bénie', () => {
    declarer();
    jeter(10);
    banc.jusquA((st) => !!attaqueEnCours(st));
    expect(attaqueEnCours(banc.getState())).toMatchObject({ attackerId: 'h', targetId: 'e' });
    expect(entrees(), 'la trace du dé seule : l’applier ne redit pas l’issue').toEqual([expect.objectContaining({ deFixe: true })]);
  });

  it('la Charge garde le cavalier choisi après la Peur puis après la Protection', () => {
    bataille(
      heros({ psychState: [{ type: 'peur', sourceId: 'c', indice: 1, calmeDR: 0 }] }),
      ennemi('m', 5, { riderId: 'c' }),
      ennemi('c', 5, { mountId: 'm', activeEffects: BENI }),
    );
    cliquerSurLeCombattant(banc.getState, 'm', { confirm: true, intentionId: 'charge' });
    expect(banc.getState().pendingMountTarget).toMatchObject({ ids: ['c', 'm'] });
    banc.getState().fenetreChoisir('cibleDeMonture', 'cible', 'c');
    expect(etape('approche')).toMatchObject({ meta: { adversaire: 'c' } });
    jeter(5);
    banc.jusquA((st) => !!st.pendingMountTarget || !!etape('protection'));
    expect(banc.getState().pendingMountTarget).toBeNull();
    expect(etape('protection')).toMatchObject({ meta: { adversaire: 'c' } });
    jeter(5);
    banc.jusquA((st) => !!st.pendingMountTarget || !!attaqueEnCours(st));
    expect(banc.getState().pendingMountTarget).toBeNull();
    expect(attaqueEnCours(banc.getState())).toMatchObject({ targetId: 'c', fromCharge: true });
  });

  it('le pilote IA reprend son attaque après la Protection sans nouvelle décision', () => {
    bataille(ennemi('e', 3), heros({ activeEffects: BENI }));
    deDeCombat(5);
    jouerPourLIA(banc.getState, 'e', () => cliquerSurLeCombattant(banc.getState, 'h', { confirm: true }));
    expect(entrees(), 'le jet que la cascade trace, rien d’autre').toEqual([
      { sorte: 'jet', camp: campDuJet(nomDe(vif('e')), { teste: { characteristic: 'force-mentale' }, difficulte: 'accessible' }, { roll: 5, target: 60, success: true, sl: 6 }), reussi: true },
    ]);
    // Le pilote joue aussi le jet d’attaque. Seule la défense du héros doit attendre.
    banc.jusquA((st) => !!defenseEnCours(st));
    expect(defenseEnCours(banc.getState()), journal()).toMatchObject({ attackerId: 'e', defenderId: 'h' });
  });

  it('Charge armée vers la cible bénie, Test réussi : la Charge a lieu', () => {
    bataille(heros(), combattant({ id: 'e', camp: 'ennemis', pos: { x: 5, y: 2 }, activeEffects: BENI }));
    cliquerSurLeCombattant(banc.getState, 'e', { confirm: true, intentionId: 'charge' });
    jeter(10);
    banc.jusquA((st) => !!attaqueEnCours(st));
    expect([banc.getState().refus, attaqueEnCours(banc.getState())?.fromCharge]).toEqual([null, true]);
  });
});
