import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { openRoundEndCascade } from '../combatFlow';
import { startCascade } from '../cascade';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { catalogueDeTest, livreDe, REGLES_DES_FLUX, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { BattleState } from '../etat';
import { LIVRE_DE_SCENE } from '../monde/sceneCatalogue.testkit';
import { makeRNG } from '../../engine/dice';
import { seedBattleRng } from '../battleRng';
import { addCondition, stacks, hasCondition, endOfRound, COND, poserEtatAAuteur } from '../../engine/conditions';
import { fireConditionEffects } from '../triggeredEffects';
import { testScene } from '../../scenes/test-fixture';
import { setCadence } from '../../engine/cadence';
import { runCombatHooks } from '../combatHooks';
import { cleDeFixture } from '../noyau.testkit';
import { deFixe } from '../../engine/dice.testkit';
import { ligneDeTexte } from '../../engine/journal';

const source = { book: 'livre-de-base', page: 168 } as const;
const etat = { type: 'etats', marqueCouleur: '#779966', source } as const;
type EffetDEtat = NonNullable<NonNullable<LivreDeTest['etats.json']>[number]['effects']>[number];
const recuperation = (id: string, skill: 'calme' | 'resistance', label: string): EffetDEtat => ({
  trigger: 'onRoundEnd', on: 'soi', flow: {
    kind: 'test', test: {
      skill: { id: skill }, difficulty: 'intermediaire', label,
      ...(id === COND.brise && { gate: { kind: 'not', of: { kind: 'engaged' } } }),
      ...(id === COND.sonne && { gate: { kind: 'roundDeCombat' } }),
    },
    reussite: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{
      op: 'removeCondition', id: { id }, value: 1, valuePerSL: { every: 1, amount: 1 },
    }] } },
    echec: { kind: 'sequence', etapes: [] },
  },
});
const catalogue = catalogueDeTest({
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
    type: 'reglesOptionnelles', id: 'combat-se-fatiguer', label: 'Se fatiguer', ref: 'LDB 16 l.97',
    group: 'Combat', kind: 'flag', default: false,
  }, {
    type: 'reglesOptionnelles', id: 'vents-tourbillonnants', label: 'Vents Tourbillonnants', ref: 'LDB 46 l.179-190',
    group: 'Magie', kind: 'mode', default: 'off', options: ['off', 'scene', 'round'],
  }],
  'skills.json': [
    { id: 'calme', type: 'skills', label: 'Calme', characteristic: 'force-mentale', acces: 'base', source },
    { id: 'resistance', type: 'skills', label: 'Résistance', characteristic: 'endurance', acces: 'base', source },
  ],
  'etats.json': [
    { ...etat, id: 'extenue', label: 'Exténué', perStack: true, passive: [{ op: 'testMod', amount: -10 }] },
    // LDB 16 l.52-58
    { ...etat, id: 'brise', label: 'Brisé', passive: [{ op: 'testMod', amount: -10 }],
      effects: [recuperation('brise', 'calme', 'Récupération du Brisé')],
      aLaSortie: [{ op: 'condition', id: { id: 'extenue' } }],
    },
    // LDB 16 l.70-78
    { ...etat, id: 'empoisonne', label: 'Empoisonné', passive: [{ op: 'testMod', amount: -10 }],
      effects: [{ trigger: 'onRoundEnd', on: 'soi', flow: {
        kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{
          op: 'wounds', amount: { stacks: 'self' }, ignoreTB: true, ignoreAP: true,
        }] },
      } }, recuperation('empoisonne', 'resistance', 'Résistance à l’Empoisonné')],
      aLaSortie: [{ op: 'condition', id: { id: 'extenue' } }],
    },
    // LDB 16 l.125-129
    { ...etat, id: 'sonne', label: 'Sonné', passive: [{ op: 'testMod', amount: -10 }],
      effects: [recuperation('sonne', 'resistance', 'Résistance au Sonné')],
      aLaSortie: [{ op: 'condition', id: { id: 'extenue' }, unlessCondition: { id: 'extenue' } }],
    },
  ],
  'stakes.json': [{
    id: 'combat-fatigue', type: 'stakes', label: 'Effort soutenu', cascade: 'combat',
    template: 'Résister à l’effort.', form: 'descripteur', source,
  }],
  'terrains.json': LIVRE_DE_SCENE['terrains.json'],
});
const fatigueActive = catalogueDeTest({ ...livreDe(catalogue), regles: { 'combat-se-fatiguer': true } });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); });

