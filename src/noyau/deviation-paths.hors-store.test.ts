/**
 * Déviation Critique RAW-complète sur les TROIS chemins de Blessure Critique (LDB 63 l.30 + LDB 18 l.53) :
 * mêlée (`applyAttackResult`), Test opposé (`applyCoupCritiqueSec`) et Projectile magique (`appliquerTouchePourCible`
 * dans `applyCast`). Vérifie la mutualisation : l'ENNEMI dévie AUTO (rule-gated), le HÉROS blindé CHOISIT
 * (étape Dévier/Subir), l'overkill (dépassement) est couvert sur la mêlée ET la magie (RAW complet,
 * LDB 63 l.30 : toute Blessure Critique en zone blindée est déviable), et la déviabilité d'un Projectile se
 * lit sur la pièce, comme en mêlée (LDB 63 l.13 ; #1595 c.6232294713).
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import type { CombatEventCtx } from './combatEvents';
import { hasCondition } from '../engine/conditions';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCoupCritiqueSec } from './combat/critiquesDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { resolveDeviation } from './combat/suiteDuCoup';
import { instantaneAvantLeCoup } from './combat/critique';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { seedBattleRng, battleRng } from './battleRng';
import { makeRNG } from '../engine/dice';
import { critTableRows, critTableKeyFor, type CritiqueDuCombattant } from '../engine/critical';
import { blessuresDeLaLigne, deDeLaLocalisation } from '../engine/critical.testkit';
import { hitLocationByShape } from '../engine/localisationDuCoup';
import { setRule } from '../engine/policy';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant, HitLocation, Weapon } from '../engine/types';
import type { AttackResult } from '../engine/modeDeCombat';
import { stepInteraction } from './interactionDEtape';
import { MAIN_RENDUE } from './effets/marche';
import { avanceEtapeCascade, avanceJusquAuGenre, draineCascade, tirerLesLocalisations, tirerLaSeverite } from './cascade.testkit';
import { t as tr } from '../i18n';
import { avecLesTables } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { LOCALISATIONS_DE_COUP } from '../engine/types';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { critiquesDe, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { COND } from '../engine/etatsNommes';
import { emptyScene } from './monde/sceneNeuve';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 30, sociabilite: 30 };

const mk = (camp: Combatant['camp'], id: string, over: Partial<Combatant> = {}): Combatant =>
  (combattantDeTest({
    id, label: id, camp, important: true /* LDB 18 l.44 : hors Mort subite */, characteristics: { ...CHARS },
    wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], items: [], skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide',
    pos: { x: 0, y: 0 }, fate: 0, engagedWith: [], size: 'moyenne',
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }));

const uniformArmour = (pa: number) => ({ tete: pa, brasG: pa, brasD: pa, corps: pa, jambeG: pa, jambeD: pa });
const armourSum = (c: Combatant) => Object.values(c.armour as Record<string, number>).reduce((a, b) => a + b, 0);

// Mage avec Diction instinctive → un double d'Incantation ne déclenche pas d'Imparfaite Mineure parasite
// (on isole l'étape de Déviation dans la cascade).
const mage = (camp: Combatant['camp'], id: string): Combatant =>
  mk(camp, id, { wounds: blessuresDeBase(12), talents: [{ talentId: 'diction-instinctive', times: 1 }] as never });

// Sort Projectile arcane MINIMAL (curé=non → pas de Flow d'effet) ; `damage` ADDITIF (+ DR + BFM).
const missileSpell = (over: Record<string, unknown> = {}): never =>
  ({ id: 'dard-test', label: 'Dard', famille: 'arcane', cn: 0, range: null, target: 1, duration: null, desc: '', source: { book: 'LDB', page: 0 }, missile: true, damage: 8, ...over }) as never;

function setBattle(combatants: Combatant[]): void {
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party: [], journal: [], pendingCascade: null, pendingFateSave: null, pendingLogQueue: [] });
}

const devSteps = () => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'deviation');
const live = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;

// Applique un Projectile magique déjà résolu (incantation figée) via le vrai chemin `applyCast`, puis tire ses nouvelles
// Localisations, sauf `aTirer`.
function castMissile(caster: Combatant, target: Combatant, spell: never, opts: { critical: boolean; sl?: number; extraTargets?: Combatant[]; aTirer?: boolean }): void {
  const cr: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(opts.sl ?? 2), isCritical: opts.critical, isFumble: false };
  const mres = evaluateMissile(caster, target, spell, cr);
  applyCast(banc.getState, banc.setState, PASSE, caster, [target, ...(opts.extraTargets ?? [])], spell, mres, true, opts.critical ? 'critique' : undefined);
  if (!opts.aTirer) tirerLesLocalisations(banc.getState);
}

