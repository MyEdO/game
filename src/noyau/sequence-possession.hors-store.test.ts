/**
 * #1262 V1 lot 5c — POSSESSION des BANDES, SÉQUENCES et étapes de combat (`combat/`). Même défaut
 * de fond que les lots précédents, sur les quatre derniers producteurs seat-locaux : la composition
 * lisait l'affordance LOCALE (`humanControlled`/`pilotedByHuman` — « qui a la main devant CET écran »)
 * au lieu de la SURFACE (`surfaceOf`/`jetSurfaced` — « un siège humain QUELCONQUE tient ce porteur »).
 * Conséquences mesurées AVANT ce lot, chez l'hôte, pour le héros d'un invité :
 *  - Surprise : hors de la bande, donc son Test opposé roulé par la voie inline ;
 *  - fin de combat : sa Contraction de maladie / son Exposition à la Corruption jetées EN SILENCE ;
 *  - Peur à l'approche, Psychologie de Round : le Test sauté ou résolu sans lui ;
 *  - Déviation Critique (LDB 63 l.30) : le Critique SUBI sans que le choix soit jamais offert, alors
 *    que la source donne la décision à la VICTIME (« Cela ne se produit que si vous le choisissez […]
 *    vous pouvez choisir de laisser votre armure être endommagée de 1 PA ») — et que les deux chemins
 *    JUMEAUX (Critique opposé, projectile magique) n'ont jamais porté ce filtre.
 *
 * En SOLO les deux prédicats coïncident (`ownsLocal` vrai pour tous) : ces régressions y sont
 * INVISIBLES — d'où le harnais à deux sièges (#1262 B7).
 */
import { projeterLesEtats } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { tirerLesLocalisations } from './cascade.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { initialNet } from './etat';
import { applySurprise } from './combat/protection';
import { approachFearTrigger } from './combat/tourPilote';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCoupCritiqueSec } from './combat/critiquesDuCoup';
import { instantaneAvantLeCoup } from './combat/critique';
import { openCombatEndCascade } from './combat/finDeCombat';
import { openRoundStartPsych } from './combat/psychologie';
import { createHero } from '../engine/character';
import { seedBattleRng } from './battleRng';
import { surfaceOf } from './surfaceDesJets';
import { modalOwnerOf } from './modalArbiter';
import { humanControlled, pilotedByHuman } from './netOwnership';
import { seatOwns, jetSurfaced } from './sieges';
import { setCadence } from '../engine/cadence';
import { tickCombatAuto } from './combatAuto';
import { testScene } from '../scenes/test-fixture';
import type { Combatant, Weapon, HitLocation, ArmourPoints } from '../engine/types';
import type { AttackResult } from '../engine/modeDeCombat';
import { MAIN_RENDUE } from './effets/marche';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const NET0 = initialNet();
const g = () => banc.getState();
const etapes = () => g().pendingCascade?.participants ?? [];
const parKind = (k: string) => etapes().find((s) => s.kind === k);

/**
 * Combat RÉEL à deux sièges : le siège 1 (invité) possède les héros d'indice `invites`, l'hôte (siège
 * 0) garde les autres. `vivants` borne les ennemis (une bande à UN porteur ne pose pas la même
 * possession qu'une bande à plusieurs).
 */
function setupCoop(opts: { heros?: number; invites?: number[]; vivants?: number } = {}): { H: Combatant[]; E: Combatant[] } {
  const n = opts.heros ?? 1;
  const party = Array.from({ length: n }, (_, i) =>
    createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `H${i}`, seed: i + 1 }));
  banc.setState({ party });
  g().lancerLaScene(testScene());
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = g().battle!;
  const H = b.combatants.filter((c) => c.camp === 'groupe');
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  enemies.slice(opts.vivants ?? 1).forEach((e) => (e.dead = true));
  const E = enemies.slice(0, opts.vivants ?? 1);
  H.forEach((h, i) => (h.pos = { x: 10, y: 10 + i }));
  E.forEach((e, i) => (e.pos = { x: 11 + i, y: 10 }));
  const ownership: Record<string, number> = {};
  for (const i of opts.invites ?? [0]) ownership[H[i].id] = 1;
  banc.setState({ battle: { ...b }, pendingCascade: null, suspendedCascades: [], pendingLogQueue: [] } as never);
  banc.setState({ net: { ...NET0, mode: 'hote', mySeat: 0, slots: [0, 1, 0, 0], ownership } } as never);
  return { H, E };
}

beforeEach(() => {
  seedBattleRng(4);
  banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], pendingLogQueue: [] } as never);
});

