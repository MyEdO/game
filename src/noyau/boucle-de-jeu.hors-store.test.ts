/** Une scène jouée au banc du noyau : lancement, combat, Coup Critique, Maladresse, engagement et déplacement. */
import { elanDe, poserLElan } from '../engine/elan';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { BattleState } from './etatDeBataille';
import { avanceEtapeCascade, draineCascade, jouerLaMaladresse, TESTE_DE_TEST } from './cascade.testkit';
import { flowFromEffects, testFlow } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { CAP_GROUPE, capDuGroupe } from './monde/combatants';
import { esquiver, etapeTenue, prendreLaVoie, voiesOffertes } from './rompreLeContact.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { advanceTurn } from './combat/passageDuTour';
import { applyOups } from './combat/oups';
import { computeMoveReach } from './combat/deplacement';
import { seedBattleRng } from './battleRng';
import type { AttackResult } from '../engine/modeDeCombat';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { MAIN_RENDUE } from './effets/marche';
import { runFlow } from './effets/effets';
import { faitsDe } from '../engine/faits';
import { combattantDeTest, blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { cascadeDuTest, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { defensePosee } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee } from './attaque.testkit';
import { banc, poserLeBancDeJeu } from './boucleDeJeu.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

poserLeBancDeJeu();

/** Résout la cascade de fin de combat (Tests de maladie et `influences-corruptrices`, influençables, ouverte AVANT
 *  l'écran de victoire quand un héros survivant est conscient et a affronté des créatures corrompues /
 *  porte un marqueur de maladie). Lance chaque étape puis valide, jusqu'à `finishCombatEnd` → victoire. */
function drainCombatEndCascade() {
  for (let guard = 0; guard < 30 && banc.getState().pendingCascade?.combatEndBoundary; guard++) avanceEtapeCascade(banc.getState);
}

describe('Scène, Coup Critique et Test au banc', () => {
  it('charge une scène et place le groupe au départ', () => {
    banc.getState().lancerLaScene(testScene());
    const st = banc.getState();
    expect(st.scene?.id).toBe('test-fixture');
    expect(st.partyPos).toEqual({ x: 6, y: 10 });
    expect(st.mode).toBe('exploration');
  });

  it('persiste Blessures + critiques + États persistants vers le groupe en fin de combat (victoire)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner(); // purge le timer d'IA armé par lancerLeCombat — on pilote l'ordre nous-mêmes

    const b = banc.getState().battle!;
    // Héros blessé + 1 État persistant + 1 transitoire + 1 critique ; tous les ennemis hors de combat.
    const combatants = b.combatants.map((c) =>
      c.camp === 'groupe'
        ? blessuresSurLeProfil({ ...c, wounds: { ...c.wounds, current: 4 }, criticalWounds: 1,
            conditions: [{ id: 'hemorragique', value: 2 }, { id: 'surpris', value: 1 }] })
        : { ...c, dead: true },
    );
    const heroId = combatants.find((c) => c.camp === 'groupe')!.id;
    const enemyIds = combatants.filter((c) => c.camp === 'ennemis').map((c) => c.id);
    // Ordre = ennemis puis héros ; on se place juste AVANT le héros pour que le prochain tour soit le sien
    // (évite un franchissement de Round, donc pas de tick Hémorragique pendant le test).
    const order = [...enemyIds, heroId];
    banc.setState({ battle: { ...b, combatants, order, turn: order.length - 2 } });

    advanceTurn(banc.getState, banc.setState); // → advanceTurn → prochain acteur = héros → checkBattleOver → cascade de fin de combat
    drainCombatEndCascade(); // mutants Corrompus → Test `influences-corruptrices` influençable AVANT victoire → on le résout

    const st = banc.getState();
    expect(st.battle?.over?.groupe).toBe('victoire');
    const h = st.party[0];
    expect(h.wounds.current).toBe(4);                                              // Blessures persistées
    expect(h.criticalWounds).toBe(1);                                             // critiques persistés
    expect(h.conditions.find((x) => x.id === 'hemorragique')?.value).toBe(2);    // persistant conservé
    expect(h.conditions.some((x) => x.id === 'surpris')).toBe(false);            // transitoire jeté
  });

  // ── Déviation Critique côté JOUEUR (LDB 63 l.30-32) : suspend re-entrant + choix Dévier/Subir ──
  // Un héros encaisse un Coup Critique à une localisation armurée → applyAttackResult SUSPEND
  // (étape de séquence 'deviation', AUCUN effet de bord) ; la décision rejoue l'application UNE seule fois.
  function mkDeviationSetup() {
    seedBattleRng(424242); // table des Critiques déterministe (branche « Subir »)
    const chars = { 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
    const enemy = combattantDeTest({
      id: 'e1', label: 'Brute', camp: 'ennemis', characteristics: chars, wounds: blessuresDeBase(20),
      advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], engagedWith: [], pos: { x: 1, y: 0 },
      size: 'moyenne', weapons: [{ label: 'Gourdin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] }],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
    });
    const hero = combattantDeTest({
      id: 'h1', label: 'Hardi', camp: 'groupe', characteristics: chars, wounds: blessuresDeBase(15),
      advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], engagedWith: [], pos: { x: 0, y: 0 },
      size: 'moyenne', weapons: [], items: [], criticalWounds: 0, fate: 0,
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 },
    });
    const battle: BattleState = {
      combatants: [enemy, hero], order: [enemy.id, hero.id], baseOrder: [enemy.id, hero.id],
      turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    };
    banc.setState({ battle, mode: 'battle' });
    const weapon: Weapon = { label: 'Gourdin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] };
    const res: AttackResult = naitreLaTouche({
      attackerRoll: 12, netSL: 4, location: 'corps', damage: 8, woundsLost: 3,
      // LDB 18 l.53-55 : un Coup Critique RE-TIRE la localisation (#80) ; on la PINNE à corps (le seul
      // emplacement blindé du héros) pour un test déterministe — la Déviation (LDB 63 l.30-32) sacrifie 1 PA
      // « à la localisation » du Critique, donc à corps. Sans pin, le re-tirage tomberait sur un emplacement nu.
      critical: true, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
    }, 'corps');
    const suspended = applyAttackResult(banc.getState, banc.setState, enemy, hero, weapon, res, { suite: { passe: PASSE } });
    return { enemy, hero, weapon, res, suspended };
  }

  /** L'étape UNIQUE de la Blessure critique (#1426) — le dé de sévérité s'y lance, PUIS les voies s'y
   *  tranchent. Rend l'étape relue (le pli post-dé y a posé le Critique et sa révélation). */
  function joueLaSeverite() {
    const st = banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'deviation');
    expect(st, 'une seule étape porte le tirage ET la décision').toHaveLength(1);
    banc.getState().jetLancer('cascadeTirage', st[0].id);
    return banc.getState().pendingCascade!.participants.find((s) => s.kind === 'deviation')!;
  }

  it('Blessure critique (héros) : applyAttackResult SUSPEND sur UNE étape — tirage puis décision, sans effet de bord', () => {
    const { suspended } = mkDeviationSetup();
    expect(suspended).toBe(MAIN_RENDUE);
    const avant = banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'deviation');
    expect(avant).toHaveLength(1);
    expect(avant[0].table, 'la sévérité se tire DANS cette fenêtre').toBeTruthy();
    expect(avant[0].table!.result, 'le dé n’est pas encore tombé').toBeUndefined();
    const dev = joueLaSeverite();
    expect(dev.deviation?.targetId).toBe('h1');
    expect(dev.reveal?.kind).toBe('critique'); // panneau riche porté par l'étape, sous la ligne de dé
    // Avant le choix : ni Blessure, ni Critique, ni PA consommée (early-return propre).
    const h = banc.getState().battle!.combatants.find((c) => c.id === 'h1')!;
    expect(h.wounds.current).toBe(15);
    expect(h.criticalWounds ?? 0).toBe(0);
    expect(h.armour.corps).toBe(3);
  });

  it('Blessure critique (héros) : « Dévier » sacrifie 1 PA et IGNORE le Critique', () => {
    mkDeviationSetup();
    const dev = joueLaSeverite();
    banc.getState().jetRegler('cascade', 'choix', 'devier', dev.id);
    banc.getState().jetValider('cascade'); // valide le choix → applier 'deviation' → resolveDeviation
    const h = banc.getState().battle!.combatants.find((c) => c.id === 'h1')!;
    expect(h.armour.corps).toBe(2);          // 1 PA sacrifiée (LDB 63 l.30-32)
    expect(h.criticalWounds ?? 0).toBe(0);   // Coup Critique ignoré
  });

  it('Blessure critique (héros) : « Subir » encaisse le Critique (criticalWounds +1, PA intacte)', () => {
    mkDeviationSetup();
    const dev = joueLaSeverite();
    banc.getState().jetRegler('cascade', 'choix', 'subir', dev.id);
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === 'h1')!;
    expect(h.criticalWounds ?? 0).toBe(1);   // Coup Critique appliqué (table 18-Traumatisme)
    expect(h.armour.corps).toBe(3);          // PA intacte (rien dévié)
  });

  // ── Phase A — le JET d'attaque est l'ÉTAPE 0 de la séquence ──
  // L'attaque ouvre un pendingCascade purpose 'combat' dont l'étape 0 (`jetDAttaque`) porte le coup ;
  // ses conséquences s'empilent DANS la même séquence (une fenêtre).
  function mkAttackSeq(res: AttackResult) {
    seedBattleRng(20260615);
    const chars = { 'capacite-de-combat': 45, 'capacite-de-tir': 30, force: 40, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
    const hero = combattantDeTest({
      id: 'h1', label: 'Hardi', camp: 'groupe', characteristics: chars, wounds: blessuresDeBase(15),
      advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], engagedWith: [], pos: { x: 0, y: 0 },
      size: 'moyenne', weapons: [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] }], items: [], fate: 0,
    });
    const enemy = combattantDeTest({
      id: 'e1', label: 'Brute', camp: 'ennemis', important: true, characteristics: chars, wounds: blessuresDeBase(40),
      advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], engagedWith: [], pos: { x: 1, y: 0 },
      size: 'moyenne', weapons: [{ label: 'Gourdin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] }],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [], criticalWounds: 0,
    });
    const battle: BattleState = {
      combatants: [hero, enemy], order: [hero.id, enemy.id], baseOrder: [hero.id, enemy.id],
      turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    };
    banc.setState({
      battle, mode: 'battle',
      ...attaquePosee({ passe: PASSE, attackerId: 'h1', targetId: 'e1', location: null, result: res, defenseEnv: { parade: [], esquive: [] } }),
    });
  }

  it('Attaque (jet = étape 0) : une touche simple clôt la séquence (jet seul → resume)', () => {
    mkAttackSeq(naitreLaTouche({ attackerRoll: 23, netSL: 2, location: 'corps', damage: 5, woundsLost: 3, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee'));
    banc.getState().jetValider('cascade');
    expect(attaqueEnCours(banc.getState())).toBeNull();
    expect(banc.getState().pendingCascade).toBeNull(); // aucune conséquence empilée → séquence finalisée
  });

  it('Attaque (jet = étape 0) : un Coup Critique s’empile DANS la même séquence (pas de 2ᵉ fenêtre)', () => {
    mkAttackSeq(naitreLaTouche({ attackerRoll: 24, netSL: 4, location: 'corps', damage: 9, woundsLost: 4, critical: true, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'corps'));
    banc.getState().jetValider('cascade');
    const seq = banc.getState().pendingCascade;
    expect(seq?.purpose).toBe('combat');
    expect(seq?.participants[0]?.kind).toBe('jetDAttaque');                          // le jet reste l'étape 0
    expect(seq?.participants.some((s) => s.kind === 'critique')).toBe(true);   // conséquence INLINE, même séquence
    expect(attaqueEnCours(banc.getState())).toBeNull();
  });

  // ── Outil d'un Test hors combat : Pratique, Bâclé, Peu Fiable (LDB 60 l.22, l.50, l.58) ──
  it('Effect.test : outil résolu par trappingId (id catalogue) vers l’`itemUid` de l’étape', () => {
    const chars = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 55, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
    const hero = combattantDeTest(blessuresSurLeProfil({
      id: 'h1', label: 'Lest', camp: 'groupe', characteristics: chars, wounds: blessuresDeBase(10),
      advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
      // tool = 'marteau' (id catalogue) ; l'item porte trappingId: 'marteau' → match par id
      items: [{ uid: 't1', label: 'Marteau', trappingId: 'marteau', kind: 'trapping', qualities: [{ id: 'pratique' }], enc: 0, equipped: false }],
    }) as never);
    banc.setState({ party: [hero] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', tool: 'marteau', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    const pt = testOuvert(banc.getState())!;
    expect(pt.itemUid).toBe('t1');
  });

  it('Effect.test : outil résolu par trappingId (2e objet catalogue, id ≠ label)', () => {
    const chars = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 55, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
    const hero = combattantDeTest(blessuresSurLeProfil({
      id: 'h1', label: 'Lest', camp: 'groupe', characteristics: chars, wounds: blessuresDeBase(10),
      advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
      // tool = 'outils-de-crochetage' (id catalogue) ; l'item porte trappingId → match par id, ≠ label 'Rossignols'
      items: [{ uid: 't2', label: 'Rossignols', trappingId: 'outils-de-crochetage', kind: 'trapping', qualities: [], enc: 0, equipped: false }],
    }) as never);
    banc.setState({ party: [hero] });
    runFlow(banc.getState, banc.setState, testFlow({ characteristic: 'dexterite', tool: 'outils-de-crochetage', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(testOuvert(banc.getState())!.itemUid).toBe('t2');
  });

  // LDB 60 l.50
  it('jetValider@cascade : l’outil Bâclé d’un Test raté sur un double se brise, et le journal le dit par son seul fait', () => {
    const outil = { uid: 't2', label: 'Rossignols', trappingId: 'outils-de-crochetage', kind: 'trapping', qualities: [{ id: 'bacle' }], enc: 0, equipped: false } as unknown as ItemInstance;
    const hero = combattantDeTest({ id: 'h1', label: 'Lest', camp: 'groupe', items: [outil] });
    banc.setState({
      party: [hero], flags: {}, journal: [],
      pendingCascade: cascadeDuTest({
        sujet: TESTE_DE_TEST, actorId: 'h1', label: 'Test', skillValue: 50, difficulty: 'intermediaire', itemUid: 't2',
        requireSL: 0, target: 50, roll: 66, success: verdictFixe(false), sl: drFixe(-1), onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW,
      }),
    });
    banc.getState().jetValider('cascade');
    expect(banc.getState().party[0].items![0].destroyed).toBe(true);
    expect(banc.getState().journal.map((e) => e.sorte)).toEqual(['fait']);
    expect(faitsDe(banc.getState().journal)).toEqual([{ genre: 'objet', cible: 'h1', camp: 'groupe', objet: { id: 'outils-de-crochetage', nom: 'Rossignols' }, valeur: -1, issue: 'brisee' }]);
  });

  it('jetValider@cascade : un Test raté suit sa branche d’échec', () => {
    const hero = combattantDeTest({
      id: 'h1', label: 'Lest', camp: 'groupe',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 50, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
      wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
    });
    banc.setState({
      party: [hero], flags: {}, journal: [],
      pendingCascade: cascadeDuTest({
        sujet: TESTE_DE_TEST, actorId: 'h1', label: 'Test', skillValue: 50, difficulty: 'intermediaire',
        requireSL: 1, target: 50, roll: 48, success: verdictFixe(false), sl: drFixe(0),
        onSuccess: flowFromEffects([{ type: 'setFlag', flag: 'reussi', value: true }]),
        onFailure: flowFromEffects([{ type: 'setFlag', flag: 'rate', value: true }]),
      }),
    });
    banc.getState().jetValider('cascade');
    expect(banc.getState().flags['rate']).toBe(true);
  });
});

describe('Maladresse, Déviation et États au banc', () => {
  it('ré-importe les États persistants du groupe au lancement du combat (carry-in)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    // Le membre du groupe porte un État persistant (Hémorragique) et un transitoire (À Terre).
    banc.setState({ party: [{ ...hero, conditions: [{ id: 'hemorragique', value: 1 }, { id: 'a-terre', value: 1 }] }] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const h = banc.getState().battle!.combatants.find((c) => c.camp === 'groupe')!;
    expect(h.conditions.find((x) => x.id === 'hemorragique')?.value).toBe(1); // persistant ré-importé
    expect(h.conditions.some((x) => x.id === 'a-terre')).toBe(false);          // transitoire ignoré
  });

  it("n'instancie pas un héros mort/éjecté au combat suivant", () => {
    const a = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    const b = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'B', seed: 2 });
    banc.setState({ party: [a, { ...b, dead: true }] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const heroes = banc.getState().battle!.combatants.filter((c) => c.camp === 'groupe');
    expect(heroes.length).toBe(1);
    expect(heroes[0].label).toBe('A');
  });

  it('Maladresse — le dé de sa table applique l’auto-blessure (Oups! 01-20)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const h = b.combatants.find((c) => c.camp === 'groupe')!;
    poserLesBlessures(h, { ...h.wounds, current: 10 });
    applyOups(banc.getState, banc.setState, h, h.weapons[0], { tableau: 'oups', jetDuTest: 33 });
    jouerLaMaladresse(banc.getState, 11);
    const after = banc.getState().battle!.combatants.find((c) => c.id === h.id)!;
    expect(after.wounds.current).toBe(9); // -1, ignore BE+PA
    expect(banc.getState().pendingCascade).toBeNull(); // l'étape Maladresse unique se ferme (donnée portée par l'étape)
  });

  it('Maladresse — trauma (Oups! 81-90) pose une Déchirure de jambe + 1 Blessure critique', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const h = b.combatants.find((c) => c.camp === 'groupe')!;
    applyOups(banc.getState, banc.setState, h, h.weapons[0], { tableau: 'oups', jetDuTest: 33 });
    jouerLaMaladresse(banc.getState, 85);
    draineCascade(banc.getState);
    const after = banc.getState().battle!.combatants.find((c) => c.id === h.id)!;
    expect(after.criticalWounds).toBe(1);
    expect(after.traumas?.[0]?.ops?.some((o) => o.op === 'moveScale')).toBe(true); // jambe → Mouvement ÷2
  });

  it('Maladresse — perte d’Action (Oups! 71-80) consommée au tour suivant', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const h = b.combatants.find((c) => c.camp === 'groupe')!;
    h.loseNextAction = { kind: 'regle', id: 'maladresse-tableau-des-oups', cause: 'perdue' };
    const enemyIds = b.combatants.filter((c) => c.camp === 'ennemis').map((c) => c.id);
    const order = [...enemyIds, h.id]; // héros en dernier
    banc.setState({ battle: { ...b, order, turn: order.length - 2 } }); // tour juste avant le héros
    advanceTurn(banc.getState, banc.setState); // → advanceTurn → héros : Action perdue consommée
    const st = banc.getState();
    const after = st.battle!.combatants.find((c) => c.id === h.id)!;
    expect(after.loseNextAction).toBeFalsy();
    expect(st.battle!.acted).toBe(true); // l'Action est consommée d'office
  });

  it('Maladresse — fumble du DÉFENSEUR héros (défense ratée + double) → son dé dans la cascade', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const h = b.combatants.find((c) => c.camp === 'groupe')!;
    const e = b.combatants.find((c) => c.camp === 'ennemis')!;
    // Attaque manquée, défense ratée sur un double (33 contre 30).
    banc.setState(defensePosee({
      attackerId: e.id, defenderId: h.id, weapon: e.weapons[0], location: null,
      atk: { roll: 50, target: 40, base: 40, success: verdictFixe(false), sl: drFixe(-1), isDouble: false },
      mode: 'parade', suite: { mode: 'machine', coup: { passe: PASSE } },
    }, { roll: 33, target: 30, success: verdictFixe(false), sl: drFixe(0) }));
    banc.getState().jetValider('cascade');
    const st = banc.getState();
    // La Maladresse est l'étape COURANTE de la cascade combat ; sa charge vit SUR l'étape.
    const cur = st.pendingCascade?.participants[st.pendingCascade!.cursor];
    expect(cur?.kind).toBe('jetDeMaladresse');
    expect(cur?.actorId).toBe(h.id);
    expect(cur?.casse?.reprise).toMatchObject({ mode: 'oups', actorId: h.id, maladresse: { tableau: 'oups' } });
    // Identité de l'étape poussée = compteur `seq` de la séquence (#1508) : une fixture sans `seq` donne `…-undefined`.
    expect(cur?.id).toBe(`casse-${h.id}-tirage-1`);
    expect(st.pendingCascade!.seq).toBe(2);
  });

  it('Déviation Critique — défenseur héros crité : le curseur AVANCE sur l’étape deviation (anti soft-lock Auto-combat)', () => {
    reglerLaPartie('combat-deviation-critique', true);
    seedBattleRng(424242);
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const h = b.combatants.find((c) => c.camp === 'groupe')!;
    const e = b.combatants.find((c) => c.camp === 'ennemis')!;
    // Localisation du Critique figée sur la zone armée (LDB 18 l.55, #80) : la Déviation y est offerte.
    banc.setState(defensePosee({
      attackerId: e.id, defenderId: h.id, weapon: e.weapons[0], location: 'corps', critLocation: 'corps',
      atk: { roll: 11, target: 40, base: 40, success: verdictFixe(true), sl: drFixe(4), isDouble: true },
      mode: 'parade', suite: { mode: 'machine', coup: { passe: PASSE } },
    }, { roll: 60, target: 40, success: verdictFixe(false), sl: drFixe(-2) }));
    banc.getState().jetValider('cascade');
    const st = banc.getState();
    const cur = st.pendingCascade?.participants[st.pendingCascade!.cursor];
    expect(cur?.kind).toBe('deviation'); // le curseur a QUITTÉ l'étape défense orpheline
    expect(defenseEnCours(st)).toBeNull();
  });

  it('Maladresse — « agir en dernier » (21-40) ne dure qu’UN Round (ordre canonique restauré)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    b.combatants.forEach((c) => { c.fortune = 0; }); // neutralise la pré-emption Chance
    const h = b.combatants.find((c) => c.camp === 'groupe')!;
    h.actLastNextRound = true;
    const base = [...(b.baseOrder ?? b.order)];
    banc.setState({ battle: { ...b, turn: b.order.length - 1 } }); // au dernier tour → prochain endTurn franchit le Round
    advanceTurn(banc.getState, banc.setState);
    let st = banc.getState();
    expect(st.battle!.order[st.battle!.order.length - 1]).toBe(h.id); // héros repoussé en dernier ce Round
    expect(st.battle!.combatants.find((c) => c.id === h.id)!.actLastNextRound).toBeFalsy(); // flag purgé
    // Franchir un 2e Round : « Commencer le round 2 » d'abord (pendant la pause PERSONNE n'est
    // actif et advanceTurn est inerte), puis fin du dernier tour → ordre canonique restauré.
    banc.getState().fenetreValider('debutDuRound');
    const b2 = banc.getState().battle!;
    banc.setState({ battle: { ...b2, turn: b2.order.length - 1 } });
    advanceTurn(banc.getState, banc.setState);
    st = banc.getState();
    expect(st.battle!.order).toEqual(base);
  });

  it('Maladresse — l’usure d’arme (Oups! 21-40) écrit sur l’ItemInstance et persiste combat→combat', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    let b = banc.getState().battle!;
    const h = b.combatants.find((c) => c.camp === 'groupe')!;
    // L'arme tenue = l'ItemInstance source d'un Weapon actif (loadout).
    const witem = h.items!.find((i) => (i.kind === 'melee' || i.kind === 'distance') && h.weapons.some((w) => w.uid === i.uid))!;
    const weapon = h.weapons.find((w) => w.uid === witem.uid) ?? h.weapons[0];
    // (1) Maladresse 21-40 → 1 Dégât d'arme, écrit sur l'ItemInstance source.
    applyOups(banc.getState, banc.setState, h, weapon, { tableau: 'oups', jetDuTest: 33 });
    jouerLaMaladresse(banc.getState, 25);
    const hMid = banc.getState().battle!.combatants.find((c) => c.id === h.id)!;
    expect(hMid.items!.find((i) => i.label === witem.label)!.damageTaken).toBe(1);
    // (2) Fin de combat (victoire) → writeback vers le groupe.
    b = banc.getState().battle!;
    const combatants = b.combatants.map((c) => (c.camp === 'groupe' ? c : { ...c, dead: true }));
    const order = [...combatants.filter((c) => c.camp === 'ennemis').map((c) => c.id), h.id];
    banc.setState({ battle: { ...b, combatants, order, turn: order.length - 2 } });
    advanceTurn(banc.getState, banc.setState);
    drainCombatEndCascade(); // mutants Corrompus → cascade de fin de combat AVANT victoire
    expect(banc.getState().battle?.over?.groupe).toBe('victoire');
    expect(banc.getState().party[0].items!.find((i) => i.label === witem.label)!.damageTaken).toBe(1);
    // (3) Combat suivant : l'usure est ré-importée (carry-in + recomputeLoadout).
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const h2 = banc.getState().battle!.combatants.find((c) => c.camp === 'groupe')!;
    expect(h2.items!.find((i) => i.label === witem.label)!.damageTaken).toBe(1);
  });
});

describe('Désengagement et contact au banc (LDB 15 l.35-68)', () => {
  /** Un héros au contact de `n` Mutants, à son tour, l'Action `acted`. */
  function heroEngage(n = 1, { acted = false, seed = 3, hero = {} as Partial<Combatant> } = {}) {
    banc.setState({ party: [{ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 }), ...hero }] });
    banc.getState().ensemencerLeTirage(seed);
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const { combatants } = banc.getState().battle!;
    const H = combatants.find((c) => c.camp === 'groupe')!;
    const foes = combatants.filter((c) => c.camp === 'ennemis').slice(0, n);
    H.engagedWith = foes.map((e) => e.id);
    for (const e of foes) e.engagedWith = [H.id];
    donnerUnTourNeuf(banc, H.id, { movedPreAction: false, acted });
    const lu = (c: Combatant) => banc.getState().battle!.combatants.find((x) => x.id === c.id)!;
    return { H, E: foes[0], foes, lu, b: () => banc.getState().battle! };
  }

  it('Désengagement A : Avantage supérieur → partir en le sacrifiant, sans consommer l’Action (LDB 15 l.47)', () => {
    const { H, E, lu, b } = heroEngage();
    poserLElan(H, 3);
    poserLElan(E, 0);
    banc.getState().rompreLEngagement();
    expect(voiesOffertes(banc.getState())?.sacrifier).toBeNull();
    prendreLaVoie(banc.getState, 'sacrifier');
    expect(lu(H)).toMatchObject({ advantage: 0, engagedWith: [] });
    expect(b()).toMatchObject({ acted: false, action: null });
    expect(b().reachable.size).toBeGreaterThan(0);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(b().log[b().log.length - 1]).toMatchObject({
      kind: 'fuite', entite: { kind: 'action', id: 'desengagement' },
      entree: { sorte: 'fait', fait: { genre: 'avantage', cible: H.id, valeur: -3, total: 0 }, source: { entite: { kind: 'action', id: 'desengagement' } } },
    });
  });

  it('Désengagement A, Impitoyable qui garde tout son Avantage : le geste seul au journal (LDB 10 l.589)', () => {
    const { H, E, lu, b } = heroEngage(1, { hero: { talents: [{ talentId: 'impitoyable', times: 1 }] } });
    poserLElan(H, 1);
    poserLElan(E, 0);
    banc.getState().rompreLEngagement();
    prendreLaVoie(banc.getState, 'sacrifier');
    expect(lu(H).advantage).toBe(1);
    expect(b().log[b().log.length - 1]).toEqual({ kind: 'fuite', actorId: H.id, targetId: undefined, entite: { kind: 'action', id: 'desengagement' }, entree: { sorte: 'geste', acteur: { id: H.id, nom: H.label }, geste: { verbe: 'joue', entite: { kind: 'action', id: 'desengagement' } } } });
  });

  it('Désengagement B : gagné, +1 Avantage et le Mouvement rouvert ; perdu, +1 à l’adversaire ; égalité, statu quo ; toujours l’Action (LDB 15 l.49 ; LDB 12 l.160)', () => {
    const issues = (['gagne', 'perdu', 'egalite'] as const).map((issue) => {
      const { H, E, lu, b } = heroEngage();
      poserLElan(H, 0);
      poserLElan(E, 0);
      banc.getState().rompreLEngagement();
      esquiver(banc.getState, banc.setState, issue);
      return [lu(H).advantage, lu(E).advantage, lu(H).engagedWith!.length, b().reachable.size > 0, b().acted];
    });
    expect(issues).toEqual([[1, 0, 0, true, true], [0, 1, 1, false, true], [0, 0, 1, false, true]]);
  });

  it('Désengagement B : la Chance relance l’Esquive, le jet de l’adversaire reste figé', () => {
    const { H, lu } = heroEngage(1, { seed: 4 });
    H.fortune = 2;
    H.characteristics.agilite = 5;
    banc.getState().rompreLEngagement();
    prendreLaVoie(banc.getState, 'esquive');
    const etape = () => etapeTenue(banc.getState(), 'esquiveDuDesengagement')!;
    banc.getState().jetLancer('cascade', etape().id);
    const fige = etape().meta!.opposed!.aT;
    banc.getState().jetRelancer('cascade', etape().id);
    expect(lu(H).fortune).toBe(1);
    expect(etape().meta!.opposed!.aT).toEqual(fige);
  });

  it('Engagé : le clic-sol entre dans le Désengagement (LDB 15 l.43)', () => {
    const { H, E } = heroEngage();
    poserLElan(H, 0);
    poserLElan(E, 1);
    banc.getState().cliquerLaCase({ x: H.pos!.x - 1, y: H.pos!.y }, undefined, { confirm: true });
    expect(voiesOffertes(banc.getState())).toEqual({ esquive: null, fuir: null });
  });

  it('Désengagement B gagné en multi-engagement : libère TOUS les adversaires', () => {
    const { H, foes, lu } = heroEngage(2);
    banc.getState().rompreLEngagement();
    esquiver(banc.getState, banc.setState, 'gagne');
    expect([lu(H), ...foes.map(lu)].map((c) => c.engagedWith)).toEqual([[], [], []]);
  });

  it('Action consommée : le re-clic au sol n’offre plus l’Esquive, la Fuite seule reste (LDB 15 l.49, l.61)', () => {
    const { H, lu } = heroEngage(1, { acted: true });
    const avant = { ...H.pos! };
    banc.getState().cliquerLaCase({ x: avant.x - 1, y: avant.y }, undefined, { confirm: true });
    expect(voiesOffertes(banc.getState())).toEqual({ esquive: { motif: 'actionSpent' }, fuir: null });
    expect(lu(H).pos).toEqual(avant);
  });

  it('Désengagement — Fuir : +1 Avantage à l’adversaire, son coup, puis le Test du fuyard, qui part et peut courir (LDB 15 l.59-68)', () => {
    const { H, E, lu, b } = heroEngage(1, { seed: 5 });
    E.characteristics['capacite-de-combat'] = 90;
    poserLesBlessures(H, blessuresDeBase(40, 40, H));
    const avant = elanDe(E);
    banc.getState().rompreLEngagement();
    prendreLaVoie(banc.getState, 'fuir');
    expect(elanDe(lu(E)), 'l’annonce, puis la touche (l.63, l.66)').toBe(avant + 2);
    expect(etapeTenue(banc.getState(), 'toucheEnFuyant')).toMatchObject({ actorId: H.id, result: null });
    expect(lu(H).engagedWith).toEqual([E.id]);
    draineCascade(banc.getState);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(lu(H).engagedWith).toEqual([]);
    expect(b().action).toBeNull();
    expect(b().reachable.size).toBeGreaterThan(0);
  });

  it('attaque en DIAGONALE : un ennemi diagonalement adjacent est à portée de mêlée (distance Chebyshev)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    hero.characteristics['capacite-de-combat'] = 70;
    banc.setState({ party: [hero] });
    banc.getState().ensemencerLeTirage(2);
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    let st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const E = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    H.pos = { x: E.pos!.x - 1, y: E.pos!.y - 1 }; // DIAGONALE : Chebyshev 1, mais manhattan 2
    const turn = st.battle!.order.indexOf(H.id);
    banc.setState({ battle: { ...st.battle!, turn, action: null, movementUsed: 99, movedPreAction: false, acted: false } });
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true }); // doit ouvrir la modale (Chebyshev, pas Manhattan)
    st = banc.getState();
    expect(attaqueEnCours(st)).not.toBeNull(); // attaque en diagonale autorisée
    expect(attaqueEnCours(st)!.targetId).toBe(E.id);
  });
});

