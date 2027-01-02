import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { applyAttackResult } from './combat/toucheDuCoup';
import { runEnemyAI } from './combat/tourDeLIA';
import { chooseEnemyAction } from './monde/ai';
import type { EnemyTurnInput } from './monde/ai/contrat';
import { spawnEnemy } from './monde/spawn';
import { findTrappingById } from '../data';
import { qualityIndice } from '../engine/qualities/dispatch';
import { weaponLoaded } from '../engine/weaponLoad';
import { seedBattleRng } from './battleRng';
import type { Combatant, Weapon } from '../engine/types';
import type { AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Arme à distance du combattant de test. */
const rangedOf = (c: Combatant): Weapon => c.weapons.find((w) => w.type === 'distance')!;

/**
 * #126 — Recharge (Indice) (LDB 62 l.331-333) ne distingue pas héros/ennemi : « Une arme déchargée
 * possédant ce défaut nécessite un Test étendu de Projectiles […] pour être rechargée. » Un tireur ENNEMI
 * suit donc le MÊME cycle `loaded`/rechargement que le héros (spawn chargé → tir → déchargé → Test étendu),
 * sans état ni chemin parallèle. Ces tests figent la parité de bout en bout.
 */
const CROSSBOW: Weapon = { label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, reload: 1, qualities: [] };
const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 60, force: 35, endurance: 35, initiative: 35, agilite: 35, dexterite: 35, intelligence: 35, 'force-mentale': 35, sociabilite: 35 };

function enemyWith(over: Partial<Combatant>): Combatant {
  return combattantDeTest({
    id: 'e1', label: 'Arbalétrier', camp: 'ennemis', characteristics: CHARS, wounds: blessuresDeBase(10),
    advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], traits: [], engagedWith: [],
    size: 'moyenne', weapons: [CROSSBOW], items: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  });
}
function heroAt(x: number, y: number): Combatant {
  return combattantDeTest({
    id: 'h1', label: 'Héros', camp: 'groupe', characteristics: CHARS, wounds: blessuresDeBase(12),
    advantage: elanFixe(0), conditions: [], movement: 4, skills: [], talents: [], traits: [], engagedWith: [],
    pos: { x, y }, size: 'moyenne',
    weapons: [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] }],
    items: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  });
}

