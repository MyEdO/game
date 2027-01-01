import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { jouerLaFile } from './critiqueDeNavire.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { applyAttackResult } from './combat/toucheDuCoup';
import { jouerLesTirsDeBordee } from './combat/suiteDuCoup';
import { MAIN_RENDUE } from './effets/marche';
import { draineCascade, tirerLesLocalisations } from './cascade.testkit';
import { resolveVolley } from '../engine/volley';
import { createHero } from '../engine/character';
import { woundsFromHit } from '../engine/woundsCalc';
import { testScene } from '../scenes/scene.testkit';
import type { Scene } from './monde/scene';
import type { Combatant, ShipPoste, Weapon, ArmourPoints } from '../engine/types';
import type { AttackResult } from '../engine/modeDeCombat';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Le Critique ne dépend pas de la perte de Blessures : LDB 13 l.183, LDB 13 l.161 (dépassement) ; AA 45 l.5, MDG 70 l.5,
 * MDG 56 l.39, AA 77 l.22. Un aiguillage par type de cible (Structure, coque, personnage), comme
 * `applyCriticalToTarget`.
 */

const SANS_PA: ArmourPoints = { tete: 0, corps: 0, brasG: 0, brasD: 0, jambeG: 0, jambeD: 0 };
const chars = (end: number) => ({ 'capacite-de-combat': 30, 'capacite-de-tir': 40, force: 30, endurance: end, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 });

// ── Coque : la bordée (MDG 73 l.73) ─────────────────────────────────────────────────────────────
const gunnerPJ = (): Combatant => combattantDeTest({ id: 'gunner', label: 'Artilleur', camp: 'groupe', characteristics: chars(30), wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], fortune: 2, resilience: 1,
  skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 30 }], talents: [], weapons: [],
  armour: { ...SANS_PA }, movement: 4, pos: { x: 5, y: 5 } });
const battPoste = (): ShipPoste => ({ side: 'tribord', item: { uid: 'canon', label: 'Canon moyen', kind: 'distance', subType: 'armes-de-siege', damage: { flat: 14, plusBF: false }, range: 75, qualities: [{ id: 'recharge', value: 6 }] }, crewIds: ['gunner'] }) as unknown as ShipPoste;
const firingShip = (): Combatant => combattantDeTest({ id: 'ship', label: 'Frégate', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'bateau-de-patrouille', crewIds: ['gunner'], postes: [battPoste()], pos: { x: 5, y: 5 }, wounds: blessuresDeBase(60), conditions: [], weapons: [] });
const coque = (end: number, blindage = 0): Combatant => combattantDeTest({ id: 'target', label: 'Caraque', camp: 'ennemis', bodyShape: 'vehicule', creatureId: 'knarr', pos: { x: 9, y: 5 },
  characteristics: chars(end), wounds: blessuresDeBase(90), advantage: elanFixe(0), conditions: [], weapons: [], armour: { ...SANS_PA, corps: blindage }, skills: [], talents: [], crewIds: [] });
const mer = () => ({ id: 's', name: 's', dimensions: { w: 20, h: 20 }, ambiance: 'jour', metresPerTile: 10, layers: [{ z: 0, tiles: new Array(400).fill('eau') }], entities: [], dialogues: [], triggers: [], encounters: [] });
/** Le d100 du canonnier : un double réussi. */
const DE_DE_PIECE = 44;

function bordeeSur(cible: Combatant, graine: number) {
  seedBattleRng(graine);
  const ship = firingShip();
  banc.setState({ battle: { combatants: [ship, gunnerPJ(), cible], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never,
    party: [gunnerPJ()], facing: { ship: 'N' }, pendingCascade: null, suspendedCascades: [], scene: mer() as never });
  const tirs = resolveVolley(ship, ship.postes!, 1, true, [gunnerPJ()]);
  jouerLesTirsDeBordee(banc.getState, banc.setState, { passe: PASSE, targetId: 'target', actedAvant: false, tirs: tirs.map((s) => ({ tireurId: s.tireur.id, weapon: s.weapon, issue: s.issue, de: DE_DE_PIECE })) });
  jouerLaFile(banc.getState);
  return { apres: banc.getState().battle!.combatants.find((c) => c.id === 'target')! };
}

describe('Critique d’une coque, à 0 Blessure comme blindée', () => {

  it('RICOCHE : double réussi sur une coque BE 20, 0 Blessure → le Critique de navire est subi (MDG 70 l.5)', () => {
    const { apres } = bordeeSur(coque(200), 7);
    expect(apres.wounds.current).toBe(90);
    expect(apres.criticalWounds).toBe(1);
  });

  it('coque blindée : le Blindage n’est jamais sacrifié et le Critique est subi, sur chaque graine (MDG 56 l.39)', () => {
    for (let graine = 1; graine <= 12; graine++) {
      const { apres } = bordeeSur(coque(40, 2), graine);
      expect(apres.armour?.corps, `graine ${graine} : Blindage sacrifié`).toBe(2);
      expect(apres.criticalWounds, `graine ${graine} : Critique perdu`).toBe(1);
    }
  });
});

// ── Personnage et créature ─────────────────────────────────────────────────────────────────────
/** Arme Inoffensive (LDB 62 l.325) : aucune Blessure minimale, le BE absorbe tout. */
const gourdin: Weapon = { label: 'Gourdin', type: 'melee', damage: { plusBF: false, flat: 0 }, qualities: [{ id: 'inoffensive' }] };
/** Double réussi, par la couture du jeu (`rederivePassiveAttack` → `applyHit`). */
const doubleAbsorbe = (attaquant: Combatant, cible: Combatant): AttackResult =>
  rederivePassiveAttack(attaquant, cible, gourdin, { roll: 44, target: 90, success: true, sl: 2, isDouble: true } as never, 'melee', {}, 'corps');

function combat(seed = 7) {
  banc.getState().ensemencerLeTirage(seed);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed });
  banc.setState({ party: [hero], battle: null, pendingCascade: null, suspendedCascades: [] });
  banc.getState().lancerLaScene(structuredClone(testScene()));
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const E = b.combatants.find((c) => c.camp === 'ennemis')!;
  for (const c of [H, E]) { poserLInventaire(c, (c.items ?? []).filter((i) => i.kind !== 'armor')); c.armour = { ...SANS_PA }; c.characteristics = { ...c.characteristics, endurance: 60 }; }
  return { H, E };
}

