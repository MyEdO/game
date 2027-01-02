// @vitest-environment jsdom
/**
 * Les toits du plateau des pions (MyEdO/game#6476) : la projection sert chaque nappe de toit montrée avec ses faces et
 * la tuile de couverture de sa matière, et dresse jusqu'à sa hauteur, et jusqu'à l'égout du toit, le mur qu'un toit couvre ; le plateau découpe
 * chaque pan par case, trié après ce que la case porte, couvert de sa tuile posée sur son plan, et empile les pans d'une
 * arête couverte, le mur porteur au-dessus de sa pièce ; un décor qu'un toit gardé couvre ne se montre pas ; seuls les
 * pans tournés vers le regard se peignent.
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../src/data/schemas/catalogue/catalogue';
import { terrainDeLaScene } from '../../src/hote/projection';
import { type PenteEnVue } from '../../src/hote/formesDeLaProjection';
import { buildRoofs, emptyScene, facesDuDecor, murDeLApparence, roofMaterial, type Scene } from '../../src/noyau';
import { melange } from '../kit/peinture';
import { dessinerLePlateau } from './plateau';
import { terrainDeTest } from './plateau.testkit';

/** Les murs qui portent les deux pignons de la masse de `scene`. */
const BOUTS = [1, 5].flatMap((x) => [2, 3].map((y) => ({ x, y, side: 'E' as const })));
/** Une scène de 8 × 6 cases dont une masse de toit à deux pans coiffe les cases x 2 à 5, y 2 à 3, un mur sous chaque bout
 *  (`BOUTS`) ; un mur au nord de la case (2, 2), sous la masse, un autre au nord de la case (0, 5), à ciel ouvert. */
const scene = (): Scene => ({
  ...emptyScene('toits-d-epreuve', 8, 6),
  walls: [{ x: 2, y: 2, side: 'N' }, { x: 0, y: 5, side: 'N' }, ...BOUTS],
  architecture: [{ id: 'corps', storeys: [], facades: [], masses: [{ id: 'nef', z: 0, footprint: [{ x: 2, y: 2, w: 4, h: 2 }], niveaux: 1, profilDuToit: 'gable', ridge: 'x', pitchDeg: 45, material: { id: 'tuile' } }] }],
});

describe('la projection des toits (#6476)', () => {
  const terrain = terrainDeLaScene(scene());

  it('sert chaque nappe de la scène, ses faces et la tuile de couverture de sa matière', () => {
    const nappes = buildRoofs(scene());
    expect(terrain.toits.map((t) => t.cle)).toEqual(nappes.map((r) => r.key));
    terrain.toits.forEach((t, i) => {
      expect(t.faces).toHaveLength(nappes[i].faces.length);
      expect(t.tuile).toBe(roofMaterial(nappes[i].material).motif ?? null);
    });
  });

  it('dresse le mur couvert jusqu’à l’égout de son toit, qu’un socle de relief hausse au-dessus de sa hauteur (MyEdO/game#6515)', () => {
    const { w, h } = scene().dimensions;
    const socle = Array.from({ length: w * h }, (_, k) => (k % w >= 2 && k % w <= 5 && Math.floor(k / w) >= 2 && Math.floor(k / w) <= 3 ? 4 : 0));
    const surLeSocle = terrainDeLaScene({ ...scene(), layers: [{ ...scene().layers[0], height: socle }] });
    const egout = buildRoofs({ ...scene(), layers: [{ ...scene().layers[0], height: socle }] })[0].eaveHeightM;
    expect(surLeSocle.aretes.find((a) => a.cle === '2,2,N,0')?.etages).toBe(Math.round(egout / surLeSocle.metresParCase));
    expect(egout / surLeSocle.metresParCase, 'plus haut que le mur seul').toBeGreaterThan(terrain.aretes.find((a) => a.cle === '2,2,N,0')!.etages);
  });

  it('sert à chaque face de mur de la nappe (le pignon) le dessin de son mur et sa palette, aucun aux autres (MyEdO/game#6515)', () => {
    const nappes = buildRoofs(scene());
    const faces = nappes.flatMap((r) => r.faces);
    expect(faces.some((f) => f.material.domain === 'structure'), 'un pignon').toBe(true);
    expect(terrain.toits.flatMap((t) => t.faces.map((f) => f.mur)))
      .toEqual(faces.map((f) => (f.material.domain === 'structure' ? murDeLApparence(f.material.id) : null)));
  });

  it('dresse sur plusieurs pans le mur que le toit couvre, sur un seul celui qui est à ciel ouvert', () => {
    const etages = Object.fromEntries(terrain.aretes.map((a) => [a.cle, a.etages]));
    expect(etages['2,2,N,0']).toBeGreaterThan(1);
    expect(etages['0,5,N,0']).toBe(1);
  });

  it('ne dresse aucun mur au-dessus d’une brèche, sous un toit comme à ciel ouvert (MyEdO/game#5217)', () => {
    const { x, y, side } = { x: 2, y: 2, side: 'N' as const };
    const breche = terrainDeLaScene({ ...scene(), walls: scene().walls!.map((m) => (m.x === x && m.y === y && m.side === side ? { ...m, structure: 'mur-en-pierre' } : m)), flags: { [`__struct_down_${x}_${y}_${side}_0`]: true } });
    expect(breche.aretes.find((a) => a.cle === '2,2,N,0')).toMatchObject({ piece: 'breche', etages: 1 });
  });
});