describe('#1262 lot 5c — la BANDE se compose sur la SURFACE, pas sur l’écran de l’hôte', () => {
  it('Surprise (LDB 13 l.67) : DEUX guetteurs de sièges DIFFÉRENTS → une seule fenêtre, partagée', () => {
    const { H } = setupCoop({ heros: 2, invites: [1] }); // H[0] à l'hôte, H[1] à l'invité
    expect(humanControlled(g(), H[1]), 'chez l’hôte, il ne pilote pas le héros de l’invité…').toBe(false);
    expect(surfaceOf(g, H[1].id), '…mais un siège humain le tient').toBe(true);

    applySurprise(g, banc.setState, 'groupe'); // les ennemis embusquent : les héros sont les guetteurs

    const step = parKind('testDeclencheEnBande');
    expect(step, 'la bande des guetteurs existe').toBeTruthy();
    expect(step!.participants!.map((p) => p.id).sort()).toEqual([H[0].id, H[1].id].sort());
    const rangee = step!.participants!.find((p) => p.id === H[1].id)!;
    expect(rangee.interactive, 'la rangée de l’invité est À JOUER').toBe(true);
    expect(rangee.result, 'et rien n’a été roulé à sa place').toBeNull();
    expect(step!.groupOwner, 'deux porteurs de sièges différents : la fenêtre est partagée').toBe(true);
    expect(modalOwnerOf(g()), 'owner « * » — chaque siège voit la fenêtre où se tient SA rangée').toBe('*');
  });

  it('Peur à l’approche (LDB 21 l.27) : le craintif de l’invité a SA rangée au lieu d’un jet inline', () => {
    const { H, E } = setupCoop({ heros: 1, invites: [0] });
    H[0].psychState = [{ type: 'peur', sourceId: E[0].id, indice: 2, calmeDR: 0 }] as Combatant['psychState'];
    E[0].pos = { x: 12, y: 10 };

    approachFearTrigger(g, banc.setState, E[0], { x: 30, y: 30 }); // la source a fini PLUS PRÈS

    const step = parKind('testDeclencheEnBande');
    expect(step, 'le craintif de l’invité est dans la bande').toBeTruthy();
    expect(step!.participants!.map((p) => p.id)).toEqual([H[0].id]);
    expect(step!.participants![0].result, 'rien n’a été roulé : la rangée est à jouer').toBeNull();
    expect(step!.actorId, 'une bande d’un seul porteur EST son porteur').toBe(H[0].id);
    expect(modalOwnerOf(g())).toBe(H[0].id);
    expect(seatOwns(g(), 1, H[0].id), 'la fenêtre est au siège 1, qui possède le craintif').toBe(true);
    expect(seatOwns(g(), 0, H[0].id), 'et plus à l’hôte').toBe(false);
  });

  it('Psychologie de Round (LDB 21 l.9) : la bande du porteur de l’invité porte SA possession', () => {
    const { H, E } = setupCoop({ heros: 1, invites: [0] });
    E[0].size = 'enorme'; // gap de Taille ≥ 2 → Terreur

    openRoundStartPsych(g, banc.setState);

    const step = parKind('psychologieDeCombat');
    expect(step, 'la bande de Terreur existe pour le porteur de l’invité').toBeTruthy();
    expect(step!.participants!.map((p) => p.id)).toEqual([H[0].id]);
    expect(step!.actorId, 'un seul porteur : la bande EST la sienne').toBe(H[0].id);
    expect(step!.groupOwner).toBeUndefined();
    expect(step!.psychologieDeCombat?.sourceId, 'la déclaration de règle traverse le socle intacte').toBe(E[0].id);
    expect(step!.aggregate, 'rangées INDÉPENDANTES').toBe('none');
    expect(modalOwnerOf(g())).toBe(H[0].id);
    expect(seatOwns(g(), 1, H[0].id)).toBe(true);
  });
});

