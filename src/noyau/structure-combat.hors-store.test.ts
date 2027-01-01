import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { type EntreeDuJournal } from '../engine/journal';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { resolveRoundBoundary } from './combat/passageDuTour';
import { applyCriticalToTarget } from './combat/critique';
import { STRUCTURE_CRIT_TABLE } from './combat/critiqueDeStructure';
import { weaponContextOf } from './combat/arme';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { findSpellById } from '../data';
import { isOutOfAction, usesSuddenDeath } from '../engine/poseDesEtats';
import { inDeathCondition, tickDeath, hasCondition } from '../engine/conditions';
import { coupSansJet } from '../engine/toucheResolue';
import { critiquesDuCoup, relanceLaLocalisation } from '../engine/critical';
import { setRule } from '../engine/policy';
import type { TestResult } from '../engine/tests';
import { draineCascade } from './cascade.testkit';
import { findTableEntry } from '../engine/tables';
import { tableDesCritiquesDeStructure } from '../data/schemas/catalogue/structureCriticals';
import { CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, lireCritiqueDeStructure } from '../engine/structureCritical';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { createHero } from '../engine/character';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { occupied } from './monde/combatGeometry';
import { woundsFromHit } from '../engine/woundsCalc';
import { structureIsDown, structureDownKey, wallBetween, type Scene } from './monde/scene';
import { testScene } from '../scenes/scene.testkit';
import type { Weapon, Combatant } from '../engine/types';
import type { AttackResult } from '../engine/modeDeCombat';
import { effectiveWeapon } from '../engine/weaponDamage';
import { resolveQualities } from '../engine/qualities/dispatch';
import { spawnEnemy } from './monde/spawn';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { critiquesDeStructureDe, TOUCHE_DE_TEST, coupDeTest } from '../engine/journal.testkit';
import { subirLeCritiqueDeStructure } from './critiqueDeStructure.testkit';
import { drFixe, issue } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function regimeDesBlessures(mode: 'ldb' | 'aa'): void {
  setRule('combat-aa-blessures', mode);
  const livre = livreDe(banc.getState().catalogue);
  banc.recomposer(catalogueDeTest({ ...livre, regles: { ...livre.regles, 'combat-aa-blessures': mode } }));
}

/**
 * Structures destructibles JOUABLES en combat (AA 77 l.3-35) : enrôlement depuis les arêtes de mur,
 * Dégâts par le CHEMIN combat (`applyAttackResult`), BRÈCHE à 0 Blessure et Critique de Structure.
 * Déterministe (RNG seedé, dé posé pour les Critiques) — on dépose un `WallSeg.structure` dans la
 * scène de fixture puis on `lancerLeCombat`, et la structure devient un Combattant inerte ciblable.
 */
const mkWeapon = (over: Partial<Weapon> = {}): Weapon => ({
  label: 'arme', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [], ...over,
});
const hache = mkWeapon({ label: 'Hache', type: 'melee' });
const fleche = mkWeapon({ label: 'Flèche', type: 'distance' });
const canon = mkWeapon({ label: 'Canon', type: 'distance', qualities: [{ id: 'siege' }] });
const belier = mkWeapon({ label: 'Bélier', type: 'melee', qualities: [{ id: 'siege' }, { id: 'belier' }] });

/** Arête E de (2,2) — sépare (2,2) de (3,2). On y pose la structure `structId` (intacte sauf `down`). */
const EDGE = { x: 2, y: 2, side: 'E' as const };
function sceneWithStructure(structId: string, down = false): Scene {
  const s = structuredClone(testScene());
  s.walls = [{ x: EDGE.x, y: EDGE.y, side: EDGE.side, structure: structId }];
  if (down) s.flags = { ...s.flags, [structureDownKey(EDGE.x, EDGE.y, EDGE.side, 0)]: true };
  return s;
}

/** Lance un combat sur la scène de fixture munie d'une structure d'arête, RNG seedé. Renvoie la structure
 *  enrôlée (undefined si `down`), un héros attaquant et le combat. */
function start(structId: string, opts?: { down?: boolean; seed?: number }) {
  banc.getState().ensemencerLeTirage(opts?.seed ?? 1);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: opts?.seed ?? 1 });
  banc.setState({ party: [hero] });
  banc.getState().lancerLaScene(sceneWithStructure(structId, opts?.down));
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const S = b.combatants.find((c) => c.bodyShape === 'structure');
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  return { S, H, b };
}

/** Jet de toucher réussi SANS double (AA 77 l.22 : le double est l'autre déclencheur). */
const sansDouble: TestResult = { roll: 6, target: 70, ...issue(5, true), isDouble: false };