describe('le dessin des toits (#6476)', () => {
  const tuile = '<rect class="tuile-d-epreuve" width="64" height="64" fill="var(--teinte)"/>';
  const sol = { terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM: 0, vue: 2 as const };
  const el = document.createElement('div');
  el.innerHTML = dessinerLePlateau(terrainDeTest({
    w: 2, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, motifs: {}, horsCarte: { sol: null, fonduCases: 4, penombre: '#000000' }, lueurs: [], aretes: [],
    cases: [sol, sol],
    decors: [{ id: 'dessous', genre: 'prop', nom: null, pos: [0, 0, 0], faces: null, dessin: null, piedM: 0 }],
    toits: [{ cle: 'nappe', tuile, vue: 2, faces: [
      { sommets: [[-0.5, -0.5, 4], [1.5, -0.5, 4], [1.5, 0.5, 2], [-0.5, 0.5, 2]], couleur: '#6b4a3a', mur: null },
      { sommets: [[-0.5, -0.5, 4], [-0.5, 0.5, 2], [-0.5, 0.5, 0], [-0.5, -0.5, 0]], couleur: '#c9b28a', mur: null },
      { sommets: [[-0.5, 0.5, 2], [1.5, 0.5, 2], [1.5, 0.5, 1.8], [-0.5, 0.5, 1.8]], couleur: '#3a2a20', mur: null },
    ] }],
  })).svg;
  const morceaux = [...el.querySelectorAll('.toit')];

  it('découpe le pan par case, couvert de sa tuile, et les faces debout case par case le long de leur côté : le pignon d’une case en un morceau, la rive de deux cases en deux, chacun à la profondeur de sa case', () => {
    expect(morceaux).toHaveLength(5);
    const debout = morceaux.filter((m) => /^#/.test(m.getAttribute('fill')!));
    expect(debout).toHaveLength(3);
    const pans = morceaux.filter((m) => !debout.includes(m));
    const [pignon, ...rive] = debout;
    expect(morceaux.indexOf(pignon)).toBe(0);
    const xs = (m: Element) => [...m.getAttribute('d')!.matchAll(/(-?[\d.]+),-?[\d.]+/g)].map((c) => Number(c[1]));
    expect(Math.max(...xs(rive[0]))).toBeCloseTo(Math.min(...xs(rive[1])), 3);
    expect(morceaux.indexOf(rive[0])).toBeLessThan(morceaux.indexOf(rive[1]));
    const motif = new Set(pans.map((p) => p.getAttribute('fill')));
    expect(motif.size).toBe(1);
    const pattern = el.querySelector([...motif][0]!.slice(4, -1))!;
    expect(pattern.tagName).toBe('pattern');
    expect(el.querySelector(`${pattern.querySelector('use')!.getAttribute('href')} .tuile-d-epreuve`)).not.toBeNull();
  });

  it('pose le pan de la case après ce qu’elle porte', () => {
    const ordre = [...el.querySelectorAll('.decor, .toit')];
    expect(ordre.indexOf(el.querySelector('.decor')!)).toBeLessThan(ordre.indexOf(morceaux.find((m) => m.getAttribute('fill')!.startsWith('url'))!));
  });

  it('pose la tuile faîtage en haut : le bord gauche de la tuile descend la pente vers l’égout, plus bas à l’écran', () => {
    const pattern = el.querySelector(morceaux.find((m) => m.getAttribute('fill')!.startsWith('url'))!.getAttribute('fill')!.slice(4, -1))!;
    const [, , , vy] = /matrix\(([^)]+)\)/.exec(pattern.getAttribute('patternTransform')!)![1].split(' ').map(Number);
    expect(vy).toBeGreaterThan(0);
  });
});

