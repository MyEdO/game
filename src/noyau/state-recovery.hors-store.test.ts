import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Combatant } from '../engine/types';
import { applyOps } from '../engine/ops';
import { findConditionById } from '../data';
import { desDuTest } from '../engine/dice.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { emptyScene } from './monde/scene';
import { seedBattleRng } from './battleRng';
import { runEnemyAI } from './combatFlow';
import { stacks } from '../engine/conditions';
import type { CombatEvent } from './combatLog';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { initialNet } from './etat';
import { withActingSeat } from './netOwnership';
import { etapeDuGenre } from './cargaison.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function hero(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Héros', kind: 'heros',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 80, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 20 }], talents: [], fortune: 0, resilience: 0,
    pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

function enemy(p: Partial<Combatant>): Combatant {
  return { ...hero({ kind: 'ennemi', label: 'Bête', skills: [], ...p }) } as Combatant;
}

/** Le combat de `combatants` sur une scène où le groupe les voit, comme tout combat du jeu (`lancerLeCombat`). */
function setBattle(combatants: Combatant[], activeId: string) {
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle',
    scene: emptyScene('recuperation'),
    battle: {
      combatants, order, baseOrder: order, turn: order.indexOf(activeId), round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false,
      log: [], over: null,
    } as any,
    pendingStateRecovery: null,
  });
}

