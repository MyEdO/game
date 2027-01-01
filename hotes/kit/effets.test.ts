// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { calqueDEffets, densiteDeLEcran, PROJECTILES, TRAINEES, vignetteDuGeste, VISUELS } from './effets';
import { type Dessin } from './encre';
import { ecarterLesNoms, MARQUES, poserLesMarques, voilerLesNomsCoupes, type MarqueAPeindre } from './etats';
import { toileEnregistree } from './toileEnregistree.testkit';
import { AVANT_LE_TIR_MS, tir } from './animation/tirs';

/** Les appels de peinture du dessin `d` à `ms`. */
const peinture = (d: Dessin, ms: number) => {
  const { ctx, appels } = toileEnregistree();
  d.derriere?.(ctx, ms);
  d.peindre(ctx, ms);
  return appels;
};
const encre = { couleur: '#ff6a2a', echelle: 1.5, graine: 11 };

/** Chaque effet du kit, peint à son point, volant d'un point à un autre ou laissé le long d'un chemin. */
const effets: [string, (graine: number) => Dessin][] = [
  ...Object.entries(VISUELS).map(([nom, f]): [string, (g: number) => Dessin] => [nom, (graine) => f(200, 300, { ...encre, graine, sens: 1 })]),
  ...Object.entries(PROJECTILES).map(([nom, f]): [string, (g: number) => Dessin] => [nom, (graine) => f([100, 300], [400, 260], { ...encre, graine, dureeMs: 500, cloche: 40 })]),
  ...Object.entries(TRAINEES).map(([nom, f]): [string, (g: number) => Dessin] => [nom, (graine) => f([[100, 300], [250, 280], [400, 300]], { ...encre, graine, dureeMs: 450 })]),
];

