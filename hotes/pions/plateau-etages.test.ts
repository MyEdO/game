// @vitest-environment jsdom
/**
 * Les étages au plateau des pions (MyEdO/game#5217) : ce qui se dresse devant un pion, le vide au bord d'un étage, la
 * brèche entre deux planchers, la paroi qu'on escalade, les montants, et le décor en retrait des buts et des figurines.
 */
import { describe, expect, it } from 'vitest';
import type { CaseEnVue, TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { terrainDeLaScene } from '../../src/hote/projection';
import { emptyScene } from '../../src/noyau';
import { dessinerLePlateau } from './plateau';
import { terrainDeTest } from './plateau.testkit';

const TEINTES: [string, string] = ['#808080', '#606060'];
const sol = (hauteurM = 0): Pick<CaseEnVue, 'terrain' | 'teintes' | 'bati' | 'hauteurM' | 'vue'> => ({ terrain: 'sol', teintes: TEINTES, bati: false, hauteurM, vue: 2 });
/** Un plancher de 20 cm à 4 m au-dessus du sol. */
const plancher = (): CaseEnVue => ({ ...sol(4), priorite: 0, z: 1, piedM: 3.8, appareil: null, pente: null, sous: { ...sol(), priorite: 0, z: 0, piedM: 0, appareil: null, pente: null, sous: null } });

/** Le plateau d'une rangée ou d'un pavé de `w` cases de large. */
function plateau(w: number, cases: Parameters<typeof terrainDeTest>[0]['cases'], reste: Partial<Parameters<typeof terrainDeTest>[0]> = {}) {
  const h = cases.length / w;
  const pose = dessinerLePlateau(terrainDeTest({ w, h, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w, h }, aretes: [], motifs: {}, decors: [], lueurs: [], horsCarte: { sol: null, fonduCases: 6, penombre: '#0f1013' }, cases, ...reste }));
  const vue = document.createElement('div');
  vue.innerHTML = pose.svg;
  return { ...pose, vue };
}
const nombre = (el: Element | null, nom: string) => Number(el?.getAttribute(nom) ?? 0);

describe('ce qui se dresse devant un pion', () => {
  const pose = (hauteurs: number[]) => {
    const p = plateau(2, hauteurs.map((hM) => sol(hM)));
    const devant = (x: number, y: number) => {
      const [px, py] = p.projete(x, y, hauteurs[y * 2 + x]);
      return p.devant!(x, y, 1, 0, { x: px - 30, y: py - 90, largeur: 60, hauteur: 100 });
    };
    return { ...p, devant };
  };

  it('est repris de la pièce du plateau qui le cache, par son id', () => {
    const { devant, vue } = pose([0, 0, 0, 4]);
    const id = /href="#([^"]+)"/.exec(devant(0, 0))![1];
    expect(vue.querySelector(`[id="${id}"] .levee .case`)!.getAttribute('data-cle')).toBe('1,1');
  });

  it('n’est rien au pied d’un sol plat, rien derrière lui, rien qui ne monte plus haut que son pied', () => {
    expect(pose([0, 0, 0, 0]).devant(0, 0)).toBe('');
    expect(pose([4, 0, 0, 0]).devant(1, 1)).toBe('');
    expect(pose([4, 0, 0, 4]).devant(0, 0)).toBe('');
  });
});

describe('la hauteur d’un étage', () => {
  it('éclaire son dessus à mesure qu’il monte', () => {
    const jour = (cle: string, { vue }: ReturnType<typeof plateau>) => nombre(vue.querySelector(`.case[data-cle="${cle}"]`)!.closest('.levee')?.querySelector('.jour') ?? null, 'opacity');
    const p = plateau(3, [sol(0), sol(2), sol(4)]);
    expect(p.vue.querySelectorAll('.jour')).toHaveLength(2);
    expect(jour('2,0', p)).toBeGreaterThan(jour('1,0', p));
  });

  it('borde d’une lèvre claire les seuls côtés d’où l’on tombe', () => {
    const levres = (hauteurs: number[]) => [...plateau(hauteurs.length, hauteurs.map((hM) => sol(hM))).vue.querySelectorAll('.levre')].map((l) => l.getAttribute('d')!.split('M').length - 1);
    expect(levres([0, 4, 0])).toEqual([2]);
    expect(levres([0, 4, 4])).toEqual([1]);
    expect(levres([4, 4, 4])).toEqual([]);
    expect(levres([0, 1, 0])).toEqual([]);
  });

  it('porte son ombre sur les cases plus basses qu’elle, à l’est seulement', () => {
    const ombres = (hauteurs: number[]) => plateau(hauteurs.length, hauteurs.map((hM) => sol(hM))).vue.querySelectorAll('.levee .ombre-portee').length;
    expect(ombres([5, 1])).toBe(1);
    expect(ombres([1, 5])).toBe(0);
    expect(ombres([5, 5])).toBe(0);
  });
});

