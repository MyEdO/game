/**
 * Routage des révélations témoin (arbitrage 2026-06-11, spec coop §4bis) : une modale ne
 * s'affiche que si un HÉROS est concerné (il subit ou inflige) — un Coup Critique purement
 * ennemi↔ennemi reste au journal/bandeau.
 */
import { projeterLesEtats } from '../engine/conditions';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { type EntreeDuJournal } from '../engine/journal';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCriticalToTarget } from './combat/critique';
import { advanceTurn } from './combat/passageDuTour';
import { createHero } from '../engine/character';
import { seedBattleRng } from './battleRng';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { critiqueAuDe } from '../engine/critical.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const mkEnemy = (id: string): Combatant =>
  (blessuresSurLeProfil({
    id, name: id, camp: 'ennemis', size: 'moyenne',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), conditions: [], skills: [], talents: [], items: [],
    weapons: [], armour: {}, advantage: elanFixe(0), traits: [], bodyShape: 'humanoide',
  })) as unknown as Combatant;

/** Le combat où tombent ces Critiques : `pushReveal` n'en lit que la présence. */
const COMBAT = { combatants: [], order: [], turn: 0, round: 1, log: [], over: null } as never;

describe('routage des révélations (spec coop §4bis)', () => {
  beforeEach(() => { seedBattleRng(7); banc.setState({ battle: COMBAT }); });

  it('Critique ennemi↔ennemi → AUCUNE modale (journal seul)', () => {
    const log: EntreeDuJournal[] = [];
    applyCriticalToTarget(mkEnemy('e1'), 'corps', 0, log, banc.setState,
      { prerolled: critiqueAuDe(mkEnemy('e1'), 'corps', 20), ctx: { attackerId: 'e2', attackerKind: 'ennemis' }, get: banc.getState });
    expect(banc.getState().pendingCascade).toBeNull();
    expect(log.length).toBeGreaterThan(0); // le détail vit dans le journal
  });

  it('un HÉROS inflige le Critique à un ennemi → séquence inline', () => {
    const log: EntreeDuJournal[] = [];
    applyCriticalToTarget(mkEnemy('e1'), 'corps', 0, log, banc.setState,
      { prerolled: critiqueAuDe(mkEnemy('e1'), 'corps', 20), ctx: { attackerId: 'h1', attackerKind: 'groupe' }, get: banc.getState });
    const crit = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'critique');
    expect(crit).toBeTruthy();
  });

  it('un HÉROS subit le Critique → séquence inline', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 3 });
    const log: EntreeDuJournal[] = [];
    applyCriticalToTarget(hero, 'corps', 0, log, banc.setState,
      { prerolled: critiqueAuDe(hero, 'corps', 20), ctx: { attackerId: 'e1', attackerKind: 'ennemis' }, get: banc.getState });
    const crit = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'critique');
    expect(crit).toBeTruthy();
  });
});

describe('entretien de fin de Round — partition héros/ennemis (spec coop §4bis)', () => {
  beforeEach(() => {
    seedBattleRng(7);
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
  });

  const crossRound = () => {
    const st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.id.startsWith('hero') || c.camp === 'groupe')!;
    banc.setState({
      battle: { ...st.battle!, order: [H.id], turn: 0, action: null, movementUsed: 0, movedPreAction: false, acted: false },
      pendingRoundStart: null,
    });
    advanceTurn(banc.getState, banc.setState); // seul dans l'ordre → franchit le Round
    banc.avancer(3000);
  };

  it('États récurrents ENNEMIS seuls → pas de modale, mais le journal de combat les porte', () => {
    const st = banc.getState();
    for (const c of st.battle!.combatants) if (c.camp === 'ennemis') projeterLesEtats(c, [...c.conditions, { id: 'hemorragique', value: 1 }]);
    crossRound();
    const steps = (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'round');
    expect(steps).toHaveLength(0);
    // Dégâts d'Hémorragique data-driven (effects onRoundEnd → wounds) : le journal porte le fait de Blessures.
    expect(banc.getState().battle!.log.some((e) => e.entree.sorte === 'fait' && e.entree.fait.genre === 'blessures' && e.entree.fait.valeur < 0)).toBe(true);
  });

  it('État récurrent sur un HÉROS → modale de Round avec SA ligne, sans les lignes ennemies', () => {
    const st = banc.getState();
    const H = st.battle!.combatants.find((c) => c.camp === 'groupe')!;
    projeterLesEtats(H, [...H.conditions, { id: 'hemorragique', value: 1 }]);
    for (const c of st.battle!.combatants) if (c.camp === 'ennemis') projeterLesEtats(c, [...c.conditions, { id: 'hemorragique', value: 1 }]);
    crossRound();
    const reveal = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'round')?.reveal;
    expect(reveal).toBeTruthy();
    const deH = (l: EntreeDuJournal) => l.sorte === 'fait' && l.fait.cible === H.id;
    expect(reveal!.lines.some(deH)).toBe(true);
    expect(reveal!.lines.every(deH)).toBe(true);
  });
});
