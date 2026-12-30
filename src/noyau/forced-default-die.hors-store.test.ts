import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { bestForcedRoll, evaluateTest, cibleDuTest } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense, defensePosee } from './defenseReactive.testkit';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee, idDeLAttaque } from './attaque.testkit';
import { idDeLIncantation, incantationPosee } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #941 — DÉ PAR DÉFAUT d'une réussite forcée par la Résilience.
 *
 * LDB 17 l.68 : « au lieu de lancer les dés pour un Test, vous choisissez le résultat » — le joueur
 * choisit LE MEILLEUR (l'exemple l.70 choisit 11 pour son Coup Critique). Le dé par défaut proposé
 * par le moteur doit donc être `bestForcedRoll(cible)` (policy-aware : 01 en DR standard, le plus haut
 * valide en DR rapide), JAMAIS le dé raté que le joueur venait d'obtenir.
 *
 * Les cinq flux sans lentille (attaque/défense/incantation/coup dans le dos/piétinement) CONSERVAIENT
 * ce dé raté et se contentaient de plancher le DR — deux défauts en un : un DR très inférieur au
 * possible, et un `isDouble` hérité d'un dé que personne n'a choisi (un 88 forcé réussi fabriquait
 * un Coup Critique). Le plancher des Tests opposés (« vous l'emportez avec au moins DR +1 ») reste dû.
 */
const C = (over: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'X', name: 'X', label: 'X', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], traumas: [],
    weapons: [{ name: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] }],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
    ...over,
  })) as unknown as Combatant;

/** Langue (Magick) du lanceur : Intelligence 30 + 15, la cible 45 de son jet posé. */
const LANGUE_MAGICK_45 = { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 15 } as const;

beforeEach(() => {
  banc.setState({ pendingCascade: null, battle: null });
});

/** Attaque ratée sur un DOUBLE malheureux (88 vs 45) — le pire cas mesuré. */
function setupAttack() {
  seedBattleRng(7);
  banc.setState({
    battle: { combatants: [C({ id: 'A', label: 'Att', resilience: 2 }), C({ id: 'B', label: 'Cible', camp: 'ennemis', pos: { x: 1, y: 0 } })], log: [] } as never,
    ...attaquePosee({
      attackerId: 'A', targetId: 'B', location: null,
      result: {
        hit: false, attackerRoll: 88, netSL: -4, critical: false, advantageTo: null,
        defenderDefeated: false, issue: MANQUE_DE_TEST,
        attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 45, modifier: 0, target: 45, roll: 88, success: false, sl: -4 },
      } as never,
    }),
  });
}

