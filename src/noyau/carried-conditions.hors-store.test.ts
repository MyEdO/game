/**
 * États PORTÉS par l'effet actif de leur source — op `condition { carried: true }` (#1695).
 *
 * RAW (`Source/Warhammer v4 - Livre de base version corrigee/48 - Magie des Couleurs.md` l.495,
 * Transmutation de Chamon) : « le Sort ignore le Bonus d'Endurance et inflige +1 États *Aveuglé*,
 * *Assourdi* et *Sonné*, qui persistent tous pour la durée du Sort. »
 * LDB 16 l.11 : « les pénalités obtenues s'accumulent. »
 * LDB 16 l.117 : « Si vous dépensez un Point de Détermination pour vous débarrasser d'un État
 * *Inconscient*, mais que vous êtes toujours sujet aux causes de cette inconscience, vous gagnez un
 * nouvel État *Inconscient* à la fin du Round. »
 * LDB 17 l.61 : « Retirez un État : si vous retirez l'État à Terre, regagnez 1 Point de Blessure
 * lorsque vous vous mettez debout. » — UN État, jamais la source entière.
 *
 * CHEMIN RÉEL de bout en bout : le Sort du catalogue est lancé par `applyCast` (`noyau/combat/resolutionDuSort`,
 * l'appel même que la confirmation d'incantation fait, `resoudreLeSortDeZone`), la Surincantation de
 * Durée passe par ses pas (`overcast.duration` → `overcastDurationParts`), la Détermination par le
 * noyau (`depenserLaDetermination`) et la fin de Round par ses hooks (`runCombatHooks('onRoundEnd')`,
 * `noyau/combat/roundHooks`).
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { applyCast } from './combat/resolutionDuSort';
import { runCombatHooks } from './combatHooks';
import { effectSourcesOf } from './triggeredEffects';
import { seedBattleRng } from './battleRng';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { findTrappingById, findSpellById } from '../data';
import { overcastDurationParts, overcastSourceOf } from '../engine/overcast';
import { stacks } from '../engine/pionsDEtat';
import {
  ecoulerLeTourDe,
  derivedStacks,
  syncDerivedConditions,
  fenetreDetermination,
  projeterLesEtats,
} from '../engine/conditions';
import { poserLEtat, retirerLEtat } from '../engine/poseDesEtats';
import { dissipateSpell } from '../engine/dispel';
import { suspendSource } from '../engine/suspension';
import { passiveMods } from '../engine/trauma';
import { applyOps } from '../engine/ops';
import { gameOpSchema, mecaniqueDe } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { CHAMPS_EXCLUS_DE_CARRIED } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { versDisque } from '../data/schemas/grammaire/prose';
import { entree as spellEntreeSchema } from '../data/schemas/defs/magie/spells';
import type { Combatant, ActiveEffect } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { Applique } from '../engine/faits';
import type { SpellDuration } from '../engine/spellDuration';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { jetDe } from '../engine/journal.testkit';
import { faitsDe } from '../engine/faits';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

const CHAMON = 'transmutation-de-chamon';
const ETATS = ['aveugle', 'assourdi', 'sonne'] as const;
const SRC = { category: 'spells', id: CHAMON } as const;
/** BFM 3 (Force Mentale 35) : la Durée du Sort vaut 3 Rounds. */
const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 };

const mk = (camp: Combatant['camp'], id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, label: id, camp, characteristics: { ...CHARS },
    wounds: blessuresDeBase(40), advantage: elanFixe(0), conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], items: [], skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide',
    pos: { x: 0, y: 0 }, fate: 0, resolve: 3, engagedWith: [], size: 'moyenne', activeEffects: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }) as unknown as Combatant);

function setBattle(combatants: Combatant[]): void {
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party: [], journal: [], pendingCascade: null, pendingFateSave: null, pendingLogQueue: [] });
}

const cr = (): CastResult => ({ cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false });

/** La vue COURANTE d'un combattant sur le banc (applyCast recompose la liste). */
const vue = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

/**
 * Lance Transmutation de Chamon sur `cible`, `steps` pas de Surincantation de DURÉE — MÊME appel que la
 * confirmation d'incantation (`resoudreLeSortDeZone`, `noyau/combat/lancement.ts` : `overcastDurationParts(overcastSourceOf(spell),
 * pc.overcast?.duration ?? 0)` → `durationMult`/`durationBonusRounds`).
 */