/** La structure `id` telle que l'état du jeu la porte (absente = retirée du combat). */
const live = (id: string): Combatant | undefined => banc.getState().battle!.combatants.find((c) => c.id === id);

/** Les Blessures que les faits de `entrees` disent sur `id`, dans leur ordre. */
const blessuresDe = (entrees: readonly EntreeDuJournal[], id: string): number[] =>
  entrees.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'blessures' && e.fait.cible === id ? [e.fait.valeur] : []));

/** Les Blessures que la rangée `id` de la table des Critiques de Structure retire. */
const blessuresDeLaRangee = (id: string): number => {
  const blessures = tableDesCritiquesDeStructure(banc.getState().catalogue).find((r) => r.id === id)?.blessures;
  return typeof blessures === 'number' ? blessures : 0;
};

/** Étapes de Critique de Structure empilées dans la cascade courante. */
const etapesDeCritique = (): number =>
  (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.table?.tableId === STRUCTURE_CRIT_TABLE).length;

/** Construit un AttackResult de touche dont les Blessures sont calculées par le VRAI résolveur de Dégâts
 *  (`woundsFromHit`) — on teste ainsi le CHEMIN combat (Siège ×2 / immunités) jusqu'à l'application. */
function hitRes(weapon: Weapon, target: Combatant, totalDamage: number, over: Partial<AttackResult> = {}): AttackResult {
  return coupDeTest(true, {
    attackerRoll: 41, netSL: 2, location: 'corps', damage: totalDamage,
    woundsLost: woundsFromHit(weapon, target, 'corps', totalDamage, 0, 1, undefined),
    critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST, ...over,
  });
}

describe('Structures de siège — enrôlement au combat (AA 77 l.3-35)', () => {
  it('une arête `structure` INTACTE devient un Combattant bodyShape=structure (pos=arête, structureEdge renseigné)', () => {
    const { S } = start('porte-de-ville');
    expect(S).toBeTruthy();
    expect(S!.id).toBe('structure-2-2-E-0');
    expect(S!.bodyShape).toBe('structure');
    expect(S!.camp).toBe('neutre');
    expect(S!.pos).toEqual({ x: 2, y: 2 });
    expect(S!.structureEdge).toEqual({ x: 2, y: 2, side: 'E', z: 0 });
  });

  it("une structure déjà ABATTUE n'est pas ré-instanciée", () => {
    const { S } = start('porte-de-ville', { down: true });
    expect(S).toBeUndefined();
  });

  it("la présence de la structure ne déclenche pas la victoire, et elle n'a PAS de tour (hors `order`)", () => {
    const { S, b } = start('porte-de-ville');
    expect(b.over).toBeNull(); // 3 Mutants vivants → combat en cours
    expect(b.order).not.toContain(S!.id); // inerte 'pnj' → aucun tour (sinon boucle figée)
    expect(b.combatants).toContain(S); // mais RESTE ciblable
  });
});

describe('Structures de siège — Dégâts par le chemin combat', () => {
  it('Canon (Atout Siège) sur Mur en pierre : ×2 appliqué aux Blessures de la structure', () => {
    const { S, H } = start('mur-en-pierre'); // B 40, BE 12, Impénétrable
    // 20 × 2 (Siège) = 40 ; − BE 12 = 28 retirés → 40 − 28 = 12 restants (Impénétrable franchi par Siège).
    applyAttackResult(banc.getState, banc.setState, H, S!, canon, hitRes(canon, S!, 20), { suite: { passe: PASSE } });
    const s = banc.getState().battle!.combatants.find((c) => c.id === S!.id)!;
    expect(s.wounds.current).toBe(12);
  });

  it('Canon qui entame le Mur : le coup ne se clôt pas sur des PB de Personnage — ni Premier sang ni État (AA 77 l.35 ; #1595 C7)', () => {
    const { S, H } = start('mur-en-pierre');
    banc.setState({ battle: { ...banc.getState().battle!, victoryCondition: { type: 'firstBlood' } } });
    applyAttackResult(banc.getState, banc.setState, H, S!, canon, hitRes(canon, S!, 60), { suite: { passe: PASSE } });
    draineCascade(banc.getState);
    const s = banc.getState().battle!.combatants.find((c) => c.id === S!.id)!;
    expect(s.wounds.current).toBe(0);
    expect(s.outOfRencontre, 'une structure ne sort pas au Premier sang').toBeFalsy();
    expect(s.conditions.map((c) => c.id)).toEqual([]);
  });

  it('Flèche sur Mur en pierre (Impénétrable) : 0 Blessure (immunité dans le chemin combat)', () => {
    const { S, H } = start('mur-en-pierre');
    applyAttackResult(banc.getState, banc.setState, H, S!, fleche, hitRes(fleche, S!, 30), { suite: { passe: PASSE } });
    const s = banc.getState().battle!.combatants.find((c) => c.id === S!.id)!;
    expect(s.wounds.current).toBe(40); // intacte
  });

  it('Bélier sur Porte : ×2 (cible légitime) ; hors-porte le funnel pose ctx.improvised (ADE II 29 l.140)', () => {
    // Porte B 8 / BE 2 ; 3 × 2 = 6 − 2 = 4 retirés → 8 − 4 = 4 restants (pas de brèche).
    const door = start('porte');
    applyAttackResult(banc.getState, banc.setState, door.H, door.S!, belier, hitRes(belier, door.S!, 3), { suite: { passe: PASSE } });
    expect(banc.getState().battle!.combatants.find((c) => c.id === door.S!.id)!.wounds.current).toBe(4);
    expect(weaponContextOf(door.H, belier, door.S!).improvised).toBe(false); // porte = cible légitime
    // Hors-porte : ramVsNonDoor → ctx.improvised → effectiveWeapon applique le profil improvisé (plus de Siège, +BF+1).
    const wall = start('mur-en-pierre');
    expect(weaponContextOf(wall.H, belier, wall.S!).improvised).toBe(true);
  });
});

