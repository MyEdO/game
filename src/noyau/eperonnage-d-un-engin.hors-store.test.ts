/**
 * Un engin éperonne ceux que sa route traverse : un seul Test de Conduite, une Esquive par corps, ses Dégâts à sa Taille ; les siens,
 * à 0 DR ; la course d'un engin emballé ; l'IA, l'écran, la reprise et la table à plusieurs. EW 18 l.31-41 ; #7491
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { poserLEtat } from '../engine/poseDesEtats';
import { poserLElan } from '../engine/elan';
import { chebyshev } from '../engine/grid';
import type { SizeCategory } from '../engine/size';
import { zonesDeLEtat } from '../hote/ecran.testkit';
import { redigerLEntree } from '../hote/journal';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade, draineEtapes } from './cascade.testkit';
import { apaiser, avancer, corpsDuBanc, homme, lancerLEngin, MENER, type Mise, poserLesEngins } from './enginQuiEperonne.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import type { CascadeStep } from './pendings/cascade';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';

poserLesEngins();

afterEach(() => { vi.restoreAllMocks(); });

const lignes = (banc: Banc): string[] => banc.getState().battle!.log.flatMap((l) => redigerLEntree(l.entree) ?? []);
/** Les oppositions du choc au journal, dans l'ordre. */
const chocs = (banc: Banc): string[] => lignes(banc).filter((l) => l.includes('Esquiver l’engin'));
const pv = (banc: Banc, id: string): number => corpsDuBanc(banc, id).wounds.current;
/** L'engin lancé, les corps calmes : ni Peur ni Brisé. */
function poser(mise: Mise): Banc {
  const banc = lancerLEngin(mise);
  draineCascade(banc.getState);
  apaiser(banc);
  return banc;
}
/** La séquence ouverte, la Conduite posée à `conduite`, tout autre dé à `esquive`. */
const jouer = (banc: Banc, conduite: number, esquive: number): CascadeStep[] => {
  const etapes: CascadeStep[] = [];
  lesDesA(5, esquive, () => etapes.push(...draineEtapes(banc.getState, 200, (e) => (e.kind === 'eperonner' ? conduite : undefined))));
  return etapes;
};
const conduites = (etapes: CascadeStep[]): number => etapes.filter((e) => e.kind === 'eperonner').length;
/** Les Esquives qu'une fenêtre présente : qui, contre quel DR. */
const esquives = (etapes: CascadeStep[]): [string | undefined, number][] => etapes.flatMap((e): [string | undefined, number][] => (e.meta?.opposed ? [[e.actorId, e.meta.opposed.aT.sl]] : []));