function lancerChamon(caster: Combatant, cible: Combatant, steps = 0): void {
  const spell = findSpellById(CHAMON)!;
  const ocDur = overcastDurationParts(overcastSourceOf(spell), steps);
  const res = evaluateMissile(caster, cible, spell, cr());
  applyCast(banc.getState, banc.setState, PASSE, caster, [cible], spell, res, true, undefined, {
    durationMult: ocDur.mult, durationBonusRounds: ocDur.bonusRounds, overcastDurationSteps: steps,
  });
}

/** Une fin de Round RÉELLE : les hooks de combat, dont `tick-durations` (order 15.5). Rend le journal
 *  que les hooks poussent à leur `sink` (c'est LUI que la boucle de combat déverse). */
function finDeRound(): Applique {
  const lignes: Applique = [];
  runCombatHooks('onRoundEnd', { get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: (e) => lignes.push(e) });
  return lignes;
}

/** Les effets PORTEURS d'États d'un combattant (`ActiveEffect.passive` avec une op `condition`). */
const porteurs = (c: Combatant): ActiveEffect[] => (c.activeEffects ?? []).filter((e) => e.passive?.some((o) => o.op === 'condition'));

let banc: Banc;
let mage: Combatant;
let cible: Combatant;

beforeEach(() => {
  banc = ouvrirLeBanc();
  seedBattleRng(1);
  mage = mk('ennemis', 'mage', { pos: { x: 0, y: 0 } });
  cible = mk('groupe', 'victime', { pos: { x: 2, y: 0 } });
  setBattle([mage, cible]);
});