describe('Structures de siège — à 0 Blessure, la Structure reste debout (AA 77 l.22)', () => {
  it('amener une Porte à 0 Blessure (sans double) → elle reste en jeu, l\'arête bloque, aucun Critique', () => {
    const { S, H } = start('porte'); // B 8, Résistant (mêlée passe)
    // Hache (mêlée) 20 Dégâts − BE 2 = 18 ≥ 8 → 0 Blessure ; pas de Critique au dépassement (AA 77 l.22).
    applyAttackResult(banc.getState, banc.setState, H, S!, hache, hitRes(hache, S!, 20), { suite: { passe: PASSE } });
    const s = live(S!.id);
    expect(s, 'la Structure à 0 reste au combat').toBeTruthy();
    expect(s!.wounds.current).toBe(0);
    expect(isOutOfAction(s!)).toBe(false);
    expect(etapesDeCritique()).toBe(0);
    expect(structureIsDown(banc.getState().scene!, { x: 2, y: 2, side: 'E', structure: 'porte' })).toBe(false);
    expect(wallBetween(banc.getState().scene!, 2, 2, 3, 2)).toBe(true); // pas de brèche
  });

  for (const mode of ['ldb', 'aa'] as const) {
    it(`'${mode}' : usesSuddenDeath est faux pour une Structure et un navire ; vrai pour un PNJ non important`, () => {
      regimeDesBlessures(mode);
      const { S, b } = start('porte');
      const nav = spawnEnemy({ vehicule: 'cogue' }, 'nav', { x: 9, y: 5 }, sourceDeLaGraine);
      expect(usesSuddenDeath(S!)).toBe(false);
      expect(usesSuddenDeath(nav)).toBe(false);
      const pnj = b.combatants.find((c) => c.camp === 'ennemis' && !c.important);
      expect(pnj, 'un PNJ non important').toBeTruthy();
      expect(usesSuddenDeath(pnj!), 'contrôle').toBe(true);
    });
  }

  it('à 0, le coup suivant SANS double est un Critique de Structure ; au-dessus de 0, non', () => {
    const { S, H } = start('porte');
    expect(rederivePassiveAttack(H, S!, hache, sansDouble, 'melee', {}).critical, 'contrôle : Structure intacte').toBe(false);
    poserLesBlessures(S!, { ...S!.wounds, current: 0 });
    expect(critiquesDuCoup(S!, { coupCritique: null, prise: true, current: 0, touche: true, relance: relanceLaLocalisation(S!, { coupCritique: null, prise: true, current: 0 }), blessures: 1 }).critiques.map((c) => c.origine)).toEqual(['a-zero']);
    const res = rederivePassiveAttack(H, S!, hache, sansDouble, 'melee', {});
    expect(res.critical, 'le Coup Critique seul').toBe(false);
    applyAttackResult(banc.getState, banc.setState, H, S!, hache, res, { suite: { passe: PASSE } });
    expect(etapesDeCritique()).toBe(1);
  });

  it('un double qui fait TOMBER la Structure à 0 donne un Critique (seuil 25 % franchi)', () => {
    const { S, H } = start('porte');
    applyAttackResult(banc.getState, banc.setState, H, S!, hache, hitRes(hache, S!, 20, { critical: true, attackerRoll: 22 }), { suite: { passe: PASSE } });
    expect(etapesDeCritique()).toBe(1);
  });

  it('un double sur une Structure DÉJÀ à 0 donne UN SEUL Critique', () => {
    const { S, H } = start('porte');
    poserLesBlessures(S!, { ...S!.wounds, current: 0 });
    applyAttackResult(banc.getState, banc.setState, H, S!, hache, hitRes(hache, S!, 20, { critical: true, attackerRoll: 22 }), { suite: { passe: PASSE } });
    expect(etapesDeCritique()).toBe(1);
  });
});

