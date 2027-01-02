import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { faitsDuJournal } from './combatLog.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { structureIsDown, structureDownKey } from './monde/scene';
import type { Scene, VictoryCondition } from './monde/scene';
import type { Combatant } from '../engine/types';
import { entreeDeJalon } from '../engine/journal';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { poserLesBlessures } from '../engine/characteristics';

type Arrivees = Extract<VictoryCondition, { type: 'reachZone' }>['arrivees'];

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * OBJECTIF de victoire authorable (#197) — `checkBattleOver` lit l'objectif de la rencontre : par
 * défaut (absent), « tous les ennemis hors d'action » ; une rencontre peut aussi viser une structure (bélier-porte), un nombre de Rounds tenus, ou une zone atteinte.
 */

function startFixtureCombat(scene: Scene = testScene()) {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero], battle: null });
  banc.getState().lancerLaScene(scene);
  banc.getState().lancerLeCombat('enc-mutants');
}

describe('checkBattleOver — objectif de victoire authorable (#197)', () => {
  it("absent (défaut) : comportement HISTORIQUE inchangé — tous les ennemis morts → victoire", () => {
    startFixtureCombat();
    expect(banc.getState().battle!.victoryCondition).toBeUndefined();
    const b = banc.getState().battle!;
    for (const c of b.combatants) if (c.camp === 'ennemis') c.dead = true;
    banc.setState({ battle: { ...b } });
    checkBattleOver(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
  });

  it("destroyStructure : le dernier ennemi mort mais la structure INTACTE → le combat CONTINUE (bug exact du ticket)", () => {
    const scene = structuredClone(testScene());
    scene.walls = [{ x: 2, y: 2, side: 'E', structure: 'porte' }];
    scene.encounters[0].victoryCondition = { type: 'destroyStructure', edge: { x: 2, y: 2, side: 'E' } };
    startFixtureCombat(scene);
    expect(banc.getState().battle!.victoryCondition).toEqual({ type: 'destroyStructure', edge: { x: 2, y: 2, side: 'E' } });
    const b = banc.getState().battle!;
    for (const c of b.combatants) if (c.camp === 'ennemis') c.dead = true; // dernier ennemi mort
    banc.setState({ battle: { ...b } });
    const over = checkBattleOver(banc.getState, banc.setState);
    expect(over).toBe(false);
    expect(banc.getState().battle!.over).toBeNull(); // PAS de victoire : porte intacte
  });

  it("destroyStructure : la porte ABATTUE déclenche la victoire même avec des ennemis vivants", () => {
    const scene = structuredClone(testScene());
    scene.walls = [{ x: 2, y: 2, side: 'E', structure: 'porte' }];
    scene.encounters[0].victoryCondition = { type: 'destroyStructure', edge: { x: 2, y: 2, side: 'E' } };
    startFixtureCombat(scene);
    // Tous les ennemis restent vivants : seule la brèche compte.
    const afterFlag = structureDownKey(2, 2, 'E', 0);
    banc.setState({ scene: { ...banc.getState().scene!, flags: { ...banc.getState().scene!.flags, [afterFlag]: true } } });
    expect(structureIsDown(banc.getState().scene!, { x: 2, y: 2, side: 'E' })).toBe(true);
    const over = checkBattleOver(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect(over).toBe(true);
    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
  });

  it("surviveRounds : victoire posée au DÉBUT du Round N+1, ennemis toujours vivants", () => {
    startFixtureCombat();
    banc.setState({ battle: { ...banc.getState().battle!, victoryCondition: { type: 'surviveRounds', rounds: 3 }, round: 3 } });
    expect(checkBattleOver(banc.getState, banc.setState)).toBe(false); // Round 3 : surviveRounds(3) exige round > 3, condition non remplie
    banc.setState({ battle: { ...banc.getState().battle!, round: 4 } });
    const over = checkBattleOver(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect(over).toBe(true);
    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
  });

  describe('reachZone — les arrivées de chaque camp (MyEdO/game#5215)', () => {
    const ARRIVEE = { x: 6, y: 10, w: 1, h: 1 };
    const LOIN = { x: 0, y: 0, w: 1, h: 1 };
    /** Le combat de fixture sous les arrivées `arrivees`, le combattant `quel` posé au rectangle `ARRIVEE`. */
    const aLArrivee = (arrivees: Arrivees, quel: Combatant['camp'] | null) => {
      startFixtureCombat();
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, victoryCondition: { type: 'reachZone', arrivees }, combatants: b.combatants.map((c) => (c === b.combatants.find((x) => x.camp === quel) ? { ...c, pos: { x: 6, y: 10 } } : c)) } });
    };

    it('un héros à la zone de son camp : victoire, ennemis vivants', () => {
      aLArrivee([{ camp: 'groupe', rect: ARRIVEE, count: 1 }], 'groupe');
      expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
      draineCascade(banc.getState);
      expect(banc.getState().battle!.over?.groupe).toBe('victoire');
    });

    it('personne à la zone : le combat continue', () => {
      aLArrivee([{ camp: 'groupe', rect: LOIN, count: 1 }], null);
      expect(checkBattleOver(banc.getState, banc.setState)).toBe(false);
      expect(banc.getState().battle!.over).toBeNull();
    });

    it('un ennemi à la zone de son camp, groupe debout : défaite, au journal comme à l’écran', () => {
      aLArrivee([{ camp: 'groupe', rect: LOIN, count: 1 }, { camp: 'ennemis', rect: ARRIVEE, count: 1 }], 'ennemis');
      expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
      draineCascade(banc.getState);
      const { battle, party } = banc.getState();
      expect(battle!.over?.groupe).toBe('defaite');
      expect(party.every((h) => !h.dead)).toBe(true);
      expect(battle!.log.map((e) => e.entree)).toContainEqual(entreeDeJalon({ flux: 'combat', moment: 'cloture', issue: 'defaite' }));
    });

    it('un ennemi à la zone de son camp, un critique au groupe : la défaite attend la cascade de fin, qui la porte', () => {
      aLArrivee([{ camp: 'ennemis', rect: ARRIVEE, count: 1 }], 'ennemis');
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.camp === 'groupe' ? { ...c, tookCriticalThisFight: true } : c)) } });
      expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
      expect(banc.getState().battle!.over, 'la fin attend sa cascade').toBeNull();
      expect(banc.getState().pendingCascade!.combatEndBoundary?.groupe).toBe('defaite');
      draineCascade(banc.getState);
      expect(banc.getState().battle!.over?.groupe).toBe('defaite');
    });

    it('plus un adversaire debout : victoire, la zone vide', () => {
      aLArrivee([{ camp: 'ennemis', rect: ARRIVEE, count: 1 }], null);
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.camp === 'ennemis' ? { ...c, dead: true } : c)) } });
      checkBattleOver(banc.getState, banc.setState);
      draineCascade(banc.getState);
      expect(banc.getState().battle!.over?.groupe).toBe('victoire');
    });

    it('le nombre demandé se borne à la moitié de l’effectif engagé, arrondie au-dessus', () => {
      aLArrivee([{ camp: 'groupe', rect: ARRIVEE, count: 9 }], 'groupe');
      expect(banc.getState().battle!.combatants.filter((c) => c.camp === 'groupe'), 'un seul héros engagé').toHaveLength(1);
      expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
    });

    it('la victoire ne compte vaincus que les adversaires tombés ou sortis', () => {
      aLArrivee([{ camp: 'groupe', rect: ARRIVEE, count: 1 }], 'groupe');
      checkBattleOver(banc.getState, banc.setState);
      draineCascade(banc.getState);
      expect(banc.getState().pendingVictory!.defeated).toEqual([]);
    });
  });

  describe('tenirLesZones — la fin du dernier Round (MyEdO/game#5215)', () => {
    /** Le combat de fixture au Round `round`, un seul lieu, disputé jusqu'au Round 3, à l'autre camp à égalité ; le
     *  premier combattant de `quel` s'y tient, seul. */
    const auLieu = (quel: 'groupe' | 'ennemis', round: number) => {
      startFixtureCombat({ ...testScene(), effectZones: [{ id: 'puits', label: 'Le puits', area: { kind: 'rect', x: 6, y: 10, w: 1, h: 1 } }] });
      const b = banc.getState().battle!;
      const victoryCondition: VictoryCondition = { type: 'tenirLesZones', zones: ['puits'], auRound: 3, egalite: quel === 'groupe' ? 'ennemis' : 'groupe' };
      const premier = b.combatants.find((c) => c.camp === quel);
      banc.setState({ battle: { ...b, round, victoryCondition, combatants: b.combatants.map((c) => ({ ...c, pos: c === premier ? { x: 6, y: 10 } : { x: 0, y: 0 } })) } });
    };

    it('au dernier Round, le combat continue ; passé lui, la fin va au camp qui tient le lieu, l’un ou l’autre', () => {
      auLieu('ennemis', 3);
      expect(checkBattleOver(banc.getState, banc.setState)).toBe(false);
      for (const [quel, issue] of [['groupe', 'victoire'], ['ennemis', 'defaite']] as const) {
        auLieu(quel, 4);
        expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
        draineCascade(banc.getState);
        const { battle, party } = banc.getState();
        expect([battle!.over?.groupe, party.some((h) => h.dead)]).toEqual([issue, false]);
        expect(battle!.log.map((e) => e.entree)).toContainEqual(entreeDeJalon({ flux: 'combat', moment: 'cloture', issue }));
      }
    });

    it('un critique au groupe : la défaite attend la cascade de fin, qui la porte', () => {
      auLieu('ennemis', 4);
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, combatants: b.combatants.map((c) => (c.camp === 'groupe' ? { ...c, tookCriticalThisFight: true } : c)) } });
      expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
      expect([banc.getState().battle!.over, banc.getState().pendingCascade!.combatEndBoundary?.groupe]).toEqual([null, 'defaite']);
      draineCascade(banc.getState);
      expect(banc.getState().battle!.over?.groupe).toBe('defaite');
    });
  });

  describe('woundsThreshold — reddition à seuil de dommage partiel (#215)', () => {
    it("seuil franchi (Blessures < atOrBelowPercent%) → victoire, cible hors de combat ; une créature est repoussée", () => {
      startFixtureCombat();
      const b = banc.getState().battle!;
      const enemy = b.combatants.find((c) => c.camp === 'ennemis')!;
      poserLesBlessures(enemy, blessuresDeBase(10, 4, enemy)); // 40% < 50%
      banc.setState({
        battle: { ...b, victoryCondition: { type: 'woundsThreshold', targetId: { id: enemy.id }, atOrBelowPercent: 50 } },
      });
      const over = checkBattleOver(banc.getState, banc.setState);
      draineCascade(banc.getState);
      expect(over).toBe(true);
      expect(banc.getState().battle!.over?.groupe).toBe('victoire');
      const resolved = banc.getState().battle!.combatants.find((c) => c.id === enemy.id)!;
      expect(resolved.outOfRencontre).toBe(true);
      expect(resolved.exitReason).toBe('repousse');
      expect(faitsDuJournal(banc.getState().battle!.log, 'presence').filter((r) => r.fait.cible === enemy.id), 'la cible sortie, une fois').toEqual([{ kind: 'detail', fait: { genre: 'presence', cible: enemy.id, camp: 'ennemis', raison: 'repousse', valeur: -1 } }]);
    });

    it("seuil ATTEINT (Blessures = atOrBelowPercent%) → la cible sort (MDG 79 l.58 « tombe à la moitié »)", () => {
      startFixtureCombat();
      const b = banc.getState().battle!;
      const enemy = b.combatants.find((c) => c.camp === 'ennemis')!;
      poserLesBlessures(enemy, blessuresDeBase(10, 5, enemy)); // 50% = 50%
      banc.setState({
        battle: { ...b, victoryCondition: { type: 'woundsThreshold', targetId: { id: enemy.id }, atOrBelowPercent: 50 } },
      });
      expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
      expect(banc.getState().battle!.combatants.find((c) => c.id === enemy.id)!.outOfRencontre).toBe(true);
    });

    it("seuil NON franchi → le combat continue, cible toujours en jeu", () => {
      startFixtureCombat();
      const b = banc.getState().battle!;
      const enemy = b.combatants.find((c) => c.camp === 'ennemis')!;
      poserLesBlessures(enemy, blessuresDeBase(10, 8, enemy)); // 80% ≥ 50%
      banc.setState({
        battle: { ...b, victoryCondition: { type: 'woundsThreshold', targetId: { id: enemy.id }, atOrBelowPercent: 50 } },
      });
      const over = checkBattleOver(banc.getState, banc.setState);
      expect(over).toBe(false);
      expect(banc.getState().battle!.over).toBeNull();
      const resolved = banc.getState().battle!.combatants.find((c) => c.id === enemy.id)!;
      expect(resolved.outOfRencontre).toBeFalsy();
    });

    it("cible tuée (0 Blessure) → victoire a fortiori, même seuil non franchi explicitement", () => {
      startFixtureCombat();
      const b = banc.getState().battle!;
      const enemy = b.combatants.find((c) => c.camp === 'ennemis')!;
      poserLesBlessures(enemy, blessuresDeBase(10, 0, enemy));
      enemy.dead = true;
      banc.setState({
        battle: { ...b, victoryCondition: { type: 'woundsThreshold', targetId: { id: enemy.id }, atOrBelowPercent: 50 } },
      });
      const over = checkBattleOver(banc.getState, banc.setState);
      draineCascade(banc.getState);
      expect(over).toBe(true);
      expect(banc.getState().battle!.over?.groupe).toBe('victoire');
    });
  });

  describe('à deux camps, qui reste au combat (MyEdO/game#5210)', () => {
    type Sort = 'mort' | 'repousse' | null;
    /** L'issue du combat de fixture, un des trois mutants enrôlé au côté du groupe, quand chacun a son sort (`null` : il est resté). */
    const issueQuand = ({ heros, allie, adverses }: Record<'heros' | 'allie' | 'adverses', Sort>) => {
      const scene = structuredClone(testScene());
      scene.encounters[0].members![0].camp = 'groupe';
      startFixtureCombat(scene);
      draineCascade(banc.getState);
      const { battle, party } = banc.getState();
      const sort = (c: Combatant): Sort => (party.some((h) => h.id === c.id) ? heros : c.camp === 'groupe' ? allie : adverses);
      const sortir = (c: Combatant): Combatant => ({ ...c, ...(sort(c) === 'mort' ? { dead: true } : sort(c) === 'repousse' ? { outOfRencontre: true, exitReason: 'repousse' as const } : {}) });
      banc.setState({ battle: { ...battle!, combatants: battle!.combatants.map(sortir) }, party: party.map(sortir) });
      checkBattleOver(banc.getState, banc.setState);
      draineCascade(banc.getState);
      return banc.getState().battle!.over?.groupe;
    };

    it.each([
      ['tous morts', { heros: 'mort', allie: 'mort', adverses: 'mort' }, 'victoire'],
      ['les adversaires repoussés, l’allié mort', { heros: null, allie: 'mort', adverses: 'repousse' }, 'victoire'],
      ['le héros sorti, l’allié debout', { heros: 'repousse', allie: null, adverses: null }, 'defaite'],
      ['le héros mort, l’allié debout', { heros: 'mort', allie: null, adverses: null }, 'defaite'],
      ['le héros mort, l’allié sorti', { heros: 'mort', allie: 'repousse', adverses: null }, 'defaite'],
      ['le héros sorti, l’allié mort', { heros: 'repousse', allie: 'mort', adverses: null }, 'defaite'],
    ] as const)('%s', (_cas, sorts, issue) => {
      expect(issueQuand(sorts)).toBe(issue);
    });
  });
});
