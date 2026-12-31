import { poserLElan } from '../engine/elan';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { draineCascade } from './cascade.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { statblockToCombatant } from './monde/spawn';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { engage } from '../engine/engagement';
import { avecRencontres } from './monde/encounterAuthoring';
import { testScene } from '../scenes/scene.testkit';
import type { Scene } from './monde/scene';
import { initialNet } from './etat';
import type { CustomStatblock } from '../engine/statblock';
import type { Weapon } from '../engine/types';
import { ligneDe } from '../engine/modLine.testkit';
import { faitDePerte } from '../engine/journal.testkit';
import { refLabel } from '../data';
import { sourceDeLaGraine } from './rollSeam';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// Nuée — Trait Nuée (LDB 85 l.251-253).
const bow: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] };

describe('Nuée — Trait Nuée (LDB 85 l.251-253)', () => {
  it('build au spawn : ×5 PB, +10 CC, immunité Psychologie, flag swarm', () => {
    const c = statblockToCombatant({ type: 'statblock', label: 'Nuée de rats', char: { 'capacite-de-combat': 35, force: 30, endurance: 30, B: 5 }, traits: [{ id: 'nuee' }, { id: 'taille', arg: 'Petite' }] }, 'x', sourceDeLaGraine, { x: 0, y: 0 });
    expect(c.swarm).toBe(true);
    expect(c.psychImmune).toBe(true);
    expect(c.wounds.max).toBe(25); // 5 × 5 (PB d'une créature type)
    expect(c.characteristics['capacite-de-combat']).toBe(45); // 35 + 10
  });

  it('sans le trait : ni swarm ni ×5', () => {
    const c = statblockToCombatant({ type: 'statblock', label: 'Rat', char: { 'capacite-de-combat': 35, B: 5 }, traits: [{ id: 'taille', arg: 'Petite' }] }, 'x', sourceDeLaGraine, { x: 0, y: 0 });
    expect(c.swarm).toBeUndefined();
    expect(c.wounds.max).toBe(5);
    expect(c.characteristics['capacite-de-combat']).toBe(35);
  });

  it('+40 au tir CONTRE une nuée, et la Taille de la cible est ignorée', () => {
    const swarm = statblockToCombatant({ type: 'statblock', label: 'Nuée', char: { B: 5 }, traits: [{ id: 'nuee' }, { id: 'taille', arg: 'Petite' }] }, 's', sourceDeLaGraine, { x: 0, y: 0 });
    const shooter = statblockToCombatant({ type: 'statblock', label: 'Tireur', char: {} }, 't', sourceDeLaGraine, { x: 5, y: 0 });
    const mods = attackModifiers(shooter, swarm, bow, { kind: 'distance' }).mods;
    expect(mods).toContainEqual({ label: refLabel('traits', { id: 'nuee' }), value: 40, famille: 'circonstance', ref: { category: 'traits', id: 'nuee' } }); // LDB 85 l.253
    expect(ligneDe(mods, refDeRegle('taille-cible-au-tir'))).toBeUndefined(); // Taille ignorée (l.253)
  });
});

/**
 * Volet SCÈNE : la Nuée d'un statbloc d'AUTEUR (`SceneEntity.statblock`) enrôlée dans une rencontre,
 * spawnée par `lancerLeCombat`, puis jouée par le noyau — build, perte de 1 PB par Round aux Engagés,
 * départ libre d'un Engagement (LDB 85 l.251-253). Scène CONSTRUITE pour ce banc.
 */
const ENC_NUEE = 'enc-nuee';
/** Points de Blessure d'UNE créature type composant la nuée, et sa CC de base : les attendus en DÉRIVENT. */
const PB_UNITE = 5;
const CC_UNITE = 35;

