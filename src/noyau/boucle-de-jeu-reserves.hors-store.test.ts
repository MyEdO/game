/** Chance, Détermination, Destin et Résilience au banc du noyau. LDB 17 l.25-68 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import type { BattleState } from './etatDeBataille';
import { draineCascade, TESTE_DE_TEST } from './cascade.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { createHero } from '../engine/character';
import type { Combatant } from '../engine/types';
import { isOutOfAction } from '../engine/poseDesEtats';
import { projeterLesEtats } from '../engine/conditions';
import { applyAttackResult } from './combat/toucheDuCoup';
import { advanceTurn } from './combat/passageDuTour';
import { seedBattleRng } from './battleRng';
import { applyOps } from '../engine/ops';
import type { TestDesigne } from '../engine/skills';
import { faitsDe } from '../engine/faits';
import { parseQualityInstance } from '../data/refFormatLivre';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { cascadeDuTest, idDuTest, testOuvert } from './testDeScene.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { banc, rangedOf, poserLeBancDeJeu } from './boucleDeJeu.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { resolveMeleePassive } from '../engine/attaqueSansOpposition';
import { emptyScene } from './monde/sceneNeuve';

poserLeBancDeJeu();

describe('Chance : relance 1×/Test et seulement sur jet propre raté (LDB 12 l.40 ; jet propre raté : LDB 12 l.13)', () => {
  it('jetRelancer@test : refusée si le d100 propre est réussi (roll ≤ cible)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    hero.fortune = 2;
    banc.setState({
      party: [hero],
      pendingCascade: cascadeDuTest({ sujet: TESTE_DE_TEST, actorId: hero.id, label: 'Test', skillValue: 50, difficulty: 'intermediaire',
        requireSL: 0, target: 50, roll: 20, success: verdictFixe(true), sl: drFixe(3), rerolled: false, onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW }),
    });
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    expect(banc.getState().party[0].fortune).toBe(2); // rien dépensé (jet réussi)
    expect(testOuvert(banc.getState())!.roll).toBe(20); // jet inchangé
  });

  it('jetRelancer@test : autorisée une seule fois sur un jet raté', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    hero.fortune = 2;
    banc.setState({
      party: [hero],
      pendingCascade: cascadeDuTest({ sujet: TESTE_DE_TEST, actorId: hero.id, label: 'Test', skillValue: 5, difficulty: 'intermediaire',
        requireSL: 0, target: 5, roll: 95, success: verdictFixe(false), sl: drFixe(-9), rerolled: false, onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW }),
    });
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState())); // 1re relance OK (jet raté)
    expect(banc.getState().party[0].fortune).toBe(1);
    expect(testOuvert(banc.getState())!.rerolled).toBe(true);
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState())); // 2e relance refusée (déjà relancé)
    expect(banc.getState().party[0].fortune).toBe(1); // pas de 2e dépense
  });

  it('jetAjouterUnDR@test : +1 DR fait passer un Test à requireSL, et est cumulable', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    hero.fortune = 3;
    banc.setState({
      party: [hero],
      pendingCascade: cascadeDuTest({ sujet: TESTE_DE_TEST, actorId: hero.id, label: 'Test', skillValue: 50, difficulty: 'intermediaire',
        requireSL: 2, target: 50, roll: 45, success: verdictFixe(true), sl: drFixe(0), rerolled: false, onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW }),
    });
    banc.getState().jetAjouterUnDR('cascade', idDuTest(banc.getState())); // DR 0 → 1 (< 2)
    expect(banc.getState().party[0].fortune).toBe(2);
    expect(testOuvert(banc.getState())!.success).toBe(false);
    banc.getState().jetAjouterUnDR('cascade', idDuTest(banc.getState())); // DR 1 → 2 (≥ requireSL 2) → succès
    expect(banc.getState().party[0].fortune).toBe(1);
    expect(testOuvert(banc.getState())!.sl).toBe(2);
    expect(testOuvert(banc.getState())!.success).toBe(true);
  });

  it('jetAjouterUnDR@test : la Chance (+1 DR) ne fabrique PAS de réussite depuis un d100 RATÉ (sans seuil de DR exigé)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    hero.fortune = 3;
    banc.setState({
      party: [hero],
      // d100 95 > cible 50 : l'issue tient au dé (LDB 12 l.90-94), `requireSL` 0 = aucun seuil de DR exigé.
      pendingCascade: cascadeDuTest({ sujet: TESTE_DE_TEST, actorId: hero.id, label: 'Test', skillValue: 50, difficulty: 'intermediaire',
        requireSL: 0, target: 50, roll: 95, success: verdictFixe(false), sl: drFixe(-5), rerolled: false, onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW }),
    });
    banc.getState().jetAjouterUnDR('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())!.sl).toBe(-4); // le DR monte
    expect(testOuvert(banc.getState())!.success).toBe(false); // l'échec du dé tient
  });
});

describe('Chance interdite aux Tests sociaux pendant la prochaine aventure (CRB 047 l.77)', () => {
  /** Un héros à 2 points de Chance, la Chance interdite aux Tests de Sociabilité par l'op de la rangée, devant son Test
   *  `sujet` raté à 95 contre 50. */
  function rate(sujet: TestDesigne): Combatant {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    hero.fortune = 2;
    applyOps(hero, [{ op: 'chanceInterdite', characteristic: 'sociabilite', pourLaProchaineAventure: 'pendant' }], { auteurId: null, idNeuf: idsDeTest, label: 'Rumeurs' });
    banc.setState({
      party: [hero],
      pendingCascade: cascadeDuTest({ sujet, actorId: hero.id, label: 'Test', skillValue: 50, difficulty: 'intermediaire',
        requireSL: 0, target: 50, roll: 95, success: verdictFixe(false), sl: drFixe(-5), rerolled: false, onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW }),
    });
    return hero;
  }

  it('Test de Compétence de Sociabilité : ni relance ni +1 DR, aucun point dépensé', () => {
    rate({ skill: { id: 'charme' } });
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    banc.getState().jetAjouterUnDR('cascade', idDuTest(banc.getState()));
    expect(banc.getState().party[0].fortune).toBe(2);
    expect(testOuvert(banc.getState())).toMatchObject({ roll: 95, sl: -5, rerolled: false });
  });

  it('Test d’une autre Caractéristique : la Chance reste ouverte', () => {
    rate(TESTE_DE_TEST);
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    expect(banc.getState().party[0].fortune).toBe(1);
    expect(testOuvert(banc.getState())!.rerolled).toBe(true);
  });
});

