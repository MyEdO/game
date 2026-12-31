/**
 * PROBE — Hurlement fantomatique (LDB 85, `defense:'resist'`) sur un héros MANUEL : le « Test de
 * Résistance ou Brisé » est un nœud Flow `test` dans `def.effects` (maneuvers.json), routé par
 * `routeTriggeredTest` → étape de cascade `testDeclenche` INFLUENÇABLE. VÉRIFIE que le chemin RÉEL (attaque
 * gratuite IA → `aiCreatureFreeAttacks`) : (1) ouvre l'étape influençable (Brisé DIFFÉRÉ), (2) SUSPEND
 * le tour, (3) reprend proprement à la fermeture (pas de double, pas d'orphelin).
 */
import { projeterLesEtats } from '../engine/conditions';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { aiCreatureFreeAttacks } from './combat/vueIA';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';

import { avanceJusquAuGenre, draineCascade } from './cascade.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { defensePosee } from './defenseReactive.testkit';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

describe('Hurlement fantomatique — Test de Résistance influençable (héros manuel)', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingCascade: null }); });

  function setup() {
    const H1 = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H1', seed: 1 });
    const H2 = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H2', seed: 2 });
    banc.setState({ party: [H1, H2] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    banc.getState().ensemencerLeTirage(2);
    const b = banc.getState().battle!;
    const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
    enemies.slice(1).forEach((e) => (e.dead = true));
    const E = enemies[0];
    E.traits = [{ id: 'hurlement-fantomatique' }]; poserLElan(E, 4); E.characteristics.initiative = 40; // portée 20 m
    E.pos = { x: 5, y: 5 };
    for (const h of b.combatants.filter((c) => c.camp === 'groupe')) {
      poserLesBlessures(h, blessuresDeBase(40, 40, h));
      h.characteristics.endurance = 1; // Résistance minime → échec quasi certain → Brisé attendu sur validation
      h.skills = h.skills.filter((s) => s.id !== 'resistance');
      projeterLesEtats(h, []);
    }
    b.combatants.find((c) => c.label === 'H1')!.pos = { x: 6, y: 5 };
    b.combatants.find((c) => c.label === 'H2')!.pos = { x: 5, y: 6 };
    banc.setState({ battle: { ...b, turn: b.order.indexOf(E.id), acted: true } });
    return { E };
  }

  it('ouvre une cascade de Test de Résistance INFLUENÇABLE, SUSPEND le tour, Brisé DIFFÉRÉ', () => {
    const { E } = setup();
    const suspended = aiCreatureFreeAttacks(banc.getState, E);

    // (2) le tour SUSPEND (une cascade est ouverte → l'appelant ne doit pas avancer).
    expect(suspended, 'le Hurlement ouvre un Test de Résistance influençable → le tour DOIT suspendre').toBe(true);
    avanceJusquAuGenre(banc.getState, 'testDeclenche');
    const p = banc.getState().pendingCascade;
    expect(p, 'une cascade de Test de Résistance doit être ouverte').toBeTruthy();
    expect(p!.purpose).toBe('combat');
    // (1) étapes `testDeclenche` influençables (Résistance), non encore lancées (result falsy).
    const tt = p!.participants.filter((s) => s.kind === 'testDeclenche');
    expect(tt.length, 'une étape de Résistance influençable par héros vivant').toBeGreaterThanOrEqual(1);
    for (const s of tt) { expect(s.result).toBeFalsy(); expect(s.target).toBeGreaterThan(0); }
    // Brisé DIFFÉRÉ : aucun héros n'est encore Brisé (les 1d10 auto sont appliqués, pas le Brisé).
    const live = () => banc.getState().battle!.combatants;
    for (const h of live().filter((c) => c.camp === 'groupe')) {
      expect(h.conditions.some((c) => c.id === 'brise'), `${h.label} ne doit PAS être Brisé avant validation`).toBe(false);
    }

    // Drive la cascade : chaque étape (Résistance ratée) → Brisé à la validation.
    draineCascade(banc.getState, 20);
    // (3) reprise propre : cascade fermée (pas d'orphelin).
    expect(banc.getState().pendingCascade, 'la cascade doit se fermer proprement').toBeNull();
    // Brisé appliqué sur échec de Résistance + Assourdi (continuation `after`).
    const brise = live().filter((c) => c.camp === 'groupe' && c.conditions.some((x) => x.id === 'brise'));
    expect(brise.length, 'Résistance ratée → Brisé appliqué à la validation').toBeGreaterThanOrEqual(1);
  });

  it('après l’ATTAQUE PRINCIPALE : le Hurlement gratuit APPEND ses Tests DERRIÈRE l’étape défense — le curseur AVANCE (anti soft-lock)', () => {
    // Séquence PRODUCTION : attaque de mêlée (étape `jetDeDefense` résolue) → `jetValider('cascade')` →
    // `aiCreatureFreeAttacks` → Hurlement gratuit → son nœud `test` APPEND des `testDeclenche` DERRIÈRE
    // la défense.
    const { E } = setup();
    const b = banc.getState().battle!;
    const H1 = b.combatants.find((c) => c.label === 'H1')!;
    E.pos = { x: 6, y: 5 }; // adjacent à H1 (attaque de mêlée)
    // La défense de l'attaque principale est jetée et perdue, sans double : la créature garde ses Avantages. On la
    // valide, et la reprise déclenche le Hurlement gratuit.
    banc.setState({
      battle: { ...b, acted: true },
      ...defensePosee({
        attackerId: E.id, defenderId: H1.id, weapon: E.weapons[0], location: null,
        atk: { roll: 35, target: 40, base: 40, success: verdictFixe(true), sl: drFixe(1), isDouble: false },
        mode: 'esquive', suite: { mode: 'machine', coup: { passe: PASSE } },
      }, { roll: 56, target: 40, success: verdictFixe(false), sl: drFixe(-1) }),
    });
    banc.getState().jetValider('cascade');

    avanceJusquAuGenre(banc.getState, 'testDeclenche');
    const p = banc.getState().pendingCascade;
    expect(p, 'le Hurlement gratuit doit ouvrir/étendre une cascade').toBeTruthy();
    expect(defenseEnCours(banc.getState()), 'la défense principale est résolue').toBeNull();
    // ANTI SOFT-LOCK : le curseur n'est PAS resté sur l'étape défense résolue.
    const cur = p!.participants[p!.cursor];
    expect(cur?.kind, 'le curseur pointe une étape RÉSOLUBLE (Test de Résistance influençable)').toBe('testDeclenche');
    expect(cur?.result, 'Test de Résistance non encore lancé (influençable)').toBeFalsy();
    // La cascade porte bien le tag de reprise du tour de la créature.
    expect(p!.maneuverResume?.attackerId).toBe(E.id);
  });
});