function nueeStatblock(avecTrait: boolean): CustomStatblock {
  return {
    type: 'statblock',
    label: 'Nuée de rats',
    char: { 'capacite-de-combat': CC_UNITE, force: 30, endurance: 30, B: PB_UNITE },
    traits: [...(avecTrait ? [{ id: 'nuee' }] : []), { id: 'taille', arg: 'Petite' }],
  };
}

/** Scène : départ du groupe + la Nuée (statbloc d'auteur) + un mutant TÉMOIN, Engagé avec le héros
 *  mais jamais avec la Nuée. */
function nueeScene(avecTrait = true): { scene: Scene; nueeId: string; temoinId: string } {
  const decor = testScene();
  const scene = avecRencontres({
    ...decor,
    id: 'test-nuee',
    entities: decor.entities.filter((e) => e.kind === 'heroStart'),
  }, [{
    id: ENC_NUEE,
    enemies: [
      { statblock: nueeStatblock(avecTrait), pos: { x: 16, y: 11 } },
      { creature: { id: 'mutant' }, pos: { x: 19, y: 13 } },
    ],
  }]);
  const [nuee, temoin] = scene.encounters[0].members!;
  return { scene, nueeId: nuee.entityId.id, temoinId: temoin.entityId.id };
}

function startNuee(scene: Scene) {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero], battle: null });
  banc.getState().lancerLaScene(scene);
  banc.getState().lancerLeCombat(ENC_NUEE);
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner(); // les tours d'IA du Round sont différés : ce banc ne joue que ses propres gestes
  return { battle: banc.getState().battle!, heroId: hero.id };
}

/** Franchit le Round par le geste de fin de tour, depuis le dernier index de l'ordre. */
function franchirLeRound(battle: ReturnType<typeof startNuee>['battle']) {
  banc.setState({ battle: { ...battle, turn: battle.order.length - 1, action: null, acted: false, movementUsed: 0 } });
  advanceTurn(banc.getState, banc.setState);
  return banc.getState().battle!;
}

