// @vitest-environment jsdom
/**
 * La pierre bâtie du plateau des pions (MyEdO/game#6518) : la projection sert les crêtes des façades couronnées de la
 * scène (`cretesDesFacades`, MyEdO/game#6529) et l'appareil des flancs de chaque case, celui de l'apparence de la crête
 * qu'elle maçonne, celui que nomme son terrain ou celui du bloc plein qu'elle coiffe ; le plateau dresse les merlons sur les arêtes couronnées d'un bloc, en
 * volumes fermés (MyEdO/game#6528),
 * couvre ses flancs des assises de sa pierre et son dessus de son dallage, garde la maçonnerie au-dessus d'un passage
 * et assombrit sans transparence ce qui se dresse hors de la zone jouable.
 */
import { METRES_PER_LEVEL } from '../../src/noyau/monde/relief';
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import { cleDeLaCase } from '../../src/hote/figurinesEnVue';
import { terrainDeLaScene } from '../../src/hote/projection';
import { type AppareilEnVue, type TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { capsSolid, DECK_THICKNESS_M, emptyScene, type Scene } from '../../src/noyau';
import { canonEdge } from '../../src/noyau/monde/scene';
import { dessinerLePlateau } from './plateau';
import { terrainDeTest } from './plateau.testkit';

/** Une apparence à couronne et à assises du catalogue, et un terrain qui nomme l'appareil de ses flancs. */
const crenelable = () => catalogueDuProcessus()['structureAppearance.json'].find((a) => a.parapet && a.detail?.courses)!;
const terrainAppareille = () => catalogueDuProcessus()['terrains.json'].find((t) => t.appareil)!;

/** Le premier terrain à bloc plein du catalogue (`TerrainDef.solidHeightM`). */
const plein = () => catalogueDuProcessus()['terrains.json'].find((t) => t.solidHeightM !== undefined)!;

type Cote = 'N' | 'E' | 'S' | 'O';
const PAS: Record<Cote, [number, number]> = { N: [0, -1], E: [1, 0], S: [0, 1], O: [-1, 0] };
type Arete = { x: number; y: number; side: 'N' | 'E'; z: number };

/** Les côtés des cases `cases` qui ne bordent aucune de `voisines`, à l'étage `z`, en arêtes canoniques (`canonEdge`). */
const pourtour = (cases: readonly [number, number][], z: number, voisines = cases): Arete[] => cases.flatMap(([x, y]) => (Object.keys(PAS) as Cote[])
  .filter((side) => !voisines.some(([a, b]) => a === x + PAS[side][0] && b === y + PAS[side][1])).map((side) => ({ ...canonEdge(x, y, side), z })));

/** `s` et un corps d'ouvrage dont une façade de l'apparence `apparence` couronne les arêtes `edges`, et dont l'étage z de
 *  chaque entrée de `etages` a une partie sur chacune de ses cases. */
const ouvrage = (s: Scene, apparence: string, edges: Arete[], etages: { z: number; cases: [number, number][] }[] = []): Scene => ({
  ...s,
  architecture: [{
    id: 'ouvrage',
    storeys: etages.map(({ z, cases }) => ({ id: `z${z}`, z, parts: cases.map(([x, y], i) => ({ id: `partie-${i + 1}`, foot: { x, y, w: 1, h: 1 } })), roomZoneIds: [] })),
    facades: [{ id: 'couronne', z: 0, appearance: apparence, edges }],
    masses: [],
  }],
});

/** Le bloc de 2 × 2 cases de `scene`. */
const BLOC: [number, number][] = [[1, 1], [2, 1], [1, 2], [2, 2]];

/** Une scène de 6 × 5 cases : un bloc de 2 × 2 cases en (1, 1), levé de 4 m, que couronne sur son périmètre une façade
 *  de `apparence` s'il y en a une ; une case levée de 4 m en (4, 3), sans couronne ; le bloc et la case au terrain
 *  `terrain` s'il est dit. */
function scene(apparence: string | null, terrain?: string): Scene {
  const vide = emptyScene('pierre-d-epreuve', 6, 5);
  const bloc = BLOC.map(([x, y]) => y * 6 + x);
  const seule = 3 * 6 + 4;
  const levee = {
    ...vide,
    layers: vide.layers.map((l) => ({
      ...l,
      tiles: l.tiles.map((t, i) => ((bloc.includes(i) || i === seule) && terrain ? terrain : t)),
      height: l.tiles.map((_, i) => (bloc.includes(i) || i === seule ? 4 : 0)),
    })),
  };
  return apparence ? ouvrage(levee, apparence, pourtour(BLOC, 0)) : levee;
}

const dessine = (s: Scene) => {
  const el = document.createElement('div');
  el.innerHTML = dessinerLePlateau(terrainDeLaScene(s)).svg;
  return el;
};

describe('la couronne d’un bloc (#6518, #6529)', () => {
  const apparence = crenelable();
  const el = dessine(scene(apparence.id));
  const cotes = (plateau: Element) => [...plateau.querySelectorAll('.crete')].map((g) => `${g.getAttribute('data-cle')}/${g.getAttribute('data-cote')}`).sort();
  const perimetre = [
    `${cleDeLaCase(1, 1, 0)}/N`, `${cleDeLaCase(1, 1, 0)}/O`, `${cleDeLaCase(2, 1, 0)}/N`, `${cleDeLaCase(2, 1, 0)}/E`,
    `${cleDeLaCase(1, 2, 0)}/S`, `${cleDeLaCase(1, 2, 0)}/O`, `${cleDeLaCase(2, 2, 0)}/S`, `${cleDeLaCase(2, 2, 0)}/E`,
  ].sort();

  it('dresse une crête sur chaque arête couronnée du périmètre du bloc, aucune entre deux de ses cases', () => {
    expect(cotes(el)).toEqual(perimetre);
  });

  it('dresse les mêmes crêtes sur un bloc plein, où l’on ne marche pas', () => {
    expect(cotes(dessine(scene(apparence.id, plein().id)))).toEqual(perimetre);
  });

  it('sert à chaque crête les faces fermées de sa couronne, côté case, sans épaisseur à redresser', () => {
    const vue = terrainDeLaScene(scene(apparence.id));
    const crete = vue.cretes.find((c) => c.case[0] === 2 && c.case[1] === 2 && c.cote === 'S')!;
    expect(new Set(crete.faces.map((f) => f.piece))).toEqual(new Set(['parapet', 'bande', 'arase', 'merlon']));
    const ys = crete.faces.filter((f) => f.piece !== 'bande').flatMap((f) => f.sommets.map(([, y]) => y));
    expect(Math.max(...ys), 'affleure le bord sud de la case').toBeCloseTo(2.5, 9);
    expect(Math.min(...ys), 'épaisse du parapet, vers la case').toBeCloseTo(2.5 - apparence.parapet!.epaisseurM / vue.metresParCase, 9);
  });

  it('cerne l’appui d’un créneau coupé par une limite de case comme un seul appui, sans trait à la coupe', () => {
    const appui = (x0: number, x1: number): TerrainEnVue['cretes'][number]['faces'][number] => ({ piece: 'arase', couleur: '#808080', mur: null, sommets: [[x0, 0.3, 4.5], [x0, 0.5, 4.5], [x1, 0.5, 4.5], [x1, 0.3, 4.5]] });
    const plateau = document.createElement('div');
    plateau.innerHTML = dessinerLePlateau(terrainDeTest({
      w: 3, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 3, h: 1 }, motifs: {}, horsCarte: { sol: null, fonduCases: 4, penombre: '#000000' }, lueurs: [], aretes: [], decors: [],
      cases: [0, 1, 2].map(() => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM: 4, vue: 2 as const })),
      cretes: [{ case: [0, 0, 0], cote: 'S', appareil: null, faces: [appui(0.2, 0.5)] }, { case: [1, 0, 0], cote: 'S', appareil: null, faces: [appui(0.5, 0.8)] }, { case: [2, 0, 0], cote: 'S', appareil: null, faces: [appui(1.7, 2.3)] }],
    })).svg;
    const cotesCernes = (x: number) => [...plateau.querySelectorAll(`.crete[data-cle="${cleDeLaCase(x, 0, 0)}"] > .arase[data-ton="dessus"] > .cerne`)].map((c) => c.getAttribute('d')!.split('M').length - 1);
    expect(cotesCernes(0), 'la moitié de l’appui, cernée de trois côtés').toEqual([3]);
    expect(cotesCernes(1)).toEqual([3]);
    expect(cotesCernes(2), 'un appui entier dans sa case, cerné de ses quatre côtés').toEqual([4]);
  });

  it('dresse sa crête à la tour sur ses façades au-dessus de la courtine voisine, au-dessus de la tour, aucune à la courtine contre la tour', () => {
    const base = scene(null);
    const leve = { ...base, layers: base.layers.map((l) => ({ ...l, height: l.height!.map((h, i) => (i === 7 ? 8 : h)) })) };
    const vue = terrainDeLaScene(ouvrage(leve, apparence.id, [...pourtour(BLOC, 0), ...pourtour([[1, 1]], 0).filter((a) => (a.x === 1 && a.side === 'E') || a.y === 2)]));
    const cotes = (x: number, y: number) => vue.cretes.filter((c) => c.case[0] === x && c.case[1] === y).map((c) => c.cote).sort();
    expect(cotes(1, 1)).toEqual(['E', 'N', 'O', 'S']);
    expect(cotes(2, 1)).toEqual(['E', 'N']);
    expect(cotes(1, 2)).toEqual(['O', 'S']);
  });

  it('pose la crête d’une case après son bloc', () => {
    const ordre = [...el.querySelectorAll('.bloc, .crete')];
    const cle = cleDeLaCase(2, 2, 0);
    expect(ordre.indexOf(el.querySelector(`.bloc[data-cle="${cle}"]`)!)).toBeLessThan(ordre.indexOf(el.querySelector(`.crete[data-cle="${cle}"]`)!));
  });

  it('assoit la crête d’un bloc plein couronné sur son dessus, la hauteur de son bloc comprise', () => {
    const bloc = plein();
    const vue = terrainDeLaScene(ouvrage(scene(null, bloc.id), apparence.id, pourtour([[4, 3]], 0)));
    const dessus = vue.cases[3 * 6 + 4]!.hauteurM;
    expect(dessus).toBe(4 + bloc.solidHeightM!);
    expect(vue.cretes).toHaveLength(4);
    for (const crete of vue.cretes) expect(Math.min(...crete.faces.flatMap((f) => f.sommets.map(([, , hM]) => hM)))).toBe(dessus);
  });

  it('ne dresse aucun merlon sur un bloc sans façade couronnée', () => {
    const nu = dessine(scene(null));
    expect(nu.querySelectorAll('.bloc').length).toBeGreaterThan(0);
    expect(nu.querySelectorAll('.crete, .merlon')).toHaveLength(0);
  });
});

