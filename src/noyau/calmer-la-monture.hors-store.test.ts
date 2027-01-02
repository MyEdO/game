/** La monture Brisée : le Test du cavalier pour la calmer, et la fuite où elle l'emporte, sous les deux cœurs. AA 67 l.46-48 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { testScene } from '../scenes/scene.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';
import { setEngaged } from '../engine/engagement';
import { distanceEntre } from '../engine/grid';
import { echelleDe } from '../geometry/grid';
import { tileFromKey } from './monde/path';
import { spawnEnemy } from './monde/spawn';
import { computeMoveReach } from './combat/deplacement';
import { runEnemyAI } from './combat/tourDeLIA';
import { offresDeLActif } from './verbesDeLaBarre';
import { refusDeCharge } from './refusDuTour';
import { mountUp } from './mount';
import { solDuTour } from './targeting';
import { dansLeContour } from '../geometry/contour';
import { seedBattleRng } from './battleRng';
import { sourceDeLaGraine } from './rollSeam';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { etapeTenue } from './rompreLeContact.testkit';
import { COND } from '../engine/etatsNommes';

const COEURS: [string, () => Catalogue][] = [['4e', () => catalogueDuBanc()], ['5e', catalogueDuJeu5e]];
const EPEE = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [], hands: 1, hand: 'main' } as unknown as Weapon;
const CENTRE = { x: 10, y: 10 };

describe.each(COEURS)('La monture Brisée, au cœur %s (AA 67 l.46-48)', (coeur, catalogue) => {
  let banc: Banc;
  let cat: Catalogue;
  let cavalier: Combatant;
  let monture: Combatant;
  let adversaire: Combatant;
  const bris = () => stacks(monture, COND.brise, cat);

  function selle(camp: 'groupe' | 'ennemis', brise: number, { ecart = 6, libre = false } = {}) {
    cavalier = camp === 'groupe' ? tousLesHerosDeScenario(idsDeTest)[0] : spawnEnemy({ ref: 'humain' }, 'cavalier', CENTRE, sourceDeLaGraine, undefined, cat);
    cavalier.pos = { ...CENTRE };
    cavalier.weapons = [EPEE];
    cavalier.talents = [];
    cavalier.skills = [...cavalier.skills.filter((s) => s.id !== 'chevaucher'), { id: 'chevaucher', spec: 'cheval', advances: 30 }] as never;
    monture = spawnEnemy({ ref: 'destrier-cheval-de-guerre-lourd' }, 'monture', CENTRE, sourceDeLaGraine, undefined, cat);
    monture.camp = cavalier.camp;
    monture.traits = [{ id: 'taille', arg: 'grande' }, { id: 'dresse-monture' }, { id: 'nerveux' }];
    adversaire = camp === 'groupe' ? spawnEnemy({ ref: 'humain' }, 'adversaire', CENTRE, sourceDeLaGraine, undefined, cat) : tousLesHerosDeScenario(idsDeTest)[0];
    adversaire.pos = { x: CENTRE.x + ecart, y: CENTRE.y };
    const combatants = [cavalier, monture, adversaire];
    const order = [cavalier.id, adversaire.id];
    const scene = testScene();
    banc.setState({
      scene: { ...scene, ...(libre ? { deplacement: 'libre' } : {}), dimensions: { w: 24, h: 24 }, layers: [{ ...scene.layers[0], tiles: Array.from({ length: 576 }, () => 'herbe') }] } as never,
      party: camp === 'groupe' ? [cavalier] : [adversaire],
      battle: {
        combatants, order, baseOrder: [...order], turn: 0, round: 1, action: null, selectedSpellId: null,
        reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      } as never,
    });
    relire();
    mountUp(cavalier, monture, [], cat);
    if (brise) poserLEtat(monture, COND.brise, brise, cat);
  }
  const relire = () => { [cavalier, monture, adversaire] = banc.getState().battle!.combatants; };
  const offre = () => {
    const s = banc.getState();
    return offresDeLActif({ scene: s.scene, active: cavalier, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).find((o) => o.actionId === 'calmer-la-monture');
  };
  function jeter(d100: number): number {
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', d100, idDuTest(banc.getState()));
    const { sl } = testOuvert(banc.getState())!;
    banc.getState().jetValider('cascade');
    relire();
    return sl;
  }

  beforeEach(() => {
    cat = catalogue();
    banc = ouvrirLeBanc({ catalogue: cat });
    seedBattleRng(8);
  });

  it('s’offre au cavalier de la seule monture Brisée', () => {
    selle('groupe', 0);
    expect(offre()).toBeUndefined();
    poserLEtat(monture, COND.brise, 1, cat);
    expect(offre()?.gate.ok).toBe(true);
  });

  it('réussi : un État Brisé de moins, plus un par DR supplémentaire, pour l’Action et par le Test de Chevaucher Intermédiaire', () => {
    selle('groupe', 6);
    banc.getState().calmerLaMonture(COND.brise);
    const { sujet, difficulty } = testOuvert(banc.getState())!;
    expect(sujet.skill).toEqual({ id: 'chevaucher', spec: 'cheval' });
    expect(difficulty).toBe('intermediaire');
    expect(banc.getState().battle!.acted).toBe(true);
    const dr = jeter(11);
    expect(dr, 'prémisse : des DR en plus').toBeGreaterThan(1);
    expect(bris()).toBe(Math.max(0, 6 - (coeur === '5e' ? dr : 1 + dr)));
  });

  it('raté : la monture reste Brisée, et l’Action est dépensée', () => {
    selle('groupe', 2);
    banc.getState().calmerLaMonture(COND.brise);
    jeter(99);
    expect(bris()).toBe(2);
    expect(offre()?.gate.ok).toBe(false);
    banc.getState().calmerLaMonture(COND.brise);
    expect(testOuvert(banc.getState())).toBeNull();
  });

  it('le cavalier Brisé lui-même ne la calme pas (LDB 16 l.52)', () => {
    selle('groupe', 1);
    poserLEtat(cavalier, COND.brise, 1, cat);
    expect(offre()?.gate.ok).toBe(false);
  });

  it('la monture Brisée ne mène le couple qu’à la fuite : ni pas vers l’adversaire, ni Charge', () => {
    selle('groupe', 0);
    const { scene, battle } = banc.getState();
    const echelle = echelleDe(scene);
    const depart = distanceEntre(echelle, cavalier.pos!, adversaire.pos!);
    const approche = () => [...computeMoveReach(banc.getState).keys()].filter((k) => distanceEntre(echelle, tileFromKey(k), adversaire.pos!) < depart).length;
    expect(approche(), 'prémisse : la monture calme approche').toBeGreaterThan(0);
    expect(refusDeCharge(scene, battle!, cavalier, cat)).toBeNull();
    poserLEtat(monture, COND.brise, 1, cat);
    expect(approche()).toBe(0);
    expect(refusDeCharge(scene, battle!, cavalier, cat)?.motif).toBe('montureEmportee');
  });

  const jouerLeTourDeLIA = () => {
    seedBattleRng(8);
    runEnemyAI(banc.getState, banc.setState, cavalier.id);
    relire();
    return banc.getState().battle!.log.some((l) => JSON.stringify(l).includes('calmer-la-monture'));
  };

  it('l’adversaire monté calme la monture qu’un Test peut ramener', () => {
    selle('ennemis', 1);
    expect(jouerLeTourDeLIA()).toBe(true);
  });

  it('l’adversaire monté quitte la monture qu’aucun Test ne ramènera ce tour', () => {
    selle('ennemis', 9);
    expect(jouerLeTourDeLIA()).toBe(false);
    if (coeur === '4e') expect(cavalier.mountId).toBeUndefined();
  });

  if (coeur === '4e') it('au sol libre, la zone offerte est celle de la fuite (AA 67 l.48)', () => {
    selle('groupe', 1, { libre: true });
    const contours = [...solDuTour(banc.getState, true)!.portees({ ...CENTRE, z: 0 })].map((p) => p.contour);
    const dessines = Array.from({ length: 48 * 48 }, (_, i) => ({ x: (i % 48) / 2, y: Math.floor(i / 48) / 2 })).filter((p) => contours.some((c) => dansLeContour(p, c)));
    const ecart = (p: { x: number; y: number }) => Math.hypot(p.x - adversaire.pos!.x, p.y - adversaire.pos!.y);
    expect(dessines.length).toBeGreaterThan(0);
    expect(dessines.filter((p) => ecart(p) < ecart(CENTRE) - 1)).toEqual([]);
  });

  if (coeur === '4e') describe('le joueur finit son tour en selle d’une monture Brisée (AA 67 l.48)', () => {
    it.each([0, 1])('elle emporte le couple loin de l’adversaire, avant que le tour ne passe (cavalier Brisé : %i)', (briseDuCavalier) => {
      selle('groupe', 3);
      if (briseDuCavalier) poserLEtat(cavalier, COND.brise, briseDuCavalier, cat);
      const { scene } = banc.getState();
      const depart = distanceEntre(echelleDe(scene), cavalier.pos!, adversaire.pos!);
      banc.getState().terminerLeTour();
      banc.reprendreTout();
      relire();
      expect(distanceEntre(echelleDe(scene), cavalier.pos!, adversaire.pos!)).toBeGreaterThan(depart);
      expect(monture.pos).toEqual(cavalier.pos);
    });

    it('Engagée avec bien plus petit qu’elle, elle part sans Désengagement (LDB 85 l.374)', () => {
      selle('groupe', 3, { ecart: 2 });
      adversaire.size = 'minuscule';
      adversaire.traits = [{ id: 'taille', arg: 'minuscule' }];
      setEngaged(cavalier, adversaire);
      banc.getState().terminerLeTour();
      banc.reprendreTout();
      relire();
      expect(cavalier.engagedWith ?? []).toEqual([]);
      expect(cavalier.pos).not.toEqual(CENTRE);
    });

    it('Engagée, elle ouvre d’abord le Désengagement', () => {
      selle('groupe', 3, { ecart: 2 });
      setEngaged(cavalier, adversaire);
      banc.getState().terminerLeTour();
      expect(etapeTenue(banc.getState(), 'desengagement')).toBeDefined();
      expect(banc.getState().battle!.turn).toBe(0);
    });
  });
});
