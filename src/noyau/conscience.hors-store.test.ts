/** Bénédiction de Conscience : le béni passe un Test avant tout geste qui trahit un commandement du dieu de son lanceur.
 *  LDB 41 l.76 ; CRB 066 l.77 ; MyEdO/game#7680 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { fireTurnEndTriggers } from './combat/turnHooks';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { runEnemyAI } from './combat/enchainement';
import { ficheDuCombattant } from './ficheDuPorteur';
import { emptyScene } from './monde/scene';
import { testScene } from '../scenes/test-fixture';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { tickDurations } from '../engine/conditions';
import { MINUTES_PER_DAY } from '../engine/clock';
import { nomDe } from '../engine/nom';
import { elanFixe } from '../engine/elan.testkit';
import { engage } from '../engine/engagement';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { gardesDesCommandements } from '../engine/magic';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';

const CAT = catalogueDuBanc();
const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 40 };
const ARME = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], uid: 'epee' }] as never;
const beni = (dieu: string) => [{ talentId: 'beni', spec: dieu, times: 1 }] as Combatant['talents'];

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
const g = () => banc.getState();
const vif = (id: string) => (g().battle?.combatants ?? g().party).find((c) => c.id === id)!;
const etapes = (kind: string) => g().pendingCascade?.participants.filter((s) => s.kind === kind) ?? [];

function combattant(p: Partial<Combatant> & { id: string }): Combatant {
  return blessuresSurLeProfil({
    label: p.id, kind: 'heros', characteristics: CARS, wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: ARME, armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0, ...structuredClone(p),
  }) as Combatant;
}
const heros = (p: Partial<Combatant> = {}) => combattant({ id: 'h', pos: { x: 2, y: 2 }, groups: ['humain'], ...p } as never);
const brigand = (p: Partial<Combatant> = {}) => combattant({ id: 'e', kind: 'ennemi', pos: { x: 3, y: 2 }, groups: ['humain'], ...p } as never);
/** La Bénédiction de Conscience, lancée sur `cibleId` par une prêtresse de `dieu` qui n'est pas du combat. */
function benir(cibleId: string, dieu: string): void {
  const { battle, party } = g();
  const pretresse = combattant({ id: 'p', label: 'Mère Ilse', pos: { x: 2, y: 3 }, talents: beni(dieu) });
  banc.setState({
    party: [...party, pretresse], ...(battle ? { battle: { ...battle, combatants: [...battle.combatants, pretresse] } } : {}),
    pendingCast: { casterId: 'p', targetId: cibleId, spellId: 'benediction-de-conscience', missile: false, result: { cast: true, roll: 12, target: 60, sl: drFixe(1), isCritical: false, isFumble: false } } as never,
  });
  g().jetValider('incantation');
  draineEtapes(banc.getState, 20);
  banc.setState((s) => ({ party: s.party.filter((c) => c.id !== 'p'), ...(battle ? { battle: { ...battle, combatants: s.battle!.combatants.filter((c) => c.id !== 'p') } } : {}) }));
}
/** `acteur` au tour, au contact de `cible`, béni par une prêtresse de `dieu`. */
function bataille(acteur: Combatant, cible: Combatant, dieu: string): void {
  engage(acteur, cible);
  const order = [acteur.id, cible.id];
  banc.setState({
    mode: 'battle', party: [acteur, cible].filter((c) => c.kind === 'heros'), scene: emptyScene('conscience'), pendingCascade: null,
    battle: { combatants: [acteur, cible], order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
  benir(acteur.id, dieu);
}
const frapper = (id: string) => g().cliquerLeCombattant(id, { confirm: true });
const tester = (de: number) => { avanceEtapeCascade(g, () => de); banc.avancer(1); };
const jetsDe = (id: string) => g().battle!.log.filter(({ entree }) => entree.sorte === 'jet' && JSON.stringify(entree).includes('force-mentale') && JSON.stringify(entree).includes(id)).length;

describe('l’ennemi béni que conduit l’IA', () => {
  /** Le tour du brigand béni par une prêtresse de Shallya, face à un héros éveillé, tous ses dés à `de`. */
  function tourDuBrigand(de: number): void {
    bataille(brigand(), heros(), 'shallya');
    deDeCombat(de);
    runEnemyAI(banc.getState, banc.setState, 'e');
    banc.jusquA((s) => !!defenseEnCours(s) || !s.battle || s.battle.turn !== 0);
  }

  it('raté : son Action est perdue, son tour s’achève après un seul Test', () => {
    tourDuBrigand(95);
    banc.abandonner();
    expect([g().battle!.turn !== 0, jetsDe('e'), vif('h').wounds.current, vif('e').loseNextAction]).toEqual([true, 1, 20, undefined]);
  });

  it('réussi : il frappe, et n’encourt aucun Péché', () => {
    tourDuBrigand(5);
    expect([defenseEnCours(g())?.attackerId, jetsDe('e'), vif('e').sinPoints ?? 0]).toEqual(['e', 1, 0]);
  });

  it.each([['raté : son bombardement n’a pas lieu', 95, false], ['réussi : il part', 5, true]])('dont l’Explosion prendrait un passant nain, il passe le Test pour lui ; %s (LDB 62 l.254)', (_nom, de, part) => {
    const bombe = [{ label: 'Bombe', type: 'distance', range: 60, damage: { flat: 6, plusBF: false }, qualities: [{ id: 'a-explosion', value: 5 }], uid: 'b' }] as never;
    bataille(brigand({ weapons: bombe, pos: { x: 3, y: 2 } }), heros({ pos: { x: 9, y: 2 } }), 'sigmar');
    for (const id of ['e', 'h']) vif(id).engagedWith = undefined;
    const passant = combattant({ id: 'n', kind: 'pnj', pos: { x: 9, y: 3 }, groups: ['nain'] } as never);
    banc.setState((s) => ({ battle: { ...s.battle!, combatants: [...s.battle!.combatants, passant], order: [...s.battle!.order, 'n'] } }));
    deDeCombat(de);
    runEnemyAI(banc.getState, banc.setState, 'e');
    banc.jusquA((s) => !!defenseEnCours(s) || !s.battle || s.battle.turn !== 0);
    const tirs = g().battle!.log.filter((l) => l.kind === 'tir').length + (defenseEnCours(g()) ? 1 : 0);
    banc.abandonner();
    expect([jetsDe('e'), tirs > 0]).toEqual([1, part]);
  });
});

describe('le héros béni', () => {
  it('le Test Accessible s’ouvre avant la frappe interdite et dit son enjeu ; raté, son Action est prise', () => {
    bataille(heros(), brigand({ groups: ['nain'] } as never), 'sigmar');
    frapper('e');
    expect(etapes('protection')).toEqual([expect.objectContaining({ actorId: 'h', target: 60, difficulty: 'accessible', stake: expect.objectContaining({ key: { dataset: 'flux', kind: 'conscience-test' } }) })]);
    tester(90);
    expect([attaqueEnCours(g()), g().pendingCascade, g().battle!.acted, vif('h').loseNextAction]).toEqual([null, null, true, undefined]);
  });

  it('réussi, la frappe part ; la suivante refait le Test', () => {
    bataille(heros(), brigand({ groups: ['nain'] } as never), 'sigmar');
    frapper('e');
    tester(10);
    expect(attaqueEnCours(g())).toMatchObject({ attackerId: 'h', targetId: 'e' });
    for (let i = 0; i < 40 && (g().pendingCascade || attaqueEnCours(g())); i++) {
      if (attaqueEnCours(g())) { if (!attaqueEnCours(g())!.result) lancerLAttaque(g()); g().jetValider('cascade'); } else avanceEtapeCascade(g, () => 30);
      banc.avancer(1);
    }
    expect(vif('h').sinPoints ?? 0).toBe(0);
    banc.setState((s) => ({ battle: { ...s.battle!, acted: false } }));
    frapper('e');
    expect(etapes('protection')).toHaveLength(1);
  });

  it('la seconde frappe des deux armes ne refait pas le Test de la première (LDB 10 l.773)', () => {
    const lame = (uid: string, hand: string) => ({ ...(ARME as object[])[0], uid, hand, hands: 1 });
    bataille(heros({ talents: [{ talentId: 'maniement-de-deux-armes', times: 1 }], weapons: [lame('m', 'main'), lame('o', 'secondaire')] } as never), brigand({ groups: ['nain'] } as never), 'sigmar');
    const autre = brigand({ id: 'e2', pos: { x: 2, y: 1 }, groups: ['nain'] } as never);
    engage(vif('h'), autre);
    banc.setState((s) => ({ battle: { ...s.battle!, combatants: [...s.battle!.combatants, autre], order: [...s.battle!.order, 'e2'] } }));
    frapper('e');
    tester(10);
    g().jetRegler('cascade', 'deuxArmes', true, idDeLAttaque(g()));
    lancerLAttaque(g());
    g().jetImposerLeResultat('cascade', 21, idDeLAttaque(g()));
    g().jetValider('cascade');
    for (let i = 0; i < 20 && g().pendingCascade; i++) { avanceEtapeCascade(g, () => 30); banc.avancer(1); }
    expect(g().pendingDualStrike).toBeTruthy();
    g().frapperDeLaSecondeArme('e2');
    expect([etapes('protection'), attaqueEnCours(g())?.targetId]).toEqual([[], 'e2']);
  });

  it('un geste que le dieu admet ne demande aucun Test', () => {
    bataille(heros(), brigand(), 'sigmar');
    frapper('e');
    expect([etapes('protection'), attaqueEnCours(g())?.targetId]).toEqual([[], 'e']);
  });

  it('prêtre lui-même, il choisit d’abord, puis passe le Test', () => {
    bataille(heros({ talents: beni('sigmar') }), brigand({ groups: ['nain'] } as never), 'sigmar');
    frapper('e');
    expect([etapes('infraction').length, etapes('protection').length]).toEqual([1, 0]);
    g().jetRegler('cascade', 'choix', 'persister', etapes('infraction')[0].id);
    g().jetValider('cascade');
    banc.avancer(1);
    expect(etapes('protection')).toHaveLength(1);
    tester(10);
    expect(attaqueEnCours(g())?.targetId).toBe('e');
  });

  it('au bout de 6 Rounds, plus rien ne le garde', () => {
    bataille(heros(), brigand({ groups: ['nain'] } as never), 'sigmar');
    const gardes: number[] = [];
    for (let i = 0; i < 6; i++) { tickDurations(vif('h'), CAT); gardes.push(gardesDesCommandements(vif('h')).length); }
    expect(gardes).toEqual([1, 1, 1, 1, 1, 0]);
    frapper('e');
    expect(etapes('protection')).toEqual([]);
  });

  it('sa fiche nomme le dieu, le Test et ce que l’échec coûte', () => {
    bataille(heros(), brigand(), 'sigmar');
    expect(ficheDuCombattant(vif('h'), () => undefined, CAT)!.gardes).toEqual([expect.objectContaining({ libelle: 'Bénédiction de Conscience', dieu: 'Sigmar', detail: 'Avant tout geste qui enfreint un commandement (Sigmar), Test de Force Mentale Accessible (+20) ; raté, il perd son Action et le geste n’a pas lieu' })]);
  });
});

it('hors combat, l’armure que Taal réprouve : raté, elle reste au sac jusqu’au lendemain ; réussi, il la porte', () => {
  const armure = itemFromTrappingById('chemise-de-mailles', idsDeTest, undefined, undefined, CAT)!;
  const h = Object.assign(herosDeScenario(idsDeTest, 'soldat'), { id: 'h', items: [armure], loadouts: [] });
  banc.setState({ party: [h], battle: null, pendingCascade: null, scene: testScene() });
  benir('h', 'taal');
  const portee = () => !!vif('h').items!.find((i) => i.uid === armure.uid)!.equipped;
  g().equiperLObjet(armure.uid, true);
  tester(98);
  expect([portee(), g().pendingCascade]).toEqual([false, null]);
  g().equiperLObjet(armure.uid, true);
  expect([portee(), etapes('protection'), g().refus?.raison]).toEqual([false, [], { motif: 'gesteFerme', qui: nomDe(vif('h')), culte: { id: 'taal' }, jusqua: 'jour' }]);
  banc.setState((s) => ({ gameTime: s.gameTime + MINUTES_PER_DAY }));
  g().equiperLObjet(armure.uid, true);
  tester(2);
  expect([portee(), vif('h').sinPoints ?? 0, vif('h').infractionsConsenties?.length ?? 0]).toEqual([true, 0, 0]);
});

it('un autre acte payé dans la journée ne rouvre pas le geste fermé', () => {
  const [armure, epee] = ['chemise-de-mailles', 'epee'].map((id) => itemFromTrappingById(id, idsDeTest, undefined, undefined, CAT)!);
  const h = Object.assign(herosDeScenario(idsDeTest, 'pretre'), { id: 'h', talents: beni('shallya'), items: [armure, epee], loadouts: [{ id: 's', label: 'S' }], activeLoadoutId: 's', sinPoints: 0 });
  banc.setState({ party: [h], battle: null, pendingCascade: null, scene: testScene() });
  benir('h', 'taal');
  g().equiperLObjet(armure.uid, true);
  tester(98);
  g().garnirLaPanoplie('h', 's', 'main', epee.uid);
  g().jetRegler('cascade', 'choix', 'persister', etapes('infraction')[0].id);
  g().jetValider('cascade');
  banc.avancer(1);
  expect([vif('h').sinPoints, vif('h').loadouts![0].main]).toEqual([2, epee.uid]);
  g().equiperLObjet(armure.uid, true);
  expect([etapes('protection'), g().refus?.raison.motif]).toEqual([[], 'gesteFerme']);
});

it('au cœur 5e, un Test de Calme ; raté, le geste n’a pas lieu et l’Action reste (CRB 066 l.77)', () => {
  banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
  bataille(heros(), brigand({ groups: ['nain'] } as never), 'sigmar');
  frapper('e');
  expect(etapes('protection')).toEqual([expect.objectContaining({ difficulty: 'accessible' })]);
  expect(ficheDuCombattant(vif('h'), () => undefined, catalogueDuJeu5e())!.gardes[0].detail).toBe('Avant tout geste qui enfreint un commandement (Sigmar), Test de Calme Accessible (+2 DR) ; raté, le geste n’a pas lieu');
  tester(99);
  expect([attaqueEnCours(g()), g().battle!.acted, vif('h').loseNextAction]).toEqual([null, false, undefined]);
});

describe.each([['4e', catalogueDuBanc()], ['5e', catalogueDuJeu5e()]])('le Test raté tient jusqu’à la fin du tour, cœur %s (MyEdO/game#7680)', (_nom, cat) => {
  /** Le béni de Sigmar au tour, son Action rendue, face à un Nain. */
  function auTour(): void {
    banc = ouvrirLeBanc({ catalogue: cat });
    bataille(heros(), brigand({ groups: ['nain'] } as never), 'sigmar');
    frapper('e');
    tester(99);
    banc.setState((s) => ({ battle: { ...s.battle!, turn: 0, acted: false } }));
  }

  it('la même frappe est refusée, sa raison à l’écran, sans nouveau Test', () => {
    auTour();
    for (let i = 0; i < 3; i++) {
      frapper('e');
      expect([etapes('protection'), attaqueEnCours(g()), g().refus?.raison]).toEqual([[], null, { motif: 'gesteFerme', qui: nomDe(vif('h')), culte: { id: 'sigmar' }, jusqua: 'tour' }]);
    }
  });

  it('la fin du tour le rouvre', () => {
    auTour();
    fireTurnEndTriggers(banc.getState, banc.setState, vif('h'));
    frapper('e');
    expect(etapes('protection')).toHaveLength(1);
  });
});