describe('l’appareil d’un flanc de pierre (#6518)', () => {
  it('sert à une case l’appareil de l’apparence de la crête qu’elle maçonne, à une case nue celui que nomme son terrain, aucun sinon', () => {
    const apparence = crenelable();
    const terrain = terrainAppareille();
    const vue = terrainDeLaScene(scene(apparence.id, terrain.id));
    expect(vue.cases[7]!.appareil).toBe(apparence.id);
    expect(vue.cases[3 * 6 + 4]!.appareil).toBe(terrain.appareil!.id);
    expect(vue.cases[0]!.appareil).toBeNull();
    expect(vue.appareils[apparence.id]).toEqual({ ...apparence.detail!.courses, face: apparence.face });
    expect(terrainDeLaScene(scene(null)).cases[3 * 6 + 4]!.appareil).toBeNull();
  });

  it('sert à toute case d’un ouvrage couronné l’appareil de sa crête, bordée par elle ou non', () => {
    const apparence = crenelable();
    const nord = pourtour(BLOC, 0).filter((e) => e.side === 'N' && e.y === 1);
    const vue = terrainDeLaScene(ouvrage(scene(null), apparence.id, nord, [{ z: 0, cases: BLOC }]));
    expect(BLOC.map(([x, y]) => vue.cases[y * 6 + x]!.appareil)).toEqual(BLOC.map(() => apparence.id));
    expect(vue.cases[3 * 6 + 4]!.appareil, 'hors de l’ouvrage').toBe(terrainDeLaScene(scene(null)).cases[3 * 6 + 4]!.appareil);
  });

  it('sert au plancher qui coiffe un bloc plein l’appareil du terrain de ce bloc', () => {
    const mur = catalogueDuProcessus()['terrains.json'].find((x) => x.solidHeightM !== undefined && x.appareil)!;
    const vide = emptyScene('plancher-sur-un-mur', 2, 1);
    const [sol] = vide.layers;
    const coiffee = (dessous: string): Scene => ({ ...vide, layers: [{ ...sol, tiles: [dessous, sol.tiles[1]] }, { ...sol, z: 1, tiles: ['plancher', 'vide'], height: [mur.solidHeightM!, 0] }] });
    expect(capsSolid(coiffee(mur.id), 0, 0, 1), 'prémisse').toBe(true);
    expect(terrainDeLaScene(coiffee(mur.id)).cases[0]).toMatchObject({ terrain: 'plancher', appareil: mur.appareil!.id, dalle: false });
    expect(dessine(coiffee(mur.id)).querySelectorAll('pattern.appareil[data-axe="dessus"]'), 'son dessus garde ses planches').toHaveLength(0);
    expect(terrainDeLaScene(coiffee(sol.tiles[0])).cases[0]!.appareil, 'sur un sol nu').toBeNull();
  });

  const appareil: AppareilEnVue = { hauteurM: 0.5, joint: '#101010', jointW: 0.04, stagger: 0.5, blockWM: [0.5, 1], face: '#808080' };
  const cases = (nom: string | null) => [0, 4].map((hauteurM) => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM, vue: 2 as const, appareil: nom }));
  const plateau = (nom: string | null) => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({
      w: 2, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, motifs: {}, horsCarte: { sol: null, fonduCases: 4, penombre: '#000000' }, lueurs: [], aretes: [], decors: [],
      cases: cases(nom), appareils: { pierre: appareil },
    })).svg;
    return el;
  };

  it('couvre les deux flancs d’un bloc appareillé d’un motif d’assises par axe, à la face et au joint de sa pierre', () => {
    const el = plateau('pierre');
    const pans = [...el.querySelectorAll('.bloc .appareille')];
    expect(pans).toHaveLength(2);
    const motifs = pans.map((p) => el.querySelector(p.getAttribute('fill')!.slice(4, -1))!);
    expect(motifs.map((m) => m.tagName)).toEqual(['pattern', 'pattern']);
    expect(motifs.map((m) => m.getAttribute('data-axe')).sort()).toEqual(['x', 'y']);
    for (const motif of motifs) {
      expect(motif.querySelector('.face')!.getAttribute('fill')).toBe(appareil.face);
      const joints = motif.querySelector('.joints')!;
      expect(joints.getAttribute('stroke')).toBe(appareil.joint);
      expect(Number(joints.getAttribute('stroke-width'))).toBeCloseTo(appareil.jointW * 100, 3);
      expect(motif.querySelector('.ombre')!.getAttribute('opacity'), 'à l’ombre de son axe (#6531)').toBe(motif.getAttribute('data-axe') === 'x' ? '0.28' : '0.56');
      const assises = new Set([...motif.querySelectorAll('rect:not(.face):not(.ombre)')].map((r) => r.getAttribute('y')));
      expect(assises.size).toBe(Number(motif.getAttribute('height')) / (appareil.hauteurM * 100));
      for (const bloc of motif.querySelectorAll('rect:not(.face):not(.ombre)')) expect(Number(bloc.getAttribute('height'))).toBeCloseTo(appareil.hauteurM * 100, 3);
    }
  });

  it('monte les assises à l’échelle du plateau : une assise de `hM` mètres tient `hM` fois la hauteur d’un mètre de flanc', () => {
    const el = plateau('pierre');
    const motif = el.querySelector('pattern.appareil[data-axe="x"]')!;
    const [, , , parCentimetre] = /matrix\(([^)]+)\)/.exec(motif.getAttribute('patternTransform')!)![1].split(' ').map(Number);
    const bloc = el.querySelector('.bloc .appareille')!;
    const ys = [...bloc.getAttribute('d')!.matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1]));
    const hauteurDuFlanc = Math.max(...ys) - Math.min(...ys) - 16;
    expect(parCentimetre * 100 * 4).toBeCloseTo(hauteurDuFlanc, 1);
  });

  it('dalle le dessus d’un bloc appareillé de sa pierre, ses assises couchées au plan des cases', () => {
    const el = plateau('pierre');
    const dessus = el.querySelector('.levee path')!;
    const motif = el.querySelector(dessus.getAttribute('fill')!.slice(4, -1))!;
    expect(motif.getAttribute('data-axe')).toBe('dessus');
    expect(motif.querySelector('.face')!.getAttribute('fill')).toBe(appareil.face);
    const [a, b, c, d] = /matrix\(([^)]+)\)/.exec(motif.getAttribute('patternTransform')!)![1].split(' ').map(Number);
    expect([a * 200, b * 200, c * 200, d * 200].map((n) => Math.round(n)), 'deux mètres de pierre sur un côté de case').toEqual([32, 16, -32, 16]);
  });

  it('laisse sans assises d’appareil le flanc d’un bloc qui n’en porte pas', () => {
    const el = plateau(null);
    expect(el.querySelectorAll('.bloc')).toHaveLength(1);
    expect(el.querySelectorAll('.appareille, pattern.appareil')).toHaveLength(0);
  });
});