const hitResult: AttackResult = naitreLaTouche({
  attackerRoll: 40, netSL: 2, location: 'corps', damage: 5, woundsLost: 5,
  critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'gardee');

describe('#126 — Rechargement des ennemis (parité héros, LDB 62 l.331-333)', () => {
  it('(a) un ennemi fraîchement spawné avec une arme à Recharge démarre CHARGÉ (peut tirer au tour 1, pas de softlock)', () => {
    // L'armement de créature est en Traits (« À distance (Arbalète) +9 (60) », arg = id `arbalete` du
    // catalogue `trappings`) : l'Indice de Recharge est résolu par la Qualité du trapping au spawn.
    const arbalete = findTrappingById('arbalete')!;
    expect(qualityIndice({ qualities: arbalete.qualities, subType: arbalete.subType?.id }, 'recharge')).toBe(1);
    const e = spawnEnemy({ statblock: { name: 'Arbalétrier', char: { B: 10 }, traits: [{ id: 'a-distance', value: 9, arg: 'arbalete', range: 60 }] } as never }, 'e1', { x: 5, y: 5 }, sourceDeLaGraine);
    const rw = e.weapons.find((w) => w.type === 'distance')!;
    expect(rw.reload).toBe(1);
    expect(weaponLoaded(e, rw)).toBe(true);
    // Preuve « pas de softlock tour 1 » : l'IA choisit de TIRER (pas de reload), l'arme étant chargée.
    const scene = emptyScene('scene-test', 16, 16);
    const h = heroAt(1, 1);
    const input: EnemyTurnInput = { enemy: e, heroes: [h], scene, env: { blocked: new Set(['1,1']) }, movement: e.movement, manoeuvresSurSoiOffertes: [], spells: [] };
    expect(chooseEnemyAction(input).kind).toBe('tir');
  });

  // (3) applyAttackResult généralisé : tir ennemi à Recharge → déchargé (source unique héros+ennemi).
  it('(b) un ENNEMI qui tire avec une arme à Recharge se retrouve DÉCHARGÉ après le coup', () => {
    const enemy = enemyWith({ pos: { x: 5, y: 0 }, weapons: [{ ...CROSSBOW, uid: 'w-arb', loaded: true }] });
    const hero = heroAt(0, 0);
    const battle = {
      combatants: [enemy, hero], order: [enemy.id, hero.id], baseOrder: [enemy.id, hero.id],
      turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as BattleState;
    banc.setState({ battle, mode: 'battle' });
    applyAttackResult(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], hitResult, { suite: { passe: PASSE } });
    const e = banc.getState().battle!.combatants.find((c) => c.id === enemy.id)!;
    expect(rangedOf(e).loaded).toBe(false); // Recharge 1 → déchargé, exactement comme le héros
  });

  // (4) Dispatch IA `reload` INLINE : Test étendu de Projectiles, cumul de DR → restaure `loaded`.
  describe('(c) l\'action reload de l\'IA résout le Test étendu et restaure loaded', () => {
    /** Le tour de `enemy`, un héros en vue à (1, 1). */
    function auTourDeLArbaletrier(enemy: Combatant): void {
      const hero = heroAt(1, 1);
      const battle = {
        combatants: [enemy, hero], order: [enemy.id, hero.id], baseOrder: [enemy.id, hero.id],
        turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
        movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      } as unknown as BattleState;
      banc.setState({ battle, scene: emptyScene('scene-test', 16, 16), party: [], partyPos: { x: 0, y: 0 }, mode: 'battle' });
    }

    it('arme déchargée + cible en vue → reload accumule les DR et recharge (Indice 1 atteint)', () => {
      seedBattleRng(7); // 1er d100 = 2 → réussite franche (CT 60) → DR ≥ Indice 1
      const enemy = enemyWith({ pos: { x: 5, y: 5 }, weapons: [{ ...CROSSBOW, uid: 'w-arb', loaded: false, reloadProgress: 0 }] });
      auTourDeLArbaletrier(enemy); // le héros en vue et en portée, NON adjacent (pas de mêlée) → l'IA doit recharger

      runEnemyAI(banc.getState, banc.setState, enemy.id); // le reload INLINE est synchrone (avant advanceTurn différé)

      const e = banc.getState().battle!.combatants.find((c) => c.id === enemy.id)!;
      expect(rangedOf(e).loaded).toBe(true);        // Indice 1 atteint → rechargée
      expect(rangedOf(e).reloadProgress ?? 0).toBe(0); // cumul remis à zéro après complétion
      expect(banc.getState().battle!.acted).toBe(true); // recharger coûte l'Action
    });

    it('le tour sans fenêtre écrit son jet, puis l’entrée `etendu` de la recharge (le journal est sa seule surface, #4574)', () => {
      seedBattleRng(7);
      const enemy = enemyWith({ pos: { x: 5, y: 5 }, weapons: [{ ...CROSSBOW, uid: 'w-arb', loaded: false, reloadProgress: 0 }] });
      auTourDeLArbaletrier(enemy);

      runEnemyAI(banc.getState, banc.setState, enemy.id);

      const entrees = banc.getState().battle!.log.filter((x) => x.actorId === enemy.id && (x.entree.sorte === 'jet' || x.entree.sorte === 'etendu')).map((x) => x.entree);
      expect(entrees.map((x) => x.sorte)).toEqual(['jet', 'etendu']);
      expect(entrees[0]).toMatchObject({ camp: { nom: 'Arbalétrier', sujet: { teste: { characteristic: 'capacite-de-tir' } } } }); // sans Projectiles : LDB 09 l.44
      expect(entrees[1]).toMatchObject({ test: 'recharge', porteur: 'Arbalétrier', objet: 'Arbalète', cible: 1 });
    });

    // La munition se fixe au CHARGEMENT : la voie IA (dispatch INLINE, aucune fenêtre) pose la MÊME capture
    // que la voie joueur (l'étape `recharge` de la cascade) — un combattant piloté ne joue pas une autre règle que le même
    // combattant joué à la souris.
    it('le rechargement de l’IA CAPTURE la munition choisie (parité stricte avec la voie joueur)', () => {
      seedBattleRng(7);
      const enemy = enemyWith({
        pos: { x: 5, y: 5 },
        weapons: [{ ...CROSSBOW, uid: 'w-arb', subType: 'arbalete', loaded: false, reloadProgress: 0, ammoUid: 'am2' }],
        items: [
          { uid: 'am1', label: 'Carreau', kind: 'ammo', subType: 'arbalete', qty: 2, qualities: [], enc: 0, equipped: false },
          { uid: 'am2', label: 'Carreau perçant', kind: 'ammo', subType: 'arbalete', qty: 3, qualities: [], enc: 0, equipped: false },
        ] as never,
      });
      auTourDeLArbaletrier(enemy);

      runEnemyAI(banc.getState, banc.setState, enemy.id);

      const e = banc.getState().battle!.combatants.find((c) => c.id === enemy.id)!;
      expect(rangedOf(e).loaded).toBe(true);
      expect(rangedOf(e).loadedAmmoUid).toBe('am2'); // le coup chargé porte la munition CHOISIE, pas la 1re du sac
    });
  });
});