describe('Structures de siège — Critique de Structure (AA 77 l.20-35)', () => {
  it("Effondrement (dé 98) → `destroyed`, Blessures restantes CONSERVÉES (AA 77 l.35), puis BRÈCHE", () => {
    const { S, H } = start('mur-en-pierre');
    const before = S!.wounds.current;
    expect(subirLeCritiqueDeStructure(banc, S!, 98, { auteurId: H.id }).critique.effondree).toBe(true);
    expect(S!.wounds.current).toBe(before);
    expect(S!.criticalWounds).toBe(1);
    expect(structureIsDown(banc.getState().scene!, { x: 2, y: 2, side: 'E', structure: 'mur-en-pierre' })).toBe(true);
    expect(banc.getState().battle!.combatants.some((c) => c.id === S!.id)).toBe(false);
  });

  it("ligne à Blessures (dé 40, Secouée = 1) → 1 Blessure retirée, comptée au cumul, Structure gardée", () => {
    const { S, H } = start('mur-en-pierre');
    const before = S!.wounds.current;
    expect(subirLeCritiqueDeStructure(banc, S!, 40, { auteurId: H.id }).critique.effondree).toBeUndefined();
    expect(S!.wounds.current).toBe(before - 1);
    expect(S!.criticalWounds).toBe(1);
  });

  it("Blessure Triviale (dé 10, Ébréchée) → 0 Blessure retirée, hors du cumul (AA 46 l.13)", () => {
    const { S, H } = start('mur-en-pierre');
    const before = S!.wounds.current;
    subirLeCritiqueDeStructure(banc, S!, 10, { auteurId: H.id });
    expect(S!.wounds.current).toBe(before);
    expect(S!.criticalWounds ?? 0).toBe(0);
  });

  it("le Critique empile une ÉTAPE À TABLE : le tirage est DÉCLARÉ (table + dé + ligne stable), son dé tombe à la porte", () => {
    const { S, H } = start('mur-en-pierre');
    const { etape } = subirLeCritiqueDeStructure(banc, S!, 40, { auteurId: H.id });
    expect(etape.actorId).toBe(S!.id);
    expect(etape.table!.tableId).toBe(STRUCTURE_CRIT_TABLE);
    expect(etape.table!.result).toMatchObject({ roll: 40, die: 40, id: findTableEntry(tableDesCritiquesDeStructure(banc.getState().catalogue), 40).id });
    // Le verdict de l'étape est le libellé de la rangée tirée ; le journal rédige le Critique depuis sa donnée.
    expect(etape.table!.result!.lines).toEqual([findTableEntry(tableDesCritiquesDeStructure(banc.getState().catalogue), 40).label]);
  });

  it('le catalogue de la partie règle la sévérité, la rangée appliquée et l’enjeu affiché', () => {
    const { S, H } = start('mur-en-pierre');
    const avant = banc.getState().catalogue;
    const doc = avant['structure-criticals.json']!;
    const livre = livreDe(avant);
    banc.recomposer(catalogueDeTest({
      ...livre,
      regles: { ...livre.regles, 'combat-aa-blessures': 'aa' },
      'structure-criticals.json': {
        ...doc,
        entries: doc.entries.map((row) => row.id === 'secouee'
          ? { ...row, label: 'Impact du catalogue témoin', blessures: 4 }
          : row),
      },
    }));
    const before = S!.wounds.current;
    const { critique, etape: step } = subirLeCritiqueDeStructure(banc, S!, 30, { overkill: 1, auteurId: H.id });
    expect(critique).toEqual({ rangee: { category: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, id: 'secouee' } });
    expect(S!.wounds.current).toBe(before - 4);
    expect(step.table!.result).toMatchObject({ id: critique.rangee.id, roll: 30, die: 40 });
    expect(step.table!.result!.lines).toEqual(['Impact du catalogue témoin']);
    expect(step.stake).toMatchObject({ key: { entryCategory: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE, entryId: critique.rangee.id } });
    expect(lireCritiqueDeStructure(40, avant).wounds).toBe(1);
  });

  it("un double retirant ≥25 % des Blessures restantes déclenche un Critique dans le chemin combat", () => {
    const { S, H } = start('mur-en-pierre'); // B 40 → 25 % = 10
    // Canon Siège : 20 × 2 = 40 − 12 = 28 retirés (≥10), sur un DOUBLE → Critique de Structure.
    applyAttackResult(banc.getState, banc.setState, H, S!, canon, hitRes(canon, S!, 20, { critical: true, attackerRoll: 22 }), { suite: { passe: PASSE } });
    draineCascade(banc.getState, 200, (e) => (e.kind === 'critiqueDeStructure' ? 40 : undefined));
    const s = banc.getState().battle!.combatants.find((c) => c.id === S!.id);
    // 28 de base ; le Critique a incrémenté criticalWounds (et peut avoir retiré des Blessures en plus).
    const live = s ?? S!;
    expect(live.criticalWounds).toBe(1);
    expect(live.wounds.current).toBeLessThanOrEqual(12); // au moins les 28 de base retirés
  });
});