describe('un passage sous un rempart (#6518)', () => {
  const apparence = crenelable();
  const bloc = plein();
  const SOCLE = 2;
  const SOMMET = bloc.solidHeightM! + SOCLE;
  /** Une scène de 6 × 3 cases : deux blocs pleins en (0, 1) et (`large` + 1, 1), haussés d'un socle de `SOCLE` mètres, leur
   *  dessus (`SOMMET`) plus haut qu'un étage, et entre eux un passage au sol que coiffe à la couche 1 un sol à leur
   *  dessus ; les blocs à l'étage 0 et la couche 1 du passage à l'étage 1 d'un corps d'ouvrage dont la façade couronne
   *  le périmètre ; sans les blocs ni le corps si `tablier`. */
  function porterie(large: number, tablier = false): Scene {
    const vide = emptyScene('porterie-d-epreuve', 6, 3);
    const absent = catalogueDuProcessus()['terrains.json'].find((t) => t.absence)!.id;
    const [gauche, droite] = [6, 6 + large + 1];
    const passage = Array.from({ length: large }, (_, k) => 7 + k);
    const sol = vide.layers[0];
    const s: Scene = {
      ...vide,
      layers: [
        { ...sol, tiles: sol.tiles.map((t, i) => (!tablier && (i === gauche || i === droite) ? bloc.id : t)), height: sol.tiles.map((_, i) => (!tablier && (i === gauche || i === droite) ? SOCLE : 0)) },
        { z: 1, tiles: sol.tiles.map((t, i) => (passage.includes(i) ? t : absent)), height: sol.tiles.map((_, i) => (passage.includes(i) ? SOMMET : 0)) },
      ],
    };
    if (tablier) return s;
    const blocs: [number, number][] = [[0, 1], [large + 1, 1]];
    const dessus: [number, number][] = passage.map((i) => [i % 6, 1]);
    const bande = [...blocs, ...dessus];
    return ouvrage(s, apparence.id, [...pourtour(blocs, 0, bande), ...pourtour(dessus, 1, bande)], [{ z: 0, cases: blocs }, { z: 1, cases: dessus }]);
  }
  const dessine = (s: Scene) => { const el = document.createElement('div'); el.innerHTML = dessinerLePlateau(terrainDeLaScene(s)).svg; return el; };

  it('sert la case qui coiffe le passage avec le sol dessous, sa maçonnerie descendue à un étage du sol, la hauteur d’un cavalier (#6529)', () => {
    const vue = terrainDeLaScene(porterie(1));
    const coiffe = vue.cases[7]!;
    expect([coiffe.z, coiffe.hauteurM, coiffe.piedM]).toEqual([1, SOMMET, METRES_PER_LEVEL]);
    expect([coiffe.sous!.z, coiffe.sous!.hauteurM, coiffe.sous!.sous]).toEqual([0, 0, null]);
    expect(vue.cases[6]!.sous).toBeNull();
  });

  it('descend la maçonnerie à la hauteur libre du type de bâtiment du corps qui voûte, quand il en déclare une (#6532)', () => {
    const type = catalogueDuProcessus()['buildings.json'].find((b) => b.hauteurLibreM !== undefined)!;
    const s = porterie(1);
    const typee: Scene = { ...s, architecture: s.architecture!.map((corps) => ({ ...corps, style: { id: type.id } })) };
    expect(terrainDeLaScene(typee).cases[7]!.piedM).toBe(type.hauteurLibreM);
  });

  it('tient pour voûte un passage large que ses deux blocs encadrent, pour tablier celui que rien ne porte', () => {
    const large = porterie(3);
    expect([7, 8, 9].map((i) => capsSolid(large, i % 6, 1, 1))).toEqual([true, true, true]);
    expect(terrainDeLaScene(large).cases[8]!.piedM).toBe(METRES_PER_LEVEL);
    const vue = terrainDeLaScene(porterie(3, true));
    expect(vue.cases[8]!.piedM).toBeCloseTo(SOMMET - DECK_THICKNESS_M, 6);
    expect(vue.cases[8]!.sous!.z).toBe(0);
  });

  it('dessine le sol du passage, son ombre, puis la maçonnerie qui le surplombe du linteau au sommet, sous sa crête', () => {
    const el = dessine(porterie(1));
    const [dessous, dessus] = [cleDeLaCase(1, 1, 0), cleDeLaCase(1, 1, 1)];
    const ordre = [...el.querySelectorAll('[data-cle], .ombre-du-surplomb')];
    const rang = (selecteur: string) => ordre.indexOf(el.querySelector(selecteur)!);
    expect(rang(`.case[data-cle="${dessous}"]`)).toBeGreaterThanOrEqual(0);
    expect(rang(`.case[data-cle="${dessous}"]`)).toBeLessThan(rang('.ombre-du-surplomb'));
    expect(rang('.ombre-du-surplomb')).toBeLessThan(rang(`.bloc[data-cle="${dessus}"]`));
    const bloc1 = el.querySelector(`.bloc[data-cle="${dessus}"]`)!;
    expect(bloc1.querySelectorAll('.linteau')).toHaveLength(1);
    const ys = [...bloc1.querySelector('.appareille')!.getAttribute('d')!.matchAll(/,(-?[\d.]+)/g)].map((m) => Number(m[1]));
    expect(Math.max(...ys) - Math.min(...ys) - 16, 'du linteau, à un étage, au sommet').toBeCloseTo((SOMMET - METRES_PER_LEVEL) * 20, 3);
    expect(el.querySelectorAll(`.bloc[data-cle="${cleDeLaCase(0, 1, 0)}"] .linteau`)).toHaveLength(0);
    expect([...el.querySelectorAll(`.crete[data-cle="${dessus}"]`)].map((c) => c.getAttribute('data-cote')).sort()).toEqual(['N', 'S']);
    expect([...el.querySelectorAll(`.crete[data-cle="${cleDeLaCase(0, 1, 0)}"]`)].map((c) => c.getAttribute('data-cote')).sort(), 'le chemin de ronde file du rempart sur le passage').toEqual(['N', 'O', 'S']);
  });
});