describe('Transmutation de Chamon — 3 États PORTÉS par l’effet actif du Sort (LDB 48 l.493)', () => {
  it('pose 3 pions DÉRIVÉS du Sort, sans aucune durée propre sur le pion', () => {
    lancerChamon(mage, cible);
    const c = vue(cible.id);
    for (const id of ETATS) {
      expect(stacks(c, id), `l’État ${id} n’est pas posé`).toBe(1);
      expect(derivedStacks(c, id), `l’État ${id} n’est pas MARQUÉ comme dérivé`).toBe(1);
      expect(c.conditions.find((x) => x.id === id)!.derivedFrom!.src).toEqual(SRC);
      expect(c.conditions.find((x) => x.id === id)!.roundsLeft, `l’État ${id} porte une durée PROPRE`).toBeUndefined();
    }
    // UN effet porteur par op (3), chacun à la Durée du Sort (BFM 3 → 3 Rounds).
    expect(porteurs(c)).toHaveLength(3);
    for (const e of porteurs(c)) {
      expect(e.duration).toEqual({ scale: 'rounds', left: 3 });
      expect(e.spell!.spellId).toBe(CHAMON);
    }
    expect(faitsDe(banc.getState().battle!.log.map((l) => l.entree))).toContainEqual(expect.objectContaining({ genre: 'etat', id: 'aveugle', valeur: 1, porte: { src: SRC } }));
  });

  it('Mâchoires d’acier résolu automatiquement laisse le Sonné porté par Chamon', () => {
    const porteur = vue(cible.id);
    porteur.aiControlled = true;
    porteur.characteristics.endurance = 90;
    porteur.talents = [{ talentId: 'machoires-d-acier', times: 1 }];
    seedBattleRng(8);

    lancerChamon(mage, porteur);

    expect(stacks(vue(cible.id), 'sonne')).toBe(1);
    expect(derivedStacks(vue(cible.id), 'sonne')).toBe(1);
    expect(banc.getState().battle!.log.map((l) => l.entree)).toContainEqual(jetDe({ skill: 'resistance' }));
  });

  it('les trois tiennent Round après Round, puis partent TOUS le Round où le Sort expire', () => {
    lancerChamon(mage, cible);
    for (const tour of [1, 2]) {
      finDeRound();
      for (const id of ETATS) expect(stacks(vue(cible.id), id), `l’État ${id} est tombé au Round ${tour}`).toBe(1);
    }
    const lignes = finDeRound(); // 3ᵉ fin de Round : la Durée du Sort est écoulée
    const c = vue(cible.id);
    for (const id of ETATS) expect(stacks(c, id), `l’État ${id} a survécu à son Sort`).toBe(0);
    expect(porteurs(c)).toHaveLength(0);
    expect(faitsDe(lignes), 'les trois États sont tombés sans un fait').toContainEqual(expect.objectContaining({ genre: 'etat', id: 'sonne', valeur: -1, porte: { src: SRC } }));
  });

  it('la DISSIPATION (LDB 46 l.161-165) emporte les trois États, chacun par son fait, et la sortie du Sonné (LDB 16 l.129)', () => {
    lancerChamon(mage, cible);
    const recueil: Applique = [];
    expect(dissipateSpell([vue(cible.id)], CHAMON, mage.id, recueil)).toHaveLength(1);
    const c = vue(cible.id);
    for (const id of ETATS) expect(stacks(c, id), `l’État ${id} a survécu à la Dissipation`).toBe(0);
    expect(recueil, 'la Dissipation dit la fin de chaque effet du Sort et retire trois États').toHaveLength(9);
    expect(faitsDe(recueil).map((f) => (f.genre === 'etat' ? `${f.id}:${f.valeur}` : f.genre)).sort()).toEqual(['assourdi:-1', 'aveugle:-1', 'effet', 'effet', 'effet', 'effet', 'effet', 'extenue:1', 'sonne:-1']);
  });

  it('la Surincantation de Durée (+2 pas) fait tenir les pions ×3 Rounds (×(1+n), LDB 47)', () => {
    lancerChamon(mage, cible, 2);
    expect(porteurs(vue(cible.id))[0].duration, 'la Surincantation n’a pas allongé l’effet porteur').toEqual({ scale: 'rounds', left: 9 });
    for (let i = 0; i < 8; i++) finDeRound();
    for (const id of ETATS) expect(stacks(vue(cible.id), id), `l’État ${id} est tombé avant l’échéance surincantée`).toBe(1);
    finDeRound();
    for (const id of ETATS) expect(stacks(vue(cible.id), id)).toBe(0);
  });

  /** Même geste, sur un Sort à ZONE persistante : la zone tient la MÊME durée surincantée que les
   *  États portés — une seule source de vérité (`overcastDurationParts`, LDB 47 l.15), aucun plancher. */
  function lancerGrandsFeux(caster: Combatant, cible: Combatant, steps = 0): void {
    const spell = findSpellById('grands-feux-d-u-zhul')!;
    const ocDur = overcastDurationParts(overcastSourceOf(spell), steps);
    const res = evaluateMissile(caster, cible, spell, cr());
    applyCast(banc.getState, banc.setState, PASSE, caster, [cible], spell, res, true, undefined, {
      durationMult: ocDur.mult, durationBonusRounds: ocDur.bonusRounds, overcastDurationSteps: steps,
    });
  }

  it('la ZONE d’un Sort suit la MÊME durée surincantée que ses États portés (BFM 3 → 3, +2 pas → 9)', () => {
    lancerGrandsFeux(mage, cible);
    expect(banc.getState().battle!.zones![0].duration, 'la zone ne dure pas la Durée du Sort').toEqual({ scale: 'rounds', left: 3 });

    banc.setState({ battle: { ...banc.getState().battle!, zones: [] } });
    lancerGrandsFeux(mage, vue(cible.id), 2);
    expect(banc.getState().battle!.zones![0].duration, 'la zone ignore les pas de Surincantation').toEqual({ scale: 'rounds', left: 9 });
  });

  it('le BONUS de Rounds (modèle Bénédiction : mult 1, +6 Rounds/pas) atteint la ZONE comme le reste du Sort', () => {
    const spell = findSpellById('grands-feux-d-u-zhul')!;
    const res = evaluateMissile(mage, cible, spell, cr());
    // `overcastDurationParts` DÉCOMPOSE la Surincantation en `mult` ET `bonusRounds` : la zone lit les
    // deux, comme la branche non-zone (`base × mult + bonus`) — sinon le bonus se perdait en route.
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], spell, res, true, undefined, {
      durationMult: 1, durationBonusRounds: 6, overcastDurationSteps: 1,
    });
    expect(banc.getState().battle!.zones![0].duration, 'le bonus de Rounds n’atteint pas la zone').toEqual({ scale: 'rounds', left: 3 + 6 });
  });

  it('deux Chamon = deux effets porteurs = DEUX pions Assourdi (LDB 16 l.11, « les pénalités s’accumulent »)', () => {
    lancerChamon(mage, cible);
    lancerChamon(mage, vue(cible.id));
    const c = vue(cible.id);
    for (const id of ETATS) expect(stacks(c, id), `l’État ${id} ne s’est pas accumulé`).toBe(2);
    expect(derivedStacks(c, 'assourdi')).toBe(2);
    expect(porteurs(c)).toHaveLength(6);
  });

  it('un pion PORTÉ ne roule aucun Test de récupération de fin de Round ; un pion NATIF par-dessus, si', () => {
    lancerChamon(mage, cible);
    // Sonné a un `effects: onRoundEnd` de type `test` (etats.json) : l'énumérateur UNIQUE des sources
    // d'effets déclenchés (`effectSourcesOf` — voie inline ET collecteur de cascade) ne le propose plus.
    expect(effectSourcesOf(vue(cible.id), findTrappingById).some((s) => s.key === 'cond:sonne'), 'un Test de Résistance est proposé pour un Sonné PORTÉ').toBe(false);
    poserLEtat(vue(cible.id), 'sonne', 2, catalogueDuProcessus()); // 2 pions NATIFS par-dessus le pion porté
    const source = effectSourcesOf(vue(cible.id), findTrappingById).find((s) => s.key === 'cond:sonne');
    expect(source, 'le Sonné NATIF ne déclenche plus rien').toBeTruthy();
    expect(source!.stacks, 'le Test porte sur la part NATIVE seule (plancher = pions dérivés)').toBe(2);
  });
});