describe('la route de l’engin (EW 18 l.35-39)', () => {
  it('deux corps, un seul Test de Conduite, une Esquive chacun dans l’ordre de la route', () => {
    const banc = poser({ gens: [homme('p2', 11, 11), homme('p1', 9, 10)] });
    avancer(banc, 4);
    expect(conduites(jouer(banc, 15, 95))).toBe(1);
    expect(chocs(banc).map((l) => l.match(/ vs (p\d)/)?.[1])).toEqual(['p1', 'p2']);
    expect(chocs(banc).every((l) => l.includes(' 15/55 '))).toBe(true);
    expect([pv(banc, 'p1') < 60, pv(banc, 'p2') < 60, corpsDuBanc(banc, 'char').pos]).toEqual([true, true, { x: 11, y: 10 }]);
  });
  it('l’Esquive gagnée écarte sans mal ; le corps pris sous l’engin se tient à côté', () => {
    const banc = poser({ gens: [homme('p1', 9, 10)] });
    avancer(banc, 2);
    jouer(banc, 95, 5);
    const [char, p1] = ['char', 'p1'].map((id) => corpsDuBanc(banc, id).pos!);
    expect([pv(banc, 'p1'), char]).toEqual([60, { x: 8, y: 10 }]);
    expect(p1.x >= char.x && p1.x <= char.x + 1 && p1.y >= char.y && p1.y <= char.y + 1).toBe(false);
    expect(chebyshev(p1, { x: 9, y: 10 })).toBe(1);
  });
  it.each<[SizeCategory, number]>([['moyenne', 1], ['grande', 1], ['enorme', 1]])('cible %s : +10 et le DR net, à la Taille de l’engin', (taille) => {
    const banc = poser({ gens: [homme('p1', 9, 10)] });
    corpsDuBanc(banc, 'p1').size = taille;
    avancer(banc, 3);
    jouer(banc, 21, 99);
    const [, dr1, dr2] = chocs(banc)[0].match(/21\/55 \(DR \+(\d)\).*99\/\d+ \(DR −(\d+)/)!, coup = Number(lignes(banc).find((l) => /touche p1/.test(l))!.match(/: (\d+) dégâts/)![1]);
    const base = 10 + Number(dr1) + Number(dr2);
    // LDB 85 l.353-361 : un cran, Dévastatrice, le 1 du dé sous le DR ; deux, Percutante, le 1 s'ajoute, puis Dégâts doublés.
    expect(coup).toBe({ moyenne: (base + 1) * 2, grande: base, enorme: base }[taille as 'moyenne' | 'grande' | 'enorme']);
  });
  it('ni Avantage ni Engagement pour l’engin, aucun Désengagement à payer', () => {
    const banc = poser({ gens: [homme('p1', 9, 10), homme('p2', 8, 9)] });
    for (const id of ['h0', 'char']) poserLElan(corpsDuBanc(banc, id), 2);
    avancer(banc, 3);
    jouer(banc, 15, 95);
    expect(['char', 'h0'].map((id) => [corpsDuBanc(banc, id).advantage, corpsDuBanc(banc, id).engagedWith ?? []])).toEqual([[2, []], [2, []]]);
    expect([corpsDuBanc(banc, 'p1').engagedWith ?? [], banc.getState().pendingCascade]).toEqual([[], null]);
  });
  it('repassé dans le même Tour, le même corps n’est pas éperonné deux fois', () => {
    const banc = poser({ gens: [homme('p1', 9, 10)] });
    const trace = 'avant:0,avant:0,avant:0,arriere:0,arriere:0,arriere:0';
    for (let i = 0; i < 2; i++) banc.getState().manoeuvrerSurSoi(MENER, trace);
    jouer(banc, 95, 5);
    expect(chocs(banc)).toHaveLength(1);
  });
  it('un mur l’arrête encore, un autre véhicule aussi', () => {
    const mur = poser({ plus: { walls: [{ x: 9, y: 11, side: 'O' }] }, gens: [homme('p1', 10, 10)] });
    avancer(mur, 4);
    expect([corpsDuBanc(mur, 'char').pos, chocs(mur)]).toEqual([{ x: 7, y: 10 }, []]);
    const coque = poser({ gens: [homme('p1', 9, 12), { id: 'autre', kind: 'personnage', vehicule: { id: 'charrette' }, pos: { x: 10, y: 10 }, facing: 'E' }] });
    avancer(coque, 4);
    expect([corpsDuBanc(coque, 'char').pos!.x < 10, corpsDuBanc(coque, 'autre').wounds.current]).toEqual([true, corpsDuBanc(coque, 'autre').wounds.max]);
  });
});

describe('les siens sur la route (EW 18 l.41)', () => {
  it('l’allié esquive un 0 DR, le conducteur ne jette rien ; à égalité, il l’emporte', () => {
    const touche = (de: number): [number, [string | undefined, number][], boolean] => {
      const banc = poser({ gens: [homme('ami', 9, 10)], allies: ['ami'] });
      avancer(banc, 3);
      const etapes = jouer(banc, 1, de);
      return [conduites(etapes), esquives(etapes), pv(banc, 'ami') < 60];
    };
    expect(touche(95)).toEqual([0, [['ami', 0]], true]);
    expect(touche(40), 'esquive 40 contre 40 : 0 DR partout').toEqual([0, [['ami', 0]], false]);
  });
  it('un allié et un ennemi : la Conduite ne sert que contre l’ennemi', () => {
    const banc = poser({ gens: [homme('ami', 9, 10), homme('p1', 11, 10)], allies: ['ami'] });
    avancer(banc, 5);
    const etapes = jouer(banc, 15, 95);
    expect([conduites(etapes), esquives(etapes), chocs(banc).map((l) => l.includes(' 15/55 '))]).toEqual([1, [['ami', 0]], [true]]);
  });
});

describe('l’engin emballé éperonne aussi (EW 17 l.20)', () => {
  const emballer = (heros: Mise['heros']): Banc => {
    const banc = poser({ heros, gens: [homme('p1', 9, 10)], reserve: 3 });
    poserLEtat(corpsDuBanc(banc, 'char'), 'emballement', 1, banc.getState().catalogue);
    franchirLeRound(banc, ['h0']);
    const des = (e: CascadeStep) => (e.kind === 'eperonner' ? 15 : e.de && !e.de.result ? 3 : undefined);
    lesDesA(3, 95, () => { draineCascade(banc.getState, 200, des); lancerLeRoundDu(banc); draineCascade(banc.getState, 200, des); });
    return banc;
  };
  it('avec un conducteur, à sa Conduite', () => {
    const banc = emballer(['locomotion']);
    expect([chocs(banc).length, chocs(banc)[0]?.includes(' 15/55 '), corpsDuBanc(banc, 'char').pos!.x > 5, pv(banc, 'p1') < 60]).toEqual([1, true, true, true]);
  });
  it('sans conducteur, à 0 DR d’office', () => {
    const banc = emballer(['chaudiere']);
    expect([chocs(banc).length, chocs(banc)[0]?.includes('Sans Test, 0 DR'), pv(banc, 'p1') < 60]).toEqual([1, true, true]);
    expect(lignes(banc).find((l) => /touche p1/.test(l))).toContain('(Corps)');
  });
});

it('un second engin éperonne à ses propres chiffres, sans code', () => {
  const banc = poser({ type: 'tortue-de-test', heros: ['locomotion', 'tir'], gens: [homme('p1', 9, 10)] });
  avancer(banc, 2);
  jouer(banc, 21, 99);
  expect(chocs(banc)).toEqual([expect.stringContaining('Chevaucher')]);
  const [, dr1, dr2] = chocs(banc)[0].match(/21\/\d+ \(DR \+(\d)\).*99\/\d+ \(DR −(\d+)/)!;
  expect(lignes(banc).find((l) => /touche p1/.test(l))).toContain(`: ${4 + Number(dr1) + Number(dr2)} dégâts`);
});

it('la machine passe sur ses adversaires, jamais sur les siens', () => {
  const tour = (allie: boolean): [boolean, boolean] => {
    const banc = poser({ camp: 'ennemis', heros: [undefined], gens: [homme('pilote', 5, 10, 'locomotion'), homme('p1', 9, 10)], allies: allie ? [] : ['p1'], reserve: 4 });
    corpsDuBanc(banc, 'h0').pos = { x: 30, y: 10 };
    lesDesA(5, 35, () => { jouerLeTourDeLIA(banc, 'h0', 'pilote'); draineCascade(banc.getState); });
    return [corpsDuBanc(banc, 'char').pos!.x > 7, pv(banc, 'p1') < 60];
  };
  expect(tour(false)).toEqual([true, true]);
  expect(tour(true)[1]).toBe(false);
});

it('l’écran du tracé nomme ceux que l’engin éperonne', () => {
  const banc = poser({ gens: [homme('p1', 9, 10), homme('ami', 11, 10)], allies: ['ami'] });
  banc.getState().manoeuvrerSurSoi(MENER, 'avant:0,avant:0,avant:0,avant:0');
  expect(JSON.stringify(zonesDeLEtat(banc.getState()))).toContain('éperonne p1 et ami');
});

describe('reprise et table à plusieurs', () => {
  it('relue entre deux Esquives, la marche finit à l’identique', () => {
    const banc = poser({ camp: 'ennemis', heros: [undefined, undefined], gens: [homme('pilote', 5, 10, 'locomotion')] });
    corpsDuBanc(banc, 'h0').pos = { x: 9, y: 10 };
    corpsDuBanc(banc, 'h1').pos = { x: 11, y: 10 };
    const pvAvant = pv(banc, 'h0');
    lesDesA(5, 15, () => jouerLeTourDeLIA(banc, 'h0', 'pilote'));
    const pas = (b: Banc) => avanceEtapeCascade(b.getState, () => 90);
    const enCours = () => banc.getState().pendingCascade?.participants[banc.getState().pendingCascade!.cursor]?.actorId;
    for (let i = 0; i < 9 && enCours() !== 'h1'; i++) pas(banc);
    expect([enCours(), pv(banc, 'h0') < pvAvant]).toEqual(['h1', true]);
    const relu = ouvrirLeBanc({ catalogue: banc.getState().catalogue });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    const fin = (b: Banc) => { lesDesA(5, 35, () => { for (let i = 0; i < 20 && b.getState().pendingCascade; i++) pas(b); }); return [pv(b, 'h0'), pv(b, 'h1'), corpsDuBanc(b, 'h1').pos]; };
    const attendu = fin(banc);
    expect(fin(relu)).toEqual(attendu);
    expect(attendu[1]).toBeLessThan(corpsDuBanc(banc, 'h1').wounds.max);
  });
  it('le siège du conducteur lance l’engin, et lui seul ; l’Esquive va au siège de qui est sur la route', () => {
    const banc = poser({ heros: ['locomotion', undefined], allies: [] });
    corpsDuBanc(banc, 'h1').pos = { x: 9, y: 10 };
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, seats: [0, 1, 2].map((id) => ({ id, label: `S${id}`, connected: true })), heroSeat: { h0: 1, h1: 2 }, ownership: { h0: 1, h1: 2 } } }));
    const marche = (siege: number) => [0, 1].map(() => appliquerLIntentionDUnSiege(banc.getState, siege, 'manoeuvrerSurSoi', [MENER, 'avant:0,avant:0,avant:0']));
    expect(marche(2)).toEqual(['refusee', 'refusee']);
    expect(marche(1)).toEqual(['appliquee', 'appliquee']);
    const p = banc.getState().pendingCascade!;
    expect(p.participants[p.cursor].actorId).toBe('h1');
    expect(appliquerLIntentionDUnSiege(banc.getState, 1, 'jetLancer', ['cascade', p.participants[p.cursor].id])).toBe('refusee');
    expect(appliquerLIntentionDUnSiege(banc.getState, 2, 'jetLancer', ['cascade', p.participants[p.cursor].id])).toBe('appliquee');
  });
});
