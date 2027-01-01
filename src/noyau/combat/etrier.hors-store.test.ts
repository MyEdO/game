/**
 * Sauter sur une monture en marche, et tomber de selle le pied pris : joués par les gestes du noyau, au plateau, en route et
 * en coop. EDOC 043 l.41-47, EDOC 047 l.17-21 ; AA 69 l.9-31 ; #4884
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { poserLEtat, retirerLEtat } from '../../engine/poseDesEtats';
import { stacks } from '../../engine/pionsDEtat';
import { blessuresDeBase, combattantDeTest, type SurchargeDeCombattant } from '../../engine/combattantDeTest.testkit';
import { chebyshev } from '../../engine/grid';
import type { Combatant, Weapon } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { offresDeLActif } from '../verbesDeLaBarre';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { deAuDR, draineEtapes, type PoseDe } from '../cascade.testkit';
import { checkBattleOver } from './finDeCombat';
import { donnerUnTourNeuf, poser } from '../combatDeTest.testkit';
import { appliquerLIntentionDUnSiege } from '../intentionsDeSiege';
import { placeCombatant } from '../monde/spawn';
import { mountUp } from '../mount';
import { franchirLeRound, lancerLeRoundDu } from '../ouvertureDuTour.testkit';
import type { CascadeStep } from '../pendings/cascade';
import { chargerSurLeBanc, sauverLeBanc } from '../persistance/save.testkit';
import { apresLaMarche, finirLaMarche } from './etrier';
import { emptyScene } from '../monde/sceneNeuve';

const PIED = 'pied-dans-l-etrier';
let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
const lu = (id: string): Combatant => garanti(g().battle?.combatants.find((c) => c.id === id), id, 'combattant');
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ ...SANS_DEROUTE, 'monture-sans-cavalier-s-eloigne': false }), desFixes: true }); });
afterEach(() => { banc.abandonner(); });

/** `h` et le cavalier `r`, une monture `m` que `r` monte s'il est `monte`, dans un pré ; le tour à `h`, l'adversaire au loin. */
function pre({ h = {}, m = {}, r = {}, monte = false }: { h?: SurchargeDeCombattant; m?: SurchargeDeCombattant; r?: SurchargeDeCombattant; monte?: boolean } = {}): void {
  poser(banc, [
    combattantDeTest({ id: 'h', label: 'Hilda', camp: 'groupe', pos: { x: 4, y: 5 }, ...h }),
    combattantDeTest({ id: 'm', label: 'Bai', camp: 'groupe', pos: { x: 5, y: 5 }, size: 'grande', movement: 8, mountable: true, traits: [{ id: 'dresse-monture' }], ...m }),
    ...(monte ? [combattantDeTest({ id: 'r', label: 'Rolf', camp: 'groupe', pos: { x: 5, y: 5 }, ...r })] : []),
    combattantDeTest({ id: 'x', label: 'X', camp: 'ennemis', pos: { x: 11, y: 11 } }),
  ], 'h');
  const scene = emptyScene('scene-test', 16, 16);
  banc.setState({ scene, party: g().battle!.combatants.filter((c) => c.id !== 'm' && c.id !== 'x') });
  for (const c of g().battle!.combatants) placeCombatant(c, scene, c.pos!, cat());
  if (monte) mountUp(lu('r'), lu('m'), []);
}
/** La monture vient d'avancer de `cases` cases, d'où elle est venue. */
function lancer(cases: number, id = 'm'): void {
  const { x, y } = lu(id).pos!;
  apresLaMarche(g, lu(id), Array.from({ length: cases + 1 }, (_, i) => ({ x, y: y - cases + i })));
}
/** Joue ce qui est ouvert, chaque Test au DR que `dr` rend à son étape ; rend les Tests joués. */
function jouer(dr: (e: CascadeStep) => number = () => 1): CascadeStep[] {
  const pose: PoseDe = (e, rangee) => (e.de || e.table ? 5 : Math.min(100, Math.max(1, deAuDR(rangee ?? e, dr(e)))));
  return draineEtapes(g, 60, pose).filter((e) => e.kind === 'testDeclenche');
}
const teste = (e: CascadeStep) => [e.actorId, e.teste, e.difficulty];
const ATHLETISME = { skill: { id: 'athletisme' } }, CHEVAUCHER = { skill: expect.objectContaining({ id: 'chevaucher' }) }, ESQUIVE = { skill: { id: 'esquive' } };
const chutes = () => [...g().battle!.log.map((e) => e.entree)].flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'chute' ? [[e.fait.cible, e.fait.valeur]] : []));
const etats = (id: string) => lu(id).conditions.map((c) => c.id).sort();