describe('Détermination (Resolve) — retirer un État (LDB 17 l.59-61)', () => {
  const mkBattle = (h: Combatant, over = {}): BattleState => ({
    combatants: [h], order: [h.id], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, ...over,
  });

  it('retire un État, ne consomme pas l’Action, décrémente la Détermination', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    h.resolve = 2;
    projeterLesEtats(h, [{ id: 'aveugle', value: 1 }]);
    banc.setState({ mode: 'battle', battle: mkBattle(h) });
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'aveugle');
    const b = banc.getState().battle!;
    expect(b.combatants[0].conditions.find((c) => c.id === 'aveugle')).toBeUndefined();
    expect(b.combatants[0].resolve).toBe(1);
    expect(b.acted).toBe(false); // ne coûte pas l'Action
  });

  it('retirer À Terre fait regagner 1 PB (l.66)', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    h.resolve = 1;
    projeterLesEtats(h, [{ id: 'a-terre', value: 1 }]);
    poserLesBlessures(h, blessuresDeBase(12, 5, h));
    banc.setState({ mode: 'battle', battle: mkBattle(h) });
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'a-terre');
    const c0 = banc.getState().battle!.combatants[0];
    expect(c0.conditions.find((c) => c.id === 'a-terre')).toBeUndefined();
    expect(c0.wounds.current).toBe(6); // +1 PB
  });

  it('retirer À Terre : munition logée plafonne le regagne de PB (LDB 62 l.248)', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    h.resolve = 1;
    projeterLesEtats(h, [{ id: 'a-terre', value: 1 }, { id: 'munition-logee', value: 1 }]);
    poserLesBlessures(h, blessuresDeBase(12, 11, h));
    banc.setState({ mode: 'battle', battle: mkBattle(h) });
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'a-terre');
    const c0 = banc.getState().battle!.combatants[0];
    expect(c0.wounds.current).toBe(11); // plafonné à max−1 (munition logée) : aucun PB regagné
  });

  it('sans Détermination : aucun effet', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    h.resolve = 0;
    projeterLesEtats(h, [{ id: 'aveugle', value: 1 }]);
    banc.setState({ mode: 'battle', battle: mkBattle(h) });
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'aveugle');
    expect(banc.getState().battle!.combatants[0].conditions.find((c) => c.id === 'aveugle')).toBeTruthy();
  });

  it('depenserLaDetermination (par id, hors mode actif) : retirer À Terre fait regagner 1 PB (l.66)', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    h.resolve = 1;
    projeterLesEtats(h, [{ id: 'a-terre', value: 1 }]);
    poserLesBlessures(h, blessuresDeBase(12, 5, h));
    banc.setState({ mode: 'battle', battle: mkBattle(h) });
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'a-terre');
    const c0 = banc.getState().battle!.combatants[0];
    expect(c0.conditions.find((c) => c.id === 'a-terre')).toBeUndefined();
    expect(c0.wounds.current).toBe(6); // +1 PB
  });

  it('depenserLaDetermination : munition logée plafonne le regagne de PB (LDB 62 l.248)', () => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    h.resolve = 1;
    projeterLesEtats(h, [{ id: 'a-terre', value: 1 }, { id: 'munition-logee', value: 1 }]);
    poserLesBlessures(h, blessuresDeBase(12, 11, h));
    banc.setState({ mode: 'battle', battle: mkBattle(h) });
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'a-terre');
    const c0 = banc.getState().battle!.combatants[0];
    expect(c0.wounds.current).toBe(11); // plafonné à max−1 (munition logée) : aucun PB regagné
  });
});