describe('Structures de siège — à 0, seul le 96+ effondre (AA 77 l.22, l.35 ; LDB 18 l.34 ; AA 46 l.7)', () => {
  const seg = { x: 2, y: 2, side: 'E' as const, structure: 'porte' };
  /** Porte (BE 2) amenée à 0 par la Hache, puis `critiques` Critiques Secouée (dé 40) et `rounds`
   *  franchissements de Round (`tick-death` puis `resolveRoundBoundary`, comme `advanceTurn`). */
  function porteAZero(critiques: number, rounds: number) {
    const { S, H } = start('porte');
    applyAttackResult(banc.getState, banc.setState, H, S!, hache, hitRes(hache, S!, 20), { suite: { passe: PASSE } });
    const s = live(S!.id)!;
    for (let i = 0; i < critiques; i++) subirLeCritiqueDeStructure(banc, s, 40);
    banc.setState({ pendingCascade: null });
    for (let r = 0; r < rounds; r++) {
      tickDeath(s, []);
      banc.setState({ pendingCascade: null });
      resolveRoundBoundary(banc.getState, banc.setState);
    }
    return s;
  }

  for (const mode of ['ldb', 'aa'] as const) {
    it(`mode '${mode}' : à 0 depuis 4 Rounds avec 4 Critiques (BE 2), la Structure reste en jeu, jamais Inconsciente`, () => {
      regimeDesBlessures(mode);
      const s = porteAZero(4, 4);
      expect(s.wounds.current).toBe(0);
      expect(s.criticalWounds).toBe(4);
      expect(live(s.id), 'en jeu').toBeTruthy();
      expect(structureIsDown(banc.getState().scene!, seg)).toBe(false);
      expect(hasCondition(s, 'inconscient')).toBe(false);
      expect(inDeathCondition(s)).toBe(false);
    });

    it(`mode '${mode}' : contrôle, un Critique au dé 96 l'effondre (retrait et brèche)`, () => {
      regimeDesBlessures(mode);
      const s = porteAZero(4, 4);
      expect(subirLeCritiqueDeStructure(banc, s, 96).critique.effondree).toBe(true);
      expect(live(s.id), 'retirée du combat').toBeUndefined();
      expect(structureIsDown(banc.getState().scene!, seg)).toBe(true);
    });
  }
});