describe('sauter sur une monture en marche (EDOC 047 l.17-21)', () => {
  it('à l’arrêt, la monture libre s’enfourche sans Test', () => {
    pre();
    g().monterEnSelle('m');
    expect([lu('h').mountId, g().pendingCascade]).toEqual(['m', null]);
  });

  it.each([[0, 'difficile'], [2, 'intermediaire'], [9, 'difficile']] as const)('lui à %i m de Mouvement, elle au pas : Athlétisme %s, puis en selle', (allure, difficulte) => {
    pre({ h: allure ? { conduite: { allure } } : {} });
    lancer(3);
    g().monterEnSelle('m');
    const vus = jouer();
    expect(vus.map(teste)).toEqual([['h', ATHLETISME, difficulte]]);
    expect([lu('h').mountId, g().battle!.movementUsed > 0, chutes()]).toEqual(['m', true, []]);
  });

  it('le saut manqué fait tomber de 2 m, à pied', () => {
    pre();
    lancer(3);
    g().monterEnSelle('m');
    jouer(() => -1);
    expect([lu('h').mountId, chutes()]).toEqual([undefined, [['h', 2]]]);
  });

  it.each([[1, 'm', []], [-1, undefined, [['h', 2]]]] as const)('une monture Nerveuse demande encore Chevaucher : à %i DR', (dr, monture, tombes) => {
    pre({ m: { traits: [{ id: 'dresse-monture' }, { id: 'nerveux' }] } });
    lancer(3);
    g().monterEnSelle('m');
    const vus = jouer((e) => (e.difficulty === 'difficile' ? 1 : dr));
    expect(vus.map(teste)).toEqual([['h', ATHLETISME, 'difficile'], ['h', CHEVAUCHER, 'intermediaire']]);
    expect([lu('h').mountId, chutes()]).toEqual([monture, tombes]);
  });

  it.each([
    ['gagné', 90, 1, 'h', [['r', 2]]], ['perdu', 5, 90, 'r', [['h', 2]]], ['à égalité, le cavalier reste', 30, 30, 'r', [['h', 2]]],
  ] as const)('déjà montée, Chevaucher opposé %s : le perdant tombe de 2 m', (_n, du, contre, cavalier, tombes) => {
    pre({ monte: true, h: { characteristics: { agilite: du } }, r: { characteristics: { agilite: contre } } });
    lancer(3);
    g().monterEnSelle('m');
    const vus: CascadeStep[] = [];
    draineEtapes(g, 60, (e) => { if (e.kind === 'testDeclenche' && !vus.some((v) => v.id === e.id)) vus.push(e); return e.de || e.table ? 5 : e.difficulty === 'difficile' ? 1 : 30; });
    expect(vus.map((e) => e.teste).slice(0, 2)).toEqual([ATHLETISME, CHEVAUCHER]);
    expect([lu('m').riderId, chutes()]).toEqual([cavalier, tombes]);
  });

  it('l’offre dit le Test et l’allure ; elle reste ouverte sur la monture d’un adversaire', () => {
    pre({ monte: true });
    lancer(3);
    const [offre, ...autres] = offresDeLActif({ scene: g().scene, active: lu('h'), battle: g().battle!, netMode: g().net.mode, gameTime: g().gameTime, state: g(), catalogue: cat() }).filter((o) => o.actionId === 'mise-en-selle');
    expect([offre.cost, autres]).toEqual([expect.stringMatching(/en marche : Athlétisme Difficile \(−20\).*Chevaucher/), []]);
  });
});

/** `h` monte `m`, subit Sonné, joue Chevaucher à `dr` DR, puis son Esquive à `esquive`. */
function tomber({ dr = -6, esquive = -1, avant = 0, h = {} }: { dr?: number; esquive?: number; avant?: number; h?: SurchargeDeCombattant } = {}): CascadeStep[] {
  pre({ h: { pos: { x: 5, y: 5 }, wounds: blessuresDeBase(60), skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 60 }], ...h } });
  mountUp(lu('h'), lu('m'), []);
  if (avant) lancer(avant);
  poserLEtat(lu('h'), 'sonne', 1, cat());
  const vus = jouer((e) => (e.teste && 'skill' in e.teste && e.teste.skill?.id === 'esquive' ? esquive : dr));
  retirerLEtat(lu('h'), 'sonne', 'tous', cat());
  return vus;
}

