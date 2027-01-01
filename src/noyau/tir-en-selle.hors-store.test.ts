/** Les côtés où tire un cavalier, au cap de sa monture, sous les deux cœurs. AA 67 l.25 */
import { tirerEnPremier } from './tirRapide.testkit';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { testScene } from '../scenes/scene.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Dir8 } from '../geometry/dir8';
import { DIR8_DELTA, DIR8_ORDER } from '../geometry/dir8';
import { refDeRegle } from '../engine/reglesChiffrees';
import { spawnEnemy } from './monde/spawn';
import { applyAttackResult } from './combat/toucheDuCoup';
import { runPreemptShots } from './combat/tirsPreventifs';
import { attackEnv } from './combat/environnement';
import { buildAiInput } from './combat/vueIA';
import { previewAttack } from './combat/apercu';
import { refusDeLApercu, resolveAttack } from './combat/resolution';
import { mountMovement, mountUp } from './mount';
import { echelleDe } from '../geometry/grid';
import { seedBattleRng } from './battleRng';
import { jeterLeD100 } from './battleRng.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';

const COEURS: [string, () => Catalogue][] = [['4e', () => catalogueDuBanc()], ['5e', catalogueDuJeu5e]];
const arc = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 50, qualities: [], hands: 2, hand: 'main' } as unknown as Weapon;
const pistolet = (hand: Weapon['hand']): Weapon => ({ ...arc, label: 'Arbalète de poing', hands: 1, hand } as Weapon);
const CENTRE = { x: 8, y: 8 };