// ── Projectile : la Déviation se lit sur la pièce, comme en mêlée ─────────────
// LDB 63 l.13, l.30, l.32 ; LDB 48 l.397 ; #1595 c.6232294713.
describe('Projectile magique — Déviation lue sur la pièce (LDB 63 l.13, l.30, l.32 ; #1595 c.6232294713)', () => {
  beforeEach(() => seedBattleRng(99));
  const cr: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(2), isCritical: true, isFumble: false };
  const mailles = (): Partial<Combatant> => ({
    armour: uniformArmour(4),
    items: [{ uid: 'mail', name: 'Cotte de mailles', kind: 'armor', equipped: true, pa: 4, locs: [...LOCALISATIONS_DE_COUP], subType: 'mailles', qualities: [] } as never],
  });
  /** Les voies de la fenêtre ouverte par l'Incantation critique du Projectile `spell` sur le héros `t`. */
  const voies = (t: Combatant, spell: never) => {
    setBattle([mage('ennemis', 'e-mage'), t]);
    castMissile(live('e-mage'), t, spell, { critical: true });
    return devSteps()[0]?.options?.map((o) => o.key);
  };
  /** Les PB du héros `t` après « Dévier », et les Blessures du coup à PA pleins. */
  const devie = (t: Combatant, spell: never) => {
    const caster = mage('ennemis', 'e-mage');
    const aPleinesPA = evaluateMissile(caster, t, spell, cr).woundsLost ?? 0;
    setBattle([caster, t]);
    castMissile(caster, t, spell, { critical: true });
    const tiree = tirerLaSeverite(banc.getState);
    resolveDeviation(banc.getState, banc.setState, tiree.id, tiree.deviation!, true);
    return { aPleinesPA, cible: live(t.id) };
  };

  it('D1 sort `bypass`, pièce sacrifiable : la fenêtre offre la Déviation', () => {
    expect(voies(mk('groupe', 'T', { armour: uniformArmour(4) }), missileSpell({ bypass: 'all' }))).toEqual(['devier', 'subir']);
  });

  it('D2 Domaine des Ombres, pièce non magique : la fenêtre offre la Déviation', () => {
    expect(voies(mk('groupe', 'T', { armour: uniformArmour(4) }), missileSpell({ domain: { id: 'ombres' } }))).toEqual(['devier', 'subir']);
  });

  it('un dormeur réveillé par le Projectile : l’incident survit à la fenêtre de Déviation jusqu’à la ligne appliquée (LDB 47 l.275)', () => {
    const t = mk('groupe', 'T', { armour: uniformArmour(4) });
    applyOps(t, [
      { op: 'condition', id: { id: COND.inconscient }, carried: true },
      { op: 'effetsDeclenches', effects: [{ trigger: 'onStartled', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'removeCondition', id: { id: COND.inconscient }, value: 1 }] } } }] },
    ] as GameOp[], { auteurId: null, idNeuf: idsDeTest, defaultDurationRounds: 6, source: { kind: 'sort', id: 'sommeil-de-fixture' }, label: 'Sommeil', catalogue: banc.getState().catalogue });
    setBattle([mage('ennemis', 'e-mage'), t]);
    castMissile(live('e-mage'), t, missileSpell({ bypass: 'all' }), { critical: true });
    const tiree = tirerLaSeverite(banc.getState);
    expect(banc.getState().battle!.log.filter((l) => l.entree.sorte === 'coup'), 'rien n’est dit avant la reprise').toEqual([]);
    resolveDeviation(banc.getState, banc.setState, tiree.id, tiree.deviation!, true);
    const coups = banc.getState().battle!.log.map((l) => l.entree).filter((e) => e.sorte === 'coup');
    expect(coups).toEqual([expect.objectContaining({ incidents: [{ genre: 'reveil' }] })]);
  });

  it('D3 aucune pièce à la Localisation : la fenêtre ne porte que le dé', () => {
    expect(voies(mk('groupe', 'T'), missileSpell())).toBeUndefined();
  });

  it('F5 sort `bypass` dévié : la pièce perd 1 PA, Blessure supplémentaire 0', () => {
    const { aPleinesPA, cible } = devie(mk('groupe', 'T', { armour: uniformArmour(4) }), missileSpell({ bypass: 'all' }));
    expect(aPleinesPA).toBeGreaterThan(0);
    expect(armourSum(cible)).toBe(23);
    expect(cible.wounds.current).toBe(30 - aPleinesPA);
    expect(cible.criticalWounds ?? 0).toBe(0);
  });

  it("F5' Métal contre mailles, dévié : les Blessures du coup restent celles de la frappe (LDB 48 l.397)", () => {
    const caster = mage('ennemis', 'e-mage');
    const sansDomaine = evaluateMissile(caster, mk('groupe', 'T', mailles()), missileSpell(), cr).woundsLost ?? 0;
    const { aPleinesPA, cible } = devie(mk('groupe', 'T', mailles()), missileSpell({ domain: { id: 'metal' } }));
    expect(aPleinesPA, 'le Métal ignore les mailles et ajoute leurs PA').toBeGreaterThan(sansDomaine);
    expect(cible.wounds.current).toBe(30 - aPleinesPA);
    expect(cible.criticalWounds ?? 0).toBe(0);
  });

  // LDB 63 l.30, l.32 ; LDB 18 l.53 ; #1595 c.6240485441 Q1.
  it('F6 Critique dévié : la ligne de table ne retire aucun PB, seules les Blessures du coup tombent', () => {
    const spell = missileSpell({ bypass: 'all' });
    const tranche = (devier: boolean) => {
      const caster = mage('ennemis', 'e-mage');
      const t = mk('groupe', 'T', { armour: uniformArmour(4) });
      const aPleinesPA = evaluateMissile(caster, t, spell, cr).woundsLost ?? 0;
      setBattle([caster, t]);
      castMissile(caster, t, spell, { critical: true });
      const [etape] = devSteps();
      const ligne = critTableRows('ldb', critTableKeyFor(etape.critSeverity!.location))
        .filter((e) => !e.lethal)
        .reduce((a, e) => (blessuresDeLaLigne(e.ops ?? []) > blessuresDeLaLigne(a.ops ?? []) ? e : a));
      banc.getState().jetImposerLeResultat('cascadeTirage', ligne.max - (etape.table?.mod ?? 0), etape.id);
      const [tiree] = devSteps();
      const dev = tiree.deviation!;
      expect(dev.crit.critique.rangee.id, 'le dé posé atteint la ligne choisie').toBe(ligne.id);
      resolveDeviation(banc.getState, banc.setState, tiree.id, dev, devier);
      return { aPleinesPA, perte: blessuresDeLaLigne(ligne.ops ?? []), cible: live('T') };
    };
    const subi = tranche(false);
    expect(subi.perte, 'la ligne retire des PB').toBeGreaterThan(0);
    expect(subi.cible.wounds.current).toBe(30 - subi.aPleinesPA - subi.perte);
    const devie = tranche(true);
    expect(armourSum(devie.cible)).toBe(23);
    expect(devie.cible.wounds.current).toBe(30 - devie.aPleinesPA);
    expect(devie.cible.criticalWounds ?? 0).toBe(0);
  });
});

