/**
 * Distraire, étape de la cascade (LDB 10 l.360, l.362 ; CRB 021 l.199) : le Test du meneur, opposé au Test `contre` de
 * l'adversaire figé à la construction de l'étape, que le meneur doit remporter (LDB 12 l.160) ; la conséquence
 * (`onRuse`) et le coût que dit le `coutAction` de l'action. Le Talent et l'action sont des fixtures du catalogue.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { resetCadence, setCadence } from '../engine/cadence';
import { willAutoResolve } from './combatAuto';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { effetActif } from '../engine/conditions';
import { EFFET_DISTRAIT } from '../engine/effetsActifs';
import type { Combatant } from '../engine/types';
import { runEnemyAI } from './combat/tourDeLIA';
import { fermetureDuReglage } from './rollFlowSpecs';
import { emptyScene } from './monde/sceneNeuve';

const TALENT = 'distraire-de-la-fixture';
const SOURCE = { book: 'livre-de-base', page: 1 };

function catalogueDuDistraire() {
  const base = livreDe(catalogueDuBanc());
  return catalogueDeTest({
    ...base,
    'talents.json': [...(base['talents.json'] ?? []), {
      id: TALENT, type: 'talents', label: 'Distraire de la fixture', desc: 'Texte.', source: SOURCE, max: 1,
      combat: { ruse: { action: { id: 'distraire' }, tests: [{ id: 'athletisme' }, { id: 'esquive' }], contre: { id: 'calme' } } },
      effects: [{ trigger: 'onRuse', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'effetDurable', effet: 'distrait', durationRounds: 2 }] } } }],
    }, {
      id: 'distraire-specialise-de-la-fixture', type: 'talents', label: 'Distraire spécialisé de la fixture', desc: 'Texte.', source: SOURCE, max: 1,
      combat: { ruse: { action: { id: 'distraire' }, tests: [{ id: 'athletisme' }], contre: { id: 'langue', spec: 'magick' } } },
    }] as never,
    'actions.json': [...(base['actions.json'] ?? []).filter((a) => a.id !== 'distraire'), {
      id: 'distraire', type: 'actions', label: 'Distraire', surface: 'situation', gate: ['ruse-connue', 'mouvement-intact', 'hors-verrou-d-etat', 'ruse-cible-eligible'],
      run: 'tenterUneRuse', coutAction: 'mouvement', rule: { id: TALENT, type: 'talent' }, rendu: null,
    }] as never,
  });
}
const CAT = catalogueDuDistraire();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };

function combattant(p: Partial<Combatant> & { id: string }): Combatant {
  return blessuresSurLeProfil({
    label: p.id, camp: 'groupe', characteristics: CARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 0 }, { id: 'calme', characteristic: 'force-mentale', advances: 0 }],
    talents: [], fortune: 0, resilience: 0, ...p,
  }) as Combatant;
}

/** Le meneur `h`, porteur du Talent, au contact des adversaires `ennemis`, à son tour. */
function duel(...ennemis: Combatant[]): { H: Combatant } {
  const H = combattant({ id: 'h', pos: { x: 2, y: 2 }, talents: [{ talentId: TALENT, times: 1 }] as Combatant['talents'] });
  const combatants = [H, ...ennemis];
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: [H], scene: emptyScene('distraire'), pendingCascade: null,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
  return { H };
}
const ennemi = (id: string, x: number): Combatant => combattant({ id, camp: 'ennemis', pos: { x, y: 2 } });

const etape = (kind: string) => banc.getState().pendingCascade?.participants.find((s) => s.kind === kind);
const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** Les entrées du journal du combat après la trace du dé de l'étape. */
const apresLaTrace = () => banc.getState().battle!.log.slice(1).map((l) => l.entree);
/** Le d100 `adverse` figé à l'ouverture, puis le d100 `meneur` posé sur l'étape, validée. */
function distraire(adverse: number, meneur: number, foeId?: string): void {
  deDeCombat(adverse);
  banc.getState().tenterUneRuse('distraire', foeId);
  const id = etape('ruse')!.id;
  banc.getState().jetLancer('cascade', id);
  banc.getState().jetImposerLeResultat('cascade', meneur, id);
  banc.getState().jetValider('cascade');
}