describe('Chance — 3e usage : pré-emption d’initiative en début de Round (LDB 17 l.25)', () => {
  function endOfRoundBattle(heroFortune: number) {
    const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 3 });
    H.fortune = heroFortune;
    H.pos = { x: 0, y: 0 };
    const E: Combatant = JSON.parse(JSON.stringify(H));
    E.id = 'enemy-0';
    E.label = 'Gobelin';
    E.camp = 'ennemis';
    E.fortune = 0;
    E.pos = { x: 5, y: 5 };
    const battle: BattleState = {
      combatants: [H, E], order: [E.id, H.id], turn: 1, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    };
    banc.setState({ party: [H], mode: 'battle', battle, scene: emptyScene('scene-test', 8, 8) });
    return { H, E };
  }

  it('fin du dernier tour du Round : on suspend (fenêtre d’initiative, pendingRoundStart)', () => {
    endOfRoundBattle(1);
    advanceTurn(banc.getState, banc.setState); // H (dernier de l'ordre) finit → bascule au Round 2
    const st = banc.getState();
    expect(st.pendingRoundStart).not.toBeNull();
    expect(st.pendingRoundStart!.round).toBe(2);
    expect(st.battle!.round).toBe(2);
  });

  it('même sans Chance : on suspend quand même en début de Round (la fenêtre d’initiative est systématique)', () => {
    endOfRoundBattle(0);
    advanceTurn(banc.getState, banc.setState);
    const st = banc.getState();
    expect(st.pendingRoundStart).not.toBeNull();
    expect(st.pendingRoundStart!.round).toBe(2);
  });

  it('la pause de début de Round GÈLE l’IA ennemie jusqu’à « Commencer le round »', () => {
    endOfRoundBattle(0); // ordre [E, H] : l'ennemi est en tête du Round 2
    advanceTurn(banc.getState, banc.setState);
    banc.reprendreLesEnAttente(); // aucun timer d'IA ne doit être en attente pendant la pause
    expect(banc.getState().pendingRoundStart).not.toBeNull(); // l'ennemi n'a pas joué : on attend la confirmation
    banc.getState().fenetreValider('debutDuRound');
    expect(banc.getState().pendingRoundStart).toBeNull();
  });

  it('roundStart.promouvoir place le héros en tête et dépense 1 Chance', () => {
    const { H } = endOfRoundBattle(2);
    advanceTurn(banc.getState, banc.setState);
    banc.getState().fenetreChoisir('debutDuRound', 'promouvoir', H.id);
    const st = banc.getState();
    expect(st.battle!.order[0]).toBe(H.id);
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.fortune).toBe(1);
  });

  it('agir en premier : la Chance dépensée est EXACTEMENT son fait ; une arme Rapide ne dépense rien (LDB 17 l.25 ; LDB 62 l.296-298)', () => {
    for (const rapide of [false, true]) {
      const { H } = endOfRoundBattle(2);
      if (rapide) H.weapons = [{ label: 'Rapière', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [parseQualityInstance('Rapide')!] }] as never;
      advanceTurn(banc.getState, banc.setState);
      const l0 = banc.getState().battle!.log.length;
      banc.getState().fenetreChoisir('debutDuRound', 'promouvoir', H.id);
      const reserves = faitsDe(banc.getState().battle!.log.slice(l0).map((e) => e.entree)).filter((f) => f.genre === 'reserve');
      expect(reserves, rapide ? 'arme Rapide' : 'par la Chance').toEqual(rapide ? [] : [{ genre: 'reserve', cible: H.id, camp: 'groupe', champ: 'fortune', valeur: -1, total: 1 }]);
    }
  });

  it('la validation de la pause (`fenetreValider(\'roundStart\')`) ferme la modale et active le héros promu en premier', () => {
    const { H } = endOfRoundBattle(1);
    advanceTurn(banc.getState, banc.setState);
    banc.getState().fenetreChoisir('debutDuRound', 'promouvoir', H.id);
    banc.getState().fenetreValider('debutDuRound');
    const st = banc.getState();
    expect(st.pendingRoundStart).toBeNull();
    expect(st.battle!.order[st.battle!.turn]).toBe(H.id); // H agit en premier ce Round
  });

  it('Tir rapide (interruption, LDB 10) : tir hors-tour SANS réordonner ; son tour normal a lieu mais épuisé', () => {
    const { H, E } = endOfRoundBattle(0);
    H.talents = [{ talentId: 'tir-rapide', times: 1 }];
    H.weapons = [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 30, qualities: [] }] as never;
    rangedOf(H).loaded = true; H.movement = 4; H.pos = { x: 0, y: 0 };
    E.pos = { x: 2, y: 0 }; // à portée, ligne de vue dégagée (scène vide)
    advanceTurn(banc.getState, banc.setState); // → Round 2, pendingRoundStart
    const orderBefore = [...banc.getState().battle!.order];
    seedBattleRng(1);
    banc.getState().declencherLeTirPreventif(H.id, E.id);
    expect(attaqueEnCours(banc.getState())?.interrupt).toBe(true); // modale de tir ouverte, tireur non-actif
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    let st = banc.getState();
    expect(attaqueEnCours(st)).toBeNull();                 // tir résolu
    expect(st.pendingRoundStart).not.toBeNull();          // TOUJOURS à la pause de début de Round (aucun tour avancé)
    expect(st.battle!.order).toEqual(orderBefore);        // AUCUN réordonnancement (≠ Chance / arme Rapide)
    const h1 = st.battle!.combatants.find((c) => c.id === H.id)!;
    expect(h1.loseNextAction).toEqual({ kind: 'talent', id: 'tir-rapide', cause: 'prise' });                 // tour normal : Action dépensée (= le tir)
    expect(h1.loseNextMovement).toEqual({ kind: 'talent', id: 'tir-rapide' });               // ... et Mouvement épuisé
    // Son tour NORMAL : on le place en tête et on démarre le Round → le tour a lieu (effets début/fin) mais épuisé.
    banc.setState({ battle: { ...st.battle!, order: [H.id, ...st.battle!.order.filter((id) => id !== H.id)] } });
    banc.getState().fenetreValider('debutDuRound');
    st = banc.getState();
    expect(st.battle!.order[st.battle!.turn]).toBe(H.id); // c'est bien son tour
    expect(st.battle!.acted).toBe(true);                  // Action déjà dépensée
    expect(st.battle!.movementUsed).toBeGreaterThan(0);   // Mouvement épuisé
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.loseNextAction).toBeFalsy(); // consommé
  });

  it('Tir rapide (LDB 10) — chemin IA : un ennemi tireur interrompt à l’ouverture du Round (`lancerLeRound`) et épuise son tour', () => {
    const { H, E } = endOfRoundBattle(0);
    E.talents = [{ talentId: 'tir-rapide', times: 1 }];
    E.weapons = [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 30, qualities: [] }] as never;
    rangedOf(E).loaded = true; E.pos = { x: 2, y: 0 };
    H.pos = { x: 0, y: 0 };
    advanceTurn(banc.getState, banc.setState); // → Round 2, pendingRoundStart
    // H en tête de l'ordre : le tour NORMAL de l'ennemi n'ouvre pas immédiatement → sa dette de tour
    // (posée par le Tir rapide) PERSISTE et reste observable (sinon `lancerLeRound` la consommerait aussitôt).
    banc.setState({ battle: { ...banc.getState().battle!, order: [H.id, E.id] } });
    seedBattleRng(1);
    banc.getState().fenetreValider('debutDuRound'); // au sommet : runPreemptShots fait tirer l'IA hors de l'ordre
    const st = banc.getState();
    expect(attaqueEnCours(st)).toBeNull();       // l'IA résout son tir INLINE (aucune modale ouverte)
    expect(st.pendingRoundStart).toBeNull();   // le Round a démarré derrière l'interruption
    const e1 = st.battle!.combatants.find((c) => c.id === E.id)!;
    expect(e1.loseNextAction).toEqual({ kind: 'talent', id: 'tir-rapide', cause: 'prise' });      // a tiré → tour normal épuisé (Action + Mouvement)
    expect(e1.loseNextMovement).toEqual({ kind: 'talent', id: 'tir-rapide' });
    expect(st.battle!.log.some((l) => /Tir rapide/.test(texteRedige(l.entree)))).toBe(true); // interruption journalisée
  });
});