// ── Recompte à PA−n : les pas de Dégâts ne changent pas l'écart ────────────────
describe('Projectile magique — recompte à PA−n (LDB 63 l.32 ; VDM 10 l.198)', () => {
  const caster = mage('ennemis', 'C');
  const cr: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(2), isCritical: true, isFumble: false };

  // Les Blessures d'une touche Déviée se relisent à PA−n avec les MÊMES pas de Dégâts (`VDM 10 l.198`) :
  // l'écart PA−1 ne dépend pas des pas alloués.
  it('avec des pas de Dégâts alloués (Surincantation VDM) → même écart PA−1 qu\'à 0 pas', () => {
    setRule('magie-vdm-incantation', true);
    const ecart = (pas: number) => (evaluateMissile(caster, mk('groupe', 'T', { armour: uniformArmour(3) }), missileSpell(), cr, 'corps', pas).woundsLost ?? 0)
      - (evaluateMissile(caster, mk('groupe', 'T', { armour: uniformArmour(4) }), missileSpell(), cr, 'corps', pas).woundsLost ?? 0);
    expect(ecart(3)).toBe(ecart(0));
    expect(ecart(3)).toBe(1);
  });
});

// ── Chemin opposé : HÉROS blindé → étape `self` (Dévier/Subir) ─────────────────
describe('Test opposé — HÉROS blindé : étape de déviation `self` (LDB 14 l.3 + LDB 63 l.30)', () => {
  beforeEach(() => seedBattleRng(7));

  it('héros victime AVEC armure → pousse une étape `self` (Critique « sec », overkill 0)', () => {
    const v = mk('groupe', 'V', { armour: uniformArmour(3) });
    setBattle([v]);
    applyCoupCritiqueSec(banc.getState, banc.setState, v, 11, 'double', {}, [], undefined, instantaneAvantLeCoup(v));
    tirerLesLocalisations(banc.getState);
    const dev = tirerLaSeverite(banc.getState).deviation;
    expect(dev?.mode).toBe('self');
    if (dev?.mode === 'self') {
      expect(dev.origine).toBe('coup-critique');
      expect(dev.overkill).toBe(0);
    }
    expect(live('V').criticalWounds ?? 0).toBe(0); // suspendu : application différée à ce stade
  });

  it('« Dévier » → −1 PA, Critique ignoré (criticalWounds inchangé)', () => {
    const v = mk('groupe', 'V', { armour: uniformArmour(3) });
    setBattle([v]);
    applyCoupCritiqueSec(banc.getState, banc.setState, v, 11, 'double', {}, [], undefined, instantaneAvantLeCoup(v));
    tirerLesLocalisations(banc.getState);
    const tiree = tirerLaSeverite(banc.getState);
    resolveDeviation(banc.getState, banc.setState, tiree.id, tiree.deviation!, true);
    expect(armourSum(live('V'))).toBe(17); // 18 − 1
    expect(live('V').criticalWounds ?? 0).toBe(0);
  });

  it('« Subir » → Critique appliqué (criticalWounds +1, PA intacte)', () => {
    const v = mk('groupe', 'V', { armour: uniformArmour(3) });
    setBattle([v]);
    applyCoupCritiqueSec(banc.getState, banc.setState, v, 11, 'double', {}, [], undefined, instantaneAvantLeCoup(v));
    tirerLesLocalisations(banc.getState);
    const tiree = tirerLaSeverite(banc.getState);
    resolveDeviation(banc.getState, banc.setState, tiree.id, tiree.deviation!, false);
    expect(armourSum(live('V'))).toBe(18); // PA intacte
    expect(live('V').criticalWounds ?? 0).toBe(1);
  });
});