describe('une brèche entre deux planchers', () => {
  const bouts = (cases: Parameters<typeof plateau>[1]) => plateau(cases.length, cases).vue.querySelectorAll('.bout-rompu').length;

  it('rompt les lames des planchers qu’une case de vide sépare, à la même hauteur', () => {
    expect(bouts([plancher(), sol(), plancher()])).toBeGreaterThan(0);
  });

  it('laisse entier un plancher qui finit sans vis-à-vis, que deux cases séparent, ou qui continue', () => {
    expect(bouts([plancher(), sol(), sol()])).toBe(0);
    expect(bouts([plancher(), sol(), sol(), plancher()])).toBe(0);
    expect(bouts([plancher(), plancher(), plancher()])).toBe(0);
  });

  it('ne se dit pas d’une lèvre : le bout rompu n’en porte pas', () => {
    expect(plateau(3, [plancher(), sol(), plancher()]).vue.querySelector('.levre')).toBeNull();
  });
});

describe('les prises et les appuis d’un étage', () => {
  const arete = (piece: string, escaladee?: true) => ({ cle: '1,0,O,0', cases: [{ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }], milieu: { x: 0.5, y: 0 }, sens: 'y', pied: 0, piece, famille: 'mur', palette: {}, dessin: null, etages: 2, ...(escaladee ? { escaladee } : {}) }) as unknown as TerrainEnVue['aretes'][number];
  const pieces = (a: TerrainEnVue['aretes'][number]) => plateau(2, [sol(), sol(4)], { aretes: [a] }).vue.querySelectorAll('.arete path').length;

  it('un mur qu’on escalade montre ses pierres, plus nombreuses qu’un mur nu', () => {
    expect(pieces(arete('mur', true))).toBeGreaterThan(4 * pieces(arete('mur')));
  });

  it('une échelle reste une échelle quand on l’escalade', () => {
    expect(pieces(arete('echelle', true))).toBe(pieces(arete('echelle')));
  });

  it('un montant se dresse sous son plancher, à sa couleur, et ne cache aucun pion', () => {
    const p = plateau(2, [sol(), sol(), sol(), plancher()], { montants: [{ case: [1, 1, 1], face: { sommets: [[0.6, 0.6, 3.8], [0.6, 0.6, 0]], couleur: '#604020', mur: null } }] });
    expect(p.vue.querySelectorAll('.montant[data-cle="1,1,1"]')).toHaveLength(1);
    const id = p.vue.querySelector('.montant')!.parentElement!.id;
    const [px, py] = p.projete(0, 0, 0);
    expect(p.devant!(0, 0, 1, 0, { x: px - 60, y: py - 200, largeur: 120, hauteur: 220 })).not.toContain(`"#${id}"`);
  });
});