describe('Blessures critiques & mort en combat (LDB 18-Traumatisme)', () => {
  function combat(heroOver: Partial<Combatant> = {}, enemyOver: Partial<Combatant> = {}) {
    const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 3 });
    H.fortune = 0; // pas de pré-emption d'initiative dans ces tests
    Object.assign(H, blessuresSurLeProfil({ ...H, ...heroOver }));
    const E: Combatant = JSON.parse(JSON.stringify(H));
    E.id = 'enemy-0'; E.label = 'Brigand'; E.camp = 'ennemis'; E.fortune = 0; Object.assign(E, blessuresSurLeProfil({ ...E, ...enemyOver }));
    const battle: BattleState = {
      combatants: [H, E], order: [H.id, E.id], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    };
    banc.setState({ party: [H], mode: 'battle', battle, scene: emptyScene('scene-test', 8, 8) });
    return { H, E };
  }

  it('overkill sur un HÉROS → Blessure critique (compteur++), tombe à 0 PB', () => {
    const { H, E } = combat({ wounds: blessuresDeBase(12, 2), armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 } });
    poserLInventaire(H, (H.items ?? []).filter((i) => i.kind !== 'armor')); // sans armure portée : aucune Déviation (LDB 63 l.30)
    banc.getState().ensemencerLeTirage(2);
    // L'IA (E) frappe H en mêlée SANS défense opposable (cible sans réaction, cas imposé RAW) :
    // résolution non opposée, DR d'attaque plein → overkill car 2 PB < dégâts.
    const atk = { roll: 5, target: 80, success: verdictFixe(true), sl: drFixe(7), isDouble: false };
    const res = resolveMeleePassive(E, H, E.weapons[0], atk, {});
    applyAttackResult(banc.getState, banc.setState, E, H, E.weapons[0], res, { suite: { passe: PASSE } });
    draineCascade(banc.getState); // la sévérité du Critique se tire DANS la fenêtre (#1426)
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.criticalWounds).toBe(1); // une Blessure critique encaissée
    expect(h.wounds.current).toBe(0); // tombé à 0 (ne passe jamais négatif)
  });

  it('héros SANS Destin Inconscient + 0 PB + critiques > BE → meurt en fin de Round (LDB 18 l.48-50)', () => {
    const { H, E } = combat({ wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }], criticalWounds: 4, fate: 0 }); // BE=3, pas de Destin → mort directe
    banc.setState({ battle: { ...banc.getState().battle!, order: [E.id, H.id], turn: 1 } }); // H dernier → terminerLeTour franchit le Round
    banc.getState().ensemencerLeTirage(1);
    advanceTurn(banc.getState, banc.setState);
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.dead).toBe(true);
    expect(isOutOfAction(h)).toBe(true);
  });
});

