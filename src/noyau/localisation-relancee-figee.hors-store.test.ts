import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { openAttackCascade } from './combat/attaque';
import { ouvrirLaDefense, idDeLaDefense } from './defenseReactive.testkit';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, HitLocation, Weapon } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { fixtureText } from '../i18n/fixtureText';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** La nouvelle Localisation se décide une fois par coup, choisie à la fenêtre ou tirée à l'application : LDB 18 l.53, l.55 ; LDB 17 l.68 ; LDB 23 l.207 ; AA 45 l.5, l.11 ; #1595. */

const chars = { 'capacite-de-combat': 45, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const sword: Weapon = { name: 'Épée', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'sw', qualities: [] } as unknown as Weapon;
const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, camp, characteristics: { ...chars }, conditions: [], engagedWith: [], skills: [], talents: [],
     weapons: [sword], advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(200), fortune: 3,
     armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4 }) as unknown as Combatant);

/** Un ennemi à CC 95 frappe un héros à CC/Ag 5 ; `gmSeat` pose un siège MJ (attaquant piloté). */
function duel(seed: number, gmSeat?: number) {
  seedBattleRng(seed);
  const enemy = mk('e', 'ennemis', { x: 1, y: 0 });
  enemy.characteristics['capacite-de-combat'] = 95;
  const hero = mk('h', 'groupe', { x: 0, y: 0 });
  hero.characteristics['capacite-de-combat'] = 5; hero.characteristics.agilite = 5;
  const battle = {
    combatants: [enemy, hero], order: [enemy.id, hero.id], baseOrder: [enemy.id, hero.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({
    battle, mode: 'battle', scene: testScene(), pendingCascade: null,
    net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat, ownership: {} },
  });
  return { enemy, hero };
}

describe('Localisation relancée — choix forcé puis +1 DR (T3)', () => {
  beforeEach(() => {
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    banc.setState({ battle: null, pendingCascade: null });
  });

  /** Le héros force sa touche sur une cible déjà à 0, puis choisit sa Localisation. */
  function forceEtChoisit(): HitLocation {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    H.pos = { x: 10, y: 10 };
    H.resilience = 1;
    H.fortune = 2;
    E.pos = { x: 11, y: 10 };
    poserLesBlessures(E, blessuresDeBase(30, 0, E));
    E.talents = [{ talentId: 'chanceux', times: 1 }] as never; // AA 45 l.45
    banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), movementUsed: 0, movedPreAction: false, acted: false } });
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    seedBattleRng(3);
    lancerLAttaque(banc.getState());
    banc.getState().jetForcerLaReussite('cascade', idDeLAttaque(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', 21, idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())!.result!.critLocation, 'la touche relance la Localisation').toBe('aTirer');
    const choisie: HitLocation = 'jambeG';
    banc.getState().jetRegler('cascade', 'localisationDuCritique', choisie, idDeLAttaque(banc.getState()));
    return choisie;
  }

  it("'aa', cible déjà à 0 : la Localisation choisie survit à la dépense de +1 DR", () => {
    const choisie = forceEtChoisit();
    const slAvant = attaqueEnCours(banc.getState())!.result!.netSL;
    banc.getState().jetAjouterUnDR('cascade', idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    expect(res.netSL, 'le +1 DR est bien dépensé').not.toBe(slAvant);
    expect(res.critLocation).toBe(choisie);
  });

  it("'aa', cible déjà à 0 : la Localisation choisie survit au changement du dé posé", () => {
    const choisie = forceEtChoisit();
    banc.getState().jetImposerLeResultat('cascade', 12, idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    expect(res.attackerRoll, 'le dé posé a changé').toBe(12);
    expect(res.critLocation).toBe(choisie);
    banc.getState().jetValider('cascade');
    expect(draineCascade(banc.getState), 'LDB 17 l.68 : le lieu choisi ne se tire pas').not.toContain('localisationDuCoup');
  });
});

describe('Localisation relancée — la défense dépense +1 DR puis la Chance (T8)', () => {
  it("la nouvelle Localisation reste à tirer à travers les dépenses, puis se tire une fois", () => {
    let vus = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { enemy, hero } = duel(seed);
      if (!ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })) continue;
      const g = banc.getState;
      g().jetLancer('cascade', idDeLaDefense(g()));
      if (!defenseEnCours(g())!.result!.critLocation) continue;
      g().jetAjouterUnDR('cascade', idDeLaDefense(g()));
      const apresBonus = defenseEnCours(g())!.result!;
      g().jetRelancer('cascade', idDeLaDefense(g()));
      const apresChance = defenseEnCours(g())!.result!;
      if (!apresBonus.critLocation || !apresChance.critLocation) continue;
      vus++;
      expect([apresBonus.critLocation, apresChance.critLocation], `graine ${seed}`).toEqual(['aTirer', 'aTirer']);
      g().jetValider('cascade');
      expect(draineCascade(g).filter((k) => k === 'localisationDuCoup'), `graine ${seed}`).toHaveLength(1);
    }
    expect(vus, 'des graines relancent la Localisation à travers les deux dépenses').toBeGreaterThan(3);
  });
});

describe('Localisation relancée — défense pilotée, `openSurfacedDefense` (T9)', () => {
  it("la nouvelle Localisation due à l'ouverture de la fenêtre se tire une fois à la résolution", () => {
    let vus = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const { enemy, hero } = duel(seed, 0);
      const g = banc.getState;
      openAttackCascade(g, banc.setState, { attackerId: enemy.id, targetId: hero.id, location: null, result: null, weaponUid: 'sw' }, fixtureText('Attaque'), 'action/attaquer');
      lancerLAttaque(g());
      const ouverture = attaqueEnCours(g())?.result?.critLocation;
      g().jetValider('cascade');
      if (!ouverture || !defenseEnCours(g())) continue;
      g().jetLancer('cascade', idDeLaDefense(g()));
      const resolue = defenseEnCours(g())!.result!.critLocation;
      if (!resolue) continue;
      vus++;
      g().jetValider('cascade');
      expect(draineCascade(g).filter((k) => k === 'localisationDuCoup'), `graine ${seed}`).toHaveLength(1);
    }
    expect(vus, 'des graines relancent la Localisation à travers la fenêtre').toBeGreaterThan(3);
  });
});