describe('le pied dans l’étrier (EDOC 043 l.41-47)', () => {
  it.each([[-6, true], [-2, false]])('tombé à %i DR, l’Esquive se demande ? %s', (dr, demandee) => {
    const vus = tomber({ dr });
    expect(vus.map((e) => e.teste)).toEqual([CHEVAUCHER, ...(demandee ? [ESQUIVE] : [])]);
    expect([lu('h').mountId, etats('h').includes(PIED)]).toEqual([undefined, demandee]);
  });

  it('l’Esquive réussie sort le pied', () => {
    tomber({ esquive: 1 });
    expect(etats('h')).not.toContain(PIED);
  });

  it('traîné trois Rounds, au pas puis au galop : sa case suit, un Dégât puis le Mouvement de la bête', () => {
    tomber();
    const pertes: number[] = [];
    for (const cases of [2, 2, 8]) {
      const avant = lu('h').wounds.current, { x, y } = lu('m').pos!;
      g().battle!.round += 1;
      placeCombatant(lu('m'), g().scene, { x, y: (y + cases) % 14 }, cat());
      lancer(cases);
      finirLaMarche(g, banc.setState, lu('m'));
      jouer();
      pertes.push(avant - lu('h').wounds.current);
      expect(chebyshev(lu('h').pos!, lu('m').pos!), 'au contact').toBeLessThanOrEqual(2);
      expect(etats('h')).toEqual(expect.arrayContaining(['a-terre', PIED, 'traine-au-sol']));
    }
    expect(pertes).toEqual([1, 1, 8 - 3]);
  });

  const sortir = (autrement = false) => { donnerUnTourNeuf(banc, 'h'); g().seRemettre('h', PIED, null, autrement); };
  const COUTEAU: Weapon = { label: 'Couteau', uid: 'couteau', trappingId: 'couteau', hand: 'main', type: 'melee', damage: { plusBF: true, flat: 1 }, qualities: [], bladed: true };

  it('le Test étendu se refuse tant que la monture bouge, puis réunit ses 3 DR en deux fois', () => {
    tomber({ avant: 2 });
    sortir();
    expect([g().refus?.raison.motif, g().battle!.acted]).toEqual(['sourceEnMouvement', false]);
    g().battle!.round += 1;
    finirLaMarche(g, banc.setState, lu('m'));
    sortir();
    expect(jouer(() => 1)).toHaveLength(0);
    expect(lu('h').conditions.find((c) => c.id === PIED)?.drCumule).toBe(1);
    sortir();
    jouer(() => 2);
    expect(etats('h')).not.toContain(PIED);
  });

  it('la sangle : refusée sans lame, tranchée au couteau même en marche', () => {
    tomber({ avant: 2 });
    sortir(true);
    expect(g().refus?.raison.motif).toBe('sansLameAPortee');
    tomber({ avant: 2, h: { weapons: [COUTEAU] } });
    sortir(true);
    jouer(() => 0);
    expect(etats('h')).not.toContain(PIED);
  });

  it('se libérer d’Empêtré ne dégage pas le pied', () => {
    tomber();
    poserLEtat(lu('h'), 'empetre', 1, cat());
    donnerUnTourNeuf(banc, 'h');
    g().seRemettre('h', 'empetre');
    jouer(() => 5);
    expect([stacks(lu('h'), 'empetre'), etats('h').includes(PIED)]).toEqual([0, true]);
  });

  it.each(['h', 'm'])('%s meurt : le mort ne traîne ni n’est traîné', (mort) => {
    tomber({ avant: 2 });
    finirLaMarche(g, banc.setState, lu('m'));
    jouer();
    expect(etats('h')).toContain('traine-au-sol');
    lu(mort).dead = true;
    checkBattleOver(g, banc.setState);
    expect(etats('h').includes(PIED)).toBe(mort === 'm');
    expect(etats('h')).not.toContain('traine-au-sol');
  });

  it('la partie relue au milieu de l’Esquive reprend, et le pied pris se relit', () => {
    pre({ h: { pos: { x: 5, y: 5 } } });
    mountUp(lu('h'), lu('m'), []);
    poserLEtat(lu('h'), 'sonne', 1, cat());
    draineEtapes(g, 1, (e) => (e.de ? 5 : 100));
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    jouer(() => -6);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect(etats('h')).toContain(PIED);
  });

  it('en coop, l’invité dégage le pied de son héros chez l’hôte', () => {
    tomber();
    donnerUnTourNeuf(banc, 'h');
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, roomCode: 'ABCDEF', seatNames: { 0: 'Hôte', 1: 'Invité' }, ownership: { h: 1 }, slots: [1, 1, 0, 0] } }));
    expect(appliquerLIntentionDUnSiege(g, 1, 'seRemettre', ['h', PIED, null, false])).toBe('appliquee');
    jouer(() => 3);
    expect(etats('h')).not.toContain(PIED);
  });

  it('au Round, la bête qui n’a pas bougé laisse son cavalier immobile, sans Dégât', () => {
    tomber({ avant: 2 });
    franchirLeRound(banc, ['h']);
    jouer();
    lancerLeRoundDu(banc);
    const avant = lu('h').wounds.current;
    g().battle!.round += 1;
    finirLaMarche(g, banc.setState, lu('m'));
    expect([lu('h').wounds.current, etats('h').includes('traine-au-sol')]).toEqual([avant, false]);
  });
});