describe('#1262 lot 5c — la fin de combat ne contracte plus en silence', () => {
  it('Contraction (LDB 20 l.86) : le héros de l’invité reçoit SON étape au lieu d’un jet muet', () => {
    seedBattleRng(4); // ce seed fait ÉCHOUER le Test (+60) : sans fenêtre, la maladie était contractée
    const { H } = setupCoop({ heros: 1, invites: [0] });
    const c = g().battle!.combatants.find((x) => x.id === H[0].id)!;
    c.characteristics.endurance = 30;
    c.tookCriticalThisFight = true;

    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });

    const step = parKind('maladieDeFinDeCombat');
    expect(step, 'la bande influençable existe').toBeTruthy();
    expect(step!.actorId, 'une bande d’un seul porteur EST son porteur').toBe(H[0].id);
    const row = step!.participants!.find((r) => r.id === H[0].id)!;
    expect(row, 'le porteur de l’invité a SA rangée').toBeTruthy();
    expect(row.result, 'c’est la fenêtre de l’invité qui jette').toBeFalsy();
    expect(row.target, 'la cible est calculée — la rangée n’est pas un affichage validé d’office').toBeGreaterThan(0);
    expect(row.menace, 'Résistance (Menace : Maladie) offerte, LDB 10').toBe('maladie');
    expect(c.diseases ?? [], 'rien n’a été contracté en silence chez l’hôte').toHaveLength(0);
    expect(modalOwnerOf(g())).toBe(H[0].id);
    expect(seatOwns(g(), 1, H[0].id), 'la fenêtre est au siège 1, qui possède le porteur').toBe(true);
  });

  /** CONTRAT figé (#1265) : `isOutOfAction` est le critère MÉTIER de CE site — un porteur hors d'action
   *  y tombe dans la voie INLINE (son Test est jeté), là où la fin de Round le SAUTE. Cette divergence
   *  est mesurée, elle ne s'harmonise pas au passage d'une migration de possession. */
  it('porteur INCONSCIENT d’un autre siège : voie inline PRÉSERVÉE (aucune harmonisation)', () => {
    seedBattleRng(4);
    const { H } = setupCoop({ heros: 1, invites: [0] });
    const c = g().battle!.combatants.find((x) => x.id === H[0].id)!;
    c.characteristics.endurance = 30;
    c.tookCriticalThisFight = true;
    poserLesBlessures(c, { ...c.wounds, current: 0 });
    projeterLesEtats(c, [{ id: 'inconscient', value: 1 }] as Combatant['conditions']);

    openCombatEndCascade(g, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });

    expect(parKind('maladieDeFinDeCombat'), 'hors d’action : aucune fenêtre à ce site').toBeUndefined();
    expect(c.tookCriticalThisFight, 'le marqueur a bien été consommé par la voie inline').toBe(false);
  });
});