describe.each(COEURS)('Le tir en selle, au cœur %s (AA 67 l.25)', (_coeur, catalogue) => {
  let banc: Banc;
  let cat: Catalogue;
  let cavalier: Combatant;
  let monture: Combatant;
  const cible = (d: Dir8) => banc.getState().battle!.combatants.find((c) => c.id === `cible-${d}`)!;

  function selle(camp: 'groupe' | 'ennemis', arme: Weapon, cap: Dir8 = 'N') {
    cavalier = camp === 'groupe' ? tousLesHerosDeScenario(idsDeTest)[0] : spawnEnemy({ ref: 'humain' }, 'cavalier', CENTRE, sourceDeLaGraine, undefined, cat);
    cavalier.pos = { ...CENTRE };
    cavalier.weapons = [arme];
    cavalier.talents = [];
    monture = spawnEnemy({ ref: 'cheval' }, 'monture', CENTRE, sourceDeLaGraine, undefined, cat);
    monture.camp = cavalier.camp;
    monture.traits = [{ id: 'taille', arg: 'grande' }, { id: 'dresse-monture' }];
    const cibles = DIR8_ORDER.map((d) => {
      const c = spawnEnemy({ ref: 'humain' }, `cible-${d}`, { x: CENTRE.x + 5 * DIR8_DELTA[d].gx, y: CENTRE.y + 5 * DIR8_DELTA[d].gy }, sourceDeLaGraine, undefined, cat);
      c.camp = camp === 'groupe' ? 'ennemis' : 'groupe';
      return c;
    });
    mountUp(cavalier, monture, []);
    const combatants = [cavalier, monture, ...cibles];
    const order = combatants.map((c) => c.id);
    const scene = testScene();
    banc.setState({
      scene: { ...scene, dimensions: { w: 20, h: 20 }, layers: [{ ...scene.layers[0], tiles: Array.from({ length: 400 }, () => 'herbe') }] } as never,
      party: camp === 'groupe' ? [cavalier] : [],
      facing: { monture: cap },
      battle: {
        combatants, order, baseOrder: [...order], turn: 0, round: 1, action: null, selectedSpellId: null,
        reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      } as never,
    });
  }
  /** Le Mouvement du Tour, tout dépensé. */
  const epuiser = () => { banc.setState((s) => ({ battle: { ...s.battle!, movementUsed: mountMovement(s.battle!, cavalier, echelleDe(s.scene)), movedPreAction: true } })); };
  const ouverts = () => DIR8_ORDER.filter((d) => !previewAttack(banc.getState, cavalier, cible(d)).blocked);
  const lignes = (d: Dir8) => attackEnv(banc.getState, cavalier, cible(d), arc).env.map((m) => m.ref);
  beforeEach(() => {
    cat = catalogue();
    banc = ouvrirLeBanc({ catalogue: cat });
    seedBattleRng(8);
  });

  it.each([
    ['à deux mains : vers l’avant seulement', arc, ['N', 'NE', 'NO']],
    ['à une main, la main droite : l’avant et la droite', pistolet('main'), ['N', 'NE', 'E', 'SE', 'NO']],
    ['à une main, la main gauche : l’avant et la gauche', pistolet('secondaire'), ['N', 'NE', 'SO', 'O', 'NO']],
  ] as const)('monture qui ne bouge plus, arme %s', (_n, arme, attendus) => {
    selle('groupe', arme);
    epuiser();
    expect(ouverts()).toEqual(attendus);
    const p = previewAttack(banc.getState, cavalier, cible('S'));
    expect(p.blocked).toBe('horsDuTirEnSelle');
    expect(refusDeLApercu(p, cible('S'))).toMatchObject({ motif: 'horsDuTirEnSelle' });
    expect(resolveAttack(banc.getState, cavalier, cible('S'), arme, jeterLeD100)).toBeNull();
  });

  it('la monture de deux cases a sa cible derrière elle sur ses deux colonnes', () => {
    selle('groupe', pistolet('main'));
    epuiser();
    const blocages = [0, 1, 2].map((dx) => {
      cible('S').pos = { x: CENTRE.x + dx, y: CENTRE.y + 5 };
      return previewAttack(banc.getState, cavalier, cible('S')).blocked;
    });
    expect(blocages).toEqual(['horsDuTirEnSelle', 'horsDuTirEnSelle', null]);
  });

  it('les côtés suivent le cap de la monture', () => {
    selle('groupe', arc, 'E');
    epuiser();
    expect(ouverts()).toEqual(['NE', 'E', 'SE']);
  });

  it('Acrobaties équestres tire dans toutes les directions', () => {
    selle('groupe', arc);
    cavalier.talents = [{ talentId: 'acrobaties-equestres', times: 1 }];
    epuiser();
    expect(ouverts()).toEqual(DIR8_ORDER);
  });

  it('à pied, le tir n’a pas de côté', () => {
    selle('groupe', arc);
    cavalier.mountId = undefined;
    monture.riderId = undefined;
    epuiser();
    expect(ouverts()).toEqual(DIR8_ORDER);
  });

  it('la monture qui peut se mouvoir se tourne : le tir part en mouvement, et la laisse face à la cible', () => {
    selle('groupe', arc);
    const enMouvement = refDeRegle('tir-en-mouvement');
    expect(ouverts()).toEqual(DIR8_ORDER);
    expect(lignes('S')).toContainEqual(enMouvement);
    expect(previewAttack(banc.getState, cavalier, cible('S'), undefined, { tirImmobile: true }).blocked).toBe('horsDuTirEnSelle');
    expect(previewAttack(banc.getState, cavalier, cible('N'), undefined, { tirImmobile: true }).blocked).toBeNull();
    const { res, weapon } = resolveAttack(banc.getState, cavalier, cible('S'), arc, jeterLeD100)!;
    applyAttackResult(banc.getState, banc.setState, cavalier, cible('S'), weapon, res, { suite: { passe: PASSE } });
    expect(banc.getState().facing.monture).toBe('S');
  });

  it('un tir du côté permis ne tourne pas la monture', () => {
    selle('groupe', pistolet('main'));
    const { res, weapon } = resolveAttack(banc.getState, cavalier, cible('E'), cavalier.weapons[0], jeterLeD100)!;
    applyAttackResult(banc.getState, banc.setState, cavalier, cible('E'), weapon, res, { suite: { passe: PASSE } });
    expect(banc.getState().facing).toMatchObject({ monture: 'N', [cavalier.id]: 'E' });
  });

  it('hors de son tour, la monture ne se tourne pas', () => {
    selle('groupe', arc);
    banc.setState((s) => ({ battle: { ...s.battle!, turn: 2 } }));
    expect(ouverts()).toEqual(['N', 'NE', 'NO']);
  });

  it('l’adversaire monté n’envisage que les tirs permis, et tourne sa monture au prix du tir en mouvement', () => {
    selle('ennemis', arc);
    const refuse = (d: Dir8) => buildAiInput(cavalier, banc.getState).attaqueRefusee!(arc, cible(d));
    expect([refuse('N'), refuse('S')]).toEqual([false, false]);
    expect(lignes('N')).not.toContainEqual(refDeRegle('tir-en-mouvement'));
    expect(lignes('S')).toContainEqual(refDeRegle('tir-en-mouvement'));
    epuiser();
    expect([refuse('N'), refuse('S')]).toEqual([false, true]);
  });

  describe('le Tir rapide, hors de son tour (AA 67 l.25)', () => {
    /** Le couple attend, et seuls restent les adversaires `restent`. */
    const attendre = (camp: 'groupe' | 'ennemis', restent: Dir8[]) => {
      selle(camp, { ...pistolet('main'), uid: 'pistolet', qualities: [{ id: 'pistolet' }], loaded: true } as Weapon); // CRB 021 l.254
      cavalier.talents = [{ talentId: 'tir-rapide', times: 1 }];
      banc.setState((s) => {
        const combatants = s.battle!.combatants.filter((c) => c === cavalier || c === monture || restent.some((d) => c.id === `cible-${d}`));
        const order = [...restent.map((d) => `cible-${d}`), cavalier.id, monture.id];
        return { battle: { ...s.battle!, combatants, order, baseOrder: [...order], turn: -1 } };
      });
    };
    const paye = () => banc.getState().battle!.combatants[0].loseNextAction;

    it('l’adversaire monté ne le paie pas quand personne n’est du côté permis, et vise sinon qui l’est', () => {
      attendre('ennemis', ['S']);
      runPreemptShots(banc.getState, banc.setState);
      expect(paye()).toBeUndefined();
      attendre('ennemis', ['S', 'N']);
      cible('N').pos = { x: CENTRE.x, y: CENTRE.y - 7 };
      runPreemptShots(banc.getState, banc.setState);
      expect(paye()).toBeTruthy();
      const coups = banc.getState().battle!.log.filter((l) => l.actorId === cavalier.id && l.targetId).map((l) => l.targetId);
      expect([...new Set(coups)]).toEqual(['cible-N']);
    });

    it('le joueur se voit refuser la cible hors des côtés permis', () => {
      attendre('groupe', ['S', 'N']);
      banc.setState({ pendingRoundStart: {} as never });
      tirerEnPremier(banc.getState, cavalier.id, 'cible-S');
      expect(attaqueEnCours(banc.getState())).toBeNull();
      expect(banc.getState().refus?.raison).toMatchObject({ motif: 'horsDuTirEnSelle' });
      expect(banc.getState().preemptAiming, 'la visée reste armée').toBe(cavalier.id);
      banc.getState().declencherLeTirPreventif(cavalier.id, 'cible-N');
      expect(attaqueEnCours(banc.getState())).toMatchObject({ targetId: 'cible-N', interrupt: true });
    });
  });
});