// ── Chemin magie : HÉROS blindé (Dévier/Subir) + ENNEMI auto + multi-cibles ───
// Le Projectile passe par le plan PARTAGÉ avec le coup d'arme (#1595 corrb-3b C1) : sa fenêtre est celle de
// la mêlée — la sévérité se tire DANS l'étape, et rien n'est muté avant la dernière décision.
describe('Projectile magique — Déviation Critique (LDB 46 l.30 + LDB 63 l.30)', () => {
  beforeEach(() => seedBattleRng(99));

  it('HÉROS blindé : Incantation Critique → UNE fenêtre (sévérité + Dévier/Subir), aucune mutation avant la décision', () => {
    const caster = mage('ennemis', 'e-mage');
    const t = mk('groupe', 'h-cible', { armour: uniformArmour(4) });
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: true });
    expect(devSteps()).toHaveLength(1);
    expect(devSteps()[0].critSeverity?.mode).toBe('projectile');
    expect(devSteps()[0].critSeverity?.origine).toBe('coup-critique');
    expect(devSteps()[0].options?.map((o) => o.key)).toEqual(['devier', 'subir']);
    const dev = tirerLaSeverite(banc.getState).deviation!;
    expect(dev.mode).toBe('projectile');
    expect(dev.reveal.title, 'l’Incantation critique est un Coup Critique').toBe(tr('step.coupCritique'));
    expect(live('h-cible').wounds.current).toBe(30);
    expect(live('h-cible').criticalWounds ?? 0).toBe(0);
  });

  it('HÉROS « Dévier » → −1 PA + Blessures recalculées, Critique ignoré', () => {
    const caster = mage('ennemis', 'e-mage');
    const t = mk('groupe', 'h-cible', { armour: uniformArmour(4) });
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: true });
    const tiree = tirerLaSeverite(banc.getState);
    resolveDeviation(banc.getState, banc.setState, tiree.id, tiree.deviation!, true);
    const h = live('h-cible');
    expect(armourSum(h)).toBe(23);          // 24 − 1 PA sacrifié
    expect(h.wounds.current).toBe(23);      // 30 − 6 (base) − 1 (recalcul PA−1)
    expect(h.criticalWounds ?? 0).toBe(0);  // Critique dévié
  });

  it('HÉROS « Subir » → Critique appliqué (criticalWounds +1)', () => {
    const caster = mage('ennemis', 'e-mage');
    const t = mk('groupe', 'h-cible', { armour: uniformArmour(4) });
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: true });
    const tiree = tirerLaSeverite(banc.getState);
    resolveDeviation(banc.getState, banc.setState, tiree.id, tiree.deviation!, false);
    expect(live('h-cible').criticalWounds ?? 0).toBe(1);
  });

  it('ENNEMI blindé : Incantation Critique → dévie AUTO (−1 PA, Critique ignoré, AUCUNE étape)', () => {
    const caster = mage('groupe', 'h-mage');
    const t = mk('ennemis', 'e-cible', { armour: uniformArmour(4) });
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: true });
    expect(devSteps().length).toBe(0);          // pas de choix : auto
    expect(armourSum(live('e-cible'))).toBe(23); // 24 − 1
    expect(live('e-cible').criticalWounds ?? 0).toBe(0);
  });

  it('ENNEMI : règle OFF → ne dévie PLUS, subit le Critique (criticalWounds +1, PA intacte)', () => {
    reglerLaPartie('combat-deviation-critique', false);
    const caster = mage('groupe', 'h-mage');
    const t = mk('ennemis', 'e-cible', { armour: uniformArmour(4) });
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: true });
    expect(devSteps()[0]?.options, 'la fenêtre ne porte que le dé').toBeUndefined();
    draineCascade(banc.getState);
    expect(armourSum(live('e-cible'))).toBe(24); // PA intacte
    expect(live('e-cible').criticalWounds ?? 0).toBe(1);
  });

  it('multi-cibles (Surincantation) : 2 héros blindés → 2 fenêtres INDÉPENDANTES', () => {
    const caster = mage('ennemis', 'e-mage');
    const t1 = mk('groupe', 'h1', { armour: uniformArmour(4) });
    const t2 = mk('groupe', 'h2', { armour: uniformArmour(4) });
    setBattle([caster, t1, t2]);
    castMissile(caster, t1, missileSpell(), { critical: true, extraTargets: [t2] });
    const fenetres = [avanceJusquAuGenre(banc.getState, 'deviation')];
    avanceEtapeCascade(banc.getState);
    fenetres.push(avanceJusquAuGenre(banc.getState, 'deviation'));
    expect(fenetres.map((s) => [s.critSeverity?.mode, s.critSeverity?.targetId])).toEqual([['projectile', 'h1'], ['projectile', 'h2']]);
  });

  it('OVERKILL (dépassement) héros blindé, sans double → fenêtre (origine dépassement, overkill>0)', () => {
    const caster = mage('ennemis', 'e-mage');
    const t = mk('groupe', 'h-cible', { armour: uniformArmour(4), wounds: blessuresDeBase(30, 5) });
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: false }); // non-double → dépassement seul (5 PB < 6 dégâts)
    const sev = devSteps()[0]?.critSeverity;
    expect(sev?.mode).toBe('projectile');
    expect(sev?.origine).toBe('depassement');
    expect(sev?.overkill).toBeGreaterThan(0);   // le Critique d'overkill garde sa sévérité
    expect(tirerLaSeverite(banc.getState).deviation!.reveal.title, 'le dépassement n’est pas un Coup Critique').toBe(tr('step.blessureCritique'));
    expect(live('h-cible').criticalWounds ?? 0).toBe(0); // suspendu
  });

  it('OVERKILL héros « Subir » → Blessure Critique de dépassement appliquée (criticalWounds +1)', () => {
    const caster = mage('ennemis', 'e-mage');
    const t = mk('groupe', 'h-cible', { armour: uniformArmour(4), wounds: blessuresDeBase(30, 5) });
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: false });
    const tiree = tirerLaSeverite(banc.getState);
    resolveDeviation(banc.getState, banc.setState, tiree.id, tiree.deviation!, false);
    expect(live('h-cible').criticalWounds ?? 0).toBe(1);
  });

  it('OVERKILL héros « Dévier » → −1 PA, Critique de dépassement ignoré', () => {
    const caster = mage('ennemis', 'e-mage');
    const t = mk('groupe', 'h-cible', { armour: uniformArmour(4), wounds: blessuresDeBase(30, 5) });
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: false });
    const tiree = tirerLaSeverite(banc.getState);
    resolveDeviation(banc.getState, banc.setState, tiree.id, tiree.deviation!, true);
    expect(armourSum(live('h-cible'))).toBe(23); // 24 − 1
    expect(live('h-cible').criticalWounds ?? 0).toBe(0);
  });

  it('OVERKILL ennemi blindé, sans double → dévie AUTO (−1 PA, Critique ignoré, AUCUNE étape)', () => {
    const caster = mage('groupe', 'h-mage');
    const t = mk('ennemis', 'e-cible', { armour: uniformArmour(4), wounds: blessuresDeBase(30, 5) });
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: false });
    expect(devSteps().length).toBe(0);
    expect(armourSum(live('e-cible'))).toBe(23);
    expect(live('e-cible').criticalWounds ?? 0).toBe(0);
  });

  it("'ldb' : Incantation critique qui DÉPASSE → deux Blessures critiques, à la même Localisation (LDB 46 l.30 ; LDB 18 l.17, l.53)", () => {
    const caster = mage('groupe', 'h-mage');
    const t = mk('ennemis', 'e-cible', { wounds: blessuresDeBase(30, 5) });
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: true });
    const fenetres = new Set<string>();
    const stop = banc.subscribe((s) => { for (const etape of s.pendingCascade?.participants ?? []) if (etape.critSeverity) fenetres.add(etape.critSeverity.location); });
    draineCascade(banc.getState, 200, () => 1);
    stop();
    expect(live('e-cible').criticalWounds).toBe(2);
    expect(fenetres.size, 'les deux Critiques à la Localisation unique').toBe(1);
  });

  it('HÉROS blindé, règle `combat-deviation-critique` OFF → la fenêtre ne porte que le dé, Critique subi', () => {
    reglerLaPartie('combat-deviation-critique', false);
    const caster = mage('ennemis', 'e-mage');
    const t = mk('groupe', 'h-cible', { armour: uniformArmour(4) });
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: true });
    expect(devSteps()[0]?.options).toBeUndefined();
    draineCascade(banc.getState);
    expect(live('h-cible').criticalWounds ?? 0).toBe(1);
  });
});