describe('Structures de siège — le jet du Critique prend le modificateur du mode (AA 77 l.22 ; AA 45 l.15 ; LDB 18 l.17)', () => {
  /** La déclaration du Critique de Structure que la cascade attend. */
  const derniereEtape = () => {
    const st = (banc.getState().pendingCascade?.participants ?? []).filter((p) => p.table?.tableId === STRUCTURE_CRIT_TABLE).slice(-1)[0];
    expect(st, 'une étape de Critique de Structure').toBeTruthy();
    return st!.table!;
  };

  it("'aa', chemin de la mêlée : Structure à 2, un double qui retire 6, l'appelant transmet le dépassement (+40)", () => {
    regimeDesBlessures('aa');
    const { S, H } = start('porte');
    poserLesBlessures(S!, { ...S!.wounds, current: 2 });
    applyAttackResult(banc.getState, banc.setState, H, S!, hache, hitRes(hache, S!, 20, { critical: true, attackerRoll: 22, woundsLost: 6 }), { suite: { passe: PASSE } });
    expect(derniereEtape().mod).toBe(40);
  });

  it("'aa' : Structure à 2, un coup qui en retire 6, dé naturel 60 → dé effectif 100, Effondrement", () => {
    regimeDesBlessures('aa');
    const { S, H } = start('porte');
    poserLesBlessures(S!, { ...S!.wounds, current: 0 });
    const { critique, etape } = subirLeCritiqueDeStructure(banc, S!, 60, { overkill: Math.max(0, 6 - 2), auteurId: H.id });
    expect(etape.table!.result).toMatchObject({ roll: 60, die: 100 });
    expect(critique.effondree).toBe(true);
  });

  it("'aa' : Structure déjà à 0, un coup de 3, dé naturel 70 → dé effectif 100, Effondrement", () => {
    regimeDesBlessures('aa');
    const { S, H } = start('porte');
    poserLesBlessures(S!, { ...S!.wounds, current: 0 });
    const { critique, etape } = subirLeCritiqueDeStructure(banc, S!, 70, { overkill: 3, auteurId: H.id });
    expect(etape.table!.result).toMatchObject({ roll: 70, die: 100 });
    expect(critique.effondree).toBe(true);
  });

  it("'aa', filet d'applyCriticalToTarget : son dépassement atteint la déclaration", () => {
    regimeDesBlessures('aa');
    const { S, H } = start('porte');
    poserLesBlessures(S!, { ...S!.wounds, current: 0 });
    applyCriticalToTarget(S!, 'corps', 3, [], banc.setState, { get: banc.getState, origine: 'a-zero', ctx: { attackerId: H.id, attackerKind: 'groupe' } });
    expect(derniereEtape().mod).toBe(30);
  });

  it("'ldb' : Structure de BE 2 à 0, un coup d'1 Blessure → −20 (dé 40 → 20 ; dé 10 → 01 ; dé 100 → 80), le 96+ hors d'atteinte (LDB 18 l.17 ; #1595 c.6222318751)", () => {
    regimeDesBlessures('ldb');
    const { S, H } = start('porte');
    poserLesBlessures(S!, { ...S!.wounds, current: 0 });
    const tirage = (de: number) => subirLeCritiqueDeStructure(banc, S!, de, { overkill: 1, auteurId: H.id });
    expect(tirage(40).etape.table!.result).toMatchObject({ roll: 40, die: 20, id: 'ebrechee' });
    expect(tirage(10).etape.table!.result).toMatchObject({ die: 1, id: 'ebrechee' });
    const { critique, etape } = tirage(100);
    expect(etape.table!.result).toMatchObject({ roll: 100, die: 80, id: 'pluie-d-echardes' });
    expect(critique.effondree).toBeUndefined();
  });

  for (const overkill of [2, 3]) {
    it(`'ldb' : Structure de BE 2 à 0, un coup de ${overkill} Blessures → aucun −20, dé 98 → Effondrement (LDB 18 l.17 ; AA 77 l.35)`, () => {
      regimeDesBlessures('ldb');
      const { S, H } = start('porte');
      poserLesBlessures(S!, { ...S!.wounds, current: 0 });
      const { critique, etape } = subirLeCritiqueDeStructure(banc, S!, 98, { overkill, auteurId: H.id });
      expect(etape.table!.result).toMatchObject({ roll: 98, die: 98, id: 'effondrement' });
      expect(critique.effondree).toBe(true);
    });
  }

  for (const mode of ['ldb', 'aa'] as const) {
    it(`mode '${mode}', contrôle : sans dépassement, le modificateur vaut 0 (dé 40 → Secouée)`, () => {
      regimeDesBlessures(mode);
      const { S, H } = start('porte');
      const { etape } = subirLeCritiqueDeStructure(banc, S!, 40, { auteurId: H.id });
      expect(etape.table!.result).toMatchObject({ roll: 40, die: 40, id: 'secouee' });
    });
  }
});

describe('Structures de siège — retrait à UNE couture, filet compris (AA 77 l.35)', () => {
  const seg = { x: 2, y: 2, side: 'E' as const, structure: 'porte' };

  it.each([
    [98, true],
    [40, false],
  ])("un Critique au dé %i tiré par le filet d'applyCriticalToTarget : retrait et brèche au seul Effondrement (%s)", (de, tombe) => {
    const { S } = start('porte');
    applyCriticalToTarget(S!, 'corps', 0, [], banc.setState, { get: banc.getState });
    draineCascade(banc.getState, 200, () => de);
    expect(!live(S!.id), 'retirée du combat').toBe(tombe);
    expect(structureIsDown(banc.getState().scene!, seg)).toBe(tombe);
  });
});

