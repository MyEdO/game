/**
 * Tomber de sa monture sous les deux cœurs : ce qui fait tomber le cavalier d'office, ce qui l'expose à un Test de Chevaucher, la
 * hauteur de la chute et son dé, et ce que fait la monture laissée seule. AA 69 l.9-11, l.19, l.23-25, l.31
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { testScene } from '../../scenes/scene.testkit';
import { tousLesHerosDeScenario } from '../../scenes/test-scenarios/_heros';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { hauteurDeSelle } from '../../engine/movement';
import { hasCondition } from '../../engine/conditions';
import { poserLEtat } from '../../engine/poseDesEtats';
import { faitsDe } from '../../engine/faits';
import type { Combatant } from '../../engine/types';
import type { SizeCategory } from '../../engine/size';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { spawnEnemy } from '../monde/spawn';
import { corpsQuiForce, mountUp } from '../mount';
import { checkBattleOver } from './finDeCombat';
import { drainPendingLog } from '../effets/journal';
import { seedBattleRng } from '../battleRng';
import { chebyshev } from '../../engine/grid';
import { draineCascade } from '../cascade.testkit';
import { sourceDeLaGraine } from '../rollSeam';

const COEURS: [string, () => Catalogue][] = [['4e', () => catalogueDuBanc()], ['5e', catalogueDuJeu5e]];

describe.each(COEURS)('Tomber de sa monture, au cœur %s', (coeur, catalogue) => {
  let banc: Banc;
  let cat: Catalogue;
  beforeEach(() => {
    cat = catalogue();
    banc = ouvrirLeBanc({ catalogue: cat });
    seedBattleRng(8);
  });

  /** Un couple en bataille, le cavalier `camp`, sa monture craintive ou non, face à un adversaire lointain. */
  function couple({ camp = 'ennemis', nerveux = false, taille = 'grande', agilite = 200, perception = 200 }: {
    camp?: 'groupe' | 'ennemis'; nerveux?: boolean; taille?: SizeCategory; agilite?: number; perception?: number;
  } = {}) {
    const cavalier = camp === 'groupe' ? tousLesHerosDeScenario(idsDeTest)[0] : spawnEnemy({ ref: 'humain' }, 'cavalier', { x: 5, y: 5 }, sourceDeLaGraine, undefined, cat);
    cavalier.pos = { x: 5, y: 5 };
    cavalier.initiative = 50;
    cavalier.characteristics.agilite = agilite;
    const monture = spawnEnemy({ ref: 'cheval' }, 'monture', { x: 6, y: 5 }, sourceDeLaGraine, undefined, cat);
    monture.traits = [{ id: 'taille', arg: taille }, { id: 'dresse-monture' }, ...(nerveux ? [{ id: 'nerveux' }] : [])];
    monture.size = taille;
    monture.camp = cavalier.camp;
    monture.initiative = 30;
    monture.characteristics.initiative = perception;
    const adverse = spawnEnemy({ ref: 'humain' }, 'adverse', { x: 1, y: 1 }, sourceDeLaGraine, undefined, cat);
    adverse.camp = camp === 'groupe' ? 'ennemis' : 'groupe';
    adverse.initiative = 40;
    const monteSansTour = nerveux && coeur === '4e';
    const order = [cavalier.id, 'adverse', ...(monteSansTour ? [] : ['monture'])];
    banc.setState({
      scene: testScene(), party: camp === 'groupe' ? [cavalier] : [],
      battle: {
        combatants: [cavalier, monture, adverse], order, baseOrder: [...order], turn: 0, round: 1, action: null, selectedSpellId: null,
        reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      } as never,
    });
    mountUp(cavalier, monture, []);
    return { cavalier, monture };
  }
  /** Un id d'État lu d'une donnée : sa pose nomme son auteur. */
  const etat = (id: string) => id;
  const subir = (c: Combatant, etat: string) => poserLEtat(c, etat, 1, cat, { auteur: null });
  /** Les faits de la rencontre, les dés de la porte joués. */
  const journal = () => {
    const file = () => drainPendingLog(banc.getState, banc.setState).map((e) => e.entree);
    const avant = file();
    const lu = banc.getState().battle!.log.length;
    draineCascade(banc.getState);
    const log = banc.getState().battle!.log.map((e) => e.entree);
    return faitsDe([...log.slice(0, lu), ...avant, ...log.slice(lu), ...file()]);
  };
  const liens = () => journal().map((f) => f.genre).filter((g) => g === 'monture' || g === 'chute');
  const chutes = () => journal().filter((f) => f.genre === 'chute');
  const etapes = () => banc.getState().pendingCascade?.participants ?? [];

  it.each([['inconscient', 'cavalier'], ['a-terre', 'cavalier'], ['inconscient', 'monture'], ['a-terre', 'monture']] as const)(
    '%s subi par %s fait tomber d’office, à pied hors de l’empreinte de la monture (AA 69 l.19)', (etat, qui) => {
      const { cavalier, monture } = couple();
      subir(qui === 'cavalier' ? cavalier : monture, etat);
      expect([cavalier.mountId, monture.riderId]).toEqual([undefined, undefined]);
      expect(liens()).toEqual(['monture', 'chute']);
      expect(cavalier.pos).not.toEqual(monture.pos);
    });

  const HAUTEURS = coeur === '4e' ? [2, 2, 3, 4, 5] : [2, 2, 2, 3, 4];
  it('la hauteur est de 2 m, et d’un mètre de plus par cran au-delà de Moyenne, de Grande au 5e (AA 69 l.9 ; CRB 032 l.53)', () => {
    const tailles: SizeCategory[] = ['petite', 'moyenne', 'grande', 'enorme', 'monstrueuse'];
    expect(tailles.map((t) => hauteurDeSelle(t, cat))).toEqual(HAUTEURS);
  });

  it('la chute inflige ses Dégâts par la règle de la chute, à la hauteur de la monture (AA 69 l.9)', () => {
    const { cavalier } = couple({ taille: 'enorme' });
    const avant = cavalier.wounds.current;
    subir(cavalier, 'a-terre');
    expect(chutes()).toMatchObject([{ genre: 'chute', valeur: HAUTEURS[3] }]);
    const be = Math.floor(cavalier.characteristics.endurance / 10);
    expect(avant - cavalier.wounds.current).toBeGreaterThanOrEqual(Math.min(avant, 3 * HAUTEURS[3] - be));
  });

  it('un héros tombe d’abord, puis lance le dé de sa chute à la porte (4e), ou la subit sans dé (5e)', () => {
    const { cavalier } = couple({ camp: 'groupe' });
    subir(cavalier, 'a-terre');
    expect(cavalier.mountId).toBeUndefined();
    expect(etapes().filter((e) => e.kind !== 'testDeclenche')).toHaveLength(coeur === '4e' ? 1 : 0);
  });

  it.each([
    ['surpris', 'cavalier', false, 'facile'], ['sonne', 'cavalier', false, 'intermediaire'],
    ['surpris', 'monture', true, 'facile'], ['empetre', 'monture', true, 'intermediaire'],
  ] as const)('%s subi par %s : le cavalier teste Chevaucher %s (AA 69 l.23-31)', (etat, qui, nerveux, difficulte) => {
    const { cavalier, monture } = couple({ camp: 'groupe', nerveux });
    subir(qui === 'cavalier' ? cavalier : monture, etat);
    expect(cavalier.mountId).toBe('monture');
    expect(etapes()).toMatchObject([{ kind: 'testDeclenche', actorId: cavalier.id, difficulty: difficulte }]);
  });

  it.each([['facile', 200, 'monture'], ['raté', -200, undefined]] as const)('le Test %s : en selle ou à terre', (_n, agilite, apres) => {
    const { cavalier } = couple({ agilite });
    subir(cavalier, 'sonne');
    expect(cavalier.mountId).toBe(apres);
    expect(chutes()).toHaveLength(apres ? 0 : 1);
  });

  it.each(['surpris', 'empetre'])('la monture sans Nerveux qui subit %s ne menace pas son cavalier (AA 69 l.25, l.31)', (etat) => {
    const { cavalier, monture } = couple({ camp: 'groupe' });
    subir(monture, etat);
    expect(etapes()).toEqual([]);
    expect(cavalier.mountId).toBe('monture');
  });

  it('la monture Nerveuse Empêtrée ne fait rien tester au cavalier Empêtré lui aussi (AA 69 l.31)', () => {
    const { cavalier, monture } = couple({ camp: 'groupe', nerveux: true });
    subir(cavalier, 'empetre');
    subir(monture, 'empetre');
    expect(etapes()).toEqual([]);
  });

  it('un second État ne fait pas tomber deux fois', () => {
    const { cavalier, monture } = couple();
    subir(monture, 'a-terre');
    subir(cavalier, 'a-terre');
    expect(chutes()).toHaveLength(1);
  });

  it('la monture morte jette son cavalier, le cavalier mort tombe sans Dégâts (AA 69 l.19)', () => {
    const a = couple();
    a.monture.dead = true;
    checkBattleOver(banc.getState, banc.setState);
    expect(a.cavalier.mountId).toBeUndefined();
    expect(liens()).toEqual(['monture', 'chute']);
    const b = couple();
    b.cavalier.dead = true;
    checkBattleOver(banc.getState, banc.setState);
    expect(b.monture.riderId).toBeUndefined();
    expect(journal().filter((f) => f.genre === 'chute')).toEqual([]);
  });

  it('la monture sortie vivante de la rencontre pose son cavalier à pied, sans chute', () => {
    const { cavalier, monture } = couple();
    monture.outOfRencontre = true;
    checkBattleOver(banc.getState, banc.setState);
    expect(cavalier.mountId).toBeUndefined();
    expect(liens()).toEqual(['monture']);
  });

  it('la monture sans tour propre retrouve le sien à la chute de son cavalier (LDB 14 l.180)', () => {
    const { cavalier } = couple({ nerveux: true });
    subir(cavalier, 'a-terre');
    const { order, turn } = banc.getState().battle!;
    expect(order).toEqual([cavalier.id, 'adverse', 'monture']);
    expect(order[turn]).toBe(cavalier.id);
  });

  it.each([['remarque', 200, false], ['ne remarque pas', -200, true]] as const)('la monture qui %s la chute de son cavalier : reste ou s’éloigne (AA 69 l.11)', (_n, perception, partie) => {
    seedBattleRng(9);
    const { cavalier, monture } = couple({ perception });
    subir(cavalier, 'a-terre');
    journal();
    expect(!!monture.outOfRencontre).toBe(partie);
  });

  it('la monture jetée à terre ne s’éloigne pas', () => {
    const { monture } = couple({ perception: -200 });
    subir(monture, 'a-terre');
    expect(monture.outOfRencontre).toBeFalsy();
    expect(hasCondition(monture, 'a-terre', cat)).toBe(true);
  });

  it('le cavalier tombe au plus près de sa monture', () => {
    const { cavalier, monture } = couple();
    subir(cavalier, 'a-terre');
    expect(chebyshev(cavalier.pos!, monture.pos!)).toBeLessThanOrEqual(2);
  });

  it.each([['réussi', 200, 'grande'], ['raté', -200, 'moyenne']] as const)('le cavalier retenu s’accroche à sa monture, Test %s (AA 69 l.29)', (_n, agilite, taille) => {
    const { cavalier, monture } = couple({ agilite });
    poserLEtat(cavalier, etat('empetre'), 1, cat, { auteur: 'adverse' });
    expect(corpsQuiForce(banc.getState().battle, cavalier).size).toBe(taille);
    expect(cavalier.mountId).toBe(monture.id);
    subir(monture, 'a-terre');
    expect(corpsQuiForce(banc.getState().battle, cavalier).size).toBe('moyenne');
  });

  it('le cavalier Empêtré que rien ne retient ne teste rien (AA 69 l.29)', () => {
    const { cavalier } = couple({ camp: 'groupe' });
    subir(cavalier, 'empetre');
    expect(etapes()).toEqual([]);
  });

  it('le héros retenu teste Chevaucher Intermédiaire pour s’accrocher (AA 69 l.29)', () => {
    const { cavalier } = couple({ camp: 'groupe' });
    poserLEtat(cavalier, etat('empetre'), 1, cat, { auteur: 'adverse' });
    expect(etapes()).toMatchObject([{ kind: 'testDeclenche', actorId: cavalier.id, difficulty: 'intermediaire' }]);
  });
});