describe('#1262 lot 5c — la Déviation Critique appartient à la VICTIME (LDB 63 l.30)', () => {
  const PA = (pa: number): ArmourPoints => ({ tete: pa, corps: pa, brasG: pa, brasD: pa, jambeG: pa, jambeD: pa });
  const hache = { label: 'Hache', name: 'Hache', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [], uid: 'hache-1' } as unknown as Weapon;
  const critHit = (loc: HitLocation): AttackResult => ({
    hit: true, attackerRoll: 44, netSL: 4, location: loc, critLocation: loc, damage: 6, woundsLost: 2,
    critical: true, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
  } as unknown as AttackResult);

  function blinde(c: Combatant): void {
    c.armour = PA(3);
    poserLesBlessures(c, blessuresDeBase(40, 40, c));
  }

  it('héros de l’HÔTE : le choix Dévier/Subir est offert (témoin de contrôle)', () => {
    const { H, E } = setupCoop({ heros: 2, invites: [1] });
    const cible = g().battle!.combatants.find((c) => c.id === H[0].id)!;
    blinde(cible);
    seedBattleRng(5);

    const suspendu = applyAttackResult(g, banc.setState, E[0], cible, hache, critHit('corps'), { suite: { passe: PASSE } });

    expect(suspendu, 'la résolution est suspendue sur le choix').toBe(MAIN_RENDUE);
    expect(parKind('deviation')).toBeTruthy();
  });

  it('héros de l’INVITÉ : le choix existe AUSSI — il ne subit plus le Critique sans être consulté', () => {
    const { H, E } = setupCoop({ heros: 2, invites: [1] });
    const cible = g().battle!.combatants.find((c) => c.id === H[1].id)!;
    blinde(cible);
    expect(pilotedByHuman(g(), cible), 'chez l’hôte, l’ancien prédicat disait NON…').toBe(false);
    seedBattleRng(5);

    const suspendu = applyAttackResult(g, banc.setState, E[0], cible, hache, critHit('corps'), { suite: { passe: PASSE } });

    expect(suspendu, 'la résolution est suspendue sur SON choix').toBe(MAIN_RENDUE);
    const dev = parKind('deviation');
    expect(dev, 'l’offre de Déviation existe pour la victime d’un autre siège').toBeTruthy();
    expect(dev!.actorId).toBe(cible.id);
    expect(dev!.options!.map((o) => o.key)).toEqual(['devier', 'subir']);
    // UNE fenêtre (#1426) : le d100 de sévérité se lance ICI, puis le Critique tiré s'affiche sous la
    // ligne de dé — c'est ce qui rend le choix éclairé, dans la MÊME étape.
    expect(dev!.table, 'la sévérité se tire dans cette fenêtre').toBeTruthy();
    g().jetLancer('cascadeTirage', dev!.id);
    expect(parKind('deviation')!.reveal, 'le Critique tiré est montré : le choix est éclairé').toBeTruthy();
    const apres = g().battle!.combatants.find((c) => c.id === cible.id)!;
    expect(apres.wounds.current, 'aucune Blessure appliquée avant la décision').toBe(40);
    expect(apres.criticalWounds ?? 0, 'et aucun Critique subi en silence').toBe(0);
    expect(modalOwnerOf(g())).toBe(cible.id);
    expect(seatOwns(g(), 1, cible.id), 'la décision est au siège qui tient la victime').toBe(true);
  });

  it('JUMEAU `applyCoupCritiqueSec` (LDB 14 l.3) : même offre, même possession — les deux chemins s’alignent', () => {
    const { H, E } = setupCoop({ heros: 2, invites: [1] });
    const cible = g().battle!.combatants.find((c) => c.id === H[1].id)!;
    blinde(cible);
    seedBattleRng(5);

    applyCoupCritiqueSec(g, banc.setState, cible, 33, 'double', { attackerId: E[0].id, weapon: 'Hache' }, [], E[0], instantaneAvantLeCoup(cible));
    expect(modalOwnerOf(g()), 'le dé de la Localisation est à la victime').toBe(cible.id);
    tirerLesLocalisations(g);

    const dev = parKind('deviation');
    expect(dev, 'le jumeau n’a jamais porté le filtre d’affordance locale').toBeTruthy();
    expect(dev!.actorId).toBe(cible.id);
    expect(modalOwnerOf(g())).toBe(cible.id);
  });

  /**
   * LA sonde qui INTERDIT la régression vers `surfaceOf` à ce site. En cadence AUTO les deux prédicats
   * DIVERGENT (`surfaceOf` tombe, `jetSurfaced` tient) : bâtir l'offre sur `surfaceOf` supprimerait
   * l'étape en Rapide/Auto, donc ferait SUBIR le Critique là où le RAW la donne (LDB 63 l.30) et où la
   * cadence se contente de la trancher au défaut. C'est un changement de RÈGLE, pas une migration de
   * possession — d'où le prédicat cadence-AGNOSTIQUE, comme les deux chemins jumeaux.
   */
  describe('le prédicat reste CADENCE-AGNOSTIQUE (interdit la régression vers `surfaceOf`)', () => {
    it('en AUTO les deux prédicats DIVERGENT : `surfaceOf` tombe, `jetSurfaced` tient', () => {
      const { H } = setupCoop({ heros: 1, invites: [] }); // solo : la cadence est la SEULE variable
      const cible = g().battle!.combatants.find((c) => c.id === H[0].id)!;
      setCadence('auto');
      expect(pilotedByHuman(g(), cible), 'ancien prédicat : cadence-agnostique').toBe(true);
      expect(jetSurfaced(g(), cible), 'nouveau prédicat : cadence-agnostique lui aussi').toBe(true);
      expect(surfaceOf(g, cible.id), 'surfaceOf TOMBE en auto — il aurait supprimé l’étape').toBe(false);
    });

    it('en AUTO l’étape se pose quand même et se tranche à `devier` (−1 PA, aucun Critique subi)', () => {
      const { H, E } = setupCoop({ heros: 1, invites: [] });
      const cible = g().battle!.combatants.find((c) => c.id === H[0].id)!;
      blinde(cible);
      setCadence('auto');
      seedBattleRng(5);

      const suspendu = applyAttackResult(g, banc.setState, E[0], cible, hache, critHit('corps'), { suite: { passe: PASSE } });

      expect(suspendu, 'suspendu sur le choix, même en auto').toBe(MAIN_RENDUE);
      const dev = parKind('deviation');
      expect(dev, 'l’étape de Déviation EXISTE en cadence auto').toBeTruthy();
      expect(dev!.defaultChoice, 'c’est elle que la cadence retiendra').toBe('devier');
      const avantPA = g().battle!.combatants.find((c) => c.id === cible.id)!.armour.corps;

      tickCombatAuto(g, banc.setState);

      const apres = g().battle!.combatants.find((c) => c.id === cible.id)!;
      expect(apres.armour.corps, 'du PA a été sacrifié : le défaut « Dévier » a bien été consommé').toBeLessThan(avantPA);
      expect(apres.criticalWounds ?? null, 'et aucun Critique subi').toBeFalsy();
    });
  });
});
