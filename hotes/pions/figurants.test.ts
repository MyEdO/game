// @vitest-environment jsdom
// MyEdO/game#7981
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { figurineDe } from '../../src/hote/galerieDesPions';
import * as acteur from '../kit/animation/acteur';
import { griffeDeLaBete } from '../kit/animation/betes';
import { toileEnregistree } from '../kit/toileEnregistree.testkit';
import {
  AVANT_LE_CHOC_MS,
  auChoc,
  CHOC_DE_LA_CHARGE_MS,
  gueuleDe,
  griffeAuChoc,
  leLongDeLArme,
  mainLibre,
  avantLeTir,
  confier,
  corpsAJouer,
  courir,
  emoiDe,
  eprouver,
  estJoue,
  frapper,
  immobiliser,
  ouIlPare,
  recevoir,
  regardDe,
  sElance,
  seRetourne,
  rompre,
  rugir,
  seCamper,
  soigner,
  tenir,
  tirer,
  repondre,
} from './figurants';
import { mimer } from './gestesDesActions';
import { CRENEAU_MS } from './tempsDesEffets';
import { poserLEtat } from './gestesDesPions';
import { laisserLaPlace, placesDe } from './mesuresDesPions';

const apparence = (id: string, creature: string) => figurineDe(id, { creature: { id: creature } } as Parameters<typeof figurineDe>[1]);
const ORC = apparence('orc-essai', 'orc'), GOULE = apparence('goule-essai', 'goule-de-crypte'), LOUP = apparence('loup-essai', 'loup');