describe('Structures de siège — Projectile magique (AA 77 l.22 ; LDB 18 l.17 ; AA 45 l.15)', () => {
  const cr: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(2), isCritical: false, isFumble: false };
  const critiquesAuJournal = (): number => critiquesDeStructureDe((banc.getState().battle?.log ?? []).map((e) => e.entree)).length;
  /** Lance la Fléchette sur `S`, son Critique de Structure posé à 40 (une rangée à Blessures). */
  const lancer = (H: Combatant, S: Combatant, lost: number): void => {
    const spell = findSpellById('flechette')!;
    applyCast(banc.getState, banc.setState, PASSE, H, [S], spell, { ...evaluateMissile(H, S, spell, cr), hit: true, woundsLost: lost }, true);
    draineCascade(banc.getState, 200, (e) => (e.kind === 'critiqueDeStructure' ? 40 : undefined));
  };

  it('un coup sur une Structure ne nomme aucune Localisation, Projectile comme arme ; contrôle sur un corps (AA 77 l.13)', () => {
    const { S, H } = start('porte');
    lancer(H, S!, 2);
    const cat = banc.getState().catalogue;
    const deLArme = (cible: Combatant) => coupSansJet(canon, H, cible, 'corps', 12, { roll: 44, critical: false }, cat).entree;
    const coups = [...(banc.getState().battle?.log ?? []).flatMap((l) => (l.entree.sorte === 'coup' ? [l.entree] : [])), deLArme(S!)];
    expect(coups.map((c) => ('chiffres' in c ? c.chiffres.lieu ?? 'sans lieu' : c.issue.genre))).toEqual(['sans lieu', 'sans lieu']);
    expect(deLArme(H)).toMatchObject({ chiffres: { lieu: 'corps' } });
  });

  for (const mode of ['ldb', 'aa'] as const) {
    it(`'${mode}' : un Projectile qui dépasse les Blessures d'une Structure au-dessus de 0, sans double → aucun Critique ; à 0 → Critique`, () => {
      regimeDesBlessures(mode);
      const { S, H } = start('porte');
      expect(S!.wounds.current).toBeGreaterThan(0);
      lancer(H, S!, S!.wounds.current + 5);
      const s = live(S!.id)!;
      expect(s.wounds.current).toBe(0);
      expect(critiquesAuJournal(), "au-dessus de 0 : la Structure n'a que ses déclencheurs").toBe(0);
      lancer(banc.getState().battle!.combatants.find((c) => c.id === H.id)!, s, 3);
      expect(critiquesAuJournal(), 'contrôle : à 0, tout coup qui touche est un Critique').toBe(1);
    });
  }

  it('à 0 Blessure, le Critique d’une rangée à Blessures n’en dit aucune au journal (AA 77 l.22)', () => {
    const { S, H } = start('porte');
    lancer(H, S!, S!.wounds.current + 5);
    const n0 = banc.getState().battle!.log.length;
    lancer(banc.getState().battle!.combatants.find((c) => c.id === H.id)!, live(S!.id)!, 3);
    const entrees = banc.getState().battle!.log.slice(n0).map((e) => e.entree);
    const [critique] = critiquesDeStructureDe(entrees);
    expect(blessuresDeLaRangee(critique.rangee.id), 'prémisse : la rangée retire des Blessures').toBeGreaterThan(0);
    expect(live(S!.id)!.wounds.current).toBe(0);
    expect(blessuresDe(entrees, S!.id)).toEqual([]);
  });
});

describe('Structures de siège — le Critique dit les Blessures APPLIQUÉES, rattachées à sa ligne (AA 77 l.22 ; LDB 18 l.53 ; AA 45 l.19 ; #4574)', () => {
  /** Le Critique d'une Structure à `restantes` Blessures, sur une rangée qui en retire au moins `auMoins`. */
  function critiqueDuneRangee(restantes: number, auMoins: number) {
    const { S, H } = start('porte');
    poserLesBlessures(S!, { ...S!.wounds, current: restantes });
    const rangee = tableDesCritiquesDeStructure(banc.getState().catalogue).find((r) => typeof r.blessures === 'number' && r.blessures >= auMoins)!;
    return { S: S!, rangee, blessures: Number(rangee.blessures), ...subirLeCritiqueDeStructure(banc, S!, rangee.min, { auteurId: H.id }) };
  }

  it('à 5 Blessures, le fait vaut les Blessures de la rangée', () => {
    const { S, entrees, blessures } = critiqueDuneRangee(5, 1);
    expect(blessures, 'prémisse : la Structure a de quoi les perdre').toBeLessThanOrEqual(5);
    expect(blessuresDe(entrees, S.id)).toEqual([-blessures]);
    expect(S.wounds.current).toBe(5 - blessures);
  });

  it('à 1 Blessure, une rangée qui en retire davantage n’en dit qu’une', () => {
    const { S, entrees, rangee } = critiqueDuneRangee(1, 2);
    expect(rangee.blessures).toBeGreaterThan(1);
    expect(blessuresDe(entrees, S.id)).toEqual([-1]);
    expect(S.wounds.current).toBe(0);
  });

  it('le journal dit le Critique, puis ses faits rattachés', () => {
    const { entrees, critique } = critiqueDuneRangee(8, 1);
    const n = entrees.findIndex((e) => e.sorte === 'critiqueDeStructure');
    expect(entrees.slice(n, n + 2).map((e) => [e.sorte, !!e.rattache])).toEqual([['critiqueDeStructure', false], ['fait', true]]);
    expect(critiquesDeStructureDe(entrees)).toEqual([critique]);
  });
});