describe('attaque — le dé par défaut est le MEILLEUR, pas le dé raté', () => {
  it('un 88 raté ne survit PAS à la Résilience : dé = bestForcedRoll(45), DR maximal', () => {
    setupAttack();
    banc.getState().jetForcerLaReussite('cascade', idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    const die = bestForcedRoll(45);
    expect(res.attackerRoll).toBe(die);
    expect(res.attackerDetail!.sl).toBe(Math.max(evaluateTest(die, cibleDuTest(45)).sl, 1));
    expect(res.hit).toBe(true);
  });

  it('aucun Coup Critique FABRIQUÉ par le double du dé raté (88 → isDouble hérité)', () => {
    setupAttack();
    banc.getState().jetForcerLaReussite('cascade', idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    expect(res.attackerRoll).not.toBe(88);
    expect(res.critical).toBe(false); // 01 n'est pas un double — le Critique reste un CHOIX (dé 11)
  });
});

describe('défense — même dé par défaut, plancher opposé conservé (LDB 17 l.68)', () => {
  it('le défenseur forcé l’emporte avec au moins DR +1, sur le MEILLEUR dé', () => {
    seedBattleRng(7);
    const atk = { roll: 30, target: 40, base: 40, success: verdictFixe(true), sl: drFixe(1), isDouble: false };
    banc.setState({
      battle: { combatants: [C({ id: 'E', label: 'Orque', camp: 'ennemis' }), C({ id: 'H', label: 'Héros', resilience: 2, pos: { x: 1, y: 0 } })], log: [] } as never,
      ...defensePosee({
        attackerId: 'E', defenderId: 'H', weapon: { name: 'Gourdin', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as never,
        location: null, atk, mode: 'esquive', suite: { mode: 'machine', coup: { passe: PASSE } },
      }, { roll: 95, target: 50, success: verdictFixe(false), sl: drFixe(-4) }),
    });
    banc.getState().jetForcerLaReussite('cascade', idDeLaDefense(banc.getState()));
    const pd = defenseEnCours(banc.getState())!;
    const die = bestForcedRoll(50);
    expect(pd.def!.roll).toBe(die);
    expect(pd.def!.sl).toBe(Math.max(evaluateTest(die, cibleDuTest(50)).sl, atk.sl + 1, 1));
    expect(pd.result!.hit).toBe(false); // l'emporte
  });
});

describe('incantation — le dé par défaut ne gonfle pas le DR (sonde `cast` promue)', () => {
  function setupCast() {
    seedBattleRng(7);
    banc.setState({
      battle: { combatants: [C({ id: 'A', label: 'Mage', resilience: 2, skills: [LANGUE_MAGICK_45] }), C({ id: 'B', label: 'Cible', camp: 'ennemis', pos: { x: 1, y: 0 } })], log: [] } as never,
      ...incantationPosee({
        casterId: 'A', targetId: 'A', spellId: 'drain', missile: false,
        result: { cast: false, roll: 88, target: 45, sl: -4, isCritical: false, isFumble: false },
      } as never),
    });
  }

  it('le dé PAR DÉFAUT donne EXACTEMENT le même DR que le même dé choisi à la main', () => {
    setupCast();
    banc.getState().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
    const parDefaut = incantationEnCours(banc.getState())!.result!;
    setupCast();
    banc.getState().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', bestForcedRoll(45), idDeLIncantation(banc.getState()));
    const choisi = incantationEnCours(banc.getState())!.result!;
    expect(parDefaut.roll).toBe(choisi.roll);
    // Un +1 DR fantôme au-dessus du maximum nourrirait la Surincantation sans rien dans la source.
    expect(parDefaut.sl).toBe(choisi.sl);
  });
});

describe('plancher de NI — la Résilience fait PARTIR le sort (sonde S3 promue)', () => {
  function setupSpell(spellId: string) {
    seedBattleRng(7);
    banc.setState({
      battle: { combatants: [C({ id: 'A', label: 'Mage', resilience: 2, skills: [LANGUE_MAGICK_45] }), C({ id: 'B', label: 'Cible', camp: 'ennemis', pos: { x: 1, y: 0 } })], log: [] } as never,
      ...incantationPosee({
        casterId: 'A', targetId: 'A', spellId, missile: false,
        result: { cast: false, roll: 88, target: 45, sl: -4, isCritical: false, isFumble: false },
      } as never),
    });
  }

  it('un sort à NI élevé PART quand même (LDB 17 l.75 : « réaliser à la perfection un Sort »)', () => {
    setupSpell('maitre-de-la-bete'); // NI 10
    banc.getState().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
    const r = incantationEnCours(banc.getState())!.result!;
    expect(r.cast).toBe(true);
    expect(r.sl).toBeGreaterThanOrEqual(10); // le DR atteint le NI : le plancher est SERVI
  });

  it('à NI 0, aucun +1 fantôme : le DR est EXACTEMENT celui du meilleur dé', () => {
    setupSpell('drain'); // NI 0
    banc.getState().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
    const r = incantationEnCours(banc.getState())!.result!;
    expect(r.sl).toBe(evaluateTest(bestForcedRoll(45), cibleDuTest(45)).sl);
  });
});