describe('les pions d’un combat joués par le studio (#7981)', () => {
  /** L'horloge que chaque animation de la page rend, et ses images à venir. */
  let horloges: { currentTime: number | null; playState: string; duree: number }[], images: (() => void)[], appels: string[];
  beforeEach(() => {
    horloges = []; images = [];
    const toile = toileEnregistree();
    appels = toile.appels;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(toile.ctx as never);
    HTMLElement.prototype.animate = function animate(_: unknown, o: { duration: number }) {
      const h = { currentTime: 0 as number | null, playState: 'running', playbackRate: 1, duree: o.duration, cancel() {}, finish() { h.playState = 'finished'; }, effect: { getTiming: () => ({ duration: h.duree }), updateTiming(t: { duration: number }) { h.duree = t.duration; } } };
      horloges.push(h);
      return h as unknown as Animation;
    } as never;
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => images.push(f));
    vi.stubGlobal('Path2D', class { constructor() { return new Proxy(this, { get: () => () => {} }); } });
  });
  afterEach(() => { vi.restoreAllMocks(); vi.unstubAllGlobals(); delete (HTMLElement.prototype as Partial<HTMLElement>).animate; document.body.replaceChildren(); });

  const poser = (a: Parameters<typeof corpsAJouer>[0], sens: -1 | 1) => {
    const el = document.createElement('div');
    el.className = 'pion';
    el.innerHTML = '<svg class="figurine"></svg>';
    document.body.append(el);
    confier(el, a, sens);
    tenir(el, false, false, 1);
    return el;
  };
  /** Met l'horloge du pion à `ms` et joue son image ; rend de combien sa figure s'écarte du milieu de sa case. */
  const a = (_: HTMLElement, ms: number): [number, number] => {
    const h = horloges[horloges.length - 1], n = appels.length;
    h.currentTime = ms;
    if (ms >= h.duree) h.playState = 'finished';
    images.splice(0).forEach((f) => f());
    const [x, y] = appels.slice(n).find((q) => q.startsWith('translate'))!.match(/-?[\d.]+(?:e-?\d+)?/g)!.map(Number);
    return [x - 50, y - 130];
  };
  /** La demi-case, aux unités de la figurine : ses pieds y restent. */
  const DEMI_CASE = 23;
  const appui = (el: HTMLElement, ms: number) => {
    const [x, y] = a(el, ms);
    expect(el.querySelector('canvas')!.style.translate).toBe('');
    expect(y).toBeCloseTo(0);
    return x;
  };

  it('prend les figurines de trois quarts et les bêtes articulées, laisse les cavaliers en selle', () => {
    expect(corpsAJouer(ORC)?.deCote).toBeTruthy();
    expect(corpsAJouer(LOUP)?.bras).toBeNull();
    const monte = { ...ORC, monture: { corps: { id: 'cheval' }, echelle: 1 } as never };
    expect(corpsAJouer(monte)).toBeNull();
    const [joue, laisse] = [poser(ORC, -1), poser(monte, -1)];
    expect([estJoue(joue), joue.classList.contains('en-jeu'), !!joue.querySelector('canvas')]).toEqual([true, true, true]);
    expect([estJoue(laisse), laisse.classList.contains('en-jeu'), !!laisse.querySelector('canvas')]).toEqual([false, false, false]);
    confier(joue, null, -1);
    expect([estJoue(joue), joue.classList.contains('en-jeu'), !!joue.querySelector('canvas')]).toEqual([false, false, false]);
  });

  it.each([40, 50])('la charge du rat alterne ses appuis et bascule le tronc à chaque foulée, échantillonnée toutes les %i ms', (dt) => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const rat = apparence('rat', 'rat-geant'), el = poser(rat, 1), pieces = corpsAJouer(rat)!.pieces;
    courir(el, [[360, 4, 128], [320, 4, 128], [300, 4, 128]], 0, 1, true);
    const angles = (nom: string) => pieces.findIndex((q) => q.nom === nom);
    const appuis: number[] = [], tronc: number[] = [];
    for (let ms = 270; ms < 680; ms += dt) {
      const debut = appels.length;
      a(el, ms);
      const rotations = appels.slice(debut).filter((q) => q.startsWith('transform(')).map((q) => Number(q.split(',')[1]));
      appuis.push(rotations[angles('patte-avant')]);
      tronc.push(rotations[angles('corps')]);
    }
    expect(Math.max(...tronc) - Math.min(...tronc)).toBeGreaterThan(0.1);
    expect(Math.max(...appuis)).toBeGreaterThan(0.45);
    expect(Math.min(...appuis)).toBeLessThan(-0.45);
    expect(appuis.slice(1).filter((x, i) => x * appuis[i] < 0).length).toBeLessThanOrEqual(3);
  });

  it('au contact, le trait rejette les épaules et le coup de mêlée fait plier le torse', () => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const peinture = vi.spyOn(acteur, 'peindreActeur');
    const penche = (tir: boolean) => {
      const el = poser(apparence('humain', 'humain'), 1);
      recevoir(el, 'touche', 30, 300, 1, false, tir);
      const buste = (t: number) => {
        a(el, t);
        return peinture.mock.calls[peinture.mock.calls.length - 1][3].penche!;
      };
      const debut = buste(300);
      auChoc(el);
      return [debut, buste(535), buste(1540)];
    };
    const [avant, recul, fin] = penche(true), [garde, pli, reprise] = penche(false);
    expect(avant).toBeCloseTo(garde);
    expect(recul).toBeLessThan(0);
    expect(pli).toBeGreaterThan(0);
    expect(fin).toBeCloseTo(reprise);
  });

  it.each([-1, 1] as const)('ne garde l’élan que dans le sens de sa dernière foulée (%i)', (sens) => {
    const el = poser(ORC, sens);
    courir(el, [[300, 2, 32 * sens], [300, 2, -32 * sens]], 380, 1, true);
    horloges[horloges.length - 1].currentTime = 980;
    expect(sElance(el, -46 * sens)).toBe(true);
    expect(sElance(el, 0.5 * sens)).toBe(true);
    expect(sElance(el, sens)).toBe(false);
    expect(sElance(el, 46 * sens)).toBe(false);
  });

  it('amorce la charge depuis le geste en cours même quand la garde revient juste avant le départ', () => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const el = poser(apparence('humain', 'humain'), 1);
    recevoir(el, 'touche', 30, 300, 1, false);
    const h = horloges[horloges.length - 1];
    h.currentTime = 1170;
    let pointe = leLongDeLArme(el)[4];
    courir(el, [[520, 4, 125]], 380, 1, true);
    for (let ms = 1170; ms <= 1590; ms += 10) {
      h.currentTime = ms;
      const [x, y] = leLongDeLArme(el)[4];
      expect(Math.hypot(x - pointe[0], y - pointe[1])).toBeLessThan(16);
      pointe = [x, y];
    }
  });

  it('le chamane orc sauvage garde son bâton au-dessus du sol durant la charge', () => {
    const chamane = figurineDe('chamane', { creature: { id: 'chamane-orc-sauvage' }, inventaire: { 'baton-de-combat': true } } as Parameters<typeof figurineDe>[1]);
    const el = poser(chamane, 1);
    courir(el, [[420, 3, 70], [380, 3, -70]], 380, 1, true);
    for (const ms of [100, 140, 200, 460, 500, 700]) {
      a(el, ms);
      const arme = leLongDeLArme(el);
      expect(arme[arme.length - 1][1]).toBeLessThan(0);
    }
  });

  it('le chien balaie le corps de sa cible du choc au début du recul', () => {
    const chien = poser(apparence('chien', 'chien-de-chasse'), -1), cible = poser(ORC, 1);
    const peinture = vi.spyOn(acteur, 'peindreActeur'), choc = CHOC_DE_LA_CHARGE_MS, coeur = 44, dx = -92;
    frapper(chien, cible, [dx, 0], coeur, choc, 0, 1);
    const pointe = (t: number) => {
      a(chien, choc + t);
      const [, corps, , allure] = peinture.mock.calls[peinture.mock.calls.length - 1];
      const [x, y] = griffeDeLaBete(corps, allure)!;
      const [u, v] = chien.querySelector('canvas')!.style.translate.split(' ').map(parseFloat);
      return [x + u, y + v];
    };
    const contact = griffeAuChoc(chien)!;
    expect(Math.abs(contact[0] - dx)).toBeLessThan(0.23 * coeur);
    const [x0, y0] = pointe(0);
    expect(x0).toBeCloseTo(contact[0]);
    expect(y0).toBeCloseTo(contact[1]);
    auChoc(chien);
    let bas = contact[1];
    for (const t of [20, 40, 60, 70]) {
      const [x, y] = pointe(t);
      expect(Math.abs(x - contact[0])).toBeLessThan(0.09 * coeur);
      expect(y).toBeGreaterThan(bas);
      bas = y;
    }
    expect(bas - contact[1]).toBeGreaterThan(0.12 * coeur);
    appui(chien, choc + 600);
  });

  it('la griffure du loup reste sur le rat en contrebas, seule la morsure suit le museau', () => {
    const loup = poser(apparence('loup', 'loup-funeste'), -1), rat = poser(apparence('rat', 'rat-geant'), 1);
    expect(estJoue(loup)).toBe(true);
    expect(frapper(loup, rat, [0, 76], 18, AVANT_LE_CHOC_MS, 0, 1)).toBeNull();
    a(loup, AVANT_LE_CHOC_MS);
    const toile = loup.querySelector('canvas')!;
    expect(loup.classList.contains('en-bond')).toBe(true);
    const [, dy] = toile.style.translate.split(' ').map(parseFloat);
    expect(dy).toBeGreaterThan(45);
    expect(gueuleDe(loup)![1]).toBeGreaterThan(20);
    auChoc(loup);
    a(loup, AVANT_LE_CHOC_MS + 600);
    expect(toile.style.translate).toBe('');
    expect(loup.classList.contains('en-bond')).toBe(false);
  });

  it.each(['chien-de-chasse', 'rat-geant', 'rat-ogre', 'loup-funeste', 'squig', 'chimere'])('%s pose ses crocs au contact, en charge comme à l’arrêt, puis encaisse et tombe', (id) => {
    const el = poser(apparence(id, id), 1), vers = poser(ORC, -1);
    expect(estJoue(el)).toBe(true);
    expect(mainLibre(el)).toBeNull();
    vi.spyOn(performance, 'now').mockReturnValue(0);
    for (const [sens, choc] of [[1, AVANT_LE_CHOC_MS], [-1, CHOC_DE_LA_CHARGE_MS]] as const) {
      if (sens < 0) {
        courir(el, [[400, 2, -60]], 380, 1, true);
        a(el, 420);
        a(el, 780);
      }
      const de = sens < 0 ? 780 : 0, contact = frapper(el, vers, [80 * sens, 0], 38, choc, 0, 1, { mord: true })!;
      a(el, de + choc - 80);
      const ouverte = gueuleDe(el)!;
      a(el, de + choc);
      expect(contact.every(Number.isFinite)).toBe(true);
      expect(contact[0]).toBeCloseTo(80 * sens);
      expect(contact[1]).toBeCloseTo(-38);
      expect(gueuleDe(el)).toEqual(contact);
      expect(Math.hypot(contact[0] - ouverte[0], contact[1] - ouverte[1])).toBeGreaterThan(1);
      auChoc(el);
      a(el, de + choc + 1100);
    }
    const debout = gueuleDe(el)!;
    recevoir(el, 'manque', -55, 460, 1, false);
    const toile = el.querySelector('canvas')!;
    a(el, 400);
    expect(parseFloat(toile.style.translate)).toBeGreaterThan(35);
    a(el, 460);
    expect(gueuleDe(el)).not.toEqual(debout);
    auChoc(el);
    a(el, 660);
    expect(parseFloat(toile.style.translate)).toBeGreaterThan(45);
    a(el, 1600);
    expect(toile.style.translate).toBe('');
    expect(el.classList.contains('en-bond')).toBe(false);
    tenir(el, true, false, 1);
    recevoir(el, 'touche', -55, 300, 1, true);
    a(el, 300);
    auChoc(el);
    a(el, 1100);
    immobiliser(el);
    expect(gueuleDe(el)![1]).toBeGreaterThan(debout[1]);
    tenir(el, false, true, 1);
    a(el, 3200);
    seCamper(el, { cernes: 1, blesse: false }, 55, 1);
    a(el, 600);
    immobiliser(el);
  });

  it.each(['jet-de-souffle', 'jet-de-flammes'] as const)('le %s de la chimère quitte sa gueule ouverte à la fin de son élan', (jet) => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const el = poser(apparence('chimere', 'chimere'), -1), part = avantLeTir(el);
    const origine = tirer(el, jet, [0, -120], part, 1);
    a(el, part);
    expect(origine).not.toBeNull();
    expect(origine).toEqual(gueuleDe(el));
  });

  it('la déroute se dit avant la peur, et rien d’autre n’est un émoi', () => {
    expect(emoiDe([{ visuel: 'effroi' }, { visuel: 'deroute' }])).toBe('deroute');
    expect(emoiDe([{ visuel: 'effroi' }, { visuel: null }])).toBe('effroi');
    expect(emoiDe([{ visuel: 'feu' }])).toBeNull();
  });

  it('joue l’émoi qui le saisit une seule fois, sur sa case, et le garde sans le jouer quand il l’avait', () => {
    const [saisi, porteur] = [poser(ORC, -1), poser(ORC, -1)], avant = horloges.length;
    eprouver(porteur, 'effroi', false, 1);
    expect([porteur.dataset.emoi, horloges.length]).toEqual(['effroi', avant]);
    eprouver(saisi, 'deroute', true, 1);
    expect([saisi.dataset.emoi, horloges.length]).toEqual(['deroute', avant + 1]);
    for (const part of [0.25, 0.5, 0.75]) expect(Math.abs(a(saisi, horloges[avant].duree * part)[0])).toBeLessThanOrEqual(DEMI_CASE);
    eprouver(saisi, 'deroute', true, 1);
    expect(horloges.length).toBe(avant + 1);
    eprouver(saisi, null, false, 1);
    expect(saisi.dataset.emoi).toBeUndefined();
  });

  it('à terre, se traîne et crie sans se relever', () => {
    const el = poser(ORC, 1);
    tenir(el, true, false, 1); a(el, 4000); horloges[horloges.length - 1].currentTime = null;
    const vu = (ms: number) => { const n = appels.length; a(el, ms); return appels.slice(n).join(); };
    courir(el, [[900, 3, 60]], 300, 1);
    const [assis, pousse] = [vu(400), vu(700)];
    expect(pousse).not.toBe(assis);
    expect(estJoue(el)).toBe(true);
    horloges[horloges.length - 1].currentTime = null;
    rugir(el, 0, 1, -1);
    expect(vu(700)).not.toBe(vu(0));
  });

  it('se penche sur qui il soigne, rompt et sursaute sur sa case, et reprend sa garde', () => {
    for (const joue of [(el: HTMLElement) => soigner(el, 20, 100, 1), (el: HTMLElement) => soigner(el, null, 0, 1), (el: HTMLElement) => rompre(el, -20, 0, 1), (el: HTMLElement) => repondre(el, false, -20, 300, 1), (el: HTMLElement) => repondre(el, true, -20, 300, 1)]) {
      const el = poser(ORC, -1), avant = horloges.length;
      joue(el);
      expect(horloges.length).toBe(avant + 1);
      const vu = (part: number): [string, number] => { const n = appels.length, [x] = a(el, horloges[avant].duree * part); return [appels.slice(n).join(), x]; };
      const [repos, ...bouge] = [0, 0.4, 0.55, 0.7].map(vu);
      expect(bouge.every(([dessin, x]) => Math.abs(x) <= DEMI_CASE && dessin !== repos[0])).toBe(true);
    }
  });

  it('pare de l’arme qu’il lève devant lui, et ne pare rien à terre', () => {
    const el = poser(ORC, 1);
    recevoir(el, 'pare', 20, 400, 1, false);
    const [x, y] = ouIlPare(el, 400)!;
    expect([x > 5, y < -20]).toEqual([true, true]);
    tenir(el, true, false, 1);
    expect(ouIlPare(el, 400)).toBeNull();
  });

  it('attend selon ce qui pèse sur lui, et y passe sans saut depuis sa garde', () => {
    const el = poser(ORC, -1), peint = () => { const n = appels.length; immobiliser(el); return appels.slice(n).join(); }, vus = new Set<string>();
    images.length = 0;
    for (const [cernes, blesse] of [[0, false], [1, false], [2, false], [0, true]] as const) {
      const avant = peint();
      seCamper(el, { cernes, blesse }, 0, 1);
      if (horloges.length) { a(el, 0); a(el, horloges[horloges.length - 1].duree); }
      if (vus.size) expect(peint()).not.toBe(avant);
      vus.add(peint());
    }
    expect(vus.size).toBe(4);
  });

  it('gravement blessé, il souffle court ; un ennemi au contact le met en garde, un allié non', () => {
    const lui = { id: 'a', camp: 'groupe', pos: [4, 4, 0], empreinte: 1, pb: [10, 10], etats: [], sorti: false, horsDAction: false, horsCombat: false }, autre = (camp: string) => ({ ...lui, id: 'b', camp, pos: [5, 4, 0] });
    const attend = (c: object, ...plateau: object[]) => { const el = poser(ORC, 1); images.length = 0; poserLEtat(el, c as never, { marques: {}, terrain: { parLeMonde: [] }, plateau: [c, ...plateau] } as never, 1); if (images.length) a(el, horloges[horloges.length - 1].duree); const n = appels.length; immobiliser(el); return [el.classList.contains('essouffle'), appels.slice(n).join()] as const; };
    const [seul, allie, ennemi, blesse] = [attend(lui), attend(lui, autre('groupe')), attend(lui, autre('ennemis')), attend({ ...lui, pb: [3, 10] })];
    expect([seul[0], ennemi[0], blesse[0]]).toEqual([false, false, true]);
    expect([allie[1] === seul[1], ennemi[1] === seul[1], blesse[1] === seul[1]]).toEqual([true, false, false]);
  });

  it('au repos, le peint une fois, sans horloge', () => {
    poser(ORC, -1);
    expect(appels.length).toBeGreaterThan(0);
    expect([horloges.length, images.length]).toEqual([0, 0]);
  });

  it('frappe, pare, esquive et encaisse sans quitter sa case, son pion immobile, et reprend sa garde au milieu', () => {
    const vers = poser(ORC, 1);
    const joues: ((el: HTMLElement) => void)[] = [
      (el) => frapper(el, vers, [-150, 20], 40, AVANT_LE_CHOC_MS, 0, 1, { flanc: 0 }),
      ...(['critique', 'pare', 'manque'] as const).map((issue) => (el: HTMLElement) => recevoir(el, issue, -60, AVANT_LE_CHOC_MS, 1, false)),
    ];
    for (const joue of joues) {
      const el = poser(ORC, -1);
      images.length = 0;
      joue(el);
      const { duree } = horloges[horloges.length - 1];
      const ecarts = Array.from({ length: 40 }, (_, i) => Math.abs(appui(el, (duree * i) / 40)));
      expect(Math.max(...ecarts)).toBeGreaterThan(0);
      expect(Math.max(...ecarts)).toBeLessThan(DEMI_CASE);
      expect(el.style.translate).toBe('');
      expect(Math.hypot(...a(el, duree))).toBeLessThan(1);
    }
  });

  it('encaisse un coup ordinaire en pliant le corps sans glisser sur sa case', () => {
    const el = poser(ORC, -1);
    recevoir(el, 'touche', -60, AVANT_LE_CHOC_MS, 1, false);
    expect(appui(el, AVANT_LE_CHOC_MS)).toBeCloseTo(0);
    auChoc(el);
    const avant = mainLibre(el)!;
    expect(appui(el, AVANT_LE_CHOC_MS + 235)).toBeCloseTo(0);
    expect(mainLibre(el)![1]).toBeGreaterThan(avant[1]);
    expect(appui(el, horloges[0].duree)).toBeCloseTo(0);
  });

  it('d’un coup au suivant, tient ses appuis où l’a mené le premier, et reprend sa garde après le dernier', () => {
    const el = poser(ORC, -1), vers = poser(ORC, 1), coup = (encore: boolean) => frapper(el, vers, [-150, 0], 40, AVANT_LE_CHOC_MS, 0, 1, { encore, flanc: 0 });
    images.length = 0;
    coup(true);
    const ou = appui(el, AVANT_LE_CHOC_MS);
    expect(ou).not.toBe(0);
    for (const ms of [900, 1100, 1700]) expect(appui(el, ms)).toBeCloseTo(ou, 1);
    coup(false);
    for (const ms of [1800, 2000, 1700 + AVANT_LE_CHOC_MS]) expect(appui(el, ms)).toBeCloseTo(ou, 1);
    expect(horloges.length).toBe(1);
    expect(a(el, horloges[0].duree)[0]).toBeCloseTo(0, 1);
  });

  it('au contact, son arme se redresse après son coup, d’une seule pose jusqu’à ce qu’il s’en aille', () => {
    const [el, vers, autre] = [poser(ORC, -1), poser(ORC, 1), poser(ORC, -1)], peint = (q: HTMLElement) => { const n = appels.length; immobiliser(q); return appels.slice(n); };
    const libre = peint(autre);
    images.length = 0;
    frapper(el, vers, [-40, 0], 40, AVANT_LE_CHOC_MS, 0, 1);
    a(el, horloges[0].duree);
    const auContact = peint(el);
    expect(auContact).not.toEqual(libre);
    expect(peint(el)).toEqual(auContact);
    courir(el, [[400, 2, -60]], 0, 1);
    a(el, horloges[1].duree);
    expect(peint(el)).toEqual(libre);
  });

  it('recule en garde sur une case, le pied arrière d’abord, et se retourne sur quatre mètres', () => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const el = poser(apparence('humain', 'humain'), 1), peinture = vi.spyOn(acteur, 'peindreActeur');
    expect(seRetourne(el, [0, -24], 2)).toBe(0);
    courir(el, [[400, 2, -24, 12]], 0, 1);
    const auSol = (ms: number) => {
      a(el, ms);
      const [, , place, allure] = peinture.mock.calls[peinture.mock.calls.length - 1];
      expect(allure.vue).toBe('profil');
      expect(allure.versLaGauche).toBe(false);
      return allure.appuis!.map(({ x, leve = 0 }) => [place.x + x - 24 * ms / 400, place.y - leve + 12 * ms / 400]);
    };
    const debut = auSol(0), ouvre = auSol(100), pose = auSol(200), suit = auSol(300);
    const arriere = debut[0][0] < debut[1][0] ? 0 : 1, avant = 1 - arriere;
    expect(ouvre[avant]).toEqual(debut[avant]);
    expect(ouvre[arriere][0]).toBeLessThan(debut[arriere][0]);
    expect(suit[arriere]).toEqual(pose[arriere]);
    expect(suit[avant][0]).toBeLessThan(pose[avant][0]);
    expect(seRetourne(el, [0, -64], 2 * Math.SQRT2)).toBe(0);
    const volte = seRetourne(el, [0, -64], 4);
    expect(volte).toBeGreaterThan(0);
    courir(el, [[520, 4, -64]], 400 + volte, 1);
    expect(regardDe(el)).toBe(-1);
  });

  it.each(['orc', 'squelette', 'humain'])('garde la main et le fer en mouvement continu pendant une volte entre deux courses (%s)', (id) => {
    const el = poser(apparence(id, id), 1);
    courir(el, [[520, 4, 125]], 0, 1);
    courir(el, [[520, 4, -125]], 630, 1);
    const points = (ms: number) => {
      horloges[horloges.length - 1].currentTime = ms;
      return [mainLibre(el)!, leLongDeLArme(el)[4]];
    };
    for (const ms of [506, 630]) {
      const avant = points(ms - 1);
      points(ms).forEach(([x, y], i) => expect(Math.hypot(x - avant[i][0], y - avant[i][1])).toBeLessThan(3));
    }
  });

  it('la lame qui manque un rat géant passe à distance de son museau', () => {
    const el = poser(apparence('squelette-essai', 'squelette'), -1), rat = poser(apparence('rat-geant-essai', 'rat-geant'), 1);
    frapper(el, rat, [-46, -23], 12.71, AVANT_LE_CHOC_MS, 6464, 1, { manque: true });
    recevoir(rat, 'manque', 46, AVANT_LE_CHOC_MS, 1, false);
    for (const ms of [AVANT_LE_CHOC_MS - 20, AVANT_LE_CHOC_MS]) {
      for (const h of horloges) h.currentTime = ms;
      a(rat, ms);
      const [x, y] = gueuleDe(rat)!;
      const distances = leLongDeLArme(el).map(([X, Y]) => Math.hypot(X - (x - 46), Y - (y - 23)));
      expect(Math.min(...distances)).toBeGreaterThan(12);
    }
  });

  it.each([
    { id: 'marteau_de_sigmar', racine: 'marteau_guerre', mains: 1, label: 'Marteau de Sigmar' },
    { id: 'baton_au_crane', racine: 'baton', mains: 2, label: 'Bâton au crâne' },
  ] as const)('au retour du coup, $label reste hors de la ligne des regards', ({ id, racine, mains, label }) => {
    const humain = apparence('porteur', 'humain');
    const el = poser({ ...humain, portee: { ...humain.portee!, portees: [
      ...humain.portee!.portees.filter((p) => p.point !== 'main'),
      { cle: { champ: 'apparence', id, racine }, point: 'main', mains, label },
    ] } }, 1);
    const vers = poser(ORC, -1);
    frapper(el, vers, [60, 0], 40, AVANT_LE_CHOC_MS, 0, 1);
    a(el, horloges[0].duree);
    const [[x, y], , , , [X, Y]] = leLongDeLArme(el);
    if (racine === 'baton') expect(Math.abs(X - x)).toBeLessThan((y - Y) / 4);
    else expect(y - Y).toBeLessThan((X - x) / 2);
  });

  it('tant que la peur le tient, il en garde la posture ; elle passée, il reprend sa garde', () => {
    const [el, autre] = [poser(ORC, -1), poser(ORC, -1)], peint = (q: HTMLElement) => { const n = appels.length; immobiliser(q); return appels.slice(n); };
    images.length = 0;
    eprouver(el, 'effroi', true, 1);
    a(el, horloges[0].duree);
    expect(peint(el)).not.toEqual(peint(autre));
    eprouver(el, null, false, 1);
    expect(peint(el)).toEqual(peint(autre));
  });

  it('à mains nues, frappe sans arme à suivre', () => {
    const nu = corpsAJouer(GOULE)!;
    expect([nu.bras !== undefined, nu.arme], 'prémisse : des bras, et rien en main').toEqual([true, null]);
    const [el, vers] = [poser(GOULE, 1), poser(ORC, -1)];
    for (const dx of [60, 200]) for (let graine = 0; graine < 6; graine++) for (const pare of [false, true])
      expect(() => frapper(el, vers, [dx, 0], 60, 700, graine, 1, { pare }), `${dx} ${graine}`).not.toThrow();
  });

  it.each([
    { geste: 'morsure', mord: true },
    { geste: 'griffure', mord: false },
  ])('la goule bondit sur l’orc pour sa $geste puis retrouve ses appuis', ({ mord }) => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const el = poser(GOULE, 1), vers = poser(ORC, -1);
    const dx = 170, dy = 8, coeur = 40;
    const contact = frapper(el, vers, [dx, dy], coeur, AVANT_LE_CHOC_MS, 0, 1, { mord, flanc: 0 })!;
    a(el, AVANT_LE_CHOC_MS);
    auChoc(el);
    expect(el.classList.contains('en-bond')).toBe(true);
    expect(mord ? gueuleDe(el) : griffeAuChoc(el)).toEqual(contact);
    if (mord) expect(griffeAuChoc(el)).toBeNull();
    expect(dx - contact[0]).toBeGreaterThan(0);
    expect(dx - contact[0]).toBeLessThan(DEMI_CASE);
    expect(Math.abs(dy - coeur - contact[1])).toBeLessThan(DEMI_CASE);
    expect(appui(el, AVANT_LE_CHOC_MS + 800)).toBeCloseTo(0);
    expect(el.classList.contains('en-bond')).toBe(false);
  });

  it('la goule surprise au contact repart de sa victime', () => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const el = poser(GOULE, 1), vers = poser(ORC, -1);
    frapper(el, vers, [125, 0], 40, AVANT_LE_CHOC_MS, 0, 1, { mord: true, flanc: 0 });
    a(el, AVANT_LE_CHOC_MS);
    auChoc(el);
    const [x, y] = gueuleDe(el)!;
    recevoir(el, 'touche', 1, 700, 1, false);
    const [X, Y] = gueuleDe(el)!;
    expect(Math.hypot(X - x, Y - y)).toBeLessThan(3);
  });

  it('la goule qui manque sa morsure reste hors de portée du géant', () => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const el = poser(GOULE, -1), vers = poser(apparence('geant-essai', 'rat-ogre'), 1);
    const dx = -170, flanc = 60;
    frapper(el, vers, [dx, 0], 150, AVANT_LE_CHOC_MS, 0, 1, { mord: true, manque: true });
    expect(Math.abs(appui(el, AVANT_LE_CHOC_MS))).toBeLessThan(DEMI_CASE);
    auChoc(el);
    expect(gueuleDe(el)![0]).toBeGreaterThan(dx + flanc);
    expect(el.classList.contains('en-bond')).toBe(false);
  });

  it('la goule bondit jusqu’à la jambe du géant, y plante les dents puis retrouve ses appuis', () => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const el = poser(GOULE, -1), vers = poser(apparence('geant-essai', 'rat-ogre'), 1);
    const contact = frapper(el, vers, [-170, 0], 150, AVANT_LE_CHOC_MS, 0, 1, { mord: true, flanc: 60 })!;
    a(el, AVANT_LE_CHOC_MS - 90);
    const elan = gueuleDe(el)!;
    a(el, AVANT_LE_CHOC_MS);
    auChoc(el);
    expect(gueuleDe(el)).toEqual(contact);
    expect(contact[0]).toBeGreaterThan(-170);
    expect(contact[0]).toBeLessThan(-110);
    expect(contact[1]).toBeGreaterThan(-75);
    expect(elan[0]).toBeGreaterThan(contact[0]);
    expect(elan[1]).toBeLessThan(contact[1]);
    expect(appui(el, AVANT_LE_CHOC_MS + 800)).toBeCloseTo(0);
    expect(el.classList.contains('en-bond')).toBe(false);
  });

  it('un coup trop long rejoint l’éclat au choc puis repart, sans figer son élan', () => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const [el, vers] = [poser(ORC, -1), poser(ORC, 1)];
    const contact = frapper(el, vers, [-240, 0], 40, AVANT_LE_CHOC_MS, 0, 1, { flanc: 0 })!;
    expect(contact[0]).toBeGreaterThan(-240);
    const ecart = (dt: number) => {
      expect(Math.abs(appui(el, AVANT_LE_CHOC_MS + dt))).toBeLessThan(DEMI_CASE);
      const [, , , avant, pointe] = leLongDeLArme(el);
      return Math.hypot(...([0, 1] as const).map((axe) => contact[axe] - avant[axe] - 0.4 * (pointe[axe] - avant[axe])));
    };
    expect(ecart(-40)).toBeGreaterThan(0);
    auChoc(el);
    expect(ecart(0)).toBeCloseTo(0);
    for (const ms of [40, 59, 60, 61]) expect(ecart(ms)).toBeLessThan(3);
    expect(ecart(240)).toBeGreaterThan(3);
  });

  it.each([0.75, 1.25])('la gueule qui pare rejoint le fer à l’échelle %s', (echelleCible) => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const [el, vers] = [poser(ORC, 1), poser(LOUP, -1)];
    recevoir(vers, 'pare', -100, AVANT_LE_CHOC_MS, 1, false);
    const contact = frapper(el, vers, [100, 8], 40, AVANT_LE_CHOC_MS, 0, 1, { pare: true, echelleCible })!;
    const [x, y] = ouIlPare(vers, AVANT_LE_CHOC_MS)!;
    horloges[0].currentTime = AVANT_LE_CHOC_MS;
    auChoc(vers);
    expect(gueuleDe(vers)).toEqual([x, y]);
    expect(100 + echelleCible * x).toBeCloseTo(contact[0]);
    expect(8 + echelleCible * y).toBeCloseTo(contact[1]);
  });

  it('Viser épaule l’arquebuse vers le cœur, la tient sans recul puis la ramène en garde', () => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const el = poser(figurineDe('arme', { creature: { id: 'humain' }, inventaire: { arquebuse: true } } as Parameters<typeof figurineDe>[1]), 1);
    const cible = document.createElement('div');
    Object.assign(el.dataset, { px: '100', py: '100' });
    Object.assign(cible.dataset, { px: '0', py: '94' });
    el.style.setProperty('--s', '0.5');
    cible.style.setProperty('--haut', '110');
    const t0 = 120, milieu = t0 + CRENEAU_MS / 2;
    expect(mimer({ quoi: 'geste', de: 'a', vers: 'b', entite: { kind: 'action', id: 'visee' }, couleur: '#fff', rendu: null, cause: null }, el, cible, null, t0, 1)).toBeNull();
    expect(horloges).toHaveLength(1);
    const arme = (ms: number) => { horloges[0].currentTime = ms; return leLongDeLArme(el); };
    const [[, garde]] = arme(t0), [[x, y], , , , [X, Y]] = arme(milieu);
    expect(X).toBeLessThan(x);
    expect(y).toBeLessThan(garde - 8);
    expect(Y + (-200 - X) * (Y - y) / (X - x)).toBeCloseTo(-108, 0);
    const [u, v] = arme(milieu + 50)[4];
    expect(Math.hypot(u - X, v - Y)).toBeLessThan(2);
    expect(Math.abs(arme(t0 + CRENEAU_MS)[0][1] - garde)).toBeLessThan(3);
  });

  it('le sort part de la main tendue vers la cible, même à la verticale, sans emporter le boulet ni l’échec', () => {
    vi.spyOn(performance, 'now').mockReturnValue(0);
    const lancer = (projectile: Parameters<typeof tirer>[1], dx: number, dy: number, reussie = true) => {
      const el = poser(ORC, 1);
      return tirer(el, projectile, [dx, dy], avantLeTir(el), 1, reussie);
    };
    const [x, y] = lancer('trait-magique', 80, 0)!;
    expect(x).toBeGreaterThan(0);
    expect(lancer('rayon', -80, 0)![0]).toBeCloseTo(-x);
    expect(lancer('eclair', 0, -80)![1]).toBeLessThan(y);
    expect(lancer(null, 80, 0)).toEqual([x, y]);
    expect(lancer(null, 80, 0, false)).toBeNull();
    expect(lancer('boulet', 80, 0)).toBeNull();
  });

  it('se prépare les pieds plantés, s’avance vers sa cible quand part son tir, et reprend sa garde', () => {
    const el = poser(ORC, 1), avance = avantLeTir(el);
    expect(avance).toBeGreaterThan(0);
    tirer(el, 'trait-magique', [-120, -40], avance, 1);
    expect(horloges).toHaveLength(1);
    expect(a(el, avance - 200)[0]).toBeCloseTo(0);
    expect(a(el, avance + 100)[0]).toBeLessThan(0);
    expect(Math.hypot(...a(el, horloges[0].duree)) < 1).toBe(true);
  });

  it('tombe au coup qui le couche, pas avant, et reste à terre', () => {
    const el = poser(ORC, -1);
    tenir(el, true, false, 1);
    recevoir(el, 'touche', -40, 1000, 1, true);
    const [avant] = a(el, 700), debout = appels.length;
    expect(Math.abs(avant)).toBeLessThan(1);
    expect(debout).toBeGreaterThan(0);
    expect(horloges).toHaveLength(1);
    expect(horloges[0].duree).toBeGreaterThan(1000);
    a(el, horloges[0].duree);
    expect(images).toEqual([]);
    recevoir(el, 'touche', -40, 0, 1, true);
    expect(horloges).toHaveLength(2);
  });

  it('renversé d’un Critique, reste au sol quand il est À Terre, se relève sinon', () => {
    const [couche, releve] = [true, false].map((aTerre) => { const el = poser(ORC, -1); recevoir(el, 'critique', -40, 0, 1, aTerre); return horloges[horloges.length - 1].duree; });
    expect(couche).toBeGreaterThan(releve);
  });

  it('mène à l’instant du choc l’horloge d’un coup en retard, et n’avance pas celle qui ne l’est pas', () => {
    const [el, vers] = [poser(ORC, -1), poser(ORC, 1)];
    frapper(el, vers, [-92, 0], 40, AVANT_LE_CHOC_MS, 0, 1);
    const horloge = horloges[horloges.length - 1];
    horloge.currentTime = AVANT_LE_CHOC_MS - 90; auChoc(el);
    expect(horloge.currentTime).toBe(AVANT_LE_CHOC_MS);
    horloge.currentTime = AVANT_LE_CHOC_MS + 50; auChoc(el);
    expect(horloge.currentTime).toBe(AVANT_LE_CHOC_MS + 50);
  });

  it('court sur place le temps de son chemin : c’est son pion qui avance', () => {
    const el = poser(ORC, 1);
    courir(el, [[400, 2, 92], [400, 2, -92]], 0, 1);
    expect(horloges[0].duree).toBeGreaterThanOrEqual(800);
    for (const ms of [100, 400, 700]) expect(Math.hypot(...a(el, ms)) < 1).toBe(true);
    immobiliser(el);
    expect(horloges[0].playState).toBe('finished');
  });

  it('l’arme qui écrase pèse sur qui elle frappe avant de se relever', () => {
    const [leger, lourd] = [false, true].map((ecrase) => {
      const el = poser(ORC, -1);
      frapper(el, poser(ORC, 1), [-92, 0], 40, AVANT_LE_CHOC_MS, 0, 1, { deHaut: true, ecrase });
      images.splice(0, images.length - 1);
      const peinte = (ms: number) => { const n = appels.length; a(el, ms); return appels.slice(n); };
      return peinte(AVANT_LE_CHOC_MS + 200);
    });
    expect(lourd).not.toEqual(leger);
  });

  it('qui cède sa place y va de son pas, et passe devant ou derrière les autres à mi-chemin', () => {
    const el = poser(ORC, 1), images: { zIndex?: string }[][] = [];
    Object.assign(el.dataset, { id: 'orc', px: '100', py: '50' }); Object.assign(el.style, { left: '100px', top: '50px', zIndex: '7' });
    const places = placesDe([el]), animer = el.animate.bind(el);
    el.animate = ((cles: { zIndex?: string }[], o: { duration: number }) => { images.push(cles); return animer(cles as Keyframe[], o); }) as never;
    Object.assign(el.dataset, { px: '160' }); Object.assign(el.style, { left: '160px', zIndex: '3' });
    laisserLaPlace(places, new Set(), null, { centre: (x, y) => [x * 60, y * 30] }, 2, 1, () => () => 0, (_, f) => f());
    expect(images).toContainEqual([{ left: '100px', top: '50px' }, { left: '160px', top: '50px' }]);
    expect(images).toContainEqual([{ zIndex: '7' }, { zIndex: '7' }]);
  });
});
