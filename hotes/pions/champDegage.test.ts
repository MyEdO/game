// @vitest-environment jsdom
// MyEdO/game#7981
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { arreterLaVue, auBordDuChamp, cadreDuTir, defilementPour, glisserVers, libreDuChamp, seVoit, tenirEnVue, type Fenetre } from './champDegage';

describe('la vue du champ de bataille', () => {
  const taille = { clientWidth: 400, clientHeight: 400, scrollWidth: 1600, scrollHeight: 400 };
  let champ: HTMLElement;
  const fenetre = (): Fenetre => ({ champ, cadre: champ.firstElementChild as HTMLElement, k: 1, coin: { x: 0, y: 0 }, libre: libreDuChamp(champ, null) });
  beforeEach(() => {
    vi.useFakeTimers();
    champ = document.createElement('div');
    champ.append(document.createElement('div'));
    for (const [cote, valeur] of Object.entries(taille)) Object.defineProperty(champ, cote, { value: valeur });
    champ.scrollTo = ((la: ScrollToOptions) => Object.assign(champ, { scrollLeft: la.left, scrollTop: la.top })) as typeof champ.scrollTo;
    document.body.append(champ);
  });
  afterEach(() => {
    arreterLaVue();
    champ.remove();
    vi.useRealTimers();
  });

  it('qui glisse montre un pied, ou le perd, d’après l’endroit où elle va', () => {
    const [ici, la] = [[200, 250], [900, 250]] as const;
    expect([ici, la].map((p) => seVoit(fenetre(), p, 0.2))).toEqual([true, false]);
    glisserVers(champ, { left: 700, top: 0 }, 420, () => {});
    expect(champ.scrollLeft).toBeLessThan(100);
    expect([ici, la].map((p) => seVoit(fenetre(), p, 0.2))).toEqual([false, true]);
    vi.advanceTimersByTime(500);
    expect([champ.scrollLeft, ...[ici, la].map((p) => seVoit(fenetre(), p, 0.2))]).toEqual([700, false, true]);
  });

  it('arrêtée en route, ne montre que ce qu’elle a devant elle', () => {
    glisserVers(champ, { left: 700, top: 0 }, 420, () => {});
    arreterLaVue();
    vi.advanceTimersByTime(500);
    expect([champ.scrollLeft < 100, seVoit(fenetre(), [200, 250], 0.2)]).toEqual([true, true]);
  });

  it('montre qui part et qui il vise quand ils y tiennent, sinon s’ouvre vers sa cible sans le perdre', () => {
    const lui = [600, 250] as const, pres = [760, 250] as const, loin = [1400, 250] as const;
    const deux = auBordDuChamp(fenetre(), lui, pres, 0.3, 0.05)!;
    expect([lui, pres].map((p) => seVoit(fenetre(), p, 0.05, deux))).toEqual([true, true]);
    const ouverte = auBordDuChamp(fenetre(), lui, loin, 0.3, 0.05)!;
    expect([seVoit(fenetre(), lui, 0.3, ouverte), seVoit(fenetre(), loin, 0, ouverte)]).toEqual([true, false]);
    expect(ouverte.left).toBeGreaterThan(auBordDuChamp(fenetre(), lui, lui, 0.3, 0.05)!.left);
  });

  it('tient le socle du lanceur et la montée du chiffre dans le même cadre jusqu’au choc', () => {
    const f = fenetre(), de = [500, 530] as const, vers = [600, 320] as const;
    const vue = cadreDuTir(f, de, vers, 150, false)!;
    const { top } = defilementPour(f, vue.pieds)!;
    expect(vers[1] - 150 - top).toBeGreaterThanOrEqual(0);
    expect(de[1] - top).toBeLessThanOrEqual(f.libre.bas);
    expect(cadreDuTir(f, de, vers, 150, true)).toBeNull();
  });

  it('recentre les deux socles au bord inférieur et laisse en repos un échange déjà bien cadré', () => {
    const f = fenetre(), de = [160, 325] as const, vers = [230, 382] as const;
    const vue = cadreDuTir(f, de, vers, 130, false)!;
    const { top } = defilementPour(f, vue.pieds)!;
    expect(vers[1] - top).toBeLessThan(0.82 * f.libre.bas);
    expect(cadreDuTir(f, [160, de[1] - top], [230, vers[1] - top], 130, false)).toBeNull();
  });

  it('compte la taille du géant qui frappe et garde sa tête au-dessus de la mêlée', () => {
    const f = fenetre(), de = [210, 230] as const, vers = [260, 265] as const;
    const vue = cadreDuTir(f, de, vers, 130, false, 250)!;
    const { top } = defilementPour(f, vue.pieds)!;
    expect(de[1] - 250 - top).toBeGreaterThan(40);
    expect(vers[1] - top).toBeLessThan(360);
  });

  it('une visée déjà en route ne redémarre pas à chaque demande du même cadre', () => {
    const quitte = vi.fn();
    glisserVers(champ, { left: 700, top: 0 }, 420, quitte);
    vi.advanceTimersByTime(240);
    glisserVers(champ, { left: 700, top: 0 }, 420, quitte);
    vi.advanceTimersByTime(220);
    expect(champ.scrollLeft).toBe(700);
    expect(quitte).toHaveBeenCalledTimes(1);
  });

  it('à fort zoom, garde le tireur jusqu’au lâcher puis rejoint la cible avec son chiffre', () => {
    const f = { ...fenetre(), k: 2 }, de = [500, 530] as const, vers = [600, 320] as const;
    expect(cadreDuTir(f, de, vers, 150, false)).toEqual({ pieds: [de, vers], vise: true });
    const vue = cadreDuTir(f, de, vers, 150, true)!;
    const { top } = defilementPour(f, vue.pieds)!;
    expect((vers[1] - 150) * f.k - top).toBeGreaterThanOrEqual(0);
    expect(vers[1] * f.k - top).toBeLessThanOrEqual(f.libre.bas);
  });

  it('qui devance un coureur ne le laisse pas sortir, sans saut s’il part déjà près du bord', () => {
    champ.scrollLeft = 100;
    const tenir = tenirEnVue(fenetre(), 0.2, [300, 250]);
    expect(tenir({ left: 100, top: 0 }, [300, 250]).left).toBe(100);
    expect(tenir({ left: 600, top: 0 }, [420, 250]).left).toBe(420 - 0.2 * 400);
    const reprendre = tenirEnVue(fenetre(), 0.2, [130, 250]);
    expect([0, 0.5, 1].map((u) => reprendre({ left: 100, top: 0 }, [130, 250], u).left)).toEqual([100, 75, 50]);
  });
});
