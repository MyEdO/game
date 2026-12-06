import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { openRoundEndCascade } from '../combatFlow';
import { startCascade } from '../cascade';
import { createHero } from '../../engine/character';
import { makeRNG } from '../../engine/dice';
import { seedBattleRng } from '../battleRng';
import { addCondition, stacks, hasCondition, endOfRound, COND, poserEtatAAuteur } from '../../engine/conditions';
import { fireConditionEffects } from '../triggeredEffects';
import { reglerLaPartie } from '../reglesDeLaPartie.testkit';
import { testScene } from '../../scenes/test-fixture';
import { setCadence } from '../../engine/cadence';
import { runCombatHooks } from '../combatHooks';
import { cleDeFixture } from '../noyau.testkit';
import { deFixe } from '../../engine/dice.testkit';
import { ligneDeTexte } from '../../engine/journal';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/**
 * Jets d'upkeep de fin de Round concernant un HÉROS → étapes de CASCADE influençable (Mâchoires
 * d'acier / récupération du Brisé / se-fatiguer). On vérifie : (a) un héros DÛ ouvre une cascade de
 * fin de Round avec la bonne étape (kind), non encore lancée ; (b) l'ENNEMI équivalent reste résolu
 * EN SILENCE (jamais une étape de cascade) ; (c) la validation applique bien la conséquence.
 */
