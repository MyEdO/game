import { nomDe } from '../engine/nom';
import { projeterLesEtats } from '../engine/conditions';
import { elanFixe } from '../engine/elan.testkit';
import { elanDe, poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { sceneMetresPerTile } from '../geometry/grid';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { aiCreatureFreeAttacks } from './combat/vueIA';
import { runEnemyAI } from './combat/tourDeLIA';
import { cibleDEcartDeTaille, availableAttacks } from './effetsDeManoeuvre';
import { mountMovement } from './mount';
import { ACTION_GATES } from './gestesOfferts';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etatDeBataille';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';

// ---------------------------------------------------------------------------
// Piétinement — attaque gratuite de mêlée, OPPOSÉE (LDB 85 l.387 ; LDB 13 l.123)
// ---------------------------------------------------------------------------

let banc: Banc;

/** Le combattant PREND son rang d'initiative : `runEnemyAI` refuse un tour qui n'est pas celui de
 *  l'actif (jeton de tour, #1852) — jouer le tour de quelqu'un d'autre n'est pas une situation. */
const auTourDe = (id: string): void => {
  const b = banc.getState().battle!;
  b.turn = b.order.indexOf(id);
};

const at = (camp: 'groupe' | 'ennemis', id: string, x: number, y: number, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, name: id, camp,
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [],
    weapons: [{ name: 'Patte', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] }],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, pos: { x, y }, ...over,
  })) as unknown as Combatant;

describe('cibleDEcartDeTaille — cible au contact plus petite d’au moins N catégories (pur)', () => {
  it('renvoie un adversaire adjacent PLUS PETIT et vivant ; pas un égal/lointain/mort', () => {
    const big = at('ennemis', 'TROLL', 5, 5, { size: 'grande' });
    const small = at('groupe', 'H1', 5, 6, { size: 'moyenne' }); // adjacent, plus petit
    const equal = at('groupe', 'H2', 4, 5, { size: 'grande' }); // adjacent mais même Taille
    const far = at('groupe', 'H3', 5, 9, { size: 'petite' }); // plus petit mais loin
    const battle = { combatants: [big, small, equal, far] } as unknown as BattleState;
    expect(cibleDEcartDeTaille(null, battle, big, 1)?.id).toBe('H1');
    expect(cibleDEcartDeTaille(null, battle, big, 1, 'H2')).toBeUndefined(); // ciblage explicite d'un égal → rien
    expect(cibleDEcartDeTaille(null, battle, big, 1, 'H3')).toBeUndefined(); // trop loin
  });
});