describe('Distraire, étape de la cascade (LDB 10 l.362 ; CRB 021 l.199)', () => {
  it('l’étape : Tests du Talent en voies, opposée au Calme figé de l’adversaire, que le meneur doit remporter', () => {
    duel(ennemi('e', 3));
    deDeCombat(30);
    banc.getState().tenterUneRuse('distraire', 'e');
    expect(etape('ruse')).toMatchObject({
      actorId: 'h', result: null, stake: { key: { dataset: 'flux', kind: 'distraire-test' } },
      meta: { source: { kind: 'action', id: 'distraire' }, opposed: { attackerId: 'e', test: { skill: { id: 'calme' } }, defenderMustWin: true, aT: { roll: 30 } } },
    });
    expect(Object.keys(etape('ruse')!.voies ?? {}), 'chaque Test du Talent est une voie').toHaveLength(2);
  });

  it('l’étape d’un seul membre : aucun réglage `participants` offert, aucun soutien enrôlé, chaque voie jetée par le seul meneur', () => {
    duel(ennemi('e', 3), combattant({ id: 'a', pos: { x: 2, y: 3 } }));
    banc.setState({ party: [vif('h'), vif('a')] });
    deDeCombat(30);
    banc.getState().tenterUneRuse('distraire', 'e');
    const e = etape('ruse')!;
    expect(fermetureDuReglage(banc.getState, 'cascade', 'participants', e.id)).toBe('nonOffert');
    expect([e.support, Object.values(e.voies ?? {}).map((v) => v.equipe)]).toEqual([undefined, [['h'], ['h']]]);
  });

  it('victoire : l’adversaire est distrait ; le Mouvement est payé, l’Action reste', () => {
    duel(ennemi('e', 3));
    distraire(50, 10);
    expect(effetActif(vif('e'), EFFET_DISTRAIT)?.duration).toEqual({ scale: 'rounds', left: 2 });
    expect([banc.getState().battle!.movementUsed > 0, banc.getState().battle!.acted]).toEqual([true, false]);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('égalité parfaite (même DR, même valeur) : le meneur ne l’emporte pas, rien ; le Mouvement est payé (LDB 12 l.160)', () => {
    duel(ennemi('e', 3));
    distraire(30, 30);
    expect(effetActif(vif('e'), EFFET_DISTRAIT)).toBeUndefined();
    expect([banc.getState().battle!.movementUsed > 0, banc.getState().battle!.acted]).toEqual([true, false]);
  });

  const elan = (id: string, camp: 'groupe' | 'ennemis') => ({ sorte: 'fait', nom: id, source: { entite: { kind: 'action', id: 'distraire' } }, deFixe: true, fait: { genre: 'avantage', cible: id, camp, valeur: 1, total: 1, unite: 'avantage' } });

  it('défaite : l’élan de l’adversaire, et rien d’autre (LDB 14 l.206)', () => {
    duel(ennemi('e', 3));
    distraire(10, 50);
    expect(effetActif(vif('e'), EFFET_DISTRAIT)).toBeUndefined();
    expect(apresLaTrace(), 'la trace du dé seule : l’issue n’est pas redite').toEqual([elan('e', 'ennemis')]);
  });

  it('victoire : l’élan du vainqueur, puis la conséquence par le seul fait de l’effet que pose le Talent', () => {
    duel(ennemi('e', 3));
    distraire(50, 10);
    expect(apresLaTrace()).toEqual([elan('h', 'groupe'), {
      sorte: 'fait', nom: 'e', source: { entite: { kind: 'talent', id: TALENT } }, deFixe: true,
      fait: { genre: 'effet', cible: 'e', camp: 'ennemis', op: { op: 'effetDurable', effet: 'distrait' }, valeur: 1, duree: { rounds: 2 } },
    }]);
  });

  it('le Test `contre` figé garde sa spécialisation : l’adversaire jette SA Langue (Magick), pas une autre Langue', () => {
    const H = combattant({ id: 'h', pos: { x: 2, y: 2 }, talents: [{ talentId: 'distraire-specialise-de-la-fixture', times: 1 }] as Combatant['talents'] });
    const E = combattant({ id: 'e', camp: 'ennemis', pos: { x: 3, y: 2 }, skills: [
      { id: 'langue', spec: 'bataille', characteristic: 'intelligence', advances: 0 },
      { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 25 },
    ] as Combatant['skills'] });
    const order = ['h', 'e'];
    banc.setState({
      mode: 'battle', party: [H], scene: emptyScene('distraire'), pendingCascade: null,
      battle: { combatants: [H, E], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
    });
    deDeCombat(30);
    banc.getState().tenterUneRuse('distraire', 'e');
    expect(etape('ruse')?.meta?.opposed, 'Intelligence 30 + 25 avances de Langue (Magick)').toMatchObject({ test: { skill: { id: 'langue', spec: 'magick' } }, aT: { base: 55 } });
  });

  /** MUTATION : `ouvrirLEtape` sur le choix de `ouvrirLaManoeuvre` (`noyau/battement.ts`) — rouge. */
  it('en cadence Rapide, le choix de l’adversaire attend le joueur (#7103)', () => {
    duel(ennemi('e1', 3), ennemi('e2', 1));
    try {
      setCadence('rapide');
      banc.getState().tenterUneRuse('distraire');
      banc.reprendreLesEnAttente();
      const choix = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'adversaireDeLaRuse');
      expect([choix?.kind, choix?.chosen, willAutoResolve(banc.getState())]).toEqual(['adversaireDeLaRuse', undefined, false]);
    } finally { resetCadence(); }
  });

  it('plusieurs adversaires sans argument : l’étape de choix, le premier par défaut ; le Test se construit contre l’élu', () => {
    duel(ennemi('e1', 3), ennemi('e2', 1));
    banc.getState().tenterUneRuse('distraire');
    const choix = etape('adversaireDeLaRuse')!;
    expect([choix.options?.map((o) => o.key), choix.defaultChoice]).toEqual([['e1', 'e2'], 'e1']);
    expect(etape('ruse'), 'le Calme n’est figé qu’après le choix').toBeUndefined();
    banc.getState().jetRegler('cascade', 'choix', 'e2', choix.id);
    banc.getState().jetValider('cascade');
    expect(etape('ruse')?.meta?.opposed).toMatchObject({ attackerId: 'e2' });
  });

  it('l’IA distrait par le verbe du joueur : l’adversaire armé qui a de l’Avantage est distrait (LDB 10 l.362)', () => {
    const arme = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] }] as never;
    const H = combattant({ id: 'h', pos: { x: 3, y: 2 }, weapons: arme, advantage: elanFixe(2), characteristics: { ...CARS, 'force-mentale': 10 } });
    const E = combattant({ id: 'e', camp: 'ennemis', pos: { x: 2, y: 2 }, weapons: arme, talents: [{ talentId: TALENT, times: 1 }] as Combatant['talents'], characteristics: { ...CARS, agilite: 70 } });
    const order = ['e', 'h'];
    banc.setState({
      mode: 'battle', party: [H], scene: emptyScene('distraire'), pendingCascade: null,
      battle: { combatants: [E, H], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
    });
    deDeCombat(30);
    runEnemyAI(banc.getState, banc.setState, 'e');
    const [adverse] = banc.getState().pendingCascade!.participants;
    expect([adverse.kind, adverse.actorId, adverse.result]).toEqual(['adverseDuTestOppose', 'h', null]);
    banc.getState().jetLancer('cascade', adverse.id);
    banc.getState().jetValider('cascade');
    banc.jusquA((st) => !!effetActif(st.battle!.combatants.find((c) => c.id === 'h')!, EFFET_DISTRAIT) || st.battle!.turn !== 0);
    banc.abandonner();
    expect(effetActif(vif('h'), EFFET_DISTRAIT)?.duration).toEqual({ scale: 'rounds', left: 2 });
  });
});
