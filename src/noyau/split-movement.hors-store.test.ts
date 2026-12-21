import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { sceneMetresPerTile } from '../geometry/grid';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { movementRemaining, refusDuMouvement } from './mount';
import { computeMoveReach, attackPlan } from './combatFlow';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { effectiveMovement } from '../engine/encumbrance';
import { ACTION_GATES } from './actionRegistry';
import { humanizeRefus } from './codex/humanize';
import { nomDe } from '../engine/nom';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Règle maison (LDB 15-Déplacement MUET sur le fractionnement) : le joueur peut DÉCOMPOSER son Mouvement
 * du Tour, MAIS le Mouvement ne s'entrelace pas avec l'Action. Séquences permises : `Mouvement* puis Action`
 * OU `Action puis Mouvement*`. INTERDIT : `Mouvement → Action → Mouvement`. (Ex. : bouger pour repérer les
 * adversaires puis faire demi-tour reste possible, tant qu'aucune Action n'a lieu entre les deux segments.)
 * La Charge est une action COMBINÉE non décomposable (Mouvement + attaque, LDB 15 l.35-37) : plein Mouvement.
 */
describe('Mouvement décomposable', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingAttack: null });
  });

  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    // Éloigne tous les ennemis pour libérer la grille autour du héros (couloir y=10 libre, cf. tests Charge).
    let i = 0;
    for (const e of b.combatants.filter((c) => c.kind === 'ennemi')) e.pos = { x: 20 + i++, y: 20 };
    H.pos = { x: 6, y: 10 };
    const turn = b.order.indexOf(H.id);
    banc.setState({ battle: { ...b, turn, action: null, acted: false, movementUsed: 0, movedPreAction: false } });
    return { H };
  }

  /** Première case du `reachable` exactement à distance `d` (robuste à la géométrie de la scène). */
  function pickAtDist(reach: Map<string, number>, d: number): { x: number; y: number } {
    for (const [k, v] of reach) if (v === d) { const [x, y] = k.split(',').map(Number); return { x, y }; }
    throw new Error(`aucune case atteignable à distance ${d}`);
  }

  it('deux segments de Mouvement avant l’Action : Mvt 2 → Mvt 2 (total = Marche)', () => {
    const { H } = setup();
    const M = effectiveMovement(H);
    const dest1 = pickAtDist(computeMoveReach(banc.getState), 2);
    banc.getState().cliquerLaCase(dest1, undefined, { confirm: true });
    let st = banc.getState();
    let h = st.battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.pos).toEqual(dest1);
    expect(st.battle!.movementUsed).toBe(2);
    expect(movementRemaining(st.battle!, h, sceneMetresPerTile(banc.getState().scene))).toBe(M - 2);
    // 2e segment encore disponible (aucune Action entre-temps)
    const reach2 = computeMoveReach(banc.getState);
    expect(reach2.size).toBeGreaterThan(0);
    const dest2 = pickAtDist(reach2, 2);
    banc.getState().cliquerLaCase(dest2, undefined, { confirm: true });
    st = banc.getState();
    h = st.battle!.combatants.find((c) => c.id === H.id)!;
    expect(st.battle!.movementUsed).toBe(4);
    expect(movementRemaining(st.battle!, h, sceneMetresPerTile(banc.getState().scene))).toBe(0);
  });

  it('Action PUIS Mouvement (décomposable) : agir d’abord n’empêche pas de bouger ensuite', () => {
    const { H } = setup();
    const M = effectiveMovement(H);
    // L'Action est prise EN PREMIER (movementUsed reste 0 → movedPreAction faux).
    banc.setState({ battle: { ...banc.getState().battle!, acted: true } });
    let h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(refusDuMouvement(banc.getState().battle!, h, sceneMetresPerTile(banc.getState().scene))).toBeNull();
    // 1er segment post-Action
    const reach1 = computeMoveReach(banc.getState);
    expect(reach1.size).toBeGreaterThan(0);
    const dest1 = pickAtDist(reach1, 1);
    banc.getState().cliquerLaCase(dest1, undefined, { confirm: true });
    expect(banc.getState().battle!.movementUsed).toBe(1);
    // 2e segment post-Action encore permis (Action puis Mouvement*, pas de M-A-M)
    const st = banc.getState();
    expect(computeMoveReach(banc.getState).size).toBeGreaterThan(0);
    h = st.battle!.combatants.find((c) => c.id === H.id)!;
    expect(movementRemaining(st.battle!, h, sceneMetresPerTile(banc.getState().scene))).toBe(M - 1);
  });

  it('INTERDIT : Mouvement → Action → Mouvement (l’Action scelle le Mouvement déjà entamé)', () => {
    const { H } = setup();
    // 1er Mouvement (avant l'Action) → marque movedPreAction
    const dest1 = pickAtDist(computeMoveReach(banc.getState), 1);
    banc.getState().cliquerLaCase(dest1, undefined, { confirm: true });
    expect(banc.getState().battle!.movedPreAction).toBe(true);
    expect(banc.getState().battle!.movementUsed).toBe(1);
    // L'Action est prise (p. ex. attaque résolue).
    banc.setState({ battle: { ...banc.getState().battle!, acted: true } });
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(refusDuMouvement(banc.getState().battle!, h, sceneMetresPerTile(banc.getState().scene))).toBe('mouvementEntrelace'); // plus de Mouvement après l'Action
    // plus aucune case proposée
    expect(computeMoveReach(banc.getState).size).toBe(0);
    // un clic de case ne déplace pas
    const before = banc.getState().battle!.combatants.find((c) => c.id === H.id)!.pos;
    banc.getState().cliquerLaCase({ x: before!.x + 1, y: before!.y }, undefined, { confirm: true });
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual(before);    const entrelace = humanizeRefus({ motif: 'mouvementEntrelace', qui: nomDe(h) });
    expect(banc.getState().refus?.texte, 'le clic-sol dit le Mouvement entrelacé').toBe(entrelace);
    const { battle, scene, gameTime } = banc.getState();
    expect(ACTION_GATES['mouvement-restant']({ active: h, battle: battle!, scene, gameTime })).toEqual({ ok: false, reason: entrelace });
  });

  it('Mouvement épuisé : plus aucune case proposée', () => {
    const { H } = setup();
    const M = effectiveMovement(H);
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: M } });
    expect(computeMoveReach(banc.getState).size).toBe(0);
    const { battle, scene, gameTime } = banc.getState();
    const h = battle!.combatants.find((c) => c.id === H.id)!;
    expect(ACTION_GATES['mouvement-restant']({ active: h, battle: battle!, scene, gameTime }))
      .toEqual({ ok: false, reason: humanizeRefus({ motif: 'mouvementEpuise', qui: nomDe(h) }) });
  });

  it('le passage au Tour suivant réinitialise le Mouvement consommé et movedPreAction', () => {
    try {
      setup();
      // Économie de tour ENTAMÉE (Mouvement consommé, Mvt pré-Action, Action jouée) : sans elle, le
      // reset du tour suivant serait indistinguable de l'état de départ.
      banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 3, movedPreAction: true, acted: true } });
      banc.getState().terminerLeTour(); // passe au combattant suivant (reset de son économie de tour)
      const st = banc.getState();
      expect(st.battle!.movementUsed).toBe(0);
      expect(st.battle!.movedPreAction).toBe(false);
    } finally {
      banc.abandonner();
    }
  });

  it('Charge : exige le plein Mouvement — moveAttack après un Mvt partiel, charge à movementUsed 0', () => {
    const { H } = setup();
    const st0 = banc.getState();
    const h = st0.battle!.combatants.find((c) => c.id === H.id)!;
    const e = st0.battle!.combatants.find((c) => c.kind === 'ennemi')!;
    e.pos = { x: h.pos!.x + 3, y: h.pos!.y };
    // Après un Mouvement partiel, le plan n'est PAS une Charge (rejoindre-et-attaquer, sans bonus).
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 1, action: null } });
    expect(attackPlan(banc.getState, h, e).kind).toBe('deplacementEtAttaque');
    // Au plein Mouvement, le plan est une Charge (manœuvre pleine, portée de Course).
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 0, action: null } });
    expect(attackPlan(banc.getState, h, e).kind).toBe('charge');
  });
});
