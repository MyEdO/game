import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import type { Combatant } from '../engine/types';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense, defensePosee } from './defenseReactive.testkit';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee, idDeLAttaque } from './attaque.testkit';
import { idDeLIncantation, incantationPosee } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * RAW LDB 17 l.68 — « Je ne faillirai pas ! » : « au lieu de lancer les dés pour un Test, vous
 * CHOISISSEZ LE RÉSULTAT ». L'exemple (l.70) : Salundra rate, dépense 1 Résilience, et « choisit
 * également le résultat du dé, 11, ce qui donne un Coup Critique ». Donc sur une attaque forcée,
 * le joueur peut CHOISIR la valeur du dé (un double ≤ cible → Critique ; 01 → DR max ; le chiffre
 * des unités nourrit Percutante/Dévastatrice et la localisation inversée).
 */
const C = (over: Partial<Combatant>): Combatant =>
  combattantDeTest({
    id: 'X', label: 'X', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], traumas: [],
    weapons: [{ label: 'Épée', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] }],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
    ...over,
  });

function setupForcedAttack() {
  seedBattleRng(7);
  const attacker = C({ id: 'A', label: 'Att', resilience: 2 });
  const target = C({ id: 'B', label: 'Cible', camp: 'ennemis', pos: { x: 1, y: 0 } });
  banc.setState({
    battle: { combatants: [attacker, target], log: [] } as never,
    ...attaquePosee({
      attackerId: 'A', targetId: 'B', location: null,
      result: {
        hit: false, attackerRoll: 88, netSL: -4, critical: false, advantageTo: 'defenseur',
        defenderDefeated: false, issue: MANQUE_DE_TEST,
        attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 45, modifier: 0, target: 45, roll: 88, success: false, sl: -4 },
      } as never,
    }),
  });
  banc.getState().jetForcerLaReussite('cascade', idDeLAttaque(banc.getState()));
}

beforeEach(() => {
  banc.setState({ pendingCascade: null, battle: null });
});

describe('jetImposerLeResultat — choisir la valeur du dé d’un succès forcé (RAW LDB 17 l.68)', () => {
  it('choisir un double ≤ cible (44) → Coup Critique (l’exemple Salundra)', () => {
    setupForcedAttack();
    banc.getState().jetImposerLeResultat('cascade', 44, idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    expect(res.hit).toBe(true);
    expect(res.attackerRoll).toBe(44);
    expect(res.critical).toBe(true);
  });

  it('choisir 01 → réussite simple au DR maximal, pas de Critique', () => {
    setupForcedAttack();
    banc.getState().jetImposerLeResultat('cascade', 1, idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    expect(res.hit).toBe(true);
    expect(res.attackerRoll).toBe(1);
    expect(res.critical).toBe(false);
    expect(res.attackerDetail!.sl).toBe(4); // dizaine(45) − dizaine(01)
  });

  it('valeur > cible refusée (le choix doit rester une réussite)', () => {
    setupForcedAttack();
    const avant = attaqueEnCours(banc.getState())!.result!.attackerRoll; // dé PAR DÉFAUT (#941 : le MEILLEUR)
    banc.getState().jetImposerLeResultat('cascade', 77, idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())!.result!.attackerRoll).toBe(avant); // inchangé
  });

  it('ne dépense PAS de Résilience supplémentaire (même Test)', () => {
    setupForcedAttack();
    const before = banc.getState().battle!.combatants.find((c) => c.id === 'A')!.resilience;
    banc.getState().jetImposerLeResultat('cascade', 44, idDeLAttaque(banc.getState()));
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'A')!.resilience).toBe(before);
  });

  // Sans Résilience en cours, le MÊME verbe sert l'autre provenance du dé (option « Dés fixés », #939) :
  // il applique bien la valeur, mais ÉVALUÉE — aucune réussite forcée, aucun `forcee` posé. (L'affordance,
  // elle, reste gatée par l'option + le contrôle du siège.)
  it('attaque non forcée → le dé s’applique au NATUREL, sans rien forcer', () => {
    seedBattleRng(7);
    banc.setState({
      battle: { combatants: [C({ id: 'A', resilience: 2 }), C({ id: 'B', camp: 'ennemis' })], log: [] } as never,
      ...attaquePosee({
        attackerId: 'A', targetId: 'B', location: null,
        result: naitreLaTouche({ attackerRoll: 22, netSL: 2, critical: true, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST, attackerDetail: { label: 'Corps à corps', difficulty: 'intermediaire', base: 45, modifier: 0, target: 45, roll: 22, success: true, sl: 2 } as never }, 'gardee'),
      } as never),
    });
    banc.getState().jetImposerLeResultat('cascade', 44, idDeLAttaque(banc.getState()));
    const res = attaqueEnCours(banc.getState())!.result!;
    expect(res.attackerRoll).toBe(44);
    expect(res.attackerDetail!.success).toBe(true); // 44 ≤ 45 : réussite RÉELLE du dé, pas forcée
    expect(res.attackerDetail!.sl).toBe(0); // dizaine(45) − dizaine(44) : aucun plancher de Résilience
    expect(attaqueEnCours(banc.getState())!.forcee).toBeFalsy();
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'A')!.resilience).toBe(2);
  });
});