describe('Récupération d’État — flux combat (LDB 16 l.66/84)', () => {
  it('En flammes : se rouler (Athlétisme) → retire 1 + DR pions, consomme l’Action', () => {
    const h = hero({ id: 'h', conditions: [{ id: 'en-flammes', value: 2 }] });
    setBattle([h], 'h');
    banc.getState().seRemettreDeLEtat('en-flammes');
    const sr = banc.getState().pendingStateRecovery!;
    expect(sr).not.toBeNull();
    expect(sr.opposition).toBeUndefined();
    expect(sr.skillLabel).toBe('Athlétisme');
    banc.getState().jetLancer('recuperation');
    expect(banc.getState().pendingStateRecovery!.roll).not.toBeNull();
    // fige une réussite reproductible (DR 1) avant Appliquer
    banc.setState({ pendingStateRecovery: { ...banc.getState().pendingStateRecovery!, success: true, netSL: 1 } });
    banc.getState().jetValider('recuperation');
    const after = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(after.conditions.find((c) => c.id === 'en-flammes')).toBeUndefined(); // 2 − (1+1) = 0 → retiré
    expect(banc.getState().battle!.acted).toBe(true);
    expect(banc.getState().pendingStateRecovery).toBeNull();
  });

  it('Empêtré : Test OPPOSÉ de Force contre la source ; succès → se libère', () => {
    const h = hero({ id: 'h', characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 80, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as any,
      conditions: [{ id: 'empetre', value: 1, sourceId: 'pieuvre' }] });
    const src = enemy({ id: 'pieuvre', label: 'Pieuvre', characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 20, endurance: 30, initiative: 20, agilite: 20, dexterite: 20, intelligence: 20, 'force-mentale': 20, sociabilite: 20 } as any });
    setBattle([h, src], 'h');
    banc.getState().seRemettreDeLEtat('empetre');
    const sr = banc.getState().pendingStateRecovery!;
    expect(sr.opposition).toBeDefined();
    expect(sr.opposition?.label).toBe('Pieuvre');
    banc.getState().jetLancer('recuperation');
    // fige la victoire de l’acteur (F 80 ≫ F 20)
    banc.setState({ pendingStateRecovery: { ...banc.getState().pendingStateRecovery!, success: true, netSL: 0 } });
    banc.getState().jetValider('recuperation');
    const after = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(after.conditions.find((c) => c.id === 'empetre')).toBeUndefined();
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('Empêtré sans source vivante → Test simple (non opposé)', () => {
    const h = hero({ id: 'h', conditions: [{ id: 'empetre', value: 1, sourceId: 'parti' }] });
    setBattle([h], 'h'); // la source 'parti' n’est pas dans le combat
    banc.getState().seRemettreDeLEtat('empetre');
    expect(banc.getState().pendingStateRecovery!.opposition).toBeUndefined();
    expect(banc.getState().pendingStateRecovery!.skillLabel).toBe('Force');
  });

  it('échec : aucun pion retiré, l’Action est tout de même consommée', () => {
    const h = hero({ id: 'h', conditions: [{ id: 'en-flammes', value: 1 }] });
    setBattle([h], 'h');
    banc.getState().seRemettreDeLEtat('en-flammes');
    banc.getState().jetLancer('recuperation');
    banc.setState({ pendingStateRecovery: { ...banc.getState().pendingStateRecovery!, success: false, netSL: 0 } });
    banc.getState().jetValider('recuperation');
    const after = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(after.conditions.find((c) => c.id === 'en-flammes')?.value).toBe(1); // intact
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('Empêtré de sort (escapeStrength) : Test OPPOSÉ contre la Force d’entrave FIGÉE (FM du lanceur)', () => {
    // Lanceur : Force Mentale 55 → la Force d'entrave figée doit valoir 55 (charOf FM), pas sa Force.
    const caster = enemy({ id: 'sorcier', label: 'Sorcier',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 25, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 55, sociabilite: 30 } as any });
    const h = hero({ id: 'h', conditions: [] });
    // L'op `condition` Empêtré avec escapeStrength = FM du lanceur (Enchevêtrement de Taal).
    applyOps(h, [{ op: 'condition', id: { id: 'empetre' }, value: 1, escapeStrength: { charOf: 'force-mentale' } }], { auteurId: caster.id, idNeuf: idsDeTest, rng: desDuTest, caster });
    expect(h.conditions.find((c) => c.id === 'empetre')?.escapeStrength).toBe(55);
    setBattle([h], 'h'); // pas de source vivante dans le combat → sans escapeStrength, ce serait un Test simple
    banc.getState().seRemettreDeLEtat('empetre');
    const sr = banc.getState().pendingStateRecovery!;
    expect(sr.opposition).toBeDefined(); // grâce à la Force d'entrave figée
    expect(sr.opposition?.value).toBe(55); // FM du lanceur, pas sa Force (25)
    expect(sr.opposition?.label, 'sans source au combat, l’entrave est l’État lui-même (#1882)').toBe(findConditionById('empetre')!.label);
  });

  it('entrave figée d’une source HORS DE COMBAT : l’entrave porte le NOM de sa source (#1882)', () => {
    const caster = enemy({ id: 'src', label: 'Liane', dead: true });
    const h = hero({ id: 'h', conditions: [] });
    applyOps(h, [{ op: 'condition', id: { id: 'empetre' }, value: 1, escapeStrength: 40 }], { auteurId: caster.id, idNeuf: idsDeTest, rng: desDuTest, caster });
    h.conditions.find((c) => c.id === 'empetre')!.sourceId = 'src';
    setBattle([h, caster], 'h');
    banc.getState().seRemettreDeLEtat('empetre');
    expect(banc.getState().pendingStateRecovery!.opposition).toEqual({ value: 40, base: 40, label: 'Liane', difficulty: 'intermediaire', jet: { porteur: null, teste: { characteristic: 'force' } } });
  });

  it('escapeStrength PRIORITAIRE sur la Force de la source vivante', () => {
    // La source vivante a Force 80 ; l'entrave figée (sort) vaut FM 30 → c'est la valeur figée qui prime.
    const caster = enemy({ id: 'src', label: 'Liane',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 80, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as any });
    const h = hero({ id: 'h', conditions: [] });
    applyOps(h, [{ op: 'condition', id: { id: 'empetre' }, value: 1, escapeStrength: { charOf: 'force-mentale' } }], { auteurId: caster.id, idNeuf: idsDeTest, rng: desDuTest, caster });
    // L'op ne pose pas de sourceId — on simule une entrave dont la source serait aussi présente :
    h.conditions.find((c) => c.id === 'empetre')!.sourceId = 'src';
    setBattle([h, caster], 'h');
    banc.getState().seRemettreDeLEtat('empetre');
    const sr = banc.getState().pendingStateRecovery!;
    expect(sr.opposition?.value).toBe(30); // FM figée, PAS la Force 80 de la source vivante
    expect(sr.opposition?.label).toBe('Liane'); // nom de la source si présente
  });

  it('Filet (Zoo Impérial p.29) : échec du Test à seuil → entangleOnFail AGGRAVE (+1 État Empêtré)', () => {
    const h = hero({ id: 'h', conditions: [{ id: 'empetre', value: 1, escapeThreshold: 3, entangleOnFail: true }], armour: { tete: 5, brasG: 5, brasD: 5, corps: 5, jambeG: 5, jambeD: 5 } });
    setBattle([h], 'h');
    banc.getState().seRemettreDeLEtat('empetre');
    banc.getState().jetLancer('recuperation');
    banc.setState({ pendingStateRecovery: { ...banc.getState().pendingStateRecovery!, success: false, netSL: 1 } }); // DR < seuil → échoue
    banc.getState().jetValider('recuperation');
    const after = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(after.conditions.find((c) => c.id === 'empetre')?.value).toBe(2); // 1 → 2 (aggravation)
  });

  it('Immobilisante GÉNÉRIQUE (fouet/lasso, LDB 62 l.256-258) : échec = rien (pas d’entangleOnFail en donnée)', () => {
    const h = hero({ id: 'h', conditions: [{ id: 'empetre', value: 1, escapeStrength: 47 }] });
    setBattle([h], 'h');
    banc.getState().seRemettreDeLEtat('empetre');
    banc.getState().jetLancer('recuperation');
    banc.setState({ pendingStateRecovery: { ...banc.getState().pendingStateRecovery!, success: false, netSL: 0 } });
    banc.getState().jetValider('recuperation');
    const after = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(after.conditions.find((c) => c.id === 'empetre')?.value).toBe(1); // inchangé
  });

  it('Filet BARBELÉ (Zoo Impérial p.29) : Dégâts ignorant l’armure à CHAQUE tentative — RÉUSSIE', () => {
    // Endurance quasi nulle (BE 0) : isole le seul comportement testé (ignore l'ARMURE, PAS l'Endurance).
    const h = hero(blessuresSurLeProfil({ id: 'h', wounds: blessuresDeBase(12),
      characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 80, endurance: 1, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as any,
      armour: { tete: 5, brasG: 5, brasD: 5, corps: 5, jambeG: 5, jambeD: 5 },
      conditions: [{ id: 'empetre', value: 1, escapeThreshold: 3, entangleOnFail: true, struggleDamage: 1 }] }));
    setBattle([h], 'h');
    banc.getState().seRemettreDeLEtat('empetre');
    banc.getState().jetLancer('recuperation');
    banc.setState({ pendingStateRecovery: { ...banc.getState().pendingStateRecovery!, success: true, netSL: 3 } });
    banc.getState().jetValider('recuperation');
    const after = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(after.wounds!.current).toBe(11); // 1 Blessure malgré 5 PA (ignore l’armure)
    expect(after.conditions.find((c) => c.id === 'empetre')).toBeUndefined(); // libéré
  });

  it('Filet BARBELÉ (Zoo Impérial p.29) : Dégâts ignorant l’armure à CHAQUE tentative — RATÉE', () => {
    const h = hero(blessuresSurLeProfil({ id: 'h', wounds: blessuresDeBase(12),
      characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 80, endurance: 1, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as any,
      armour: { tete: 5, brasG: 5, brasD: 5, corps: 5, jambeG: 5, jambeD: 5 },
      conditions: [{ id: 'empetre', value: 1, escapeThreshold: 3, entangleOnFail: true, struggleDamage: 1 }] }));
    setBattle([h], 'h');
    banc.getState().seRemettreDeLEtat('empetre');
    banc.getState().jetLancer('recuperation');
    banc.setState({ pendingStateRecovery: { ...banc.getState().pendingStateRecovery!, success: false, netSL: 1 } });
    banc.getState().jetValider('recuperation');
    const after = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(after.wounds!.current).toBe(11); // Dégâts infligés MÊME sur échec
    expect(after.conditions.find((c) => c.id === 'empetre')?.value).toBe(2); // + aggravation
  });

  it('cancel avant Appliquer : pas de coût d’Action', () => {
    const h = hero({ id: 'h', conditions: [{ id: 'en-flammes', value: 1 }] });
    setBattle([h], 'h');
    banc.getState().seRemettreDeLEtat('en-flammes');
    banc.getState().jetAnnuler('recuperation');
    expect(banc.getState().pendingStateRecovery).toBeNull();
    expect(banc.getState().battle!.acted).toBe(false);
  });
});

/** En flammes : 1 pion NATIF sous 2 pions PORTÉS par un effet (LDB 16 l.11) — seul le natif se retire. */
function sousLesFlammesPortees(c: Combatant): Combatant {
  c.conditions = [{ id: 'en-flammes', value: 1 }];
  applyOps(c, [{ op: 'condition', id: { id: 'en-flammes' }, value: 2, carried: true, durationRounds: 3 }], { idNeuf: idsDeTest, rng: desDuTest, auteurId: null, label: 'Flammes portées' });
  return c;
}

/** Les faits `etat` d'En flammes que les entrées `log` portent. */
const faitsDesFlammes = (log: CombatEvent[]) => log.flatMap((e) => (e.entree.sorte === 'fait' && e.entree.fait.genre === 'etat' && e.entree.fait.id === 'en-flammes' ? [e.entree.fait.valeur] : []));

describe('Récupération d’État — joueur et IA, une application : le fait dit le compte RÉELLEMENT retiré (LDB 16 l.84)', () => {
  it('joueur : 3 pions dont 2 portés, réussite forcée → un fait de −1, le seul pion retiré', () => {
    const h = sousLesFlammesPortees(hero({ id: 'h', resilience: 1 }));
    setBattle([h], 'h');
    expect(stacks(h, 'en-flammes')).toBe(3);
    banc.getState().seRemettreDeLEtat('en-flammes');
    banc.getState().jetLancer('recuperation');
    banc.getState().jetForcerLaReussite('recuperation');
    expect(banc.getState().pendingStateRecovery!.success).toBe(true);
    const l0 = banc.getState().battle!.log.length;
    banc.getState().jetValider('recuperation');
    const apres = banc.getState().battle!.combatants.find((c) => c.id === 'h')!;
    expect(stacks(apres, 'en-flammes')).toBe(2);
    expect(faitsDesFlammes(banc.getState().battle!.log.slice(l0))).toEqual([-1]);
  });

  it('IA : même cas — son jet au journal, puis un fait de −1', () => {
    const e = sousLesFlammesPortees(enemy({ id: 'e', characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 99, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } }));
    const h = hero({ id: 'h', pos: { x: 9, y: 9 } });
    setBattle([e, h], 'e');
    seedBattleRng(1);
    runEnemyAI(banc.getState, banc.setState, 'e');
    banc.reprendreTout();
    const log = banc.getState().battle!.log.filter((x) => x.actorId === 'e');
    const jet = log.find((x) => x.entree.sorte === 'jet');
    expect(jet?.entree, 'le jet de l’IA est au journal').toMatchObject({ sorte: 'jet', camp: { nom: 'Bête', sujet: { teste: { skill: { id: 'athletisme' } } } }, reussi: true });
    expect(stacks(banc.getState().battle!.combatants.find((c) => c.id === 'e')!, 'en-flammes')).toBe(2);
    expect(faitsDesFlammes(log)).toEqual([-1]);
  });
});

describe('Récupération d’État sans surface (cadence Rapide) : le jet a le journal pour surface (LDB 16 l.84)', () => {
  it('le héros se roule au sol en cadence Rapide : exactement une entrée `jet`, puis le fait de son retrait', () => {
    banc = ouvrirLeBanc({ cadence: 'rapide' });
    const h = hero({ id: 'h', conditions: [{ id: 'en-flammes', value: 1 }] });
    setBattle([h], 'h');
    seedBattleRng(1);
    banc.getState().seRemettreDeLEtat('en-flammes');
    banc.reprendreTout();
    const log = banc.getState().battle!.log;
    const jets = log.filter((x) => x.entree.sorte === 'jet');
    expect(jets.map((x) => x.entree)).toMatchObject([{ sorte: 'jet', camp: { nom: 'Héros', sujet: { teste: { skill: { id: 'athletisme' } } } } }]);
    const reussi = jets[0].entree.sorte === 'jet' && jets[0].entree.reussi;
    expect(faitsDesFlammes(log)).toEqual(reussi ? [-1] : []);
  });
});

describe('Coop Rapide : la fenêtre de l’invité reste montrée, son jet n’a pas de trace au journal', () => {
  it('récupération de l’invité : aucune entrée `jet` ni `opposition` du flux', () => {
    const flux = 'recuperation';
    banc = ouvrirLeBanc({ cadence: 'rapide' });
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.conditions = [{ id: 'en-flammes', value: 2 }];
    banc.setState({ battle: { ...banc.getState().battle! }, net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [H.id]: 1 }, slots: [0, 1, 0, 0] } });
    seedBattleRng(1);
    const l0 = banc.getState().battle!.log.length;
    withActingSeat(1, () => banc.getState().seRemettreDeLEtat('en-flammes'));
    expect(banc.getState().pendingStateRecovery, 'la fenêtre de l’invité est ouverte').toBeTruthy();
    withActingSeat(1, () => { banc.getState().jetLancer(flux); banc.getState().jetValider(flux); });
    expect(banc.getState().battle!.acted, 'la clôture a joué').toBe(true);
    const duFlux = banc.getState().battle!.log.slice(l0).filter((x) => x.kind === 'etat');
    expect(duFlux.filter((x) => x.entree.sorte === 'jet' || x.entree.sorte === 'opposition')).toEqual([]);
  });

  it('recharge de l’invité : la cascade la roule sans fenêtre (`surfaceOf`, cadence globale #1264), son jet a une seule trace', () => {
    banc = ouvrirLeBanc({ cadence: 'rapide' });
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.weapons = [{ uid: 'w-arb', label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [{ id: 'recharge', value: 1 }], subType: 'Arbalète', reload: 1, loaded: false }];
    banc.setState({ battle: { ...banc.getState().battle! }, net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [H.id]: 1 }, slots: [0, 1, 0, 0] } });
    seedBattleRng(1);
    const l0 = banc.getState().battle!.log.length;
    withActingSeat(1, () => banc.getState().rechargerLArme());
    expect(etapeDuGenre(banc.getState, 'recharge'), 'aucune fenêtre ne reste ouverte').toBeUndefined();
    expect(banc.getState().battle!.acted, 'la clôture a joué').toBe(true);
    const duJet = banc.getState().battle!.log.slice(l0).filter((x) => x.actorId === H.id).map((x) => x.entree.sorte);
    expect(duJet).toEqual(['jet', 'recharge']);
  });

  it('Frénésie de l’invité : la cascade la roule sans fenêtre, son jet a une seule trace', () => {
    banc = ouvrirLeBanc({ cadence: 'rapide' });
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.traits = [{ id: 'frenesie' }];
    banc.setState({ battle: { ...banc.getState().battle! }, net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [H.id]: 1 }, slots: [0, 1, 0, 0] } });
    deDeCombat(100);
    const l0 = banc.getState().battle!.log.length;
    withActingSeat(1, () => banc.getState().entrerEnFrenesie());
    expect(etapeDuGenre(banc.getState, 'frenesie'), 'aucune fenêtre ne reste ouverte').toBeUndefined();
    expect(banc.getState().battle!.acted, 'la clôture a joué').toBe(true);
    const duJet = banc.getState().battle!.log.slice(l0).filter((x) => x.actorId === H.id).map((x) => x.entree.sorte);
    expect(duJet).toEqual(['jet']);
  });
});