// ── Mêlée : overkill (dépassement) couvert par la Déviation ───────────────────
describe('Mêlée — Déviation sur dépassement (overkill, LDB 18 l.53 + LDB 63 l.30)', () => {
  beforeEach(() => seedBattleRng(31));

  const weapon: Weapon = { label: 'Gourdin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] };
  // Dépassement (≠ double) : woundsLost > PB courants, `critical:false`.
  const overkillRes = (): AttackResult =>
    (naitreLaTouche({ attackerRoll: 30, netSL: 2, location: 'corps', damage: 12, woundsLost: 8, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee'));

  it('héros blindé subissant un dépassement → SUSPEND (étape `melee`)', () => {
    const e = mk('ennemis', 'e1', { weapons: [weapon], pos: { x: 1, y: 0 } });
    const h = mk('groupe', 'h1', { armour: { ...uniformArmour(0), corps: 3 }, wounds: blessuresDeBase(15, 3) });
    setBattle([e, h]);
    const suspended = applyAttackResult(banc.getState, banc.setState, e, h, weapon, overkillRes(), { suite: { passe: PASSE } });
    expect(suspended).toBe(MAIN_RENDUE);
    // UNE étape porte le tirage de sévérité ET les voies — jamais deux fenêtres pour le même coup.
    expect(devSteps()).toHaveLength(1);
    expect(devSteps()[0].table, 'la sévérité se tire DANS cette fenêtre').toBeTruthy();
    expect(stepInteraction(devSteps()[0])).toBe('table');
    expect(devSteps()[0].options?.map((o) => o.key)).toEqual(['devier', 'subir']);
    expect(tirerLaSeverite(banc.getState).deviation!.mode).toBe('melee');
  });

  it('« Dévier » sur dépassement → −1 PA, pas de Blessure Critique (À Terre à 0 PB quand même)', () => {
    const e = mk('ennemis', 'e1', { weapons: [weapon], pos: { x: 1, y: 0 } });
    const h = mk('groupe', 'h1', { armour: { ...uniformArmour(0), corps: 3 }, wounds: blessuresDeBase(15, 3) });
    setBattle([e, h]);
    applyAttackResult(banc.getState, banc.setState, e, h, weapon, overkillRes(), { suite: { passe: PASSE } });
    const tiree = tirerLaSeverite(banc.getState);
    resolveDeviation(banc.getState, banc.setState, tiree.id, tiree.deviation!, true);
    const hh = live('h1');
    expect(hh.armour.corps).toBe(2);          // 1 PA sacrifié
    expect(hh.criticalWounds ?? 0).toBe(0);   // Blessure Critique de dépassement ignorée
  });

  it('« Subir » sur dépassement → Blessure Critique appliquée (criticalWounds +1)', () => {
    const e = mk('ennemis', 'e1', { weapons: [weapon], pos: { x: 1, y: 0 } });
    const h = mk('groupe', 'h1', { armour: { ...uniformArmour(0), corps: 3 }, wounds: blessuresDeBase(15, 3) });
    setBattle([e, h]);
    applyAttackResult(banc.getState, banc.setState, e, h, weapon, overkillRes(), { suite: { passe: PASSE } });
    const tiree = tirerLaSeverite(banc.getState);
    resolveDeviation(banc.getState, banc.setState, tiree.id, tiree.deviation!, false);
    expect(live('h1').criticalWounds ?? 0).toBe(1);
  });
});

// ── Projectile : relance de la Localisation sous (B) ──────────────────────────
// LDB 18 l.53, l.55 ; LDB 46 l.30 ; AA 45 l.15 ; #1595 c.6226467544.
describe("Projectile — relance de la Localisation par le Coup Critique (LDB 18 l.53, l.55 ; #1595 c.6226467544)", () => {
  const GRAINE = 5;
  const jet: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(2), isCritical: false, isFumble: false };
  beforeEach(() => { banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' })); seedBattleRng(GRAINE); });

  /** Le Projectile sur une cible hors Mort subite (AA 45 l.45), un témoin garde le combat ouvert. */
  function projectile(over: Partial<Combatant>, critique: boolean): { touche: HitLocation; journal: CritiqueDuCombattant[] } {
    const caster = mage('groupe', 'h-mage');
    const t = mk('ennemis', 'e-cible', { talents: [{ talentId: 'chanceux', times: 1 }] as never, ...over });
    setBattle([caster, t, mk('ennemis', 'e-temoin')]);
    const touche = evaluateMissile(caster, t, missileSpell(), jet).location!;
    castMissile(caster, t, missileSpell(), { critical: critique });
    draineCascade(banc.getState);
    return { touche, journal: critiquesDe(banc.getState().battle!.log.map((l) => l.entree)) };
  }
  const critiqueA = (journal: CritiqueDuCombattant[], loc: HitLocation) => journal.some((c) => c.localisation === loc);

  it("(a) 'aa', cible déjà à 0, sans Incantation critique : la Localisation est relancée (branche 1)", () => {
    const relancee = hitLocationByShape(makeRNG(GRAINE).int(1, 100), 'humanoide');
    const { touche, journal } = projectile({ wounds: blessuresDeBase(30, 0) }, false);
    expect(relancee, 'la graine sépare les deux Localisations').not.toBe(touche);
    expect(live('e-cible').criticalWounds).toBe(1);
    expect(critiqueA(journal, relancee), 'le Critique à la Localisation du d100 frais').toBe(true);
    expect(critiqueA(journal, touche)).toBe(false);
  });

  it("(b) 'aa', passage à 0, sans Incantation critique : la Localisation de touche est gardée (branche 2)", () => {
    const { touche, journal } = projectile({ wounds: blessuresDeBase(30, 2) }, false);
    expect(live('e-cible').criticalWounds).toBe(1);
    expect(critiqueA(journal, touche), 'le Critique à la Localisation de touche').toBe(true);
  });

  for (const jeu of ['ldb', 'aa'] as const) {
    it(`'${jeu}', Personnage debout, Incantation critique : le Critique tombe à la Localisation relancée (LDB 46 l.30 ; #1595 c.6229735418)`, () => {
      if (jeu === 'ldb') banc.recomposer(catalogueDuBanc());
      const relancee = hitLocationByShape(makeRNG(GRAINE).int(1, 100), 'humanoide');
      const { touche, journal } = projectile({}, true);
      expect(relancee, 'la graine sépare les deux Localisations').not.toBe(touche);
      expect(live('e-cible').wounds.current, 'la cible reste debout').toBeGreaterThan(0);
      expect(live('e-cible').criticalWounds).toBe(1);
      expect(critiqueA(journal, relancee), 'le Critique à la Localisation du d100 frais').toBe(true);
      expect(critiqueA(journal, touche)).toBe(false);
    });
  }

  it('(c) Incantation critique sur une Structure : aucune relance, le seul d100 tiré est celui de la table', () => {
    projectile({ wounds: blessuresDeBase(30, 10), bodyShape: 'structure' }, true);
    expect(live('e-cible').criticalWounds).toBe(1);
    const temoin = makeRNG(GRAINE);
    temoin.int(1, 100);
    expect(battleRng().int(1, 1_000_000), 'même graine, un seul dé consommé').toBe(temoin.int(1, 1_000_000));
  });

  // LDB 18 l.53, l.55 ; LDB 63 l.30 ; #1595 c.6226467544.
  it('Déviation subie : la nouvelle Localisation tirée une fois est relue au recompte', () => {
    banc.recomposer(catalogueDuBanc());
    const relancee: HitLocation = 'jambeD';
    const caster = mage('ennemis', 'e-mage');
    const t = mk('groupe', 'h-cible', { armour: uniformArmour(4) });
    setBattle([caster, t, mk('ennemis', 'e-temoin')]);
    const touche = evaluateMissile(caster, t, missileSpell(), jet).location!;
    castMissile(caster, t, missileSpell(), { critical: true, aTirer: true });
    expect(relancee, 'la graine sépare les deux Localisations').not.toBe(touche);
    expect(devSteps(), 'la fenêtre attend la nouvelle Localisation').toHaveLength(0);
    tirerLesLocalisations(banc.getState, deDeLaLocalisation(relancee));
    expect(devSteps()[0].critSeverity?.location, 'la fenêtre au lieu tiré').toBe(relancee);
    const tiree = tirerLaSeverite(banc.getState);
    const dev = tiree.deviation!;
    expect(dev.mode === 'projectile' && dev.touche.critLocation, 'la décision voyage sur la touche').toBe(relancee);
    expect(dev.reveal.lines[0], 'la fenêtre Dévier/Subir montre la Blessure tirée, au lieu tiré').toEqual({ sorte: 'critique', critique: dev.crit.critique });
    expect(dev.crit.critique.localisation).toBe(relancee);
    resolveDeviation(banc.getState, banc.setState, tiree.id, dev, false);
    expect(draineCascade(banc.getState), 'aucun second tirage').not.toContain('localisationDuCoup');
    const journal = critiquesDe(banc.getState().battle!.log.map((l) => l.entree));
    expect(live('h-cible').criticalWounds).toBe(1);
    expect(critiqueA(journal, relancee), 'le Critique au lieu tiré').toBe(true);
  });
});

// ── Après la Blessure critique infligée : une fabrique pour la mêlée, l'opposé, la reprise et le Projectile ──
// LDB 10 (Frappe blessante) ; LDB 18 l.15 ; #1595 c.6228496170 Q3, Q4b.
describe('Après la Blessure critique infligée (LDB 10 ; LDB 18 l.15 ; #1595 c.6228496170 Q3, Q4b)', () => {
  /** Les `onCrit` émis sur le bus (le hook machinerie reçoit le contexte entier de l'événement). */
  const onCrit: CombatEventCtx[] = [];
  beforeEach(() => { avecLesTables({ crochetsDeCombat: [...tablesDuJeu().crochetsDeCombat, { id: 'test-deviation-paths-oncrit', phase: 'onCrit', run: (ctx) => { onCrit.push(ctx as CombatEventCtx); } }] }); });
  beforeEach(() => { seedBattleRng(7); onCrit.length = 0; });

  /** Le Critique d'un Test opposé (LDB 14 l.3) d'un auteur à `fb` niveaux de Frappe blessante, sur une cible à `pb` PB. */
  const critiqueOppose = (fb: number, pb: number): Combatant => {
    seedBattleRng(7);
    const a = mk('ennemis', 'a', { talents: fb ? [{ talentId: 'frappe-blessante', times: fb }] : [] } as never);
    const v = mk('ennemis', 'v', { wounds: blessuresDeBase(30, pb) });
    setBattle([a, v]);
    applyCoupCritiqueSec(banc.getState, banc.setState, v, 44, 'double', { attackerId: a.id }, [], a, instantaneAvantLeCoup(v));
    tirerLesLocalisations(banc.getState);
    return live('v');
  };

  it('la Frappe blessante qui fait tomber à 0 pose À Terre', () => {
    const temoin = critiqueOppose(0, 30);
    expect(temoin.dead, 'la graine tire une Blessure critique non létale').toBeFalsy();
    const rangee = 30 - temoin.wounds.current;
    const sansFrappe = critiqueOppose(0, rangee + 2);
    expect(sansFrappe.wounds.current).toBe(2);
    expect(hasCondition(sansFrappe, COND.aTerre)).toBe(false);
    const frappe = critiqueOppose(2, rangee + 2);
    expect(frappe.wounds.current).toBe(0);
    expect(hasCondition(frappe, COND.aTerre)).toBe(true);
  });

  it("le Critique d'un Projectile émet `onCrit` pour le lanceur, sans `attackType`", () => {
    const caster = mage('ennemis', 'e-mage');
    const t = mk('ennemis', 'e-cible');
    setBattle([caster, t]);
    castMissile(caster, t, missileSpell(), { critical: true });
    draineCascade(banc.getState, 200, () => 1);
    expect(live('e-cible').criticalWounds).toBe(1);
    expect(onCrit).toHaveLength(1);
    expect(onCrit[0].self?.id).toBe('e-mage');
    expect(onCrit[0].triggerCtx?.victim?.id).toBe('e-cible');
    expect(onCrit[0].triggerCtx?.attackType).toBeUndefined();
  });

  it("l'automate qui dévie le Critique d'un héros sans siège le révèle, l'auteur fût-il un ennemi", () => {
    const gourdin: Weapon = { label: 'Gourdin', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] };
    const e = mk('ennemis', 'e1', { weapons: [gourdin], pos: { x: 1, y: 0 } });
    const h = mk('groupe', 'h1', { aiControlled: true, armour: uniformArmour(3) });
    setBattle([e, h]);
    applyAttackResult(banc.getState, banc.setState, e, h, gourdin,
      naitreLaTouche({ attackerRoll: 44, netSL: 2, location: 'corps', damage: 5, woundsLost: 1, critical: true, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'corps'), { suite: { passe: PASSE } });
    expect(armourSum(live('h1')), 'l’automate a dévié').toBe(17);
    const reveles = (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.reveal?.title === tr('cf.titreDuCritiqueDevie'));
    expect(reveles).toHaveLength(1);
  });
});