describe('annulerLeDeplacement — annuler un déplacement décomposé tant qu’aucune Action (R6/LOT 6)', () => {
  function moveSetup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const turn = st.battle!.order.indexOf(H.id);
    banc.setState({ battle: { ...st.battle!, turn, action: null, movementUsed: 0, movedPreAction: false, acted: false } });
    return H;
  }

  function firstMoveTarget(fromX: number, fromY: number) {
    const reach = [...computeMoveReach(banc.getState).keys()].map((k) => {
      const [x, y] = k.split(',').map(Number);
      return { x, y };
    });
    return reach.find((p) => p.x !== fromX || p.y !== fromY)!;
  }

  it('restaure la position et remet le Mouvement à zéro après un segment', () => {
    const H = moveSetup();
    const from = { ...H.pos! };
    const target = firstMoveTarget(from.x, from.y);
    banc.getState().cliquerLaCase(target, undefined, { confirm: true });
    let st = banc.getState();
    expect(st.battle!.movementUsed).toBeGreaterThan(0);
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual(target);
    banc.getState().annulerLeDeplacement();
    st = banc.getState();
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual(from);
    expect(st.battle!.movementUsed).toBe(0);
    expect(st.battle!.moveSnapshot ?? null).toBeNull();
  });

  it('ne fait RIEN une fois l’Action prise (l’annulation est une aide PRÉ-Action)', () => {
    const H = moveSetup();
    const from = { ...H.pos! };
    const target = firstMoveTarget(from.x, from.y);
    banc.getState().cliquerLaCase(target, undefined, { confirm: true });
    banc.setState({ battle: { ...banc.getState().battle!, acted: true } }); // une Action a été prise
    banc.getState().annulerLeDeplacement();
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual(target);
  });
});