describe('ce qui se dresse hors de la zone jouable (#6518)', () => {
  it('assombrit de la pénombre le bloc, son dessus et sa crête, sans transparence, et laisse intact celui de la zone', () => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau(terrainDeTest({
      w: 6, h: 1, metresParCase: 2, palier: 1, zoneJouable: { x: 0, y: 0, w: 2, h: 1 }, motifs: {}, horsCarte: { sol: null, fonduCases: 4, penombre: '#0a0b0c' }, lueurs: [], aretes: [], decors: [],
      cases: Array.from({ length: 6 }, (_, x) => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM: x === 1 || x === 4 ? 4 : 0, vue: 2 as const })),
      cretes: [1, 4].map((x) => ({ case: [x, 0, 0] as [number, number, number], cote: 'S' as const, appareil: null, faces: [{ sommets: [[x - 0.5, 0.5, 5], [x + 0.5, 0.5, 5], [x + 0.5, 0.5, 4], [x - 0.5, 0.5, 4]] as [number, number, number][], couleur: '#777777', mur: null, piece: 'parapet' as const }] })),
    })).svg;
    const dresses = (x: number) => [`.bloc[data-cle="${cleDeLaCase(x, 0, 0)}"]`, `.crete[data-cle="${cleDeLaCase(x, 0, 0)}"]`].map((q) => el.querySelector(q)!);
    const dessus = (x: number) => el.querySelector(`.hors-zone[data-cle="${cleDeLaCase(x, 0, 0)}"], .case[data-cle="${cleDeLaCase(x, 0, 0)}"]`)!.closest('.levee')!;
    expect(dessus(1).querySelector('.fondu')).toBeNull();
    expect(el.querySelector(`${dessus(4).querySelector('.fondu')!.getAttribute('fill')!.slice(4, -1)} stop`)!.getAttribute('stop-color')).toBe('#0a0b0c');
    for (const e of dresses(1)) expect([e.hasAttribute('filter'), e.hasAttribute('opacity')]).toEqual([false, false]);
    for (const e of dresses(4)) {
      expect(e.hasAttribute('opacity'), 'opaque').toBe(false);
      const flot = el.querySelector(`filter.voile${/^url\((#[^)]+)\)$/.exec(e.getAttribute('filter')!)![1]} feFlood`)!;
      expect(flot.getAttribute('flood-color')).toBe('#0a0b0c');
      expect(Number(flot.getAttribute('flood-opacity'))).toBeGreaterThan(0);
    }
  });
});
