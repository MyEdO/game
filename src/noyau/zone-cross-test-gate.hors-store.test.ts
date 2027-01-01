/**
 * #500 — Test à la traversée de zone (`BattleZone.onCross`). Forêt d'épines (LDB 48 l.745) :
 * « quiconque tente de traverser la zone à pied sans posséder le Talent Magie des Arcanes (Vie) doit
 * réussir un Test d'Agilité Difficile (-20). Un échec signifie qu'il gagne 1 État Hémorragique et un
 * État Empêtré, qui utilise votre Force Mentale pour sa Force. » Exécution RUNTIME (complète le test
 * data-only `l11-sorts-zones.hors-store.test.ts`, ba77a269) : héros manuel → cascade influençable ; exemption par
 * Talent → aucun jet ; IA/auto → jet inline journalisé (jamais silencieux).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyZoneCrossings } from './combatPlacement';
import type { BattleZone } from './monde/zones';
import { traverseeGardee } from './monde/zones.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { seedBattleRng } from './battleRng';
import { hasCondition } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import type { Combatant } from '../engine/types';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const CROSS_TEST_ZONE: BattleZone = {
  // `source` = l'ENTITÉ qui a posé la zone, comme `placeZoneFromOp` la pose en production (#1262 V2
  // L6d) : le Test de traversée en DÉRIVE son enjeu (« ce qui se joue : Forêt d'épines »).
  label: "Forêt d'épines", tiles: [{ x: 6, y: 10 }], duration: { scale: 'rounds', left: 4 }, casterId: 'CASTER',
  source: { kind: 'sort', id: 'foret-d-epines' },
  onCross: traverseeGardee({
    characteristic: 'agilite', difficulty: 'difficile', label: "Forêt d'épines",
    when: { kind: 'not', of: { kind: 'has', who: 'target', what: 'talent', ref: { id: 'magie-des-arcanes', spec: 'vie' } } },
  },
  { op: 'condition', id: { id: 'hemorragique' } },
  { op: 'condition', id: { id: 'empetre' }, escapeStrength: { charOf: 'force-mentale' } }),
};

describe('#500 — BattleZone.onCross à Test : Forêt d’épines (LDB 48 l.745)', () => {
  function setup(heroTalents: Combatant['talents'] = []) {
    const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    H.talents = [...H.talents, ...heroTalents];
    banc.setState({ party: [H] });
    banc.getState().lancerLaScene(testScene());
    seedBattleRng(9);
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const hero = b.combatants.find((c) => c.camp === 'groupe')!;
    const enemy = b.combatants.filter((c) => c.camp === 'ennemis')[0];
    hero.pos = { x: 5, y: 10 };
    enemy.pos = { x: 5, y: 11 };
    // Lanceur du sort — présent dans la BATAILLE (retiré ensuite au cas « hors combat »).
    const caster = { ...hero, id: 'CASTER', label: 'Caster' } as Combatant;
    caster.characteristics = { ...hero.characteristics, 'force-mentale': 60 }; // BFM 6 → escapeStrength figée
    b.combatants = [...b.combatants, caster];
    b.zones = [{ ...CROSS_TEST_ZONE }];
    banc.setState({ battle: { ...b }, pendingCascade: null });
    return { hero, enemy, caster };
  }

  it('héros manuel SANS le Talent : la traversée pousse une étape de cascade `testDeclenche` (Agilité, Difficile)', () => {
    const { hero } = setup();
    applyZoneCrossings(banc.getState, banc.setState, hero, { x: 5, y: 10 }, [{ x: 5, y: 10 }, { x: 6, y: 10 }]);
    const step = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'testDeclenche');
    expect(step).toBeTruthy();
    expect(step!.rollLabel).toBe('Agilité');
    // Aucun État posé tant que le jet n'a pas été résolu (pas de jet silencieux).
    expect(hasCondition(hero, COND.empetre)).toBe(false);
  });

  it('héros manuel, Test ÉCHOUÉ : gagne Hémorragique + Empêtré, escapeStrength = FM du LANCEUR (figée)', () => {
    const { hero, caster } = setup();
    applyZoneCrossings(banc.getState, banc.setState, hero, { x: 5, y: 10 }, [{ x: 5, y: 10 }, { x: 6, y: 10 }]);
    const p = banc.getState().pendingCascade!;
    const step = p.participants.find((s) => s.kind === 'testDeclenche')!;
    // Force le jet ÉCHOUÉ (pattern forcé du repo — `gesundheit-sl-scene.hors-store.test.ts` — bypass le d100).
    banc.setState({
      pendingCascade: {
        ...p,
        participants: p.participants.map((s) => (s.id === step.id ? { ...s, result: { roll: 99, target: step.target!, sl: drFixe(-3), success: verdictFixe(false) } } : s)),
      },
    });
    banc.getState().jetValider('cascade');
    const H = banc.getState().battle!.combatants.find((c) => c.id === hero.id)!;
    expect(hasCondition(H, COND.hemorragique)).toBe(true);
    expect(hasCondition(H, COND.empetre)).toBe(true);
    const empetre = H.conditions.find((c) => c.id === COND.empetre)!;
    expect(empetre.pionsLies?.[0].entrave?.escapeStrength).toBe(caster.characteristics['force-mentale']); // FM 60 (charOf, pas bonusOf)
  });

  it('héros manuel, Test RÉUSSI : aucun État (onCross sauté)', () => {
    const { hero } = setup();
    applyZoneCrossings(banc.getState, banc.setState, hero, { x: 5, y: 10 }, [{ x: 5, y: 10 }, { x: 6, y: 10 }]);
    const p = banc.getState().pendingCascade!;
    const step = p.participants.find((s) => s.kind === 'testDeclenche')!;
    banc.setState({
      pendingCascade: {
        ...p,
        participants: p.participants.map((s) => (s.id === step.id ? { ...s, result: { roll: 1, target: step.target!, sl: drFixe(5), success: verdictFixe(true) } } : s)),
      },
    });
    banc.getState().jetValider('cascade');
    const H = banc.getState().battle!.combatants.find((c) => c.id === hero.id)!;
    expect(hasCondition(H, COND.hemorragique)).toBe(false);
    expect(hasCondition(H, COND.empetre)).toBe(false);
  });

  it('héros manuel avec le Talent Magie des Arcanes (Vie) : EXEMPTÉ — aucun jet, aucun État', () => {
    const { hero } = setup([{ talentId: 'magie-des-arcanes', spec: 'vie', times: 1 }]);
    applyZoneCrossings(banc.getState, banc.setState, hero, { x: 5, y: 10 }, [{ x: 5, y: 10 }, { x: 6, y: 10 }]);
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'testDeclenche')).toBeFalsy();
    expect(hasCondition(hero, COND.empetre)).toBe(false);
  });

  it('IA/auto (ennemi) : jet INLINE journalisé (jamais silencieux) — échec → États, journal non vide', () => {
    const { hero, enemy } = setup();
    void hero;
    enemy.characteristics = { ...enemy.characteristics, agilite: 1 }; // Agilité quasi-nulle → échec quasi-certain
    const before = banc.getState().battle!.log.length;
    applyZoneCrossings(banc.getState, banc.setState, enemy, { x: 5, y: 11 }, [{ x: 5, y: 11 }, { x: 6, y: 10 }]);
    const b = banc.getState().battle!;
    expect(b.log.length).toBeGreaterThan(before); // le jet + son issue sont journalisés — pas de jet silencieux
    const E = b.combatants.find((c) => c.id === enemy.id)!;
    if (!hasCondition(E, COND.empetre)) return; // (bande auto-succès RAW résiduelle, ~5 %)
    expect(hasCondition(E, COND.hemorragique)).toBe(true);
  });

  it('lanceur INCONSCIENT (reste dans battle.combatants, LDB 16 — aucune purge « morts persistants ») : escapeStrength garde SA Force Mentale, pas celle du traverseur', () => {
    const { hero, caster } = setup();
    const b = banc.getState().battle!;
    caster.dead = true; // le lanceur tombe APRÈS avoir posé la zone — reste dans `battle.combatants` (résolvable)
    banc.setState({ battle: { ...b } });
    applyZoneCrossings(banc.getState, banc.setState, hero, { x: 5, y: 10 }, [{ x: 5, y: 10 }, { x: 6, y: 10 }]);
    const p = banc.getState().pendingCascade!;
    const step = p.participants.find((s) => s.kind === 'testDeclenche')!;
    banc.setState({
      pendingCascade: {
        ...p,
        participants: p.participants.map((s) => (s.id === step.id ? { ...s, result: { roll: 99, target: step.target!, sl: drFixe(-3), success: verdictFixe(false) } } : s)),
      },
    });
    banc.getState().jetValider('cascade');
    const H = banc.getState().battle!.combatants.find((c) => c.id === hero.id)!;
    const empetre = H.conditions.find((c) => c.id === COND.empetre)!;
    expect(empetre.pionsLies?.[0].entrave?.escapeStrength).toBe(caster.characteristics['force-mentale']); // SA FM (60), pas celle du traverseur
    expect(stacks(H, COND.empetre)).toBeGreaterThan(0);
  });
});
