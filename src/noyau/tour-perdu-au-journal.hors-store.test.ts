/**
 * Un tour perdu est UN fait, émis à sa pose : l'`effet` de l'op `loseTurn` ; sa consommation à l'ouverture du tour se
 * tait (#4574). LDB 85 l.335 ; LDB 11 l.103 ; LDB 14 l.27-28
 */
import { elanFixe } from '../engine/elan.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { initialFields } from './stateFields';
import { initialNet } from './etat';
import { advanceTurn } from './combat/passageDuTour';
import { applyOups } from './combat/oups';
import { mountMovement } from './mount';
import { seedBattleRng } from './battleRng';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { applyOps } from '../engine/ops';
import { faitsDe } from '../engine/faits';
import { campOf } from '../engine/relations';
import { nomDe } from '../engine/nom';
import { sceneMetresPerTile } from '../geometry/grid';
import { blessuresDeBase, blessuresSurLeProfil, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { CombatEvent } from './combatLog';
import { jouerLaDefense } from './defenseReactive.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); seedBattleRng(7); });

const g = () => banc.getState();
const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 55, force: 35, endurance: 43, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 };
const ARC = (uid: string): Weapon => ({ uid, label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 1 }, range: 30, qualities: [], loaded: true } as unknown as Weapon);
const TIR_RAPIDE = { kind: 'talent', id: 'tir-rapide' } as const;

const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, over: Partial<Combatant> = {}): Combatant =>
  blessuresSurLeProfil(combattantDeTest({
    id, label: id, camp, characteristics: { ...CHARS }, conditions: [], engagedWith: [], skills: [], talents: [], traits: [],
    weapons: [ARC(`arc-${id}`)], advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(200), fate: 0, fortune: 0, movement: 4,
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, ...over,
  }));

/** Plaine 10×8 : Ligne de Vue dégagée. */
const SCENE = () => ({ ambiance: 'exterieur', weather: 'clair', dimensions: { w: 10, h: 8 }, layers: [{ z: 0, tiles: Array(80).fill('sol') }], entities: [] }) as never;

/** Le héros `h`, son allié `a` et l'ennemi `e`, au tour `turn` du Round 1, en partie locale. */
function arene(turn: number, over: { h?: Partial<Combatant>; e?: Partial<Combatant> } = {}) {
  const h = mk('h', 'groupe', { x: 0, y: 0 }, over.h);
  const a = mk('a', 'groupe', { x: 0, y: 4 });
  const e = mk('e', 'ennemis', { x: 1, y: 0 }, over.e);
  const battle = {
    combatants: [h, a, e], order: ['h', 'a', 'e'], baseOrder: ['h', 'a', 'e'], turn, round: 1, action: null, selectedSpellId: null,
    selectedAttack: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ ...initialFields(), battle, mode: 'battle', scene: SCENE(), party: [h, a], gameTime: 0, net: { ...initialNet(), mode: 'local', mySeat: 0, ownership: {} } });
  return { h, a, e };
}

/** L'entrée du tour perdu posé sur `c` par `entite`, au kind `kind`. */
const pose = (c: Combatant, entite: { kind: string; id: string }, kind: CombatEvent['kind']) => ({
  kind, actorId: c.id,
  entree: { sorte: 'fait', nom: nomDe(c), source: { entite }, fait: { genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'loseTurn', cause: 'prise' }, valeur: 1 } },
});

/** Les évènements de `log` dont `id` est l'acteur. */
const deLActeur = (log: readonly CombatEvent[], id: string) => log.filter((e) => e.actorId === id).map(({ kind, actorId, entree }) => ({ kind, actorId, entree }));

describe('la pose d’un tour perdu parle', () => {
  it('l’op `loseTurn` rend exactement le fait de sa pose', () => {
    const c = combattantDeTest();
    const applique = applyOps(c, [{ op: 'loseTurn' }], { source: { kind: 'trait', id: 'stupide' }, auteurId: null, idNeuf: g().forgerUnId });
    expect(faitsDe(applique)).toEqual([{ genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'loseTurn' }, valeur: 1 }]);
  });

  it('Tir rapide de l’IA et du joueur : en tête des entrées du tireur, avant le coup, le seul tour perdu que le talent pose', () => {
    const ia = arene(2, { e: { talents: [{ talentId: 'tir-rapide', times: 1 }] } });
    advanceTurn(banc.getState, banc.setState);
    g().fenetreValider('debutDuRound');
    expect(defenseEnCours(g()), 'chemin : le tir de l’IA attend la défense du héros').toMatchObject({ attackerId: 'e', defenderId: 'h' });
    jouerLaDefense(g);
    expect(deLActeur(g().battle!.log, 'e').find((e) => e.entree.sorte === 'fait'), 'IA').toEqual(pose(ia.e, TIR_RAPIDE, 'tir'));

    const joueur = arene(-1, { h: { talents: [{ talentId: 'tir-rapide', times: 1 }] } });
    banc.setState({ pendingRoundStart: { round: 2 } as never });
    g().fenetreChoisir('debutDuRound', 'viser', 'h');
    g().fenetreValider('debutDuRound');
    cliquerSurLeCombattant(banc.getState, 'e');
    expect(attaqueEnCours(g())?.interrupt, 'chemin : le tir d’interruption du joueur').toBe(true);
    lancerLAttaque(g());
    g().jetValider('cascade');
    expect(deLActeur(g().battle!.log, 'h')[0], 'joueur').toEqual(pose(joueur.h, TIR_RAPIDE, 'tir'));
  });

  for (const [jet, what] of [[65, 'movement'], [75, 'action']] as const) {
    it(`Oups ! ${jet} : la rangée, puis exactement le tour perdu qu’elle pose`, () => {
      const { h } = arene(0);
      applyOups(banc.getState, banc.setState, h, h.weapons[0], { id: 'rangee', roll: jet, kind: what === 'movement' ? 'loseMovement' : 'loseAction', label: 'Oups' });
      const [rangee, ...suite] = deLActeur(g().battle!.log, 'h');
      expect(rangee.entree.sorte, 'la rangée du Tableau des Oups !').toBe('donnee');
      expect(suite).toEqual([{
        kind: 'information', actorId: 'h',
        entree: { sorte: 'fait', nom: nomDe(h), source: { entite: { kind: 'regle', id: 'maladresse-tableau-des-oups' } }, fait: { genre: 'effet', cible: 'h', camp: campOf(h), op: { op: 'loseTurn', what }, valeur: 1 } },
      }]);
    });
  }
});

describe('la consommation d’un tour perdu se tait', () => {
  it('à l’ouverture de son tour, l’actif privé de son Action et de son Mouvement n’ajoute aucune entrée, son budget consommé', () => {
    const { a } = arene(0);
    a.loseNextMovement = { kind: 'trait', id: 'stupide' };
    a.loseNextAction = { ...a.loseNextMovement, cause: 'perdue' };
    const avant = g().battle!.log.length;
    advanceTurn(banc.getState, banc.setState);
    const b = g().battle!;
    expect(b.order[b.turn], 'chemin : le tour de l’allié privé').toBe('a');
    expect(deLActeur(b.log.slice(avant), 'a')).toEqual([]);
    expect([b.acted, b.movementUsed]).toEqual([true, mountMovement(b, a, sceneMetresPerTile(g().scene))]);
  });
});