describe('Upkeep de fin de Round — héros en cascade, ennemis en silence', () => {
  function setup() {
    const H = combattantDeTest({ id: 'h', label: 'Héros', kind: 'heros', pos: { x: 10, y: 10 } });
    const E = combattantDeTest({ id: 'e', label: 'Ennemi', kind: 'ennemi', pos: { x: 20, y: 14 } });
    const order = [H.id, E.id];
    const battle: BattleState = {
      combatants: [H, E], order, baseOrder: order, turn: 0, round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false,
      acted: false, log: [], over: null,
    };
    banc.setState({ screen: 'campaign', mode: 'battle', scene: testScene(), party: [H], battle });
    banc.abandonner();
    return { H: banc.getState().battle!.combatants[0], E: banc.getState().battle!.combatants[1] };
  }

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
    expect(stacks(h, COND.brise, banc.getState().catalogue)).toBeLessThan(2); // au moins 1 Brisé retiré
  });

  it('Se-fatiguer : héros au seuil → étape fatigue (règle ON) ; rien si la règle est OFF', () => {
    const { H } = setup();
    H.effortRounds = 9; // bien au-dessus du seuil (Bonus d'Endurance)

    // Règle OFF (défaut) : aucune étape de fatigue.
    openRoundEndCascade(banc.getState, banc.setState);
    expect(banc.getState().pendingCascade).toBeNull();

    // Règle ON : étape de fatigue émise pour le héros.
    banc.recomposer(fatigueActive);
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
    expect(hasCondition(h, COND.empoisonne, banc.getState().catalogue)).toBe(false);
    expect(hasCondition(h, COND.extenue, banc.getState().catalogue)).toBe(true); // LDB 16 l.78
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
    expect(hasCondition(h, COND.sonne, banc.getState().catalogue)).toBe(false);
    expect(hasCondition(h, COND.extenue, banc.getState().catalogue)).toBe(true); // LDB 16 l.129
  });

  it('Sonné : caveat RAW « 1 Exténué si pas déjà » — déjà Exténué → la Résistance vide le Sonné SANS empiler d’Exténué (LDB 16 l.129)', () => {
    const { H } = setup();
    H.characteristics.endurance = 90;
    addCondition(H, COND.sonne, 1, undefined, undefined, undefined, undefined, undefined, undefined, undefined, banc.getState().catalogue);
    addCondition(H, COND.extenue, 1, undefined, undefined, undefined, undefined, undefined, undefined, undefined, banc.getState().catalogue); // DÉJÀ Exténué
    // Résolution INLINE (hors cascade) avec un jet réussi forcé → on isole le caveat sur l’Exténué.
    fireConditionEffects(banc.getState, H, 'onRoundEnd', { rng: deFixe(1) as never });
    expect(hasCondition(H, COND.sonne, banc.getState().catalogue)).toBe(false);
    expect(stacks(H, COND.extenue, banc.getState().catalogue)).toBe(1);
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
    expect(stacks(H, COND.empoisonne, banc.getState().catalogue)).toBe(2);           // Résistance ratée → aucun pion retiré
    expect(hasCondition(H, COND.extenue, banc.getState().catalogue)).toBe(false);    // poison non vidé → pas d'Exténué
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
      banc.recomposer(fatigueActive);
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
      expect(stacks(h, COND.extenue, banc.getState().catalogue)).toBe(1); // jamais 2 : une seule voie a résolu le Test
    });
  }

  // Deux BORNES de dénouement sur la MÊME séquence (#942 L1 : `startCascade` appende à même `purpose`
  // au lieu d'écraser → une séquence FUSIONNÉE porte la borne de Round ET la reprise de tour). La chaîne
  // `else if` de `dispatchCascadeDone` n'en jouait qu'UNE, dans un ordre qui affamait la reprise de tour.
  it('bornes FUSIONNÉES : la reprise du tour (maneuverResume) passe AVANT la pause de début de Round', () => {
    seedBattleRng(4);
    const { H, E } = setup();
    const battle = banc.getState().battle!;
    banc.setState({ battle: { ...battle, turn: battle.order.indexOf(E.id) } });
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
