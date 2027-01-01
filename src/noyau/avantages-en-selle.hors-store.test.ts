/** L'Avantage de la monture et de son cavalier, sous les deux cœurs et sous l'Avantage de groupe. AA 67 l.41-44 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { testScene } from '../scenes/scene.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { loseWounds } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { bonus, effectiveChar } from '../engine/characteristics';
import { engage } from '../engine/engagement';
import { elanDe, gagnerLElan, perdreLElan, plafondDElan, poserLElan } from '../engine/elan';
import { groupAdvantage } from '../engine/advantagePool';
import { spawnEnemy } from './monde/spawn';
import { applyAttackResult } from './combat/toucheDuCoup';
import { resolveRoundBoundary } from './combat/passageDuTour';
import { campGain, spendableAdvantage } from './combat/advantagePool';
import { dismount, mountUp } from './mount';
import { TABLES } from './combat/roundHooks';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { seedBattleRng } from './battleRng';
import { sourceDeLaGraine } from './rollSeam';
import { PASSE } from './laissezPasser.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { naitreLaTouche } from '../engine/modeDeCombat';

const COEURS: [string, () => Catalogue][] = [['4e', () => catalogueDuBanc()], ['5e', catalogueDuJeu5e]];
const EPEE = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hands: 1, hand: 'main' } as unknown as Weapon;
const CENTRE = { x: 8, y: 8 };
const GUERRE = { id: 'dresse-guerre' };

describe.each(COEURS)('L’Avantage en selle, au cœur %s (AA 67 l.41-44)', (coeur, catalogue) => {
  let banc: Banc;
  let cat: Catalogue;
  let cavalier: Combatant;
  let monture: Combatant;
  let ennemi: Combatant;
  const plafond = () => plafondDElan(undefined, cat);
  const elans = () => [elanDe(cavalier), elanDe(monture)];

  function selle({ guerre = true, augmentations = 1, enSelle = true, spec = 'cheval' } = {}) {
    cavalier = tousLesHerosDeScenario(idsDeTest)[0];
    cavalier.pos = { ...CENTRE };
    cavalier.weapons = [EPEE];
    cavalier.talents = [];
    cavalier.fate = 0;
    cavalier.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
    cavalier.skills = [...cavalier.skills.filter((s) => s.id !== 'chevaucher'), { id: 'chevaucher', spec, advances: augmentations }] as never;
    monture = spawnEnemy({ ref: 'destrier-cheval-de-guerre-lourd' }, 'monture', CENTRE, sourceDeLaGraine, undefined, cat);
    monture.camp = cavalier.camp;
    monture.traits = [{ id: 'taille', arg: 'grande' }, { id: 'dresse-monture' }, ...(guerre ? [GUERRE] : [])];
    ennemi = spawnEnemy({ ref: 'humain' }, 'ennemi', { x: CENTRE.x + 2, y: CENTRE.y }, sourceDeLaGraine, undefined, cat);
    const combatants = [cavalier, monture, ennemi];
    const order = combatants.map((c) => c.id);
    banc.setState({
      scene: testScene() as never,
      party: [cavalier],
      battle: {
        combatants, order, baseOrder: [...order], turn: 0, round: 1, action: null, selectedSpellId: null,
        reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      } as never,
    });
    [cavalier, monture, ennemi] = banc.getState().battle!.combatants;
    if (enSelle) mountUp(cavalier, monture, [], cat);
  }
  const subit = (cible: Combatant) => applyAttackResult(banc.getState, banc.setState, ennemi, cible, EPEE, naitreLaTouche({
    attackerRoll: 21, netSL: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, woundsLost: 2, damage: 2 + bonus(effectiveChar(cible, 'endurance', cat)), location: 'corps',
    issue: TOUCHE_DE_TEST, attackerDetail: { roll: 21, target: 50, success: true, sl: 2 } as never,
  }, 'gardee'), { suite: { passe: PASSE } });

  beforeEach(() => {
    cat = catalogue();
    banc = ouvrirLeBanc({ catalogue: cat });
    seedBattleRng(8);
  });

  describe('la monture sans Dressé (Guerre) (AA 67 l.42)', () => {
    it('ne gagne ni ne dépense d’Avantage, et son cavalier garde le sien', () => {
      selle({ guerre: false });
      gagnerLElan(cavalier, 1, 'contenu', cat);
      gagnerLElan(monture, 1, 'contenu', cat);
      expect(elans()).toEqual([1, 0]);
      expect(spendableAdvantage(banc.getState().battle, monture)).toBe(0);
    });

    it('perd celui qu’elle avait quand on l’enfourche, et en gagne de nouveau sans cavalier', () => {
      selle({ guerre: false, enSelle: false });
      gagnerLElan(monture, 1, 'contenu', cat);
      expect(elanDe(monture)).toBe(1);
      mountUp(cavalier, monture, [], cat);
      expect(elanDe(monture)).toBe(0);
      dismount(banc.getState().battle!, banc.getState().scene as never, cavalier, []);
      gagnerLElan(monture, 1, 'contenu', cat);
      expect(elanDe(monture)).toBe(1);
    });

    it('le cavalier perd tout son Avantage à la Blessure, sans moitié', () => {
      selle({ guerre: false });
      poserLElan(cavalier, plafond());
      loseWounds(cavalier, 1, null, [], 'sans', cat);
      expect(elanDe(cavalier)).toBe(0);
    });
  });

  describe('la monture de guerre et un cavalier qui sait la monter (AA 67 l.44)', () => {
    it.each([['le cavalier', () => cavalier], ['la monture', () => monture]] as const)('le gain de l’un est à la réserve des deux : %s', (_n, qui) => {
      selle();
      gagnerLElan(qui(), 1, 'contenu', cat);
      expect(elans()).toEqual([1, 1]);
      perdreLElan(qui(), 1, 'contenu', cat);
      expect(elans()).toEqual([0, 0]);
    });

    it.each([['le cavalier', () => cavalier], ['la monture', () => monture]] as const)('la Blessure de l’un réduit la réserve de moitié : %s', (_n, qui) => {
      selle();
      poserLElan(cavalier, plafond());
      loseWounds(qui(), 1, null, [], 'sans', cat);
      const reste = Math.floor(plafond() / 2);
      expect(elans()).toEqual([reste, reste]);
    });

    it.each([['le cavalier', () => cavalier], ['la monture', () => monture]] as const)('l’État que gagne l’un réduit la réserve de moitié : %s', (_n, qui) => {
      selle();
      poserLElan(cavalier, plafond());
      poserLEtat(qui(), 'assourdi', 1, cat);
      const reste = Math.floor(plafond() / 2);
      expect(elans()).toEqual([reste, reste]);
    });

    it('un coup encaissé ne coûte qu’une moitié', () => {
      selle();
      poserLElan(monture, plafond());
      const avant = cavalier.wounds.current;
      subit(cavalier);
      expect(cavalier.wounds.current).toBe(avant - 2);
      const reste = Math.floor(plafond() / 2);
      expect(elans()).toEqual([reste, reste]);
    });

    it('la fin de la rencontre emporte toute la réserve', () => {
      selle();
      poserLElan(cavalier, plafond());
      perdreLElan(monture, 'tout', 'finDeRencontre', cat);
      expect(elans()).toEqual([0, 0]);
    });

    it('enfourcher combine les réserves sous le plafond ; descendre la laisse au cavalier', () => {
      selle({ enSelle: false });
      poserLElan(cavalier, 1);
      poserLElan(monture, 1);
      mountUp(cavalier, monture, [], cat);
      const total = Math.min(2, plafond());
      expect(elans()).toEqual([total, total]);
      dismount(banc.getState().battle!, banc.getState().scene as never, cavalier, []);
      expect(elans()).toEqual([total, 0]);
    });

    it('la lecture d’une copie ne touche pas la bataille', () => {
      selle();
      poserLElan(cavalier, plafond());
      loseWounds(structuredClone(cavalier), 1, null, [], 'sans', cat);
      expect(elans()).toEqual([plafond(), plafond()]);
    });
  });

  it.each([
    ['sans Augmentation en Chevaucher', { augmentations: 0 }],
    ['à l’Augmentation d’une autre monture', { spec: 'demigriffon' }],
  ] as const)('%s, chacun garde sa réserve et la perd entière (AA 67 l.44)', (_n, opts) => {
    selle(opts);
    poserLElan(cavalier, plafond());
    gagnerLElan(monture, 1, 'contenu', cat);
    expect(elans()).toEqual([plafond(), 1]);
    loseWounds(monture, 1, null, [], 'sans', cat);
    expect(elans()).toEqual([plafond(), 0]);
  });

  if (coeur === '4e') {
    it('la fin du Round ne retire qu’1 à la réserve, et rien quand l’un des deux a gagné (LDB 14 l.217)', () => {
      selle();
      poserLElan(cavalier, 5);
      resolveRoundBoundary(banc.getState, banc.setState);
      expect(elans()).toEqual([4, 4]);
      monture.gainedAdvThisRound = true;
      resolveRoundBoundary(banc.getState, banc.setState);
      expect(elans()).toEqual([4, 4]);
      expect(monture.gainedAdvThisRound).toBe(false);
    });

    it('le Surnombre ne retire qu’1 à la réserve (LDB 14 l.108)', () => {
      selle();
      const second = { ...structuredClone(ennemi), id: 'second' };
      banc.getState().battle!.combatants.push(second);
      for (const e of [ennemi, second]) engage(monture, e);
      poserLElan(cavalier, 5);
      const surnombre = TABLES.crochetsDeCombat.find((h) => h.id === 'outnumbered')!;
      surnombre.run({ get: banc.getState, set: banc.setState, battle: banc.getState().battle!, sink: () => {} } as never);
      expect(elans()).toEqual([4, 4]);
    });

    it('sous l’Avantage de groupe, la monture sans Dressé (Guerre) ne lit ni ne dépense la réserve du camp (AA 84 l.11-13)', () => {
      reglerLaPartie('combat-aa-avantage-groupe', true);
      cat = banc.getState().catalogue;
      expect(groupAdvantage(cat)).toBe(true);
      selle({ guerre: false });
      const battle = banc.getState().battle!;
      battle.advantagePools = { groupe: 0, ennemis: 0 };
      campGain(banc.getState, cavalier, 3, 'contenu');
      campGain(banc.getState, monture, 1, 'contenu');
      expect(battle.advantagePools?.groupe).toBe(3);
      expect(elans()).toEqual([3, 0]);
      expect(spendableAdvantage(battle, monture)).toBe(0);
      dismount(battle, banc.getState().scene as never, cavalier, []);
      expect(elans()).toEqual([3, 3]);
    });
  } else {
    it('la pause du combat n’emporte la réserve que si aucun des deux n’était au corps à corps (CRB 037 l.17)', () => {
      selle();
      poserLElan(cavalier, 1);
      monture.meleeThisRound = [ennemi.id];
      resolveRoundBoundary(banc.getState, banc.setState);
      expect(elans()).toEqual([1, 1]);
      cavalier.meleeThisRound = undefined;
      monture.meleeThisRound = undefined;
      resolveRoundBoundary(banc.getState, banc.setState);
      expect(elans()).toEqual([0, 0]);
    });
  }
});