describe('Détermination sur un État PORTÉ — « Retirez un État » (LDB 17 l.61)', () => {
  it('la dépense du noyau n’écarte QUE l’État visé — les deux autres tiennent, et il revient en fin de Round', () => {
    lancerChamon(mage, cible);
    banc.getState().depenserLaDetermination(cible.id, 'retirerUnEtat', 'sonne');
    const pendant = vue(cible.id);
    expect(pendant.resolve, 'le point de Détermination n’a pas été débité').toBe(2);
    expect(stacks(pendant, 'sonne'), 'la Détermination n’a pas écarté le Sonné').toBe(0);
    expect(stacks(pendant, 'aveugle'), 'la Détermination a emporté l’Aveuglé en prime').toBe(1);
    expect(stacks(pendant, 'assourdi'), 'la Détermination a emporté l’Assourdi en prime').toBe(1);
    // LDB 16 l.117 : la cause tient toujours → l'État revient à la fin du Round.
    finDeRound();
    expect(stacks(vue(cible.id), 'sonne'), 'le Sonné n’est pas revenu une fois la fenêtre refermée').toBe(1);
  });

  it('DEUX dépenses ouvrent DEUX fenêtres : Sonné ET Aveuglé partent, Assourdi tient, les deux reviennent', () => {
    lancerChamon(mage, cible);
    banc.getState().depenserLaDetermination(cible.id, 'retirerUnEtat', 'sonne');
    banc.getState().depenserLaDetermination(cible.id, 'retirerUnEtat', 'aveugle');
    const pendant = vue(cible.id);
    expect(pendant.resolve, 'les deux points n’ont pas été débités').toBe(1);
    expect(stacks(pendant, 'sonne')).toBe(0);
    expect(stacks(pendant, 'aveugle'), 'la 2ᵉ fenêtre a écrasé la 1ʳᵉ (un seul effectId)').toBe(0);
    expect(stacks(pendant, 'assourdi'), 'l’Assourdi est parti sans qu’aucun point ne le vise').toBe(1);
    finDeRound();
    const apres = vue(cible.id);
    for (const id of ETATS) expect(stacks(apres, id), `l’État ${id} n’est pas revenu (LDB 16 l.117)`).toBe(1);
  });

  it('la fenêtre n’écarte QUE l’État : les autres passifs de la MÊME source continuent d’être émis', () => {
    lancerChamon(mage, cible);
    const c = vue(cible.id);
    // Un passif NON-État porté par le MÊME Sort (canal `ActiveEffect.passive`, #1695).
    c.activeEffects!.push({ label: 'Transmutation de Chamon', bonus: 0, duration: { scale: 'rounds', left: 3 }, sourceSpellId: CHAMON, passive: [{ op: 'skillMod', skill: { id: 'escalade' }, mod: -10 }] });
    const fenetre = fenetreDetermination(c, 'sonne', 0)!;
    suspendSource(c, SRC, fenetre, 'Détermination (conscience)', 'determination-conscience:sonne', 'sonne');
    syncDerivedConditions(c);
    expect(stacks(c, 'sonne')).toBe(0);
    expect(passiveMods(c).some((m) => m.op.op === 'skillMod' && m.src?.id === CHAMON), 'la fenêtre a emporté un modificateur qui n’est pas un État').toBe(true);
  });
});

