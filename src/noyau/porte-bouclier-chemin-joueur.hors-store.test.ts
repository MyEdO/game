/**
 * Porte-bouclier au chemin JOUEUR (AA 86 l.79 ; LDB 13 l.151) : popin de Défense, parade au Bouclier
 * déclarée, « Dégâts » déclarés, Défense gagnée par le jet nu, le dé fixé ou le forçage. #1093.
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { ouvrirLaDefense, idDeLaDefense, jouerLaDefense } from './defenseReactive.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const chars = { 'capacite-de-combat': 50, 'capacite-de-tir': 30, force: 45, endurance: 40, initiative: 40, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const SHIELD: Weapon = { ...weaponFromItem(itemFromTrappingById('bouclier', idsDeTest)!), name: 'Bouclier', label: 'Bouclier', uid: 'sh1', trappingId: 'bouclier', type: 'melee', damage: { plusBF: true, flat: 2, bare: false }, qualities: [] } as never;
const SWORD: Weapon = { name: 'Épée', label: 'Épée', uid: 'sw1', type: 'melee', damage: { plusBF: true, flat: 4, bare: false }, qualities: [] } as never;
const ARM0 = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
const PB_ORQUE = 20;
const RESERVE = 3;

const G = () => banc.getState();
const S: Banc['setState'] = (e) => banc.setState(e);
const cur = (id: string): Combatant => G().battle!.combatants.find((c) => c.id === id)!;

function ouvreParadeAuBouclier(seed: number, foi?: { dieu: string; groupe: string }): void {
  seedBattleRng(seed);
  const hero = blessuresSurLeProfil({
    id: 'd1', name: 'Héros', label: 'Héros', camp: 'groupe', important: true, characteristics: chars, wounds: blessuresDeBase(30),
    advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [{ talentId: 'porte-bouclier', times: 1 }, ...(foi ? [{ talentId: 'beni', spec: foi.dieu, times: 1 }] : [])], traits: [], engagedWith: ['a1'], pos: { x: 5, y: 5 },
    size: 'moyenne', weapons: [SWORD, SHIELD], armour: ARM0, items: [], fate: 0, resilience: 2, criticalWounds: 0, traumas: [],
  }) as unknown as Combatant;
  const orque = blessuresSurLeProfil({
    id: 'a1', name: 'Orque', label: 'Orque', camp: 'ennemis', important: true, characteristics: chars, wounds: blessuresDeBase(PB_ORQUE),
    advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], traits: [], engagedWith: ['d1'], pos: { x: 4, y: 5 },
    size: 'moyenne', weapons: [SWORD], items: [], criticalWounds: 0, traumas: [], armour: ARM0, ...(foi ? { groups: [foi.groupe] } : {}),
  }) as unknown as Combatant;
  const battle = {
    combatants: [hero, orque], order: ['a1', 'd1'], baseOrder: ['a1', 'd1'], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null, advantagePools: { groupe: RESERVE, ennemis: 0 },
  } as unknown as BattleState;
  S({
    battle, mode: 'battle', scene: testScene(), party: [hero], pendingCascade: null,
    suspendedCascades: [], pendingLogQueue: [], journal: [], net: { ...G().net, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {} },
  } as never);
  expect(ouvrirLaDefense(G, S, cur('a1'), cur('d1'), SWORD, { passe: PASSE, enchainement: { mode: 'aucun' } })).toBe(true);
  G().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(G()));
  G().jetRegler('cascade', 'armeDeParade', 'sh1', idDeLaDefense(G()));
  G().jetRegler('cascade', 'porteBouclier', 'degats', idDeLaDefense(G()));
}

/** `jetValider('cascade')` puis cascade vidée ; rend les bornes des tirages `rng.int` faits pendant la frappe. */
function confirme(): string[] {
  const rng = battleRng();
  const int0 = rng.int.bind(rng);
  const tirages: string[] = [];
  rng.int = (a: number, b: number) => { tirages.push(`${a}..${b}`); return int0(a, b); };
  try {
    G().jetValider('cascade');
    for (let k = 0; k < 20 && G().pendingCascade; k++) avanceEtapeCascade(G, poseSurDeNonTombe(1), () => 'subir');
  } finally { rng.int = int0; }
  return tirages;
}

/** Frappe du bouclier : BF 4 + Dégâts 2 + DR opposé − BE 4 (PA 0), AA 86 l.79 ; LDB 13 l.151. */
function attendFrappe(): void {
  const res = defenseEnCours(G())!.result!;
  expect(res.advantageTo).toBe('defenseur');
  expect(res.parryWeapon?.uid).toBe('sh1');
  const netSL = res.netSL;
  const tirages = confirme();
  expect(tirages.filter((t) => t === '1..100'), 'aucun d100 neuf : la frappe EST le Test opposé').toEqual([]);
  expect(cur('a1').wounds.current).toBe(PB_ORQUE - (4 + 2 + netSL - 4));
  expect(G().battle!.advantagePools!.groupe, '−2 de la réaction ; la défense gagnée n’en rapporte pas (AA 84 l.24)').toBe(RESERVE - 2);
  expect(cur('d1').usedShieldReactionRound).toBe(true);
}

describe('Porte-bouclier — chemin joueur, arme de parade déclarée sur tout chemin du jet (#1093)', () => {
  beforeEach(() => { reglerLaPartie('combat-aa-avantage-groupe', true); });

  it('jet nu gagné : la frappe du bouclier part', () => {
    ouvreParadeAuBouclier(1);
    G().jetLancer('cascade', idDeLaDefense(G()));
    attendFrappe();
  });

  it('dé fixé (Résilience) gagnant : parade au bouclier conservée, la frappe part', () => {
    ouvreParadeAuBouclier(1);
    G().jetLancer('cascade', idDeLaDefense(G()));
    G().jetImposerLeResultat('cascade', 5, idDeLaDefense(G()));
    expect(defenseEnCours(G())!.def!.roll).toBe(5);
    attendFrappe();
  });

  it('forçage (« Je ne faillirai pas ! ») : parade au bouclier conservée, la frappe part', () => {
    ouvreParadeAuBouclier(5);
    G().jetLancer('cascade', idDeLaDefense(G()));
    expect(defenseEnCours(G())!.result!.advantageTo).toBe('attaquant');
    G().jetForcerLaReussite('cascade', idDeLaDefense(G()));
    expect(defenseEnCours(G())!.forcee).toBe(true);
    attendFrappe();
  });

  it.each([['renoncer', false, 0], ['persister', true, 2]])('le prêtre que sa frappe trahirait est averti avant elle : %s (LDB 40 l.25-31)', (cle, frappe, peche) => {
    ouvreParadeAuBouclier(1, { dieu: 'sigmar', groupe: 'nain' });
    jouerLaDefense(G);
    const enCours = () => G().pendingCascade?.participants[G().pendingCascade!.cursor];
    expect([enCours()?.kind, cur('a1').wounds.current]).toEqual(['infraction', PB_ORQUE]);
    for (let k = 0; k < 20 && G().pendingCascade; k++) avanceEtapeCascade(G, poseSurDeNonTombe(1), (s) => (s.kind === 'infraction' ? cle : 'subir'));
    expect([cur('a1').wounds.current < PB_ORQUE, cur('d1').sinPoints ?? 0, !!cur('d1').usedShieldReactionRound]).toEqual([frappe, peche, frappe]);
  });
});