describe('le décor en retrait de ce qui se joue', () => {
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-90 -200 180 220"><path fill="#ff0000" d="M0,0L0,-80"/></svg>';
  const teinte = (p: ReturnType<typeof plateau>) => /fill="#(......)"/.exec([...p.vue.querySelectorAll('defs [id] path')].find((e) => e.getAttribute('d') === 'M0,0L0,-80')!.outerHTML)![1];
  const decor = (ancre: [number, number]) => ({ id: 'epreuve', genre: 'prop', pos: [0, 0, 0], faces: null, piedM: 0, dessin: { svg, miroir: false, ancre } }) as unknown as TerrainEnVue['decors'][number];

  it('ternit et assombrit ses couleurs', () => {
    const [r, v, b] = teinte(plateau(1, [sol()], { decors: [decor([0, 0])] })).match(/../g)!.map((c) => parseInt(c, 16));
    expect(r).toBeLessThan(255);
    expect(v).toBe(b);
    expect(v).toBeGreaterThan(0);
    expect(r).toBeGreaterThan(v);
  });

  it('garde les siennes à un décor vif', () => {
    expect(teinte(plateau(1, [sol()], { decors: [{ ...decor([0, 0]), vif: true }] }))).toBe('ff0000');
  });

  it('laisse un but au sol, sous ce qui s’y dresse', () => {
    const { vue } = plateau(1, [sol()], { decors: [decor([0, 0])], buts: [{ cases: [[0, 0, 0]], camp: null, banniere: null, nom: 'Puits', objets: [] }] });
    expect(vue.querySelector('.but')!.compareDocumentPosition(vue.querySelector('.decor')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(vue.querySelector('.decor')!.compareDocumentPosition(vue.querySelector('.nom-du-but')!) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it('long de plusieurs cases, se découpe en une travée par case : un pion passe devant l’une et derrière l’autre', () => {
    const { vue } = plateau(3, [sol(), sol(), sol()], { decors: [decor([1, 0])] });
    expect(vue.querySelectorAll('.decor[data-cle="epreuve"]')).toHaveLength(3);
  });

  it('posé en long sur un étage, se dessine par-dessus chaque plancher qu’il couvre', () => {
    const { vue } = plateau(1, [sol(4), sol(4)], { decors: [{ ...decor([0, 0.5]), piedM: 4 }] });
    const [travees, cases] = [[...vue.querySelectorAll('.decor')], [...vue.querySelectorAll('.case')]];
    expect(travees).toHaveLength(2);
    expect(cases.every((c) => travees.every((t) => c.compareDocumentPosition(t) & Node.DOCUMENT_POSITION_FOLLOWING))).toBe(true);
  });

  it('noie dans la brume les cases inconnues de la zone jouable, et elles seules', () => {
    expect(plateau(2, [sol(), sol()]).vue.querySelector('.brume')).toBeNull();
    expect(plateau(2, [sol(), null]).vue.querySelector('.brume')!.getAttribute('d')!.split('M')).toHaveLength(2);
  });
});

describe('un décor sous un étage', () => {
  it('se dessine avant le plancher qui le couvre, après ce qui est derrière lui', () => {
    const { vue } = plateau(2, [sol(4), plancher()], { decors: [{ id: 'table', genre: 'prop', nom: null, pos: [1, 0, 0], faces: null, dessin: null, piedM: 0, surplombe: true }] });
    const ordre = [...vue.querySelectorAll('.decor, .levee .case')].map((e) => (e as HTMLElement).dataset.cle);
    expect(ordre).toEqual(['0,0', 'table', '1,0,1']);
  });
});

describe('le dessus d’une case levée hors de la zone jouable', () => {
  const fondus = (hauteurs: number[]) => [...plateau(hauteurs.length, hauteurs.map((hM) => sol(hM)), { zoneJouable: { x: 0, y: 0, w: 1, h: 1 } }).vue.querySelectorAll('.fondu')];
  const parts = (el: Element) => [...el.parentElement!.querySelectorAll(`${el.getAttribute('fill')!.slice(4, -1)} stop`)].map((s) => nombre(s, 'stop-opacity'));

  it('se perd dans la pénombre à mesure qu’il s’éloigne, sans palier d’une case à l’autre', () => {
    const [pres, loin, ...autres] = fondus([3, 4, 5]).map(parts);
    expect(autres).toEqual([]);
    expect(pres).toEqual([...pres].sort((a, b) => a - b));
    expect(loin[0]).toBeCloseTo(pres[2], 2);
    expect(loin[2]).toBeGreaterThan(pres[2]);
  });
});

describe('le pan d’un étage sans plancher', () => {
  const mur = (z?: number) => ({ x: 1, y: 1, side: 'N' as const, ...(z ? { z } : {}), appearance: 'mur-en-pierre' });
  const vide = emptyScene('pan-nu', 3, 3), etage = { z: 1, tiles: vide.layers[0].tiles.map(() => 'vide'), height: vide.layers[0].tiles.map(() => 4) };
  const aretes = (murs: ReturnType<typeof mur>[]) => terrainDeLaScene({ ...vide, layers: [...vide.layers, etage], walls: murs }).aretes;

  it('se voit du sol, et le mur dessous monte jusqu’à son pied', () => {
    const [bas, haut] = aretes([mur(), mur(1)]).sort((a, b) => a.pied - b.pied);
    expect(haut.pied).toBeGreaterThan(bas.pied);
    expect(bas.etages).toBeGreaterThan(1);
    expect(haut.etages).toBe(1);
    expect(aretes([mur()]).map((a) => a.etages)).toEqual([1]);
  });
});