describe("Orientation du GROUPE à l'entrée de scène (spawnFacing / heroStart authoré)", () => {
  const lead = combattantDeTest({ id: 'lead', label: 'L', xp: 0 });

  it('lancerLaScene : heroStart au bord sud SANS facing → le groupe regarde le contenu (N, pas le vide POV)', () => {
    const sc = emptyScene('scene-test', 21, 20);
    sc.id = 'sud';
    sc.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 10, y: 19 } });
    banc.getState().fixerLeGroupe([lead]);
    banc.getState().lancerLaScene(sc);
    expect(banc.getState().facing).toEqual({ [CAP_GROUPE]: 'N' });
  });

  it('lancerLaScene : heroStart AVEC facing authoré → respecté tel quel', () => {
    const sc = emptyScene('scene-test', 21, 20);
    sc.id = 'authore';
    sc.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 10, y: 19 }, facing: 'O' });
    banc.getState().fixerLeGroupe([lead]);
    banc.getState().lancerLaScene(sc);
    expect(capDuGroupe(banc.getState())).toBe('O');
  });

  it("quitterLaScene : par point d'entrée nommé → cap recalculé vers le contenu de la NOUVELLE carte (l'authoré du heroStart ne s'applique pas : on ne spawne pas dessus)", () => {
    const a = emptyScene('scene-test', 5, 5);
    a.id = 'a';
    const b = emptyScene('scene-test', 7, 7);
    b.id = 'b';
    b.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 3, y: 3 }, facing: 'O' });
    b.entryPoints = { porte: { x: 3, y: 6 } }; // bord sud de b
    banc.getState().fixerLeGroupe([lead]);
    banc.getState().chargerLeProjet({ scenes: [a, b], entryId: 'a', projet: null });
    banc.getState().quitterLaScene('b', 'porte');
    expect(banc.getState().partyPos).toEqual({ x: 3, y: 6 });
    expect(capDuGroupe(banc.getState())).toBe('N'); // vers le centroïde (3,3), PAS 'O'
  });

  it('quitterLaScene : sans entrée nommée → spawn au heroStart, facing authoré respecté', () => {
    const a = emptyScene('scene-test', 5, 5);
    a.id = 'a2';
    const b = emptyScene('scene-test', 7, 7);
    b.id = 'b2';
    b.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 3, y: 6 }, facing: 'NE' });
    banc.getState().fixerLeGroupe([lead]);
    banc.getState().chargerLeProjet({ scenes: [a, b], entryId: 'a2', projet: null });
    banc.getState().quitterLaScene('b2');
    expect(capDuGroupe(banc.getState())).toBe('NE');
  });
});