describe('Structures de siège — CHEMIN DE CLIC joueur (overlay d’arête → cliquerLaCase → brèche)', () => {
  it("cliquer la porte (cliquerLaCase = le clic sur l'overlay d'arête) la martèle par le flux d'attaque NORMAL jusqu'à l'Effondrement et la BRÈCHE", () => {
    const { S, H } = start('porte', { seed: 7 });
    const seg = { x: 2, y: 2, side: 'E' as const, structure: 'porte' };
    // Héros au CONTACT de l'ancrage (2,2), arme de mêlée, Combat/Force élevés → traverse les 8 Bl (BE 2).
    const sword = itemFromTrappingById('arme-simple', idsDeTest)!; sword.equipped = true;
    poserLInventaire(H, [sword]); H.loadouts = undefined; H.activeLoadoutId = undefined; recomputeLoadout(H);
    H.characteristics['capacite-de-combat'] = 80; H.characteristics.force = 60;
    H.pos = { x: 1, y: 2 };
    expect(wallBetween(banc.getState().scene!, 2, 2, 3, 2)).toBe(true); // porte intacte : bloque
    const giveTurn = () => { const b = banc.getState().battle!; banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), action: null, movementUsed: 99, acted: false } }); };
    let guard = 0;
    let aZeroEnJeu = false;
    while (!structureIsDown(banc.getState().scene!, seg) && guard++ < 400) {
      giveTurn();
      cliquerSurLeCombattant(banc.getState, S!.id, { confirm: true }); // = clic sur l'overlay d'arête de la structure
      if (attaqueEnCours(banc.getState())) { lancerLAttaque(banc.getState()); banc.getState().jetValider('cascade'); }
      draineCascade(banc.getState);
      const s = live(S!.id);
      if (s && s.wounds.current <= 0) aZeroEnJeu = true;
    }
    expect(aZeroEnJeu, 'la porte a été martelée à 0 sans tomber (AA 77 l.22)').toBe(true);
    const after = banc.getState();
    expect(structureIsDown(after.scene!, seg)).toBe(true);                    // porte abattue par le clic
    expect(after.battle!.combatants.some((c) => c.id === S!.id)).toBe(false); // retirée du combat
    expect(wallBetween(after.scene!, 2, 2, 3, 2)).toBe(false);               // BRÈCHE : passage rouvert
  });
});

describe('weaponContextOf — maniement hors de la Spécialisation du Groupe (LDB 62 l.182/190, #472)', () => {
  const attacker = (spec: string) => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    hero.skills = [{ id: 'projectiles', spec, characteristic: 'capacite-de-tir', advances: 5 }];
    return hero;
  };

  it('Arbalète sans sa Spé (Arc) → sans Augmentation : Atouts retirés, Défauts conservés', () => {
    const h = attacker('arc');
    const arbalete = mkWeapon({ label: 'Arbalète', type: 'distance', subType: 'arbalete', damage: { plusBF: false, flat: 10 }, qualities: [{ id: 'siege' }, { id: 'imprecise' }] });
    const ctx = weaponContextOf(h, arbalete);
    expect(ctx.sansAugmentation).toBe(true);
    const eff = effectiveWeapon(arbalete, ctx);
    expect(resolveQualities(eff).map((q) => q.id)).toEqual(['imprecise']); // Atout Siège perdu, Défaut Imprécise gardé
  });

  it('Poudre noire maniée en Ingénierie → aucun retrait (LDB 62 l.190)', () => {
    const h = attacker('ingenierie');
    const pistolet = mkWeapon({ label: 'Pistolet', type: 'distance', subType: 'poudre-noire', damage: { plusBF: false, flat: 10 }, qualities: [{ id: 'siege' }, { id: 'imprecise' }] });
    const ctx = weaponContextOf(h, pistolet);
    expect(ctx.sansAugmentation).toBe(false);
    expect(ctx.maniement?.groupe).toBe('ingenierie');
    const eff = effectiveWeapon(pistolet, ctx);
    expect(eff.qualities.map((q) => q.id)).toEqual(['siege', 'imprecise']); // rien de retiré
  });
});

describe('Structures de siège — OCCUPATION (arête ≠ case : on peut se tenir au pied de la herse)', () => {
  it("la case d'ancrage de la structure n'est PAS une emprise au sol (déplacement libre), mais l'arête bloque le passage", () => {
    const { S, H, b } = start('porte');
    expect(S!.pos).toEqual({ x: 2, y: 2 });                       // pos conservée pour le CIBLAGE
    expect(occupied(null, b, H, catalogueDuProcessus()).has('2,2')).toBe(false);               // case LIBRE : on s'y tient / on la traverse
    expect(wallBetween(banc.getState().scene!, 2, 2, 3, 2)).toBe(true); // l'ARÊTE bloque toujours le franchissement
  });
});