describe('Verrou d’État (LDB 18) et source d’un pion dérivé', () => {
  it('la fin de la source emporte le pion PORTÉ et laisse le pion NATIF verrouillé', () => {
    lancerChamon(mage, cible);
    const c = vue(cible.id);
    // Un Critique pose un 2ᵉ Aveuglé, VERROUILLÉ « tant que tous les Hémorragique ne sont pas éliminés »
    // (Tête 46-50) — le porteur en a un, le verrou tient.
    poserLEtat(c, 'hemorragique', 1, catalogueDuProcessus(), { auteur: null });
    poserLEtat(c, 'aveugle', 1, catalogueDuProcessus(), { pose: { lockedUntil: { kind: 'compare', subject: { who: 'target', etat: 'hemorragique' }, op: '==', value: 0 } } });
    expect(stacks(c, 'aveugle')).toBe(2);
    for (let i = 0; i < 3; i++) finDeRound(); // le Sort expire
    const apres = vue(cible.id);
    expect(stacks(apres, 'aveugle'), 'le pion NATIF verrouillé est parti avec la source').toBe(1);
    expect(derivedStacks(apres, 'aveugle'), 'le marquage a survécu à la fin de la source').toBe(0);
    expect(stacks(apres, 'sonne'), 'le Sonné porté n’est pas parti').toBe(0);
  });

  it('un pion ENTIÈREMENT dérivé part avec sa source même si un verrou a été posé par ailleurs', () => {
    lancerChamon(mage, cible);
    const c = vue(cible.id);
    projeterLesEtats(c, c.conditions.map((x) => (x.id === 'sonne' ? { ...x, unlockBy: 'medicalAid' as const } : x))); // verrou d'acte de soin (LDB 18)
    for (let i = 0; i < 3; i++) finDeRound();
    expect(stacks(vue(cible.id), 'sonne'), 'un pion verrouillé a survécu à la source qui le portait').toBe(0);
  });

  it('un retrait NATIF reste INERTE sur un pion verrouillé (LDB 18) — le verrou ne protège que de LUI', () => {
    const c = mk('groupe', 'blesse');
    poserLEtat(c, 'aveugle', 1, catalogueDuProcessus(), { pose: { unlockBy: 'medicalAid' } });
    retirerLEtat(c, 'aveugle', 1, catalogueDuProcessus());
    expect(stacks(c, 'aveugle'), 'le verrou d’acte de soin n’a pas tenu contre un retrait natif').toBe(1);
  });
});

