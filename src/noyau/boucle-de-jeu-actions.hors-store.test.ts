/** Les actions de combat au banc du noyau : incanter, attaquer, défendre, charger. */
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { TESTE_DE_TEST } from './cascade.testkit';
import { flowFromEffects } from './monde/flow';
import { EMPTY_FLOW } from '../engine/flowCore';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { projeterLesEtats } from '../engine/conditions';
import { advanceTurn } from './combat/passageDuTour';
import { computeMoveReach } from './combat/deplacement';
import { mountUp } from './mount';
import { combatValue } from '../engine/modeDeCombat';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { cascadeDuTest, idDuTest, testAvec, testOuvert } from './testDeScene.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense, monterLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee, lancerLAttaque } from './attaque.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { banc, poserLeBancDeJeu } from './boucleDeJeu.testkit';
import { poserLesBlessures } from '../engine/characteristics';

poserLeBancDeJeu();

describe('Actions de combat au banc : incanter, attaquer, défendre, charger', () => {
  it('incanter un Projectile magique résout l’incantation et consomme l’action', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 3 });
    hero.characteristics.intelligence = 90; // assurer le lancement (NI 0)
    hero.spells = ['flechette'];
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    let st = banc.getState();
    const heroC = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const enemy = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    const turn = st.battle!.order.indexOf(heroC.id);
    banc.setState({ battle: { ...st.battle!, turn, action: 'incantation', selectedSpellId: 'flechette', acted: false } });
    // Flux par modale : cliquer la cible OUVRE l'incantation (jet différé), n'applique rien.
    cliquerSurLeCombattant(banc.getState, enemy.id);
    expect(incantationEnCours(banc.getState())).not.toBeNull();
    expect(banc.getState().battle!.acted).toBe(false); // pas encore lancé
    jeterLIncantation(banc.getState()); // « Lancer » : fige le jet
    // Dé FIXÉ (#939) : 23 réussit (Int 90) et n'est PAS un double — sinon l'état du RNG partagé
    // (isolate:false) peut sortir une Incantation Critique, dont l'effet se CHOISIT (LDB 46 l.28-32)
    // avant toute application : « Appliquer » resterait alors inerte et `acted` faux (classe #1014).
    banc.getState().jetImposerLeResultat('cascade', 23, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.result).not.toBeNull();
    expect(incantationEnCours(banc.getState())!.result!.isCritical, 'jet déterministe non critique').toBe(false);
    banc.getState().jetValider('cascade'); // « Appliquer » : résout
    st = banc.getState();
    // L'action est consommée, l'incantation journalisée, et la modale fermée.
    expect(st.battle!.acted).toBe(true);
    expect(st.battle!.action).toBeNull();
    expect(st.battle!.log.some((l) => texteRedige(l.entree).includes('Fléchette'))).toBe(true);
    expect(incantationEnCours(st)).toBeNull();
  });

  it('une Bénédiction de bonus pose un effet actif temporisé sur la cible', () => {
    const pretre = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'pretre', label: 'Prêtre', seed: 8, careerTalent: { id: 'beni', spec: 'deesse-araignee' } });
    pretre.characteristics.sociabilite = 95; // assurer la réussite de la Prière
    pretre.spells = ['benediction-de-bataille'];
    banc.setState({ party: [pretre] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    let st = banc.getState();
    const heroC = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const turn = st.battle!.order.indexOf(heroC.id);
    banc.setState({ battle: { ...st.battle!, turn, action: 'incantation', selectedSpellId: 'benediction-de-bataille', acted: false } });
    cliquerSurLeCombattant(banc.getState, heroC.id); // se cibler soi-même → ouvre la modale
    jeterLIncantation(banc.getState()); // « Lancer »
    banc.getState().jetValider('cascade'); // « Appliquer »
    st = banc.getState();
    const after = st.battle!.combatants.find((c) => c.id === heroC.id)!;
    const failed = st.battle!.log.some((l) => texteRedige(l.entree).includes('échoue'));
    if (!failed) {
      expect(after.activeEffects?.some((e) => e.characteristic === 'capacite-de-combat' && e.bonus === 10)).toBe(true);
    }
    expect(st.battle!.acted).toBe(true);
  });

  it('une attaque de héros adjacent retire des Blessures', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    hero.characteristics['capacite-de-combat'] = 70; // CC élevée + seed fixe → touche déterministe
    banc.setState({ party: [hero] });
    banc.getState().ensemencerLeTirage(2); // RNG de combat contrôlé : seed 2 ⇒ touche avec dégâts (cf. recherche)
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    let st = banc.getState();
    const heroC = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const enemy = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    // Forcer l'adjacence et le tour du héros.
    heroC.pos = { x: enemy.pos!.x - 1, y: enemy.pos!.y };
    const order = st.battle!.order;
    const turn = order.indexOf(heroC.id);
    banc.setState({ battle: { ...st.battle!, turn, action: null, movementUsed: 99, movedPreAction: false, acted: false } });
    const before = enemy.wounds.current;
    cliquerSurLeCombattant(banc.getState, enemy.id, { confirm: true }); // ouvre la modale d'attaque
    lancerLAttaque(banc.getState()); // lance le jet
    banc.getState().jetValider('cascade'); // applique le résultat
    st = banc.getState();
    const enemyAfter = st.battle!.combatants.find((c) => c.id === enemy.id)!;
    expect(enemyAfter.wounds.current).toBeLessThan(before);
  });

  it('un test de compétence hors combat : Lancer, Chance, puis acquittement', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    hero.fortune = 2;
    banc.setState({
      party: [hero],
      flags: {},
      pendingCascade: cascadeDuTest({
        sujet: TESTE_DE_TEST, actorId: hero.id,
        label: 'Test de Force',
        skillValue: 95,
        difficulty: 'intermediaire',
        requireSL: 0,
        target: 95,
        roll: null, // pas encore lancé
        success: verdictFixe(false),
        sl: drFixe(0),
        onSuccess: flowFromEffects([{ type: 'setFlag', flag: 'reussi', value: true }]),
        onFailure: EMPTY_FLOW,
      }),
    });
    // Acquittement bloqué tant que le jet n'a pas eu lieu.
    banc.getState().jetValider('cascade');
    expect(testOuvert(banc.getState())).not.toBeNull();
    // « Lancer » : le jet se fait.
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())!.roll).not.toBeNull();
    // Forcer un jet propre RATÉ (cible 95) pour exercer la relance (gate « jet raté », LDB 12 l.13).
    banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 99, success: verdictFixe(false) }) });
    // Chance : relance et consomme un point.
    banc.getState().jetRelancer('cascade', idDuTest(banc.getState()));
    expect(banc.getState().party[0].fortune).toBe(1);
    expect(testOuvert(banc.getState())!.roll).not.toBeNull();
    // Acquittement : ferme la modale.
    banc.getState().jetValider('cascade');
    expect(testOuvert(banc.getState())).toBeNull();
  });

  it('attaquer une cible Sonnée en mêlée donne +1 Avantage à l’attaquant (LDB 16 l.125)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().ensemencerLeTirage(2);
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    let st = banc.getState();
    const heroC = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const enemy = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    projeterLesEtats(enemy, [...enemy.conditions, { id: 'sonne', value: 1 }]);
    poserLElan(heroC, 0);
    heroC.pos = { x: enemy.pos!.x - 1, y: enemy.pos!.y }; // adjacent
    const turn = st.battle!.order.indexOf(heroC.id);
    banc.setState({ battle: { ...st.battle!, turn, action: null, movementUsed: 99, movedPreAction: false, acted: false } });
    cliquerSurLeCombattant(banc.getState, enemy.id, { confirm: true }); // ouvre la modale
    lancerLAttaque(banc.getState()); // le +1 Sonné s'applique AVANT le jet
    st = banc.getState();
    const heroAfter = st.battle!.combatants.find((c) => c.id === heroC.id)!;
    expect(heroAfter.advantage).toBe(1);
  });

  it('défense réactive : Défendre → résultat ; Chance relance la défense (attaque FIGÉE) ; Appliquer ferme', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().ensemencerLeTirage(4);
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const E = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    H.fortune = 2;
    monterLaDefense(banc.getState, banc.setState, {
      attackerId: E.id, defenderId: H.id, weapon: E.weapons[0], location: null,
      atk: { roll: 35, target: 50, base: 50, success: verdictFixe(true), sl: drFixe(1), isDouble: false },
      mode: 'parade', suite: { mode: 'machine', coup: { passe: PASSE } },
    });
    banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState())); // « Défendre » : roule la défense + résout
    let pd = defenseEnCours(banc.getState())!;
    expect(pd.result).not.toBeNull();
    expect(pd.def).not.toBeNull();
    // La relance suit un jet raté (LDB 12 l.13).
    banc.getState().jetImposerLeResultat('cascade', 97, idDeLaDefense(banc.getState()));
    const atkRoll = pd.atk.roll;
    banc.getState().jetRelancer('cascade', idDeLaDefense(banc.getState())); // Chance : relance la DÉFENSE
    pd = defenseEnCours(banc.getState())!;
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.fortune).toBe(1); // 1 point dépensé
    expect(pd.atk.roll).toBe(atkRoll); // l'attaque (pd.atk) n'est JAMAIS relancée
    banc.getState().jetValider('cascade'); // Appliquer → ferme
    expect(defenseEnCours(banc.getState())).toBeNull();
  });

  it('un ennemi qui attaque un héros en mêlée OUVRE la modale de défense (tour de l’IA suspendu)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().ensemencerLeTirage(5);
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner(); // purge le timer d'IA armé par lancerLeCombat → on pilote nous-mêmes l'ordre du tour
    let st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const E = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    E.pos = { x: H.pos!.x + 1, y: H.pos!.y }; // adjacent au héros
    for (const c of st.battle!.combatants) if (c.camp === 'ennemis' && c.id !== E.id) c.dead = true; // un seul ennemi vivant
    banc.setState({
      battle: { ...st.battle!, order: [H.id, E.id], turn: 0, action: null, movementUsed: 0, movedPreAction: false, acted: false },
      pendingRoundStart: null, // on pilote le combat → la pause d'ouverture est levée (sinon l'IA est gelée)
    });
    advanceTurn(banc.getState, banc.setState); // H finit son tour → advanceTurn → E actif → IA
    banc.avancer(2000); // laisse tourner les setTimeout de l'IA (450 + 350)
    st = banc.getState();
    expect(defenseEnCours(st)).not.toBeNull();
    expect(defenseEnCours(st)!.defenderId).toBe(H.id);
    expect(defenseEnCours(st)!.result).toBeNull(); // figé sur le choix, pas encore défendu
    expect(st.battle!.order[st.battle!.turn]).toBe(E.id); // tour SUSPENDU sur l'attaquant (non avancé)
  });

  it('attaque IA MONTÉE : le jet figé de la modale de défense porte le +20 Combat monté (LDB 14 l.178)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().ensemencerLeTirage(5);
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    let st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const E = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    E.pos = { x: H.pos!.x + 1, y: H.pos!.y };
    for (const c of st.battle!.combatants) if (c.camp === 'ennemis' && c.id !== E.id) c.dead = true;
    // Monture GRANDE sous l'ennemi (Moyenne) : le cavalier frappe le héros (Moyenne < Grande) à +20.
    const horse = combattantDeTest({
      id: 'horse-test', label: 'Cheval (test)', camp: 'ennemis', size: 'grande', movement: 8,
      characteristics: { ...E.characteristics }, talents: [], items: [], weapons: [],
      wounds: blessuresDeBase(10), conditions: [], pos: { ...E.pos! },
    });
    mountUp(E, horse, []);
    banc.setState({
      battle: { ...st.battle!, combatants: [...st.battle!.combatants, horse], order: [H.id, E.id], turn: 0, action: null, movementUsed: 0, movedPreAction: false, acted: false },
      facing: { ...banc.getState().facing, [H.id]: 'E' }, // face à l'attaquant → pas de Flanc/dos parasite
      pendingRoundStart: null,
    });
    advanceTurn(banc.getState, banc.setState); // H finit → E (cavalier) actif → IA attaque
    banc.avancer(2000);
    st = banc.getState();
    expect(defenseEnCours(st)).not.toBeNull();
    // +20 Combat monté (l.178), sans Surnombre : le cavalier et sa monture comptent un. LDB 14 l.108 ; #4202
    expect(defenseEnCours(st)!.atk.target).toBe(combatValue(E, 'melee', E.weapons[0]) + 20);
  });

  it('Sonné : un héros actif ne peut PAS attaquer/incanter, mais peut se déplacer (LDB 16 l.125)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    projeterLesEtats(H, [...H.conditions, { id: 'sonne', value: 1 }]);
    const E = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    E.pos = { x: H.pos!.x + 1, y: H.pos!.y }; // adjacent : seul le Sonné bloque l'attaque
    const turn = st.battle!.order.indexOf(H.id);
    banc.setState({ battle: { ...st.battle!, turn, action: null, movementUsed: 0, movedPreAction: false, acted: false } });
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    expect(attaqueEnCours(banc.getState())).toBeNull(); // Action refusée (Sonné)
    expect(computeMoveReach(banc.getState).size).toBeGreaterThan(0); // le déplacement reste permis (à demi-Mouvement)
  });

  it('Sonné : un ennemi renonce à son Action — pas d’attaque, pas de modale de défense', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().ensemencerLeTirage(5);
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner(); // purge le timer d'IA armé par lancerLeCombat → on pilote nous-mêmes l'ordre du tour
    let st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const E = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    E.pos = { x: H.pos!.x + 1, y: H.pos!.y }; // adjacent
    projeterLesEtats(E, [...E.conditions, { id: 'sonne', value: 1 }]); // l'ennemi est Sonné
    for (const c of st.battle!.combatants) if (c.camp === 'ennemis' && c.id !== E.id) c.dead = true;
    const woundsBefore = H.wounds.current;
    banc.setState({
      battle: { ...st.battle!, order: [H.id, E.id], turn: 0, action: null, movementUsed: 0, movedPreAction: false, acted: false },
    });
    advanceTurn(banc.getState, banc.setState); // H finit → E actif → IA : Sonné → renonce
    banc.avancer(2000);
    st = banc.getState();
    expect(defenseEnCours(st)).toBeNull(); // aucune attaque → aucune modale de défense
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBe(woundsBefore); // héros intact
  });

  // ── Couche tactique : Engagé + Charge + Désengagement (LDB 13-Combat / 15-Déplacement) ──
  const mh = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

  it('Engagé : une attaque de mêlée pose le lien des deux côtés (LDB 13 l.169-171)', () => {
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
    poserLesBlessures(E, blessuresDeBase(99, 99, E)); // survit à la touche → le lien d'engagement reste observable
    H.pos = { x: E.pos!.x - 1, y: E.pos!.y };
    const turn = st.battle!.order.indexOf(H.id);
    banc.setState({ battle: { ...st.battle!, turn, action: null, movementUsed: 99, movedPreAction: false, acted: false } });
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    st = banc.getState();
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.engagedWith).toContain(E.id);
    expect(st.battle!.combatants.find((c) => c.id === E.id)!.engagedWith).toContain(H.id);
  });

  it('Charge : se ruer au contact depuis 2 cases donne +1 Avantage (strict LDB 13 l.90) et impose l’attaque', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().ensemencerLeTirage(7);
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    let st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const E = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    H.pos = { x: 6, y: 10 };
    poserLElan(H, 0);
    E.pos = { x: 8, y: 10 }; // 2 cases à l'est, couloir libre
    for (const c of st.battle!.combatants) if (c.camp === 'ennemis' && c.id !== E.id) c.dead = true;
    const turn = st.battle!.order.indexOf(H.id);
    banc.setState({ battle: { ...st.battle!, turn, action: null, movementUsed: 0, movedPreAction: false, acted: false } });
    banc.abandonner();
    // Charge ARMÉE (spec HUD § ARBITRAGE 2026-08-19) : l'approche vers l'ennemi cliqué se DEMANDE.
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true, intentionId: 'charge' });
    banc.reprendreLesEnAttente(); // joue le glissé d'approche (charge) → ouvre la frappe
    st = banc.getState();
    const Ha = st.battle!.combatants.find((c) => c.id === H.id)!;
    expect(Ha.advantage).toBe(1); // chargé de 2 cases (M4, seuil 2) → +1 (strict LDB 13 l.90)
    expect(mh(Ha.pos!, E.pos!)).toBe(1); // arrivé au contact
    expect(attaqueEnCours(st)?.fromCharge).toBe(true); // l'attaque doit suivre (l.75) — modale non annulable
  });

  it('Charge interdite si déjà Engagé (LDB 15 l.35)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    let st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const E = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    H.pos = { x: 6, y: 10 };
    poserLElan(H, 0);
    H.engagedWith = [E.id];
    E.pos = { x: 8, y: 10 };
    const turn = st.battle!.order.indexOf(H.id);
    banc.setState({ battle: { ...st.battle!, turn, action: null, movementUsed: 0, movedPreAction: false, acted: false } });
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true }); // Engagé → pas de Charge (plan blocked)
    st = banc.getState();
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.advantage).toBe(0); // pas de charge
    expect(attaqueEnCours(st)).toBeNull();
  });

  it('jetAnnuler après le JET d’une Charge est sans effet (charge engagée, LDB 15 l.35)', () => {
    // Avant le jet, une charge s'annule (misclic — cf. charge-undo.hors-store.test.ts) ; une fois le dé lancé
    // (`result` posé), elle est ENGAGÉE : plus d'annulation.
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const E = st.battle!.combatants.find((c) => c.camp === 'ennemis')!;
    banc.setState({ ...attaquePosee({ attackerId: H.id, targetId: E.id, location: null, result: { hit: false } as never, fromCharge: true }) });
    banc.getState().jetAnnuler('cascade');
    expect(attaqueEnCours(banc.getState())).not.toBeNull(); // dé lancé → engagé
  });

  it('Combat monté — cliquer un couple ouvre le choix cavalier/monture puis cible l’id choisi (LDB 14 l.179)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    let st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    const enemies = st.battle!.combatants.filter((c) => c.camp === 'ennemis');
    const mount = enemies[0];
    const rider = enemies[1];
    H.pos = { x: 6, y: 10 };
    mount.pos = { x: 7, y: 10 };
    mount.riderId = rider.id; // #0 = monture
    rider.pos = { x: 7, y: 10 };
    rider.mountId = mount.id; // #1 = cavalier (sur #0)
    for (const c of enemies.slice(2)) c.dead = true; // neutralise les autres
    const turn = st.battle!.order.indexOf(H.id);
    banc.setState({ battle: { ...st.battle!, turn, action: null, movementUsed: 0, movedPreAction: false, acted: false } });
    // Clic confirmé sur la monture → la modale de choix s'ouvre (pas d'attaque encore).
    // Charge ARMÉE (spec HUD § ARBITRAGE 2026-08-19) : le couple est hors d'Allonge, l'approche se demande.
    cliquerSurLeCombattant(banc.getState, mount.id, { confirm: true, intentionId: 'charge' });
    st = banc.getState();
    // L'intention du clic voyage DANS le pending : le choix `cibleDeMonture.cible` relance le clic, l'intention est déjà dissoute.
    expect(st.pendingMountTarget).toEqual({ ids: [rider.id, mount.id], intentionId: 'charge' });
    expect(attaqueEnCours(st)).toBeNull();
    // Choisir la monture → modale fermée + attaque ciblée sur la monture.
    banc.getState().fenetreChoisir('cibleDeMonture', 'cible', mount.id);
    st = banc.getState();
    expect(st.pendingMountTarget).toBeNull();
    expect(attaqueEnCours(st)?.targetId).toBe(mount.id);
  });
});