describe('une arête couverte (#6476)', () => {
  it('empile ses pans, sa pièce au pied et le mur qui la porte au-dessus, chacun d’un côté de case plus haut', () => {
    const svg = (classe: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-40 -120 80 140"><path class="${classe}" d="M-23,-11L23,11"/></svg>`;
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({
      w: 2, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, motifs: {}, horsCarte: { sol: null, fonduCases: 4, penombre: '#000000' }, lueurs: [], decors: [],
      cases: Array.from({ length: 2 }, () => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM: 0, vue: 2 as const })),
      aretes: [{ cle: 'couverte', cases: [], milieu: { x: 1, y: -0.5 }, sens: { x: 1, y: 0 }, pied: 0, piece: 'porte-fermee', famille: 'colombage', palette: {}, dessin: { piece: svg('porte-d-epreuve'), mur: svg('mur-d-epreuve') }, etages: 2 }],
    })).svg;
    const pans = [...el.querySelectorAll('.arete[data-cle="couverte"] > g')];
    expect(pans.map((g) => el.querySelector(`${g.querySelector('use')!.getAttribute('href')} path`)!.getAttribute('class'))).toEqual(['porte-d-epreuve', 'mur-d-epreuve']);
    const hauteur = (g: Element) => Number(/translate\([\d.-]+,([\d.-]+)\)/.exec(g.getAttribute('transform')!)![1]);
    expect(hauteur(pans[0]) - hauteur(pans[1])).toBeCloseTo(40, 3);
  });

  it('dresse d’un seul tenant sur toute sa hauteur une pièce sans mur qui la porte, son pied sur l’arête (#6529)', () => {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-40 -120 80 140"><path class="herse-d-epreuve" d="M-23,-11L23,11"/></svg>`;
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({
      w: 2, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, motifs: {}, horsCarte: { sol: null, fonduCases: 4, penombre: '#000000' }, lueurs: [], decors: [],
      cases: Array.from({ length: 2 }, () => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM: 0, vue: 2 as const })),
      aretes: [{ cle: 'emplie', cases: [], milieu: { x: 1, y: -0.5 }, sens: { x: 1, y: 0 }, pied: 0, piece: 'porte-ouverte', famille: 'colombage', palette: {}, dessin: { piece: svg, mur: null }, etages: 2 }],
    })).svg;
    const pans = [...el.querySelectorAll('.arete[data-cle="emplie"] > g')];
    expect(pans).toHaveLength(1);
    const [a, b, c, d] = /matrix\(([^)]+)\)/.exec(pans[0].getAttribute('transform')!)![1].split(',').map(Number);
    const dresse = (x: number, y: number) => [a * x + c * y, b * x + d * y];
    expect(dresse(23, 11.5), 'le pied reste sur l’arête').toEqual([23, 11.5]);
    expect(dresse(0, -57.5), 'le haut du pan monte de deux pans').toEqual([0, -115]);
  });
});