describe('jetImposerLeResultat@cascade — même choix sur une INCANTATION forcée (parité des modales)', () => {
  function setupForcedCast() {
    seedBattleRng(7);
    // Langue (Magick) 45 : la cible 45 du jet posé. LDB 46 l.22-24
    const caster = C({ id: 'A', label: 'Mage', resilience: 2, skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 15 }] });
    const target = C({ id: 'B', label: 'Cible', camp: 'ennemis', pos: { x: 1, y: 0 } });
    banc.setState({
      battle: { combatants: [caster, target], log: [] } as never,
      ...incantationPosee({
        casterId: 'A', targetId: 'A', spellId: 'drain', missile: false,
        result: { cast: false, roll: 88, target: 45, sl: -4, isCritical: false, isFumble: false },
      } as never),
    });
    banc.getState().jetForcerLaReussite('cascade', idDeLIncantation(banc.getState()));
  }

  it('11 (le plus bas double réussi) → Incantation Critique', () => {
    setupForcedCast();
    expect(incantationEnCours(banc.getState())!.forcee).toBe(true);
    banc.getState().jetImposerLeResultat('cascade', 11, idDeLIncantation(banc.getState()));
    const res = incantationEnCours(banc.getState())!.result!;
    expect(res.roll).toBe(11);
    expect(res.cast).toBe(true);
    expect(res.isCritical).toBe(true);
  });

  it('01 → DR maximal (Surincantation), pas de Critique ; valeur > cible refusée', () => {
    setupForcedCast();
    banc.getState().jetImposerLeResultat('cascade', 1, idDeLIncantation(banc.getState()));
    const res = incantationEnCours(banc.getState())!.result!;
    expect(res.roll).toBe(1);
    expect(res.isCritical).toBe(false);
    expect(res.sl).toBe(4); // dizaine(45) − dizaine(01)
    banc.getState().jetImposerLeResultat('cascade', 77, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.result!.roll).toBe(1); // inchangé
  });
});

describe('jetImposerLeResultat@cascade — même choix sur une DÉFENSE forcée', () => {
  function setupForcedDefense() {
    seedBattleRng(7);
    const attacker = C({ id: 'E', label: 'Orque', camp: 'ennemis' });
    const defender = C({ id: 'H', label: 'Héros', resilience: 2, pos: { x: 1, y: 0 } });
    const atk = { roll: 30, target: 40, base: 40, success: verdictFixe(true), sl: drFixe(1), isDouble: false };
    banc.setState({
      battle: { combatants: [attacker, defender], log: [] } as never,
      ...defensePosee({
        attackerId: 'E', defenderId: 'H', weapon: { name: 'Gourdin', type: 'melee', damage: { plusBF: false, flat: 4 }, qualities: [] } as never,
        location: null, atk, mode: 'esquive', suite: { mode: 'machine', coup: { passe: PASSE } },
      }, { roll: 95, target: 50, success: verdictFixe(false), sl: drFixe(-4) }),
    });
    banc.getState().jetForcerLaReussite('cascade', idDeLaDefense(banc.getState()));
  }

  it('le force pose `forcee`, puis le défenseur choisit son dé (11 = double)', () => {
    setupForcedDefense();
    const pd = defenseEnCours(banc.getState())!;
    expect(pd.forcee).toBe(true);
    expect(pd.result!.hit).toBe(false); // « vous l'emportez avec au moins DR +1 »
    banc.getState().jetImposerLeResultat('cascade', 11, idDeLaDefense(banc.getState()));
    const after = defenseEnCours(banc.getState())!;
    expect(after.def!.roll).toBe(11);
    expect(after.def!.isDouble).toBe(true);
    expect(after.result!.hit).toBe(false); // l'emporte toujours
    banc.getState().jetImposerLeResultat('cascade', 88, idDeLaDefense(banc.getState())); // > cible (50) : refusé
    expect(defenseEnCours(banc.getState())!.def!.roll).toBe(11);
  });
});
