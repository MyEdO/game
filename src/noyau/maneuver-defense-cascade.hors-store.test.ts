/**
 * GARDE BEHAVIORAL du TROU « jet silencieux » (LDB 85) : un HÉROS pris dans une manœuvre de ZONE d'une
 * créature ENNEMIE (Souffle/Vomi/Regard/Étreinte/Langue) fait un Test de défense que le RAW rend OPPOSÉ,
 * donc INFLUENÇABLE (Chance/Résilience, LDB 17). Il doit être résolu dans une CASCADE (une étape
 * `defenseDeManoeuvre` influençable par héros ciblé), PAS en silence au feed.
 *
 * Ce test ÉCHOUE sur l'ancien code (résolution inline muette → aucun `pendingCascade`) et PASSE sur le
 * neuf. Il vérifie AUSSI le cas défenseur IA (un héros active la zone sur des ennemis) : reste silencieux.
 *
 * Le garde statique `roll-modal-invariant` exempte en bloc `combat/` et `combatManeuvers` (scan incapable de
 * distinguer défenseur héros vs IA) — d'où ce garde COMPORTEMENTAL complémentaire.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { projeterLesEtats } from '../engine/conditions';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { reluDans } from './combatDeTest.testkit';
import { aiCreatureFreeAttacks } from './combat/vueIA';
import { resolveManeuver } from './combatManeuvers';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { creatureAttacks } from '../engine/creatureAttacks';
import { resolveStake } from '../data/schemas/catalogue/enjeuDeCascade';

import { draineCascade } from './cascade.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

describe('Défense de manœuvre de zone — cascade influençable (héros) vs silence (IA)', () => {
  /** Groupe de 2 héros NON surpris (donc capables de se défendre) + 1 ennemi à Souffle (Feu) à portée. */
  function setup() {
    const H1 = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H1', seed: 1 });
    const H2 = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H2', seed: 2 });
    banc.setState({ party: [H1, H2] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.getState().ensemencerLeTirage(2);
    const b = banc.getState().battle!;
    const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
    enemies.slice(1).forEach((e) => (e.dead = true));
    const E = enemies[0];
    const h1 = b.combatants.find((c) => c.label === 'H1')!;
    const h2 = b.combatants.find((c) => c.label === 'H2')!;
    // Ennemi à Souffle (Feu) : range = BE+20 m (large), blast = BF (de la cible-centre).
    E.traits = [{ id: 'souffle', value: 14, arg: 'feu' }]; poserLElan(E, 2); E.characteristics['capacite-de-tir'] = 85; E.characteristics.endurance = 40;
    E.pos = { x: 5, y: 5 };
    // Deux héros à portée, adjacents entre eux (dans le blast), NON adjacents à l'ennemi (pas de Piétinement).
    for (const h of [h1, h2]) {
      h.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
      h.characteristics.agilite = 1; h.characteristics.force = 30; // BF 3 → blast 2 cases ; Ag 1 → Esquive quasi nulle → l'attaquant l'emporte
      poserLesBlessures(h, blessuresDeBase(40, 40, h));
      h.skills = h.skills.filter((s) => s.id !== 'esquive');
      projeterLesEtats(h, []); // PAS Surpris → PEUT se défendre → étape de cascade influençable
    }
    h1.pos = { x: 5, y: 8 };
    h2.pos = { x: 5, y: 9 };
    banc.setState({ battle: { ...b, turn: b.order.indexOf(E.id), acted: true } }); // le Souffle est une attaque GRATUITE (après l'Action)
    return { E, h1, h2 };
  }

  it('Souffle IA sur 2 héros : ouvre une cascade (1 étape influençable/héros), dégâts DIFFÉRÉS (pas de silence)', () => {
    const { E, h1, h2 } = setup();
    const before1 = h1.wounds.current, before2 = h2.wounds.current;
    const suspended = aiCreatureFreeAttacks(banc.getState, E);

    // Tour SUSPENDU : une cascade de défense est ouverte (≠ résolution silencieuse au feed).
    expect(suspended).toBe(true);
    const p = banc.getState().pendingCascade;
    expect(p, 'une manœuvre de zone touchant des héros DOIT ouvrir une cascade de défense (pas de silence)').toBeTruthy();
    expect(p!.purpose).toBe('combat');
    // Reprise du tour de la créature à la fermeture (attaques gratuites restantes / avance).
    expect(p!.maneuverResume).toEqual({ attackerId: E.id });
    // UNE étape par héros ciblé.
    expect(p!.participants.length).toBe(2);
    for (const step of p!.participants) {
      expect(step.kind).toBe('defenseDeManoeuvre');
      expect(step.target).toBeGreaterThan(0); // valeur de réaction (Esquive) → jet opposé au jet d'attaquant figé
      expect(step.meta?.opposed?.aT).toBeTruthy(); // jet d'attaquant CT FIGÉ (opposition RAW)
      expect(step.meta?.defenseDeManoeuvre?.def.label).toBe('Souffle (Feu)');
      // LDB 85 l.324 : le défenseur lit la règle du Type dans l'enjeu.
      const enjeu = resolveStake(step.stake!, catalogueDuProcessus()).text;
      expect(enjeu).toContain('ignorant les PA');
      expect(enjeu).toContain(entreeDe('etats', 'en-flammes', catalogueDuProcessus())!.label);
      expect(['groupe']).toContain(banc.getState().battle!.combatants.find((c) => c.id === step.actorId)!.camp);
    }
    // Les effets restent différés à la validation de chaque étape (non appliqués à ce stade).
    const live = () => banc.getState().battle!.combatants;
    expect(live().find((c) => c.id === h1.id)!.wounds.current).toBe(before1);
    expect(live().find((c) => c.id === h2.id)!.wounds.current).toBe(before2);

    // Drive de la cascade : chaque héros JETTE sa défense (Esquive) puis on valide.
    draineCascade(banc.getState, 2);
    // Après résolution (Esquive ratée → l'attaquant l'emporte) : les DEUX héros ont subi le Souffle.
    expect(live().find((c) => c.id === h1.id)!.wounds.current).toBeLessThan(before1);
    expect(live().find((c) => c.id === h2.id)!.wounds.current).toBeLessThan(before2);
    expect(live().find((c) => c.id === h1.id)!.conditions.some((c) => c.id === 'en-flammes')).toBe(true);
  });

  it('Résilience : forcer la réussite de l’Esquive fait RÉSISTER le héros (aucun effet) — jet influençable', () => {
    const { E, h1 } = setup();
    // Un seul héros à portée pour isoler l'influence (H2 hors zone).
    const b = banc.getState().battle!;
    b.combatants.find((c) => c.id === h1.id)!.resilience = 3;
    (banc.getState().battle!.combatants.find((c) => c.label === 'H2'))!.pos = { x: 30, y: 30 };
    const before = h1.wounds.current;
    aiCreatureFreeAttacks(banc.getState, E);
    const p = banc.getState().pendingCascade!;
    expect(p.participants.length).toBe(1);
    const cur = p.participants[0];
    // « Je ne faillirai pas ! » (Résilience) AVANT le jet → réussite forcée → le héros l'emporte → RÉSISTE.
    banc.getState().jetForcerLaReussite('cascade', cur.id);
    banc.getState().jetValider('cascade');
    const live = banc.getState().battle!.combatants.find((c) => c.id === h1.id)!;
    expect(live.wounds.current).toBe(before); // résisté : aucun Dégât
    expect(live.conditions.some((c) => c.id === 'en-flammes')).toBe(false);
  });

  it('défenseur IA (un HÉROS active la zone sur des ENNEMIS) : reste SILENCIEUX (aucune cascade)', () => {
    const { h1, h2 } = setup();
    // Donne le Souffle au HÉROS et fais-le souffler : ses cibles sont des ENNEMIS → pas d'influence, silence.
    h2.pos = { x: 0, y: 0 }; // hors du souffle, qui touche tout camp (LDB 85 l.318)
    h1.traits = [{ id: 'souffle', value: 14, arg: 'feu' }]; poserLElan(h1, 2); h1.characteristics['capacite-de-tir'] = 85;
    const enemy = banc.getState().battle!.combatants.find((c) => c.camp === 'ennemis' && !c.dead)!;
    enemy.pos = { x: 5, y: 10 }; enemy.characteristics.agilite = 1; // dans le blast du héros, esquive faible
    const a = creatureAttacks(h1.traits).find((x) => x.kind === 'souffle')!;
    const before = enemy.wounds.current;
    const jet = { roll: 10, target: 85, success: verdictFixe(true), sl: drFixe(7), isDouble: false };
    const suspended = resolveManeuver(banc.getState, banc.setState, PASSE, h1, a.def, a.indice, jet, a.avantage);
    expect(suspended).toBe(false); // défenseur IA → jamais de cascade
    expect(banc.getState().pendingCascade).toBeNull();
    // Résolution SILENCIEUSE immédiate : l'ennemi a subi le Souffle au feed.
    expect(banc.getState().battle!.combatants.find((c) => c.id === enemy.id)!.wounds.current).toBeLessThan(before);
  });

  it.each([{ reussi: true, sl: 1 }, { reussi: false, sl: -1 }])('cible Surprise : elle ne se défend pas, le jet de l’attaquant est un Test simple (réussi : $reussi) — LDB 16 l.135', ({ reussi, sl }) => {
    const { h1, ...pose } = setup();
    const E = reluDans(banc.getState, pose.E);
    E.pos = { x: 5, y: 10 }; E.traits = []; h1.traits = [{ id: 'souffle', value: 14, arg: 'feu' }]; poserLElan(h1, 2);
    projeterLesEtats(E, [{ id: 'surpris', value: 1 }]);
    E.characteristics.agilite = 99; // une Esquive la sauverait
    const a = creatureAttacks(h1.traits).find((x) => x.kind === 'souffle')!;
    const before = E.wounds.current;
    resolveManeuver(banc.getState, banc.setState, PASSE, h1, a.def, a.indice, { roll: 80, target: 85, success: verdictFixe(reussi), sl: drFixe(sl), isDouble: false }, a.avantage);
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.wounds.current < before).toBe(reussi);
  });

  it.each([{ cible: 'un personnage', forme: undefined, perte: 1 }, { cible: 'une structure', forme: 'structure', perte: 0 }] as const)('touche absorbée sur $cible : $perte Blessure — LDB 13 l.159 ; EDO 80 l.17', ({ forme, perte }) => {
    const { h1, ...pose } = setup();
    const E = reluDans(banc.getState, pose.E);
    E.pos = { x: 5, y: 10 }; E.traits = []; h1.traits = [{ id: 'souffle', value: 1 }]; poserLElan(h1, 2);
    E.characteristics.endurance = 99; projeterLesEtats(E, [{ id: 'surpris', value: 1 }]); // sans défense : Indice 1 + DR 1 < BE 9
    if (forme) E.bodyShape = forme;
    poserLesBlessures(E, blessuresDeBase(50, 50, E));
    const a = creatureAttacks(h1.traits).find((x) => x.kind === 'souffle')!;
    const before = E.wounds.current;
    resolveManeuver(banc.getState, banc.setState, PASSE, h1, a.def, a.indice, { roll: 10, target: 85, success: verdictFixe(true), sl: drFixe(7), isDouble: false }, a.avantage);
    expect(before - reluDans(banc.getState, E).wounds.current).toBe(perte);
  });
});
