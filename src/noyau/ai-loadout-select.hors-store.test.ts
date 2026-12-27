/**
 * `aiSelectLoadout` (combat/pieces), appelée de façon synchrone en tête de `runEnemyAI` : on lit le set actif
 * juste après l'appel. LDB 18 l.263
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { groupeVitrineDeScenario, idDuHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { scenario as embuscade } from '../scenes/test-scenarios/embuscade';
import { runEnemyAI } from './combat/enchainement';
import { applyOps } from '../engine/ops';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { loadoutSetSlot } from '../engine/items/lots';
import { draineEtapes } from './cascade.testkit';

const CAT = catalogueDuBanc();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const embuscadeConstruit = embuscade.construire(idsDeTest, CAT);

describe('IA — sélection de loadout tir/mêlée (Chasseur fronde)', () => {
  function setup() {
    banc.setState({ party: groupeVitrineDeScenario(idsDeTest) });
    banc.getState().lancerLaScene(embuscadeConstruit.scene);
    banc.getState().lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
    draineEtapes(banc.getState);
    banc.getState().fenetreValider('debutDuRound');
    const b = banc.getState().battle!;
    const ael = b.combatants.find((c) => c.id === idDuHerosDeScenario('chasseur'))!; // chasseur (fronde + arme simple)
    // Héros AUTO (cf. en-tête) : `runEnemyAI` ne joue QUE des combattants `aiDriven` — pour un héros,
    // c'est le drapeau `aiControlled` (ou l'Auto-combat). Sans lui, la fixture ferait jouer par l'IA un
    // héros piloté à la main, situation qu'aucun chemin réel ne produit (`maybeRunEnemyTurn`).
    ael.aiControlled = true;
    // donne le tour au Chasseur
    banc.setState({ battle: { ...b, order: [ael.id, ...b.order.filter((id) => id !== ael.id)], turn: 0, action: null } });
    return ael.id;
  }
  const weaponsOf = (id: string) => (banc.getState().battle!.combatants.find((c) => c.id === id)!.weapons ?? []).map((w) => w.type);

  it('aucun adversaire au contact → dégaine son arme À DISTANCE (la fronde), pas l’arme simple', () => {
    const id = setup();
    // état initial : loadout mêlée actif (arme simple)
    expect(weaponsOf(id)).toContain('melee');
    expect(weaponsOf(id)).not.toContain('distance');
    runEnemyAI(banc.getState, banc.setState, id); // switch SYNCHRONE en tête
    const ranged = banc.getState().battle!.combatants.find((c) => c.id === id)!.weapons!.find((w) => w.type === 'distance');
    expect(ranged?.label).toMatch(/fronde/i); // a dégainé la fronde
  });

  it('un adversaire au CONTACT → garde/dégaine son arme de MÊLÉE (ne dégaine pas la fronde au corps à corps)', () => {
    const id = setup();
    // colle un ennemi adjacent au Chasseur
    const b = banc.getState().battle!;
    const ael = b.combatants.find((c) => c.id === id)!;
    const foe = b.combatants.find((c) => c.kind === 'ennemi' && !c.dead)!;
    foe.pos = { x: ael.pos!.x + 1, y: ael.pos!.y };
    banc.setState({ battle: { ...b } });
    runEnemyAI(banc.getState, banc.setState, id);
    const w = banc.getState().battle!.combatants.find((c) => c.id === id)!.weapons!;
    expect(w.some((x) => x.type === 'melee')).toBe(true); // arme de mêlée disponible au contact
    expect(w.find((x) => x.type === 'distance')).toBeUndefined(); // pas la fronde au corps à corps
  });

  it('set de tir à deux mains, main qui interdit les deux mains, hors contact → ne lève pas et garde la mêlée', () => {
    const id = setup();
    const ael = banc.getState().battle!.combatants.find((c) => c.id === id)!;
    const arbalete = itemFromTrappingById('arbalete', idsDeTest, undefined, undefined, CAT)!;
    ael.items = [...(ael.items ?? []), arbalete];
    const setDeTir = ael.loadouts!.find((lo) => lo.id !== ael.activeLoadoutId)!;
    loadoutSetSlot(ael, setDeTir.id, 'main', arbalete.uid, CAT);
    applyOps(ael, [{ op: 'maxWeaponHands', hands: 1 }], { auteurId: null, idNeuf: idsDeTest, label: 'Bras blessé' });
    expect(() => runEnemyAI(banc.getState, banc.setState, id)).not.toThrow();
    expect(weaponsOf(id)).toContain('melee');
    expect(weaponsOf(id)).not.toContain('distance');
  });

  it.each([['sigmar', true], ['shallya', false]] as const)('bénit de %s, hors contact : prend sa fronde, %s (LDB 40 l.25-31)', (spec, prise) => {
    const id = setup();
    const ael = banc.getState().battle!.combatants.find((c) => c.id === id)!;
    ael.talents = [...ael.talents, { talentId: 'beni', spec, times: 1 }];
    runEnemyAI(banc.getState, banc.setState, id);
    expect([weaponsOf(id).includes('distance'), banc.getState().battle!.combatants.find((c) => c.id === id)!.sinPoints ?? 0]).toEqual([prise, 0]);
  });

  it('arme de tir refusée faute de Spécialisation → garde la mêlée ; déchargée → la dégaine pour la recharger (LDB 62 l.180, l.335)', () => {
    const sansSpe = setup();
    const ael = banc.getState().battle!.combatants.find((c) => c.id === sansSpe)!;
    ael.skills = ael.skills.filter((s) => s.id !== 'projectiles');
    runEnemyAI(banc.getState, banc.setState, sansSpe);
    expect(weaponsOf(sansSpe)).toContain('melee');
    expect(weaponsOf(sansSpe)).not.toContain('distance');

    banc = ouvrirLeBanc();
    const decharge = setup();
    const porteur = banc.getState().battle!.combatants.find((c) => c.id === decharge)!;
    const arbalete = itemFromTrappingById('arbalete', idsDeTest, undefined, undefined, CAT)!;
    porteur.items = [...(porteur.items ?? []), arbalete];
    porteur.skills = [...porteur.skills, { id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 10 }];
    loadoutSetSlot(porteur, porteur.loadouts!.find((lo) => lo.id !== porteur.activeLoadoutId)!.id, 'main', arbalete.uid, CAT);
    runEnemyAI(banc.getState, banc.setState, decharge);
    expect(weaponsOf(decharge)).toContain('distance');
  });
});