describe('deux plateaux d’une même page (MyEdO/game#5215)', () => {
  const definitions = (tuile: string, couleur: string, bas: number, h: number) => {
    const sol = { terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM: 0, vue: 2 as const };
    const pente: PenteEnVue = { marches: false, faces: [[[-0.5, -0.5, 2], [0.5, -0.5, 2], [0.5, 0.5, bas], [-0.5, 0.5, bas]]], bords: { N: [[0, 2], [1, 2]], E: [[0, 2], [1, bas]], S: [[0, bas], [1, bas]], O: [[0, bas], [1, 2]] } };
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({
      w: 2, h, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h }, motifs: { sol: { dessus: '<rect class="sol-d-epreuve"/>' } }, horsCarte: { sol: null, fonduCases: 4, penombre: '#000000' }, lueurs: [], aretes: [], decors: [],
      cases: Array.from({ length: 2 * h }, (_, i) => (i === 0 ? { ...sol, hauteurM: 1, pente } : sol)),
      toits: [{ cle: 'nappe', tuile, vue: 2, faces: [
        { sommets: [[-0.5, -0.5, 4], [1.5, -0.5, 4], [1.5, 0.5, 2], [-0.5, 0.5, 2]], couleur, mur: null },
        { sommets: [[-0.5, -0.5, 4], [-0.5, 0.5, 2], [-0.5, 0.5, 0], [-0.5, -0.5, 0]], couleur, mur: { svg: `<svg viewBox="-40 -120 80 140"><path fill="${couleur}"/></svg>`, palette: {} } },
      ] }],
    })).svg;
    return new Map([...el.querySelectorAll('[id]')].map((d) => [d.id, d.outerHTML]));
  };

  it('une définition de même id y est la même : deux nappes de même clé et de matières différentes ne partagent ni motif de pan, ni motif de mur', () => {
    const [ardoise, chaume] = [definitions('<rect class="ardoise"/>', '#3d4852', 0, 1), definitions('<rect class="chaume"/>', '#b89a4a', 1, 2)];
    const genres = (defs: Map<string, string>) => new Set([...defs.keys()].map((id) => id.split('-')[1]));
    expect([...genres(ardoise)]).toEqual(expect.arrayContaining(['pan', 'mur', 'pavage', 'pente']));
    expect([...ardoise].filter(([id, def]) => chaume.has(id) && chaume.get(id) !== def).map(([id]) => id)).toEqual([]);
  });
});

describe('ce qu’un toit gardé couvre (MyEdO/game#6522)', () => {
  const decor = collectionDuCatalogue('props', catalogueDuProcessus())[0].id;
  const avecDecors = (): Scene => ({
    ...scene(),
    entities: [
      { id: 'sous-le-toit', kind: 'prop', decor: { id: decor }, pos: { x: 3, y: 2 } },
      { id: 'a-ciel-ouvert', kind: 'prop', decor: { id: decor }, pos: { x: 0, y: 0 } },
    ],
  });

  it('ne montre pas le décor posé sous un toit que le regard ne lève pas : le toit le cache', () => {
    expect(terrainDeLaScene(avecDecors()).decors.map((d) => d.id)).toEqual(['a-ciel-ouvert']);
  });
});

describe('les pans que le regard voit (MyEdO/game#6515)', () => {
  it('ne couvre de sa tuile que les pans tournés vers le regard : les pans qui lui font face couvrent celui qu’il voit par-dessous', () => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeLaScene(scene())).svg;
    const couverts = [...el.querySelectorAll('path.toit')].filter((p) => p.getAttribute('fill')?.startsWith('url(#plateau-pan-')).map((p) => p.getAttribute('data-cle'));
    expect(new Set(couverts)).toEqual(new Set(['roof:corps:nef:s-0']));
  });
});