describe('op `condition { carried }` — refus NOMINATIFS (#1695)', () => {
  const refus = (op: Record<string, unknown>): string => {
    const r = parserSousCatalogue(gameOpSchema, op, catalogueDuProcessus());
    expect(r.success, `la forme ${JSON.stringify(op)} a été ACCEPTÉE`).toBe(false);
    return r.success ? '' : r.error.issues.map((i) => i.message).join(' | ');
  };
  /** Une valeur NON NULLE plausible par champ exclu — la liste close est parcourue ENTIÈREMENT. */
  const valeurs: Record<(typeof CHAMPS_EXCLUS_DE_CARRIED)[number], unknown> = {
    finDeRencontre: true, perRound: true,
    lockedUntil: { kind: 'always' }, unlockBy: 'medicalAid',
    escapeStrength: 40, escapeThreshold: 3, entangleOnFail: true, struggleDamage: 2, difficulty: 'difficile', argDifficulty: true, grapple: true,
  };

  it('chaque champ de `CHAMPS_EXCLUS_DE_CARRIED` est refusé en se NOMMANT — fin de rencontre, récurrence, verrous ET champs de lutte', () => {
    for (const champ of CHAMPS_EXCLUS_DE_CARRIED) {
      expect(refus({ op: 'condition', id: { id: 'empetre' }, carried: true, [champ]: valeurs[champ] })).toContain(`« ${champ} »`);
    }
    // Les 5 champs de LUTTE sont nommément couverts : ils seraient PERDUS à la pose (`applyOps`).
    expect(CHAMPS_EXCLUS_DE_CARRIED).toContain('escapeStrength');
    expect(CHAMPS_EXCLUS_DE_CARRIED).toContain('grapple');
  });

  it('« carried » à durée propre, en Rounds ou d’horloge, passe ; une durée SANS « carried » passe ; sans durée, il est refusé hors d’une source qui la donne', () => {
    expect(refus({ op: 'condition', id: { id: 'sonne' }, carried: true })).toContain('« carried ») exige une durée');
    expect(parserSousCatalogue(mecaniqueDe({ dureeDeLaSource: 'admis' }).gameOp, { op: 'condition', id: { id: 'sonne' }, carried: true }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'condition', id: { id: 'sonne' }, carried: true, durationRounds: 3 }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'condition', id: { id: 'sonne' }, carried: true, durationHours: 3 }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'condition', id: { id: 'sonne' }, durationRounds: 3 }, catalogueDuProcessus()).success).toBe(true);
    expect(parserSousCatalogue(gameOpSchema, { op: 'condition', id: { id: 'empetre' }, escapeStrength: 40 }, catalogueDuProcessus()).success).toBe(true);
  });

  it('« carried » sans DURÉE de contexte : erreur nommée, rien posé (#6723)', () => {
    const c = mk('groupe', 'seul');
    expect(() => applyOps(c, [{ op: 'condition', id: { id: 'sonne' }, carried: true }], { auteurId: null, idNeuf: idsDeTest })).toThrow(/durée de l’op.*condition/);
    expect(stacks(c, 'sonne'), 'un État PORTÉ a été posé sans source à durée — il serait permanent').toBe(0);
    expect(c.activeEffects ?? [], 'un effet porteur PERMANENT a été posé').toHaveLength(0);
  });

  it('un Sort à Durée INSTANTANÉE portant un `carried` est refusé au parse du document', () => {
    const { variants: _deCoeur, ...base } = versDisque(findSpellById(CHAMON)!);
    const ok = parserSousCatalogue(spellEntreeSchema, JSON.parse(JSON.stringify(base)), catalogueDuProcessus());
    expect(ok.success, 'le Sort RÉEL, à Durée en Rounds, doit passer').toBe(true);
    const instantane = { ...JSON.parse(JSON.stringify(base)), duration: { kind: 'instant' } };
    const ko = parserSousCatalogue(spellEntreeSchema, instantane, catalogueDuProcessus());
    expect(ko.success, 'un Sort instantané portant trois États « pour la durée du Sort » a été ACCEPTÉ').toBe(false);
    expect(ko.success ? '' : ko.error.issues.map((i) => i.message).join(' | ')).toContain('op « condition » : un État porté (« carried ») exige une durée');
    const aDureePropre = { ...instantane, effects: JSON.parse(JSON.stringify(instantane.effects).replace(/"carried":true/g, '"carried":true,"durationRounds":2')) };
    expect(parserSousCatalogue(spellEntreeSchema, aDureePropre, catalogueDuProcessus()).success, 'un `carried` à durée propre se date lui-même').toBe(true);
  });
});

describe('pose d’un État porté : la durée dite au journal (#4948)', () => {
  it('deux porteurs du même État : la re-pose dit le reste du porteur le PLUS LONG', () => {
    const c = mk('groupe', 'deux');
    for (const n of [2, 7]) applyOps(c, [{ op: 'condition', id: { id: 'inconscient' }, value: 1, carried: true, durationRounds: n }], { auteurId: null, idNeuf: idsDeTest, label: 'Purifier la chair' });
    projeterLesEtats(c, c.conditions.filter((x) => x.id !== 'inconscient'));
    expect(faitsDe(syncDerivedConditions(c))).toEqual([expect.objectContaining({ genre: 'etat', id: 'inconscient', valeur: 1, duree: { rounds: 7 } })]);
  });
});