describe('Piétinement en combat (store)', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
    banc.setState({ battle: null, pendingCascade: null });
  });
  afterEach(() => {
    banc.abandonner();
  });

  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
    enemies.slice(1).forEach((e) => (e.dead = true));
    const E = enemies[0];
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 11, y: 10 };
    poserLesBlessures(E, blessuresDeBase(30, 30, E));
    E.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    const turn = b.order.indexOf(H.id);
    banc.setState({ battle: { ...b, turn, action: null, movementUsed: 0, acted: false } });
    return { H, E };
  }

  /** Le héros joue le Piétinement par l'attaque gratuite CANONIQUE : option armée, clic-cible commis. */
  const pietiner = (cibleId: string): void => {
    banc.getState().armerLAttaque('pietinement');
    cliquerSurLeCombattant(banc.getState, cibleId, { confirm: true });
  };
  const advDe = (id: string): number => elanDe(banc.getState().battle!.combatants.find((c) => c.id === id)!);

  it('héros plus grand : le Piétinement est un Test OPPOSÉ de Corps à corps, gratuit (LDB 13 l.123 ; LDB 85 l.387)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.size = 'grande';
    H.characteristics['capacite-de-combat'] = 85;
    H.characteristics.force = 45;
    poserLElan(H, 2);
    pietiner(E.id);
    expect(attaqueEnCours(banc.getState())!.freeManeuverId).toBe('pietinement');
    lancerLAttaque(banc.getState());
    const pa = attaqueEnCours(banc.getState())!;
    expect(pa.weapon!.attackKind, 'l’arme du JET est celle du Piétinement').toBe('pietinement');
    expect(pa.result!.defenderDetail, 'la cible oppose sa défense').toBeDefined();
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.acted, 'action GRATUITE : l’Action reste').toBe(false);
  });

  // LDB 85 l.387 ; LDB 13 l.123 ; LDB 15 l.12 (empreinte par Taille : `sizes.json` footprintSide).
  it('héros Énorme : la cible au BORD de son empreinte est au contact — le Piétinement se déclare, opposé, option consommée', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.size = 'enorme';
    poserLElan(H, 3);
    E.pos = { x: 13, y: 10 };
    pietiner(E.id);
    expect(attaqueEnCours(banc.getState())?.freeManeuverId, 'le clic ouvre le jet du Piétinement').toBe('pietinement');
    lancerLAttaque(banc.getState());
    expect(attaqueEnCours(banc.getState())!.result!.defenderDetail, 'la cible oppose sa défense').toBeDefined();
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.freeAttacksThisTurn?.pietinement).toBe(1);
    expect(availableAttacks(banc.getState().scene, h, banc.getState().battle!).some((o) => o.id === 'pietinement'), 'l’option disparaît').toBe(false);
  });

  it('Morsure jouée par un héros : l’arme du JET est la Morsure, jamais l’arme tenue (#1026 ; LDB 85 l.237)', () => {
    banc.getState().ensemencerLeTirage(3);
    const { H, E } = setup();
    H.traits = [{ id: 'morsure', value: 10 }];
    poserLElan(H, 2);
    banc.getState().armerLAttaque('morsure');
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    lancerLAttaque(banc.getState());
    const pa = attaqueEnCours(banc.getState())!;
    expect(H.weapons.some((w) => w.attackKind === 'morsure'), 'aucune arme tenue ne porte la Morsure').toBe(false);
    expect(pa.weapon!.attackKind).toBe('morsure');
    expect(pa.result!.defenderDetail, 'Test opposé').toBeDefined();
  });

  // LDB 13 l.123 ; LDB 14 l.217.
  it('Piétinement perdu (CC=1) : l’adversaire gagne +1 Avantage, le piétineur perd tout le sien', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.size = 'grande';
    H.characteristics['capacite-de-combat'] = 1;
    E.characteristics['capacite-de-combat'] = 95;
    E.characteristics.agilite = 95;
    poserLElan(H, 2);
    poserLElan(E, 0);
    const before = E.wounds.current;
    pietiner(E.id);
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    expect(advDe(H.id)).toBe(0);
    expect(advDe(E.id)).toBe(1);
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.wounds.current).toBe(before);
  });

  it('sans Avantage, ou contre une cible de même Taille : aucune option Piétinement', () => {
    const { H, E } = setup();
    H.size = 'grande';
    poserLElan(H, 0);
    expect(availableAttacks(banc.getState().scene, H, banc.getState().battle!).some((o) => o.id === 'pietinement')).toBe(false);
    poserLElan(H, 2);
    H.size = 'moyenne';
    E.size = 'moyenne';
    expect(availableAttacks(banc.getState().scene, H, banc.getState().battle!).some((o) => o.id === 'pietinement')).toBe(false);
  });

  it('cible de même Taille au contact : le clic ne piétine pas (`freeAttackTargetOk`)', () => {
    const { H, E } = setup();
    const b = banc.getState().battle!;
    const E2 = b.combatants.find((c) => c.camp === 'ennemis' && c.id !== E.id)!;
    E2.dead = false;
    E2.pos = { x: 10, y: 11 };
    H.size = 'grande';
    E.size = 'moyenne';
    E2.size = 'grande';
    poserLElan(H, 2);
    pietiner(E2.id);
    expect(attaqueEnCours(banc.getState())).toBeNull();
    expect(advDe(H.id), 'rien n’est débité').toBe(2);
    expect(banc.getState().refus?.raison, 'le refus se DIT au clic').toEqual({ motif: 'cibleGratuiteInterdite', attaque: 'Piétinement', qui: nomDe(E2) });
  });

  // LDB 85 l.314 ; LDB 85 l.387.
  it('Se cabrer : sans Avantage, l’option existe et coûte l’Action de Mouvement', () => {
    const { H } = setup();
    H.size = 'grande';
    H.traits = [{ id: 'se-cabrer' }] as unknown as Combatant['traits'];
    poserLElan(H, 0);
    const piet = availableAttacks(banc.getState().scene, H, banc.getState().battle!).find((o) => o.id === 'pietinement');
    expect(piet?.cost).toEqual({ action: false, advantage: 0, movement: true });
  });

  it('Se cabrer : la frappe débite l’Action de Mouvement (movementUsed plein), PAS l’Avantage', () => {
    const { H, E } = setup();
    H.size = 'grande';
    H.traits = [{ id: 'se-cabrer' }] as unknown as Combatant['traits'];
    poserLElan(H, 2);
    expect(banc.getState().battle!.movementUsed).toBe(0);
    pietiner(E.id);
    const st = banc.getState();
    expect(attaqueEnCours(st)!.freeManeuverId).toBe('pietinement');
    expect(st.battle!.movementUsed).toBe(mountMovement(st.battle!, H, sceneMetresPerTile(st.scene)));
    expect(advDe(H.id)).toBe(2);
  });

  it('Se cabrer + Mouvement DÉJÀ dépensé, mais de l’Avantage : la voie ORDINAIRE — 1 Avantage DÉBITÉ', () => {
    const { H, E } = setup();
    H.size = 'grande';
    H.traits = [{ id: 'se-cabrer' }] as unknown as Combatant['traits'];
    poserLElan(H, 2);
    const spent = mountMovement(banc.getState().battle!, H, sceneMetresPerTile(banc.getState().scene));
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: spent } });
    pietiner(E.id);
    expect(attaqueEnCours(banc.getState())!.freeManeuverId).toBe('pietinement');
    expect(advDe(H.id)).toBe(1);
    expect(banc.getState().battle!.movementUsed, 'aucun Mouvement supplémentaire consommé').toBe(spent);
  });

  it('Se cabrer : aucune option si l’Action de Mouvement est dépensée et 0 Avantage', () => {
    const { H } = setup();
    H.size = 'grande';
    H.traits = [{ id: 'se-cabrer' }] as unknown as Combatant['traits'];
    poserLElan(H, 0);
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: mountMovement(banc.getState().battle!, H, sceneMetresPerTile(banc.getState().scene)) } });
    expect(availableAttacks(banc.getState().scene, H, banc.getState().battle!).some((o) => o.id === 'pietinement')).toBe(false);
  });

  // LDB 85 l.237 ; LDB 85 l.314 ; LDB 85 l.387.
  it.each([
    { cas: 'Morsure (1 Avantage)', attaque: 'morsure', traits: [{ id: 'morsure', value: 10 }], taille: undefined },
    { cas: 'Piétinement (1 Avantage)', attaque: 'pietinement', traits: [], taille: 'grande' },
    { cas: 'Se cabrer (Action de Mouvement)', attaque: 'pietinement', traits: [{ id: 'se-cabrer' }], taille: 'grande' },
  ] as const)('$cas : annulée avant le jet, la gratuite rend ce qu’elle a pris', ({ attaque, traits, taille }) => {
    const { H, E } = setup();
    if (taille) H.size = taille;
    H.traits = [...traits] as unknown as Combatant['traits'];
    poserLElan(H, 2);
    banc.getState().armerLAttaque(attaque);
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    const paye = banc.getState();
    expect(attaqueEnCours(paye), 'la déclaration a ouvert le jet').toBeTruthy();
    expect(advDe(H.id) < 2 || paye.battle!.movementUsed > 0, 'la déclaration a PAYÉ').toBe(true);
    banc.getState().jetAnnuler('cascade');
    const st = banc.getState();
    expect(attaqueEnCours(st)).toBeNull();
    expect(advDe(H.id), 'Avantage rendu').toBe(2);
    expect(st.battle!.movementUsed, 'Mouvement rendu').toBe(0);
    const h = st.battle!.combatants.find((c) => c.id === H.id)!;
    expect(availableAttacks(banc.getState().scene, h, st.battle!).some((o) => o.id === attaque), 'l’option est rendue').toBe(true);
  });

  it('IA : un ennemi plus grand avec de l’Avantage piétine un héros adjacent plus petit (via aiCreatureFreeAttacks, #527)', () => {
    // `aiCreatureFreeAttacks` joue le Piétinement en dernière gratuite de la liste unique (`attaquesNaturelles`).
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.size = 'enorme';
    E.characteristics['capacite-de-combat'] = 85;
    E.characteristics.force = 45;
    poserLElan(E, 2);
    H.size = 'moyenne';
    poserLesBlessures(H, blessuresDeBase(50, 50, H));
    H.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    projeterLesEtats(H, [{ id: 'surpris', value: 1 }]); // ne se défend pas → résolution instantanée (patron l.250)
    banc.setState({ battle: { ...banc.getState().battle! } });
    const before = H.wounds.current;
    auTourDe(E.id);
    const suspended = aiCreatureFreeAttacks(banc.getState, E);
    expect(suspended).toBe(false);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBeLessThan(before);
  });

  it('IA : Se cabrer piétine même à 0 Avantage SI l’Action de Mouvement est encore entière (coût 0 Avantage, movementUsed → plein M)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.size = 'enorme';
    E.characteristics['capacite-de-combat'] = 85;
    E.characteristics.force = 45;
    E.traits = [{ id: 'se-cabrer' }] as unknown as Combatant['traits'];
    poserLesBlessures(E, blessuresDeBase(30, 30, E));
    poserLElan(E, 0);
    H.size = 'moyenne';
    poserLesBlessures(H, blessuresDeBase(50, 50, H));
    H.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    projeterLesEtats(H, [{ id: 'surpris', value: 1 }]); // Surpris → ne se défend pas → résolution instantanée (patron creatureFreeAttacks.hors-store.test.ts)
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 0 } });
    const before = H.wounds.current;
    auTourDe(E.id);
    const suspended = aiCreatureFreeAttacks(banc.getState, E);
    expect(suspended).toBe(false);
    const st = banc.getState();
    expect(st.battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBeLessThan(before);
    // Coût de l'Action de Piétinement = 0 (freeTrample) ; +1 d'attaquer un Surpris et +1 du Test opposé remporté (LDB 14 l.202, l.206),
    // rien du coût — sans Se cabrer, `enemy.advantage < 1` aurait sauté l'attaque (0 < 1).
    expect(st.battle!.combatants.find((c) => c.id === E.id)!.advantage).toBe(2);
    // Preuve du VRAI coût (LDB 85 l.314 : « pour une Action de Mouvement ») : le plein Mouvement est dépensé.
    expect(st.battle!.movementUsed).toBe(mountMovement(st.battle!, E, sceneMetresPerTile(st.scene)));
  });

  it('IA : Se cabrer NE piétine PAS gratuitement si l’Action de Mouvement est DÉJÀ dépensée (approche → plus de sacrifice possible)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.size = 'enorme';
    E.characteristics['capacite-de-combat'] = 85;
    E.characteristics.force = 45;
    E.traits = [{ id: 'se-cabrer' }] as unknown as Combatant['traits'];
    poserLElan(E, 0); // aucun Avantage, et l'Action de Mouvement (ci-dessous) est DÉJÀ dépensée
    H.size = 'moyenne';
    poserLesBlessures(H, blessuresDeBase(50, 50, H));
    H.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    projeterLesEtats(H, [{ id: 'surpris', value: 1 }]);
    // L'ennemi a déjà bougé ce Tour (approche vers sa cible, `runEnemyAI` case 'move') → plus d'Action de
    // Mouvement à sacrifier pour le Piétinement gratuit de Se cabrer.
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: mountMovement(banc.getState().battle!, E, sceneMetresPerTile(banc.getState().scene)) } });
    const before = H.wounds.current;
    auTourDe(E.id);
    const suspended = aiCreatureFreeAttacks(banc.getState, E);
    expect(suspended).toBe(false);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBe(before); // aucune attaque tentée
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.advantage).toBe(0);
  });

  it('IA : SANS Se cabrer, à 0 Avantage le Piétinement générique (coût 1) est SAUTÉ', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.size = 'enorme';
    E.characteristics['capacite-de-combat'] = 85;
    E.characteristics.force = 45;
    E.traits = []; // aucun trait Se cabrer → Piétinement générique reste à coût 1 (LDB 85 l.387)
    poserLElan(E, 0);
    H.size = 'moyenne';
    poserLesBlessures(H, blessuresDeBase(50, 50, H));
    H.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    projeterLesEtats(H, [{ id: 'surpris', value: 1 }]);
    banc.setState({ battle: { ...banc.getState().battle! } });
    const before = H.wounds.current;
    auTourDe(E.id);
    aiCreatureFreeAttacks(banc.getState, E);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBe(before); // aucune attaque tentée
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.advantage).toBe(0);
  });

  it('IA : Se cabrer + Mouvement DÉJÀ dépensé, mais de l’Avantage : piétine à 1 Avantage (LDB 85 l.387)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.size = 'enorme';
    E.characteristics['capacite-de-combat'] = 85;
    E.characteristics.force = 45;
    E.traits = [{ id: 'se-cabrer' }] as unknown as Combatant['traits'];
    poserLElan(E, 2);
    H.size = 'moyenne';
    poserLesBlessures(H, blessuresDeBase(50, 50, H));
    H.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    projeterLesEtats(H, [{ id: 'surpris', value: 1 }]);
    const spent = mountMovement(banc.getState().battle!, E, sceneMetresPerTile(banc.getState().scene));
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: spent } });
    const before = H.wounds.current;
    auTourDe(E.id);
    aiCreatureFreeAttacks(banc.getState, E);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBeLessThan(before);
    expect(banc.getState().battle!.movementUsed, 'aucun Mouvement supplémentaire').toBe(spent);
  });

  // #527 : le chemin ENNEMI RÉEL (`runEnemyAI` case 'move') doit tracer `movementUsed` — sinon la gate
  // ci-dessus (movementUsed === 0) restait toujours vraie en production, laissant passer approche +
  // Piétinement gratuit (Se cabrer) du MÊME tour.
  it('#527 IA Se cabrer : APPROCHER ce tour trace movementUsed (la Marche consommée n’est plus invisible)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.size = 'enorme';
    E.characteristics['capacite-de-combat'] = 85;
    E.characteristics.force = 45;
    E.traits = [{ id: 'se-cabrer' }] as unknown as Combatant['traits'];
    poserLElan(E, 0); // le Piétinement générique (coût 1) resterait de toute façon hors de portée
    E.pos = { x: 14, y: 10 }; // hors de portée de mêlée (3 cases) → l'IA DOIT approcher avant d'attaquer
    E.movement = 4;
    H.size = 'moyenne';
    H.pos = { x: 10, y: 10 };
    projeterLesEtats(H, [{ id: 'surpris', value: 1 }]); // ne se défend pas → résolution instantanée
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 0 } });
    expect(banc.getState().battle!.movementUsed).toBe(0);
    auTourDe(E.id);
    runEnemyAI(banc.getState, banc.setState, E.id);
    banc.avancer(4000); // laisse jouer le télégraphe + la charge
    const st = banc.getState();
    // La Marche consommée par l'approche est TRACÉE : la gate de Se cabrer (`movementUsed > 0`) la voit.
    expect(st.battle!.movementUsed).toBeGreaterThan(0);
  });

  it('#527 IA Se cabrer : DÉJÀ adjacent (aucune approche) → le Mouvement reste entier et paie le Piétinement gratuit', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.size = 'enorme';
    E.characteristics['capacite-de-combat'] = 85;
    E.characteristics.force = 45;
    E.traits = [{ id: 'se-cabrer' }] as unknown as Combatant['traits'];
    poserLElan(E, 0);
    E.pos = { x: 11, y: 10 }; // déjà adjacent à H → aucun Mouvement requis
    H.size = 'moyenne';
    H.pos = { x: 10, y: 10 };
    projeterLesEtats(H, [{ id: 'surpris', value: 1 }]);
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 0 } });
    auTourDe(E.id);
    runEnemyAI(banc.getState, banc.setState, E.id);
    banc.avancer(4000);
    // Le Coup de Se cabrer porte un Critique au héros tenu : le choix de Dévier est le sien (LDB 63 l.30).
    const pc = banc.getState().pendingCascade!;
    expect(pc.participants[pc.cursor]?.kind, 'la fenêtre de Blessure critique attend le héros').toBe('deviation');
    avanceEtapeCascade(banc.getState, undefined, (etape) => (etape.kind === 'deviation' ? 'devier' : undefined));
    banc.avancer(4000);
    // Le héros, seul de sa bande, est à 0 Blessure : son Commandement la tient (MSRC 43 l.72).
    expect(avanceEtapeCascade(banc.getState, () => 1), 'la déroute du héros seul').toBe('deroute');
    banc.avancer(4000);
    const st = banc.getState();
    const e = st.battle!.combatants.find((c) => c.id === E.id)!;
    // Avantage à 0 : seul un Mouvement encore entier paie le Piétinement (`freeAttackCost`, LDB 85 l.314).
    const fenetre = defenseEnCours(st)?.suite;
    expect(fenetre?.mode === 'pilotee' && fenetre.pa.freeManeuverId, 'le Piétinement est joué : sa fenêtre de défense attend le héros').toBe('pietinement');
    expect(st.battle!.movementUsed, 'payé par l’Action de Mouvement, aucune approche avant').toBe(mountMovement(st.battle!, e, sceneMetresPerTile(st.scene)));
  });

  // LDB 85 l.387 ; LDB 85 l.237.
  it('héros : un Piétinement par tour — joué, l’option disparaît, Avantage restant', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.size = 'grande';
    poserLElan(H, 3);
    pietiner(E.id);
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    poserLElan(h, 3);
    expect(h.freeAttacksThisTurn?.pietinement).toBe(1);
    expect(availableAttacks(banc.getState().scene, h, banc.getState().battle!).some((o) => o.id === 'pietinement')).toBe(false);
  });

  // La case de gate lit l'option, jamais un second prédicat. LDB 85 l.387 ; LDB 85 l.314.
  it('gate « pietinement-gratuit » : fermée une fois le plafond atteint', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.size = 'grande';
    poserLElan(H, 3);
    expect(ACTION_GATES['pietinement-gratuit']({ scene: banc.getState().scene, active: H, battle: banc.getState().battle!, gameTime: banc.getState().gameTime }).ok).toBe(true);
    pietiner(E.id);
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    banc.reprendreTout();
    const b = banc.getState().battle!;
    const h = b.combatants.find((c) => c.id === H.id)!;
    expect(h.advantage, 'il reste de l’Avantage').toBeGreaterThan(0);
    expect(ACTION_GATES['pietinement-gratuit']({ scene: banc.getState().scene, active: h, battle: b, gameTime: banc.getState().gameTime }).ok).toBe(false);
  });

  it('gate « pietinement-gratuit » : Se cabrer à 0 Avantage, Mouvement intact, la gate est ouverte', () => {
    const { H } = setup();
    H.size = 'grande';
    H.traits = [{ id: 'se-cabrer' }] as unknown as Combatant['traits'];
    poserLElan(H, 0);
    expect(ACTION_GATES['pietinement-gratuit']({ scene: banc.getState().scene, active: H, battle: banc.getState().battle!, gameTime: banc.getState().gameTime }).ok).toBe(true);
  });

  // LDB 85 l.237 ; LDB 85 l.387 ; LDB 85 l.405.
  it.each([
    { cas: 'Morsure', kind: 'morsure', traits: [{ id: 'morsure', value: 6 }], plafond: 1 },
    { cas: 'Piétinement', kind: 'pietinement', traits: [], plafond: 1 },
    { cas: '2 Tentacules', kind: 'tentacules', traits: [{ id: 'tentacules', value: 6, count: 2 }], plafond: 2 },
  ] as const)('IA et héros, même plafond par tour : $cas', ({ kind, traits, plafond }) => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    E.size = 'enorme';
    E.traits = [...traits] as unknown as Combatant['traits'];
    poserLesBlessures(E, blessuresDeBase(30, 30, E));
    poserLElan(E, 5);
    H.size = 'moyenne';
    poserLesBlessures(H, blessuresDeBase(200, 200, H));
    projeterLesEtats(H, [{ id: 'surpris', value: 1 }]);
    H.aiControlled = true; // porteur non tenu : ses Blessures critiques sans étape (LDB 63 l.30 ; #1858)
    auTourDe(E.id);
    expect(aiCreatureFreeAttacks(banc.getState, E)).toBe(false);
    const e = banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    expect(e.freeAttacksThisTurn?.[kind], 'l’IA joue exactement le plafond').toBe(plafond);
    poserLElan(e, 5);
    expect(availableAttacks(banc.getState().scene, e, banc.getState().battle!).some((o) => o.freeManeuverId === kind), 'le héros lit le même plafond').toBe(false);
  });
});