describe('Nuée AUTHORÉE en scène — spawn et Round joués par le store (LDB 85 l.251-253)', () => {
  const netInitial = initialNet();
  beforeEach(() => { banc.setState({ battle: null, net: netInitial }); });

  it('statbloc d’AUTEUR : le spawn de scène applique le build de Nuée (×5 PB, +10 CC, Psychologie ignorée)', () => {
    const { scene, nueeId } = nueeScene();
    const { battle } = startNuee(scene);

    const nuee = battle.combatants.find((c) => c.id === nueeId)!;
    expect(nuee.swarm).toBe(true);
    expect(nuee.psychImmune).toBe(true);
    expect(nuee.wounds.max).toBe(PB_UNITE * 5);
    expect(nuee.characteristics['capacite-de-combat']).toBe(CC_UNITE + 10);
  });

  it('fin de Round : l’Engagé de la Nuée perd 1 PB, l’Engagé d’AUTRE CHOSE garde les siens', () => {
    const { scene, nueeId, temoinId } = nueeScene();
    const { battle, heroId } = startNuee(scene);

    const nuee = battle.combatants.find((c) => c.id === nueeId)!;
    const hero = battle.combatants.find((c) => c.id === heroId)!;
    const temoin = battle.combatants.find((c) => c.id === temoinId)!;
    engage(hero, nuee);
    engage(temoin, hero); // Engagé, mais avec le héros — pas avec la Nuée
    const pvHero = hero.wounds.current;
    const pvTemoin = temoin.wounds.current;
    const round = battle.round;

    const apres = franchirLeRound(battle);

    expect(apres.round).toBe(round + 1);
    expect(apres.combatants.find((c) => c.id === heroId)!.wounds.current).toBe(pvHero - 1);
    expect(apres.combatants.find((c) => c.id === temoinId)!.wounds.current).toBe(pvTemoin);
  });

  it.each([[1, 0], [0, 1]] as const)('fin de Round : l’Engagé à %i Blessure compte %i Blessure critique (LDB 18 l.17)', (restantes, attendu) => {
    const { scene, nueeId } = nueeScene();
    const { battle, heroId } = startNuee(scene);
    const hero = battle.combatants.find((c) => c.id === heroId)!;
    engage(hero, battle.combatants.find((c) => c.id === nueeId)!);
    poserLesBlessures(hero, { ...hero.wounds, current: restantes });

    franchirLeRound(battle);
    draineCascade(banc.getState);

    expect(banc.getState().battle!.combatants.find((c) => c.id === heroId)!.criticalWounds ?? 0).toBe(attendu);
  });

  it('fin de Round : la perte de l’Engagé et l’Avantage qu’elle emporte vont au journal de combat (LDB 85 l.253 ; LDB 14 l.217)', () => {
    const { scene, nueeId } = nueeScene();
    const { battle, heroId } = startNuee(scene);
    const hero = battle.combatants.find((c) => c.id === heroId)!;
    engage(hero, battle.combatants.find((c) => c.id === nueeId)!);
    poserLElan(hero, 3);
    hero.gainedAdvThisRound = true; // aucun Avantage perdu par l'usure du Round
    const avant = battle.log.length;

    const apres = franchirLeRound(battle);

    expect(apres.log.slice(avant).filter((l) => l.entree.sorte === 'fait' && l.entree.fait.cible === heroId).map((l) => [l.kind, l.entree.sorte === 'fait' && l.entree.fait])).toEqual([
      ['degats', faitDePerte(heroId, 1, 'sans')],
      ['degats', { genre: 'avantage', unite: 'avantage', cible: heroId, camp: 'groupe', valeur: -3, total: 0 }],
    ]);
  });

  it('même scène SANS le Trait : le spawn ne pose pas `swarm`, et l’Engagé ne perd rien à la fin du Round', () => {
    const { scene, nueeId } = nueeScene(false);
    const { battle, heroId } = startNuee(scene);

    const amas = battle.combatants.find((c) => c.id === nueeId)!;
    const hero = battle.combatants.find((c) => c.id === heroId)!;
    expect(amas.swarm).toBeUndefined();
    expect(amas.wounds.max).toBe(PB_UNITE);
    engage(hero, amas);
    const pvHero = hero.wounds.current;

    const apres = franchirLeRound(battle);

    expect(apres.combatants.find((c) => c.id === heroId)!.wounds.current).toBe(pvHero);
  });

  it('la Nuée quitte un Engagement SANS Test, liens levés et déplacement rouvert', () => {
    // Volet joué par la porte JOUEUR (`rompreLEngagement`) : la Nuée ENNEMIE se pilote sous un siège MJ
    // (`net.gmSeat`, `conduitParLeSiegeDuMonde` et `seatOwns`, `sieges.ts`). L'IA, elle, ne joue PAS ce volet : `src/noyau/monde/ai.ts`
    // n'appelle jamais `startDisengage` — ticket ouvert par l'orchestratrice (#1718).
    const { scene, nueeId } = nueeScene();
    const { battle, heroId } = startNuee(scene);
    banc.setState({ net: { ...banc.getState().net, gmSeat: 0 } }); // « contrôle des ennemis » en solo

    const nuee = battle.combatants.find((c) => c.id === nueeId)!;
    const hero = battle.combatants.find((c) => c.id === heroId)!;
    engage(nuee, hero);
    donnerUnTourNeuf(banc, nueeId);

    banc.getState().rompreLEngagement();

    const st = banc.getState();
    expect(st.pendingCascade).toBeNull(); // aucun Test opposé d'Esquive, aucun menu
    expect(st.battle!.combatants.find((c) => c.id === nueeId)!.engagedWith).toEqual([]);
    expect(st.battle!.combatants.find((c) => c.id === heroId)!.engagedWith ?? []).not.toContain(nueeId);
    expect(st.battle!.reachable.size).toBeGreaterThan(0); // le déplacement est rouvert
  });
});