describe('le pignon porte le dessin du mur qu’il prolonge (MyEdO/game#6515)', () => {
  const pierre = '<svg viewBox="-40 -120 80 140"><rect class="pierre-d-epreuve" x="-23" y="-69" width="46" height="80" fill="var(--corps)"/></svg>';
  const sol = { terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM: 0, vue: 2 as const };
  const mur = { svg: pierre, palette: { corps: '#8a8478' } };
  const lePlongY = { sommets: [[-0.5, -0.5, 4], [-0.5, 0.5, 2], [-0.5, 0.5, 0], [-0.5, -0.5, 0]] as [number, number, number][], couleur: '#c9b28a', mur };
  const lePlongX = { sommets: [[-0.5, 0.5, 0], [1.5, 0.5, 0], [1.5, 0.5, 2], [-0.5, 0.5, 2]] as [number, number, number][], couleur: '#c9b28a', mur };
  const plateauDe = (...faces: (typeof lePlongY)[]) => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({
      w: 2, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, motifs: {}, horsCarte: { sol: null, fonduCases: 4, penombre: '#000000' }, lueurs: [], aretes: [], decors: [],
      cases: [sol, sol],
      toits: [{ cle: 'nappe', tuile: null, vue: 2, faces }],
    })).svg;
    return { el, morceaux: [...el.querySelectorAll('.toit')] };
  };

  it('le peint du dessin, teint de la palette de son apparence, un étage d’arête par rangée', () => {
    const { el, morceaux } = plateauDe(lePlongY, lePlongX);
    expect(morceaux.length).toBeGreaterThanOrEqual(2);
    for (const morceau of morceaux) {
      const pattern = el.querySelector(morceau.getAttribute('fill')!.slice(4, -1))!;
      expect(pattern.tagName).toBe('pattern');
      expect(pattern.querySelector('g')!.getAttribute('style')).toBe('--corps:#8a8478');
      expect(el.querySelector(`${pattern.querySelector('use')!.getAttribute('href')} .pierre-d-epreuve`)).not.toBeNull();
      const [, , vx, vy] = /matrix\(([^)]+)\)/.exec(pattern.getAttribute('patternTransform')!)![1].split(' ').map(Number);
      expect([vx, vy < 0]).toEqual([0, true]);
    }
  });

  it('à l’ombre le long de l’axe y de la grille, éclairé le long de l’axe x, comme les arêtes de son mur', () => {
    const filtres = (face: typeof lePlongY) => {
      const { el, morceaux } = plateauDe(face);
      return new Set(morceaux.map((m) => el.querySelector(`${m.getAttribute('fill')!.slice(4, -1)} > g`)!.getAttribute('filter')));
    };
    expect(filtres(lePlongY)).toEqual(new Set(['url(#plateau-ombre)']));
    expect(filtres(lePlongX)).toEqual(new Set([null]));
  });
});

describe('ce qui se dresse au bord d’un toit (MyEdO/game#5215)', () => {
  const cat = catalogueDuProcessus();
  const egout = buildRoofs(scene())[0].eaveHeightM;
  const decor = collectionDuCatalogue('props', cat).find((p) => facesDuDecor(p.id, { ancre: { x: 0, y: 0 }, facing: 'S', baseHeightM: 0 }, 2, cat)?.every((f) => f.poly.every((q) => q.h < egout / 2)))!.id;
  /** Les morceaux de toit peints après le décor posé au sud de l'égout, sur un sol haut de `solM`, qui coupent sa verticale. */
  const parDessus = (solM: number) => {
    const base = scene();
    const { w, h } = base.dimensions;
    const terrain = terrainDeLaScene({
      ...base, layers: [{ ...base.layers[0], height: Array.from({ length: w * h }, (_, i) => (i === 4 * w + 3 ? solM : 0)) }],
      entities: [{ id: 'au-bord', kind: 'prop', decor: { id: decor }, pos: { x: 3, y: 4 } }],
    });
    const plateau = dessinerLePlateau(terrain);
    const el = document.createElement('div');
    el.innerHTML = plateau.svg;
    const [verticale] = plateau.projete(3, 4, 0);
    const ordre = [...el.querySelectorAll('.decor, .toit')];
    return ordre.slice(ordre.indexOf(el.querySelector('.decor[data-cle="au-bord"]')!) + 1).filter((m) => {
      const xs = [...m.getAttribute('d')!.matchAll(/(-?[\d.]+),-?[\d.]+/g)].map((c) => Number(c[1]));
      return Math.min(...xs) < verticale - 1 && Math.max(...xs) > verticale + 1;
    });
  };

  it('passe sous le débord s’il est plus bas que lui', () => {
    expect(parDessus(0).length).toBeGreaterThan(0);
  });

  it('passe tout entier devant le débord s’il se dresse devant l’égout et plus haut que lui', () => {
    expect(parDessus(egout - 0.1)).toEqual([]);
  });
});