/** LRCC 23 l.459-467. Le DR compté est celui DU LANCER ; chaque site d'un lancement (effet, zone,
 *  invocation) reçoit la MÊME durée résolue. BFM 3 et DR 3 : 6 Rounds. */
describe('Durée au DR du lancer (LRCC 23 l.459-467)', () => {
  const DUREE_AU_DR: SpellDuration = { kind: 'rounds', value: { sum: [{ bonusOf: 'force-mentale' }, { dr: true }] } };
  const auDR = (id: string) => ({ ...findSpellById(id)!, duration: DUREE_AU_DR });
  const aDR3 = (): CastResult => ({ ...cr(), sl: drFixe(3) });

  it('les effets d’un Projectile durent BFM + DR Rounds', () => {
    const spell = auDR(CHAMON);
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], spell, evaluateMissile(mage, cible, spell, aDR3()), true);
    expect(porteurs(vue(cible.id))).toHaveLength(3);
    for (const e of porteurs(vue(cible.id))) expect(e.duration).toEqual({ scale: 'rounds', left: 6 });
  });

  it('les effets d’un Sort hors Projectile durent BFM + DR Rounds', () => {
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], auDR(CHAMON), aDR3(), false);
    expect(porteurs(vue(cible.id))).toHaveLength(3);
    for (const e of porteurs(vue(cible.id))) expect(e.duration).toEqual({ scale: 'rounds', left: 6 });
  });

  it('la ZONE du Sort dure BFM + DR Rounds', () => {
    const spell = auDR('grands-feux-d-u-zhul');
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], spell, evaluateMissile(mage, cible, spell, aDR3()), true);
    expect(banc.getState().battle!.zones![0].duration).toEqual({ scale: 'rounds', left: 6 });
  });

  it('l’INVOCATION dure BFM + DR Rounds', () => {
    applyCast(banc.getState, banc.setState, PASSE, mage, [cible], auDR('hurlement-du-loup'), aDR3(), false);
    const invoque = banc.getState().battle!.combatants.find((c) => c.summon);
    expect(invoque?.summon?.expiresAtRound, 'round 1 + 6 Rounds').toBe(7);
  });
});

describe('un État porté jusqu’à la fin du prochain Tour de son auteur (CRB 070 l.347)', () => {
  const OP = { op: 'condition', id: { id: 'sonne' }, carried: true, jusquALaFinDuProchainTour: true } as const;
  const sonner = (tourDeLAuteur: boolean) => {
    const c = mk('ennemis', 'E9');
    applyOps(c, [OP], { catalogue: catalogueDuProcessus(), auteurId: 'M', tourDeLAuteur, idNeuf: idsDeTest });
    return c;
  };
  const finsDeTour = (c: Combatant, par: string, n: number) => Array.from({ length: n }, () => { ecoulerLeTourDe(c, par, 'fin'); return stacks(c, 'sonne'); });
  it('posé au Tour de l’auteur, il passe ce Tour et finit au suivant', () => {
    const c = sonner(true);
    expect(stacks(c, 'sonne')).toBe(1);
    expect(finsDeTour(c, 'M', 2)).toEqual([1, 0]);
  });
  it('posé hors de son Tour, il finit au premier ; les Tours du porteur ne le comptent pas', () => {
    const c = sonner(false);
    expect(finsDeTour(c, 'E9', 2)).toEqual([1, 1]);
    expect(finsDeTour(c, 'M', 1)).toEqual([0]);
  });
  it('la grammaire refuse l’échéance sans « carried », et deux échéances', () => {
    const { carried: _porte, ...sansPorteur } = OP;
    const juge = (op: object) => parserSousCatalogue(gameOpSchema, op, catalogueDuProcessus()).success;
    expect([juge(OP), juge(sansPorteur), juge({ ...OP, durationRounds: 1 })]).toEqual([true, false, false]);
  });
});