describe('Upkeep de fin de Round — héros en cascade, ennemis en silence', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }, banc.getState().catalogue);
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    const enemies = b.combatants.filter((c) => c.kind === 'ennemi');
    const E = enemies[0];
    enemies.slice(1).forEach((e) => (e.dead = true)); // une seule source ennemie
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 20, y: 20 }; // loin (pas de Peur de Taille, LoS dégagée)
    banc.setState({ battle: { ...b }, pendingCascade: null });
    return { H, E };
  }

  // Mâchoires d'acier : effet `onGainCondition`, couvert par `triggered-test.hors-store.test.ts`.

  it('Récupération du Brisé : héros Brisé (non Engagé) → étape de Test (Calme) ; succès retire ≥ 1 Brisé', () => {
    seedBattleRng(2); // seed donnant une réussite du Calme (le −10 du Brisé lui-même s'applique, LDB 16 l.52)
    const { H } = setup();
    H.characteristics['force-mentale'] = 95; // Calme élevé → Test réussi malgré le −10 de l'État Brisé
    addCondition(H, COND.brise, 2, undefined, undefined, undefined, undefined, undefined, undefined, undefined, banc.getState().catalogue);

    openRoundEndCascade(banc.getState, banc.setState);
    const c = banc.getState().pendingCascade!;
    // Récupération du Brisé en DONNÉES (etats.json) → étape GÉNÉRIQUE `testDeclenche`.
    const step = c.participants.find((s) => s.kind === 'testDeclenche' && s.rollLabel === 'Calme')!;
    expect(step).toBeTruthy();
    expect(step.actorId).toBe(H.id);

    banc.getState().jetLancer('cascade', step.id);
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((x) => x.id === H.id)!;
    expect(stacks(h, COND.brise)).toBeLessThan(2); // au moins 1 Brisé retiré
  });

  it('Se-fatiguer : héros au seuil → étape fatigue (règle ON) ; rien si la règle est OFF', () => {
    const { H } = setup();
    H.effortRounds = 9; // bien au-dessus du seuil (Bonus d'Endurance)

    // Règle OFF (défaut) : aucune étape de fatigue.
    openRoundEndCascade(banc.getState, banc.setState);
    expect(banc.getState().pendingCascade).toBeNull();

    // Règle ON : étape de fatigue émise pour le héros.
    reglerLaPartie('combat-se-fatiguer', true);
    openRoundEndCascade(banc.getState, banc.setState);
    const c = banc.getState().pendingCascade!;
    const step = c.participants.find((s) => s.kind === 'fatigue')!;
    expect(step).toBeTruthy();
    expect(step.actorId).toBe(H.id);
  });

  it('Empoisonné : héros → étape poisonResist (influençable, non lancée) ; ennemi JAMAIS une étape (silence)', () => {
    seedBattleRng(3);
    const { H, E } = setup();
    poserEtatAAuteur(H, COND.empoisonne, 2, null, {}, undefined, banc.getState().catalogue);
    poserEtatAAuteur(E, COND.empoisonne, 2, null, {}, undefined, banc.getState().catalogue);

    openRoundEndCascade(banc.getState, banc.setState);
    const c = banc.getState().pendingCascade!;
    expect(c).toBeTruthy();
    expect(c.purpose).toBe('combat');
    expect(c.roundBoundary).toBe(true);
    // UNE seule étape de récupération (le héros) — l'ennemi n'est JAMAIS une étape (silence côté hook).
    expect(c.participants).toHaveLength(1);
    const step = c.participants[0];
    expect(step.kind).toBe('testDeclenche'); // étape GÉNÉRIQUE data-driven
    expect(step.actorId).toBe(H.id);
    expect(step.rollLabel).toBe('Résistance');
    expect(step.result).toBeFalsy(); // pas encore lancé → influençable (Chance/Résilience)
    expect(c.participants.some((s) => s.actorId === E.id)).toBe(false);
  });

  it('Empoisonné : la validation de l’étape applique le retrait (E élevé → Résistance réussie + Exténué)', () => {
    seedBattleRng(5); // graine où le Test (cible 85) réussit (roll 9)
    const { H } = setup();
    H.characteristics.endurance = 90; // Endurance élevée → Test de Résistance réussi
    poserEtatAAuteur(H, COND.empoisonne, 1, null, {}, undefined, banc.getState().catalogue);

    openRoundEndCascade(banc.getState, banc.setState);
    const c = banc.getState().pendingCascade!;
    const step = c.participants.find((s) => s.kind === 'testDeclenche')!;
    expect(step).toBeTruthy();

    banc.getState().jetLancer('cascade', step.id);
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((x) => x.id === H.id)!;
    expect(hasCondition(h, COND.empoisonne)).toBe(false); // poison surmonté (branche success de la donnée : retire 1+DR)
    expect(hasCondition(h, COND.extenue)).toBe(true);      // … vidé → 1 Exténué (LDB 16 l.72, via `if`/`condition`)
  });

  it('Sonné data-driven : héros → étape testDeclenche ; succès → Sonné vidé + 1 Exténué (RAW l.125-129)', () => {
    seedBattleRng(5);
    const { H } = setup();
    H.characteristics.endurance = 90; // Résistance haute → réussite
    addCondition(H, COND.sonne, 1, undefined, undefined, undefined, undefined, undefined, undefined, undefined, banc.getState().catalogue);

    openRoundEndCascade(banc.getState, banc.setState);
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    expect(step).toBeTruthy();
    banc.getState().jetLancer('cascade', step.id);
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((x) => x.id === H.id)!;
    expect(hasCondition(h, COND.sonne)).toBe(false);  // 1+DR retiré → vidé
    expect(hasCondition(h, COND.extenue)).toBe(true); // vidé → 1 Exténué
  });

  it('Sonné : caveat RAW « 1 Exténué si pas déjà » — déjà Exténué → la Résistance vide le Sonné SANS empiler d’Exténué (l.127)', () => {
    const { H } = setup();
    H.characteristics.endurance = 90;
    addCondition(H, COND.sonne, 1, undefined, undefined, undefined, undefined, undefined, undefined, undefined, banc.getState().catalogue);
    addCondition(H, COND.extenue, 1, undefined, undefined, undefined, undefined, undefined, undefined, undefined, banc.getState().catalogue); // DÉJÀ Exténué
    // Résolution INLINE (hors cascade) avec un jet réussi forcé → on isole le caveat sur l’Exténué.
    fireConditionEffects(banc.getState, H, 'onRoundEnd', { rng: deFixe(1) as never });
    expect(hasCondition(H, COND.sonne)).toBe(false); // Sonné vaincu
    expect(stacks(H, COND.extenue)).toBe(1);         // PAS de 2ᵉ Exténué (caveat `if all[sonne<=0, extenue<=0]`)
  });

  it('Empoisonné data-driven : fireConditionEffects applique les DÉGÂTS puis résout le Test de Résistance INLINE (hors-combat, RAW l.66-72)', () => {
    const { H } = setup();
    poserEtatAAuteur(H, COND.empoisonne, 2, null, {}, undefined, banc.getState().catalogue);
    const hpBefore = H.wounds.current;
    endOfRound(H, makeRNG(1), idsDeTest, undefined, banc.getState().catalogue);                             // endOfRound ne touche pas le poison (ni dégâts ni Test)
    expect(H.wounds.current).toBe(hpBefore);              // endOfRound seul : rien
    // Sans `set` (= entretien HORS COMBAT) : le dispatcher applique les dégâts PUIS résout le Test inline.
    // RNG forcé à l'ÉCHEC (jet 99) → la Résistance rate, le poison persiste : on isole les dégâts.
    fireConditionEffects(banc.getState, H, 'onRoundEnd', { rng: deFixe(99) as never });
    expect(H.wounds.current).toBe(hpBefore - 2);          // 2 Blessures subies (Empoisonné×2), dégâts data-driven
    expect(stacks(H, COND.empoisonne)).toBe(2);           // Résistance ratée → aucun pion retiré
    expect(hasCondition(H, COND.extenue)).toBe(false);    // poison non vidé → pas d'Exténué
  });

  it('cadence AUTO : un héros empoisonné N’ouvre PAS d’étape de cascade (auto-résolu comme un monstre — `surfaceOf` exige la cadence manuelle)', () => {
    setCadence('auto');
    const { H } = setup();
    poserEtatAAuteur(H, COND.empoisonne, 1, null, {}, undefined, banc.getState().catalogue);
    openRoundEndCascade(banc.getState, banc.setState);
    const c = banc.getState().pendingCascade;
    // En rapide/auto le héros est joué/auto-résolu → son Test ne passe PAS par la cascade (résolu inline).
    expect(c?.participants.some((s) => s.kind === 'testDeclenche')).toBeFalsy();
  });

  /**
   * Anti DOUBLE-RÉSOLUTION (#918 phase 2a) : le hook inline (`se-fatiguer`, roundHooks) et l'étape de
   * cascade (`collectHeroRoundEndUpkeep`) sont EXCLUSIFS — le gate `surfaceOf` du hook ROUTE, il
   * ne fait pas que protéger le jet. La séquence réelle est jouée (hooks PUIS collecte), aux DEUX
   * cadences : Exténué ne doit jamais s'empiler deux fois pour un seul franchissement de Round.
   */
  for (const cad of ['manuel', 'auto'] as const) {
    it(`se-fatiguer, cadence ${cad} : UNE seule application de l’Exténué (hook inline XOR étape de cascade)`, () => {
      seedBattleRng(4);
      const { H } = setup();
      reglerLaPartie('combat-se-fatiguer', true);
      setCadence(cad);
      H.characteristics.endurance = 1; // seuil d'effort bas + Résistance ratée garantie (cible ≤ 1)
      H.effortRounds = 9;
      const battle = banc.getState().battle!;
      runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle, sink: () => {} } as never);
      openRoundEndCascade(banc.getState, banc.setState);
      const step = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'fatigue');
      // Cadence manuelle → l'étape existe (le hook a sauté le héros) ; en auto → aucune étape (hook inline).
      expect(!!step).toBe(cad === 'manuel');
      if (step) {
        banc.getState().jetLancer('cascade', step.id);
        banc.getState().jetValider('cascade');
      }
      const h = banc.getState().battle!.combatants.find((x) => x.id === H.id)!;
      expect(stacks(h, COND.extenue)).toBe(1); // jamais 2 : une seule voie a résolu le Test
    });
  }

  // Deux BORNES de dénouement sur la MÊME séquence (#942 L1 : `startCascade` appende à même `purpose`
  // au lieu d'écraser → une séquence FUSIONNÉE porte la borne de Round ET la reprise de tour). La chaîne
  // `else if` de `dispatchCascadeDone` n'en jouait qu'UNE, dans un ordre qui affamait la reprise de tour.
  it('bornes FUSIONNÉES : la reprise du tour (maneuverResume) passe AVANT la pause de début de Round', () => {
    seedBattleRng(4);
    const { H, E } = setup();
    // Fragment 1 : la séquence de fin de Round, telle que l'ouvre `openRoundEndCascade` (combatFlow).
    startCascade(banc.getState, banc.setState, {
      title: 'Fin de Round', icon: 'temps/heure', purpose: 'combat', roundBoundary: true,
      steps: [{ id: 'fear', kind: cleDeFixture('note'), actorId: H.id, outcome: [{ entree: ligneDeTexte('Peur de fin de Round') }]}],
    });
    // Fragment 2 : la défense de manœuvre de zone de la créature, appendue à la séquence en vol.
    startCascade(banc.getState, banc.setState, {
      title: 'Manœuvre', purpose: 'combat',
      steps: [{ id: 'zone-def', kind: cleDeFixture('note'), actorId: H.id, outcome: [{ entree: ligneDeTexte('Défense de zone') }]}],
    });
    const merged = banc.getState().pendingCascade!;
    expect(merged.participants.map((s) => s.id)).toEqual(['fear', 'zone-def']); // fusion, aucun fragment perdu
    // `maneuverResume` est posé de la même façon par `combatManeuvers.ts` (`resolveManeuver`,
    // `openManeuverDefenseCascade` : tag sur la séquence `purpose:'combat'` en cours).
    banc.setState({ pendingCascade: { ...merged, maneuverResume: { attackerId: E.id } } });

    banc.getState().jetLancer('cascade');
    banc.getState().fenetreFermer('cascade'); // « Terminer » → dispatchCascadeDone

    // La reprise de tour a joué : la machinerie de tours est RÉ-ARMÉE (jeton d'avance posé) et la pause
    // de début de Round n'a PAS gelé le combat. Précédence `maneuverResume` > `roundBoundary` (#942 L1,
    // site canonique `dispatchCascadeDone`, `noyau/combatSlice.ts`) : cette pause et son reset per-Round
    // sont SACRIFIÉS pour le Round courant — les décomptes de fin de Round, eux, ont déjà été joués par
    // `advanceTurn` AVANT l'ouverture de la séquence.
    expect(banc.getState().pendingRoundStart, 'la pause de Round ne doit pas geler la reprise de tour').toBeNull();
    expect(banc.enAttente(), 'la machinerie de tours doit avoir la main').toBeGreaterThan(0);
    expect(banc.getState().battle!.turn).not.toBe(-1); // `enterRoundStartPause` aurait posé turn -1
  });
});