describe('Critique d’un personnage ou d’une créature dont le coup est absorbé', () => {

  it('créature, arme Inoffensive, double absorbé : le Critique est appliqué (LDB 13 l.183)', () => {
    const { H, E } = combat();
    E.important = true; // LDB 18 l.44 : hors Mort subite
    const res = doubleAbsorbe(H, E);
    expect(res).toMatchObject({ hit: true, critical: true, woundsLost: 0 });
    applyAttackResult(banc.getState, banc.setState, H, E, gourdin, res, { suite: { passe: PASSE } });
    draineCascade(banc.getState);
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.criticalWounds).toBe(1);
  });

  it('personnage, double à 0 Blessure : la fenêtre de Blessure critique s’ouvre, le Critique est appliqué', () => {
    const { H, E } = combat();
    const res = doubleAbsorbe(E, H);
    expect(res).toMatchObject({ hit: true, critical: true, woundsLost: 0 });
    expect(applyAttackResult(banc.getState, banc.setState, E, H, gourdin, res, { suite: { passe: PASSE } })).toBe(MAIN_RENDUE);
    tirerLesLocalisations(banc.getState);
    const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'deviation')!;
    expect(etape.table).toBeDefined();
    banc.getState().jetLancer('cascadeTirage', etape.id);
    draineCascade(banc.getState);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.criticalWounds).toBe(1);
  });

  it('créature Démoniaque, double à 0 Blessure : le dé de sauvegarde s’ouvre contre le Critique (LDB 85 l.98)', () => {
    const { H, E } = combat();
    E.traits = [{ id: 'demoniaque', value: 9 }] as never;
    const res = doubleAbsorbe(H, E);
    expect(res).toMatchObject({ hit: true, critical: true, woundsLost: 0 });
    applyAttackResult(banc.getState, banc.setState, H, E, gourdin, res, { suite: { passe: PASSE } });
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'sauvegarde')).toBe(true);
  });
});

// ── Structure : AA 77 l.22 ────────────────────────────────────────────────────────────────────
const fleche: Weapon = { label: 'Flèche', type: 'distance', damage: { plusBF: false, flat: 0 }, qualities: [] };
function mur(structure = 'mur-en-pierre', graine = 1): { S: Combatant; H: Combatant } {
  banc.getState().ensemencerLeTirage(graine);
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  const s: Scene = structuredClone(testScene());
  s.walls = [{ x: 2, y: 2, side: 'E', structure }];
  banc.setState({ party: [hero], battle: null, pendingCascade: null, suspendedCascades: [] });
  banc.getState().lancerLaScene(s);
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  return { S: b.combatants.find((c) => c.bodyShape === 'structure')!, H: b.combatants.find((c) => c.camp === 'groupe')! };
}

describe('Critique d’une Structure (AA 77 l.22)', () => {

  it('double sur un Mur en pierre (Impénétrable), 0 Blessure : aucune levée humanoïde, le mur reste intact', () => {
    const { S, H } = mur();
    const woundsLost = woundsFromHit(fleche, S, 'corps', 30, 0, 1, undefined);
    expect(woundsLost).toBe(0);
    const res: AttackResult = naitreLaTouche({ attackerRoll: 44, netSL: 2, damage: 30, woundsLost, critical: true, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee');
    expect(() => applyAttackResult(banc.getState, banc.setState, H, S, fleche, res, { suite: { passe: PASSE } })).not.toThrow();
    const apres = banc.getState().battle!.combatants.find((c) => c.id === S.id)!;
    expect(apres.wounds.current).toBe(40);
  });

  it('double sur un Mur en pierres sèches : Critique de Structure SSI la touche retire au moins 25 % des Blessures restantes', () => {
    const issue = (blessures: number) => {
      const { S, H } = mur('mur-en-pierres-seches', 2);
      const damage = Array.from({ length: 200 }, (_, d) => d).find((d) => woundsFromHit(fleche, S, 'corps', d, 0, 1, H) === blessures)!;
      const res: AttackResult = naitreLaTouche({ attackerRoll: 44, netSL: 2, damage, woundsLost: blessures, critical: true, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee');
      applyAttackResult(banc.getState, banc.setState, H, S, fleche, res, { suite: { passe: PASSE } });
      draineCascade(banc.getState);
      return banc.getState().battle!.combatants.find((c) => c.id === S.id)!;
    };
    const sous = issue(4);
    expect(sous.wounds.current, '4 Blessures sur 20 : sous le quart').toBe(16);
    expect(sous.criticalWounds ?? 0).toBe(0);
    expect(issue(5).criticalWounds, '5 Blessures sur 20 : le quart').toBe(1);
  });
});