describe('Destin sacrifié (LDB 17 l.29-32)', () => {
  function combat(heroOver: Partial<Combatant> = {}) {
    const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 3 });
    H.fortune = 0; H.fate = 1; Object.assign(H, blessuresSurLeProfil({ ...H, ...heroOver }));
    const E: Combatant = JSON.parse(JSON.stringify(H));
    E.id = 'enemy-0'; E.label = 'Brigand'; E.camp = 'ennemis'; E.fortune = 0; E.fate = 0;
    const battle: BattleState = {
      combatants: [H, E], order: [E.id, H.id], turn: 1, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    };
    banc.setState({ party: [H], mode: 'battle', battle, scene: emptyScene('scene-test', 8, 8) });
    return { H, E };
  }

  it('mort lente d’un héros à Destin → suspend (pendingFateSave source=slow), pas mort', () => {
    combat({ wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }], criticalWounds: 4 }); // fate=1, BE=3
    banc.getState().ensemencerLeTirage(1);
    advanceTurn(banc.getState, banc.setState); // H dernier → franchit le Round
    const st = banc.getState();
    expect(st.pendingFateSave).not.toBeNull();
    expect(st.pendingFateSave!.source).toBe('slow');
    expect(st.battle!.combatants[0].dead ?? false).toBe(false);
  });

  it('« Meurs un autre jour » : éjecté vivant, Destin −1, le Round reprend', () => {
    const { H } = combat({ wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }], criticalWounds: 4, fate: 2 });
    banc.getState().ensemencerLeTirage(1);
    advanceTurn(banc.getState, banc.setState);
    banc.getState().fenetreChoisir('destin', 'issue', 'survivre');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.dead ?? false).toBe(false);
    expect(h.outOfRencontre).toBe(true);
    expect(h.fate).toBe(1);
    expect(banc.getState().pendingFateSave).toBeNull();
  });

  it('« Accepter le sort » : mort', () => {
    const { H } = combat({ wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }], criticalWounds: 4 });
    banc.getState().ensemencerLeTirage(1);
    advanceTurn(banc.getState, banc.setState);
    banc.getState().fenetreChoisir('destin', 'issue', 'accepter');
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.dead).toBe(true);
  });

  it('héros SANS Destin : mort lente directe, pas de pause', () => {
    const { H } = combat({ wounds: blessuresDeBase(12, 0), conditions: [{ id: 'inconscient', value: 1 }], criticalWounds: 4, fate: 0 });
    banc.getState().ensemencerLeTirage(1);
    advanceTurn(banc.getState, banc.setState);
    expect(banc.getState().pendingFateSave).toBeNull();
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.dead).toBe(true);
  });
});

describe('Résilience — « Je ne faillirai pas ! » (LDB 17 l.68)', () => {
  it('force un Test hors combat raté en succès, Résilience −1', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    hero.resilience = 1;
    banc.setState({
      party: [hero],
      pendingCascade: cascadeDuTest({ sujet: TESTE_DE_TEST, actorId: hero.id, label: 'Test', skillValue: 30, difficulty: 'intermediaire',
        requireSL: 0, target: 30, roll: 95, success: verdictFixe(false), sl: drFixe(-6), rerolled: false, onSuccess: EMPTY_FLOW, onFailure: EMPTY_FLOW }),
    });
    banc.getState().jetForcerLaReussite('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())!.success).toBe(true);
    expect(banc.getState().party[0].resilience).toBe(0);
  });
});