describe('le toit vu de côté (MyEdO/game#5215)', () => {
  const dessine = (walls: Scene['walls']) => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeLaScene({ ...scene(), walls })).svg;
    return el;
  };
  const clos = dessine(scene().walls);
  const halle = dessine([]);
  const xs = (m: Element) => [...m.getAttribute('d')!.matchAll(/(-?[\d.]+),-?[\d.]+/g)].map((c) => Number(c[1]));

  it('montre la charpente sous le pan que le regard voit par-dessous, derrière les pans tournés vers lui', () => {
    const ordre = [...clos.querySelectorAll('.toit')];
    const dessous = ordre.filter((m) => m.classList.contains('sous-face'));
    expect(new Set(dessous.map((m) => m.getAttribute('data-cle')))).toEqual(new Set(['roof:corps:nef:n-0']));
    expect(clos.querySelector(`${dessous[0].getAttribute('fill')!.slice(4, -1)} .chevrons`)).not.toBeNull();
    const pans = ordre.filter((m) => m.getAttribute('fill')!.startsWith('url(#plateau-pan-'));
    expect(ordre.indexOf(dessous[dessous.length - 1])).toBeLessThan(ordre.indexOf(pans[pans.length - 1]));
  });

  it('dresse une ferme au bout ouvert tourné vers le regard ; un pignon clos n’en a pas', () => {
    expect(clos.querySelectorAll('.ferme')).toHaveLength(0);
    const ferme = [...halle.querySelectorAll('.ferme')];
    expect(ferme.length).toBeGreaterThan(0);
    const pans = [...halle.querySelectorAll('.toit:not(.ferme)')].flatMap(xs);
    expect(Math.min(...ferme.flatMap(xs)), 'au bout est, pas au bout ouest').toBeGreaterThan((Math.min(...pans) + Math.max(...pans)) / 2);
  });

  it('laisse ouvert, sous sa ferme, le bout qu’aucun mur ne porte d’un corps muré ailleurs', () => {
    const ouvertALEst = dessine(scene().walls!.filter((w) => w.side !== 'E' || w.x !== 5));
    const pignons = (el: Element) => new Set([...el.querySelectorAll('.toit[data-cle*="pignon"]')].map((m) => m.getAttribute('data-cle'))).size;
    expect([pignons(clos), pignons(ouvertALEst)]).toEqual([2, 1]);
    expect(ouvertALEst.querySelectorAll('.ferme').length).toBeGreaterThan(0);
  });

  it('peint chaque pièce de la ferme par-dessus l’ombre du comble, au travers de laquelle le dedans se voit', () => {
    const large = scene();
    large.walls = [];
    large.architecture![0].masses[0].footprint = [{ x: 2, y: 0, w: 4, h: 6 }];
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeLaScene(large)).svg;
    const milieu = (m: Element) => { const l = xs(m); return (Math.min(...l) + Math.max(...l)) / 2; };
    const ferme = [...el.querySelectorAll('.ferme')];
    const ombres = ferme.filter((m) => m.classList.contains('ombre'));
    expect(ombres.length).toBeGreaterThan(4);
    for (const ombre of ombres) {
      expect(ombre.getAttribute('fill')).toMatch(/^#[0-9a-f]{8}$/);
      const [g, d] = [Math.min(...xs(ombre)), Math.max(...xs(ombre))];
      const dessous = ferme.slice(0, ferme.indexOf(ombre)).filter((m) => !m.classList.contains('ombre') && milieu(m) > g && milieu(m) < d);
      expect(dessous.map((m) => m.getAttribute('d'))).toEqual([]);
    }
  });

  it('peint le pignon après le mur qu’il prolonge, dont il couvre la tranche', () => {
    const ordre = [...dessine([{ x: 5, y: 2, side: 'E' }, { x: 5, y: 3, side: 'E' }]).querySelectorAll('.arete, .toit[data-cle*="pignon"]')];
    const rangs = (selecteur: string) => ordre.flatMap((m, i) => (m.matches(selecteur) ? [i] : []));
    for (const y of [2, 3]) expect(rangs('.toit').filter((i) => i > rangs(`.arete[data-cle="5,${y},E,0"]`)[0]).length, `au-dessus de la case (5, ${y})`).toBeGreaterThanOrEqual(4 - y);
  });

  it('tient pour clos le pignon d’un mur sans dessin, et le peint de sa matière', () => {
    const terrain = terrainDeLaScene(scene());
    const pignon = terrain.toits.flatMap((n) => n.faces).find((f) => f.mur)!;
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau({ ...terrain, toits: terrain.toits.map((n) => ({ ...n, faces: n.faces.map((f) => ({ ...f, mur: null })) })) }).svg;
    expect(el.querySelectorAll('.ferme')).toHaveLength(0);
    const teintes = new Set([...el.querySelectorAll('.toit[data-cle*="pignon"]')].map((m) => m.getAttribute('fill')));
    expect(teintes).toEqual(new Set([melange(pignon.couleur, '#000000', 0.56)]));
  });
});