describe('les effets du kit, peints à l’encre', () => {
  it.each(effets)('%s dure, peint à son début, à son milieu et à sa fin, et se rejoue à l’identique de sa graine', (_nom, faire) => {
    const d = faire(5);
    expect(d.dureeMs).toBeGreaterThan(0);
    expect(d.dureeMs).toBeLessThan(3000);
    for (const t of [0, d.dureeMs / 2, d.dureeMs]) expect(() => peinture(d, t)).not.toThrow();
    const milieu = peinture(d, d.dureeMs * 0.4);
    expect(milieu.some((a) => a.startsWith('fill(') || a.startsWith('stroke(')), 'il peint quelque chose en cours de route').toBe(true);
    expect(peinture(faire(5), d.dureeMs * 0.4)).toEqual(milieu);
  });

  it.each(['elan-de-charge', 'poussiere-de-course'] as const)('la poussière suit le temps passé sur chaque segment de %s', (nom) => {
    const chemin = [[0, 100], [100, 100], [200, 100]] as const, donner = TRAINEES[nom];
    const lever = (durees: number[]) => peinture(donner(chemin, { ...encre, dureeMs: 400, durees }), 100);
    const lent = lever([250, 150]), vif = lever([100, 300]);
    const pointe = (appels: string[]) => Number(appels.find((appel) => appel.startsWith('moveTo('))?.slice(7).split(',')[0]);
    expect(pointe(vif) - pointe(lent)).toBeCloseTo(70 - 28);
  });

  it('la canalisation converge dans la main au lâcher, puis s’éteint', () => {
    const versLaMain = (x: number) => VISUELS.canalisation(100, 200, { ...encre, sens: 1, vers: [x, 113] });
    const dessin = versLaMain(142);
    const auDepart = peinture(dessin, AVANT_LE_TIR_MS);
    expect(dessin.dureeMs).toBeGreaterThan(AVANT_LE_TIR_MS);
    expect(auDepart).toContain('fill()');
    const pointe = (appels: string[]) => Number(appels.find((appel) => appel.startsWith('moveTo('))?.slice(7).split(',')[0]);
    expect(pointe(auDepart) - pointe(peinture(versLaMain(58), AVANT_LE_TIR_MS))).toBeCloseTo(84);
    expect(peinture(dessin, dessin.dureeMs)).not.toContain('fill()');
  });

  it.each(['eclat-magique', 'mains-spectrales'] as const)('%s rejoint le sol depuis la main avant de se déployer sur soi', (nom) => {
    const faire = VISUELS[nom], seul = faire(100, 200, { ...encre, sens: 1 });
    const guide = faire(100, 200, { ...encre, sens: 1, vers: [142, 113] });
    expect(guide.frappeMs).toBeGreaterThan(0);
    expect(guide.dureeMs).toBe(seul.dureeMs + guide.frappeMs!);
    expect(peinture(guide, 0)).toContain('moveTo(142.00,113.00)');
    const vol = peinture(guide, guide.frappeMs! / 2);
    expect(vol).toContain('fill()');
    expect(vol).not.toContain('translate(100.00,200.00)');
    expect(peinture(guide, guide.frappeMs! + 200)).toContain('fill()');
  });

  it('à l’échec, le lanceur canalise puis baisse la tête sans projeter de sort', () => {
    const jeu = tir('echec', AVANT_LE_TIR_MS, { x: 0, sens: 1, echelle: 1 });
    expect(jeu.some(([ms, , pose]) => ms < AVANT_LE_TIR_MS && pose === 'canalise')).toBe(true);
    expect(jeu.some(([, , pose]) => pose === 'projette')).toBe(false);
    expect(jeu.some(([ms, , , , q]) => ms > AVANT_LE_TIR_MS && (q?.hoche ?? 0) > 0)).toBe(true);
    expect(jeu[jeu.length - 1][2]).toBe('garde');
  });

  it('la vignette d’un geste écrit le nom de son entité, cerné d’encre et souligné, puis s’efface (#5876)', () => {
    const d = vignetteDuGeste(200, 300, 'Frénésie', encre);
    expect(peinture(d, d.dureeMs * 0.4)).toEqual(expect.arrayContaining(['fill()', expect.stringMatching(/^strokeText\(Frénésie,200\.00,/), expect.stringMatching(/^fillText\(Frénésie,200\.00,/)]));
    expect(peinture(d, d.dureeMs)).toEqual([]);
    const long = vignetteDuGeste(200, 300, 'Lancer ce sort en Action gratuite', encre);
    expect(peinture(long, 450).filter((s) => s.startsWith('fillText('))).toEqual([expect.stringMatching(/^fillText\(Lancer ce sort en,/), expect.stringMatching(/^fillText\(Action gratuite,/)]);
  });

  it.each(Object.entries(VISUELS))('%s tire sa gerbe de sa graine : deux graines, deux peintures', (_nom, f) => {
    const a = f(200, 300, { ...encre, graine: 5, sens: 1 });
    const b = f(200, 300, { ...encre, graine: 6, sens: 1 });
    expect(peinture(a, a.dureeMs * 0.4)).not.toEqual(peinture(b, b.dureeMs * 0.4));
  });
});

describe('le calque d’effets', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('un arrêt sur image demandé quand rien ne se peint ne fige pas l’effet posé plus tard', () => {
    vi.stubGlobal('matchMedia', () => ({ matches: false }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(toileEnregistree().ctx as never);
    let maintenant = 0;
    const images: FrameRequestCallback[] = [];
    vi.spyOn(performance, 'now').mockImplementation(() => maintenant);
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => images.push(f));
    const hote = document.createElement('div');
    document.body.append(hote);
    const calque = calqueDEffets(hote, { x: 0, y: 0, largeur: 10, hauteur: 10 }, 1);
    calque.figer(60);
    maintenant = 5000;
    const ages: number[] = [];
    calque.poser({ dureeMs: 500, peindre: (_ctx, ms) => void ages.push(ms) });
    for (let i = 0; i < 4; i++) images.shift()!((maintenant += 16));
    hote.remove();
    expect(ages).toEqual([16, 32, 48, 64]);
  });

  /** Un calque sur un hôte du document, son horloge et ses images à la main, l'écran réduisant ou non le mouvement. */
  const calqueALaMain = (reduit: boolean) => {
    vi.stubGlobal('matchMedia', () => ({ matches: reduit }));
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(toileEnregistree().ctx as never);
    let maintenant = 0;
    const images: FrameRequestCallback[] = [];
    vi.spyOn(performance, 'now').mockImplementation(() => maintenant);
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => images.push(f));
    const hote = document.createElement('div');
    document.body.append(hote);
    const calque = calqueDEffets(hote, { x: 0, y: 0, largeur: 10, hauteur: 10 }, 1);
    /** Joue les `n` images suivantes, 16 ms chacune. */
    const jouer = (n: number) => {
      for (let i = 0; i < n && images.length; i++) images.shift()!((maintenant += 16));
    };
    return { calque, hote, images, jouer };
  };

  it('la toile n’a de pixels que le temps de ses effets', () => {
    const { calque, jouer } = calqueALaMain(false);
    const taille = () => [calque.toile.width, calque.toile.height];
    expect(taille()).toEqual([0, 0]);
    calque.poser({ dureeMs: 40, peindre: () => {} });
    const retirer = calque.poser({ dureeMs: 40, peindre: () => {} }, true);
    jouer(5);
    expect(taille()).toEqual([10, 10]);
    calque.finesse = 2;
    expect(taille()).toEqual([20, 20]);
    retirer();
    jouer(1);
    calque.finesse = 3;
    expect(taille()).toEqual([0, 0]);
  });

  it('un effet repris commence à l’âge demandé, et dit une fois qu’il est au bout', () => {
    const { calque, hote, jouer } = calqueALaMain(false), ages: number[] = [], bouts: number[] = [];
    calque.poser({ dureeMs: 100, peindre: (_ctx, ms) => void ages.push(ms) }, false, { depuis: 60, auBout: () => bouts.push(ages.length) });
    jouer(6);
    hote.remove();
    expect(ages).toEqual([76, 92]);
    expect(bouts).toEqual([2]);
  });

  it('l’âge d’un effet ne tient qu’au temps écoulé, arrêt sur image et vitesse compris, jamais au découpage des images', () => {
    /** L'âge peint au dernier instant de `instants`, un effet posé à 10 ms, figé 30 ms à 20 ms, la vitesse doublée à 50 ms. */
    const ageFinal = (instants: number[]) => {
      vi.stubGlobal('matchMedia', () => ({ matches: false }));
      vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(toileEnregistree().ctx as never);
      let maintenant = 0;
      const images: FrameRequestCallback[] = [];
      vi.spyOn(performance, 'now').mockImplementation(() => maintenant);
      vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => images.push(f));
      const hote = document.createElement('div');
      document.body.append(hote);
      const calque = calqueDEffets(hote, { x: 0, y: 0, largeur: 10, hauteur: 10 }, 1);
      const ages: number[] = [];
      calque.poser({ dureeMs: 10_000, peindre: () => {} });
      const gestes: [number, () => void][] = [
        [10, () => void calque.poser({ dureeMs: 10_000, peindre: (_ctx, ms) => void ages.push(ms) })],
        [20, () => calque.figer(30)],
        [50, () => (calque.vitesse = 2)],
      ];
      for (const t of instants) {
        while (gestes.length && gestes[0][0] <= t) {
          const [quand, faire] = gestes.shift()!;
          maintenant = quand;
          faire();
        }
        maintenant = t;
        images.shift()!(t);
      }
      hote.remove();
      vi.restoreAllMocks();
      return ages[ages.length - 1];
    };
    expect(ageFinal([16, 32, 48, 64, 80, 96, 112])).toBe(10 + 62 * 2);
    expect(ageFinal([5, 112])).toBe(10 + 62 * 2);
    expect(ageFinal([45, 70, 112])).toBe(10 + 62 * 2);
  });

  it('un dessin posé en boucle se peint au temps pris modulo sa durée, n’expire jamais, et se retire quand on le demande', () => {
    const { calque, hote, images, jouer } = calqueALaMain(false);
    const ages: number[] = [];
    const retirer = calque.poser({ dureeMs: 40, peindre: (_ctx, ms) => void ages.push(ms) }, true);
    jouer(6);
    expect(ages).toEqual([16, 32, 8, 24, 0, 16]);
    expect(images).toHaveLength(1);
    retirer();
    jouer(1);
    expect(ages).toHaveLength(6);
    expect(images).toHaveLength(0);
    hote.remove();
  });

  it('sous mouvement réduit, un dessin en boucle se peint une fois, immobile, et son retrait l’efface ; un dessin hors boucle ne se peint pas', () => {
    const { calque, hote, images } = calqueALaMain(true);
    const ages: number[] = [];
    calque.poser({ dureeMs: 40, peindre: (_ctx, ms) => void ages.push(-ms) });
    const retirer = calque.poser({ dureeMs: 40, peindre: (_ctx, ms) => void ages.push(ms) }, true);
    expect(ages).toEqual([0]);
    expect(images).toHaveLength(0);
    retirer();
    expect(ages).toEqual([0]);
    hote.remove();
  });
});

describe('les marques des États, peintes en boucle', () => {
  it.each(Object.entries(MARQUES))('%s peint dès son début la même image à ms et à ms + sa période', (_nom, f) => {
    const d = f([200, 300], [200, 238], { ...encre, graine: 5 });
    expect(d.dureeMs).toBeGreaterThan(0);
    expect(peinture(d, 0).some((a) => a.startsWith('fill(') || a.startsWith('stroke(')), 'elle se voit à son début').toBe(true);
    for (const ms of [0, 137, Math.round(d.dureeMs * 0.43), Math.round(d.dureeMs * 0.91)]) expect(peinture(d, ms + d.dureeMs), `à ${ms} ms`).toEqual(peinture(d, ms));
  });

  it.each(Object.entries(MARQUES))('%s se raccorde sans saut : la fin de sa période touche son début', (_nom, f) => {
    const d = f([200, 300], [200, 238], { ...encre, graine: 5 });
    const nombres = (appels: string[]) => appels.flatMap((a) => (a.match(/-?\d+(\.\d+)?/g) ?? []).map(Number));
    const formes = (appels: string[]) => appels.map((a) => a.replace(/-?\d+(\.\d+)?/g, '#'));
    const [fin, debut] = [peinture(d, d.dureeMs - 0.01), peinture(d, 0)];
    expect(formes(fin)).toEqual(formes(debut));
    const ecart = Math.max(...nombres(fin).map((n, i) => Math.abs(n - nombres(debut)[i])));
    expect(ecart).toBeLessThan(0.5);
  });

  it.each(Object.entries(MARQUES))('%s tire sa forme de sa graine : deux graines, deux peintures', (_nom, f) => {
    const a = f([200, 300], [200, 238], { ...encre, graine: 5 });
    const b = f([200, 300], [200, 238], { ...encre, graine: 6 });
    expect(peinture(a, a.dureeMs * 0.4)).not.toEqual(peinture(b, b.dureeMs * 0.4));
  });
});

describe('les marques posées sur un porteur', () => {
  const sonne: MarqueAPeindre = { texte: 'Sonné', couleur: '#e0d060', visuel: 'etoiles' };
  const aTerre: MarqueAPeindre = { texte: 'À Terre', couleur: '#b08a5a', visuel: null };
  const saigne: MarqueAPeindre = { texte: 'Hémorragique', couleur: '#d02828', visuel: 'saignement' };
  const porteur = { pied: [50, 130] as const, tete: [50, 68] as const, graine: 3, finesse: 1 };
  let images: FrameRequestCallback[];
  let appels: string[];
  let hote: HTMLElement;

  /** L'écran, qui demande ou non à réduire le mouvement ; chaque toile peint dans un contexte qui relève ses appels. */
  const ecran = (reduit: boolean) => {
    vi.stubGlobal('matchMedia', () => ({ matches: reduit }));
    const toile = toileEnregistree();
    appels = toile.appels;
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(toile.ctx as never);
    images = [];
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => images.push(f));
    vi.stubGlobal('cancelAnimationFrame', () => {});
    hote = document.createElement('div');
    document.body.append(hote);
  };
  const noms = () => [...hote.querySelectorAll<HTMLElement>('.marque-d-etat')].map((n) => [n.textContent, n.style.color]);

  afterEach(() => {
    hote.remove();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('pose les noms à leur teinte, l’un au-dessus de l’autre au-dessus de sa tête, et peint leurs visuels en boucle sur un seul calque qui suit le porteur', () => {
    ecran(false);
    poserLesMarques(hote, [sonne, aTerre, saigne], porteur);
    expect(noms()).toEqual([['Sonné', 'rgb(224, 208, 96)'], ['À Terre', 'rgb(176, 138, 90)'], ['Hémorragique', 'rgb(208, 40, 40)']]);
    expect(hote.querySelector<HTMLElement>('.marques-d-etat')!.style.left).toBe('50px');
    expect(hote.querySelectorAll(':scope > canvas.calque-d-effets')).toHaveLength(1);
    expect(images).toHaveLength(1);
    images.shift()!(500);
    expect(appels.some((a) => a.startsWith('fill('))).toBe(true);
    images.shift()!(100_000);
    expect(images, 'la boucle ne finit jamais').toHaveLength(1);
  });

  it('reposer les mêmes marques ne recrée rien et ne relance aucune boucle', () => {
    ecran(false);
    poserLesMarques(hote, [sonne, aTerre], porteur);
    const toile = hote.querySelector('canvas');
    const pile = hote.querySelector('.marques-d-etat');
    poserLesMarques(hote, [{ ...sonne }, { ...aTerre }], porteur);
    expect(hote.querySelector('canvas')).toBe(toile);
    expect(hote.querySelector('.marques-d-etat')).toBe(pile);
    expect(images).toHaveLength(1);
  });

  it('d’autres marques remplacent les précédentes, une liste vide retire tout', () => {
    ecran(false);
    poserLesMarques(hote, [sonne], porteur);
    poserLesMarques(hote, [aTerre], porteur);
    expect(noms()).toEqual([['À Terre', 'rgb(176, 138, 90)']]);
    expect(hote.querySelectorAll('canvas')).toHaveLength(0);
    poserLesMarques(hote, [saigne], porteur);
    poserLesMarques(hote, [], porteur);
    expect(hote.children).toHaveLength(0);
  });

  it('la boucle s’arrête quand le porteur quitte le document', () => {
    ecran(false);
    poserLesMarques(hote, [sonne], porteur);
    hote.remove();
    images.shift()!(16);
    expect(images).toHaveLength(0);
  });

  it('sous mouvement réduit, chaque visuel est peint une fois, immobile, sans boucle', () => {
    ecran(true);
    poserLesMarques(hote, [sonne, saigne], porteur);
    expect(appels.some((a) => a.startsWith('fill('))).toBe(true);
    expect(images).toHaveLength(0);
    expect(noms()).toHaveLength(2);
  });

  it('les noms de porteurs voisins ne se recouvrent pas : chaque pile passe au-dessus de celles qu’elle couperait, la plus basse et les isolées à leur place ; ceux qui couvriraient la jauge ou le visage d’un voisin se replient (MyEdO/game#7160)', () => {
    ecran(true);
    vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(80);
    vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockReturnValue(14);
    const montees = (...origines: [number, number][]) => {
      const porteurs = origines.map((origine) => ({ hote: document.createElement('div'), origine, echelle: 0.5, tete: porteur.tete }));
      for (const p of porteurs) poserLesMarques(p.hote, [sonne], porteur);
      ecarterLesNoms(porteurs);
      return porteurs.map((p) => {
        const noms = p.hote.querySelector<HTMLElement>('.marques-d-etat')!;
        return noms.classList.contains('serree') ? 'repliés' : -parseFloat(noms.style.marginTop) + 0;
      });
    };
    expect(montees([0, 0], [20, 2])).toEqual([10, 0]);
    expect(montees([0, 0], [40, 2])).toEqual([0, 0]);
    expect(montees([0, 100], [10, 95], [20, 90], [200, 95])).toEqual(['repliés', 'repliés', 0, 0]);
  });

  it('les noms que le bord du champ coupe se voilent, et reviennent entiers (MyEdO/game#7160)', () => {
    ecran(true);
    let voir: (vues: { target: Element; intersectionRatio: number }[]) => void = () => {};
    const guettes = new Set<Element>();
    let racine: unknown;
    vi.stubGlobal('IntersectionObserver', class {
      constructor(f: typeof voir, { root }: { root: unknown }) { voir = f; racine = root; }
      observe(e: Element) { guettes.add(e); }
    });
    poserLesMarques(hote, [sonne], porteur);
    voilerLesNomsCoupes(hote);
    const pile = hote.querySelector('.marques-d-etat')!;
    expect([racine, [...guettes]]).toEqual([hote, [pile]]);
    const coupee = (part: number) => { voir([{ target: pile, intersectionRatio: part }]); return pile.classList.contains('coupee'); };
    expect([coupee(0.4), coupee(1)]).toEqual([true, false]);
  });
});

describe('la densité d’une toile à l’écran', () => {
  it('sans aire, suit la densité de l’écran, 1 sans elle, jusqu’à 2', () => {
    expect([1, 1.5, 2, 3, 0].map((d) => densiteDeLEcran(d))).toEqual([1, 1.5, 2, 2, 1]);
  });

  it('borne une toile de `aire` pixels CSS à 5,65 millions de pixels peints, sans autre borne', () => {
    expect(densiteDeLEcran(2, 1440 * 900)).toBe(2);
    expect(densiteDeLEcran(3, 800 * 600)).toBe(3);
    expect(densiteDeLEcran(2, 1920 * 1080)).toBeCloseTo(Math.sqrt(5.65e6 / (1920 * 1080)), 12);
    expect(densiteDeLEcran(1, 1920 * 1080)).toBe(1);
  });

  it('le poing d’orque s’enfonce jusqu’au sol sans passer dessous, sur qui est debout comme sur qui gît', () => {
    for (const sol of [300, 276]) {
      const d = VISUELS['poing-de-la-waaagh'](200, 300, { ...encre, sens: 1, sol }), bas = Array.from({ length: 30 }, (_, i) => { const { ctx, appels } = toileEnregistree(); d.peindre(ctx, i * 10); return appels.find((q) => q.startsWith('translate')); }).filter((q) => q !== undefined).map((q) => Number(q.match(/-?[\d.]+/g)![1]));
      expect(Math.max(...bas)).toBeLessThan(sol);
      expect(sol - Math.max(...bas)).toBeLessThan(20);
    }
  });
});
